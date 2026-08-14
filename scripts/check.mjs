import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w):/, '$1:')
const files = [
  'dsh-plugin-manager-core/lib/core.js',
  'dsh-plugin-center/lib/index.js',
  'dsh-plugin-center/lib/client.js',
  'dsh-plugin-updater/lib/index.js',
  'dsh-plugin-updater/lib/client.js',
]

async function run(args) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit', windowsHide: true })
    child.once('error', reject)
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(`node ${args.join(' ')} exited with ${code}`)))
  })
}

for (const file of files) {
  await fs.access(join(root, file))
  await run(['--check', file])
}

console.log(`Checked ${files.length} JavaScript files.`)
