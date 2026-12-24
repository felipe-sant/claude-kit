const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { apiError, request, fetchAllPages, normalizePull, specPullsOf, specPullsFor } = require('./select-issues')
const { fetchWithRetry } = require('./fetch-with-retry')
const { AGENT_RESULT_FILE } = require('./publish-agent-result')
const { SMALL_SIZE_LABELS, SPEC_SIZE_LABELS, BLOCK_LABELS, SPEC_ONLY_LABEL, SPEC_COMMIT_PATTERN, SPEC_APPROVED_LABEL, WORKFLOW_REFUSED_FILE, PULL_REQUEST_LINE } = require('./issue-vocabulary')
const { riskReasons, noteTypeOf } = require('./risk-check')
const { updatePullRequest, removeIssueLabel, markReadyForReview } = require('./update-spec-pull-request')
const { neutralizeMentions, neutralizeText } = require('./decision-message')
const { isValidChangesetNote } = require('../../scripts/changeset-note')

const API_URL = 'https://api.github.com'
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
const RESUME_NEXT_STEP = 'Se repetir, abra o registro da execução.'
const RISK_SUFFIX = ' (mudança de risco)'
const RISK_WARNING_PREFIX = '> **Mudança de risco:** '
const RISK_WARNING_SUFFIX = '. Revise antes de marcar como pronto.'
const RISK_SEPARATOR = '; '
const WORKFLOW_FOLDER = '.github/workflows/'
const ARTIFACT_NAME = 'pacote-do-agente'
const ARTIFACT_DAYS = 7
const UNPROCESSABLE_STATUS = 422
const STAGES = ['small', 'spec', 'build']
const SPEC_STAGE = 'spec'
const BUILD_STAGE = 'build'
const SPEC_PULL_STATE_MODE = '--spec-pull-state'
const BUILD_SIZE_LABEL = 'Size: M'
const TEAM_SIZE_LABELS = ['Size: G', 'Size: XG']
const UNVALIDATED_TITLE_SUFFIX = ' (sem validação)'
const UNVALIDATED_WARNING = '> **Sem validação:** a automação não confirmou que o qa foi chamado nesta execução. Valide com mais atenção.'
const RESUMED_NOTE_PULL_REQUEST_READY = 'Falta marcar o pull request como pronto para revisão.'
const RESUMED_NOTE_CHECKS = 'A branch foi enviada pela automação do GitHub: abra o pull request e escolha "Approve workflows to run" para rodar as checagens.'
const RESUMED_NOTE_DRAFT = 'Ele continua rascunho porque a revisão ou a validação não foi confirmada.'
const RESUMED_NOTE_BLOCKED = 'Ele continua rascunho porque há bloqueio em aberto na revisão: veja "Como foi verificado" no pull request.'
const RESUMED_NOTE_BLOCKED_READY = 'Há bloqueio em aberto na revisão e o pull request já não é rascunho: não o mescle antes de resolver.'
const RESUMED_NOTE_UNCONFIRMED_READY = 'O pull request já não é rascunho, mas a revisão ou a validação não foi confirmada.'
const RESUMED_NOTE_LABEL = `Não foi possível tirar a etiqueta "${SPEC_ONLY_LABEL}" do pull request: tire-a à mão.`
const SPEC_TITLE_SUFFIX = ' (só especificação)'
const SPEC_GROUP_SIZE_LABEL = 'Size: G'
const SPEC_NOTICE_OPENING = '> **Só especificação:**'
const SPEC_APPROVAL = `> Para **aprovar**, ponha a etiqueta "${SPEC_APPROVED_LABEL}" neste pull request.`
const SPEC_AGENT_RESUMES = 'O agente de issues retoma a mudança nesta mesma branch e neste pull request.'
const SPEC_TEAM_CONTINUES = `Na G, depois da aprovação, a mudança segue com o time nesta mesma branch e neste pull request, sem o agente de issues. No primeiro envio de código com a etiqueta "${SPEC_APPROVED_LABEL}" neste pull request, ele sai do rascunho sozinho, sem a etiqueta "${SPEC_ONLY_LABEL}", sem este aviso e sem o "(só especificação)" do título. Se o código foi enviado antes da aprovação, o pull request sai do rascunho no envio seguinte.`
const specNotice = (isGroup) => [
  `${SPEC_NOTICE_OPENING} este pull request traz só a especificação, sem código. Ele espera a aprovação do dono.`,
  `${SPEC_APPROVAL} ${isGroup ? SPEC_TEAM_CONTINUES : SPEC_AGENT_RESUMES}`,
  '> Para **pedir ajuste**, edite o arquivo da especificação nesta branch, ou comente na issue, antes de aprovar. Comentário feito neste pull request não é lido pelo agente.',
  '> Para **recusar**, feche este pull request e apague a branch. A issue volta à fila.',
  '> **Atenção:** mesclar só a especificação fecha a issue. Só faça o merge depois que o código estiver neste pull request.'
]
const SPEC_STATUS_PATTERN = /^> Status: em-revisao\s*$/m
const EMPTY_NOTE = '---\n---'
const SPEC_CHANGED_WARNING = '> **Atenção:** A especificação mudou depois de publicada para aprovação: confira se o que foi aprovado é o que está nela.'
const SPEC_UNKNOWN_WARNING = '> **Atenção:** Não foi possível conferir se a especificação mudou depois de publicada para aprovação.'
const DRAFT_REFUSAL = 'O pull request foi pedido como rascunho, mas o GitHub recusou o pedido: nada foi aberto como pronto.'
const CATALOG_FILE = path.join(__dirname, '..', '..', 'catalog.json')
const SIZE_PREFIX = 'Size:'
const GENERATED_SOURCE_FOLDER = 'rules/'
const COPIED_STATUSES = ['added', 'modified']
const NOTE_FILE_PATTERN = /^\.changeset\/(?!README\.md$)[^/]+\.md$/
const FORBIDDEN_STATUS = 403
const PERMISSION_HINT = 'Ligue a opção "Allow GitHub Actions to create and approve pull requests" em Settings > Actions > General > Workflow permissions.'
const SECTIONS = ['O que muda', 'Como foi verificado', 'Observações']
const CLOSING_PATTERN = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\b:?\s*(?:https?:\/\/\S+\/issues\/\d+|(?:[\w.-]+\/[\w.-]+)?#\d+|GH-\d+)/i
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

function stripOwnClosing(text, issueNumber, repository) {
  const name = (repository || '').replace(/[.]/g, '\\.')
  const reference = `(?:(?:${name})?#|GH-|https?://github\\.com/${name}/issues/)${issueNumber}`
  const ownClosingLine = `^[ \\t]*(?:(?:[-*+]|\\d+\\.)[ \\t]+)?(\\*\\*|__)?(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?[ \\t]*${reference}\\.?\\1\\.?[ \\t]*$\\r?\\n?`
  return text.replace(new RegExp(ownClosingLine, 'gim'), '')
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

function checkSize(labels, stage = 'small') {
  if (BLOCK_LABELS.some((label) => labels.includes(label))) return 'A issue tem etiqueta de bloqueio: o pull request não foi aberto.'
  const allowed = stage === SPEC_STAGE ? SPEC_SIZE_LABELS : SMALL_SIZE_LABELS
  const sizes = labels.filter((label) => label.startsWith(SIZE_PREFIX))
  if (sizes.length !== 1) return 'A issue precisa ter exatamente uma etiqueta de tamanho: o pull request não foi aberto.'
  return allowed.includes(sizes[0]) ? '' : `A issue deixou de ser ${allowed.join(' ou ')}: o pull request não foi aberto.`
}

function specFileOf(branch) {
  return `.specs/${branch.replace(/\//g, '-')}.md`
}

function isEmptyNote(content) {
  return content.split('\n').filter((line) => line.trim() !== '').join('\n') === EMPTY_NOTE
}

function specDeliveryProblem(files, branch, imported) {
  const specFile = specFileOf(branch)
  if (!files.some((file) => file.filename === specFile)) return 'A entrega não traz a especificação: o pull request não foi aberto.'
  if (files.length !== 2) return 'A entrega traz arquivo além da especificação e da nota de mudança: o pull request não foi aberto.'
  if (files.some((file) => file.status !== 'added')) return 'A entrega precisa só criar arquivos novos: o pull request não foi aberto.'
  if (git('ls-tree', imported, '--', specFile).startsWith('120000')) return 'A especificação não pode ser um link simbólico: o pull request não foi aberto.'
  if (!SPEC_STATUS_PATTERN.test(git('show', `${imported}:${specFile}`))) return 'A especificação precisa estar com status em revisão: o pull request não foi aberto.'
  const note = files.find((file) => file.filename !== specFile)
  if (!NOTE_FILE_PATTERN.test(note.filename) || !isEmptyNote(git('show', `${imported}:${note.filename}`))) return 'A nota de mudança precisa ser vazia nesta fase: o pull request não foi aberto.'
  return ''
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
    throw apiError('Não foi possível falar com a API do GitHub', url)
  }
  if (response.ok) return response.json()
  const apiMessage = await readApiMessage(response)
  if (response.status === UNPROCESSABLE_STATUS && payload.draft) throw new Refusal(`${DRAFT_REFUSAL}${apiMessage ? ` Mensagem da API: ${apiMessage}` : ''}`)
  const detail = apiMessage ? ` Mensagem da API: ${apiMessage}` : ''
  const hint = response.status === FORBIDDEN_STATUS ? ` ${PERMISSION_HINT}` : ''
  throw apiError(`A API do GitHub respondeu ${response.status}`, url, `${detail}${hint}`)
}

function nextStep() {
  return process.env.STAGE === BUILD_STAGE ? RESUME_NEXT_STEP : NEXT_STEP
}

function unreadablePackage(detail) {
  return new Refusal(`O pacote do agente não chegou ou não pode ser lido. ${nextStep()}`, detail)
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
  if (result.status !== 0) throw unreadablePackage(result.stderr.trim())
  return result.stdout.trim()
}

function readPackageBranches(packageDir) {
  let branches
  try {
    branches = JSON.parse(fs.readFileSync(path.join(packageDir, BRANCHES_FILE), 'utf8'))
  } catch (error) {
    throw unreadablePackage(error.message)
  }
  if (!Array.isArray(branches) || !branches.every((name) => typeof name === 'string')) throw unreadablePackage()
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

function readDescription(packageDir, issueNumber) {
  const file = path.join(packageDir, DESCRIPTION_FILE)
  if (!fs.existsSync(file)) throw new Refusal('O agente não gravou o arquivo da descrição do pull request.')
  const description = stripOwnClosing(fs.readFileSync(file, 'utf8'), issueNumber, process.env.GITHUB_REPOSITORY)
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

function hasOpenBlocker(packageDir) {
  return fs.existsSync(path.join(packageDir, REVIEW_BLOCKED_FILE))
}

function buildWarnings(packageDir, reviewed) {
  const warnings = []
  if (!reviewed) warnings.push(UNREVIEWED_WARNING)
  if (hasOpenBlocker(packageDir)) warnings.push(BLOCKED_WARNING)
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
  if (result.status !== 0) throw unreadablePackage(result.stderr.trim())
  return parseNameStatus(result.stdout)
}

function touchesWorkflows(files) {
  return files.some((file) => [file.filename, file.previousFilename].some((name) => name && name.startsWith(WORKFLOW_FOLDER)))
}

function markWorkflowRefusal() {
  fs.writeFileSync(path.join(process.env.CHECK_DIR, WORKFLOW_REFUSED_FILE), 'yes\n')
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

function buildSpecBody(text, issueNumber, isGroup, specCommit) {
  const trimmed = text.trim()
  const split = sectionPositions(trimmed)[1]
  const head = trimmed.slice(0, split).trimEnd()
  const tail = trimmed.slice(split).trimEnd()
  const notice = specNotice(isGroup).join('\n>\n')
  return `${notice}\n\n${head}\n\n<!-- jerry-spec-commit: ${specCommit} -->\nCloses #${issueNumber}\n\n${tail}\n\n${PULL_REQUEST_LINE}`
}

function buildSpecPullRequestBody(description, issueNumber, isGroup, risks, specCommit) {
  const body = buildSpecBody(neutralizeText(description), issueNumber, isGroup, specCommit)
  return risks.length > 0 ? `${riskWarning(risks)}\n\n${body}` : body
}

function buildPullRequestTitle(title, reviewed, risks) {
  return `${title}${reviewed ? '' : UNREVIEWED_TITLE_SUFFIX}${risks.length > 0 ? RISK_SUFFIX : ''}`
}

function pullRequestFor(stage, context) {
  const { branch, issueNumber, issueTitle, description, base, reviewed, warnings, risks, isGroup, specCommit } = context
  const title = buildTitle(branch, issueNumber, issueTitle)
  if (stage === SPEC_STAGE) {
    return {
      title: `${title}${SPEC_TITLE_SUFFIX}`,
      head: branch,
      base,
      body: buildSpecPullRequestBody(description, issueNumber, isGroup, risks, specCommit),
      draft: true
    }
  }
  return {
    title: buildPullRequestTitle(title, reviewed, risks),
    head: branch,
    base,
    body: buildPullRequestBody(description, issueNumber, warnings, risks),
    ...(risks.length > 0 ? { draft: true } : {})
  }
}

async function addLabel(token, url, label) {
  let response
  try {
    response = await fetchWithRetry(url, {
      method: 'POST',
      body: JSON.stringify({ labels: [label] }),
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
    })
  } catch {
    response = { ok: false }
  }
  if (!response.ok) throw new Error(`A etiqueta "${label}" não entrou no pull request. Ponha-a à mão, para o dono saber que é só especificação.`)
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
  if (result.status !== 0) throw new Refusal(`O envio da branch ${branch} foi recusado. ${nextStep()}`, result.stderr.trim())
}

function reportFailure(error, outputFile) {
  if (error.detail) console.log(error.detail)
  console.log(`::error::${error.message}`)
  recordOutputs(outputFile, { failure_reason: error.publicMessage || error.message })
}

function pushResumedBranch(token, imported, branch) {
  const appToken = process.env.PUSH_TOKEN
  if (!appToken) {
    pushBranch(token, imported, branch)
    return false
  }
  pushBranch(appToken, imported, branch)
  return true
}

function specBranchProblem(branch, issueNumber) {
  if (findIssueBranch([branch], [], issueNumber).count === 1 && isAllowedBranchName(branch)) return ''
  return `A branch da especificação não segue o padrão da issue ${issueNumber}: o pull request não foi atualizado.`
}

function specBranchFromEnv(issueNumber) {
  const branch = process.env.SPEC_BRANCH || ''
  const problem = specBranchProblem(branch, issueNumber)
  if (problem) throw new Refusal(problem)
  return branch
}

function readBuildBranch(listed, branch) {
  if (listed.length !== 1 || listed[0] !== branch) throw new Refusal(`O pacote não traz só a branch da especificação ${branch}: o pull request não foi atualizado.`)
}

function teamSizeOf(labels) {
  return TEAM_SIZE_LABELS.find((label) => labels.includes(label))
}

function buildRefusal(labels, pullLabels) {
  const teamSize = teamSizeOf(labels)
  if (teamSize) return `A issue virou ${teamSize}: a tarefa segue com o time. O pull request não foi atualizado.`
  if (BLOCK_LABELS.some((label) => labels.includes(label))) return 'A issue tem etiqueta de bloqueio: o pull request não foi atualizado.'
  if (!labels.includes(BUILD_SIZE_LABEL)) return 'A issue deixou de ser M: o pull request não foi atualizado.'
  if (!pullLabels.includes(SPEC_APPROVED_LABEL)) return `O pull request perdeu a etiqueta "${SPEC_APPROVED_LABEL}": ele não foi atualizado.`
  return ''
}

function singleSpecPull(branch, pulls, repository, issueNumber) {
  const found = specPullsFor(issueNumber, specPullsOf(pulls.map((pull) => normalizePull(pull, repository))))
  if (found.length !== 1) return { state: found.length === 0 ? 'closed' : 'duplicated' }
  const pull = pulls.find((candidate) => candidate.number === found[0].number)
  const state = pull.draft === false ? 'ready' : 'draft'
  const resumed = pull.number === Number(process.env.SPEC_PULL) && found[0].branch === branch
  return { state, pull: resumed ? pull : undefined }
}

function readRemoteHead(token, branch) {
  const result = runGit(['ls-remote', 'origin', `refs/heads/${branch}`], pushEnvironment(token))
  if (result.status !== 0) throw new Refusal(`Não foi possível consultar a branch ${branch} no GitHub: o pull request não foi atualizado.`, result.stderr.trim())
  return (result.stdout || '').split('\t')[0].trim()
}

function assertDescendsFrom(remoteHead, imported, branch) {
  if (runGit(['merge-base', '--is-ancestor', remoteHead, imported]).status !== 0) throw new Refusal(`A branch ${branch} mudou enquanto o agente trabalhava: o pull request não foi atualizado.`)
}

function wasValidated(packageDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(packageDir, REPORT_DATA_FILE), 'utf8')).validated === true
  } catch {
    return false
  }
}

function resumedTitle(branch, issueNumber, issueTitle, reviewed, validated, risks) {
  return `${buildPullRequestTitle(buildTitle(branch, issueNumber, issueTitle), reviewed, risks)}${validated ? '' : UNVALIDATED_TITLE_SUFFIX}`
}

async function lookUpSpecPull(token, repository, branch, issueNumber) {
  const head = readRemoteHead(token, branch)
  if (head === '') return { head, state: 'gone' }
  const openPulls = await fetchAllPages(token, `${API_URL}/repos/${repository}/pulls?state=open`)
  return { head, ...singleSpecPull(branch, openPulls, repository, issueNumber) }
}

async function findSpecPull(token, repository, branch, issueNumber) {
  let found = { state: 'unknown' }
  try {
    found = await lookUpSpecPull(token, repository, branch, issueNumber)
    return found
  } finally {
    recordOutputs(process.env.GITHUB_OUTPUT, { spec_pull_state: found.state })
  }
}

function specPullRefusal(found, branch) {
  if (found.state === 'gone') return `A branch ${branch} não existe mais no GitHub: o pull request não foi atualizado.`
  if (found.state === 'draft' || found.state === 'ready') return 'O pull request de especificação desta issue não é mais o que foi retomado: o pull request não foi atualizado.'
  return 'A issue não tem um único pull request de especificação aberto: o pull request não foi atualizado.'
}

async function reportSpecPullState(token, repository, issueNumber) {
  try {
    await findSpecPull(token, repository, specBranchFromEnv(issueNumber), issueNumber)
  } catch (error) {
    console.log(`::warning::${error.message}`)
  }
}

function specApprovalWarning(publishedBody, approvedHead, branch) {
  const published = SPEC_COMMIT_PATTERN.exec(publishedBody || '')
  if (!published) return SPEC_UNKNOWN_WARNING
  const specAt = (commit) => runGit(['rev-parse', '--verify', '--quiet', `${commit}:${specFileOf(branch)}`])
  const before = specAt(published[1])
  const approved = specAt(approvedHead)
  if (before.status !== 0 || approved.status !== 0) return SPEC_UNKNOWN_WARNING
  return before.stdout === approved.stdout ? '' : SPEC_CHANGED_WARNING
}

function resumedBody(description, issueNumber, warnings, validated, risks, specWarning) {
  const published = buildPullRequestBody(description, issueNumber, warnings, risks)
  const body = specWarning ? `${specWarning}\n\n${published}` : published
  return validated ? body : `${UNVALIDATED_WARNING}\n\n${body}`
}

async function attempt(notes, note, action) {
  try {
    await action()
  } catch {
    notes.push(note)
  }
}

function pendingWarnings({ blocked, risks, reviewed, validated, specWarning }) {
  return [
    blocked && 'há bloqueio em aberto na revisão',
    risks.length > 0 && `há mudança de risco (${risks.join(RISK_SEPARATOR)})`,
    !reviewed && 'a revisão automática não foi confirmada',
    !validated && 'a validação do qa não foi confirmada',
    specWarning === SPEC_CHANGED_WARNING && 'a especificação mudou depois de publicada para aprovação',
    specWarning === SPEC_UNKNOWN_WARNING && 'não foi possível conferir se a especificação mudou depois de publicada para aprovação'
  ].filter(Boolean)
}

function staleTextNote(issueNumber, isDraft, pending) {
  const state = isDraft ? 'continua rascunho' : 'já não é rascunho'
  const manual = `O código foi enviado, mas não foi possível atualizar o título e a descrição do pull request, que ${state}. Atualize o texto à mão, com "Closes #${issueNumber}", e tire a etiqueta "${SPEC_ONLY_LABEL}".`
  if (pending.length === 0) return isDraft ? `${manual} Depois, marque como pronto.` : manual
  const hold = isDraft ? 'Não marque como pronto antes de resolver.' : 'Não mescle antes de resolver.'
  return `${manual} Ficam em aberto: ${pending.join('; ')}. ${hold}`
}

async function finishResumedPullRequest({ token, repository, issueNumber, specPull, title, body, risks, isDraft, blocked, pending, confirmed, notes }) {
  const pullToken = process.env.PR_OPEN_TOKEN || token
  try {
    await updatePullRequest(pullToken, repository, specPull.number, { title, body })
  } catch {
    notes.push(staleTextNote(issueNumber, isDraft, pending))
    return true
  }
  let labelRemoved = true
  await attempt(notes, RESUMED_NOTE_LABEL, async () => {
    labelRemoved = false
    await removeIssueLabel(token, repository, specPull.number, SPEC_ONLY_LABEL)
    labelRemoved = true
  })
  if (blocked) notes.push(isDraft ? RESUMED_NOTE_BLOCKED : RESUMED_NOTE_BLOCKED_READY)
  if (!confirmed) notes.push(isDraft ? RESUMED_NOTE_DRAFT : RESUMED_NOTE_UNCONFIRMED_READY)
  if (isDraft && confirmed && !blocked && risks.length === 0) await attempt(notes, RESUMED_NOTE_PULL_REQUEST_READY, () => markReadyForReview(pullToken, specPull.node_id))
  return !labelRemoved
}

async function publishBuild({ token, repository, packageDir, issueNumber, listed }) {
  const branch = specBranchFromEnv(issueNumber)
  const found = await findSpecPull(token, repository, branch, issueNumber)
  readBuildBranch(listed, branch)
  if (!found.pull) throw new Refusal(specPullRefusal(found, branch))
  const { head: approvedHead, pull: specPull } = found
  const issue = await request(token, `${API_URL}/repos/${repository}/issues/${issueNumber}`)
  const labels = issue.labels.map((label) => label.name)
  const refusal = buildRefusal(labels, specPull.labels.map((label) => label.name))
  if (refusal) {
    if (teamSizeOf(labels)) recordOutputs(process.env.GITHUB_OUTPUT, { resume_end: 'team' })
    throw new Refusal(refusal)
  }
  const description = readDescription(packageDir, issueNumber)
  const base = (await request(token, `${API_URL}/repos/${repository}`)).default_branch
  const imported = importBranch(packageDir, branch)
  assertDescendsFrom(approvedHead, imported, branch)
  const specWarning = specApprovalWarning(specPull.body, approvedHead, branch)
  const changedFiles = branchFiles(base, imported)
  if (changedFiles.every((file) => file.filename === specFileOf(branch) || NOTE_FILE_PATTERN.test(file.filename))) {
    throw new Refusal('A retomada só traz a especificação e a nota de mudança, sem a mudança aprovada: o pull request não foi atualizado.')
  }
  const changesetProblem = checkChangesetNote(changedFiles, branch)
  if (changesetProblem) throw new Refusal(changesetProblem)
  const workflowProblem = checkWorkflowFiles(changedFiles, runUrlOf(repository))
  if (workflowProblem) {
    markWorkflowRefusal()
    throw new Refusal(workflowProblem)
  }
  const risks = branchRisks(changedFiles, imported)
  const pushedByApp = pushResumedBranch(token, imported, branch)
  const reviewed = wasReviewed(packageDir)
  const validated = wasValidated(packageDir)
  const title = resumedTitle(branch, issueNumber, issue.title, reviewed, validated, risks)
  const body = resumedBody(description, issueNumber, buildWarnings(packageDir, reviewed), validated, risks, specWarning)
  const notes = pushedByApp ? [] : [RESUMED_NOTE_CHECKS]
  const isDraft = specPull.draft !== false
  const blocked = hasOpenBlocker(packageDir)
  const pending = pendingWarnings({ blocked, risks, reviewed, validated, specWarning })
  const releaseNeeded = await finishResumedPullRequest({ token, repository, issueNumber, specPull, title, body, risks, isDraft, blocked, pending, confirmed: reviewed && validated, notes })
  recordOutputs(process.env.GITHUB_OUTPUT, { delivered: 'yes', release_approval: releaseNeeded ? 'yes' : 'no', pull_request_url: specPull.html_url, pull_request_draft: isDraft, risk_reasons: risks.join(RISK_SEPARATOR), notes: notes.join(' ') })
  console.log(`Código enviado ao pull request ${specPull.html_url}.`)
}

async function main() {
  const [packageDir, issueArgument] = process.argv.slice(2)
  const token = process.env.GITHUB_TOKEN
  const repository = process.env.GITHUB_REPOSITORY
  if (!token) throw new Refusal('Falta a variável GITHUB_TOKEN.')
  if (!repository) throw new Refusal('Falta a variável GITHUB_REPOSITORY.')
  if (!packageDir || !/^[1-9][0-9]*$/.test(issueArgument || '')) throw new Refusal('Informe a pasta do pacote e o número da issue.')
  const issueNumber = Number(issueArgument)
  if (packageDir === SPEC_PULL_STATE_MODE) return reportSpecPullState(token, repository, issueNumber)
  if (fs.existsSync(path.join(packageDir, AGENT_RESULT_FILE))) {
    if (process.env.STAGE === BUILD_STAGE) await reportSpecPullState(token, repository, issueNumber)
    console.log('O agente gravou um resultado de parada: nada a abrir.')
    return
  }
  const stage = process.env.STAGE
  if (!STAGES.includes(stage)) throw new Refusal(`Fase ausente ou desconhecida (${stage || 'vazia'}): o pull request não foi aberto.`)

  let listed
  try {
    listed = readPackageBranches(packageDir)
  } catch (error) {
    if (stage === BUILD_STAGE) await reportSpecPullState(token, repository, issueNumber)
    throw error
  }
  if (listed.length === 0) {
    if (stage === BUILD_STAGE) await reportSpecPullState(token, repository, issueNumber)
    console.log(`Nenhuma branch nova da issue ${issueNumber}: nada a abrir.`)
    return
  }
  if (stage === BUILD_STAGE) return publishBuild({ token, repository, packageDir, issueNumber, listed })
  const branch = choosePackageBranch(listed, readExistingBranches(issueNumber), issueNumber)

  const issue = await request(token, `${API_URL}/repos/${repository}/issues/${issueNumber}`)
  const issueLabels = issue.labels.map((label) => label.name)
  const sizeProblem = checkSize(issueLabels, stage)
  if (sizeProblem) throw new Refusal(sizeProblem)

  const description = readDescription(packageDir, issueNumber)

  const base = (await request(token, `${API_URL}/repos/${repository}`)).default_branch
  const imported = importBranch(packageDir, branch)
  if (Number(git('rev-list', '--count', `origin/${base}..${imported}`)) < 1) throw new Refusal(`A branch ${branch} não tem commits além da principal.`)

  const changedFiles = branchFiles(base, imported)
  if (stage === SPEC_STAGE) {
    const deliveryProblem = specDeliveryProblem(changedFiles, branch, imported)
    if (deliveryProblem) throw new Refusal(deliveryProblem)
  }
  const changesetProblem = checkChangesetNote(changedFiles, branch)
  if (changesetProblem) throw new Refusal(changesetProblem)
  const workflowProblem = checkWorkflowFiles(changedFiles, runUrlOf(repository))
  if (workflowProblem) {
    markWorkflowRefusal()
    throw new Refusal(workflowProblem)
  }
  const risks = branchRisks(changedFiles, imported)

  pushBranch(token, imported, branch)

  const reviewed = wasReviewed(packageDir)
  const isGroup = issueLabels.includes(SPEC_GROUP_SIZE_LABEL)
  const owner = repository.split('/')[0]
  const openPulls = await request(token, `${API_URL}/repos/${repository}/pulls?state=open&head=${owner}:${encodeURIComponent(branch)}`)
  if (openPulls.length > 0) {
    console.log(`Já há pull request aberto da branch ${branch}.`)
    recordOutputs(process.env.GITHUB_OUTPUT, { pull_request_url: openPulls[0].html_url, pull_request_draft: openPulls[0].draft === true, risk_reasons: risks.join(RISK_SEPARATOR) })
    return
  }

  const created = await createPullRequest(process.env.PR_OPEN_TOKEN || token, `${API_URL}/repos/${repository}/pulls`, pullRequestFor(stage, { branch, issueNumber, issueTitle: issue.title, description, base, reviewed, warnings: buildWarnings(packageDir, reviewed), risks, isGroup, specCommit: git('rev-parse', imported) }))
  console.log(`Pull request aberto: ${created.html_url}`)
  recordOutputs(process.env.GITHUB_OUTPUT, { pull_request_url: created.html_url, risk_reasons: risks.join(RISK_SEPARATOR) })
  if (stage === SPEC_STAGE) await addLabel(token, `${API_URL}/repos/${repository}/issues/${created.number}/labels`, SPEC_ONLY_LABEL)
}

if (require.main === module) {
  main().catch((error) => {
    reportFailure(error, process.env.GITHUB_OUTPUT)
    process.exit(1)
  })
}

module.exports = { main, pushBranch, reportFailure, recordOutputs, createPullRequest, findIssueBranch, newIssueBranches, readExistingBranches, specBranchFromEnv, specBranchProblem, validateDescription, buildBody, buildTitle, checkSize, hasChangesetNote, checkChangesetNote, DESCRIPTION_FILE, REVIEW_BLOCKED_FILE, BRANCHES_FILE, BUNDLE_FILE, PULL_REQUEST_LINE, specFileOf, NOTE_FILE_PATTERN, SPEC_TITLE_SUFFIX, SPEC_NOTICE_OPENING, SPEC_GROUP_SIZE_LABEL }
