const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'select-issues.js')
const { writeOutputs, writeSummary, normalizeAuthor, normalizeIssue, fetchIssues, parseMode } = require(scriptPath)

test('writeOutputs grava as saídas de qualquer modo no arquivo', () => {
  const file = path.join(h.tempDir('select-output'), 'out')
  writeOutputs(file, { classify: '3,5', reason: 'motivo' })
  assert.equal(fs.readFileSync(file, 'utf8'), 'classify=3,5\nreason=motivo\n')
})

test('writeSummary acrescenta o motivo ao resumo da execução', () => {
  const file = path.join(h.tempDir('select-summary'), 'summary')
  writeSummary(file, 'motivo')
  assert.match(fs.readFileSync(file, 'utf8'), /motivo/)
})

test('parseMode aceita só size-set e agent', () => {
  assert.equal(parseMode('size-set'), 'size-set')
  assert.equal(parseMode('agent'), 'agent')
  assert.throws(() => parseMode(undefined), /modo/)
  assert.throws(() => parseMode('outro'), /modo/)
})

for (const mode of ['size-set', 'agent']) {
  test(`sem GITHUB_TOKEN o modo ${mode} sai com erro em português`, () => {
    const result = spawnSync('node', [scriptPath, mode], { encoding: 'utf8', env: { PATH: process.env.PATH } })
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /GITHUB_TOKEN/)
  })
}

test('sem o modo o script sai com erro em português', () => {
  const result = spawnSync('node', [scriptPath], { encoding: 'utf8', env: { PATH: process.env.PATH, GITHUB_TOKEN: 'x', GITHUB_REPOSITORY: 'a/b' } })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /modo/)
})

test('autor com caminho de app vira login com [bot]', () => {
  assert.equal(normalizeAuthor({ login: 'claude', resourcePath: '/apps/claude' }), 'claude[bot]')
})

test('usuário comum mantém o login, mesmo chamado claude', () => {
  assert.equal(normalizeAuthor({ login: 'claude', resourcePath: '/claude' }), 'claude')
})

test('autor nulo de conta apagada vira texto vazio', () => {
  assert.equal(normalizeAuthor(null), '')
})

test('normalizeIssue converte o nó da API para o formato da seleção', () => {
  const node = {
    number: 9,
    createdAt: '2026-01-01T00:00:00Z',
    authorAssociation: 'OWNER',
    assignees: { totalCount: 2 },
    labels: { nodes: [{ name: 'Size: P' }] },
    closedByPullRequestsReferences: { totalCount: 1 },
    body: 'depende de #3',
    comments: { nodes: [{ body: 'oi', author: { login: 'claude', resourcePath: '/apps/claude' } }, { body: 'x', author: null }] }
  }
  const normalized = normalizeIssue(node)
  assert.equal(normalized.assignees.length, 2)
  assert.deepEqual(normalized.labels, ['Size: P'])
  assert.equal(normalized.linkedPullRequests, 1)
  assert.equal(normalized.body, 'depende de #3')
  assert.equal(normalizeIssue({ ...node, body: null }).body, '')
  assert.deepEqual(normalized.comments.map((comment) => comment.author), ['claude[bot]', ''])
})

function stubFetch(implementation) {
  const original = globalThis.fetch
  globalThis.fetch = implementation
  return () => {
    globalThis.fetch = original
  }
}

test('falha de rede na API dá erro em português', async () => {
  const restore = stubFetch(async () => {
    throw new TypeError('fetch failed')
  })
  try {
    await assert.rejects(fetchIssues('token', 'a/b'), /Não foi possível falar com a API do GitHub/)
  } finally {
    restore()
  }
})

test('resposta GraphQL sem repositório dá erro em português', async () => {
  const restore = stubFetch(async () => ({ ok: true, json: async () => ({ data: { repository: null } }) }))
  try {
    await assert.rejects(fetchIssues('token', 'a/b'), /repositório a\/b/)
  } finally {
    restore()
  }
})

const { REQUIRED_LABELS } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'issue-vocabulary.js'))
const { runSelection, assertRequiredLabels, hasAgentWorkToday } = require(scriptPath)

function routeFetch(routes) {
  const calls = []
  const restore = stubFetch(async (url, options = {}) => {
    calls.push({ url, method: options.method ?? 'GET' })
    const route = routes.find(([pattern]) => url.includes(pattern))
    if (!route) throw new Error(`sem rota para ${url}`)
    const reply = route[1](url)
    return { ok: reply.status === undefined || reply.status < 400, status: reply.status ?? 200, json: async () => reply.body ?? reply }
  })
  return { calls, restore }
}

function labelsRoute(names) {
  return ['/labels', () => names.map((name) => ({ name }))]
}

const ISSUES_ROUTE = ['/graphql', () => ({ data: { repository: { issues: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } } } })]
const BRANCHES_ROUTE = ['/branches', () => []]
const NOW = new Date('2026-12-24T14:00:00Z')
const CURRENT_RUN = '900'

function runsRoute(runs) {
  return ['/actions/workflows/issue-claude-agent.yml/runs', () => ({ workflow_runs: runs })]
}

function jobsRoute(byRun) {
  return ['/actions/runs/', (url) => {
    const id = url.match(/\/actions\/runs\/(\d+)\/jobs/)[1]
    return { jobs: byRun[id] ?? [] }
  }]
}

const agentJob = (overrides = {}) => ({ name: 'Agente', status: 'completed', conclusion: 'success', ...overrides })
const skippedAgentJob = agentJob({ conclusion: 'skipped' })

test('com todas as etiquetas exigidas a checagem passa e só lê', async () => {
  const { calls, restore } = routeFetch([labelsRoute(REQUIRED_LABELS)])
  try {
    await assertRequiredLabels('token', 'a/b')
    assert.ok(calls.every((call) => call.method === 'GET'))
  } finally {
    restore()
  }
})

test('etiqueta de bloqueio faltando faz a checagem parar e listar o nome', async () => {
  const names = REQUIRED_LABELS.filter((name) => name !== 'aguardando resposta')
  const { restore } = routeFetch([labelsRoute(names)])
  try {
    await assert.rejects(assertRequiredLabels('token', 'a/b'), (error) => /Faltam etiquetas no repositório: aguardando resposta\./.test(error.message))
  } finally {
    restore()
  }
})

test('tamanho faltando faz a seleção parar antes de buscar as issues', async () => {
  const names = REQUIRED_LABELS.filter((name) => name !== 'Size: XG')
  const { calls, restore } = routeFetch([labelsRoute(names), ISSUES_ROUTE, BRANCHES_ROUTE])
  try {
    await assert.rejects(runSelection({ mode: 'size-set', token: 'token', repository: 'a/b' }), /Size: XG/)
    assert.equal(calls.some((call) => call.url.includes('/graphql')), false)
  } finally {
    restore()
  }
})

test('o modo agent também para antes de buscar as issues quando falta etiqueta', async () => {
  const names = REQUIRED_LABELS.filter((name) => name !== 'Size: PP')
  const { calls, restore } = routeFetch([labelsRoute(names), ISSUES_ROUTE, BRANCHES_ROUTE])
  try {
    await assert.rejects(runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, runId: CURRENT_RUN, now: NOW }), /Size: PP/)
    assert.equal(calls.some((call) => call.url.includes('/graphql')), false)
  } finally {
    restore()
  }
})

test('um trabalho do agente começado hoje conta para o limite do dia', async () => {
  const { restore } = routeFetch([runsRoute([{ id: 800, created_at: '2026-12-24T10:00:00Z' }]), jobsRoute({ 800: [agentJob()] })])
  try {
    assert.equal(await hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), true)
  } finally {
    restore()
  }
})

test('execução de hoje com o trabalho do agente pulado não conta', async () => {
  const { restore } = routeFetch([runsRoute([{ id: 800, created_at: '2026-12-24T10:00:00Z' }]), jobsRoute({ 800: [skippedAgentJob] })])
  try {
    assert.equal(await hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), false)
  } finally {
    restore()
  }
})

test('execução em andamento com o agente rodando conta para o limite do dia', async () => {
  const running = agentJob({ status: 'in_progress', conclusion: null })
  const { restore } = routeFetch([runsRoute([{ id: 800, created_at: '2026-12-24T10:00:00Z' }]), jobsRoute({ 800: [running] })])
  try {
    assert.equal(await hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), true)
  } finally {
    restore()
  }
})

test('a própria execução que está fazendo a seleção não conta contra ela mesma', async () => {
  const { calls, restore } = routeFetch([runsRoute([{ id: 900, created_at: '2026-12-24T10:00:00Z' }]), jobsRoute({ 900: [agentJob()] })])
  try {
    assert.equal(await hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), false)
    assert.equal(calls.some((call) => call.url.includes('/actions/runs/900/jobs')), false)
  } finally {
    restore()
  }
})

test('a virada do dia segue o horário de Brasília: trabalho de antes das 03:00 UTC é do dia anterior', async () => {
  const lateNight = new Date('2026-12-24T02:30:00Z')
  const beforeMidnightBrasilia = { id: 800, created_at: '2026-12-23T02:59:00Z' }
  const { restore } = routeFetch([runsRoute([beforeMidnightBrasilia]), jobsRoute({ 800: [agentJob()] })])
  try {
    assert.equal(await hasAgentWorkToday('token', 'a/b', CURRENT_RUN, lateNight), false)
  } finally {
    restore()
  }
})

test('a virada do dia segue o horário de Brasília: trabalho a partir das 03:00 UTC é do dia atual', async () => {
  const lateNight = new Date('2026-12-24T02:30:00Z')
  const startOfBrasiliaDay = { id: 800, created_at: '2026-12-23T03:00:00Z' }
  const { restore } = routeFetch([runsRoute([startOfBrasiliaDay]), jobsRoute({ 800: [agentJob()] })])
  try {
    assert.equal(await hasAgentWorkToday('token', 'a/b', CURRENT_RUN, lateNight), true)
  } finally {
    restore()
  }
})

test('falha ao consultar as execuções encerra com erro em português', async () => {
  const restore = stubFetch(async () => {
    throw new TypeError('fetch failed')
  })
  try {
    await assert.rejects(hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), /Não foi possível falar com a API do GitHub/)
  } finally {
    restore()
  }
})

test('resposta sem a lista de execuções encerra com erro, sem chutar que não houve trabalho', async () => {
  const { restore } = routeFetch([['/actions/workflows/issue-claude-agent.yml/runs', () => ({})]])
  try {
    await assert.rejects(hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), /execuções do agente/)
  } finally {
    restore()
  }
})

test('falha ao ler o trabalho de uma execução encerra com erro', async () => {
  const { restore } = routeFetch([runsRoute([{ id: 800, created_at: '2026-12-24T10:00:00Z' }]), ['/actions/runs/800/jobs', () => ({ status: 404, body: {} })]])
  try {
    await assert.rejects(hasAgentWorkToday('token', 'a/b', CURRENT_RUN, NOW), /respondeu 404/)
  } finally {
    restore()
  }
})

test('pedido manual com número não consulta as execuções do dia', async () => {
  const { calls, restore } = routeFetch([labelsRoute(REQUIRED_LABELS), ISSUES_ROUTE, BRANCHES_ROUTE])
  try {
    const result = await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: '7', runId: CURRENT_RUN, now: NOW })
    assert.equal(result.outputs.reason, 'A issue 7 não foi encontrada entre as issues abertas: ela não existe, está fechada ou é um pull request.')
    assert.equal(calls.some((call) => call.url.includes('/actions/workflows/')), false)
  } finally {
    restore()
  }
})

test('pedido automático sem trabalho hoje entrega a saída da fila e lista o motivo quando não há P', async () => {
  const { restore } = routeFetch([labelsRoute(REQUIRED_LABELS), ISSUES_ROUTE, BRANCHES_ROUTE, runsRoute([]), jobsRoute({})])
  try {
    const result = await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, runId: CURRENT_RUN, now: NOW })
    assert.deepEqual(result.outputs, { pr_issue: '', reason: 'Nenhuma issue PP ou P na fila.' })
  } finally {
    restore()
  }
})
