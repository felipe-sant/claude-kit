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
    closedByPullRequestsReferences: { totalCount: 1, nodes: [] },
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
const { runSelection, assertRequiredLabels, fetchTriedToday, normalizeIssue: toIssue } = require(scriptPath)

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
const PULLS_ROUTE = ['/pulls?state=open', () => []]
const NOW = new Date('2026-12-24T14:00:00Z')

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
const announceJob = (number, stage, overrides = {}) => ({ name: `Anúncio #${number} (${stage})`, status: 'completed', conclusion: 'success', completed_at: '2026-12-24T10:00:00Z', run_attempt: 1, ...overrides })
const endedAgentJob = (completedAt, overrides = {}) => agentJob({ completed_at: completedAt, run_attempt: 1, ...overrides })

async function triedWith(jobs, now = NOW, run = { id: 800, created_at: '2026-12-24T10:00:00Z' }) {
  const { calls, restore } = routeFetch([runsRoute([run]), jobsRoute({ 800: jobs })])
  try {
    return { pairs: [...(await fetchTriedToday('token', 'a/b', now))].sort(), calls }
  } finally {
    restore()
  }
}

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
  const names = REQUIRED_LABELS.filter((name) => name !== 'Aguardando Resposta')
  const { restore } = routeFetch([labelsRoute(names)])
  try {
    await assert.rejects(assertRequiredLabels('token', 'a/b'), (error) => /Faltam etiquetas no repositório: Aguardando Resposta\./.test(error.message))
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
    await assert.rejects(runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, now: NOW }), /Size: PP/)
    assert.equal(calls.some((call) => call.url.includes('/graphql')), false)
  } finally {
    restore()
  }
})

test('o anúncio de hoje vira a dupla de issue e fase já tentada', async () => {
  const { pairs, calls } = await triedWith([announceJob(12, 'build'), endedAgentJob('2026-12-24T11:00:00Z')])
  assert.deepEqual(pairs, ['12:build'])
  assert.ok(calls.some((call) => call.url.includes('/actions/runs/800/jobs?filter=all')))
})

test('anúncio pulado, com nome sem valores ou de outro trabalho não conta', async () => {
  const { pairs } = await triedWith([
    announceJob(12, 'build', { conclusion: 'skipped' }),
    { name: 'Anúncio #${{ needs.select.outputs.pr_issue }} (${{ needs.select.outputs.stage }})', status: 'completed', conclusion: 'success' },
    agentJob({ name: 'Publicação' })
  ])
  assert.deepEqual(pairs, [])
})

test('a virada do dia vale pelo fim do trabalho do agente: começou ontem e terminou hoje conta', async () => {
  const run = { id: 800, created_at: '2026-12-23T12:00:00Z' }
  const jobs = [announceJob(12, 'small', { completed_at: '2026-12-24T02:00:00Z' }), endedAgentJob('2026-12-24T03:00:00Z')]
  assert.deepEqual((await triedWith(jobs, NOW, run)).pairs, ['12:small'])
})

test('trabalho do agente terminado antes das 03:00 UTC é do dia anterior', async () => {
  const run = { id: 800, created_at: '2026-12-23T12:00:00Z' }
  const jobs = [announceJob(12, 'small', { completed_at: '2026-12-24T02:00:00Z' }), endedAgentJob('2026-12-24T02:59:59Z')]
  assert.deepEqual((await triedWith(jobs, NOW, run)).pairs, [])
})

test('sem o trabalho do agente, vale o fim do anúncio', async () => {
  const skipped = endedAgentJob('2026-12-23T12:00:00Z', { conclusion: 'skipped' })
  assert.deepEqual((await triedWith([announceJob(12, 'spec'), skipped])).pairs, ['12:spec'])
  assert.deepEqual((await triedWith([announceJob(12, 'spec', { completed_at: '2026-12-23T12:00:00Z' })])).pairs, [])
})

test('agente ainda rodando conta como hoje, mesmo anunciado ontem', async () => {
  const run = { id: 800, created_at: '2026-12-23T12:00:00Z' }
  const jobs = [announceJob(12, 'build', { completed_at: '2026-12-23T12:00:00Z' }), agentJob({ status: 'in_progress', conclusion: null, completed_at: null, run_attempt: 1 })]
  assert.deepEqual((await triedWith(jobs, NOW, run)).pairs, ['12:build'])
})

test('cada tentativa da mesma execução casa o anúncio com o agente dela', async () => {
  const jobs = [
    announceJob(12, 'build', { completed_at: '2026-12-23T12:00:00Z' }),
    endedAgentJob('2026-12-23T13:00:00Z'),
    announceJob(14, 'small', { run_attempt: 2 }),
    endedAgentJob('2026-12-24T11:00:00Z', { run_attempt: 2 })
  ]
  assert.deepEqual((await triedWith(jobs)).pairs, ['14:small'])
})

test('execução criada há mais de dois dias não é consultada', async () => {
  const run = { id: 800, created_at: '2026-12-23T02:59:00Z' }
  const { pairs, calls } = await triedWith([announceJob(12, 'small')], NOW, run)
  assert.deepEqual(pairs, [])
  assert.equal(calls.some((call) => call.url.includes('/actions/runs/800/jobs')), false)
})

test('os trabalhos de uma execução são lidos em todas as páginas', async () => {
  const filler = Array.from({ length: 100 }, () => agentJob({ name: 'Escolha' }))
  const { restore } = routeFetch([runsRoute([{ id: 800, created_at: '2026-12-24T10:00:00Z' }]), ['/actions/runs/800/jobs', (url) => ({ jobs: url.endsWith('&page=1') ? filler : [announceJob(12, 'small')] })]])
  try {
    assert.deepEqual([...(await fetchTriedToday('token', 'a/b', NOW))], ['12:small'])
  } finally {
    restore()
  }
})

test('falha ao consultar as execuções encerra com erro em português', async () => {
  const restore = stubFetch(async () => {
    throw new TypeError('fetch failed')
  })
  try {
    await assert.rejects(fetchTriedToday('token', 'a/b', NOW), /Não foi possível falar com a API do GitHub/)
  } finally {
    restore()
  }
})

test('resposta sem a lista de execuções encerra com erro, sem chutar que não houve trabalho', async () => {
  const { restore } = routeFetch([['/actions/workflows/issue-claude-agent.yml/runs', () => ({})]])
  try {
    await assert.rejects(fetchTriedToday('token', 'a/b', NOW), /execuções do agente/)
  } finally {
    restore()
  }
})

test('falha ao ler o trabalho de uma execução encerra com erro', async () => {
  const { restore } = routeFetch([runsRoute([{ id: 800, created_at: '2026-12-24T10:00:00Z' }]), ['/actions/runs/800/jobs', () => ({ status: 404, body: {} })]])
  try {
    await assert.rejects(fetchTriedToday('token', 'a/b', NOW), /respondeu 404/)
  } finally {
    restore()
  }
})

test('anúncio ou agente que terminou em falha ou cancelado continua contando como tentativa', async () => {
  for (const conclusion of ['failure', 'cancelled']) {
    assert.deepEqual((await triedWith([announceJob(12, 'small', { conclusion })])).pairs, ['12:small'], `anúncio ${conclusion}`)
    assert.deepEqual((await triedWith([announceJob(12, 'small'), endedAgentJob('2026-12-24T11:00:00Z', { conclusion })])).pairs, ['12:small'], `agente ${conclusion}`)
  }
})

test('o comentário da issue traz a data de atualização', () => {
  const node = issueNode(3, ['Size: P'], [{ body: 'x', updatedAt: '2026-12-24T12:00:00Z', author: null }])
  assert.equal(toIssue(node).comments[0].updatedAt, '2026-12-24T12:00:00Z')
})

test('pedido manual com número não consulta as execuções do dia', async () => {
  const { calls, restore } = routeFetch([labelsRoute(REQUIRED_LABELS), ISSUES_ROUTE, BRANCHES_ROUTE, PULLS_ROUTE])
  try {
    const result = await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: '7', now: NOW })
    assert.equal(result.outputs.reason, 'A issue 7 não foi encontrada entre as issues abertas: ela não existe, está fechada ou é um pull request.')
    assert.equal(calls.some((call) => call.url.includes('/actions/workflows/')), false)
  } finally {
    restore()
  }
})

test('pedido automático sem nada tentado entrega a saída da fila e lista o motivo quando não há P', async () => {
  const { restore } = routeFetch([labelsRoute(REQUIRED_LABELS), ISSUES_ROUTE, BRANCHES_ROUTE, PULLS_ROUTE, runsRoute([]), jobsRoute({})])
  try {
    const result = await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, now: NOW })
    assert.deepEqual(result.outputs, { pr_issue: '', reason: 'Nenhuma issue PP, P, M ou G na fila.', stage: '', spec_branch: '', spec_pull: '' })
  } finally {
    restore()
  }
})

function issueNode(number, labels, comments = []) {
  return {
    number,
    createdAt: '2025-01-01T00:00:00Z',
    body: '',
    authorAssociation: 'OWNER',
    assignees: { totalCount: 0 },
    labels: { nodes: labels.map((name) => ({ name })) },
    closedByPullRequestsReferences: { totalCount: 0, nodes: [] },
    comments: { nodes: comments }
  }
}

function issuesRoute(nodes) {
  return ['/graphql', () => ({ data: { repository: { issues: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } } })]
}

function pullsRoute(pulls) {
  return ['/pulls?state=open', () => pulls]
}

const APPROVED_LABELS = [{ name: 'Spec' }, { name: 'Spec Aprovada' }]

function approvedPullNode(issueNumber, overrides = {}) {
  return specPullNode(issueNumber, { labels: APPROVED_LABELS, body: 'Texto.\n\nAberto pelo agente de issues.', ...overrides })
}

function eventsRoute(events) {
  return ['/events', () => events]
}

const labeled = (type, name = 'Spec Aprovada') => ({ event: 'labeled', label: { name }, actor: { type } })

function specPullNode(issueNumber, overrides = {}) {
  return { number: 500 + issueNumber, head: { ref: `feat/${issueNumber}-especificacao`, repo: { full_name: 'a/b' } }, labels: [{ name: 'Spec' }], ...overrides }
}

const NEW_MARK_BY_BOT = { body: '<!-- jerry-classificacao: nova -->\n\nTamanho definido pelo agente de issues: M.', author: { login: 'claude', resourcePath: '/apps/claude' } }

async function selectOnApi(routes) {
  const { calls, restore } = routeFetch([labelsRoute(REQUIRED_LABELS), BRANCHES_ROUTE, runsRoute([]), jobsRoute({}), ...routes])
  try {
    const result = await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, now: NOW })
    return { result, calls }
  } finally {
    restore()
  }
}

test('a seleção pede os pull requests abertos e retoma a M aprovada pela branch e pelo pull request dele', async () => {
  const { result, calls } = await selectOnApi([issuesRoute([issueNode(7, ['Size: M', 'Spec Aprovada'], [NEW_MARK_BY_BOT])]), pullsRoute([approvedPullNode(7)]), eventsRoute([labeled('User')])])
  assert.deepEqual(result.outputs, { pr_issue: 7, reason: 'Retomada da issue 7: a especificação foi aprovada.', stage: 'build', spec_branch: 'feat/7-especificacao', spec_pull: 507 })
  assert.ok(calls.some((call) => call.url.includes('/pulls?state=open')))
})

test('pull request de especificação de repositório apagado, sem head.repo, não conta na retomada', async () => {
  const fork = approvedPullNode(7, { head: { ref: 'feat/7-especificacao', repo: null } })
  const { result } = await selectOnApi([issuesRoute([issueNode(7, ['Size: M', 'Spec Aprovada'], [NEW_MARK_BY_BOT])]), pullsRoute([fork])])
  assert.deepEqual(result.outputs, { pr_issue: 7, reason: 'Especificação da issue 7.', stage: 'spec', spec_branch: '', spec_pull: '' })
})

const approvedOnly = (events, pulls = [approvedPullNode(7)]) => [issuesRoute([issueNode(7, ['Size: M'], [NEW_MARK_BY_BOT])]), pullsRoute(pulls), eventsRoute(events)]

test('a aprovação é conferida com uma leitura dos eventos por pull request aprovado do Jerry, e nenhuma pelos outros', async () => {
  const others = [specPullNode(8, { body: 'Aberto pelo agente de issues.' }), approvedPullNode(9, { body: 'Correção.' })]
  const { calls } = await selectOnApi(approvedOnly([labeled('User')], [approvedPullNode(7), ...others]))
  assert.deepEqual(calls.filter((call) => call.url.includes('/events')).map((call) => call.url), ['https://api.github.com/repos/a/b/issues/507/events?per_page=100&page=1'])
})

test('a etiqueta posta por robô não conta na leitura da fila', async () => {
  const { result } = await selectOnApi(approvedOnly([labeled('User'), { event: 'unlabeled', label: { name: 'Spec Aprovada' }, actor: { type: 'User' } }, labeled('Bot')]))
  assert.equal(result.outputs.pr_issue, '')
})

test('a etiqueta posta por autor apagado, sem ator, não aprova', async () => {
  const { result } = await selectOnApi(approvedOnly([{ ...labeled('User'), actor: null }]))
  assert.equal(result.outputs.pr_issue, '')
})

test('vale quem pôs a etiqueta por último, e outras etiquetas não entram na conta', async () => {
  const { result } = await selectOnApi(approvedOnly([labeled('Bot'), labeled('User'), labeled('Bot', 'Spec')]))
  assert.equal(result.outputs.stage, 'build')
})

test('quem pôs a etiqueta é procurado além da primeira página de eventos', async () => {
  const first = Array.from({ length: 100 }, () => labeled('Bot'))
  const routes = approvedOnly([])
  routes[2] = ['/events', (url) => (url.endsWith('&page=1') ? first : [labeled('User')])]
  const { result } = await selectOnApi(routes)
  assert.equal(result.outputs.stage, 'build')
})

test('sem conseguir ler quem pôs a etiqueta, a seleção para com erro', async () => {
  await assert.rejects(selectOnApi(approvedOnly([])), /Não foi possível saber quem pôs a etiqueta "Spec Aprovada" no pull request 507/)
  const routes = approvedOnly([])
  routes[2] = ['/events', () => ({ status: 500, body: {} })]
  await assert.rejects(selectOnApi(routes), /respondeu 500/)
})

test('a marca nova de robô reconhecido, lida pelo GraphQL, libera a M antiga para a especificação', async () => {
  const { result } = await selectOnApi([issuesRoute([issueNode(8, ['Size: M'], [NEW_MARK_BY_BOT])]), pullsRoute([])])
  assert.deepEqual(result.outputs, { pr_issue: 8, reason: 'Especificação da issue 8.', stage: 'spec', spec_branch: '', spec_pull: '' })
})

test('M antiga sem a marca nova não entra na fila pela API', async () => {
  const { result } = await selectOnApi([issuesRoute([issueNode(9, ['Size: M'], [{ body: 'comentário comum', author: null }])]), pullsRoute([])])
  assert.equal(result.outputs.pr_issue, '')
  assert.equal(result.outputs.reason, 'Nenhuma issue PP, P, M ou G na fila.')
})

for (const label of ['Spec', 'Spec Aprovada']) {
  test(`sem a etiqueta "${label}" o modo agent para antes de buscar as issues`, async () => {
    const names = REQUIRED_LABELS.filter((name) => name !== label)
    const { calls, restore } = routeFetch([labelsRoute(names), issuesRoute([]), BRANCHES_ROUTE, PULLS_ROUTE])
    try {
      await assert.rejects(runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, now: NOW }), new RegExp(`Faltam etiquetas no repositório: ${label}\\.`))
      assert.equal(calls.some((call) => call.url.includes('/graphql')), false)
    } finally {
      restore()
    }
  })
}

test('a seleção lê a pasta de especificações da principal e não escreve outra para a issue que já tem', () => {
  const root = h.tempDir('selecao')
  const stub = path.join(root, 'api.js')
  const issue = { number: 7, createdAt: '2025-01-01T00:00:00Z', body: '', authorAssociation: 'OWNER', assignees: { totalCount: 0 }, labels: { nodes: [{ name: 'Size: M' }] }, closedByPullRequestsReferences: { totalCount: 0, nodes: [] }, comments: { nodes: [] } }
  h.write(stub, `globalThis.fetch = async (url) => {
  const answer = (payload) => ({ ok: true, status: 200, json: async () => payload })
  if (url.endsWith('/graphql')) return answer({ data: { repository: { issues: { pageInfo: { hasNextPage: false }, nodes: [${JSON.stringify(issue)}] } } } })
  if (url.includes('/labels')) return answer(${JSON.stringify(REQUIRED_LABELS.map((name) => ({ name })))})
  return answer([])
}
`)
  h.write(path.join(root, '.specs', 'feat-7-algo.md'), '# Algo\n')
  const script = path.join(h.repoRoot, '.github', 'issue-agent', 'select-issues.js')
  const result = spawnSync(process.execPath, ['-r', stub, script, 'agent'], { cwd: root, encoding: 'utf8', env: { PATH: process.env.PATH, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'a/b', REQUESTED_ISSUE: '7' } })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /já tem especificação na principal/)
})

test('a seleção automática pula a dupla tentada hoje e conta os pull requests do agente pela descrição', async () => {
  const announced = { id: 800, created_at: '2026-12-24T10:00:00Z' }
  const jerry = (number) => ({ number, body: 'Aberto pelo agente de issues.', head: { ref: `fix/${number}-x`, repo: { full_name: 'a/b' } }, labels: [] })
  const run = async (pulls) => {
    const { restore } = routeFetch([labelsRoute(REQUIRED_LABELS), BRANCHES_ROUTE, runsRoute([announced]), jobsRoute({ 800: [announceJob(7, 'small')] }), issuesRoute([issueNode(7, ['Size: P']), issueNode(8, ['Size: P'])]), pullsRoute(pulls)])
    try {
      return (await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, now: NOW })).outputs
    } finally {
      restore()
    }
  }
  assert.equal((await run([])).pr_issue, 8)
  assert.equal((await run([jerry(901), jerry(902), jerry(903)])).reason, 'Há 3 pull requests esperando você: #901, #902, #903.')
})

const HISTORY_RUNS = '/actions/workflows/issue-claude-agent.yml/runs'

async function automaticSelection(routes) {
  const { restore } = routeFetch([labelsRoute(REQUIRED_LABELS), BRANCHES_ROUTE, PULLS_ROUTE, ...routes])
  try {
    return (await runSelection({ mode: 'agent', token: 'token', repository: 'a/b', requested: null, now: NOW })).outputs
  } finally {
    restore()
  }
}

test('a seleção encerra com erro, sem escolher, quando as tentativas do dia não podem ser lidas', async () => {
  const routes = [issuesRoute([issueNode(8, ['Size: P'])]), [HISTORY_RUNS, () => ({ status: 404, body: {} })]]
  await assert.rejects(automaticSelection(routes), /respondeu 404/)
})

test('a seleção pula a tentativa que está na segunda página de execuções', async () => {
  const recent = (id) => ({ id, created_at: '2026-12-24T10:00:00Z' })
  const firstPage = Array.from({ length: 100 }, (_, index) => recent(index + 1))
  const routes = [
    issuesRoute([issueNode(7, ['Size: P']), issueNode(8, ['Size: P'])]),
    [HISTORY_RUNS, (url) => ({ workflow_runs: url.endsWith('&page=1') ? firstPage : [recent(500)] })],
    jobsRoute({ 500: [announceJob(7, 'small')] })
  ]
  assert.equal((await automaticSelection(routes)).pr_issue, 8)
})

test('a seleção pula a issue com falha comentada hoje e volta a ela se a falha é de ontem', async () => {
  const failed = (updatedAt) => issueNode(7, ['Size: P'], [{ body: '<!-- issue-agent-falha -->', updatedAt, author: { login: 'claude', resourcePath: '/apps/claude' } }])
  const select = (node) => automaticSelection([issuesRoute([node]), runsRoute([]), jobsRoute({})])
  assert.equal((await select(failed('2026-12-24T12:00:00Z'))).pr_issue, '')
  assert.equal((await select(failed('2026-12-23T12:00:00Z'))).pr_issue, 7)
})

const HISTORY_REASON = 'Não deu para ler o que já foi tentado hoje, por isso nada começou. Rode de novo mais tarde, ou peça a issue pelo número.'

for (const [script, extraEnv] of [['select-issues.js', {}], ['queue-continuation.js', { AGENT_OUTCOME: 'success', PR_ISSUE: '7', STAGE: 'small', GITHUB_RUN_ID: '1' }]]) {
  test(`sem conseguir ler as tentativas, ${script} termina com erro e põe no resumo um motivo sem endereço técnico`, () => {
    const dir = h.tempDir('historico-')
    const preload = path.join(dir, 'fetch.js')
    const summary = path.join(dir, 'summary')
    h.write(preload, `global.fetch = async (url) => {
  if (url.includes('/actions/')) return { ok: false, status: 404, json: async () => ({}) }
  const body = url.includes('/labels') ? ${JSON.stringify(REQUIRED_LABELS.map((name) => ({ name })))}
    : url.includes('/graphql') ? { data: { repository: { issues: { nodes: [], pageInfo: { hasNextPage: false } } } } }
    : []
  return { ok: true, status: 200, json: async () => body }
}
`)
    const env = { PATH: process.env.PATH, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'a/b', GITHUB_STEP_SUMMARY: summary, ...extraEnv }
    const args = ['--require', preload, path.join(h.repoRoot, '.github', 'issue-agent', script)]
    const run = spawnSync(process.execPath, script === 'select-issues.js' ? [...args, 'agent'] : args, { env, cwd: dir, encoding: 'utf8' })
    assert.equal(run.status, 1)
    assert.match(run.stderr, /respondeu 404/)
    assert.equal(fs.readFileSync(summary, 'utf8'), `${HISTORY_REASON}\n`)
  })
}
