const fs = require('node:fs')
const path = require('node:path')
const { request, fetchAllPages } = require('./select-issues')
const { createIssueComment } = require('./issue-comment')
const { mentionsJerry, isBareMention, refusalReply, keyMarker, receivedMarker, failedMarker, isNumber, ACKNOWLEDGEMENT, LINE_WITHOUT_REVIEW, NOT_FORWARDED, FORWARD_UNKNOWN } = require('./request-contract')

const { SPEC_ID_SOURCE } = require('./request-spec')

const API_URL = 'https://api.github.com'
const PERSON_TYPE = 'User'
const BOT_TYPE = 'Bot'
const JERRY_AUTHOR_IDS = [41898282, 361794406]
const PROTECTED_BRANCHES = ['main', 'changeset-release/main']
const REQUEST_WORKFLOW = 'issue-request.yml'
const REPLY_MARK = '<!-- jerry-pedido:'
const CONFIRM_MARK = new RegExp(`<!-- jerry-confirma:(${SPEC_ID_SOURCE}(?:,${SPEC_ID_SOURCE})*) -->`)
const REVIEW_EVENT = 'pull_request_review'
const LINE_EVENT = 'pull_request_review_comment'
const EDIT_QUERY = 'query($id: ID!) { node(id: $id) { ... on Comment { lastEditedAt editor { ... on User { databaseId } } } } }'

const isOwner = (user, ownerId) => Boolean(user) && user.type === PERSON_TYPE && user.id === ownerId

async function gate({ payload, event = 'issue_comment', repository, token }) {
  if (event === REVIEW_EVENT || event === LINE_EVENT) return gateReview({ payload, event, repository, token })
  const { issue, comment } = payload
  if (event !== 'issue_comment' || !issue?.pull_request || !isOwner(comment.user, payload.repository.owner.id) || !mentionsJerry(comment.body)) return
  try {
    await dispatch(token, repository, issue.number, { comment: String(comment.id) })
  } catch (error) {
    await createIssueComment(issue.number, NOT_FORWARDED)
    throw error
  }
  await createIssueComment(issue.number, ACKNOWLEDGEMENT)
}

async function gateReview({ payload, event, repository, token }) {
  const { pull_request: pull, review, comment } = payload
  const source = event === REVIEW_EVENT ? review : comment
  const ownerId = payload.repository.owner.id
  if (pull.head.repo?.full_name !== repository || !isOwner(source.user, ownerId)) return
  const base = `${API_URL}/repos/${repository}`
  if (event === LINE_EVENT && !mentionsJerry(comment.body)) return
  const reviewId = event === REVIEW_EVENT ? review.id : comment.pull_request_review_id
  if (!reviewId) return createIssueComment(pull.number, LINE_WITHOUT_REVIEW)
  let mentioned = event === LINE_EVENT || mentionsJerry(review.body)
  const key = `review:${reviewId}`
  try {
    if (!mentioned) {
      const lines = await reviewLines(token, base, pull.number, reviewId, ownerId)
      mentioned = lines.some((line) => mentionsJerry(line.body))
      if (!mentioned) return
    }
    if (await hasMark(token, base, pull.number, receivedMarker(key))) return
    await dispatch(token, repository, pull.number, { review: String(reviewId) })
  } catch (error) {
    if (mentioned) await warnOnce(token, base, pull.number, key)
    throw error
  }
  await createIssueComment(pull.number, `${ACKNOWLEDGEMENT}\n\n${receivedMarker(key)}`)
}

async function hasMark(token, base, number, ...marks) {
  const replies = (await fetchAllPages(token, `${base}/issues/${number}/comments`)).filter(isFromJerry)
  return replies.some((reply) => marks.some((mark) => reply.body.includes(mark)))
}

async function warnOnce(token, base, number, key) {
  const warned = await hasMark(token, base, number, receivedMarker(key), failedMarker(key)).catch(() => null)
  if (!warned) await createIssueComment(number, `${warned === null ? FORWARD_UNKNOWN : NOT_FORWARDED}\n\n${failedMarker(key)}`)
}

async function reviewLines(token, base, number, reviewId, ownerId) {
  const comments = await fetchAllPages(token, `${base}/pulls/${number}/comments`)
  return comments.filter((line) => line.pull_request_review_id === reviewId && isOwner(line.user, ownerId)).sort((first, second) => first.id - second.id)
}

async function dispatch(token, repository, number, target) {
  const url = `${API_URL}/repos/${repository}/actions/workflows/${REQUEST_WORKFLOW}/dispatches`
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: 'main', inputs: { pull: String(number), ...target } })
  })
  if (!response.ok) throw new Error(`O pedido não pôde ser encaminhado: a API do GitHub respondeu ${response.status}.`)
}

async function editedByOwnerOrNobody(token, nodeId, ownerId) {
  const payload = await request(token, `${API_URL}/graphql`, { method: 'POST', body: JSON.stringify({ query: EDIT_QUERY, variables: { id: nodeId } }) })
  const node = payload.data?.node
  if (!node || !('lastEditedAt' in node)) throw new Error('Não foi possível saber quem editou o comentário.')
  return !node.lastEditedAt || node.editor?.databaseId === ownerId
}

const isFromJerry = (reply) => reply.user?.type === BOT_TYPE && JERRY_AUTHOR_IDS.includes(reply.user.id)

async function readComment({ base, number, commentId, ownerId, token }) {
  const comment = await request(token, `${base}/issues/comments/${commentId}`)
  if (!comment.issue_url.endsWith(`/issues/${number}`) || !isOwner(comment.user, ownerId) || !mentionsJerry(comment.body)) return null
  if (!(await editedByOwnerOrNobody(token, comment.node_id, ownerId))) return null
  return { key: `comment:${commentId}`, request: comment.body, bare: isBareMention(comment.body), askedAt: comment.created_at }
}

const isBareRequest = (bodies) => bodies.filter((body) => body.trim() !== '').every(isBareMention)

const requestText = (body, lines) => [body.trim(), ...lines.map((line, index) => `Comentário ${index + 1}:\n${line.body}`)].filter(Boolean).join('\n\n')

const contextOf = (lines) => lines.map((line, index) => ({ comentario: index + 1, arquivo: line.path, linha: line.line ?? line.original_line ?? null, trecho: line.diff_hunk }))

async function readReview({ base, number, reviewId, ownerId, token }) {
  const review = (await fetchAllPages(token, `${base}/pulls/${number}/reviews`)).find((candidate) => candidate.id === reviewId)
  if (!review?.submitted_at || !review.pull_request_url.endsWith(`/pulls/${number}`) || !isOwner(review.user, ownerId)) return null
  const lines = await reviewLines(token, base, number, reviewId, ownerId)
  const body = review.body || ''
  const bodies = [body, ...lines.map((line) => line.body)]
  if (!bodies.some(mentionsJerry)) return null
  for (const part of [review, ...lines]) if (!(await editedByOwnerOrNobody(token, part.node_id, ownerId))) return null
  const askedAt = [review.submitted_at, ...lines.map((line) => line.created_at)].sort()[0]
  return { key: `review:${reviewId}`, request: requestText(body, lines), bare: isBareRequest(bodies), askedAt, context: contextOf(lines), origins: lines.map((line) => line.id).join(',') }
}

async function check({ repository, number, commentId, reviewId, ownerId, token }) {
  const ignored = { go: false }
  const base = `${API_URL}/repos/${repository}`
  const source = { base, number, commentId, reviewId, ownerId, token }
  const asked = reviewId ? await readReview(source) : await readComment(source)
  if (!asked) return ignored
  const { key, askedAt, ...received } = asked
  const replies = (await fetchAllPages(token, `${base}/issues/${number}/comments`)).filter(isFromJerry)
  if (replies.some((reply) => reply.body.includes(keyMarker(key)))) return ignored
  const pull = await request(token, `${base}/pulls/${number}`)
  const reason = refusalFor(pull, repository)
  if (reason) {
    await createIssueComment(number, refusalReply(key, reason, { repository, number, review: reviewId, comments: received.origins }))
    return ignored
  }
  const main = await request(token, `${base}/git/ref/heads/main`)
  const last = replies.filter((reply) => reply.body.includes(REPLY_MARK)).at(-1)
  const previous = last?.body || ''
  const pending = confirmableBy(last, askedAt)
  const confirmable = pending && (await editedByOwnerOrNobody(token, last.node_id, ownerId)) ? pending : ''
  return { go: true, key, branch: pull.head.ref, head: pull.head.sha, main: main.object.sha, ...received, previous, ...(confirmable ? { confirmable } : {}) }
}

function confirmableBy(question, askedAt) {
  if (!question || !(question.created_at < askedAt)) return ''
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
    if (result.context) fs.writeFileSync(path.join(directory, 'context.json'), JSON.stringify(result.context, null, 2))
    fs.writeFileSync(path.join(directory, 'check.json'), JSON.stringify({ key: result.key, branch: result.branch, head: result.head, main: result.main, bare: result.bare }))
  }
  const values = result.go ? { go: true, branch: result.branch, head: result.head, main: result.main, bare: result.bare, confirmable: result.confirmable || '', origins: result.origins || '' } : { go: false }
  fs.appendFileSync(outputFile, Object.entries(values).map(([name, value]) => `${name}=${value}\n`).join(''))
}

async function run(mode) {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_EVENT_PATH, GITHUB_EVENT_NAME, PULL_NUMBER, COMMENT_ID, REVIEW_ID, OWNER_ID, REQUEST_DIR, GITHUB_OUTPUT } = process.env
  if (mode === 'gate') return gate({ payload: JSON.parse(fs.readFileSync(GITHUB_EVENT_PATH, 'utf8')), event: GITHUB_EVENT_NAME, repository: GITHUB_REPOSITORY, token: GITHUB_TOKEN })
  const targets = [COMMENT_ID, REVIEW_ID].filter(Boolean)
  if (targets.length !== 1 || ![PULL_NUMBER, ...targets].every(isNumber)) throw new Error('Informe o pull request e um comentário ou uma revisão, só com dígitos.')
  const result = await check({ repository: GITHUB_REPOSITORY, number: Number(PULL_NUMBER), commentId: Number(COMMENT_ID), reviewId: Number(REVIEW_ID), ownerId: Number(OWNER_ID), token: GITHUB_TOKEN })
  writeCheck(REQUEST_DIR, GITHUB_OUTPUT, result)
}

if (require.main === module) {
  run(process.argv[2]).catch((error) => {
    console.log(`::error::${error.message}`)
    process.exitCode = 1
  })
}

module.exports = { gate, check, writeCheck }
