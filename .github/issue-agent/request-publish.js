const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { request } = require('./select-issues')
const { createIssueComment } = require('./issue-comment')
const { pushBranch, specFileOf, NOTE_FILE_PATTERN, BUNDLE_FILE } = require('./open-pull-request')
const { parseResult, buildReply } = require('./request-contract')
const { SPEC_ONLY_LABEL } = require('./issue-vocabulary')

const API_URL = 'https://api.github.com'
const WORKFLOW_FOLDER = '.github/workflows/'
const WORK_REF = 'refs/request/work'
const STATE_FILE = 'state.json'
const RESULT_FILE = 'result.json'
const SUCCESS = 'success'
const SYMLINK_MODE = '120000'
const CHECKED_ACTIONS = { juntei: 'juntado, sem marca de conflito', branch: 'ficou a versão da branch', principal: 'ficou a versão da principal', apagar: 'apagado' }

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' })

const changed = (from, to) => git('diff', '--name-only', '--no-renames', '-z', from, to).stdout.split('\0').filter(Boolean)

const isAncestor = (ancestor, tip) => git('merge-base', '--is-ancestor', ancestor, tip).status === 0

function remoteHeadOf(branch) {
  const listed = git('ls-remote', 'origin', `refs/heads/${branch}`)
  return listed.status === 0 ? listed.stdout.split('\t')[0] : null
}

function remoteProblem(remote, head) {
  if (remote === null) return 'sem-conferencia'
  if (remote === '') return 'apagada'
  return remote === head ? '' : 'moveu'
}

function decide({ prepared, agent, checks }) {
  if (!agent) {
    if (!prepared || prepared.state === 'conflito') return 'falhou'
    if (prepared.state === 'em-dia') return 'em-dia'
    return checks === SUCCESS ? 'enviar' : 'checagem-falhou'
  }
  if (!agent.ok || !agent.result) return 'falhou'
  if (agent.result.points.some((point) => point.kind === 'precisa-de-resposta')) return 'pergunta'
  if (!agent.result.update) return 'respondida'
  if (!agent.state || agent.state.state === 'conflito') return 'falhou'
  if (agent.state.state === 'em-dia') return 'em-dia'
  return checks === SUCCESS ? 'enviar' : 'checagem-falhou'
}

function importWork(bundle, branch) {
  if (!fs.existsSync(bundle)) return ''
  if (git('fetch', '--quiet', bundle, `+refs/heads/${branch}:${WORK_REF}`).status !== 0) return ''
  return git('rev-parse', WORK_REF).stdout.trim()
}

function changesWorkflows(head, main, tip) {
  const fromMain = new Set(changed(main, tip))
  return changed(head, tip).some((file) => file.startsWith(WORKFLOW_FOLDER) && fromMain.has(file))
}

const isSymlink = (tip, file) => git('ls-tree', tip, '--', file).stdout.startsWith(`${SYMLINK_MODE} `)

async function breaksSpecOnly({ repository, number, token, branch, main }, tip) {
  const pull = await request(token, `${API_URL}/repos/${repository}/pulls/${number}`)
  if (!pull.labels.some((label) => label.name === SPEC_ONLY_LABEL)) return false
  return changed(main, tip).some((file) => (file !== specFileOf(branch) && !NOTE_FILE_PATTERN.test(file)) || isSymlink(tip, file))
}

function afterRefusedPush(remote, head, tip) {
  if (remote === null) return 'envio-incerto'
  if (remote === tip) return 'atualizada'
  return remoteProblem(remote, head) || 'envio-recusado'
}

async function send(context) {
  const { branch, head, main, bundle, token, pushToken } = context
  git('fetch', '--quiet', 'origin')
  const tip = importWork(bundle, branch)
  if (!tip || !isAncestor(head, tip) || !isAncestor(main, tip)) return remoteProblem(remoteHeadOf(branch), head) || 'falhou'
  if (changesWorkflows(head, main, tip)) return 'workflow'
  if (await breaksSpecOnly(context, tip)) return 'spec-com-codigo'
  const before = remoteProblem(remoteHeadOf(branch), head)
  if (before) return before
  try {
    pushBranch(pushToken || token, tip, branch)
  } catch (error) {
    console.log(error.detail || error.message)
    return afterRefusedPush(remoteHeadOf(branch), head, tip)
  }
  return 'atualizada'
}

const RENAMED_REFUSAL = 'sem resolver: foi renomeado de um lado e mudado do outro, e escolher o lado pedido apagaria o conteúdo. Peça para juntar os dois ou resolva à mão.'

const isText = (value) => typeof value === 'string'

const isOptionalList = (value, accepts) => value === undefined || (Array.isArray(value) && value.every(accepts))

const isResolution = (entry) => Boolean(entry) && isText(entry.file) && Object.hasOwn(CHECKED_ACTIONS, entry.action)

function usableState(state) {
  const usable = Array.isArray(state?.files) && state.files.every(isText) && isOptionalList(state.renamed, isText) && isOptionalList(state.resolved, isResolution)
  return usable ? state : null
}

function unsentLine(file, work, outcome) {
  if (work.renamed?.includes(file)) return { file, resolution: RENAMED_REFUSAL }
  return { file, resolution: outcome === 'envio-incerto' ? 'envio sem confirmação.' : 'sem resolver.' }
}

function conflictLine(file, work, claimed) {
  const explanation = claimed.find((conflict) => conflict.file === file)?.resolution
  const action = work.resolved?.find((entry) => entry.file === file)?.action
  if (!action) return { file, resolution: explanation || 'refeito a partir das fontes.' }
  return { file, resolution: `${explanation ? `${explanation} ` : ''}(conferido: ${CHECKED_ACTIONS[action]})` }
}

async function sendOrFail(context) {
  try {
    return await send(context)
  } catch (error) {
    console.log(error.message)
    return 'falhou'
  }
}

async function publish(received) {
  const context = {
    ...received,
    prepared: usableState(received.prepared),
    agent: received.agent && { ...received.agent, state: usableState(received.agent.state) }
  }
  const { number, key, prepared, agent, pushToken } = context
  const decision = decide(context)
  const outcome = decision === 'enviar' ? await sendOrFail(context) : decision
  const work = agent?.state || prepared
  const claimed = agent?.result?.conflicts || []
  const conflicts = (work?.files || []).map((file) => (outcome === 'atualizada' ? conflictLine(file, work, claimed) : unsentLine(file, work, outcome)))
  const result = { points: agent?.result?.points || [], conflicts }
  await createIssueComment(number, buildReply({ key, outcome, result, pushedWithApp: Boolean(pushToken), regenerated: Boolean(work?.regenerated) }))
  return outcome
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function readAgent(directory, agentResult) {
  if (agentResult === 'skipped') return null
  const file = path.join(directory, RESULT_FILE)
  return {
    ok: agentResult === SUCCESS,
    result: fs.existsSync(file) ? parseResult(fs.readFileSync(file, 'utf8')) : null,
    state: readJson(path.join(directory, STATE_FILE))
  }
}

async function run() {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, PUSH_TOKEN, PULL_NUMBER, COMMENT_ID, BRANCH, HEAD_SHA, MAIN_SHA, PREPARE_DIR, AGENT_DIR, AGENT_RESULT, CHECKS_RESULT } = process.env
  if (![PULL_NUMBER, COMMENT_ID].every((value) => /^[1-9][0-9]*$/.test(value || ''))) throw new Error('Informe o pull request e o comentário, só com dígitos.')
  const agent = readAgent(AGENT_DIR, AGENT_RESULT)
  const outcome = await publish({
    repository: GITHUB_REPOSITORY,
    number: Number(PULL_NUMBER),
    key: `comment:${COMMENT_ID}`,
    branch: BRANCH,
    head: HEAD_SHA,
    main: MAIN_SHA,
    prepared: readJson(path.join(PREPARE_DIR, STATE_FILE)),
    agent,
    checks: CHECKS_RESULT,
    bundle: path.join(agent ? AGENT_DIR : PREPARE_DIR, BUNDLE_FILE),
    token: GITHUB_TOKEN,
    pushToken: PUSH_TOKEN || ''
  })
  console.log(`Pedido respondido: ${outcome}.`)
}

if (require.main === module) {
  run().catch((error) => {
    console.log(`::error::${error.message}`)
    process.exitCode = 1
  })
}

module.exports = { publish, readAgent }
