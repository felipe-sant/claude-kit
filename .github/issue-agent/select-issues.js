const fs = require('node:fs')
const { fetchWithRetry } = require('./fetch-with-retry')
const {
  SIZE_LABELS,
  SMALL_SIZE_LABELS,
  SPEC_SIZE_LABELS,
  BLOCK_LABELS,
  SPEC_ONLY_LABEL,
  SPEC_APPROVED_LABEL,
  REQUIRED_LABELS,
  NEW_CLASSIFICATION_MARK,
  RECOGNIZED_AUTHORS,
  FAILURE_MARK,
  RESOLVED_MARK,
  PULL_REQUEST_LINE,
  ANNOUNCE_JOB_PATTERN,
  SPEC_COMMIT_PATTERN
} = require('./issue-vocabulary')

const PERSON_TYPE = 'User'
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
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_WAITING_PULLS = 3
const TRIED_REASON = 'As issues que restam já foram tentadas hoje e voltam amanhã.'
const EMPTY_QUEUE_REASON = 'Nenhuma issue PP, P, M ou G na fila.'
const HISTORY_REASON = 'Não deu para ler o que já foi tentado hoje, por isso nada começou. Rode de novo mais tarde, ou peça a issue pelo número.'
const MEDIUM_SIZE = 'Size: M'
const LARGE_SIZE = 'Size: G'
const EXTRA_LARGE_SIZE = 'Size: XG'
const SPECS_FOLDER = '.specs'
const SPEC_BRANCH_PATTERN = /^[a-z]+\/([1-9][0-9]*)-/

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

function isSizable(issue) {
  return !issue.isPullRequest && COLLABORATOR_ASSOCIATIONS.includes(issue.authorAssociation) && issue.linkedPullRequests === 0
}

function isBaseEligible(issue) {
  return isSizable(issue) && issue.assignees.length === 0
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

function sizeOf(issue) {
  const sizes = sizeLabelsOf(issue)
  return sizes.length === 1 ? sizes[0] : ''
}

function isSpecSized(issue) {
  return SPEC_SIZE_LABELS.includes(sizeOf(issue))
}

function isApproved(issue) {
  return issue.approved === true
}

function isNewClassification(issue) {
  return issue.comments.some((comment) => RECOGNIZED_AUTHORS.includes(comment.author) && comment.body.includes(NEW_CLASSIFICATION_MARK))
}

function specPullsOf(pulls) {
  return pulls
    .filter((pull) => pull.fromRepo && pull.labels.includes(SPEC_ONLY_LABEL) && SPEC_BRANCH_PATTERN.test(pull.branch))
    .map((pull) => ({ number: pull.number, branch: pull.branch, issueNumber: issueNumberOf(pull), approved: isApprovalPull(pull) }))
}

function specPullsFor(number, specPulls) {
  return specPulls.filter((pull) => pull.issueNumber === number)
}

function isBuildReady(issue, specPulls) {
  const own = specPullsFor(issue.number, specPulls)
  return sizeOf(issue) === MEDIUM_SIZE && own.length === 1 && own[0].approved
}

function hasMergedSpec(issue, specFiles) {
  return specFiles.some((name) => new RegExp(`^[a-z]+-${issue.number}-`).test(name))
}

function isQueuedSpec(issue, branches, openNumbers, specPulls, specFiles) {
  return (
    !hasMergedSpec(issue, specFiles) &&
    isBaseEligible(issue) &&
    isSpecSized(issue) &&
    !isApproved(issue) &&
    blocksOf(issue).length === 0 &&
    specPullsFor(issue.number, specPulls).length === 0 &&
    !hasOwnBranch(issue, branches) &&
    openDependencies(issue, openNumbers).length === 0 &&
    isNewClassification(issue)
  )
}

function noChoice(reason) {
  return { prIssue: '', reason, stage: '', specBranch: '', specPull: '' }
}

function choiceFor(issue, specPulls) {
  const number = issue.number
  if (isBuildReady(issue, specPulls)) {
    const [pull] = specPullsFor(number, specPulls)
    return { prIssue: number, reason: `Retomada da issue ${number}: a especificação foi aprovada.`, stage: 'build', specBranch: pull.branch, specPull: pull.number }
  }
  if (isSpecSized(issue)) return { prIssue: number, reason: `Especificação da issue ${number}.`, stage: 'spec', specBranch: '', specPull: '' }
  return { prIssue: number, reason: `Pull request da issue ${number}.`, stage: 'small', specBranch: '', specPull: '' }
}

function selectSizeSet({ issues }) {
  const classify = issues
    .filter(isSizable)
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
  if (sizes[0] === EXTRA_LARGE_SIZE) return `A issue ${number} tem o tamanho Size: XG, que o agente de issues não pega.`
  return ''
}

function approvedRefusal(number, issue, pullCount) {
  if (sizeOf(issue) === LARGE_SIZE) return `A issue ${number} tem especificação aprovada: a G segue com o time, o agente de issues não a retoma.`
  if (pullCount === 0) return `A issue ${number} tem especificação aprovada, mas não há pull request de especificação aberto para ela.`
  if (pullCount > 1) return `A issue ${number} tem especificação aprovada, mas há mais de um pull request de especificação aberto para ela.`
  return ''
}

function smallRefusal(number, issue, branches, openNumbers) {
  if (hasOwnBranch(issue, branches)) return `A issue ${number} já tem branch própria.`
  return dependencyReason(number, openDependencies(issue, openNumbers))
}

function specRefusal(number, issue, branches, openNumbers, specPulls, specFiles) {
  const pullCount = specPullsFor(number, specPulls).length
  if (isApproved(issue)) return approvedRefusal(number, issue, pullCount)
  if (pullCount > 0) return `A issue ${number} tem pull request de especificação aberto, sem a etiqueta "${SPEC_APPROVED_LABEL}" posta por uma pessoa. Se o código ainda não foi enviado a ele, aprove com a etiqueta no pull request; se já foi, não a ponha: termine o pull request à mão.`
  if (hasMergedSpec(issue, specFiles)) return `A issue ${number} já tem especificação na principal: continue a partir dela, o agente de issues não escreve outra.`
  return smallRefusal(number, issue, branches, openNumbers)
}

function refusalReason(issue, number, branches, openNumbers, specPulls, specFiles) {
  if (!issue || issue.isPullRequest) return `A issue ${number} não foi encontrada entre as issues abertas: ela não existe, está fechada ou é um pull request.`
  if (!COLLABORATOR_ASSOCIATIONS.includes(issue.authorAssociation)) return `A issue ${number} não foi aberta por dono, membro ou colaborador do repositório.`
  if (issue.assignees.length > 0) return `A issue ${number} tem responsável.`
  if (issue.linkedPullRequests > 0) return `A issue ${number} já tem pull request ligado.`
  const blockMessage = blockReason(number, blocksOf(issue))
  if (blockMessage !== '') return blockMessage
  const sizeMessage = sizeReason(number, issue)
  if (sizeMessage !== '') return sizeMessage
  if (isSpecSized(issue)) return specRefusal(number, issue, branches, openNumbers, specPulls, specFiles)
  return smallRefusal(number, issue, branches, openNumbers)
}

function isAutomaticRequest(requested) {
  return requested === null || requested.trim() === ''
}

function isJerryPull(pull) {
  return pull.fromRepo && SPEC_BRANCH_PATTERN.test(pull.branch) && (pull.body || '').split('\n').some((line) => line.trim() === PULL_REQUEST_LINE)
}

function issueNumberOf(pull) {
  return Number(pull.branch.match(SPEC_BRANCH_PATTERN)[1])
}

function isApprovalPull(pull) {
  return isJerryPull(pull) && pull.labels.includes(SPEC_APPROVED_LABEL)
}

function hasApproval(issueNumber, pulls) {
  const own = pulls.filter((pull) => isJerryPull(pull) && issueNumberOf(pull) === issueNumber)
  const specOnes = own.filter((pull) => pull.labels.includes(SPEC_ONLY_LABEL))
  return (specOnes.length > 0 ? specOnes : own).some(isApprovalPull)
}

function isWaitingOwner(pull, issues) {
  const number = issueNumberOf(pull)
  const issue = issues.find((candidate) => candidate.number === number)
  if (!issue || !isApproved(issue) || sizeLabelsOf(issue).length > 1) return true
  if (sizeOf(issue) === LARGE_SIZE) return false
  if (!pull.labels.includes(SPEC_ONLY_LABEL)) return true
  return sizeOf(issue) === MEDIUM_SIZE && blocksOf(issue).length > 0
}

function blockedNote(pull, issues) {
  if (!pull.labels.includes(SPEC_ONLY_LABEL)) return ''
  const number = issueNumberOf(pull)
  const issue = issues.find((candidate) => candidate.number === number)
  if (!issue || !isApproved(issue) || blocksOf(issue).length === 0) return ''
  return ` (a issue ${number} tem etiqueta de bloqueio: ${blocksOf(issue).join(', ')})`
}

function waitingPulls(pulls, issues) {
  return pulls.filter((pull) => isJerryPull(pull) && isWaitingOwner(pull, issues))
}

function waitingReason(waiting, issues, postponed) {
  const listed = waiting.map((pull) => `#${pull.number}${blockedNote(pull, issues)}`).join(', ')
  const later = postponed.map((issue) => ` A especificação aprovada da issue ${issue.number} já foi tentada hoje: ela volta amanhã, ou antes por pedido manual.`)
  return `Há ${waiting.length} pull requests esperando você: ${listed}.${later.join('')}`
}

function isBlockedCandidate(issue) {
  const sized = isSmallSized(issue) || (isSpecSized(issue) && !(sizeOf(issue) === LARGE_SIZE && isApproved(issue)))
  return isBaseEligible(issue) && sized && blocksOf(issue).length > 0
}

function emptyReason(issues) {
  const blocked = issues.filter(isBlockedCandidate).sort(byOldest)
  if (blocked.length === 0) return EMPTY_QUEUE_REASON
  return `Há issues esperando você, com etiqueta de bloqueio: ${blocked.map((issue) => `#${issue.number}`).join(', ')}.`
}

function pairKey(number, stage) {
  return `${number}:${stage}`
}

function failedSince(issue, dayStart) {
  return dayStart !== null && issue.comments.some((comment) => isUnresolvedFailure(comment) && new Date(comment.updatedAt) >= dayStart)
}

function automaticChoice({ issues, branches, pulls, specPulls, openNumbers, specFiles, tried, dayStart }) {
  const untried = (issue) => !tried.has(pairKey(issue.number, choiceFor(issue, specPulls).stage)) && !failedSince(issue, dayStart)
  const build = issues.filter((issue) => isBaseEligible(issue) && blocksOf(issue).length === 0 && isBuildReady(issue, specPulls))
  const [approved] = build.filter(untried).sort(byUntriedThenOldest)
  if (approved) return choiceFor(approved, specPulls)
  const waiting = waitingPulls(pulls, issues)
  if (waiting.length >= MAX_WAITING_PULLS) return noChoice(waitingReason(waiting, issues, build))
  const queued = issues.filter((issue) => isQueuedSmall(issue, branches, openNumbers) || isQueuedSpec(issue, branches, openNumbers, specPulls, specFiles))
  const [next] = queued.filter(untried).sort(byUntriedThenOldest)
  if (next) return choiceFor(next, specPulls)
  return noChoice(build.length + queued.length > 0 ? TRIED_REASON : emptyReason(issues))
}

function selectAgent({ issues, branches, requested, tried = new Set(), dayStart = null, pulls = [], specFiles = [] }) {
  const requestedText = requested === null ? '' : requested.trim()
  const openNumbers = new Set(issues.filter((issue) => !issue.isPullRequest).map((issue) => issue.number))
  const specPulls = specPullsOf(pulls)

  const judged = issues.map((issue) => ({ ...issue, approved: hasApproval(issue.number, pulls) }))

  if (isAutomaticRequest(requested)) return automaticChoice({ issues: judged, branches, pulls, specPulls, openNumbers, specFiles, tried, dayStart })

  if (!REQUESTED_ISSUE_PATTERN.test(requestedText)) return noChoice('O número informado não é válido: use só dígitos, como 76.')
  const number = Number(requestedText)
  const target = judged.find((issue) => issue.number === number)
  const reason = refusalReason(target, number, branches, openNumbers, specPulls, specFiles)
  if (reason !== '') return noChoice(reason)
  return choiceFor(target, specPulls)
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

function apiError(failure, url, detail = '') {
  return Object.assign(new Error(`${failure} em ${url}.${detail}`), { publicMessage: `${failure}.${detail}` })
}

async function request(token, url, options = {}) {
  let response
  try {
    response = await fetchWithRetry(url, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
    })
  } catch {
    throw apiError('Não foi possível falar com a API do GitHub', url)
  }
  if (!response.ok) throw apiError(`A API do GitHub respondeu ${response.status}`, url)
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
        closedByPullRequestsReferences(first: 10, includeClosedPrs: true) { totalCount nodes { merged isCrossRepository headRefName body labels(first: 20) { nodes { name } } } }
        comments(last: ${PAGE_SIZE}) { nodes { body updatedAt author { login resourcePath } } }
      }
    }
  }
}`

function normalizeAuthor(author) {
  if (!author) return ''
  return author.resourcePath.startsWith(BOT_PATH_PREFIX) ? `${author.login}[bot]` : author.login
}

function isUnmergedSpecLink(pull, issueNumber) {
  const branch = pull.headRefName.match(SPEC_BRANCH_PATTERN)
  return (
    !pull.merged &&
    !pull.isCrossRepository &&
    branch !== null &&
    Number(branch[1]) === issueNumber &&
    pull.labels.nodes.some((label) => label.name === SPEC_ONLY_LABEL) &&
    SPEC_COMMIT_PATTERN.test(pull.body || '')
  )
}

function countBlockingLinks(node) {
  const { totalCount, nodes } = node.closedByPullRequestsReferences
  return totalCount - nodes.filter((pull) => isUnmergedSpecLink(pull, node.number)).length
}

function normalizeIssue(node) {
  return {
    number: node.number,
    createdAt: node.createdAt,
    isPullRequest: false,
    authorAssociation: node.authorAssociation,
    assignees: Array.from({ length: node.assignees.totalCount }, () => 'assignee'),
    labels: node.labels.nodes.map((label) => label.name),
    linkedPullRequests: countBlockingLinks(node),
    body: node.body || '',
    comments: node.comments.nodes.map((comment) => ({ author: normalizeAuthor(comment.author), body: comment.body, updatedAt: comment.updatedAt }))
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

function normalizePull(pull, repository) {
  return {
    number: pull.number,
    branch: pull.head.ref,
    labels: pull.labels.map((label) => label.name),
    body: pull.body || '',
    fromRepo: pull.head.repo !== null && pull.head.repo.full_name === repository
  }
}

async function confirmApproval(token, repository, pull) {
  if (!isApprovalPull(pull)) return pull
  const events = await fetchAllPages(token, `${API_URL}/repos/${repository}/issues/${pull.number}/events`)
  const last = events.filter((event) => event.event === 'labeled' && event.label?.name === SPEC_APPROVED_LABEL).at(-1)
  if (!last) throw new Error(`Não foi possível saber quem pôs a etiqueta "${SPEC_APPROVED_LABEL}" no pull request ${pull.number}.`)
  if (last.actor?.type === PERSON_TYPE) return pull
  return { ...pull, labels: pull.labels.filter((label) => label !== SPEC_APPROVED_LABEL) }
}

async function fetchOpenPulls(token, repository) {
  const pulls = await fetchAllPages(token, `${API_URL}/repos/${repository}/pulls?state=open`)
  const confirmed = []
  for (const pull of pulls) confirmed.push(await confirmApproval(token, repository, normalizePull(pull, repository)))
  return confirmed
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
  const jobs = []
  for (let page = 1; ; page += 1) {
    const payload = await request(token, `${API_URL}/repos/${repository}/actions/runs/${runId}/jobs?filter=all&per_page=${PAGE_SIZE}&page=${page}`)
    if (!payload || !Array.isArray(payload.jobs)) throw new Error(`A API do GitHub não devolveu os trabalhos da execução ${runId}.`)
    jobs.push(...payload.jobs)
    if (payload.jobs.length < PAGE_SIZE) return jobs
  }
}

function isStartedJob(job) {
  return job.conclusion !== 'skipped'
}

function attemptEnd(announce, jobs) {
  const agent = jobs.find((job) => job.name === AGENT_JOB_NAME && job.run_attempt === announce.run_attempt && isStartedJob(job))
  return (agent || announce).completed_at
}

function triedSince(jobs, dayStart) {
  return jobs.flatMap((job) => {
    const match = job.name.match(ANNOUNCE_JOB_PATTERN)
    if (!match || !isStartedJob(job)) return []
    const end = attemptEnd(job, jobs)
    return !end || new Date(end) >= dayStart ? [pairKey(match[1], match[2])] : []
  })
}

async function readingAttempts(reading) {
  try {
    return await reading
  } catch (error) {
    throw Object.assign(error, { summary: HISTORY_REASON })
  }
}

function reportFailure(error) {
  console.error(error.message)
  if (error.summary && process.env.GITHUB_STEP_SUMMARY) writeSummary(process.env.GITHUB_STEP_SUMMARY, error.summary)
}

async function fetchRunPairs(token, repository, runId) {
  return triedSince(await fetchRunJobs(token, repository, runId), new Date(0))
}

async function fetchTriedToday(token, repository, now) {
  const dayStart = brasiliaDayStart(now)
  const runs = await fetchAgentRunsSince(token, repository, new Date(dayStart.getTime() - DAY_MS))
  const tried = new Set()
  for (const run of runs) {
    const jobs = await fetchRunJobs(token, repository, run.id)
    for (const pair of triedSince(jobs, dayStart)) tried.add(pair)
  }
  return tried
}

function readMergedSpecFiles() {
  return fs.existsSync(SPECS_FOLDER) ? fs.readdirSync(SPECS_FOLDER) : []
}

async function runSelection({ mode, token, repository, requested = null, now = new Date(), specFiles = [], knownTried = [] }) {
  await assertRequiredLabels(token, repository)
  const issues = await fetchIssues(token, repository)
  if (mode === 'size-set') {
    const selection = selectSizeSet({ issues })
    return { outputs: { classify: selection.classify.join(','), reason: selection.reason }, reason: selection.reason }
  }
  const branches = await fetchBranches(token, repository)
  const pulls = await fetchOpenPulls(token, repository)
  const tried = isAutomaticRequest(requested) ? await readingAttempts(fetchTriedToday(token, repository, now)) : new Set()
  for (const pair of knownTried) tried.add(pair)
  const selection = selectAgent({ issues, branches, pulls, requested, tried, dayStart: brasiliaDayStart(now), specFiles })
  const outputs = {
    pr_issue: selection.prIssue,
    reason: selection.reason,
    stage: selection.stage,
    spec_branch: selection.specBranch,
    spec_pull: selection.specPull
  }
  return { outputs, reason: selection.reason }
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
    now: new Date(),
    specFiles: readMergedSpecFiles()
  })
  console.log(result.reason)
  if (process.env.GITHUB_OUTPUT) writeOutputs(process.env.GITHUB_OUTPUT, result.outputs)
  else console.log(JSON.stringify(result.outputs))
  if (process.env.GITHUB_STEP_SUMMARY) writeSummary(process.env.GITHUB_STEP_SUMMARY, result.reason)
}

if (require.main === module) {
  main().catch((error) => {
    reportFailure(error)
    process.exit(1)
  })
}

module.exports = {
  selectSizeSet,
  selectAgent,
  extractDependencies,
  parseMode,
  normalizeAuthor,
  normalizeIssue,
  ISSUES_QUERY,
  fetchIssues,
  apiError,
  request,
  fetchAllPages,
  normalizePull,
  specPullsOf,
  specPullsFor,
  confirmApproval,
  sizeOf,
  isBuildReady,
  runSelection,
  assertRequiredLabels,
  fetchTriedToday,
  fetchRunPairs,
  readingAttempts,
  reportFailure,
  pairKey,
  writeOutputs,
  writeSummary,
  readMergedSpecFiles,
  MAX_CLASSIFY
}
