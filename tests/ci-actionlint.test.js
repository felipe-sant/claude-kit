const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const ci = fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'ci.yml'), 'utf8')

test('o CI roda o actionlint em todos os workflows', () => {
  assert.match(ci, /^ {2}actionlint:$/m)
  assert.match(ci, /\.\/actionlint/)
})

test('o actionlint é baixado de um commit fixo, nunca de tag ou main', () => {
  assert.match(ci, /rhysd\/actionlint\/[0-9a-f]{40}\/scripts\/download-actionlint\.bash\) \d+\.\d+\.\d+/)
  assert.doesNotMatch(ci, /actionlint\/main/)
})

test('o actionlint não ignora regras nem arquivos, fora a chave queue que ele ainda não conhece', () => {
  assert.equal(ci.match(/-ignore/g).length, 1)
  assert.doesNotMatch(ci, /-shellcheck=|-config-file|-oneline.*\|\| true/)
  assert.equal(fs.existsSync(path.join(h.repoRoot, '.github', 'actionlint.yaml')), false)
  assert.equal(fs.existsSync(path.join(h.repoRoot, '.github', 'actionlint.yml')), false)
})

test('a única exceção do actionlint casa só com a chave queue da concorrência', () => {
  const ignored = new RegExp(ci.match(/\.\/actionlint -color -ignore '([^']+)'$/m)[1])
  assert.match('unexpected key "queue" for "concurrency" section. expected one of "cancel-in-progress", "group"', ignored)
  for (const other of [
    'unexpected key "queue" for "job" section. expected one of "name"',
    'unexpected key "max" for "concurrency" section. expected one of "cancel-in-progress", "group"',
    'property "queue" is not defined in object type {}'
  ]) assert.doesNotMatch(other, ignored)
})
