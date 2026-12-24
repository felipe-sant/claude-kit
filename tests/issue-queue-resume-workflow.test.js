const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')
const { jobBlock, topLevel } = require('./issue-workflow-helpers')
const vocabulary = require('../.github/issue-agent/issue-vocabulary.js')

const readQueueWorkflow = () => fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'issue-queue-resume.yml'), 'utf8')
const openPullRequest = fs.readFileSync(path.join(h.repoRoot, '.github', 'issue-agent', 'open-pull-request.js'), 'utf8')
const PULL_REQUEST_LINE = openPullRequest.match(/PULL_REQUEST_LINE = '([^']+)'/)[1]
const PULL_REQUEST_JOB = 'pull-request-closed'
const LABEL_JOB = 'label-changed'
const JOBS = [PULL_REQUEST_JOB, LABEL_JOB]
const SECRET_TOKEN_EXPRESSION = '${{ secrets.GITHUB_TOKEN }}'

test('a automação escuta só pull request fechado e só etiqueta posta ou tirada em issue', () => {
  const top = topLevel(readQueueWorkflow())
  assert.match(top, /pull_request_target:\n\s+types: \[closed\]/)
  assert.match(top, /issues:\n\s+types: \[labeled, unlabeled\]/)
  assert.doesNotMatch(top, /pull_request:|opened|synchronize|reopened|workflow_dispatch|schedule|cron/)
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

test('o trabalho da etiqueta exige issue aberta, uma pessoa e o par certo de ação e etiqueta', () => {
  const block = jobBlock(readQueueWorkflow(), LABEL_JOB)
  assert.ok(block.includes("github.event.issue.state == 'open'"), 'aberta')
  assert.ok(block.includes("github.event.sender.type == 'User'"), 'pessoa')
  const approved = block.match(/github\.event\.action == 'labeled' && github\.event\.label\.name == '([^']+)'/)
  assert.equal(approved[1], vocabulary.SPEC_APPROVED_LABEL, 'aprovação')
  const unlabeled = block.match(/github\.event\.action == 'unlabeled' && contains\(fromJSON\('(\[[^']*\])'\), github\.event\.label\.name\)/)
  assert.deepEqual(JSON.parse(unlabeled[1]).sort(), [...vocabulary.BLOCK_LABELS].sort(), 'bloqueios')
})

test('a etiqueta de bloqueio nunca dispara quando é posta, só quando é tirada', () => {
  const block = jobBlock(readQueueWorkflow(), LABEL_JOB)
  assert.doesNotMatch(block, /action == 'labeled' && contains/)
  assert.doesNotMatch(block, /action == 'unlabeled' && github\.event\.label\.name == '/)
})
