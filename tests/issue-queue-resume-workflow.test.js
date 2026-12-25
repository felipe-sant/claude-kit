const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')
const { jobBlock, topLevel } = require('./issue-workflow-helpers')
const vocabulary = require('../.github/issue-agent/issue-vocabulary.js')

const readQueueWorkflow = () => fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'issue-queue-resume.yml'), 'utf8')
const { PULL_REQUEST_LINE } = vocabulary
const PULL_REQUEST_JOB = 'pull-request-closed'
const LABEL_JOB = 'label-changed'
const APPROVAL_JOB = 'pull-request-approved'
const JOBS = [PULL_REQUEST_JOB, APPROVAL_JOB, LABEL_JOB]
const SECRET_TOKEN_EXPRESSION = '${{ secrets.GITHUB_TOKEN }}'

test('a automação escuta pull request fechado ou etiquetado e etiqueta tirada de issue, e o conflito fica para o horário diário', () => {
  const top = topLevel(readQueueWorkflow())
  assert.match(top, /pull_request:\n\s+types: \[closed, labeled\]/)
  assert.match(top, /issues:\n\s+types: \[unlabeled\]/)
  assert.doesNotMatch(top, /pull_request_target|opened|synchronize|reopened|workflow_dispatch|schedule|cron/)
})

test('o topo não dá nenhuma permissão e cada trabalho só ganha actions: write', () => {
  const text = readQueueWorkflow()
  assert.match(topLevel(text), /^permissions: \{\}$/m)
  for (const job of JOBS) assert.match(jobBlock(text, job), /permissions:\n\s+actions: write\n/, job)
  assert.doesNotMatch(text, /contents: write|issues: write|pull-requests: write|id-token: write/)
})

test('nenhum trabalho baixa código nem entra no grupo de concorrência issue-agent', () => {
  const text = readQueueWorkflow()
  assert.doesNotMatch(text, /actions\/checkout/)
  assert.doesNotMatch(text, /concurrency|group:|issue-agent/)
})

test('o disparo chama o agente sem número de issue, com o token do próprio workflow', () => {
  const text = readQueueWorkflow()
  assert.ok(text.includes('gh workflow run issue-claude-agent.yml --repo "$GITHUB_REPOSITORY" --ref main'))
  assert.ok(text.includes(`GH_TOKEN: ${SECRET_TOKEN_EXPRESSION}`))
  assert.doesNotMatch(text, / -f | -F |--field|--raw-field|issue=/)
})

test('nenhum dado do pull request, da issue ou da etiqueta entra nos passos', () => {
  const text = readQueueWorkflow()
  for (const job of JOBS) {
    const block = jobBlock(text, job)
    const steps = block.slice(block.indexOf('    steps:'))
    assert.doesNotMatch(steps, /github\.event/, job)
    const expressions = steps.match(/\$\{\{[^}]*\}\}/g) || []
    for (const expression of expressions) assert.equal(expression, SECRET_TOKEN_EXPRESSION, job)
  }
})

test('o trabalho do pull request exige origem do próprio repositório, a frase do Jerry e uma pessoa', () => {
  const block = jobBlock(readQueueWorkflow(), PULL_REQUEST_JOB)
  assert.ok(block.includes("github.event.pull_request.head.repo.full_name == github.repository"), 'origem')
  assert.ok(block.includes(`contains(github.event.pull_request.body, '${PULL_REQUEST_LINE}')`), 'frase')
  assert.ok(block.includes("github.event.sender.type == 'User'"), 'pessoa')
})

test('o trabalho da etiqueta da issue exige issue aberta, uma pessoa e um bloqueio tirado', () => {
  const block = jobBlock(readQueueWorkflow(), LABEL_JOB)
  assert.ok(block.includes("github.event.issue.state == 'open'"), 'aberta')
  assert.ok(block.includes("github.event.sender.type == 'User'"), 'pessoa')
  assert.ok(!block.includes(vocabulary.SPEC_APPROVED_LABEL), 'a aprovação não é lida na issue')
  const unlabeled = block.match(/github\.event\.action == 'unlabeled' && contains\(fromJSON\('(\[[^']*\])'\), github\.event\.label\.name\)/)
  assert.deepEqual(JSON.parse(unlabeled[1]).sort(), [...vocabulary.BLOCK_LABELS].sort(), 'bloqueios')
})

test('o trabalho da aprovação usa as etiquetas do vocabulário e a frase do Jerry', () => {
  const block = jobBlock(readQueueWorkflow(), APPROVAL_JOB)
  assert.ok(block.includes(`github.event.label.name == '${vocabulary.SPEC_APPROVED_LABEL}'`), 'aprovação')
  assert.ok(block.includes(`contains(github.event.pull_request.labels.*.name, '${vocabulary.SPEC_ONLY_LABEL}')`), 'especificação')
  assert.ok(block.includes(`contains(github.event.pull_request.body, '${PULL_REQUEST_LINE}')`), 'frase')
})

test('a etiqueta de bloqueio nunca dispara quando é posta, só quando é tirada', () => {
  const block = jobBlock(readQueueWorkflow(), LABEL_JOB)
  assert.doesNotMatch(block, /action == 'labeled' && contains/)
  assert.doesNotMatch(block, /action == 'unlabeled' && github\.event\.label\.name == '/)
})

function runs(jobName, event) {
  const block = jobBlock(readQueueWorkflow(), jobName)
  const condition = block.match(/^ {4}if: >-\n((?: {6}.*\n)+)/m)[1].replaceAll('labels.*.name', 'labelNames')
  const expression = condition.replace(/github(\.\w+)+/g, (reference) => reference.replaceAll('.', '?.'))
  const contains = (haystack, needle) => Boolean(haystack?.includes(needle))
  return Boolean(new Function('github', 'contains', 'fromJSON', `return (${expression})`)({ repository: 'dono/repo', event }, contains, JSON.parse))
}

const closedPull = ({ sender = 'User', repo = 'dono/repo', body = `Texto.\n\n${PULL_REQUEST_LINE}` } = {}) => ({ action: 'closed', sender: { type: sender }, pull_request: { head: { repo: { full_name: repo } }, body } })
const labeledPull = ({ label = vocabulary.SPEC_APPROVED_LABEL, sender = 'User', repo = 'dono/repo', body = `Texto.\n\n${PULL_REQUEST_LINE}`, state = 'open', labelNames = ['Spec', 'Spec Aprovada'] } = {}) => ({ action: 'labeled', sender: { type: sender }, label: { name: label }, pull_request: { state, head: { repo: { full_name: repo } }, body, labelNames } })
const labelEvent = ({ action = 'labeled', label = vocabulary.SPEC_APPROVED_LABEL, sender = 'User', state = 'open' } = {}) => ({ action, sender: { type: sender }, label: { name: label }, issue: { state } })

test('o pull request do agente fechado por pessoa confere a fila', () => {
  assert.equal(runs(PULL_REQUEST_JOB, closedPull()), true)
  assert.equal(runs(LABEL_JOB, closedPull()), false)
})

test('pull request de robô, de cópia de terceiros ou sem a frase não confere a fila', () => {
  for (const overrides of [{ sender: 'Bot' }, { repo: 'outro/repo' }, { body: 'Correção.' }, { body: null }]) {
    assert.equal(runs(PULL_REQUEST_JOB, closedPull(overrides)), false, JSON.stringify(overrides))
  }
})

test('uma pessoa que põe a aprovação no pull request de especificação do Jerry confere a fila, e só por esse trabalho', () => {
  assert.equal(runs(APPROVAL_JOB, labeledPull()), true)
  assert.equal(runs(PULL_REQUEST_JOB, labeledPull()), false)
  assert.equal(runs(LABEL_JOB, labeledPull()), false)
  assert.equal(runs(APPROVAL_JOB, closedPull()), false)
})

test('etiqueta de robô, outra etiqueta, pull request fechado, de cópia, sem a frase ou sem Spec não confere a fila', () => {
  const cases = [{ sender: 'Bot' }, { label: 'bug' }, { label: 'Spec' }, { state: 'closed' }, { repo: 'outro/repo' }, { body: 'Correção.' }, { body: null }, { labelNames: ['Spec Aprovada'] }]
  for (const overrides of cases) {
    assert.equal(runs(APPROVAL_JOB, labeledPull(overrides)), false, JSON.stringify(overrides))
    assert.equal(runs(PULL_REQUEST_JOB, labeledPull(overrides)), false, JSON.stringify(overrides))
  }
})

test('a aprovação posta na issue não confere a fila', () => {
  for (const job of JOBS) assert.equal(runs(job, labelEvent()), false, job)
})

test('tirar qualquer bloqueio de issue aberta confere a fila', () => {
  for (const label of vocabulary.BLOCK_LABELS) assert.equal(runs(LABEL_JOB, labelEvent({ action: 'unlabeled', label })), true, label)
})

test('robô, issue fechada, outra etiqueta ou a ação trocada não conferem a fila', () => {
  const cases = [
    { sender: 'Bot' },
    { state: 'closed' },
    { label: 'bug' },
    { label: 'Aguardando Resposta' },
    { action: 'unlabeled' },
    { action: 'unlabeled', label: 'Bloqueio: apagar arquivo', sender: 'Bot' },
    { action: 'unlabeled', label: 'Bloqueio: apagar arquivo', state: 'closed' },
    { action: 'unlabeled', label: 'bug' }
  ]
  for (const overrides of cases) assert.equal(runs(LABEL_JOB, labelEvent(overrides)), false, JSON.stringify(overrides))
})
