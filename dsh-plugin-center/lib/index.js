import { promises as fs } from 'node:fs'
import { communityCatalog, healthCheck, installPackage, listInstalled, profileDirectory, readSettings, updateSettings, updateStatus } from '../../dsh-plugin-manager-core/lib/core.js'

export const inject = ['webServer']

const ROUTE = '/dsh-plugin-center/api'

function writeJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(JSON.stringify(body))
}

function assertLocalRequest(req) {
  const host = String(req.headers.host ?? '').split(':')[0].replace(/^\[|\]$/g, '')
  if (host && host !== 'localhost' && host !== '127.0.0.1' && host !== '::1') throw new Error('插件管理接口只允许本机访问')
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += value.length
    if (size > 512 * 1024) throw new Error('请求体过大')
    chunks.push(value)
  }
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function apply(ctx, config = {}) {
  const profile = typeof config.profile === 'string' ? config.profile : 'web'
  const profileDir = profileDirectory(profile)

  ctx.effect(() => {
    const dispose = ctx.webServer.register({
      kind: 'exact',
      path: ROUTE,
      handler: async (req, res) => {
        try {
          assertLocalRequest(req)
          const url = new URL(req.url ?? ROUTE, 'http://localhost')
          const body = req.method === 'POST' ? await readBody(req) : {}
          const action = typeof body.action === 'string' ? body.action : (url.searchParams.get('action') ?? 'catalog')

          if (action === 'catalog') {
            return writeJson(res, 200, { ok: true, items: await communityCatalog() })
          }
          if (action === 'installed') {
            return writeJson(res, 200, { ok: true, profile, items: await listInstalled(profileDir) })
          }
          if (action === 'status') {
            return writeJson(res, 200, { ok: true, status: await updateStatus(profileDir), settings: await readSettings() })
          }
          if (action === 'settings') {
            if (req.method === 'POST') return writeJson(res, 200, { ok: true, settings: await updateSettings(body.patch && typeof body.patch === 'object' ? body.patch : {}) })
            return writeJson(res, 200, { ok: true, settings: await readSettings() })
          }
          if (action === 'health') {
            return writeJson(res, 200, { ok: true, health: await healthCheck(profileDir) })
          }
          if (action === 'install') {
            if (req.method !== 'POST' || typeof body.spec !== 'string') throw new Error('缺少安装来源')
            return writeJson(res, 200, { ok: true, result: await installPackage(profile, profileDir, body.spec) })
          }
          writeJson(res, 404, { ok: false, error: '未知操作' })
        } catch (error) {
          writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    })
    return () => dispose()
  }, 'dsh-plugin-center: community catalog and installation API')
}
