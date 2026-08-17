import { promises as fs } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const execFileAsync = promisify(execFile)
const CACHE_NAME = 'dsh-plugin-manager-cache.json'
const SETTINGS_NAME = 'dsh-plugin-manager-settings.json'
const BACKUP_ROOT = 'dsh-plugin-manager-backups'

export const DEFAULT_SETTINGS = Object.freeze({
  autoCheck: true,
  checkIntervalHours: 6,
  updateChannel: 'stable',
  profile: 'web',
})

export function dshHome() {
  return join(homedir(), '.dsh')
}

export function profileDirectory(profile = 'web') {
  return join(dshHome(), 'profiles', profile)
}

function profilePackagePath(profileDir, name) {
  return join(profileDir, 'node_modules', ...name.split('/'))
}

async function readJson(path) {
  try {
    return JSON.parse(await fs.readFile(path, 'utf8'))
  } catch {
    return undefined
  }
}

async function writeJsonAtomic(path, value) {
  await fs.mkdir(dirname(path), { recursive: true })
  const temporary = `${path}.${process.pid}.tmp`
  await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  await fs.rename(temporary, path)
}

export function parseVersion(value) {
  const text = String(value ?? '').trim().replace(/^[=v^~<>\s]+/, '')
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/.exec(text)
  if (!match) return undefined
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3] ?? 0),
    pre: match[4] ?? '',
  }
}

export function compareVersions(left, right) {
  const a = parseVersion(left)
  const b = parseVersion(right)
  if (!a || !b) return 0
  for (const key of ['major', 'minor', 'patch']) {
    if (a[key] !== b[key]) return a[key] > b[key] ? 1 : -1
  }
  if (a.pre === b.pre) return 0
  if (!a.pre) return 1
  if (!b.pre) return -1
  return a.pre.localeCompare(b.pre)
}

export function isLocalSpec(spec) {
  return /^(?:link:|file:|workspace:|https?:\/\/|github:)/i.test(String(spec ?? ''))
}

export function isValidPackageName(name) {
  return typeof name === 'string' && /^(?:@[^/\s]+\/)?[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)
}

export function isValidInstallSpecifier(spec) {
  if (typeof spec !== 'string' || spec.length === 0 || spec.length > 220) return false
  if (isValidPackageName(spec)) return true
  return /^github:[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(spec)
    || /^https:\/\/github\.com\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+(?:\.git)?$/.test(spec)
}

async function fetchJson(url, headers = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'application/json', 'user-agent': 'dsh-plugin-manager/0.1.0', ...headers },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

async function fetchText(url, headers = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: 'text/plain', 'user-agent': 'dsh-plugin-manager/0.1.0', ...headers },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`)
    return await response.text()
  } finally {
    clearTimeout(timer)
  }
}

async function loadCache() {
  return (await readJson(join(dshHome(), CACHE_NAME))) ?? {}
}

async function cachedJson(key, url, ttlMs, headers) {
  const cache = await loadCache()
  const hit = cache[key]
  if (hit && hit.expires > Date.now()) return hit.value
  const value = await fetchJson(url, headers)
  cache[key] = { expires: Date.now() + ttlMs, value }
  await writeJsonAtomic(join(dshHome(), CACHE_NAME), cache)
  return value
}

async function cachedText(key, url, ttlMs, headers) {
  const cache = await loadCache()
  const hit = cache[key]
  if (hit && hit.expires > Date.now() && typeof hit.value === 'string') return hit.value
  const value = await fetchText(url, headers)
  cache[key] = { expires: Date.now() + ttlMs, value }
  await writeJsonAtomic(join(dshHome(), CACHE_NAME), cache)
  return value
}

export async function readSettings() {
  const value = await readJson(join(dshHome(), SETTINGS_NAME))
  return {
    ...DEFAULT_SETTINGS,
    ...(value && typeof value === 'object' ? value : {}),
  }
}

export async function updateSettings(patch) {
  const current = await readSettings()
  const next = {
    ...current,
    ...(typeof patch.autoCheck === 'boolean' ? { autoCheck: patch.autoCheck } : {}),
    ...(typeof patch.checkIntervalHours === 'number' && Number.isFinite(patch.checkIntervalHours)
      ? { checkIntervalHours: Math.min(168, Math.max(1, Math.round(patch.checkIntervalHours))) }
      : {}),
    ...(patch.updateChannel === 'stable' || patch.updateChannel === 'beta' ? { updateChannel: patch.updateChannel } : {}),
    ...(typeof patch.profile === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(patch.profile) ? { profile: patch.profile } : {}),
  }
  await writeJsonAtomic(join(dshHome(), SETTINGS_NAME), next)
  return next
}

export async function listInstalled(profileDir) {
  const manifest = await readJson(join(profileDir, 'package.json'))
  const dependencies = {
    ...(manifest?.dependencies && typeof manifest.dependencies === 'object' ? manifest.dependencies : {}),
  }
  const names = Object.keys(dependencies).sort((a, b) => a.localeCompare(b))
  return Promise.all(names.map(async name => {
    const spec = String(dependencies[name])
    const packageJson = await readJson(join(profilePackagePath(profileDir, name), 'package.json'))
    const linked = isLocalSpec(spec)
    return {
      name,
      spec,
      source: linked ? 'local' : 'npm',
      installed: packageJson !== undefined,
      version: packageJson?.version ?? spec,
      description: typeof packageJson?.description === 'string' ? packageJson.description : '',
      path: profilePackagePath(profileDir, name),
      updateSupported: !linked && isValidPackageName(name),
    }
  }))
}

export async function latestRegistryVersion(name, channel = 'stable') {
  const encoded = name.startsWith('@') ? name.replace('/', '%2F') : name
  const metadata = await cachedJson(`npm:${name}`, `https://registry.npmjs.org/${encoded}`, 5 * 60_000)
  const tag = channel === 'beta' ? 'next' : 'latest'
  const latest = metadata?.['dist-tags']?.[tag] ?? metadata?.['dist-tags']?.latest
  if (typeof latest !== 'string') throw new Error(`npm metadata has no latest tag for ${name}`)
  return latest
}

export async function updateStatus(profileDir) {
  const settings = await readSettings()
  const channel = settings.updateChannel === 'beta' ? 'beta' : 'stable'
  const installed = await listInstalled(profileDir)
  const updates = []
  const errors = []
  await Promise.all(installed.map(async item => {
    if (!item.updateSupported || !item.installed) return
    try {
      const latest = await latestRegistryVersion(item.name, channel)
      if (compareVersions(latest, item.version) > 0) {
        updates.push({ ...item, latest })
      }
    } catch (error) {
      errors.push({ name: item.name, message: error instanceof Error ? error.message : String(error) })
    }
  }))
  updates.sort((a, b) => a.name.localeCompare(b.name))
  errors.sort((a, b) => a.name.localeCompare(b.name))
  return { profile: profileDir, channel, checkedAt: new Date().toISOString(), installed, updates, errors }
}

function githubIdentity(url) {
  const match = /github\.com\/([^/]+\/[^/#?]+?)(?:\.git)?(?:[#?].*)?$/.exec(url)
  return match?.[1]
}

function parseCuratedLinks(markdown) {
  const seen = new Set()
  const results = []
  for (const match of markdown.matchAll(/https:\/\/github\.com\/([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)/g)) {
    const identity = match[1]
    if (!identity || seen.has(identity.toLowerCase())) continue
    seen.add(identity.toLowerCase())
    const [owner, repo] = identity.split('/')
    results.push({
      id: `curated:${identity}`,
      name: repo,
      owner,
      repo,
      title: repo,
      description: '社区精选 DSH 插件',
      url: `https://github.com/${identity}`,
      spec: `github:${identity}`,
      stars: null,
      curated: true,
      updatedAt: null,
      platforms: ['Windows', 'Linux', 'macOS'],
    })
  }
  return results
}

export async function communityCatalog() {
  const byIdentity = new Map()
  try {
    const result = await cachedJson(
      'github:dsh-plugin-topic',
      'https://api.github.com/search/repositories?q=topic%3Adsh-plugin&sort=stars&order=desc&per_page=40',
      10 * 60_000,
      { accept: 'application/vnd.github+json' },
    )
    for (const item of Array.isArray(result?.items) ? result.items : []) {
      const identity = githubIdentity(String(item.html_url ?? ''))
      if (!identity) continue
      byIdentity.set(identity.toLowerCase(), {
        id: `github:${identity}`,
        name: item.name ?? identity.split('/').at(-1),
        owner: identity.split('/')[0],
        repo: identity.split('/')[1],
        title: item.name ?? identity,
        description: item.description ?? 'GitHub 社区插件',
        url: item.html_url,
        spec: `github:${identity}`,
        stars: item.stargazers_count ?? 0,
        curated: false,
        updatedAt: item.updated_at ?? null,
        platforms: ['Windows', 'Linux', 'macOS'],
      })
    }
  } catch {
    // The curated list and fallback below keep the center useful offline.
  }
  try {
    const markdown = await cachedText(
      'awesome-dsh-plugin:readme',
      'https://raw.githubusercontent.com/awesome-dsh-plugin/awesome-dsh-plugin/main/README.md',
      30 * 60_000,
      { accept: 'text/plain' },
    )
    const text = typeof markdown === 'string' ? markdown : ''
    for (const item of parseCuratedLinks(text)) {
      const key = `${item.owner}/${item.repo}`.toLowerCase()
      byIdentity.set(key, { ...item, ...(byIdentity.get(key) ?? {}) , curated: true })
    }
  } catch {
    // Network failure is represented by the offline fallback, not a blank page.
  }
  const fallback = [
    ['omdsh-dev', 'DSH-better-sidebar', '工作区文件管理、编辑器、终端和 Git 工作台'],
    ['awesome-dsh-plugin', 'dsh-find-plugin', '搜索和发现社区 DSH 插件'],
    ['omdsh-dev', 'dsh-plugin-check', '检查插件清单、构建和安装规范'],
    ['bill9109', 'dsh-101', '文档阅读模式'],
    ['lehhair', 'dsh-diff-viewer', '代码差异查看器'],
  ]
  for (const [owner, repo, description] of fallback) {
    const key = `${owner}/${repo}`.toLowerCase()
    if (!byIdentity.has(key)) {
      byIdentity.set(key, {
        id: `fallback:${owner}/${repo}`,
        name: repo,
        owner,
        repo,
        title: repo,
        description,
        url: `https://github.com/${owner}/${repo}`,
        spec: `github:${owner}/${repo}`,
        stars: null,
        curated: true,
        updatedAt: null,
        platforms: ['Windows', 'Linux', 'macOS'],
      })
    }
  }
  return [...byIdentity.values()].sort((a, b) => {
    if (a.curated !== b.curated) return a.curated ? -1 : 1
    return Number(b.stars ?? -1) - Number(a.stars ?? -1) || String(a.name).localeCompare(String(b.name))
  }).slice(0, 80)
}

function looksLikeDshCli(script) {
  return /(?:^|[\\/])(?:dsh(?:\.js|\.cjs|\.mjs)?|bin\.js)$/i.test(String(script ?? ''))
}

async function firstExisting(candidates) {
  for (const candidate of candidates) {
    if (candidate && (await fs.stat(candidate).catch(() => undefined))) return candidate
  }
  return undefined
}

function harnessRuntimeCandidates() {
  const node = []
  const cli = []
  if (process.env.DSH_NODE_PATH) node.push(process.env.DSH_NODE_PATH)
  if (process.env.DSH_CLI_PATH) cli.push(process.env.DSH_CLI_PATH)
  if (process.platform === 'win32') {
    // Bundled DeepSeek Harness desktop runtime (Windows layout).
    const programDir = process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local')
    const resources = join(programDir, 'Programs', 'DeepSeek Harness', 'resources')
    node.push(join(resources, 'runtime', 'win32-x64', 'node.exe'))
    cli.push(join(resources, 'harness', 'lib', 'bin.js'))
  }
  node.push(process.execPath) // the running node binary always exists
  if (looksLikeDshCli(process.argv[1])) cli.push(process.argv[1]) // the running dsh CLI script
  return { node, cli }
}

export async function harnessPaths() {
  const { node: nodeCandidates, cli: cliCandidates } = harnessRuntimeCandidates()
  return {
    nodePath: (await firstExisting(nodeCandidates)) ?? process.execPath,
    cliPath: await firstExisting(cliCandidates),
  }
}

async function runHarnessPlugin(profile, args, profileDir) {
  const { nodePath, cliPath } = await harnessPaths()
  if (!(await fs.stat(nodePath).catch(() => undefined))) throw new Error(`找不到 Node 运行时：${nodePath}`)
  if (!cliPath || !(await fs.stat(cliPath).catch(() => undefined))) throw new Error(`找不到 Harness CLI：${cliPath ?? '未解析到任何候选'}`)
  return execFileAsync(nodePath, [cliPath, 'plugin', '--profile', profile, ...args], {
    cwd: profileDir,
    timeout: 180_000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  })
}

export async function installPackage(profile, profileDir, spec) {
  if (!isValidInstallSpecifier(spec)) throw new Error('只允许安装 npm 包或 GitHub 仓库')
  const result = await runHarnessPlugin(profile, ['add', spec], profileDir)
  return { spec, output: `${result.stdout}${result.stderr}`.slice(-12_000), restartRequired: true }
}

export async function createBackup(profile, profileDir) {
  const id = new Date().toISOString().replace(/[:.]/g, '-')
  const target = join(dshHome(), BACKUP_ROOT, profile, id)
  await fs.mkdir(target, { recursive: true })
  for (const name of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    const source = join(profileDir, name)
    if (await fs.stat(source).catch(() => undefined)) await fs.copyFile(source, join(target, name))
  }
  return { id, path: target, createdAt: new Date().toISOString() }
}

export async function listBackups(profile) {
  const root = join(dshHome(), BACKUP_ROOT, profile)
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
  return entries.filter(entry => entry.isDirectory()).map(entry => ({ id: entry.name, path: join(root, entry.name) }))
    .sort((a, b) => b.id.localeCompare(a.id))
}

export async function rollbackBackup(profile, profileDir, id) {
  if (!/^[A-Za-z0-9TZ_.-]+$/.test(id)) throw new Error('非法备份标识')
  const sourceDir = join(dshHome(), BACKUP_ROOT, profile, id)
  if (!(await fs.stat(sourceDir).catch(() => undefined))) throw new Error('备份不存在')
  for (const name of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    const source = join(sourceDir, name)
    if (await fs.stat(source).catch(() => undefined)) await fs.copyFile(source, join(profileDir, name))
  }
  let installOutput = ''
  try {
    const result = await runHarnessPlugin(profile, ['install'], profileDir)
    installOutput = `${result.stdout}${result.stderr}`
  } catch (error) {
    installOutput = error instanceof Error ? error.message : String(error)
  }
  return { id, restored: true, installOutput: installOutput.slice(-12_000), restartRequired: true }
}

export async function updatePackage(profile, profileDir, name) {
  if (!isValidPackageName(name)) throw new Error('非法 npm 包名')
  const before = await listInstalled(profileDir)
  const item = before.find(candidate => candidate.name === name)
  if (!item) throw new Error('插件未安装在当前 profile')
  if (!item.updateSupported) throw new Error('本地 link 插件不支持在线更新')
  const settings = await readSettings()
  const latest = await latestRegistryVersion(name, settings.updateChannel === 'beta' ? 'beta' : 'stable')
  if (compareVersions(latest, item.version) <= 0) return { name, current: item.version, latest, updated: false, restartRequired: false }
  const backup = await createBackup(profile, profileDir)
  try {
    // Pin the exact resolved latest version. Bare `pnpm add <name>` keeps an
    // existing exact spec (e.g. "0.12.2") unchanged and reports
    // "Already up to date", so the pinned target forces the bump.
    const result = await runHarnessPlugin(profile, ['add', `${name}@${latest}`], profileDir)
    const after = await listInstalled(profileDir)
    const installed = after.find(candidate => candidate.name === name)
    if (!installed?.installed) throw new Error('更新后无法读取插件 package.json')
    return {
      name,
      previous: item.version,
      latest,
      installed: installed.version,
      updated: true,
      backup,
      output: `${result.stdout}${result.stderr}`.slice(-12_000),
      restartRequired: true,
    }
  } catch (error) {
    return {
      name,
      updated: false,
      backup,
      error: error instanceof Error ? error.message : String(error),
      rollbackAvailable: true,
      restartRequired: true,
    }
  }
}

export async function healthCheck(profileDir) {
  const installed = await listInstalled(profileDir)
  const broken = installed.filter(item => !item.installed).map(item => ({ name: item.name, reason: 'package.json 不存在' }))
  return { ok: broken.length === 0, checkedAt: new Date().toISOString(), installedCount: installed.length, broken }
}
