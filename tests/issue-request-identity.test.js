const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const { gate, check } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-gate.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User' }
const ACTIONS = { id: 41898282, type: 'Bot' }
const JERRY = { id: 361794406, type: 'Bot' }
const PULL_API = `https://api.github.com/repos/${REPOSITORY}/pulls/3`
const originalFetch = global.fetch
const originalEnv = { ...process.env }

afterEach(() => {
  global.fetch = originalFetch
  process.env = { ...originalEnv }
})

const review = { id: 50, node_id: 'R', user: OWNER, body: '@jerry-the-helper ajusta', submitted_at: '2026-12-24T11:00:00Z', pull_request_url: PULL_API }

function api({ replies = [], denied = [] } = {}) {
  const calls = []
  process.env.GITHUB_REPOSITORY = REPOSITORY
  process.env.GITHUB_TOKEN = 'fluxo'
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+&page=\d+/, '')
    const method = options.method || 'GET'
    const token = options.headers.Authorization.replace('Bearer ', '')
    calls.push({ method, where, token, sent: options.body ? JSON.parse(options.body) : undefined })
    const answer = (payload, status = 200) => ({ ok: status === 200, status, json: async () => payload })
    if (method === 'POST' && where.endsWith('/comments') && denied.includes(token)) return answer({}, 403)
    if (h.isRunList(where)) return answer(h.busyQueue())
    if (where === '/graphql') return answer(h.conversationGraphql(JSON.parse(options.body)) || { data: { node: { lastEditedAt: null } } })
    if (where.endsWith('/pulls/3/reviews')) return answer([review])
    if (where.endsWith('/pulls/3/comments')) return answer([])
    if (where.endsWith('/issues/comments/7')) return answer({ id: 7, node_id: 'C', body: '@jerry-the-helper atualiza', user: OWNER, created_at: '2026-12-24T11:00:00Z', issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/3` })
    if (where.endsWith('/pulls/3')) return answer({ state: 'open', head: { ref: 'feat/1-x', sha: 'a', repo: { full_name: REPOSITORY } } })
    if (method === 'GET' && where.endsWith('/issues/3/comments')) return answer(replies)
    if (where.endsWith('/git/ref/heads/main')) return answer({ object: { sha: 'b' } })
    return answer({ id: 1 })
  }
  return calls
}

const event = (user = OWNER, body = '@jerry-the-helper atualiza') => ({ issue: { number: 3, pull_request: {} }, comment: { id: 7, user, body }, repository: { owner: { id: OWNER.id } } })
const runGate = (payload) => gate({ payload, repository: REPOSITORY, token: 'fluxo' })
const runCheck = (extra) => check({ repository: REPOSITORY, number: 3, commentId: 7, ownerId: OWNER.id, token: 'fluxo', ...extra })
const comments = (calls) => calls.filter((call) => call.method === 'POST' && call.where.endsWith('/issues/3/comments'))

test('com o token do aplicativo, só o comentário usa ele: leitura e encaminhamento seguem com o da automação', async () => {
  process.env.ISSUE_COMMENT_TOKEN = 'jerry'
  const calls = api()
  await runGate(event())
  assert.deepEqual(comments(calls).map((call) => call.token), ['jerry'])
  assert.deepEqual(calls.filter((call) => call.where.endsWith('/dispatches')).map((call) => call.token), ['fluxo'])
  const checked = api({ replies: [] })
  await runCheck()
  assert.deepEqual([...new Set(checked.map((call) => call.token))], ['fluxo'])
})

for (const [name, token] of [['sem o token do aplicativo', ''], ['com o token do aplicativo recusado', 'jerry']]) {
  test(`${name}, o aviso sai pela automação`, async () => {
    process.env.ISSUE_COMMENT_TOKEN = token
    const calls = api({ denied: ['jerry'] })
    await runGate(event())
    assert.equal(comments(calls).at(-1).token, 'fluxo')
  })
}

for (const [name, user] of [['o Jerry', JERRY], ['a automação', ACTIONS]]) {
  test(`comentário feito por ${name} não aciona o porteiro, mesmo marcando o Jerry`, async () => {
    const calls = api()
    await runGate(event(user))
    assert.deepEqual(calls, [])
  })
}

test('nenhum aviso do porteiro marca alguém, para não acionar outro fluxo', async () => {
  const calls = api()
  await runGate(event())
  for (const call of comments(calls)) assert.doesNotMatch(call.sent.body, /@/)
})

for (const [name, author] of [['pelo Jerry', JERRY], ['pela automação', ACTIONS]]) {
  test(`a marca de respondido escrita ${name} vale`, async () => {
    api({ replies: [{ user: author, body: '<!-- jerry-pedido:comment:7 -->' }] })
    assert.deepEqual(await runCheck(), { go: false })
  })

  test(`a marca de recebido escrita ${name} vale`, async () => {
    const calls = api({ replies: [{ user: author, body: '<!-- jerry-recebido:review:50 -->' }] })
    await gate({ payload: { review, pull_request: { number: 3, head: { repo: { full_name: REPOSITORY } } }, repository: { owner: { id: OWNER.id } } }, event: 'pull_request_review', repository: REPOSITORY, token: 'fluxo' })
    assert.deepEqual(calls.filter((call) => call.where.endsWith('/dispatches')), [])
  })
}

for (const [first, second] of [[ACTIONS, JERRY], [JERRY, ACTIONS]]) {
  test(`com marcas das duas contas no mesmo pull request, vale a pergunta mais recente, de ${second.id}`, async () => {
    const question = (user, id) => ({ user, node_id: `Q${id}`, created_at: '2026-12-24T10:00:00Z', body: `<!-- jerry-confirma:RN-0${id} -->\n<!-- jerry-pedido:comment:${id} -->` })
    api({ replies: [question(first, 1), question(second, 2)] })
    assert.equal((await runCheck()).confirmable, 'RN-02')
  })
}
