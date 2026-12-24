const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const commentPath = path.join(h.repoRoot, '.github', 'issue-agent', 'issue-comment.js')
const { createIssueComment, updateIssueComment, deleteIssueComment } = require(commentPath)
const { retryPolicy } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'fetch-with-retry.js'))

const APP_TOKEN = 'app-token-de-teste-1234567890'
const WORKFLOW_TOKEN = 'workflow-token-de-teste-123456'
const REPOSITORY = 'o/r'
const originalFetch = globalThis.fetch
const originalEnv = { ISSUE_COMMENT_TOKEN: process.env.ISSUE_COMMENT_TOKEN, GITHUB_TOKEN: process.env.GITHUB_TOKEN, GITHUB_REPOSITORY: process.env.GITHUB_REPOSITORY }

retryPolicy.delayMs = 0

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [name, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

function useTokens({ app = APP_TOKEN, workflow = WORKFLOW_TOKEN } = {}) {
  if (app === null) delete process.env.ISSUE_COMMENT_TOKEN
  else process.env.ISSUE_COMMENT_TOKEN = app
  process.env.GITHUB_TOKEN = workflow
  process.env.GITHUB_REPOSITORY = REPOSITORY
}

function stubFetch(answer) {
  const calls = []
  globalThis.fetch = async (url, options) => {
    const token = options.headers.Authorization.replace('Bearer ', '')
    const call = { url, method: options.method, token, body: options.body }
    calls.push(call)
    const response = answer(call, calls.length)
    if (response instanceof Error) throw response
    return response
  }
  return calls
}

const created = (id) => ({ ok: true, status: 201, json: async () => ({ id }) })
const done = { ok: true, status: 200, json: async () => ({}) }
const deleted = { ok: true, status: 204, json: async () => ({}) }
const refused = (status) => ({ ok: false, status, json: async () => ({}) })
const unavailable = refused(503)
const networkError = new TypeError('fetch failed')

const sendings = [
  ['criar', () => createIssueComment(5, 'Texto do comentário'), 'POST', 'https://api.github.com/repos/o/r/issues/5/comments'],
  ['editar', () => updateIssueComment(77, 'Texto do comentário'), 'PATCH', 'https://api.github.com/repos/o/r/issues/comments/77'],
  ['apagar', () => deleteIssueComment(77), 'DELETE', 'https://api.github.com/repos/o/r/issues/comments/77']
]

const answerFor = (status) => (call) => (call.token === APP_TOKEN ? refused(status) : call.method === 'POST' ? created(42) : call.method === 'DELETE' ? deleted : done)

test('sem token do aplicativo o comentário sai direto pelo token do workflow', async () => {
  useTokens({ app: null })
  const calls = stubFetch(answerFor(201))
  const comment = await createIssueComment(5, 'Texto do comentário')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].token, WORKFLOW_TOKEN)
  assert.equal(comment.id, 42)
})

test('com o aplicativo recusado, o comentário sai uma única vez pelo token do workflow', async () => {
  useTokens()
  const calls = stubFetch(answerFor(401))
  const comment = await createIssueComment(5, 'Texto do comentário')
  assert.deepEqual(calls.map((call) => call.token), [APP_TOKEN, WORKFLOW_TOKEN])
  assert.equal(calls.filter((call) => call.method === 'POST' && call.token === WORKFLOW_TOKEN).length, 1)
  assert.equal(comment.id, 42)
})

for (const status of [401, 403, 404]) {
  for (const [name, send, method] of sendings) {
    test(`${name} com o aplicativo respondendo ${status} passa para o token do workflow`, async () => {
      useTokens()
      const calls = stubFetch(answerFor(status))
      await send()
      assert.deepEqual(calls.map((call) => call.token), [APP_TOKEN, WORKFLOW_TOKEN])
      assert.equal(calls[1].method, method)
    })
  }
}

for (const [name, send] of sendings) {
  test(`${name} com erro 5xx do aplicativo repetido pelo retry não troca de autor`, async () => {
    useTokens()
    const calls = stubFetch(() => unavailable)
    await assert.rejects(send(), /respondeu 503/)
    assert.ok(calls.length > 1)
    assert.ok(calls.every((call) => call.token === APP_TOKEN))
  })

  test(`${name} com erro de rede do aplicativo não troca de autor`, async () => {
    useTokens()
    const calls = stubFetch(() => networkError)
    await assert.rejects(send(), /Não foi possível falar com a API do GitHub/)
    assert.ok(calls.every((call) => call.token === APP_TOKEN))
  })

  test(`${name} com erro 422 do aplicativo não troca de autor`, async () => {
    useTokens()
    const calls = stubFetch(() => refused(422))
    await assert.rejects(send(), /respondeu 422/)
    assert.deepEqual(calls.map((call) => call.token), [APP_TOKEN])
  })
}

test('um 5xx do aplicativo que o retry resolve sai uma única vez, sem trocar de autor', async () => {
  useTokens()
  const calls = stubFetch((call, index) => (index === 1 ? unavailable : created(42)))
  const comment = await createIssueComment(5, 'Texto do comentário')
  assert.deepEqual(calls.map((call) => call.token), [APP_TOKEN, APP_TOKEN])
  assert.equal(comment.id, 42)
})

test('o texto do comentário passa pela redação e nenhum token aparece na falha', async () => {
  useTokens()
  const calls = stubFetch(() => refused(422))
  const leaked = `Texto com ${WORKFLOW_TOKEN} dentro`
  await assert.rejects(createIssueComment(5, leaked), (error) => {
    assert.doesNotMatch(error.message, new RegExp(WORKFLOW_TOKEN))
    assert.doesNotMatch(error.message, new RegExp(APP_TOKEN))
    return true
  })
  assert.doesNotMatch(calls[0].body, new RegExp(WORKFLOW_TOKEN))
  assert.match(calls[0].body, /\*\*\*/)
})
