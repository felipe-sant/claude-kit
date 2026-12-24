const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { request } = require('./select-issues')
const { fetchWithRetry } = require('./fetch-with-retry')
const { AGENT_RESULT_FILE } = require('./publish-agent-result')
const { SMALL_SIZE_LABELS, BLOCK_LABELS } = require('./issue-vocabulary')
const { riskReasons, noteTypeOf } = require('./risk-check')
const { neutralizeMentions } = require('./decision-message')
const { WORKFLOW_REFUSED_FILE } = require('./issue-vocabulary')
const { isValidChangesetNote } = require('../../scripts/changeset-note')

const API_URL = 'https://api.github.com'
const PULL_REQUEST_LINE = 'Aberto pelo agente de issues.'
const DESCRIPTION_FILE = 'pull-request-body.md'
const BRANCHES_FILE = 'branches.json'
const BUNDLE_FILE = 'work.bundle'
const PUBLICATION_REF_PREFIX = 'refs/publication/'
const ALLOWED_BRANCH_NAME = /^[a-z]+\/[0-9]+-[\p{L}\p{M}\p{N}._/-]*$/u
const SERVER_URL = 'https://github.com'
const DIFF_STATUSES = { A: 'added', D: 'removed', M: 'modified', R: 'renamed' }
const REPORT_DATA_FILE = 'report-data.json'
const REVIEW_BLOCKED_FILE = 'review-blocked.md'
const BLOCKED_WARNING = '> **Bloqueio em aberto:** a revisão apontou algo que bloqueia e que não foi resolvido. Veja "Como foi verificado" antes de aprovar.'
const UNREVIEWED_TITLE_SUFFIX = ' (sem revisão)'
const UNREVIEWED_WARNING = '> **Sem revisão:** A revisão automática não foi confirmada nesta execução. Revise com mais atenção.'
const NEXT_STEP = 'Próximo passo: rode o agente de issues de novo nesta issue e, se repetir, abra o registro da execução.'
const UNREADABLE_PACKAGE = `O pacote do agente não chegou ou não pode ser lido. ${NEXT_STEP}`
const RISK_SUFFIX = ' (mudança de risco)'
const RISK_WARNING_PREFIX = '> **Mudança de risco:** '
const RISK_WARNING_SUFFIX = '. Revise antes de marcar como pronto.'
const RISK_SEPARATOR = '; '
const WORKFLOW_FOLDER = '.github/workflows/'
const ARTIFACT_NAME = 'pacote-do-agente'
const ARTIFACT_DAYS = 7
const UNPROCESSABLE_STATUS = 422
const DRAFT_REFUSAL = 'O pull request foi pedido como rascunho, mas o GitHub recusou o pedido: nada foi aberto como pronto.'
const CATALOG_FILE = path.join(__dirname, '..', '..', 'catalog.json')
const SIZE_PREFIX = 'Size:'
const GENERATED_SOURCE_FOLDER = 'rules/'
const COPIED_STATUSES = ['added', 'modified']
const NOTE_FILE_PATTERN = /^\.changeset\/(?!README\.md$)[^/]+\.md$/
const FORBIDDEN_STATUS = 403
const PERMISSION_HINT = 'Ligue a opção "Allow GitHub Actions to create and approve pull requests" em Settings > Actions > General > Workflow permissions.'
const SECTIONS = ['O que muda', 'Como foi verificado', 'Observações']
const CLOSING_PATTERN = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\b:?\s*(?:https?:\/\/\S+\/issues\/\d+|(?:[\w.-]+\/[\w.-]+)?#\d+)/i
const COMMIT_TYPES = {
  fix: 'Fix :bug:',
  feat: 'Feat :sparkles:',
  hotfix: 'Hotfix :ambulance:',
  refactor: 'Refactor :recycle:',
  test: 'Test :test_tube:',
  perf: 'Perf :zap:',
  style: 'Style :art:',
  docs: 'Docs :bulb:',
  build: 'Build :rocket:',
  chore: 'Chore :see_no_evil:',
  revert: 'Revert :rewind:'
}

function newIssueBranches(branches, existingBranches, issueNumber) {
  const pattern = new RegExp(`^(?:${Object.keys(COMMIT_TYPES).join('|')})/${issueNumber}-`)
  return branches.filter((name) => pattern.test(name) && !existingBranches.includes(name))
}

function findIssueBranch(branches, existingBranches, issueNumber) {
  const found = newIssueBranches(branches, existingBranches, issueNumber)
  return { branch: found.length === 1 ? found[0] : '', count: found.length }
}

function sectionPositions(text) {
  return SECTIONS.map((section) => {
    const match = new RegExp(`^## ${section}\\s*$`, 'm').exec(text)
    return match ? match.index : -1
  })
}

function validateDescription(text) {
  if (text.trim() === '') return 'O arquivo da descrição do pull request está vazio.'
  const positions = sectionPositions(text)
  if (positions.some((position) => position < 0)) return `A descrição do pull request precisa das seções: ${SECTIONS.join(', ')}.`
  if (positions[0] >= positions[1] || positions[1] >= positions[2]) return `As seções da descrição do pull request estão fora de ordem: ${SECTIONS.join(', ')}.`
  if (CLOSING_PATTERN.test(text)) return 'A descrição do pull request não pode fechar issue: o vínculo é montado pela automação.'
  return ''
}

function buildBody(text, issueNumber) {
  const trimmed = text.trim()
  const split = sectionPositions(trimmed)[1]
  const head = trimmed.slice(0, split).trimEnd()
  const tail = trimmed.slice(split).trimEnd()
  return `${head}\n\nCloses #${issueNumber}\n\n${tail}\n\n${PULL_REQUEST_LINE}`
}

function buildTitle(branch, issueNumber, issueTitle) {
  return `${COMMIT_TYPES[branch.split('/')[0]]} [#${issueNumber}] ${issueTitle}`
}

function checkSize(labels) {
  if (BLOCK_LABELS.some((label) => labels.includes(label))) return 'A issue tem etiqueta de bloqueio: o pull request não foi aberto.'
  const sizes = labels.filter((label) => label.startsWith(SIZE_PREFIX))
  if (sizes.length !== 1) return 'A issue precisa ter exatamente uma etiqueta de tamanho: o pull request não foi aberto.'
  return SMALL_SIZE_LABELS.includes(sizes[0]) ? '' : `A issue deixou de ser ${SMALL_SIZE_LABELS.join(' ou ')}: o pull request não foi aberto.`
}

function hasChangesetNote(files) {
  return files.some((file) => file.status === 'added' && /^\.changeset\/(?!README\.md$)[^/]+\.md$/.test(file.filename))
}

function checkChangesetNote(files, branch) {
  return hasChangesetNote(files) ? '' : `A branch ${branch} não traz a nota de mudança.`
}

class Refusal extends Error {
  constructor(message, detail = '') {
    super(message)
    this.detail = detail
  }
}

function recordOutputs(file, values) {
  if (!file) return
  const lines = Object.entries(values).map(([name, value]) => `${name}=${String(value).replace(/\s*[\r\n]+\s*/g, ' ')}\n`)
  fs.appendFileSync(file, lines.join(''))
}

async function readApiMessage(response) {
  try {
    const payload = await response.json()
    return typeof payload.message === 'string' ? payload.message : ''
  } catch {
    return ''
  }
}

async function createPullRequest(token, url, payload) {
  let response
  try {
    response = await fetchWithRetry(url, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
    })
  } catch {
    throw new Error(`Não foi possível falar com a API do GitHub em ${url}.`)
  }
  if (response.ok) return response.json()
  const apiMessage = await readApiMessage(response)
  if (response.status === UNPROCESSABLE_STATUS && payload.draft) throw new Refusal(`${DRAFT_REFUSAL}${apiMessage ? ` Mensagem da API: ${apiMessage}` : ''}`)
  const detail = apiMessage ? ` Mensagem da API: ${apiMessage}` : ''
  const hint = response.status === FORBIDDEN_STATUS ? ` ${PERMISSION_HINT}` : ''
  throw new Error(`A API do GitHub respondeu ${response.status} em ${url}.${detail}${hint}`)
}

function readExistingBranches(issueNumber) {
  const file = path.join(process.env.CHECK_DIR || '', `branches-${issueNumber}`)
  if (!process.env.CHECK_DIR || !fs.existsSync(file)) throw new Refusal('Falta a foto das branches de antes da execução.')
  return fs.readFileSync(file, 'utf8').split('\n').filter((line) => line !== '')
}

function runGit(args, env = process.env) {
  return spawnSync('git', args, { encoding: 'utf8', env })
}

function git(...args) {
  const result = runGit(args)
  if (result.status !== 0) throw new Refusal(UNREADABLE_PACKAGE, result.stderr.trim())
  return result.stdout.trim()
}

function readPackageBranches(packageDir) {
  let branches
  try {
    branches = JSON.parse(fs.readFileSync(path.join(packageDir, BRANCHES_FILE), 'utf8'))
  } catch (error) {
    throw new Refusal(UNREADABLE_PACKAGE, error.message)
  }
  if (!Array.isArray(branches) || !branches.every((name) => typeof name === 'string')) throw new Refusal(UNREADABLE_PACKAGE)
  return branches
}

function isAllowedBranchName(branch) {
  return ALLOWED_BRANCH_NAME.test(branch)
}

function choosePackageBranch(listed, existingBranches, issueNumber) {
  const { branch, count } = findIssueBranch(listed, existingBranches, issueNumber)
  if (count !== listed.length) throw new Refusal(`O pacote traz uma branch que não segue o padrão da issue ${issueNumber} ou que já existia antes da execução.`)
  if (count > 1) throw new Refusal(`Há mais de uma branch nova da issue ${issueNumber}: o pull request não foi aberto.`)
  if (branch && !isAllowedBranchName(branch)) throw new Refusal('O pacote traz um nome de branch com caracteres fora do permitido: o pull request não foi aberto.')
  return branch
}

function readDescription(packageDir) {
  const file = path.join(packageDir, DESCRIPTION_FILE)
  if (!fs.existsSync(file)) throw new Refusal('O agente não gravou o arquivo da descrição do pull request.')
  const description = fs.readFileSync(file, 'utf8')
  const problem = validateDescription(description)
  if (problem) throw new Refusal(problem)
  return description
}

function wasReviewed(packageDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(packageDir, REPORT_DATA_FILE), 'utf8')).reviewed === true
  } catch {
    return false
  }
}

function buildWarnings(packageDir, reviewed) {
  const warnings = []
  if (!reviewed) warnings.push(UNREVIEWED_WARNING)
  if (fs.existsSync(path.join(packageDir, REVIEW_BLOCKED_FILE))) warnings.push(BLOCKED_WARNING)
  return warnings
}

function importBranch(packageDir, branch) {
  const bundle = path.resolve(packageDir, BUNDLE_FILE)
  if (!fs.existsSync(bundle)) throw new Refusal(`A branch ${branch} não tem commits além da principal.`)
  const ref = `refs/heads/${branch}`
  const heads = git('bundle', 'list-heads', bundle).split('\n').map((line) => line.split(' ')[1])
  if (heads.length !== 1 || heads[0] !== ref) throw new Refusal(`O pacote de commits não traz a branch ${branch}.`)
  const imported = `${PUBLICATION_REF_PREFIX}${branch}`
  git('fetch', '--no-tags', '--quiet', bundle, `+${ref}:${imported}`)
  return imported
}

function parseNameStatus(output) {
  const fields = output.split('\0')
  const files = []
  let index = 0
  while (index < fields.length && fields[index] !== '') {
    const status = fields[index][0]
    if (status === 'R') {
      files.push({ status: DIFF_STATUSES.R, previousFilename: fields[index + 1], filename: fields[index + 2] })
      index += 3
    } else {
      files.push({ status: DIFF_STATUSES[status] || 'modified', filename: fields[index + 1] })
      index += 2
    }
  }
  return files
}

function branchFiles(base, imported) {
  const result = runGit(['diff', '--name-status', '-z', '-M', `origin/${base}...${imported}`])
  if (result.status !== 0) throw new Refusal(UNREADABLE_PACKAGE, result.stderr.trim())
  return parseNameStatus(result.stdout)
}

function touchesWorkflows(files) {
  return files.some((file) => [file.filename, file.previousFilename].some((name) => name && name.startsWith(WORKFLOW_FOLDER)))
}

function checkWorkflowFiles(files, runUrl) {
  if (!touchesWorkflows(files)) return ''
  return `A mudança mexe nas automações do GitHub, que a automação não consegue enviar. O trabalho está guardado no artefato ${ARTIFACT_NAME} da execução ${runUrl}, por ${ARTIFACT_DAYS} dias.`
}

function readFileAt(ref, file) {
  const result = runGit(['show', `${ref}:${file}`])
  return result.status === 0 ? result.stdout : null
}

function noteContents(files, imported) {
  const notes = files.filter((file) => file.status !== 'removed' && NOTE_FILE_PATTERN.test(file.filename))
  return notes.map((file) => readFileAt(imported, file.filename) || '')
}

function generatedSources() {
  const items = Object.values(JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8')).github || {})
  return new Map(items.filter((item) => item.path.startsWith(GENERATED_SOURCE_FOLDER)).map((item) => [item.target, item.path]))
}

function isFaithfulCopy(imported, target, source) {
  const content = readFileAt(imported, target)
  return content !== null && content === readFileAt(imported, source)
}

function faithfulCopies(files, imported) {
  const sources = generatedSources()
  const changed = files.filter((file) => COPIED_STATUSES.includes(file.status) && sources.has(file.filename))
  return new Set(changed.filter((file) => isFaithfulCopy(imported, file.filename, sources.get(file.filename))).map((file) => file.filename))
}

function branchRisks(files, imported) {
  const notes = noteContents(files, imported)
  const noteType = notes.map(noteTypeOf).includes('major') ? 'major' : ''
  const invalidNote = notes.some((content) => !isValidChangesetNote(content))
  return riskReasons(files, noteType, { invalidNote, generatedCopies: faithfulCopies(files, imported) })
}

function riskWarning(reasons) {
  return `${RISK_WARNING_PREFIX}${reasons.join(RISK_SEPARATOR)}${RISK_WARNING_SUFFIX}`
}

function buildPullRequestBody(description, issueNumber, warnings, risks) {
  const riskWarnings = risks.length > 0 ? [riskWarning(risks)] : []
  return [...riskWarnings, ...warnings, buildBody(neutralizeMentions(description), issueNumber)].join('\n\n')
}

function buildPullRequestTitle(title, reviewed, risks) {
  return `${title}${reviewed ? '' : UNREVIEWED_TITLE_SUFFIX}${risks.length > 0 ? RISK_SUFFIX : ''}`
}

function runUrlOf(repository) {
  return `${process.env.GITHUB_SERVER_URL || SERVER_URL}/${repository}/actions/runs/${process.env.GITHUB_RUN_ID}`
}

function pushEnvironment(token) {
  const credential = Buffer.from(`x-access-token:${token}`).toString('base64')
  return {
    ...process.env,
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: `http.${process.env.GITHUB_SERVER_URL || SERVER_URL}/.extraheader`,
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${credential}`
  }
}

function pushBranch(token, imported, branch) {
  const result = runGit(['push', '--quiet', 'origin', `${imported}:refs/heads/${branch}`], pushEnvironment(token))
  if (result.status !== 0) throw new Refusal(`O envio da branch ${branch} foi recusado. ${NEXT_STEP}`, result.stderr.trim())
}

function reportFailure(error, outputFile) {
  if (error.detail) console.log(error.detail)
  console.log(`::error::${error.message}`)
  recordOutputs(outputFile, { failure_reason: error.message })
}

async function main() {
  const [packageDir, issueArgument] = process.argv.slice(2)
  const token = process.env.GITHUB_TOKEN
  const repository = process.env.GITHUB_REPOSITORY
  if (!token) throw new Refusal('Falta a variável GITHUB_TOKEN.')
  if (!repository) throw new Refusal('Falta a variável GITHUB_REPOSITORY.')
  if (!packageDir || !/^[1-9][0-9]*$/.test(issueArgument || '')) throw new Refusal('Informe a pasta do pacote e o número da issue.')
  const issueNumber = Number(issueArgument)
  if (fs.existsSync(path.join(packageDir, AGENT_RESULT_FILE))) {
    console.log('O agente gravou um resultado de parada: nada a abrir.')
    return
  }

  const listed = readPackageBranches(packageDir)
  if (listed.length === 0) {
    console.log(`Nenhuma branch nova da issue ${issueNumber}: nada a abrir.`)
    return
  }
  const branch = choosePackageBranch(listed, readExistingBranches(issueNumber), issueNumber)

  const issue = await request(token, `${API_URL}/repos/${repository}/issues/${issueNumber}`)
  const sizeProblem = checkSize(issue.labels.map((label) => label.name))
  if (sizeProblem) throw new Refusal(sizeProblem)

  const description = readDescription(packageDir)

  const base = (await request(token, `${API_URL}/repos/${repository}`)).default_branch
  const imported = importBranch(packageDir, branch)
  if (Number(git('rev-list', '--count', `origin/${base}..${imported}`)) < 1) throw new Refusal(`A branch ${branch} não tem commits além da principal.`)

  const changedFiles = branchFiles(base, imported)
  const changesetProblem = checkChangesetNote(changedFiles, branch)
  if (changesetProblem) throw new Refusal(changesetProblem)
  const workflowProblem = checkWorkflowFiles(changedFiles, runUrlOf(repository))
  if (workflowProblem) {
    fs.writeFileSync(path.join(process.env.CHECK_DIR, WORKFLOW_REFUSED_FILE), 'yes\n')
    throw new Refusal(workflowProblem)
  }
  const risks = branchRisks(changedFiles, imported)

  pushBranch(token, imported, branch)

  const reviewed = wasReviewed(packageDir)
  const owner = repository.split('/')[0]
  const openPulls = await request(token, `${API_URL}/repos/${repository}/pulls?state=open&head=${owner}:${encodeURIComponent(branch)}`)
  if (openPulls.length > 0) {
    console.log(`Já há pull request aberto da branch ${branch}.`)
    recordOutputs(process.env.GITHUB_OUTPUT, { pull_request_url: openPulls[0].html_url, pull_request_draft: openPulls[0].draft === true, risk_reasons: risks.join(RISK_SEPARATOR) })
    return
  }

  const created = await createPullRequest(process.env.PR_OPEN_TOKEN || token, `${API_URL}/repos/${repository}/pulls`, {
    title: buildPullRequestTitle(buildTitle(branch, issueNumber, issue.title), reviewed, risks),
    head: branch,
    base,
    body: buildPullRequestBody(description, issueNumber, buildWarnings(packageDir, reviewed), risks),
    ...(risks.length > 0 ? { draft: true } : {})
  })
  console.log(`Pull request aberto: ${created.html_url}`)
  recordOutputs(process.env.GITHUB_OUTPUT, { pull_request_url: created.html_url, risk_reasons: risks.join(RISK_SEPARATOR) })
}

if (require.main === module) {
  main().catch((error) => {
    reportFailure(error, process.env.GITHUB_OUTPUT)
    process.exit(1)
  })
}

module.exports = { main, reportFailure, recordOutputs, createPullRequest, findIssueBranch, newIssueBranches, readExistingBranches, validateDescription, buildBody, buildTitle, checkSize, hasChangesetNote, checkChangesetNote, DESCRIPTION_FILE, REVIEW_BLOCKED_FILE, BRANCHES_FILE, BUNDLE_FILE, PULL_REQUEST_LINE }
