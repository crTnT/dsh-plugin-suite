import test from 'node:test'
import assert from 'node:assert/strict'
import { compareVersions, harnessPaths, isLocalSpec, isValidInstallSpecifier } from '../lib/core.js'

test('compares stable semantic versions', () => {
  assert.equal(compareVersions('0.11.0', '0.11.1'), -1)
  assert.equal(compareVersions('1.2.0', '1.1.9'), 1)
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0)
  assert.equal(compareVersions('1.0.0-beta.1', '1.0.0'), -1)
})

test('classifies local and safe install specs', () => {
  assert.equal(isLocalSpec('link:C:/plugins/demo'), true)
  assert.equal(isLocalSpec('^0.2.0'), false)
  assert.equal(isValidInstallSpecifier('dsh-better-sidebar'), true)
  assert.equal(isValidInstallSpecifier('@scope/plugin_name'), true)
  assert.equal(isValidInstallSpecifier('github:owner/repo'), true)
  assert.equal(isValidInstallSpecifier('https://evil.example/install.sh'), false)
})

test('harnessPaths honours DSH_NODE_PATH and DSH_CLI_PATH', async () => {
  const node = process.env.DSH_NODE_PATH
  const cli = process.env.DSH_CLI_PATH
  try {
    process.env.DSH_NODE_PATH = process.execPath
    process.env.DSH_CLI_PATH = process.execPath
    const { nodePath, cliPath } = await harnessPaths()
    assert.equal(nodePath, process.execPath)
    assert.equal(cliPath, process.execPath)
  } finally {
    if (node === undefined) delete process.env.DSH_NODE_PATH
    else process.env.DSH_NODE_PATH = node
    if (cli === undefined) delete process.env.DSH_CLI_PATH
    else process.env.DSH_CLI_PATH = cli
  }
})

test('harnessPaths falls back to the running node without env on non-Windows', async () => {
  if (process.platform === 'win32') return // Windows keeps the bundled layout preference
  const node = process.env.DSH_NODE_PATH
  const cli = process.env.DSH_CLI_PATH
  try {
    delete process.env.DSH_NODE_PATH
    delete process.env.DSH_CLI_PATH
    const { nodePath } = await harnessPaths()
    assert.equal(nodePath, process.execPath)
    assert.ok(nodePath, 'nodePath must resolve to an existing binary')
  } finally {
    if (node === undefined) delete process.env.DSH_NODE_PATH
    else process.env.DSH_NODE_PATH = node
    if (cli === undefined) delete process.env.DSH_CLI_PATH
    else process.env.DSH_CLI_PATH = cli
  }
})
