const fs = require('node:fs')
const path = require('node:path')
const { request, fetchAllPages } = require('./select-issues')
const { createIssueComment } = require('./issue-comment')
const { mentionsJerry, isBareMention, refusalReply, keyMarker, ACKNOWLEDGEMENT, NOT_FORWARDED } = require('./request-contract')

const { SPEC_ID_SOURCE } = require('./request-spec')

const API_URL = 'https://api.github.com'
const PERSON_TYPE = 'User'
const BOT_TYPE = 'Bot'
const JERRY_AUTHOR_IDS = [41898282, 361794406]
const PROTECTED_BRANCHES = ['main', 'changeset-release/main']
const REQUEST_WORKFLOW = 'issue-request.yml'
const REPLY_MARK = '<!-- jerry-pedido:'
const CONFIRM_MARK = new RegExp(`<!-- jerry-confirma:(${SPEC_ID_SOURCE}(?:,${SPEC_ID_SOURCE})*) -->`)
const EDIT_QUERY = 'query($id: ID!) { node(id: $id) { ... on IssueComment { lastEditedAt editor { ... on User { databaseId } } } } }'

const isOwner = (user, ownerId) => Boolean(user) && user.type === PERSON_TYPE && user.id === ownerId

async function gate({ payload, repository, token }) {
  const { issue, comment } = payload
  if (!issue?.pull_request || !isOwner(comment.user, payload.repository.owner.id) || !mentionsJerry(comment.body)) return
  try {
    await dispatch(token, repository, issue.number, comment.id)
  } catch (error) {
    await createIssueComment(issue.number, NOT_FORWARDED)
    throw error
  }
  await createIssueComment(issue.number, ACKNOWLEDGEMENT)
}

async function dispatch(token, repository, number, commentId) {
  const url = `${API_URL}/repos/${repository}/actions/workflows/${REQUEST_WORKFLOW}/dispatches`
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: 'main', inputs: { pull: String(number), comment: String(commentId) } })
  })
  if (!response.ok) throw new Error(`O pedido não pôde ser encaminhado: a API do GitHub respondeu ${response.status}.`)
}

async function editedByOwnerOrNobody(token, nodeId, ownerId) {
  const payload = await request(token, `${API_URL}/graphql`, { method: 'POST', body: JSON.stringify({ query: EDIT_QUERY, variables: { id: nodeId } }) })
  const node = payload.data?.node
  if (!node) throw new Error('Não foi possível saber quem editou o comentário.')
  return !node.lastEditedAt || node.editor?.databaseId === ownerId
}

const isFromJerry = (reply) => reply.user?.type === BOT_TYPE && JERRY_AUTHOR_IDS.includes(reply.user.id)

async function check({ repository, number, commentId, ownerId, token }) {
  const ignored = { go: false }
  const base = `${API_URL}/repos/${repository}`
  const comment = await request(token, `${base}/issues/comments/${commentId}`)
  if (!comment.issue_url.endsWith(`/issues/${number}`) || !isOwner(comment.user, ownerId) || !mentionsJerry(comment.body)) return ignored
  if (!(await editedByOwnerOrNobody(token, comment.node_id, ownerId))) return ignored
  const key = `comment:${commentId}`
  const replies = (await fetchAllPages(token, `${base}/issues/${number}/comments`)).filter(isFromJerry)
  if (replies.some((reply) => reply.body.includes(keyMarker(key)))) return ignored
  const pull = await request(token, `${base}/pulls/${number}`)
  const reason = refusalFor(pull, repository)
  if (reason) {
    await createIssueComment(number, refusalReply(key, reason))
    return ignored
  }
  const main = await request(token, `${base}/git/ref/heads/main`)
  const last = replies.filter((reply) => reply.body.includes(REPLY_MARK)).at(-1)
  const previous = last?.body || ''
  const asked = confirmableBy(last, comment)
  const confirmable = asked && (await editedByOwnerOrNobody(token, last.node_id, ownerId)) ? asked : ''
  return { go: true, key, branch: pull.head.ref, head: pull.head.sha, main: main.object.sha, request: comment.body, bare: isBareMention(comment.body), previous, ...(confirmable ? { confirmable } : {}) }
}

function confirmableBy(question, comment) {
  if (!question || !(question.created_at < comment.created_at)) return ''
  return CONFIRM_MARK.exec(question.body)?.[1] || ''
}

function refusalFor(pull, repository) {
  if (pull.head.repo === null || pull.head.repo.full_name !== repository) return 'copia'
  if (pull.state !== 'open') return 'fechado'
  return PROTECTED_BRANCHES.includes(pull.head.ref) ? 'protegida' : ''
}

function writeCheck(directory, outputFile, result) {
  fs.mkdirSync(directory, { recursive: true })
  if (result.go) {
    fs.writeFileSync(path.join(directory, 'request.txt'), result.request)
    fs.writeFileSync(path.join(directory, 'previous.txt'), result.previous)
    fs.writeFileSync(path.join(directory, 'check.json'), JSON.stringify({ key: result.key, branch: result.branch, head: result.head, main: result.main, bare: result.bare }))
  }
  const values = result.go ? { go: true, branch: result.branch, head: result.head, main: result.main, bare: result.bare, confirmable: result.confirmable || '' } : { go: false }
  fs.appendFileSync(outputFile, Object.entries(values).map(([name, value]) => `${name}=${value}\n`).join(''))
}

async function run(mode) {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_EVENT_PATH, PULL_NUMBER, COMMENT_ID, OWNER_ID, REQUEST_DIR, GITHUB_OUTPUT } = process.env
  if (mode === 'gate') return gate({ payload: JSON.parse(fs.readFileSync(GITHUB_EVENT_PATH, 'utf8')), repository: GITHUB_REPOSITORY, token: GITHUB_TOKEN })
  if (![PULL_NUMBER, COMMENT_ID].every((value) => /^[1-9][0-9]*$/.test(value || ''))) throw new Error('Informe o pull request e o comentário, só com dígitos.')
  const result = await check({ repository: GITHUB_REPOSITORY, number: Number(PULL_NUMBER), commentId: Number(COMMENT_ID), ownerId: Number(OWNER_ID), token: GITHUB_TOKEN })
  writeCheck(REQUEST_DIR, GITHUB_OUTPUT, result)
}

if (require.main === module) {
  run(process.argv[2]).catch((error) => {
    console.log(`::error::${error.message}`)
    process.exitCode = 1
  })
}

module.exports = { gate, check }
