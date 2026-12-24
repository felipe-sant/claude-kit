const fs = require('node:fs')
const { fetchWithRetry } = require('./fetch-with-retry')
const { SIZE_LABELS, SMALL_SIZE_LABELS, BLOCK_LABELS, REQUIRED_LABELS, RECOGNIZED_AUTHORS, FAILURE_MARK, RESOLVED_MARK } = require('./issue-vocabulary')

const MAX_CLASSIFY = 10
const COLLABORATOR_ASSOCIATIONS = ['OWNER', 'MEMBER', 'COLLABORATOR']
const SIZE_PREFIX = 'Size:'
const API_URL = 'https://api.github.com'
const PAGE_SIZE = 100
const BOT_PATH_PREFIX = '/apps/'
const CODE_BLOCK_PATTERN = /```[\s\S]*?```/g
const INLINE_CODE_PATTERN = /`[^`\n]*`/g
const DEPENDENCY_PATTERN = /\bdepende\s+d[eoa]\s+(#\d+(?:(?:\s*,\s*e\s+|\s*,\s*|\s+e\s+)#\d+)*)/gi
const ISSUE_NUMBER_PATTERN = /#(\d+)/g
const AGENT_JOB_NAME = 'Agente'
const AGENT_WORKFLOW_FILE = 'issue-claude-agent.yml'
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_USED_REASON = 'Já houve um trabalho hoje, no horário de Brasília: a próxima issue fica para o dia seguinte ou para um pedido manual.'

function hasSizeLabel(issue) {
  return issue.labels.some((label) => label.startsWith(SIZE_PREFIX))
}

function blocksOf(issue) {
  return issue.labels.filter((label) => BLOCK_LABELS.includes(label))
}

function sizeLabelsOf(issue) {
  return issue.labels.filter((label) => label.startsWith(SIZE_PREFIX))
}

function isSmallSized(issue) {
  const sizes = sizeLabelsOf(issue)
  return sizes.length === 1 && SMALL_SIZE_LABELS.includes(sizes[0])
}

function hasOwnBranch(issue, branches) {
  return branches.some((name) => new RegExp(`^[a-z]+/${issue.number}-`).test(name))
}

function extractDependencies(body, ownNumber) {
  const text = (body || '').replace(CODE_BLOCK_PATTERN, ' ').replace(INLINE_CODE_PATTERN, ' ')
  const numbers = new Set()
  for (const phrase of text.matchAll(DEPENDENCY_PATTERN)) {
    for (const cited of phrase[1].matchAll(ISSUE_NUMBER_PATTERN)) numbers.add(Number(cited[1]))
  }
  numbers.delete(ownNumber)
  return [...numbers].sort((first, second) => first - second)
}

function openDependencies(issue, openNumbers) {
  return extractDependencies(issue.body, issue.number).filter((number) => openNumbers.has(number))
}

function isBaseEligible(issue) {
  return (
    !issue.isPullRequest &&
    COLLABORATOR_ASSOCIATIONS.includes(issue.authorAssociation) &&
    issue.assignees.length === 0 &&
    issue.linkedPullRequests === 0
  )
}

function byOldest(first, second) {
  return new Date(first.createdAt) - new Date(second.createdAt) || first.number - second.number
}

function isUnresolvedFailure(comment) {
  return RECOGNIZED_AUTHORS.includes(comment.author) && comment.body.includes(FAILURE_MARK) && !comment.body.includes(RESOLVED_MARK)
}

function byUntriedThenOldest(first, second) {
  return Number(first.comments.some(isUnresolvedFailure)) - Number(second.comments.some(isUnresolvedFailure)) || byOldest(first, second)
}

const REQUESTED_ISSUE_PATTERN = /^[1-9][0-9]*$/
const MODES = ['size-set', 'agent']

function isQueuedSmall(issue, branches, openNumbers) {
  return (
    isBaseEligible(issue) &&
    isSmallSized(issue) &&
    blocksOf(issue).length === 0 &&
    !hasOwnBranch(issue, branches) &&
    openDependencies(issue, openNumbers).length === 0
  )
}

function selectSizeSet({ issues }) {
  const classify = issues
    .filter(isBaseEligible)
    .filter((issue) => !hasSizeLabel(issue))
    .sort(byOldest)
    .slice(0, MAX_CLASSIFY)
    .map((issue) => issue.number)
  const reason = classify.length > 0 ? `Classificar: ${classify.join(', ')}.` : 'Nenhuma issue para classificar.'
  return { classify, reason }
}

function dependencyReason(number, open) {
  if (open.length === 0) return ''
  const listed = open.map((cited) => `#${cited}`).join(', ')
  return open.length === 1 ? `A issue ${number} depende da issue ${listed}, ainda aberta.` : `A issue ${number} depende das issues ${listed}, ainda abertas.`
}

function blockReason(number, blocks) {
  return blocks.length > 0 ? `A issue ${number} tem etiqueta de bloqueio: ${blocks.join(', ')}.` : ''
}

function sizeReason(number, issue) {
  const sizes = sizeLabelsOf(issue)
  if (sizes.length !== 1) return `A issue ${number} precisa ter exatamente uma etiqueta de tamanho: ${SIZE_LABELS.join(', ')}.`
  if (!SIZE_LABELS.includes(sizes[0])) return `A issue ${number} tem a etiqueta ${sizes[0]}, que não é um tamanho reconhecido.`
  if (!SMALL_SIZE_LABELS.includes(sizes[0])) return `A issue ${number} tem o tamanho Size: M, Size: G ou Size: XG.`
  return ''
}

function refusalReason(issue, number, branches, openNumbers) {
  if (!issue || issue.isPullRequest) return `A issue ${number} não foi encontrada entre as issues abertas: ela não existe, está fechada ou é um pull request.`
  if (!COLLABORATOR_ASSOCIATIONS.includes(issue.authorAssociation)) return `A issue ${number} não foi aberta por dono, membro ou colaborador do repositório.`
  if (issue.assignees.length > 0) return `A issue ${number} tem responsável.`
  if (issue.linkedPullRequests > 0) return `A issue ${number} já tem pull request ligado.`
  const blockMessage = blockReason(number, blocksOf(issue))
  if (blockMessage !== '') return blockMessage
  const sizeMessage = sizeReason(number, issue)
  if (sizeMessage !== '') return sizeMessage
  if (hasOwnBranch(issue, branches)) return `A issue ${number} já tem branch própria.`
  return dependencyReason(number, openDependencies(issue, openNumbers))
}

function isAutomaticRequest(requested) {
  return requested === null || requested.trim() === ''
}

function selectAgent({ issues, branches, requested, ranToday = false }) {
  const requestedText = requested === null ? '' : requested.trim()
  const openNumbers = new Set(issues.filter((issue) => !issue.isPullRequest).map((issue) => issue.number))

  if (isAutomaticRequest(requested)) {
    if (ranToday) return { prIssue: '', reason: DAY_USED_REASON }
    const queued = issues.filter((issue) => isQueuedSmall(issue, branches, openNumbers)).sort(byUntriedThenOldest)
    if (queued.length === 0) return { prIssue: '', reason: 'Nenhuma issue PP ou P na fila.' }
    return { prIssue: queued[0].number, reason: `Pull request da issue ${queued[0].number}.` }
  }

  if (!REQUESTED_ISSUE_PATTERN.test(requestedText)) return { prIssue: '', reason: 'O número informado não é válido: use só dígitos, como 76.' }
  const number = Number(requestedText)
  const reason = refusalReason(issues.find((issue) => issue.number === number), number, branches, openNumbers)
  if (reason !== '') return { prIssue: '', reason }
  return { prIssue: number, reason: `Pull request da issue ${number}.` }
}

function parseMode(value) {
  if (!MODES.includes(value)) throw new Error(`Informe o modo: ${MODES.join(' ou ')}.`)
  return value
}

function writeOutputs(file, outputs) {
  const lines = Object.entries(outputs).map(([name, value]) => `${name}=${value}`)
  fs.appendFileSync(file, `${lines.join('\n')}\n`)
}

function writeSummary(file, reason) {
  fs.appendFileSync(file, `${reason}\n`)
}

async function request(token, url, options = {}) {
  let response
  try {
    response = await fetchWithRetry(url, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
    })
  } catch {
    throw new Error(`Não foi possível falar com a API do GitHub em ${url}.`)
  }
  if (!response.ok) throw new Error(`A API do GitHub respondeu ${response.status} em ${url}.`)
  return response.json()
}

async function fetchAllPages(token, url) {
  const items = []
  for (let page = 1; ; page += 1) {
    const separator = url.includes('?') ? '&' : '?'
    const batch = await request(token, `${url}${separator}per_page=${PAGE_SIZE}&page=${page}`)
    items.push(...batch)
    if (batch.length < PAGE_SIZE) return items
  }
}

const ISSUES_QUERY = `query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    issues(states: OPEN, first: ${PAGE_SIZE}, after: $cursor, orderBy: { field: CREATED_AT, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        createdAt
        body
        authorAssociation
        assignees(first: 1) { totalCount }
        labels(first: 50) { nodes { name } }
        closedByPullRequestsReferences(first: 1, includeClosedPrs: true) { totalCount }
        comments(last: ${PAGE_SIZE}) { nodes { body author { login resourcePath } } }
      }
    }
  }
}`

function normalizeAuthor(author) {
  if (!author) return ''
  return author.resourcePath.startsWith(BOT_PATH_PREFIX) ? `${author.login}[bot]` : author.login
}

function normalizeIssue(node) {
  return {
    number: node.number,
    createdAt: node.createdAt,
    isPullRequest: false,
    authorAssociation: node.authorAssociation,
    assignees: Array.from({ length: node.assignees.totalCount }, () => 'assignee'),
    labels: node.labels.nodes.map((label) => label.name),
    linkedPullRequests: node.closedByPullRequestsReferences.totalCount,
    body: node.body || '',
    comments: node.comments.nodes.map((comment) => ({ author: normalizeAuthor(comment.author), body: comment.body }))
  }
}

async function fetchIssues(token, repository) {
  const [owner, name] = repository.split('/')
  const issues = []
  let cursor = null
  for (;;) {
    const body = JSON.stringify({ query: ISSUES_QUERY, variables: { owner, name, cursor } })
    const payload = await request(token, `${API_URL}/graphql`, { method: 'POST', body })
    if (payload.errors) throw new Error(`A API GraphQL do GitHub devolveu erro: ${payload.errors[0].message}`)
    if (!payload.data || !payload.data.repository) throw new Error(`A API do GitHub não devolveu o repositório ${repository}.`)
    const connection = payload.data.repository.issues
    issues.push(...connection.nodes.map(normalizeIssue))
    if (!connection.pageInfo.hasNextPage) return issues
    cursor = connection.pageInfo.endCursor
  }
}

async function fetchBranches(token, repository) {
  const branches = await fetchAllPages(token, `${API_URL}/repos/${repository}/branches`)
  return branches.map((branch) => branch.name)
}

async function fetchLabelNames(token, repository) {
  const labels = await fetchAllPages(token, `${API_URL}/repos/${repository}/labels`)
  return labels.map((label) => label.name)
}

async function assertRequiredLabels(token, repository) {
  const existing = await fetchLabelNames(token, repository)
  const missing = REQUIRED_LABELS.filter((name) => !existing.includes(name))
  if (missing.length > 0) throw new Error(`Faltam etiquetas no repositório: ${missing.join(', ')}. Crie-as antes de rodar a automação.`)
}

function brasiliaDayStart(now) {
  const brasiliaDay = new Date(now.getTime() - BRASILIA_OFFSET_MS).toISOString().slice(0, 10)
  return new Date(Date.parse(`${brasiliaDay}T00:00:00Z`) + BRASILIA_OFFSET_MS)
}

async function fetchAgentRunsSince(token, repository, dayStart) {
  const runs = []
  for (let page = 1; ; page += 1) {
    const payload = await request(token, `${API_URL}/repos/${repository}/actions/workflows/${AGENT_WORKFLOW_FILE}/runs?per_page=${PAGE_SIZE}&page=${page}`)
    if (!payload || !Array.isArray(payload.workflow_runs)) throw new Error('A API do GitHub não devolveu as execuções do agente.')
    const today = payload.workflow_runs.filter((run) => new Date(run.created_at) >= dayStart)
    runs.push(...today)
    if (today.length < payload.workflow_runs.length || payload.workflow_runs.length < PAGE_SIZE) return runs
  }
}

async function fetchRunJobs(token, repository, runId) {
  const payload = await request(token, `${API_URL}/repos/${repository}/actions/runs/${runId}/jobs?per_page=${PAGE_SIZE}`)
  if (!payload || !Array.isArray(payload.jobs)) throw new Error(`A API do GitHub não devolveu os trabalhos da execução ${runId}.`)
  return payload.jobs
}

function isStartedAgentJob(job) {
  return job.name === AGENT_JOB_NAME && job.conclusion !== 'skipped'
}

async function hasAgentWorkToday(token, repository, currentRunId, now) {
  const runs = await fetchAgentRunsSince(token, repository, brasiliaDayStart(now))
  for (const run of runs) {
    if (String(run.id) === String(currentRunId)) continue
    const jobs = await fetchRunJobs(token, repository, run.id)
    if (jobs.some(isStartedAgentJob)) return true
  }
  return false
}

async function runSelection({ mode, token, repository, requested = null, runId, now = new Date() }) {
  await assertRequiredLabels(token, repository)
  const issues = await fetchIssues(token, repository)
  if (mode === 'size-set') {
    const selection = selectSizeSet({ issues })
    return { outputs: { classify: selection.classify.join(','), reason: selection.reason }, reason: selection.reason }
  }
  const branches = await fetchBranches(token, repository)
  const ranToday = isAutomaticRequest(requested) && (await hasAgentWorkToday(token, repository, runId, now))
  const selection = selectAgent({ issues, branches, requested, ranToday })
  return { outputs: { pr_issue: selection.prIssue, reason: selection.reason }, reason: selection.reason }
}

async function main() {
  const mode = parseMode(process.argv[2])
  const token = process.env.GITHUB_TOKEN
  const repository = process.env.GITHUB_REPOSITORY
  if (!token) throw new Error('Falta a variável GITHUB_TOKEN.')
  if (!repository) throw new Error('Falta a variável GITHUB_REPOSITORY.')

  const result = await runSelection({
    mode,
    token,
    repository,
    requested: process.env.REQUESTED_ISSUE ?? null,
    runId: process.env.GITHUB_RUN_ID,
    now: new Date()
  })
  console.log(result.reason)
  if (process.env.GITHUB_OUTPUT) writeOutputs(process.env.GITHUB_OUTPUT, result.outputs)
  else console.log(JSON.stringify(result.outputs))
  if (process.env.GITHUB_STEP_SUMMARY) writeSummary(process.env.GITHUB_STEP_SUMMARY, result.reason)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

module.exports = {
  selectSizeSet,
  selectAgent,
  extractDependencies,
  parseMode,
  writeOutputs,
  writeSummary,
  normalizeAuthor,
  normalizeIssue,
  fetchIssues,
  request,
  runSelection,
  assertRequiredLabels,
  hasAgentWorkToday,
  MAX_CLASSIFY
}
