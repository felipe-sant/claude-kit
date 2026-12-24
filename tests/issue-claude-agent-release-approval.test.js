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

const PULL_URL = 'https://api.github.com/repos/dono/repo/issues/7'
const RELEASE_PULL_URL = `${PULL_URL}/labels/Spec%20Aprovada`

function handlerFor(issueLabels, pullLabels = ['Spec', 'Spec Aprovada'], releaseStatus = 204) {
  return (url, options) => {
    if (options.method === 'DELETE') return status(releaseStatus)
    return issueWith(url === PULL_URL ? pullLabels : issueLabels)
  }
}

const settle = () => settleApproval('t', 'dono/repo', 95, 7)
const removals = (calls) => calls.filter((call) => call.method === 'DELETE')

test('sem a etiqueta de aprovação no pull request não há o que retirar', () => {
  assert.equal(approvalDecision(['Size: M', 'Spec Aprovada'], ['Spec']), ABSENT)
})

test('M aprovada sem bloqueio tem a aprovação retirada do pull request, com o nome codificado e o token, e a issue fica como está', async () => {
  const { result, calls } = await withFetch(handlerFor(['Size: M']), () => settleApproval('token-x', 'dono/repo', 95, 7))
  assert.equal(result, RELEASED)
  assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [`GET ${ISSUE_URL}`, `GET ${PULL_URL}`, `DELETE ${RELEASE_PULL_URL}`])
  assert.equal(calls[2].authorization, 'Bearer token-x')
})

for (const [name, labels] of [
  ['com bloqueio', ['Size: M', 'Bloqueio: mudança que quebra']],
  ['que já não é M, por exemplo depois de um tamanho corrigido', ['Size: G']],
  ['com Aguardando Resposta', ['Size: M', 'Aguardando Resposta']]
]) {
  test(`na issue ${name}, a aprovação fica no pull request, sem chamar a retirada`, async () => {
    const { result, calls } = await withFetch(handlerFor(labels), settle)
    assert.equal(result, KEPT)
    assert.equal(removals(calls).length, 0)
  })
}

test('etiqueta que já não está mais no pull request não é erro e não chama a retirada', async () => {
  const { result, calls } = await withFetch(handlerFor(['Size: M', 'Spec Aprovada'], ['Spec']), settle)
  assert.equal(result, ABSENT)
  assert.equal(removals(calls).length, 0)
})

test('o GitHub responde 404 ao retirar a etiqueta: conta como já retirada', async () => {
  const { result } = await withFetch(handlerFor(['Size: M'], ['Spec Aprovada'], 404), settle)
  assert.equal(result, RELEASED)
})

test('erro do GitHub ao retirar a etiqueta é falha com o status', async () => {
  await withFetch(handlerFor(['Size: M'], ['Spec Aprovada'], 500), () => assert.rejects(settle(), /500/))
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

function releaseRun({ refused, specPull = '7' }) {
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
  const labels = url.endsWith('/issues/7') ? ['Spec Aprovada'] : ['Size: M', 'Bloqueio: segurança ou automação']
  return { ok: true, status: 200, json: async () => ({ labels: labels.map((name) => ({ name })) }) }
}
`)
  const env = { PATH: process.env.PATH, GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'dono/repo', GITHUB_OUTPUT: output, CHECK_DIR: root }
  if (specPull !== null) env.SPEC_PULL = specPull
  const result = spawnSync(process.execPath, ['-r', stub, scriptPath, '95'], { encoding: 'utf8', env })
  return { status: result.status, log: result.stdout + result.stderr, output: fs.readFileSync(output, 'utf8'), removed: fs.existsSync(removed) ? fs.readFileSync(removed, 'utf8') : '' }
}

test('retomada recusada por mexer nas automações tem a aprovação retirada do pull request, mesmo com o bloqueio na issue', () => {
  const { status: code, output, removed } = releaseRun({ refused: true })
  assert.deepEqual({ code, output, removed }, { code: 0, output: 'approval=released\n', removed: RELEASE_PULL_URL })
})

test('com outro bloqueio, sem a recusa por automação, a aprovação continua no pull request', () => {
  const { status: code, output, removed } = releaseRun({ refused: false })
  assert.deepEqual({ code, output, removed }, { code: 0, output: 'approval=kept\n', removed: '' })
})

for (const specPull of [null, '', 'abc', '0']) {
  test(`com o número do pull request ${JSON.stringify(specPull)}, a retirada falha e registra a falha`, () => {
    const { status: code, output, removed, log } = releaseRun({ refused: false, specPull })
    assert.deepEqual({ code, output, removed }, { code: 1, output: 'approval=failed\n', removed: '' })
    assert.match(log, /Informe o número do pull request/)
  })
}
