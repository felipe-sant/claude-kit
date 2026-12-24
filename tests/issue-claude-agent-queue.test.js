const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')
const { readWorkflow, jobBlock, topLevel } = require('./issue-workflow-helpers')

after(h.cleanup)

const automation = (file) => path.join(h.repoRoot, '.github', 'issue-agent', file)
const vocabulary = require(automation('issue-vocabulary.js'))
const workflow = readWorkflow('issue-claude-agent.yml')
const job = (name) => jobBlock(workflow, name)

const NO_REPORT = 'A fila não segue agora: o agente falhou sem deixar relatório.'
const LIMIT = 'A fila não segue agora: o limite de uso do Claude foi atingido.'
const success = { agentOutcome: 'success', mergeFailure: '', reported: 'true', limitReached: 'false' }
const NOT_RECORDED = 'A fila não segue agora: a tentativa desta execução não apareceu no registro do GitHub, e seguir poderia repetir a mesma issue.'
const RAN = { issueNumber: '7', stage: 'small', runId: '1' }

const ROWS = [
  ['agente terminou bem e a fila deve seguir', success, ''],
  ['conflito com a principal ou branch apagada é falha só daquela issue e a fila segue', { agentOutcome: 'skipped', mergeFailure: 'A branch não existe mais.', reported: '', limitReached: '' }, ''],
  ['falha com relatório e sem limite deixa a fila seguir', { ...success, agentOutcome: 'failure' }, ''],
  ['limite de uso atingido para a fila', { ...success, agentOutcome: 'failure', limitReached: 'true' }, LIMIT],
  ['falha sem relatório para a fila', { ...success, agentOutcome: 'failure', reported: '' }, NO_REPORT],
  ['preparo quebrado, sem o passo do agente, para a fila', { agentOutcome: '', mergeFailure: '', reported: '', limitReached: '' }, NO_REPORT],
  ['agente pulado sem motivo da junção para a fila', { agentOutcome: 'skipped', mergeFailure: '', reported: '', limitReached: '' }, NO_REPORT],
  ['tempo esgotado para a fila, mesmo com relatório', { ...success, agentOutcome: 'cancelled' }, NO_REPORT]
]

for (const [name, facts, reason] of ROWS) {
  test(name, () => {
    const { stopReason } = require(automation('queue-continuation.js'))
    assert.equal(stopReason(facts), reason)
  })
}

const REPOSITORY = 'a/b'
const NOW = new Date('2026-12-24T14:00:00Z')

function issueNode(number) {
  return { number, createdAt: '2025-01-01T00:00:00Z', body: '', authorAssociation: 'OWNER', assignees: { totalCount: 0 }, labels: { nodes: [{ name: 'Size: P' }] }, closedByPullRequestsReferences: { totalCount: 0, nodes: [] }, comments: { nodes: [] } }
}

const announced = (number, stage = 'small') => ({ name: `Anúncio #${number} (${stage})`, status: 'completed', conclusion: 'success', completed_at: NOW.toISOString(), run_attempt: 1 })

async function continueWith(facts, numbers, replies = [[announced(7)]], extra = {}) {
  const { continueQueue } = require(automation('queue-continuation.js'))
  const original = global.fetch
  const calls = []
  const waits = []
  let reads = 0
  global.fetch = async (url) => {
    calls.push(url)
    const body = url.includes('/labels') ? vocabulary.REQUIRED_LABELS.map((name) => ({ name }))
      : url.includes('/graphql') ? { data: { repository: { issues: { nodes: numbers.map(issueNode), pageInfo: { hasNextPage: false, endCursor: null } } } } }
      : url.includes('/runs?') ? { workflow_runs: [{ id: 1, created_at: NOW.toISOString() }] }
      : url.includes('/jobs?') ? { jobs: replies[Math.min(reads++, replies.length - 1)] }
      : []
    return { ok: true, status: 200, json: async () => body }
  }
  try {
    const result = await continueQueue({ ...RAN, ...facts, ...extra, token: 'token', repository: REPOSITORY, now: NOW, wait: async (ms) => waits.push(ms) })
    return { ...result, calls, waits }
  } finally {
    global.fetch = original
  }
}

test('havendo outra issue livre, o elo aponta a próxima, sem repetir a que acabou de tentar', async () => {
  const result = await continueWith(success, [7, 8])
  assert.equal(result.prIssue, 8)
})

test('sem issue livre ao terminar, o elo não chama outra execução e diz por quê', async () => {
  const result = await continueWith(success, [7])
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, 'As issues que restam já foram tentadas hoje e voltam amanhã.')
})

test('quando a fila não pode seguir, o elo nem consulta o GitHub', async () => {
  const result = await continueWith({ ...success, agentOutcome: 'failure', limitReached: 'true' }, [7])
  assert.deepEqual([result.prIssue, result.reason, result.calls.length], ['', LIMIT, 0])
})

test('se a tentativa que acabou de rodar não aparece no registro, o elo para e diz o motivo', async () => {
  for (const jobs of [[], [announced(8)], [announced(7, 'build')], [{ ...announced(7), name: 'Anúncio' }]]) {
    const result = await continueWith(success, [7, 8], [jobs])
    assert.deepEqual([result.prIssue, result.reason], ['', NOT_RECORDED], JSON.stringify(jobs.map((entry) => entry.name)))
    assert.equal(result.waits.length, 2)
    assert.equal(result.calls.some((url) => url.includes('/graphql')), false)
  }
})

test('o elo espera o registro atrasado com poucas tentativas curtas', async () => {
  const result = await continueWith(success, [7, 8], [[], [announced(7)]])
  assert.equal(result.prIssue, 8)
  assert.deepEqual(result.waits, [5000])
})

test('a tentativa que terminou antes da virada do dia conta como registrada e não se repete no mesmo elo', async () => {
  const yesterday = { ...announced(7), completed_at: '2026-12-23T12:00:00Z' }
  const result = await continueWith(success, [7, 8], [[yesterday]])
  assert.equal(result.prIssue, 8)
})

function runScript(env, cwd) {
  const dir = h.tempDir('queue-cli-')
  const preload = path.join(dir, 'fetch.js')
  const output = path.join(dir, 'output')
  const node = { ...issueNode(7), labels: { nodes: [{ name: 'Size: M' }] }, comments: { nodes: [{ body: vocabulary.NEW_CLASSIFICATION_MARK, author: { login: 'claude', resourcePath: '/apps/claude' } }] } }
  fs.writeFileSync(preload, `global.fetch = async (url) => {
  const labels = ${JSON.stringify(vocabulary.REQUIRED_LABELS.map((name) => ({ name })))}
  if (process.env.FAKE_STATUS) return { ok: false, status: Number(process.env.FAKE_STATUS), json: async () => ({}) }
  const body = url.includes('/labels') ? labels
    : url.includes('/graphql') ? { data: { repository: { issues: { nodes: [${JSON.stringify(node)}], pageInfo: { hasNextPage: false } } } } }
    : url.includes('/runs?') ? { workflow_runs: [] }
    : url.includes('/jobs?') ? { jobs: [{ name: 'Anúncio #3 (small)', conclusion: 'success', run_attempt: 1 }] }
    : []
  return { ok: true, status: 200, json: async () => body }
}
`)
  const base = { PATH: process.env.PATH, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: REPOSITORY, GITHUB_OUTPUT: output, GITHUB_RUN_ID: '1', PR_ISSUE: '3', STAGE: 'small', AGENT_OUTCOME: 'success', ...env }
  const run = spawnSync(process.execPath, ['--require', preload, automation('queue-continuation.js')], { env: base, cwd: cwd ?? dir, encoding: 'utf8' })
  return { ...run, output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '' }
}

test('o elo que não consegue falar com o GitHub termina com erro e não aponta issue', () => {
  const run = runScript({ FAKE_STATUS: '404' })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /respondeu 404/)
  assert.equal(run.output, '')
})

test('o elo leva em conta a especificação que já está na principal', () => {
  const merged = h.tempDir('queue-specs-')
  h.write(path.join(merged, '.specs', 'feat-7-mudanca.md'), 'x\n')
  const empty = h.tempDir('queue-empty-')
  assert.equal(runScript({}, empty).output, 'pr_issue=7\n')
  assert.equal(runScript({}, merged).output, 'pr_issue=\n')
})

test('o script do elo escreve a saída e o resumo pelas variáveis do trabalho', () => {
  const dir = h.tempDir('queue-')
  const output = path.join(dir, 'output')
  const summary = path.join(dir, 'summary')
  const env = { PATH: process.env.PATH, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: REPOSITORY, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary, AGENT_OUTCOME: 'failure', REPORTED: 'true', LIMIT_REACHED: 'true' }
  const run = spawnSync(process.execPath, [automation('queue-continuation.js')], { env, encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(fs.readFileSync(output, 'utf8'), 'pr_issue=\n')
  assert.equal(fs.readFileSync(summary, 'utf8'), `${LIMIT}\n`)
})

function reportOutputs(messages) {
  const dir = h.tempDir('report-')
  const source = path.join(dir, 'execution.json')
  const output = path.join(dir, 'output')
  fs.writeFileSync(source, messages)
  const run = spawnSync(process.execPath, [automation('execution-report.js'), source, path.join(dir, 'report')], { env: { PATH: process.env.PATH, GITHUB_OUTPUT: output }, encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  return fs.readFileSync(output, 'utf8')
}

test('o relatório da execução avisa o elo que houve relatório e se o limite foi atingido', () => {
  const limited = [{ type: 'result', is_error: true, result: 'You have hit your weekly limit' }]
  assert.equal(reportOutputs(JSON.stringify(limited)), 'reported=true\nlimit_reached=true\n')
  assert.equal(reportOutputs(JSON.stringify([{ type: 'result', is_error: false, result: 'ok' }])), 'reported=true\nlimit_reached=false\n')
})

test('arquivo de execução vazio ou ilegível não conta como relatório', () => {
  for (const content of ['', '[]', 'não é json']) assert.equal(reportOutputs(content), 'reported=false\nlimit_reached=false\n', content)
})

test('o nome que a automação dá ao anúncio é o que a seleção lê, em todas as fases', () => {
  const value = job('announce').match(/^ {4}name: (.+)$/m)[1]
  const template = value.match(/^"(.*)"$/)?.[1]
  assert.ok(template, `sem aspas o YAML corta o nome no #: ${value}`)
  for (const stage of ['spec', 'build', 'small']) {
    const name = template.replace('${{ needs.select.outputs.pr_issue }}', '12').replace('${{ needs.select.outputs.stage }}', stage)
    assert.deepEqual(name.match(vocabulary.ANNOUNCE_JOB_PATTERN)?.slice(1), ['12', stage], name)
  }
})

test('o elo só roda se a execução começou uma issue e não foi cancelada, mesmo com falha antes', () => {
  assert.match(job('chain'), /needs: \[select, agent, publish\]\n/)
  assert.match(job('chain'), /if: \$\{\{ !cancelled\(\) && needs\.select\.outputs\.pr_issue != '' \}\}\n/)
})

test('só o elo pode disparar execução, e ele dispara uma única, sem número', () => {
  assert.match(job('chain'), /permissions:\n\s+contents: read\n\s+issues: read\n\s+pull-requests: read\n\s+actions: write\n/)
  assert.equal(workflow.match(/actions: write/g).length, 1)
  assert.equal(workflow.match(/gh workflow run/g).length, 1)
  assert.match(job('chain'), /- if: steps\.queue\.outputs\.pr_issue != ''\n\s+run: gh workflow run issue-claude-agent\.yml --repo "\$GITHUB_REPOSITORY" --ref main\n\s+env:\n\s+GH_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.doesNotMatch(job('chain'), /REQUESTED_ISSUE|inputs\./)
})

test('o elo recebe do agente e do relatório os fatos da tabela', () => {
  assert.match(job('agent'), /^ {6}reported: \$\{\{ steps\.report\.outputs\.reported \}\}$/m)
  assert.match(job('agent'), /^ {6}limit_reached: \$\{\{ steps\.report\.outputs\.limit_reached \}\}$/m)
  assert.match(job('agent'), /- name: Relatório da execução\n\s+id: report\n/)
  const block = job('chain')
  for (const [variable, output] of [['AGENT_OUTCOME', 'outcome'], ['MERGE_FAILURE', 'merge_failure'], ['REPORTED', 'reported'], ['LIMIT_REACHED', 'limit_reached']]) {
    assert.ok(block.includes(`${variable}: \${{ needs.agent.outputs.${output} }}`), variable)
  }
  for (const [variable, output] of [['PR_ISSUE', 'pr_issue'], ['STAGE', 'stage']]) {
    assert.ok(block.includes(`${variable}: \${{ needs.select.outputs.${output} }}`), variable)
  }
  assert.match(block, /run: node \.github\/issue-agent\/queue-continuation\.js\n/)
})

test('o campo do disparo manual não fala mais só em PP ou P', () => {
  assert.match(topLevel(workflow), /description: "Número da issue \(vazio: a próxima livre da fila\)"/)
})
