const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const checks = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-checks.js'))

test('a lista de testes que rodam acompanha o comando de teste do projeto', () => {
  const command = require(path.join(h.repoRoot, 'package.json')).scripts.test
  assert.equal(command, `node --test "${checks.RUN_TESTS_GLOB}"`)
  assert.equal(checks.isRunTest('tests/a.test.js'), true)
  assert.equal(checks.isRunTest('tests/sub/a.test.js'), true)
  assert.equal(checks.isRunTest('tests/a.js'), false)
})
