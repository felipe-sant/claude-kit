const fs = require('node:fs')
const path = require('node:path')
const { fetchWithRetry } = require('./fetch-with-retry')
const { createIssueComment } = require('./issue-comment')
const { SIZE_LABELS, SMALL_SIZE_LABELS, SPEC_SIZE_LABELS, WORKFLOW_REFUSED_FILE, AGENT_COMMENT_FILE, SPEC_PULL_SENTENCES, resumeStateOf, DEAD_END_STATES, PACKAGE_RECOVERY, FAILURE_MARK, NEW_CLASSIFICATION_MARK } = require('./issue-vocabulary')
const { fetchBlockComments, labelsMarkedIn } = require('./issue-context')
const { removeLabels } = require('./label-rollback')
const { MAX_COMMENT_LENGTH, labelsOf, blocksProblems, blockReasonsText, decisionProblems, decisionMessage, blockMark, removalText, neutralizeText, isFilledText } = require('./decision-message')

const API_URL = 'https://api.github.com'
const AGENT_RESULT_FILE = 'agent-result.json'
const AGENT_COMMENTED_FILE = 'agent-commented'
const KINDS = ['blocked', 'resized', 'stopped']
const WAITING_LABEL = 'aguardando resposta'
const SECURITY_LABEL = 'Bloqueio: segurança ou automação'
const REFUSAL_HEADLINE = 'O agente de issues terminou o trabalho, mas o pull request não foi aberto.'
const RESUMED_REFUSAL_HEADLINE = 'O agente de issues terminou o trabalho, mas o código não foi publicado.'
const BUILD_STAGE = 'build'
const REFUSED_ENDING = 'refused'
const UNRESUMABLE_SIZE = 'Size: XG'
const RESUMABLE_SIZES = [...SMALL_SIZE_LABELS, ...SPEC_SIZE_LABELS]
const SAME_DAY_NOTE = 'Tirado o bloqueio no mesmo dia desta tentativa, o Jerry só volta a esta issue sozinho no dia seguinte (horário de Brasília), ou antes por pedido manual com o número da issue.'
const REFUSAL_PARTS = [
  'Motivo: a mudança mexe nas automações do GitHub, que a automação não consegue enviar.',
  blockMark([SECURITY_LABEL]),
  'O time precisa fazer essa mudança. Tirar o bloqueio não resolve.',
  PACKAGE_RECOVERY
]
const SIZE_PREFIX = 'Size:'
const SIZE_PREFIX_PATTERN = /^Size: /
const BUNDLE_FILE = 'work.bundle'
const INVALID_RESULT = 'O resultado do agente não pode ser lido.'
const NO_SINGLE_SIZE = 'A issue precisa ter exatamente uma etiqueta de tamanho para receber o resultado do agente.'
const WAITING_NOTICE = 'A issue já aguarda a resposta do dono: a pergunta não foi repetida.'
const ISSUE_NUMBER_PATTERN = /^[1-9][0-9]*$/

function headersFor(token) {
  return { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }
}

async function githubRequest(token, url, method, body) {
  const response = await fetchWithRetry(url, { method, headers: headersFor(token), body: body === undefined ? undefined : JSON.stringify(body) })
  if (!response.ok) throw new Error(`A API do GitHub respondeu ${response.status} em ${url}.`)
  return response.json()
}

function issueUrl(repository, number) {
  return `${API_URL}/repos/${repository}/issues/${number}`
}

function readResult(text) {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(INVALID_RESULT)
  }
}

function currentSizeOf(labels) {
  const sizes = labels.filter((name) => name.startsWith(SIZE_PREFIX))
  if (sizes.length !== 1 || !SIZE_LABELS.includes(sizes[0])) throw new Error(NO_SINGLE_SIZE)
  return sizes[0]
}

function sizeProblems(result, currentSize) {
  if (!SIZE_LABELS.includes(result.size)) return ['o tamanho não está na lista']
  if (result.kind === 'resized') return SIZE_LABELS.indexOf(result.size) > SIZE_LABELS.indexOf(currentSize) ? [] : ['o tamanho novo não é maior que o atual']
  return result.size === currentSize ? [] : ['o tamanho não é o atual da issue']
}

function kindProblems(result) {
  const hasBlocks = result.blocks.length > 0
  if (result.kind === 'blocked') return hasBlocks ? [] : ['o bloqueio não traz etiqueta']
  if (result.kind === 'stopped') return hasBlocks || result.decision !== undefined ? ['a parada não pode trazer bloqueio nem decisão'] : []
  return []
}

function decisionRules(result) {
  const waiting = labelsOf(result.blocks).includes(WAITING_LABEL)
  if (result.decision === undefined) return waiting ? ['"aguardando resposta" sem decisão'] : []
  return [...decisionProblems(result.decision), ...(waiting ? [] : ['há decisão sem a etiqueta aguardando resposta'])]
}

function problemsOf(result, currentSize) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return ['o resultado não é um objeto']
  if (!KINDS.includes(result.kind)) return ['o tipo do resultado não é conhecido']
  if (!isFilledText(result.reason)) return ['falta o motivo ou ele é longo demais']
  const invalidBlocks = blocksProblems(result.blocks)
  if (invalidBlocks.length > 0) return invalidBlocks
  return [...sizeProblems(result, currentSize), ...kindProblems(result), ...decisionRules(result)]
}

function headlineOf(result, currentSize, stage) {
  const resumed = stage === BUILD_STAGE
  if (result.kind === 'resized') {
    const ending = resumed ? 'O código não foi publicado.' : 'Ele não abriu pull request.'
    return `O agente de issues descobriu que a issue é maior do que parecia: o tamanho passou de ${currentSize.replace(SIZE_PREFIX_PATTERN, '')} para ${result.size.replace(SIZE_PREFIX_PATTERN, '')}. ${ending}`
  }
  const nothingDone = resumed ? 'o código não foi publicado' : 'não abriu pull request'
  if (result.kind === 'blocked') return `O agente de issues parou nesta issue por causa de um bloqueio e ${nothingDone}.`
  return `O agente de issues parou nesta issue e ${nothingDone}.`
}

function classificationMarkOf(result) {
  return result.kind === 'resized' ? [NEW_CLASSIFICATION_MARK] : []
}

function blockedText(blocks, size, specPullState) {
  if (!DEAD_END_STATES.includes(specPullState)) {
    const text = removalText(blocks, size)
    return RESUMABLE_SIZES.includes(size) ? `${text} ${SAME_DAY_NOTE}` : text
  }
  return `Estas etiquetas de bloqueio precisam sair: ${blocks.join(', ')}.`
}

function commentBody({ result, currentSize, repeated, link, savedWork, stage, specPullState }) {
  const parts = [...classificationMarkOf(result), headlineOf(result, currentSize, stage), `Motivo: ${neutralizeText(result.reason)}`]
  if (result.blocks.length > 0) parts.push(blockMark(labelsOf(result.blocks)), blockReasonsText(result.blocks))
  if (result.decision !== undefined) parts.push(repeated ? WAITING_NOTICE : decisionMessage(result.decision))
  if (result.blocks.length > 0) parts.push(blockedText(labelsOf(result.blocks), removalSizeOf(result, stage), specPullState))
  if (savedWork) parts.push(PACKAGE_RECOVERY)
  parts.push(`Acompanhe a execução: ${link}`)
  if (result.kind === 'stopped') parts.push(FAILURE_MARK)
  return parts.join('\n\n')
}

function labelsToAdd(result, currentSize, current) {
  const sizeLabels = result.kind === 'resized' ? [result.size] : []
  return [...sizeLabels, ...labelsOf(result.blocks)].filter((name) => !current.includes(name) && name !== currentSize)
}

async function commentOrRollBack({ issueNumber, body, token, url, addedLabels }) {
  try {
    return await createIssueComment(issueNumber, body)
  } catch (error) {
    const leftover = await removeLabels(token, url, addedLabels.filter((label) => label === WAITING_LABEL))
    if (leftover.length === 0) throw error
    throw new Error(`${error.message} A etiqueta ${leftover.join(', ')} ficou na issue e precisa ser tirada à mão.`, { cause: error })
  }
}

function hasSavedWork(resultFile) {
  return fs.existsSync(path.join(path.dirname(resultFile), BUNDLE_FILE))
}

function recordAgentComment(checkDir, comment) {
  fs.writeFileSync(path.join(checkDir, AGENT_COMMENT_FILE), JSON.stringify(comment))
  fs.writeFileSync(path.join(checkDir, AGENT_COMMENTED_FILE), 'yes\n')
}

function removalSizeOf(result, stage) {
  return stage === BUILD_STAGE && result.kind === 'resized' ? UNRESUMABLE_SIZE : result.size
}

async function publishAgentResult({ text, issueNumber, repository, token, link, checkDir, stage, specPullState, savedWork = false }) {
  const result = readResult(text)
  const url = issueUrl(repository, issueNumber)
  const issue = await githubRequest(token, url, 'GET')
  const current = issue.labels.map((label) => label.name)
  const currentSize = currentSizeOf(current)
  const problems = problemsOf(result, currentSize)
  if (problems.length > 0) throw new Error(`O resultado do agente não pode ser publicado: ${problems.join('; ')}.`)
  const asked = current.includes(WAITING_LABEL) && labelsMarkedIn(await fetchBlockComments(token, repository, issueNumber)).includes(WAITING_LABEL)
  const body = commentBody({ result, currentSize, repeated: asked, link, savedWork, stage, specPullState })
  if (body.length > MAX_COMMENT_LENGTH) throw new Error('O resultado do agente não pode ser publicado: o comentário ficaria grande demais.')
  const addedLabels = labelsToAdd(result, currentSize, current)
  if (addedLabels.length > 0) await githubRequest(token, `${url}/labels`, 'POST', { labels: addedLabels })
  if (result.kind === 'resized') await githubRequest(token, `${url}/labels/${encodeURIComponent(currentSize)}`, 'DELETE')
  const created = await commentOrRollBack({ issueNumber, body, token, url, addedLabels })
  recordAgentComment(checkDir, { id: created.id, body, ending: result.kind })
}

function refusalHeadline(stage, specPullState) {
  if (stage !== BUILD_STAGE) return REFUSAL_HEADLINE
  const sentence = specPullState === 'unknown' ? '' : SPEC_PULL_SENTENCES[specPullState]
  return [RESUMED_REFUSAL_HEADLINE, sentence].filter(Boolean).join(' ')
}

async function publishWorkflowRefusal({ issueNumber, repository, token, link, checkDir, stage, specPullState }) {
  if (!fs.existsSync(path.join(checkDir, WORKFLOW_REFUSED_FILE))) return false
  const url = issueUrl(repository, issueNumber)
  const issue = await githubRequest(token, url, 'GET')
  if (!issue.labels.some((label) => label.name === SECURITY_LABEL)) await githubRequest(token, `${url}/labels`, 'POST', { labels: [SECURITY_LABEL] })
  const body = [refusalHeadline(stage, specPullState), ...REFUSAL_PARTS, `Acompanhe a execução: ${link}`].join('\n\n')
  const created = await createIssueComment(issueNumber, body)
  recordAgentComment(checkDir, { id: created.id, body, ending: REFUSED_ENDING })
  return true
}

function parseIssueNumber(value) {
  if (!ISSUE_NUMBER_PATTERN.test(value || '')) throw new Error('Informe o número da issue.')
  return Number(value)
}

async function main() {
  const [resultFile, issueArgument] = process.argv.slice(2)
  const hasResult = Boolean(resultFile) && fs.existsSync(resultFile)
  const refused = Boolean(process.env.CHECK_DIR) && fs.existsSync(path.join(process.env.CHECK_DIR, WORKFLOW_REFUSED_FILE))
  if (!hasResult && !refused) return
  const issueNumber = parseIssueNumber(issueArgument)
  const context = { issueNumber, repository: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN, link: process.env.RUN_LINK, checkDir: process.env.CHECK_DIR, stage: process.env.STAGE, specPullState: resumeStateOf(process.env) }
  if (refused) await publishWorkflowRefusal(context)
  else await publishAgentResult({ ...context, text: fs.readFileSync(resultFile, 'utf8'), savedWork: hasSavedWork(resultFile) })
  console.log(`Resultado do agente publicado na issue ${issueNumber}.`)
}

if (require.main === module) {
  main().catch((error) => {
    console.log(`::error::${error.message}`)
    process.exit(1)
  })
}

module.exports = { publishAgentResult, publishWorkflowRefusal, hasSavedWork, AGENT_RESULT_FILE, AGENT_COMMENTED_FILE }
