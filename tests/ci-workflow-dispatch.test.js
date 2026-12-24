const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const readCi = () => fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'ci.yml'), 'utf8')

test('o CI roda em pull request e também na mão, para a branch que a automação do agente de issues envia', () => {
  assert.match(readCi(), /^on:\n {2}pull_request:\n {2}workflow_dispatch:\n/m)
})

test('o CI segue com as permissões de leitura de sempre', () => {
  assert.match(readCi(), /^permissions:\n {2}contents: read\n/m)
})
