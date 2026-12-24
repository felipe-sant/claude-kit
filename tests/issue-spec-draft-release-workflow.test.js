const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')
const { readWorkflow, jobBlock, topLevel } = require('./issue-workflow-helpers')
const { SPEC_ONLY_LABEL } = require('../.github/issue-agent/issue-vocabulary.js')

const FILE = 'issue-spec-draft-release.yml'
const workflow = () => readWorkflow(FILE)
const job = () => jobBlock(workflow(), 'release')
const stepNamed = (name) => job().split(/\n {6}- /).find((step) => step.startsWith(`name: ${name}`))

test('escuta só o envio novo a um pull request, sem o evento que roda com o repositório de destino', () => {
  const top = topLevel(workflow())
  assert.match(top, /^on:\n {2}pull_request:\n {4}types: \[synchronize\]\n\n/m)
  assert.doesNotMatch(top, /pull_request_target|issues:|workflow_dispatch|schedule/)
})

test('só roda para pull request do próprio repositório com a etiqueta de especificação', () => {
  const expression = job().match(/^ {4}if: >-\n((?: {6}.*\n)+)/m)[1].replace('github.event.pull_request.labels.*.name', 'labelNames').replace(/github(\.\w+)+/g, (reference) => reference.replaceAll('.', '?.'))
  const runs = (repo, labels) => new Function('github', 'contains', 'labelNames', `return (${expression})`)(
    { repository: 'dono/repo', event: { pull_request: { head: { repo: { full_name: repo } } } } },
    (list, item) => list.includes(item),
    labels
  )
  assert.ok(job().includes(`contains(github.event.pull_request.labels.*.name, '${SPEC_ONLY_LABEL}')`))
  assert.equal(runs('dono/repo', [SPEC_ONLY_LABEL]), true)
  assert.equal(runs('outro/repo', [SPEC_ONLY_LABEL]), false)
  assert.equal(runs('dono/repo', ['Feat']), false)
})

test('não pede permissão além de ler o código e a issue e mexer no pull request', () => {
  assert.match(topLevel(workflow()), /^permissions: \{\}$/m)
  assert.match(job(), /\n {4}permissions:\n {6}contents: read\n {6}issues: read\n {6}pull-requests: write\n {4}steps:/)
})

test('o token do aplicativo pede o mesmo que o da publicação', () => {
  const token = stepNamed('Token do aplicativo')
  const asked = (step) => [...step.matchAll(/permission-[a-z-]+: \w+/g)].map((match) => match[0])
  const publication = readWorkflow('issue-claude-agent.yml').split(/\n {6}- /).find((step) => step.startsWith('name: Token do aplicativo'))
  assert.deepEqual(asked(token), asked(publication))
  assert.match(token, /uses: actions\/create-github-app-token@[0-9a-f]{40}\n/)
})

test('baixa a principal, sem guardar credencial, e nunca o código do pull request', () => {
  assert.match(job(), /uses: actions\/checkout@v7\n {8}with:\n {10}ref: main\n {10}persist-credentials: false\n/)
  assert.equal(job().match(/actions\/checkout/g).length, 1)
  assert.doesNotMatch(workflow(), /head\.sha|head\.ref|github\.head_ref|refs\/pull/)
})

test('o passo recebe do pull request só o número, por variável de ambiente', () => {
  const step = stepNamed('Saída do rascunho')
  assert.match(step, /PULL_NUMBER: \$\{\{ github\.event\.pull_request\.number \}\}\n/)
  assert.match(step, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}\n/)
  assert.match(step, /APP_TOKEN: \$\{\{ steps\.app-token\.outputs\.token \}\}\n/)
  assert.match(step, /run: node \.github\/issue-agent\/release-spec-draft\.js$/m)
  assert.deepEqual([...job().slice(job().indexOf('    steps:')).matchAll(/github\.event\.[\w.*]+/g)].map((match) => match[0]), ['github.event.pull_request.number'])
  assert.ok(fs.existsSync(path.join(h.repoRoot, '.github', 'issue-agent', 'release-spec-draft.js')))
})

test('dois envios ao mesmo pull request rodam um de cada vez', () => {
  assert.match(job(), /concurrency:\n {6}group: issue-spec-draft-\$\{\{ github\.event\.pull_request\.number \}\}\n {6}cancel-in-progress: false\n/)
})
