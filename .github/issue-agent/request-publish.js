const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { request } = require('./select-issues')
const { createIssueComment } = require('./issue-comment')
const { pushBranch, specFileOf, NOTE_FILE_PATTERN, BUNDLE_FILE } = require('./open-pull-request')
const { parseResult, buildReply, specIds, isNumber } = require('./request-contract')
const { settle, pendingSection } = require('./request-pending')
const { inspectWork, refusalOf } = require('./request-rules')
const { SPEC_ONLY_LABEL, SPEC_APPROVED_LABEL } = require('./issue-vocabulary')

const API_URL = 'https://api.github.com'
const WORK_REF = 'refs/request/work'
const STATE_FILE = 'state.json'
const RESULT_FILE = 'result.json'
const SUCCESS = 'success'
const STOPPED = 'O agente parou antes de terminar (erro, ou limite de tempo, de turnos ou de uso): nenhum trabalho parcial foi enviado.'
const SYMLINK_MODE = '120000'
const CHECKED_ACTIONS = { juntei: 'juntado, sem marca de conflito', branch: 'ficou a versão da branch', principal: 'ficou a versão da principal', apagar: 'apagado' }

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' })

function changed(from, to) {
  const listed = git('diff', '--name-only', '--no-renames', '-z', from, to)
  if (listed.status !== 0) throw new Error(`O git falhou em diff: ${listed.stderr.trim()}`)
  return listed.stdout.split('\0').filter(Boolean)
}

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

const isSymlink = (tip, file) => git('ls-tree', tip, '--', file).stdout.startsWith(`${SYMLINK_MODE} `)

async function labelsOf({ repository, number, token }) {
  const pull = await request(token, `${API_URL}/repos/${repository}/pulls/${number}`)
  return pull.labels.map((label) => label.name)
}

function breaksSpecOnly({ branch, main }, labels, tip) {
  if (!labels.includes(SPEC_ONLY_LABEL)) return false
  return changed(main, tip).some((file) => (file !== specFileOf(branch) && !NOTE_FILE_PATTERN.test(file)) || isSymlink(tip, file))
}

function afterRefusedPush(remote, head, tip) {
  if (remote === null) return 'envio-incerto'
  if (remote === tip) return 'atualizada'
  return remoteProblem(remote, head) || 'envio-recusado'
}

async function send(context, report) {
  const { branch, head, main, bundle, token, pushToken, agent } = context
  git('fetch', '--quiet', 'origin')
  const tip = importWork(bundle, branch)
  if (!tip || !isAncestor(head, tip) || !isAncestor(main, tip)) return remoteProblem(remoteHeadOf(branch), head) || 'falhou'
  const labels = await labelsOf(context)
  const work = inspectWork({ head, main, tip, approvedSpec: labels.includes(SPEC_APPROVED_LABEL) ? specFileOf(branch) : '' })
  Object.assign(report, work)
  if (work.workflow) return work.workflow
  if (breaksSpecOnly(context, labels, tip)) return 'spec-com-codigo'
  const refusal = agent ? refusalOf(work, context) : ''
  if (refusal) return refusal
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
  const usable = Array.isArray(state?.files) && state.files.every(isText) && isOptionalList(state.renamed, isText) && isOptionalList(state.discarded, isText) && isOptionalList(state.rejected, isText) && isOptionalList(state.resolved, isResolution)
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

async function sendOrFail(context, report) {
  try {
    return await send(context, report)
  } catch (error) {
    console.log(error.message)
    return 'falhou'
  }
}

function askedIds(outcome, report, agent) {
  if (outcome === 'spec-aprovada') return specIds(report.spec.ids)
  return outcome === 'pergunta' ? specIds(agent.result.contradicts) : []
}

function pendingFrom({ PENDING, INHERITED, ACCUSE, LOST, QUESTION, NOTES, BARE, GONE }) {
  if (!PENDING) return undefined
  const [keys, open, last, base] = PENDING.split('/')
  return { keys, open, last: Number(last), base: Number(base), question: QUESTION, notes: NOTES || '', bare: BARE === 'true', inherited: INHERITED === 'true', accuse: ACCUSE === 'true', lost: Number(LOST) || 0, gone: String(GONE || '').split(',').filter(Boolean).map(Number) }
}

function compose({ pending, outcome, points, question, unproven, repository, number }) {
  if (!pending) return undefined
  const settled = settle({ ...pending, outcome, points, question, unproven })
  const section = settled.marker ? pendingSection({ repository, number, keys: pending.keys, base: pending.base, ...settled, gone: pending.gone, points, lost: pending.lost, question: pending.question, bare: pending.bare }) : ''
  return { section, marker: settled.marker, isOpen: settled.open.length > 0 }
}

const forgetsPoint = (pending, points) => Boolean(pending) && settle({ ...pending, outcome: 'atualizada', points }).forgotten.length > 0

async function publish(received) {
  const context = {
    ...received,
    confirmable: received.confirmable || '',
    prepared: usableState(received.prepared),
    agent: received.agent && { ...received.agent, state: usableState(received.agent.state) }
  }
  const { number, key, prepared, agent, pushToken } = context
  const agreed = decide(context)
  const points = agent?.result?.points || []
  const asksAnswer = agreed === 'pergunta' || points.some((point) => point.kind === 'precisa-de-resposta')
  const pending = context.pending && { ...context.pending, accuse: context.pending.accuse && Boolean(agent?.result) }
  const isForgetting = agreed === 'enviar' && forgetsPoint(pending, points)
  const decision = isForgetting ? 'pendente-esquecido' : agreed
  const report = {}
  const outcome = decision === 'enviar' ? await sendOrFail(context, report) : decision
  const work = agent?.state || prepared
  const claimed = agent?.result?.conflicts || []
  const conflicts = (work?.files || []).map((file) => (outcome === 'atualizada' ? conflictLine(file, work, claimed) : unsentLine(file, work, outcome)))
  const result = { points: agent?.result?.points || [], conflicts }
  const askToConfirm = askedIds(outcome, report, agent)
  const isQuestion = asksAnswer || askToConfirm.length > 0
  const unproven = outcome === 'atualizada' && report.files?.length === 0 && claimed.length === 0
  const tally = compose({ pending, outcome, points, question: isQuestion, unproven, repository: context.repository, number })
  await createIssueComment(number, buildReply({
    key,
    outcome,
    result,
    pushedWithApp: Boolean(pushToken),
    regenerated: Boolean(work?.regenerated),
    merged: !isAncestor(context.main, context.head),
    changedFiles: report.files,
    droppedTests: report.droppedTests,
    lostTests: outcome === 'teste-afrouxado' ? report.lostTests : [],
    ownAutomation: report.ownAutomation,
    changedSpec: outcome === 'atualizada' ? report.spec?.ids : [],
    askToConfirm,
    pending: tally,
    detail: agent && !agent.ok ? STOPPED : '',
    discarded: work?.discarded,
    rejected: work?.rejected,
    origin: context.origin
  }))
  return outcome
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function readAgent(directory, agentResult, reviewed) {
  if (agentResult === 'skipped') return null
  const file = path.join(directory, RESULT_FILE)
  return {
    ok: agentResult === SUCCESS,
    reviewed: reviewed === 'true',
    result: fs.existsSync(file) ? parseResult(fs.readFileSync(file, 'utf8')) : null,
    state: readJson(path.join(directory, STATE_FILE))
  }
}

async function run() {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, PUSH_TOKEN, PULL_NUMBER, COMMENT_ID, REVIEW_ID, ORIGINS, BRANCH, HEAD_SHA, MAIN_SHA, PREPARE_DIR, AGENT_DIR, AGENT_RESULT, CHECKS_RESULT, REVIEWED, CONFIRMABLE, PENDING, INHERITED, ACCUSE, LOST, QUESTION, NOTES, BARE, GONE } = process.env
  const targets = [COMMENT_ID, REVIEW_ID].filter(Boolean)
  if (targets.length !== 1 || ![PULL_NUMBER, ...targets].every(isNumber)) throw new Error('Informe o pull request e um comentário ou uma revisão, só com dígitos.')
  const agent = readAgent(AGENT_DIR, AGENT_RESULT, REVIEWED)
  const outcome = await publish({
    repository: GITHUB_REPOSITORY,
    number: Number(PULL_NUMBER),
    key: REVIEW_ID ? `review:${REVIEW_ID}` : `comment:${COMMENT_ID}`,
    origin: { repository: GITHUB_REPOSITORY, number: Number(PULL_NUMBER), review: REVIEW_ID, comments: ORIGINS },
    branch: BRANCH,
    head: HEAD_SHA,
    main: MAIN_SHA,
    prepared: readJson(path.join(PREPARE_DIR, STATE_FILE)),
    agent,
    checks: CHECKS_RESULT,
    confirmable: CONFIRMABLE,
    pending: pendingFrom({ PENDING, INHERITED, ACCUSE, LOST, QUESTION, NOTES, BARE, GONE }),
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

module.exports = { publish, readAgent, pendingFrom, compose, forgetsPoint }
