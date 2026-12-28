const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const { gate, check, writeCheck } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-gate.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User', login: 'dono' }
const originalFetch = global.fetch

afterEach(() => {
  global.fetch = originalFetch
  h.cleanup()
})

function api({ comment = {}, pull = {}, replies = [], editor = null, edited = null, edits = {} } = {}) {
  const calls = []
  const current = { id: 7, node_id: 'IC_7', body: '@jerry-the-helper atualiza', user: OWNER, issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/3`, ...comment }
  const open = { number: 3, state: 'open', head: { ref: 'feat/1-algo', sha: 'a'.repeat(40), repo: { full_name: REPOSITORY } }, ...pull }
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+&page=\d+/, '')
    const method = options.method || 'GET'
    const sent = options.body ? JSON.parse(options.body) : undefined
    calls.push({ method, where, sent })
    const answer = (payload) => ({ ok: true, status: 200, json: async () => payload })
    if (h.isRunList(where)) return answer(h.busyQueue())
    if (where === '/graphql') return answer(h.conversationGraphql(sent, edits) || { data: { node: edits[sent.variables.id] || { editor, lastEditedAt: edited } } })
    if (where.endsWith('/issues/comments/7')) return answer(current)
    if (where.endsWith('/pulls/3/reviews') || where.endsWith('/pulls/3/comments')) return answer([])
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
  assert.match(posted(calls)[0].sent.body, /fila/)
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
  assert.deepEqual(result, { go: true, key: 'comment:7', branch: 'feat/1-algo', head: 'a'.repeat(40), main: 'b'.repeat(40), request: '@jerry-the-helper por quê?', bare: false, pendingWork: { pendentes: 'comment:7/1/1/1', herdado: false, cobrar: false, perdidos: 0, pergunta: '', notas: Buffer.from(JSON.stringify({ p: { 1: { c: 'comment:7', k: 'comment:7', n: 1, t: 'por quê?' } }, f: [] })).toString('base64'), sumidos: '' }, previous: '', conversation: { semAcesso: 0, semPapelConferido: 0, editados: 0, cortados: 0, itens: [] } })
})

test('a marcação sozinha é marcada como tal', async () => {
  api({ comment: { body: '@jerry-the-helper' } })
  assert.equal((await runCheck()).bare, true)
})

const SILENT = [
  ['de quem não é o dono', { comment: { user: { id: 11, type: 'User' } } }],
  ['que deixou de marcar o Jerry', { comment: { body: 'deixa' } }],
  ['de outro pull request', { comment: { issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/4` } }],
  ['de um pull request cujo número termina igual', { comment: { issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/13` } }],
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

test('a marca escrita por outro robô não bloqueia o pedido', async () => {
  api({ replies: [{ user: { id: 999, type: 'Bot' }, body: '<!-- jerry-pedido:comment:7 -->' }] })
  assert.equal((await runCheck()).go, true)
})

for (const [name, answer] of [['não devolve o comentário', { data: { node: null } }], ['devolve só erro', { errors: [{ message: 'x' }] }]]) {
  test(`quando a API ${name} sobre quem editou, o pedido não é atendido`, async () => {
    api()
    const original = global.fetch
    global.fetch = async (url, options) => (String(url).endsWith('/graphql') ? { ok: true, status: 200, json: async () => answer } : original(url, options))
    await assert.rejects(runCheck(), /quem editou/)
  })
}

function runCli(env) {
  const dir = h.tempDir('cli')
  const stub = path.join(dir, 'stub.js')
  const repo = `https://api.github.com/repos/${REPOSITORY}`
  h.write(stub, `global.fetch = async (url, options = {}) => {
  const where = String(url)
  const payload = where.includes('/issues/comments/7') ? { id: 7, node_id: 'x', body: '@jerry-the-helper atualiza', user: { id: 10, type: 'User' }, issue_url: '${repo}/issues/3' }
    : String(options.body).includes('reviewThreads') ? { data: { repository: { pullRequest: { reviewThreads: { pageInfo: { hasNextPage: false }, nodes: [] } } } } }
    : String(options.body).includes('nodes(ids') ? { data: { nodes: [] } }
    : where.includes('/graphql') ? { data: { node: { lastEditedAt: null } } }
      : where.includes('/issues/3/comments') || where.includes('/pulls/3/reviews') || where.includes('/pulls/3/comments') ? []
        : where.includes('/pulls/3') ? { state: 'open', head: { ref: 'feat/1-x', sha: 'a', repo: { full_name: '${REPOSITORY}' } } }
          : { object: { sha: 'b' }, id: 1 }
  return { ok: true, status: 200, json: async () => payload }
}
`)
  const output = path.join(dir, 'saida')
  const script = path.join(h.repoRoot, '.github', 'issue-agent', 'request-gate.js')
  const result = spawnSync(process.execPath, ['-r', stub, script, 'check'], { encoding: 'utf8', env: { PATH: process.env.PATH, GITHUB_REPOSITORY: REPOSITORY, GITHUB_TOKEN: 't', PULL_NUMBER: '3', COMMENT_ID: '7', OWNER_ID: '10', REQUEST_DIR: path.join(dir, 'pedido'), GITHUB_OUTPUT: output, ...env } })
  return { status: result.status, log: result.stdout, output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '' }
}

for (const [owner, go] of [['10', 'true'], ['11', 'false'], ['', 'false']]) {
  test(`a conferência usa o dono informado: OWNER_ID "${owner}" dá go=${go}`, () => {
    assert.match(runCli({ OWNER_ID: owner }).output, new RegExp(`^go=${go}$`, 'm'))
  })
}

for (const env of [{ PULL_NUMBER: '3x' }, { COMMENT_ID: '0' }, { COMMENT_ID: '' }]) {
  test(`a conferência recusa número inválido: ${JSON.stringify(env)}`, () => {
    const result = runCli(env)
    assert.equal(result.status, 1)
    assert.match(result.log, /só com dígitos/)
    assert.equal(result.output, '')
  })
}

const question = (extra = {}) => ({ user: BOT, created_at: '2026-12-24T10:00:00Z', body: 'Confirma?\n\n<!-- jerry-confirma:RN-01,CA-02 -->\n<!-- jerry-pedido:comment:5 -->', ...extra })
const AFTER = { created_at: '2026-12-24T11:00:00Z' }

test('a resposta do dono depois da pergunta pode confirmar as regras perguntadas', async () => {
  api({ replies: [question()], comment: AFTER })
  assert.equal((await runCheck()).confirmable, 'RN-01,CA-02')
})

const NOTHING_TO_CONFIRM = [
  ['a pergunta foi escrita por uma pessoa', [question({ user: OWNER })], AFTER],
  ['a pergunta foi escrita por outro robô', [question({ user: { id: 999, type: 'Bot' } })], AFTER],
  ['o comentário é anterior à pergunta', [question()], { created_at: '2026-12-24T09:00:00Z' }],
  ['o Jerry respondeu outra coisa depois', [question(), question({ body: 'Feito.\n\n<!-- jerry-pedido:comment:6 -->' })], AFTER]
]

for (const [name, replies, comment] of NOTHING_TO_CONFIRM) {
  test(`não há o que confirmar quando ${name}`, async () => {
    api({ replies, comment })
    assert.equal((await runCheck()).confirmable || '', '')
  })
}

test('a conferência entrega o que pode ser confirmado como saída', () => {
  assert.match(runCli({}).output, /^confirmable=$/m)
})

test('o código de regra com letra também pode ser confirmado', async () => {
  api({ replies: [question({ body: '<!-- jerry-confirma:RN-01a,CA-2b -->\n<!-- jerry-pedido:comment:5 -->' })], comment: AFTER })
  assert.equal((await runCheck()).confirmable, 'RN-01a,CA-2b')
})

const changedAt = '2026-12-24T10:30:00Z'

for (const [name, editor] of [['outra pessoa', { databaseId: 11 }], ['quem não dá para saber', null]]) {
  test(`pergunta editada por ${name} não vale para confirmar`, async () => {
    api({ replies: [question({ node_id: 'IC_Q' })], comment: AFTER, edits: { IC_Q: { editor, lastEditedAt: changedAt } } })
    const result = await runCheck()
    assert.equal(result.go, true)
    assert.equal(result.confirmable || '', '')
  })
}

test('quando não dá para saber quem editou a pergunta, a conferência falha sem comentar e sobra uma só resposta', async () => {
  const calls = api({ replies: [question({ node_id: 'IC_Q' })], comment: AFTER, edits: { IC_Q: null } })
  const original = global.fetch
  global.fetch = async (url, options) => (String(options?.body).includes('"id":"IC_Q"') ? { ok: true, status: 200, json: async () => ({ data: { node: null } }) } : original(url, options))
  await assert.rejects(runCheck(), /quem editou/)
  assert.deepEqual(posted(calls), [])
})

const BASE_CASES = [
  ['a ponta atual de outra branch, e não o registrado no pull request', 'feat/0-base', 'd'.repeat(40), 'd'.repeat(40)],
  ['a marca de indisponível quando a branch base não existe mais', 'feat/0-base', null, 'indisponivel'],
  ['nada quando a base é a principal', 'main', null, '']
]

for (const [name, ref, tip, expected] of BASE_CASES) {
  test(`a conferência entrega como base ${name}`, async () => {
    api({ pull: { base: { ref, sha: 'c'.repeat(40) } } })
    const original = global.fetch
    global.fetch = async (url, options) => (String(url).endsWith('/git/ref/heads/feat/0-base') ? { ok: Boolean(tip), status: tip ? 200 : 404, json: async () => ({ object: { sha: tip } }) } : original(url, options))
    const dir = h.tempDir('base')
    const output = path.join(dir, 'saida')
    writeCheck(dir, output, await runCheck())
    assert.match(fs.readFileSync(output, 'utf8'), new RegExp(`^base=${expected}$`, 'm'))
  })
}
