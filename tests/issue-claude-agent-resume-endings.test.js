const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

after(h.cleanup)

const APPROVED = 'especificação aprovada'
const SECURITY = 'Bloqueio: segurança ou automação'
const REMOVED = /A aprovação foi retirada da issue\./
const RETRY = /Para tentar de novo, ponha a etiqueta "especificação aprovada" outra vez\./
const PULL_OPEN = /O pull request da especificação continua aberto, em rascunho/
const decision = {
  understood: 'Entendi.',
  found: 'Encontrei.',
  question: 'Qual forma seguir?',
  options: [{ name: 'A', advantages: 'Simples.', risks: 'Pouco.' }],
  recommendation: 'A.',
  answer: 'Responda.'
}
const blocks = (label) => [{ label, reason: 'Motivo.' }]

function fakeGitHub(root) {
  const stateFile = path.join(root, 'github.json')
  const stub = path.join(root, 'github.js')
  h.write(stateFile, JSON.stringify({ labels: ['Size: M', APPROVED], comments: [{ id: 1, body: 'O agente de issues começou.' }], next: 2 }))
  h.write(stub, `const fs = require('node:fs')
const file = ${JSON.stringify(stateFile)}
globalThis.fetch = async (url, options = {}) => {
  const state = JSON.parse(fs.readFileSync(file, 'utf8'))
  const method = options.method || 'GET'
  const body = options.body ? JSON.parse(options.body) : undefined
  const answer = (status, payload) => {
    fs.writeFileSync(file, JSON.stringify(state))
    return { ok: status < 300, status, json: async () => payload }
  }
  const comment = url.match(/\\/issues\\/comments\\/(\\d+)$/)
  if (comment && method === 'PATCH') {
    if (process.env.FAIL_EDIT === comment[1]) return answer(500, {})
    state.comments.find((item) => item.id === Number(comment[1])).body = body.body
    return answer(200, {})
  }
  if (comment && method === 'DELETE') {
    state.comments = state.comments.filter((item) => item.id !== Number(comment[1]))
    return answer(204, {})
  }
  if (url.includes('/comments') && method === 'POST') {
    state.comments.push({ id: state.next, body: body.body })
    state.next += 1
    return answer(201, { id: state.next - 1 })
  }
  if (url.includes('/comments')) return answer(200, [])
  if (url.includes('/labels') && method === 'DELETE') {
    if (process.env.FAIL_LABEL_DELETE) return answer(500, {})
    const name = decodeURIComponent(url.split('/labels/')[1])
    state.labels = state.labels.filter((label) => label !== name)
    return answer(200, [])
  }
  if (url.includes('/labels')) {
    state.labels.push(...body.labels)
    return answer(200, [])
  }
  return answer(200, { labels: state.labels.map((name) => ({ name })) })
}
`)
  return { stub, read: () => JSON.parse(fs.readFileSync(stateFile, 'utf8')) }
}

function resumeEnding({ result, refused = false, env = {} }) {
  const root = h.tempDir('retomada')
  const checkDir = path.join(root, 'conferencia')
  const packageDir = path.join(root, 'pacote')
  const output = path.join(root, 'saida')
  fs.mkdirSync(packageDir)
  h.write(path.join(checkDir, 'progress-comment-id'), '1')
  if (refused) h.write(path.join(checkDir, 'workflow-refused'), 'yes\n')
  if (result) h.write(path.join(packageDir, 'agent-result.json'), JSON.stringify(result))
  const github = fakeGitHub(root)
  const shared = { PATH: process.env.PATH, GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'dono/repo', GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '42', RUN_LINK: 'https://github.com/dono/repo/actions/runs/42', CHECK_DIR: checkDir, STAGE: 'build', ...env }
  const run = (script, args, extra = {}) => {
    const done = spawnSync(process.execPath, ['-r', github.stub, path.join(h.repoRoot, '.github', 'issue-agent', script), ...args], { encoding: 'utf8', env: { ...shared, ...extra } })
    return done.stdout + done.stderr
  }
  run('publish-agent-result.js', [path.join(packageDir, 'agent-result.json'), '95'])
  run('release-approval.js', ['95'], { GITHUB_OUTPUT: output })
  const approval = fs.readFileSync(output, 'utf8').match(/approval=(\w+)/)[1]
  run('progress-comment.js', ['end'], { REPORT_DIR: packageDir, AGENT_OUTCOME: 'success', OPEN_OUTCOME: refused ? 'failure' : 'success', APPROVAL_RELEASE: approval })
  const state = github.read()
  return { labels: state.labels, comments: state.comments.map((comment) => comment.body), approval }
}

const stopped = { kind: 'stopped', reason: 'Não consegui terminar.', blocks: [], size: 'Size: M' }

test('na retomada parada, o único comentário diz que a aprovação saiu, que o pull request segue em rascunho e como tentar de novo', () => {
  const { labels, comments } = resumeEnding({ result: stopped })
  assert.deepEqual(labels, ['Size: M'])
  assert.equal(comments.length, 1)
  assert.match(comments[0], /Não consegui terminar\./)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], PULL_OPEN)
  assert.match(comments[0], /o código não foi publicado/)
  assert.match(comments[0], RETRY)
  assert.match(comments[0], /<!-- issue-agent-falha -->/)
})

test('se a etiqueta de aprovação não sai, o comentário da parada não diz que ela saiu', () => {
  const { labels, comments } = resumeEnding({ result: stopped, env: { FAIL_LABEL_DELETE: '1' } })
  assert.ok(labels.includes(APPROVED))
  assert.equal(comments.length, 1)
  assert.doesNotMatch(comments[0], REMOVED)
  assert.match(comments[0], /Não foi possível retirar a aprovação da issue: tire a etiqueta "especificação aprovada" à mão/)
})

test('se o comentário da parada não pode ser editado, o acompanhamento fica e diz o estado da issue', () => {
  const { comments } = resumeEnding({ result: stopped, env: { FAIL_EDIT: '2' } })
  assert.equal(comments.length, 2)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], RETRY)
})

for (const [name, result] of [
  ['bloqueio', { kind: 'blocked', reason: 'Mexe em automação.', blocks: blocks(SECURITY), size: 'Size: M' }],
  ['decisão pendente', { kind: 'blocked', reason: 'Falta decidir.', blocks: blocks('aguardando resposta'), size: 'Size: M', decision }]
]) {
  test(`na retomada com ${name}, o comentário diz que a aprovação continua e que o pull request segue em rascunho`, () => {
    const { labels, comments } = resumeEnding({ result })
    assert.ok(labels.includes(APPROVED))
    assert.equal(comments.length, 1)
    assert.match(comments[0], /A aprovação continua na issue/)
    assert.match(comments[0], /Para o Jerry retomar, retire/)
    assert.match(comments[0], PULL_OPEN)
    assert.doesNotMatch(comments[0], REMOVED)
  })
}

for (const size of ['Size: G', 'Size: XG']) {
  test(`na retomada que vira ${size}, o comentário diz que o agente não retoma e que a mudança segue com o time`, () => {
    const { labels, comments } = resumeEnding({ result: { kind: 'resized', reason: 'É maior.', blocks: blocks(SECURITY), size } })
    assert.ok(labels.includes(APPROVED))
    assert.equal(comments.length, 1)
    assert.match(comments[0], /A aprovação continua na issue, mas o agente de issues não retoma a mudança porque ela deixou de ser M: ela segue com o time\./)
    assert.match(comments[0], PULL_OPEN)
    assert.doesNotMatch(comments[0], /Para o Jerry retomar/)
  })
}

test('na retomada recusada por automação, o comentário diz que a aprovação saiu e que o time precisa fazer', () => {
  const { labels, comments } = resumeEnding({ refused: true })
  assert.deepEqual(labels, ['Size: M', SECURITY])
  assert.equal(comments.length, 1)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], PULL_OPEN)
  assert.match(comments[0], /O time precisa fazer essa mudança/)
  assert.doesNotMatch(comments[0], RETRY)
})
