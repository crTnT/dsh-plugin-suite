import test from 'node:test'
import assert from 'node:assert/strict'
import { compareVersions, isLocalSpec, isValidInstallSpecifier } from '../lib/core.js'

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
