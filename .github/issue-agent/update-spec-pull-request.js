const { fetchWithRetry } = require('./fetch-with-retry')

const API_URL = 'https://api.github.com'
const GRAPHQL_URL = `${API_URL}/graphql`
const NOT_FOUND_STATUS = 404
const CHECK_WORKFLOWS = ['ci.yml', 'changeset-check.yml']
const READY_MUTATION = 'mutation($id: ID!) { markPullRequestReadyForReview(input: { pullRequestId: $id }) { pullRequest { isDraft } } }'

function headersFor(token) {
  return { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
}

async function send(token, url, method, payload) {
  try {
    return await fetchWithRetry(url, { method, headers: headersFor(token), body: payload === undefined ? undefined : JSON.stringify(payload) })
  } catch {
    throw new Error(`Não foi possível falar com a API do GitHub em ${url}.`)
  }
}

async function updatePullRequest(token, repository, number, fields) {
  const url = `${API_URL}/repos/${repository}/pulls/${number}`
  const response = await send(token, url, 'PATCH', fields)
  if (!response.ok) throw new Error(`A API do GitHub respondeu ${response.status} ao atualizar o pull request ${number}.`)
}

async function removeIssueLabel(token, repository, number, label) {
  const url = `${API_URL}/repos/${repository}/issues/${number}/labels/${encodeURIComponent(label)}`
  const response = await send(token, url, 'DELETE')
  if (!response.ok && response.status !== NOT_FOUND_STATUS) throw new Error(`A API do GitHub respondeu ${response.status} ao tirar a etiqueta "${label}" do número ${number}.`)
}

async function markReadyForReview(token, nodeId) {
  const response = await send(token, GRAPHQL_URL, 'POST', { query: READY_MUTATION, variables: { id: nodeId } })
  if (!response.ok) throw new Error(`A API do GitHub respondeu ${response.status} ao tirar o pull request do rascunho.`)
  const payload = await response.json()
  if (payload.errors) throw new Error('O GitHub recusou tirar o pull request do rascunho.')
  if (payload.data?.markPullRequestReadyForReview?.pullRequest?.isDraft !== false) throw new Error('O GitHub não tirou o pull request do rascunho.')
}

async function dispatchChecks(token, repository, branch) {
  const failed = []
  for (const workflow of CHECK_WORKFLOWS) {
    const response = await send(token, `${API_URL}/repos/${repository}/actions/workflows/${workflow}/dispatches`, 'POST', { ref: branch })
    if (!response.ok) failed.push(workflow)
  }
  return failed
}

module.exports = { updatePullRequest, removeIssueLabel, markReadyForReview, dispatchChecks, CHECK_WORKFLOWS }
