const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'release-approval.js')
const updatePath = path.join(h.repoRoot, '.github', 'issue-agent', 'update-spec-pull-request.js')
const { settleApproval, approvalDecision, ABSENT, KEPT, RELEASED } = require(scriptPath)
const { markReadyForReview } = require(updatePath)

after(h.cleanup)

const originalFetch = globalThis.fetch
const ISSUE_URL = 'https://api.github.com/repos/dono/repo/issues/95'
const RELEASE_URL = `${ISSUE_URL}/labels/especifica%C3%A7%C3%A3o%20aprovada`

async function withFetch(handler, action) {
  const calls = []
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', body: options.body, authorization: options.headers && options.headers.Authorization })
    return handler(url, options)
  }
  try {
    return { result: await action(), calls }
  } finally {
    globalThis.fetch = originalFetch
  }
}

const issueWith = (labels) => ({ ok: true, status: 200, json: async () => ({ labels: labels.map((name) => ({ name })) }) })
const status = (code) => ({ ok: code < 300, status: code, json: async () => ({}) })

function handlerFor(labels, releaseStatus = 204) {
  return (url, options) => (options.method === 'DELETE' ? status(releaseStatus) : issueWith(labels))
}

test('sem a etiqueta de aprovação não há o que retirar', () => {
  assert.equal(approvalDecision(['Size: M']), ABSENT)
})

test('M aprovada sem bloqueio tem a aprovação retirada, com o nome codificado e o token', async () => {
  const { result, calls } = await withFetch(handlerFor(['Size: M', 'especificação aprovada']), () => settleApproval('token-x', 'dono/repo', 95))
  assert.equal(result, RELEASED)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].method, 'DELETE')
  assert.equal(calls[1].url, RELEASE_URL)
  assert.equal(calls[1].authorization, 'Bearer token-x')
})

test('aprovação de M com bloqueio fica na issue, sem chamar a retirada', async () => {
  const { result, calls } = await withFetch(handlerFor(['Size: M', 'especificação aprovada', 'Bloqueio: mudança que quebra']), () => settleApproval('t', 'dono/repo', 95))
  assert.equal(result, KEPT)
  assert.equal(calls.filter((call) => call.method === 'DELETE').length, 0)
})

test('aprovação de issue que já não é M fica na issue, por exemplo depois de um tamanho corrigido', async () => {
  const { result, calls } = await withFetch(handlerFor(['Size: G', 'especificação aprovada']), () => settleApproval('t', 'dono/repo', 95))
  assert.equal(result, KEPT)
  assert.equal(calls.filter((call) => call.method === 'DELETE').length, 0)
})

test('aprovação de issue com aguardando resposta também fica na issue', () => {
  assert.equal(approvalDecision(['Size: M', 'especificação aprovada', 'aguardando resposta']), KEPT)
})

test('etiqueta que já não está mais na issue não é erro e não chama a retirada', async () => {
  const { result, calls } = await withFetch(handlerFor(['Size: M']), () => settleApproval('t', 'dono/repo', 95))
  assert.equal(result, ABSENT)
  assert.equal(calls.length, 1)
})

test('o GitHub responde 404 ao retirar a etiqueta: conta como já retirada', async () => {
  const { result } = await withFetch(handlerFor(['Size: M', 'especificação aprovada'], 404), () => settleApproval('t', 'dono/repo', 95))
  assert.equal(result, RELEASED)
})

test('erro do GitHub ao retirar a etiqueta é falha com o status', async () => {
  await withFetch(handlerFor(['Size: M', 'especificação aprovada'], 500), () => assert.rejects(settleApproval('t', 'dono/repo', 95), /500/))
})

test('marcar como pronto confere que o GitHub de fato tirou o rascunho', async () => {
  await withFetch(() => ({ ok: true, status: 200, json: async () => ({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: true } } } }) }), () =>
    assert.rejects(markReadyForReview('t', 'PR_1'), /não tirou o pull request do rascunho/)
  )
})

test('marcar como pronto falha quando a resposta do GraphQL traz erro, mesmo com status 200', async () => {
  await withFetch(() => ({ ok: true, status: 200, json: async () => ({ errors: [{ message: 'sem permissão' }] }) }), () => assert.rejects(markReadyForReview('t', 'PR_1'), /recusou/))
})

test('marcar como pronto manda a mutação com o identificador do pull request', async () => {
  const { calls } = await withFetch(() => ({ ok: true, status: 200, json: async () => ({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } }) }), () => markReadyForReview('t', 'PR_1'))
  assert.equal(calls[0].url, 'https://api.github.com/graphql')
  assert.equal(calls[0].method, 'POST')
  assert.match(calls[0].body, /markPullRequestReadyForReview/)
  assert.match(calls[0].body, /"id":"PR_1"/)
})

function releaseRun({ refused }) {
  const fs = require('node:fs')
  const { spawnSync } = require('node:child_process')
  const root = h.tempDir('retirada')
  const removed = path.join(root, 'retirada')
  const stub = path.join(root, 'api.js')
  const output = path.join(root, 'saida')
  if (refused) h.write(path.join(root, 'workflow-refused'), 'yes\n')
  h.write(stub, `const fs = require('node:fs')
globalThis.fetch = async (url, options = {}) => {
  if (options.method === 'DELETE') fs.writeFileSync(${JSON.stringify(removed)}, url)
  const labels = ['Size: M', 'especificação aprovada', 'Bloqueio: segurança ou automação']
  return { ok: true, status: 200, json: async () => ({ labels: labels.map((name) => ({ name })) }) }
}
`)
  const result = spawnSync(process.execPath, ['-r', stub, scriptPath, '95'], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'dono/repo', GITHUB_OUTPUT: output, CHECK_DIR: root }
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return { output: fs.readFileSync(output, 'utf8'), removed: fs.existsSync(removed) }
}

test('retomada recusada por mexer nas automações tem a aprovação retirada, mesmo com o bloqueio na issue', () => {
  assert.deepEqual(releaseRun({ refused: true }), { output: 'approval=released\n', removed: true })
})

test('com outro bloqueio, sem a recusa por automação, a aprovação continua na issue', () => {
  assert.deepEqual(releaseRun({ refused: false }), { output: 'approval=kept\n', removed: false })
})
