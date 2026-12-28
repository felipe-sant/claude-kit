const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const { gate } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-gate.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User' }
const OTHER = { id: 11, type: 'User' }
const ASK = '@jerry-the-helper ajusta'
const originalFetch = global.fetch
const originalEnv = { ...process.env }

afterEach(() => {
  global.fetch = originalFetch
  process.env = { ...originalEnv }
})

function api({ lines = [], runs = [], reactionStatus = 201, reactionPayload = { id: 1 }, reactionThrows = false, dispatchStatus = 204, denied = [] } = {}) {
  const calls = []
  process.env.GITHUB_REPOSITORY = REPOSITORY
  process.env.GITHUB_TOKEN = 'fluxo'
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+(&page=\d+)?/, '')
    const method = options.method || 'GET'
    const sent = options.body ? JSON.parse(options.body) : undefined
    const token = options.headers.Authorization.replace('Bearer ', '')
    calls.push({ method, where, sent, token })
    const answer = (payload, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => payload })
    const reacting = where.endsWith('/reactions') || sent?.query?.includes('addReaction')
    if (reacting) {
      if (reactionThrows) throw new Error('sem rede')
      return denied.includes(token) ? answer({}, 403) : answer(reactionPayload, reactionStatus)
    }
    if (h.isRunList(where)) return answer({ workflow_runs: runs })
    if (where.endsWith('/dispatches')) return answer({}, dispatchStatus)
    if (where.endsWith('/pulls/3/comments')) return answer(lines)
    if (method === 'GET' && where.endsWith('/issues/3/comments')) return answer([])
    return answer({ id: 1 })
  }
  return calls
}

const payloadOf = (extra) => ({ repository: { owner: { id: OWNER.id } }, ...extra })
const pull = { number: 3, head: { repo: { full_name: REPOSITORY } } }
const commentEvent = (user = OWNER, body = ASK) => ({ event: 'issue_comment', payload: payloadOf({ issue: { number: 3, pull_request: {} }, comment: { id: 7, user, body } }) })
const lineEvent = (user = OWNER, body = ASK) => ({ event: 'pull_request_review_comment', payload: payloadOf({ pull_request: pull, comment: { id: 61, user, body, pull_request_review_id: 50 } }) })
const reviewEvent = (user = OWNER, body = ASK) => ({ event: 'pull_request_review', payload: payloadOf({ pull_request: pull, review: { id: 50, node_id: 'PRR_50', user, body } }) })
const run = (received) => gate({ ...received, repository: REPOSITORY, token: 'fluxo' })
const rest = (calls) => calls.filter((call) => call.where.endsWith('/reactions'))
const graph = (calls) => calls.filter((call) => call.sent?.query?.includes('addReaction'))
const reactions = (calls) => [...rest(calls), ...graph(calls)]
const COMMENT_PATH = `/repos/${REPOSITORY}/issues/comments/7/reactions`
const LINE_PATH = `/repos/${REPOSITORY}/pulls/comments/61/reactions`
const mentioning = [{ id: 60, user: OWNER, body: 'sem marcar', pull_request_review_id: 50 }, { id: 61, user: OWNER, body: ASK, pull_request_review_id: 50 }]

for (const [name, runs] of [['fila vazia', []], ['fila ocupada', [{ status: 'queued' }]]]) {
  test(`comentário geral ganha olhos com a ${name}, pela conta do Jerry`, async () => {
    process.env.ISSUE_COMMENT_TOKEN = 'jerry'
    const calls = api({ runs })
    await run(commentEvent())
    assert.deepEqual(reactions(calls).map((call) => [call.where, call.sent, call.token]), [[COMMENT_PATH, { content: 'eyes' }, 'jerry']])
  })
}

test('comentário geral cai no token da automação quando o do Jerry é recusado', async () => {
  process.env.ISSUE_COMMENT_TOKEN = 'jerry'
  const calls = api({ denied: ['jerry'] })
  await run(commentEvent())
  assert.deepEqual(reactions(calls).map((call) => call.token), ['jerry', 'fluxo'])
})

test('comentário em linha ganha olhos nele mesmo, pela automação', async () => {
  process.env.ISSUE_COMMENT_TOKEN = 'jerry'
  const calls = api()
  await run(lineEvent())
  assert.deepEqual(reactions(calls).map((call) => [call.where, call.sent, call.token]), [[LINE_PATH, { content: 'eyes' }, 'fluxo']])
})

test('revisão que marca no texto ganha olhos na própria revisão', async () => {
  const calls = api()
  await run(reviewEvent())
  assert.equal(rest(calls).length, 0)
  assert.deepEqual(graph(calls).map((call) => [call.where, call.sent.variables, call.token]), [['/graphql', { subject: 'PRR_50' }, 'fluxo']])
  assert.match(graph(calls)[0].sent.query, /content: EYES/)
})

test('revisão que só marca em uma linha ganha olhos na linha que marcou', async () => {
  const calls = api({ lines: mentioning })
  await run(reviewEvent(OWNER, ''))
  assert.deepEqual(reactions(calls).map((call) => call.where), [LINE_PATH])
})

test('a reação vem depois do encaminhamento', async () => {
  const calls = api()
  await run(commentEvent())
  assert.equal(calls.findIndex((call) => call.where.endsWith('/reactions')) > calls.findIndex((call) => call.where.endsWith('/dispatches')), true)
})

const REFUSED = [
  ['comentário de quem não é o dono', commentEvent(OTHER)],
  ['comentário sem marcar o Jerry', commentEvent(OWNER, 'oi')],
  ['linha de quem não é o dono', lineEvent(OTHER)],
  ['linha sem marcar o Jerry', lineEvent(OWNER, 'oi')],
  ['revisão de quem não é o dono', reviewEvent(OTHER)],
  ['revisão sem marcação em lugar nenhum', reviewEvent(OWNER, 'oi')]
]

for (const [name, received] of REFUSED) {
  test(`${name} não ganha reação`, async () => {
    const calls = api()
    await run(received)
    assert.deepEqual(reactions(calls), [])
  })
}

for (const [name, received] of [['comentário', commentEvent()], ['linha', lineEvent()], ['revisão', reviewEvent()]]) {
  test(`${name} que não consegue ser encaminhado não ganha reação`, async () => {
    const calls = api({ dispatchStatus: 404 })
    await assert.rejects(run(received))
    assert.deepEqual(reactions(calls), [])
  })

  for (const [how, options] of [['é recusada', { reactionStatus: 403 }], ['já existe', { reactionStatus: 200 }], ['dá erro de validação', { reactionStatus: 422 }], ['não chega ao GitHub', { reactionThrows: true }], ['volta com erro no corpo', { reactionStatus: 200, reactionPayload: { errors: [{ message: 'x' }] } }]]) {
    test(`${name}: quando a reação ${how}, o pedido segue e o aviso de fila sai`, async () => {
      const calls = api({ ...options, runs: [{ status: 'queued' }] })
      await run(received)
      assert.equal(calls.filter((call) => call.where.endsWith('/dispatches')).length, 1)
      assert.equal(calls.filter((call) => call.method === 'POST' && call.where.endsWith('/issues/3/comments')).length, 1)
    })
  }
}

test('outro evento de revisão já encaminhada não reage de novo', async () => {
  const calls = api({ runs: [{ status: 'completed', conclusion: 'success', event: 'workflow_dispatch', head_branch: 'main', display_title: 'Pedido do PR 3 (review:50)' }] })
  await run(lineEvent())
  assert.deepEqual(reactions(calls), [])
})

const comments = (calls) => calls.filter((call) => call.method === 'POST' && call.where.endsWith('/issues/3/comments'))

async function logOf(work) {
  const lines = []
  const original = console.log
  console.log = (...parts) => lines.push(parts.join(' '))
  try {
    await work()
  } finally {
    console.log = original
  }
  return lines.join('\n')
}

for (const [name, received, options, reason] of [
  ['no comentário geral', commentEvent(), { reactionStatus: 403 }, /Não consegui reagir: .*403/],
  ['na linha', lineEvent(), { reactionStatus: 403 }, /Não consegui reagir: .*403/],
  ['na revisão', reviewEvent(), { reactionStatus: 200, reactionPayload: { errors: [{ message: 'Resource not accessible by integration' }] } }, /Não consegui reagir: .*Resource not accessible by integration/]
]) {
  test(`quando a reação falha ${name}, o registro diz o motivo`, async () => {
    api(options)
    assert.match(await logOf(() => run(received)), reason)
  })
}

test('a reação e o aviso usam o mesmo token de comentário', async () => {
  process.env.ISSUE_COMMENT_TOKEN = 'comentario'
  process.env.ISSUE_REACTION_TOKEN = 'reacao'
  const calls = api({ runs: [{ status: 'queued' }] })
  await run(commentEvent())
  assert.deepEqual([...rest(calls), ...comments(calls)].map((call) => call.token), ['comentario', 'comentario'])
})

test('quando cai no token da automação, o registro diz o motivo', async () => {
  process.env.ISSUE_COMMENT_TOKEN = 'comentario'
  const calls = api({ denied: ['comentario'] })
  const log = await logOf(() => run(commentEvent()))
  assert.deepEqual(rest(calls).map((call) => call.token), ['comentario', 'fluxo'])
  assert.match(log, /token do Jerry foi recusado \(403\).*reactions/)
  assert.doesNotMatch(log, /comentario|fluxo/)
})
