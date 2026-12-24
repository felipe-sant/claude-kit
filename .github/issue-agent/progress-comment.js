const fs = require('node:fs')
const path = require('node:path')
const { request } = require('./select-issues')
const { fetchWithRetry } = require('./fetch-with-retry')

const API_URL = 'https://api.github.com'
const COMMENT_ID_FILE = 'progress-comment-id'
const AGENT_COMMENTED_FILE = 'agent-commented'
const REPORT_DATA_FILE = 'report-data.json'
const FAILURE_MARK = '<!-- issue-agent-falha -->'
const RESOLVED_MARK = '<!-- issue-agent-falha-resolvida -->'
const AUTOMATION_AUTHOR = 'github-actions[bot]'
const PAGE_SIZE = 100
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

function describeOutcome(state) {
  if (state.pullRequestUrl) {
    const warning = state.reviewed === false ? ' Ele está sem revisão: não foi confirmado que o revisor foi chamado.' : ''
    return `O agente de issues abriu o pull request: ${state.pullRequestUrl}${warning}`
  }
  if (state.agentOutcome !== 'success') {
    if (state.limitReached) return 'O agente de issues parou porque o limite de uso do Claude foi atingido.'
    const denied = state.denied.length > 0 ? ` Comandos barrados: ${listCommands(state.denied)}.` : ''
    return `O agente de issues falhou durante a execução.${denied}`
  }
  if (state.openOutcome === 'failure') {
    return `O agente terminou, mas o pull request não foi aberto: ${state.failureReason || 'motivo não informado'}`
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

function buildEndMessage(state) {
  const message = `${describeOutcome(state)} Execução: ${state.runUrl}`
  return isFailure(state) ? `${message}\n\n${FAILURE_MARK}` : message
}

function shouldDeleteProgress(state) {
  return state.agentCommented && !state.pullRequestUrl
}

function isUnresolvedFailure(comment) {
  const body = comment.body || ''
  return comment.user?.login === AUTOMATION_AUTHOR && body.includes(FAILURE_MARK) && !body.includes(RESOLVED_MARK)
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
  const issueCommentsUrl = `${commentsUrl()}/${process.env.PR_ISSUE}/comments`
  let comments
  try {
    comments = await listComments(issueCommentsUrl)
  } catch (error) {
    console.log(`::warning::${error.message}`)
    return
  }
  for (const comment of comments.filter(isUnresolvedFailure)) {
    try {
      await request(process.env.GITHUB_TOKEN, `${commentsUrl()}/comments/${comment.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ body: buildResolvedBody(comment.body, pullRequestUrl) })
      })
    } catch (error) {
      console.log(`::warning::${error.message}`)
    }
  }
}

async function deleteComment(url) {
  const response = await fetchWithRetry(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' }
  })
  if (!response.ok) throw new Error(`A API do GitHub respondeu ${response.status} em ${url}.`)
}

function readFileOr(file, fallback) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : fallback
}

function readReportData(reportDir) {
  try {
    const data = JSON.parse(readFileOr(path.join(reportDir, REPORT_DATA_FILE), '{}'))
    return { denied: Array.isArray(data.denied) ? data.denied.filter((command) => typeof command === 'string') : [], limitReached: data.limitReached === true, reviewed: data.reviewed === true }
  } catch {
    return { denied: [], limitReached: false, reviewed: false }
  }
}

function runUrlFromEnv() {
  return `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
}

function commentsUrl() {
  return `${API_URL}/repos/${process.env.GITHUB_REPOSITORY}/issues`
}

async function start() {
  const created = await request(process.env.GITHUB_TOKEN, `${commentsUrl()}/${process.env.PR_ISSUE}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body: buildStartMessage(runUrlFromEnv()) })
  })
  fs.writeFileSync(path.join(process.env.CHECK_DIR, COMMENT_ID_FILE), String(created.id))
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
    failureReason: process.env.FAILURE_REASON || '',
    agentCommented: readFileOr(path.join(process.env.CHECK_DIR, AGENT_COMMENTED_FILE), '').trim() === 'yes',
    ...readReportData(process.env.REPORT_DIR)
  }
  const commentUrl = `${commentsUrl()}/comments/${fs.readFileSync(idFile, 'utf8').trim()}`
  if (shouldDeleteProgress(state)) return deleteComment(commentUrl)
  await request(process.env.GITHUB_TOKEN, commentUrl, {
    method: 'PATCH',
    body: JSON.stringify({ body: buildEndMessage(state) })
  })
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

module.exports = { isFailure, FAILURE_MARK, shouldDeleteProgress, buildStartMessage, buildEndMessage, readReportData, COMMENT_ID_FILE, AGENT_COMMENTED_FILE }
