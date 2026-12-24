const fs = require('node:fs')
const path = require('node:path')
const { request } = require('./select-issues')
const { createIssueComment, updateIssueComment, deleteIssueComment } = require('./issue-comment')
const { RECOGNIZED_AUTHORS, FAILURE_MARK, RESOLVED_MARK, PACKAGE_RECOVERY, AGENT_COMMENT_FILE, SPEC_PULL_SENTENCES, resumeStateOf, DEAD_END_STATES, WORKFLOW_REFUSED_FILE, SPEC_APPROVED_LABEL } = require('./issue-vocabulary')
const { decisionProblems } = require('./decision-message')

const API_URL = 'https://api.github.com'
const COMMENT_ID_FILE = 'progress-comment-id'
const AGENT_COMMENTED_FILE = 'agent-commented'
const REPORT_DATA_FILE = 'report-data.json'
const STOP_RESULT_FILE = 'agent-result.json'
const BUNDLE_FILE = 'work.bundle'
const PACKAGE_KEPT = 'O pacote está no artefato pacote-do-agente desta execução e fica guardado por 7 dias.'
const PAGE_SIZE = 100
const RETRY_DEADLINE = 'Aprovada de novo, a retomada acontece sozinha só no dia seguinte (horário de Brasília), ou antes por pedido manual com o número da issue.'
const RETRY_NOTE = ` Para tentar de novo, ponha a etiqueta "${SPEC_APPROVED_LABEL}" outra vez. ${RETRY_DEADLINE}`
const BLOCKS_MAY_LEAVE = 'Se a issue tiver etiquetas de bloqueio, elas também precisam sair.'
const MAX_LISTED_COMMANDS = 3
const MAX_COMMAND_LENGTH = 200

function truncate(text) {
  return text.length > MAX_COMMAND_LENGTH ? `${text.slice(0, MAX_COMMAND_LENGTH)}…` : text
}

function formatCommand(command) {
  return `\`${truncate(command.replace(/`/g, "'").replace(/\s+/g, ' '))}\``
}

function listCommands(commands) {
  return commands.slice(0, MAX_LISTED_COMMANDS).map(formatCommand).join(', ')
}

function buildStartMessage(runUrl) {
  return `O agente de issues começou a trabalhar nesta issue. Acompanhe a execução: ${runUrl}`
}

function resumedNotes(state) {
  return state.notes ? ` ${state.notes}` : ''
}

function describeResumedRisk(state) {
  if (!state.riskReasons) return ''
  if (state.pullRequestDraft === false) return ` Há mudança de risco, e o pull request não é rascunho: ${state.riskReasons}.`
  return ` Ele continua rascunho por mudança de risco: ${state.riskReasons}.`
}

function describeResumed(state) {
  const draft = describeResumedRisk(state)
  const warning = state.reviewed === false ? ' Ele está sem revisão: a revisão automática não foi confirmada.' : ''
  const validation = state.validated === false ? ' Ele está sem validação: não foi confirmado que o qa foi chamado.' : ''
  return `O agente de issues enviou o código da mudança para o pull request: ${state.pullRequestUrl}.${draft}${warning}${validation}${resumedNotes(state)}`
}

function riskText(state) {
  if (!state.riskReasons) return ''
  if (state.pullRequestDraft === false) return ` Há mudança de risco, e o pull request que já estava aberto não é rascunho: ${state.riskReasons}.`
  return ` Ele saiu como rascunho por mudança de risco: ${state.riskReasons}.`
}

function describeUnpublishedResult(state) {
  const none = state.stage === 'build' ? 'Não há trabalho novo guardado.' : 'Não há branch com trabalho.'
  const branch = state.savedWork ? 'Há uma branch com trabalho.' : none
  const decision = state.stopResult.hasDecision ? 'Há uma decisão legível no resultado.' : 'Não há decisão legível no resultado.'
  return `O agente de issues parou, mas o resultado que ele gravou não pôde ser lido ou publicado. ${branch} ${decision} ${PACKAGE_KEPT}`
}

function undeliveredHeadline(state) {
  return state.stage === 'build' ? 'O agente terminou, mas o código não foi publicado' : 'O agente terminou, mas o pull request não foi aberto'
}

function describeOutcome(state) {
  if (state.pullRequestUrl && state.stage === 'build') return describeResumed(state)
  if (state.pullRequestUrl && state.stage === 'spec') {
    const problem = state.openOutcome === 'failure' && state.failureReason ? ` ${state.failureReason}` : ''
    return `O agente de issues abriu o pull request de especificação: ${state.pullRequestUrl}. Ele aguarda a aprovação do dono: para aprovar, ponha a etiqueta "${SPEC_APPROVED_LABEL}" na issue.${problem}`
  }
  if (state.pullRequestUrl) {
    const warning = state.reviewed === false ? ' Ele está sem revisão. A revisão automática não foi confirmada.' : ''
    return `O agente de issues abriu o pull request: ${state.pullRequestUrl}${riskText(state)}${warning}`
  }
  if (state.stopResult?.present && !state.agentCommented) return describeUnpublishedResult(state)
  if (state.agentOutcome !== 'success') {
    if (state.limitReached) return 'O agente de issues parou porque o limite de uso do Claude foi atingido.'
    const denied = state.denied.length > 0 ? ` Comandos barrados: ${listCommands(state.denied)}.` : ''
    const reason = state.failureReason && state.specPullState !== 'gone' ? ` ${state.failureReason}` : ''
    return `O agente de issues falhou durante a execução.${denied}${reason}`
  }
  if (state.openOutcome === 'failure') {
    const recovery = state.savedWork ? ` ${PACKAGE_RECOVERY}` : ''
    if (state.specPullState === 'gone') return `${undeliveredHeadline(state)}.${recovery}`
    return `${undeliveredHeadline(state)}: ${state.failureReason || 'motivo não informado'}${recovery}`
  }
  if (state.agentCommented) return 'O agente de issues terminou sem abrir pull request e explicou o motivo em um comentário nesta issue.'
  if (state.denied.length > 0) {
    const plural = state.denied.length === 1 ? '1 comando foi barrado' : `${state.denied.length} comandos foram barrados`
    return `O agente de issues desistiu sem fazer a mudança porque ${plural}: ${listCommands(state.denied)}.`
  }
  return 'O agente de issues terminou sem fazer nada: não criou branch e não explicou o motivo.'
}

function isFailure(state) {
  return !state.pullRequestUrl && !state.agentCommented
}

function deliveredApprovalNote(state) {
  if (state.approval === 'released') return ' A aprovação foi retirada da issue para a mudança entregue não ser retomada: não a ponha de novo.'
  if (state.approval === 'failed') return ` Não foi possível retirar a aprovação: tire a etiqueta "${SPEC_APPROVED_LABEL}" da issue à mão: a mudança já foi entregue.`
  return ''
}

const RELEASE_FAILED = `Não foi possível retirar a aprovação da issue: tire a etiqueta "${SPEC_APPROVED_LABEL}" à mão.`
const APPROVAL_FACTS = {
  released: 'A aprovação foi retirada da issue.',
  failed: RELEASE_FAILED,
  kept: 'A aprovação continua na issue.',
  absent: `A issue já está sem a etiqueta "${SPEC_APPROVED_LABEL}".`
}

function restartPulls(cause, kept) {
  const release = kept ? ` e tire a etiqueta "${SPEC_APPROVED_LABEL}"` : ''
  if (cause !== 'duplicated') return `Para recomeçar, feche o pull request${kept ? ', apague a branch' : ' e apague a branch'}${release}.`
  return `Para recomeçar, feche todos os pull requests de especificação da issue${kept ? ', apague as branches deles' : ' e apague as branches deles'}${release}.`
}

function reopenWay(cause, kept, ending) {
  const one = 'deixe um único pull request de especificação aberto'
  if (!kept) return `Para continuar, ${one} e então ponha a etiqueta "${SPEC_APPROVED_LABEL}" na issue. ${RETRY_DEADLINE} ${restartPulls(cause, kept)}`
  const blocks = ending === 'blocked' ? '' : ` ${BLOCKS_MAY_LEAVE}`
  return `Para continuar, ${one}.${blocks} ${restartPulls(cause, kept)}`
}

function restartWay(kept, mayBeBlocked) {
  const release = kept ? ` tire a etiqueta "${SPEC_APPROVED_LABEL}",` : ''
  const way = `Para recomeçar, feche o pull request de especificação, se ainda estiver aberto,${release} e rode o agente de issues nesta issue de novo, para ele escrever outra especificação.`
  return mayBeBlocked ? `${way} ${BLOCKS_MAY_LEAVE}` : way
}

function unknownWay(kept) {
  const check = 'confira que há um único pull request de especificação aberto e que a branch existe'
  if (kept) return `Antes de tentar de novo, ${check}. ${BLOCKS_MAY_LEAVE}`
  return `Para tentar de novo, ${check}, e só então ponha a etiqueta "${SPEC_APPROVED_LABEL}". ${BLOCKS_MAY_LEAVE} ${RETRY_DEADLINE}`
}

function stillApprovedText(cause) {
  const resume = cause === 'unknown'
    ? 'Confira o pull request de especificação: com um único aberto e a branch presente, o Jerry retoma a mudança a partir de amanhã, ou antes por pedido manual.'
    : 'Com um único pull request de especificação aberto, o Jerry retoma a mudança a partir de amanhã, ou antes por pedido manual.'
  return `A aprovação continua na issue: não foi possível retirá-la. ${resume} Para não retomar, tire a etiqueta "${SPEC_APPROVED_LABEL}" da issue à mão.`
}

function wayOut(cause, approval, ending) {
  const kept = approval === 'kept'
  if (cause === 'gone') return restartWay(kept, kept)
  if (cause === 'unknown') return unknownWay(kept)
  return reopenWay(cause, kept, ending)
}

function deadEndApprovalText(approval, cause, ending) {
  if (approval === 'failed' && cause !== 'gone') return stillApprovedText(cause)
  return [APPROVAL_FACTS[approval], wayOut(cause, approval, ending)].filter(Boolean).join(' ')
}

function keptApprovalText(cause, ending) {
  if (cause === 'team') return 'A aprovação continua na issue, mas o agente de issues não retoma a mudança porque ela deixou de ser M: ela segue com o time.'
  if (ending === 'blocked') return 'A aprovação continua na issue: quando as etiquetas de bloqueio saírem, o agente de issues retoma a mudança.'
  return 'A aprovação ficou na issue porque ela tem bloqueio ou não é mais M: confira antes de tentar de novo.'
}

function releasedApprovalText(cause) {
  if (cause === 'refused') return 'A aprovação foi retirada da issue. Não a ponha de novo: o time precisa fazer a mudança.'
  if (cause) return 'A aprovação foi retirada da issue. Não a ponha de novo.'
  return `A aprovação foi retirada da issue.${RETRY_NOTE}`
}

function failedApprovalText(cause) {
  const failed = RELEASE_FAILED
  if (cause === 'refused') return `${failed} Ela ficou na issue e o time precisa fazer a mudança.`
  if (cause) return failed
  return `${failed} Enquanto ela estiver na issue, o agente pode retomar a mudança sozinho.`
}

function undeliveredApprovalText(approval, cause, ending) {
  if (DEAD_END_STATES.includes(cause)) return deadEndApprovalText(approval, cause, ending)
  if (approval === 'released') return releasedApprovalText(cause)
  if (approval === 'failed') return failedApprovalText(cause)
  if (approval === 'kept') return keptApprovalText(cause, ending)
  if (approval === 'absent') return `A issue já está sem a etiqueta "${SPEC_APPROVED_LABEL}".${cause ? '' : RETRY_NOTE}`
  return ''
}

function approvalNote(state) {
  if (state.stage === 'build' && state.pullRequestUrl) return deliveredApprovalNote(state)
  const text = undeliveredApprovalText(state.approval, state.cause)
  return text ? ` ${text}` : ''
}

function specPullNote(state) {
  if (state.stage !== 'build' || state.pullRequestUrl) return ''
  if (state.specPullState === 'unknown' && state.cause === 'refused') return ''
  const sentence = SPEC_PULL_SENTENCES[state.specPullState]
  return sentence ? ` ${sentence}` : ''
}

function buildEndMessage(state) {
  const message = `${describeOutcome(state)}${specPullNote(state)}${approvalNote(state)} Execução: ${state.runUrl}`
  return isFailure(state) ? `${message}\n\n${FAILURE_MARK}` : message
}

function shouldDeleteProgress(state) {
  return state.agentCommented && !state.pullRequestUrl
}

function resumedStateNote(state, ending) {
  const cause = ending === 'refused' ? 'refused' : ending === 'resized' ? 'team' : state.cause
  const approval = undeliveredApprovalText(state.approval, cause, ending) || `Confira se a etiqueta "${SPEC_APPROVED_LABEL}" continua na issue.`
  if (cause === 'refused') return approval
  return [SPEC_PULL_SENTENCES[state.specPullState], approval].filter(Boolean).join(' ')
}

function readAgentComment() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.env.CHECK_DIR, AGENT_COMMENT_FILE), 'utf8'))
  } catch {
    return null
  }
}

async function closeAgentStop(state, progressId) {
  if (state.stage !== 'build') return deleteIssueComment(progressId)
  const comment = readAgentComment()
  const note = resumedStateNote(state, comment?.ending)
  if (comment) {
    try {
      await updateIssueComment(comment.id, `${comment.body}\n\n${note}`)
      return deleteIssueComment(progressId)
    } catch (error) {
      console.log(`::warning::${error.message}`)
    }
  }
  await updateIssueComment(progressId, `${note} Execução: ${state.runUrl}`)
}

function isUnresolvedFailure(comment) {
  const body = comment.body || ''
  return RECOGNIZED_AUTHORS.includes(comment.user?.login) && body.includes(FAILURE_MARK) && !body.includes(RESOLVED_MARK)
}

function buildResolvedBody(body, pullRequestUrl) {
  return `${body}\n\nResolvido: o pull request saiu numa nova tentativa do agente de issues: ${pullRequestUrl}\n\n${RESOLVED_MARK}`
}

async function listComments(url) {
  const comments = []
  for (let page = 1; ; page += 1) {
    const batch = await request(process.env.GITHUB_TOKEN, `${url}?per_page=${PAGE_SIZE}&page=${page}`)
    comments.push(...batch)
    if (batch.length < PAGE_SIZE) return comments
  }
}

async function resolveEarlierFailures(pullRequestUrl) {
  let comments
  try {
    comments = await listComments(`${commentsUrl()}/${process.env.PR_ISSUE}/comments`)
  } catch (error) {
    console.log(`::warning::${error.message}`)
    return
  }
  for (const comment of comments.filter(isUnresolvedFailure)) {
    try {
      await updateIssueComment(comment.id, buildResolvedBody(comment.body, pullRequestUrl))
    } catch (error) {
      console.log(`::warning::${error.message}`)
    }
  }
}

function readFileOr(file, fallback) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : fallback
}

function readReportData(reportDir) {
  try {
    const data = JSON.parse(readFileOr(path.join(reportDir, REPORT_DATA_FILE), '{}'))
    return { denied: Array.isArray(data.denied) ? data.denied.filter((command) => typeof command === 'string') : [], limitReached: data.limitReached === true, reviewed: data.reviewed === true, validated: data.validated === true }
  } catch {
    return { denied: [], limitReached: false, reviewed: false, validated: false }
  }
}

function readStopResult(packageDir) {
  const file = path.join(packageDir, STOP_RESULT_FILE)
  if (!fs.existsSync(file)) return { present: false, hasDecision: false }
  try {
    return { present: true, hasDecision: decisionProblems(JSON.parse(fs.readFileSync(file, 'utf8')).decision).length === 0 }
  } catch {
    return { present: true, hasDecision: false }
  }
}

function readPackageFacts(packageDir) {
  return { savedWork: fs.existsSync(path.join(packageDir, BUNDLE_FILE)), stopResult: readStopResult(packageDir) }
}

function runUrlFromEnv() {
  return `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
}

function commentsUrl() {
  return `${API_URL}/repos/${process.env.GITHUB_REPOSITORY}/issues`
}

async function start() {
  const created = await createIssueComment(process.env.PR_ISSUE, buildStartMessage(runUrlFromEnv()))
  fs.mkdirSync(process.env.CHECK_DIR, { recursive: true })
  fs.writeFileSync(path.join(process.env.CHECK_DIR, COMMENT_ID_FILE), String(created.id))
}

function causeOf(env) {
  if (fs.existsSync(path.join(env.CHECK_DIR, WORKFLOW_REFUSED_FILE))) return 'refused'
  if (env.RESUME_END === 'team') return 'team'
  const state = resumeStateOf(env)
  return DEAD_END_STATES.includes(state) ? state : ''
}

async function end() {
  const idFile = path.join(process.env.CHECK_DIR, COMMENT_ID_FILE)
  if (!fs.existsSync(idFile)) {
    console.log('Sem comentário de acompanhamento para atualizar.')
    return
  }
  const state = {
    runUrl: runUrlFromEnv(),
    pullRequestUrl: process.env.PULL_REQUEST_URL || '',
    agentOutcome: process.env.AGENT_OUTCOME,
    openOutcome: process.env.OPEN_OUTCOME,
    failureReason: process.env.FAILURE_REASON || process.env.MERGE_FAILURE || '',
    notes: process.env.DELIVERY_NOTES || '',
    approval: process.env.APPROVAL_RELEASE || '',
    agentCommented: readFileOr(path.join(process.env.CHECK_DIR, AGENT_COMMENTED_FILE), '').trim() === 'yes',
    riskReasons: process.env.RISK_REASONS || '',
    stage: process.env.STAGE || '',
    specPullState: resumeStateOf(process.env),
    cause: causeOf(process.env),
    pullRequestDraft: process.env.PULL_REQUEST_DRAFT !== 'false',
    ...readPackageFacts(process.env.REPORT_DIR),
    ...readReportData(process.env.REPORT_DIR)
  }
  const commentId = fs.readFileSync(idFile, 'utf8').trim()
  if (shouldDeleteProgress(state)) return closeAgentStop(state, commentId)
  await updateIssueComment(commentId, buildEndMessage(state))
  if (state.pullRequestUrl) await resolveEarlierFailures(state.pullRequestUrl)
}

async function main() {
  const mode = process.argv[2]
  if (mode === 'start') return start()
  if (mode === 'end') return end()
  throw new Error('Informe start ou end.')
}

if (require.main === module) {
  main().catch((error) => {
    console.log(`::warning::${error.message}`)
  })
}

module.exports = { isFailure, FAILURE_MARK, shouldDeleteProgress, buildStartMessage, buildEndMessage, readReportData, readPackageFacts, COMMENT_ID_FILE, AGENT_COMMENTED_FILE }
