const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const { gate, check } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-gate.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User', login: 'dono' }
const originalFetch = global.fetch

afterEach(() => {
  global.fetch = originalFetch
})

function api({ comment = {}, pull = {}, replies = [], editor = null, edited = null } = {}) {
  const calls = []
  const current = { id: 7, node_id: 'IC_7', body: '@jerry-the-helper atualiza', user: OWNER, issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/3`, ...comment }
  const open = { number: 3, state: 'open', head: { ref: 'feat/1-algo', sha: 'a'.repeat(40), repo: { full_name: REPOSITORY } }, ...pull }
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+&page=\d+/, '')
    const method = options.method || 'GET'
    const sent = options.body ? JSON.parse(options.body) : undefined
    calls.push({ method, where, sent })
    const answer = (payload) => ({ ok: true, status: 200, json: async () => payload })
    if (where === '/graphql') return answer({ data: { node: { editor, lastEditedAt: edited } } })
    if (where.endsWith('/issues/comments/7')) return answer(current)
    if (where.endsWith('/pulls/3')) return answer(open)
    if (method === 'GET' && where.endsWith('/issues/3/comments')) return answer(replies)
    if (where.endsWith('/git/ref/heads/main')) return answer({ object: { sha: 'b'.repeat(40) } })
    return answer({ id: 1 })
  }
  return calls
}

const event = ({ user = OWNER, body = '@jerry-the-helper atualiza', isPull = true } = {}) => ({
  action: 'created',
  issue: { number: 3, ...(isPull ? { pull_request: {} } : {}) },
  comment: { id: 7, user, body },
  repository: { owner: { id: OWNER.id } }
})

const runGate = (payload) => gate({ payload, repository: REPOSITORY, token: 'fluxo' })
const runCheck = () => check({ repository: REPOSITORY, number: 3, commentId: 7, ownerId: OWNER.id, token: 'fluxo' })
const posted = (calls) => calls.filter((call) => call.method === 'POST' && call.where.endsWith('/comments'))
const dispatched = (calls) => calls.filter((call) => call.where.endsWith('/dispatches'))

test('o comentário do dono que marca o Jerry é recebido e só os números seguem', async () => {
  const calls = api()
  await runGate(event({ body: '@jerry-the-helper $(rm -rf /) `x`' }))
  assert.equal(posted(calls).length, 1)
  assert.deepEqual(dispatched(calls)[0].sent, { ref: 'main', inputs: { pull: '3', comment: '7' } })
})

const IGNORED_EVENTS = [
  ['de outra pessoa', { user: { id: 11, type: 'User', login: 'alguem' } }],
  ['de automação', { user: { id: OWNER.id, type: 'Bot', login: 'robo[bot]' } }],
  ['sem marcar o Jerry', { body: 'atualiza' }],
  ['em issue', { isPull: false }]
]

for (const [name, overrides] of IGNORED_EVENTS) {
  test(`comentário ${name} é ignorado em silêncio`, async () => {
    const calls = api()
    await runGate(event(overrides))
    assert.deepEqual(calls, [])
  })
}

test('o pedido válido traz a branch, os commits e o texto do dono lido de novo', async () => {
  api({ comment: { body: '@jerry-the-helper por quê?' } })
  const result = await runCheck()
  assert.deepEqual(result, { go: true, key: 'comment:7', branch: 'feat/1-algo', head: 'a'.repeat(40), main: 'b'.repeat(40), request: '@jerry-the-helper por quê?', bare: false, previous: '' })
})

test('a marcação sozinha é marcada como tal', async () => {
  api({ comment: { body: '@jerry-the-helper' } })
  assert.equal((await runCheck()).bare, true)
})

const SILENT = [
  ['de quem não é o dono', { comment: { user: { id: 11, type: 'User' } } }],
  ['que deixou de marcar o Jerry', { comment: { body: 'deixa' } }],
  ['de outro pull request', { comment: { issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/4` } }],
  ['editado por outra pessoa', { editor: { databaseId: 11 }, edited: '2026-12-24T00:00:00Z' }],
  ['editado por quem não dá para saber', { editor: null, edited: '2026-12-24T00:00:00Z' }]
]

for (const [name, scenario] of SILENT) {
  test(`pedido ${name} não é atendido nem respondido`, async () => {
    const calls = api(scenario)
    assert.equal((await runCheck()).go, false)
    assert.deepEqual(posted(calls), [])
  })
}

test('pedido editado pelo próprio dono é atendido', async () => {
  api({ editor: { databaseId: OWNER.id }, edited: '2026-12-24T00:00:00Z' })
  assert.equal((await runCheck()).go, true)
})

const REFUSED = [
  ['de uma cópia', { head: { ref: 'x', sha: 'a', repo: { full_name: 'outro/repo' } } }, /cópia/],
  ['de cópia apagada', { head: { ref: 'x', sha: 'a', repo: null } }, /cópia/],
  ['fechado', { state: 'closed' }, /fechado/],
  ['da branch principal', { head: { ref: 'main', sha: 'a', repo: { full_name: REPOSITORY } } }, /nunca altero/],
  ['de versão', { head: { ref: 'changeset-release/main', sha: 'a', repo: { full_name: REPOSITORY } } }, /nunca altero/]
]

for (const [name, pull, reason] of REFUSED) {
  test(`pull request ${name} recebe o motivo e nada mais`, async () => {
    const calls = api({ pull })
    assert.equal((await runCheck()).go, false)
    assert.match(posted(calls)[0].sent.body, reason)
  })
}

const BOT = { id: 41898282, type: 'Bot', login: 'github-actions[bot]' }

test('comentário já respondido não é refeito', async () => {
  const calls = api({ replies: [{ user: BOT, body: 'feito\n\n<!-- jerry-pedido:comment:7 -->' }] })
  assert.equal((await runCheck()).go, false)
  assert.deepEqual(posted(calls), [])
})

test('a marca escrita por uma pessoa não bloqueia o pedido', async () => {
  api({ replies: [{ user: OWNER, body: '<!-- jerry-pedido:comment:7 -->' }] })
  assert.equal((await runCheck()).go, true)
})

test('a resposta anterior do Jerry entra como contexto', async () => {
  api({ replies: [{ user: { id: 361794406, type: 'Bot' }, body: 'Qual vale?\n\n<!-- jerry-pedido:comment:5 -->' }, { user: OWNER, body: 'outra coisa' }] })
  assert.match((await runCheck()).previous, /Qual vale\?/)
})

test('encaminhamento que falha é avisado ao dono, sem dizer que o pedido foi recebido', async () => {
  const calls = api()
  const answer = global.fetch
  global.fetch = async (url, options) => (String(url).endsWith('/dispatches') ? { ok: false, status: 500, json: async () => ({}) } : answer(url, options))
  await assert.rejects(runGate(event()), /500/)
  assert.equal(posted(calls).length, 1)
  assert.match(posted(calls)[0].sent.body, /Não consegui encaminhar/)
  assert.doesNotMatch(posted(calls)[0].sent.body, /Recebi|jerry-pedido/)
})
