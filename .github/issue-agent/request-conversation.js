const { request, fetchAllPages } = require('./select-issues')

const ITEM_LIMIT = 8000
const TOTAL_LIMIT = 60000
const HUNK_LINES = 10
const EDIT_BATCH = 100
const CUT_MARK = ' [cortado]'
const WRITE_PERMISSIONS = ['admin', 'write']
const HIDDEN = /<!--[\s\S]*?(?:-->|$)/g
const ANSWER_MARK = '<!-- jerry-pedido:'
const ANSWERED_KEY = /<!-- jerry-pedido:((?:comment|review):\d+) -->/
const ANSWER_RESULT = /<!-- jerry-resultado:(atendido|parcial|pergunta|falha) -->/
const EDITS_QUERY = 'query($ids: [ID!]!) { nodes(ids: $ids) { ... on Comment { lastEditedAt editor { ... on User { databaseId } ... on Bot { databaseId } } } } }'
const THREADS_QUERY = 'query($owner: String!, $name: String!, $number: Int!, $cursor: String) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { reviewThreads(first: 100, after: $cursor) { pageInfo { hasNextPage endCursor } nodes { isResolved comments(first: 1) { nodes { databaseId } } } } } } }'

const visibleText = (body) => String(body || '').replace(HIDDEN, '').trim()

const cutItem = (text) => (text.length > ITEM_LIMIT ? `${text.slice(0, ITEM_LIMIT)}${CUT_MARK}` : text)

async function graphql(api, query, variables) {
  const payload = await request(api.token, `${api.url}/graphql`, { method: 'POST', body: JSON.stringify({ query, variables }) })
  if (payload.errors || !payload.data) throw new Error('A API do GitHub não devolveu a conversa inteira.')
  return payload.data
}

async function resolvedThreads(api, repository, number) {
  const [owner, name] = repository.split('/')
  const resolved = new Map()
  for (let cursor = null; ;) {
    const { repository: found } = await graphql(api, THREADS_QUERY, { owner, name, number, cursor })
    const threads = found.pullRequest.reviewThreads
    for (const thread of threads.nodes) resolved.set(thread.comments.nodes[0]?.databaseId, thread.isResolved)
    if (!threads.pageInfo.hasNextPage) return resolved
    cursor = threads.pageInfo.endCursor
  }
}

async function editsOf(api, ids) {
  const edits = []
  for (let start = 0; start < ids.length; start += EDIT_BATCH) {
    const batch = ids.slice(start, start + EDIT_BATCH)
    const { nodes } = await graphql(api, EDITS_QUERY, { ids: batch })
    if (nodes?.length !== batch.length || !nodes.every((node) => node && 'lastEditedAt' in node)) throw new Error('Não foi possível saber quem editou a conversa.')
    edits.push(...nodes)
  }
  return edits
}

function roleReader(api, base, ownerId, isJerry) {
  const known = new Map()
  const permissionRole = async (login) => {
    try {
      const { permission } = await request(api.token, `${base}/collaborators/${encodeURIComponent(login)}/permission`)
      return WRITE_PERMISSIONS.includes(permission) ? 'colaborador' : 'sem-acesso'
    } catch {
      return 'sem-conferencia'
    }
  }
  return async (user) => {
    if (!user) return 'sem-acesso'
    if (isJerry(user)) return 'jerry'
    if (user.type !== 'User') return 'robo'
    if (user.id === ownerId) return 'dono'
    if (!known.has(user.login)) known.set(user.login, await permissionRole(user.login))
    return known.get(user.login)
  }
}

const serialized = (conversation) => JSON.stringify(conversation, null, 2)

function capped(counts, items) {
  const startingAt = (start) => ({ ...counts, cortados: start, itens: items.slice(start) })
  let first = 0
  let last = Math.max(items.length - 1, 0)
  while (first < last) {
    const middle = Math.floor((first + last) / 2)
    if (serialized(startingAt(middle)).length > TOTAL_LIMIT) first = middle + 1
    else last = middle
  }
  return startingAt(first)
}

async function sourcesOf(api, { base, repository, number, pull, commentId, reviewId }) {
  const [comments, reviews, lines, resolved] = await Promise.all([
    fetchAllPages(api.token, `${base}/issues/${number}/comments`),
    fetchAllPages(api.token, `${base}/pulls/${number}/reviews`),
    fetchAllPages(api.token, `${base}/pulls/${number}/comments`),
    resolvedThreads(api, repository, number)
  ])
  const entry = (tipo, source, date, extra = {}, key) => ({ tipo, user: source.user, node: source.node_id, data: date, body: source.body, extra, key })
  const inline = (line) => {
    const root = line.in_reply_to_id || line.id
    return entry('linha', line, line.created_at, {
      arquivo: line.path,
      linha: line.line ?? line.original_line ?? null,
      trecho: cutItem(String(line.diff_hunk || '').split('\n').slice(-HUNK_LINES).join('\n')),
      conversa: root,
      resolvida: resolved.get(root) === true,
      ...(reviewId && line.pull_request_review_id === reviewId ? { pedido: true } : {})
    }, `review:${line.pull_request_review_id}`)
  }
  return [
    entry('descricao', pull, pull.created_at),
    ...comments.map((comment) => entry('comentario', comment, comment.created_at, commentId && comment.id === commentId ? { pedido: true } : {}, `comment:${comment.id}`)),
    ...reviews.filter((review) => review.submitted_at).map((review) => entry('revisao', review, review.submitted_at, { estado: review.state, ...(reviewId && review.id === reviewId ? { pedido: true } : {}) }, `review:${review.id}`)),
    ...lines.map(inline)
  ]
}

const hasContent = (source) => Boolean(visibleText(source.body)) || (source.tipo === 'revisao' && source.extra.estado !== 'COMMENTED')

const isJerryContent = (source) => source.tipo === 'descricao' || (source.tipo === 'comentario' && source.body.includes(ANSWER_MARK))

function answersIn(sources) {
  const answers = new Map()
  for (const source of sources.filter((candidate) => candidate.papel === 'jerry' && candidate.tipo === 'comentario')) {
    const key = source.body.match(ANSWERED_KEY)?.[1]
    const resultado = source.body.match(ANSWER_RESULT)?.[1]
    if (key) answers.set(key, { data: source.data, ...(resultado ? { resultado } : {}) })
  }
  return answers
}

async function readConversation({ base, apiUrl, repository, number, pull, ownerId, token, commentId, reviewId, isJerry }) {
  const api = { url: apiUrl, token }
  const roleOf = roleReader(api, base, ownerId, isJerry)
  const counts = { semAcesso: 0, semPapelConferido: 0, editados: 0 }
  const allowed = []
  for (const source of await sourcesOf(api, { base, repository, number, pull, commentId, reviewId })) {
    if (!hasContent(source)) continue
    const role = await roleOf(source.user)
    if (role === 'robo' || (role === 'jerry' && !isJerryContent(source))) continue
    if (role === 'sem-acesso') counts.semAcesso += 1
    else if (role === 'sem-conferencia') counts.semPapelConferido += 1
    else allowed.push({ ...source, papel: role })
  }
  const edits = await editsOf(api, allowed.map((source) => source.node))
  const trusted = allowed.filter((source, index) => !edits[index].lastEditedAt || [source.user.id, ownerId].includes(edits[index].editor?.databaseId))
  counts.editados = allowed.length - trusted.length
  const answers = answersIn(trusted)
  const answerTo = (source) => (source.papel === 'dono' && answers.has(source.key) ? { respondido: answers.get(source.key) } : {})
  const items = trusted
    .map((source) => ({ tipo: source.tipo, autor: source.user.login, papel: source.papel, data: source.data, texto: cutItem(visibleText(source.body)), ...source.extra, ...answerTo(source) }))
    .sort((first, second) => String(first.data).localeCompare(String(second.data)))
  return capped(counts, items)
}

module.exports = { readConversation, serialized, ITEM_LIMIT, TOTAL_LIMIT }
