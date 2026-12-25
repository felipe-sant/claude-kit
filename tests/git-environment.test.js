const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(() => h.cleanup())

test('a suíte roda com o git recusando repositório bare não informado, como no ambiente do agente', () => {
  const remote = h.tempDir('remoto')
  assert.equal(spawnSync('git', ['init', '-q', '--bare'], { cwd: remote }).status, 0)
  const implicit = spawnSync('git', ['rev-parse', '--git-dir'], { cwd: remote, encoding: 'utf8' })
  assert.notEqual(implicit.status, 0)
  assert.match(implicit.stderr, /bare repository/)
})
