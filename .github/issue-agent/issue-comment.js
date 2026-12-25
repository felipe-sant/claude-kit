const { fetchWithRetry } = require('./fetch-with-retry')
const { redact } = require('./execution-report')

const API_URL = 'https://api.github.com'
const SWITCH_STATUSES = [401, 403, 404]

function headersFor(token) {
  return { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
}

function secretValues() {
  return [process.env.ISSUE_COMMENT_TOKEN, process.env.GITHUB_TOKEN]
}

function issueCommentsUrl() {
  return `${API_URL}/repos/${process.env.GITHUB_REPOSITORY}/issues`
}

function tokensInOrder() {
  const appToken = process.env.ISSUE_COMMENT_TOKEN || ''
  const workflowToken = process.env.GITHUB_TOKEN || ''
  return appToken ? [appToken, workflowToken] : [workflowToken]
}

async function sendOnce(token, url, method, body) {
  try {
    return await fetchWithRetry(url, { method, headers: headersFor(token), body })
  } catch {
    throw new Error(`Não foi possível falar com a API do GitHub em ${url}.`)
  }
}

async function send(url, method, body) {
  const [first, second] = tokensInOrder()
  let response = await sendOnce(first, url, method, body)
  if (second !== undefined && SWITCH_STATUSES.includes(response.status)) {
    console.log(`O token do Jerry foi recusado (${response.status}) em ${url}: usando o da automação.`)
    response = await sendOnce(second, url, method, body)
  }
  if (!response.ok) throw new Error(`A API do GitHub respondeu ${response.status} em ${url}.`)
  return response
}

function commentBody(body) {
  return JSON.stringify({ body: redact(body, secretValues()) })
}

async function createIssueComment(issueNumber, body) {
  const response = await send(`${issueCommentsUrl()}/${issueNumber}/comments`, 'POST', commentBody(body))
  return response.json()
}

async function createCommentReaction(commentId, content) {
  await send(`${issueCommentsUrl()}/comments/${commentId}/reactions`, 'POST', JSON.stringify({ content }))
}

async function updateIssueComment(commentId, body) {
  const response = await send(`${issueCommentsUrl()}/comments/${commentId}`, 'PATCH', commentBody(body))
  return response.json()
}

async function deleteIssueComment(commentId) {
  await send(`${issueCommentsUrl()}/comments/${commentId}`, 'DELETE')
}

module.exports = { createIssueComment, createCommentReaction, updateIssueComment, deleteIssueComment }
