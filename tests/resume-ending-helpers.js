const fs = require('node:fs')
const path = require('node:path')
const { spawnSync, execFile } = require('node:child_process')
const h = require('./helpers')

const APPROVED = 'especificação aprovada'

function fakeGitHub(root, labels) {
  const stateFile = path.join(root, 'github.json')
  const stub = path.join(root, 'github.js')
  h.write(stateFile, JSON.stringify({ labels, comments: [{ id: 1, body: 'O agente de issues começou.' }], next: 2 }))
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
    if (process.env.FAIL_POST) return answer(500, {})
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
    if (process.env.FAIL_LABEL_ADD) return answer(500, {})
    state.labels.push(...body.labels)
    return answer(200, [])
  }
  return answer(200, { labels: state.labels.map((name) => ({ name })) })
}
`)
  return { stub, read: () => JSON.parse(fs.readFileSync(stateFile, 'utf8')) }
}

function* resumeSteps({ result, refused = false, env = {}, endEnv = {}, labels = ['Size: M', APPROVED], report }) {
  const root = h.tempDir('retomada')
  const checkDir = path.join(root, 'conferencia')
  const packageDir = path.join(root, 'pacote')
  const output = path.join(root, 'saida')
  fs.mkdirSync(packageDir)
  h.write(path.join(checkDir, 'progress-comment-id'), '1')
  if (refused) h.write(path.join(checkDir, 'workflow-refused'), 'yes\n')
  if (result) h.write(path.join(packageDir, 'agent-result.json'), JSON.stringify(result))
  if (report) h.write(path.join(packageDir, 'report-data.json'), JSON.stringify(report))
  const github = fakeGitHub(root, labels)
  const shared = { PATH: process.env.PATH, GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'dono/repo', GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '42', RUN_LINK: 'https://github.com/dono/repo/actions/runs/42', CHECK_DIR: checkDir, STAGE: 'build', SPEC_PULL_STATE: 'draft', ...env }
  const step = (script, args, extra = {}) => ({ args: ['-r', github.stub, path.join(h.repoRoot, '.github', 'issue-agent', script), ...args], env: { ...shared, ...extra } })
  yield step('publish-agent-result.js', [path.join(packageDir, 'agent-result.json'), '95'])
  yield step('release-approval.js', ['95'], { GITHUB_OUTPUT: output })
  const approval = fs.readFileSync(output, 'utf8').match(/approval=(\w+)/)[1]
  yield step('progress-comment.js', ['end'], { REPORT_DIR: packageDir, AGENT_OUTCOME: 'success', OPEN_OUTCOME: refused ? 'failure' : 'success', APPROVAL_RELEASE: approval, ...endEnv })
  const state = github.read()
  return { labels: state.labels, comments: state.comments.map((comment) => comment.body), approval }
}

function resumeEnding(options) {
  const steps = resumeSteps(options)
  let next = steps.next()
  while (!next.done) {
    spawnSync(process.execPath, next.value.args, { env: next.value.env })
    next = steps.next()
  }
  return next.value
}

async function resumeEndingConcurrently(options) {
  const steps = resumeSteps(options)
  let next = steps.next()
  while (!next.done) {
    const { args, env } = next.value
    await new Promise((resolve) => execFile(process.execPath, args, { env }, resolve))
    next = steps.next()
  }
  return next.value
}

module.exports = { resumeEnding, resumeEndingConcurrently }
