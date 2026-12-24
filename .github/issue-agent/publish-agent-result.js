const fs = require('node:fs')
const path = require('node:path')
const { fetchWithRetry } = require('./fetch-with-retry')
const { createIssueComment } = require('./issue-comment')
const { SIZE_LABELS, BLOCK_LABELS, NEW_CLASSIFICATION_MARK } = require('./issue-vocabulary')
const { decisionProblems, decisionMessage, blockMark, removalText, neutralizeMarks, isFilledText } = require('./decision-message')

const API_URL = 'https://api.github.com'
const AGENT_RESULT_FILE = 'agent-result.json'
const AGENT_COMMENTED_FILE = 'agent-commented'
const KINDS = ['blocked', 'resized', 'stopped']
const WAITING_LABEL = 'aguardando resposta'
const SIZE_PREFIX = 'Size:'
const SIZE_PREFIX_PATTERN = /^Size: /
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

function blocksProblems(blocks) {
  if (!Array.isArray(blocks)) return ['os bloqueios não são uma lista']
  if (blocks.some((block) => !BLOCK_LABELS.includes(block))) return ['um bloqueio não está na lista de etiquetas']
  if (new Set(blocks).size !== blocks.length) return ['um bloqueio aparece mais de uma vez']
  return []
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
  const waiting = result.blocks.includes(WAITING_LABEL)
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

function headlineOf(result, currentSize) {
  if (result.kind === 'resized') {
    return `O agente de issues descobriu que a issue é maior do que parecia: o tamanho passou de ${currentSize.replace(SIZE_PREFIX_PATTERN, '')} para ${result.size.replace(SIZE_PREFIX_PATTERN, '')}. Ele não abriu pull request.`
  }
  if (result.kind === 'blocked') return 'O agente de issues parou nesta issue por causa de um bloqueio e não abriu pull request.'
  return 'O agente de issues parou nesta issue e não abriu pull request.'
}

function classificationMarkOf(result) {
  return result.kind === 'resized' ? [NEW_CLASSIFICATION_MARK] : []
}

function commentBody(result, currentSize, waiting, link) {
  const parts = [...classificationMarkOf(result), headlineOf(result, currentSize), `Motivo: ${neutralizeMarks(result.reason)}`]
  if (result.blocks.length > 0) parts.push(blockMark(result.blocks), removalText(result.blocks))
  if (result.decision !== undefined) parts.push(waiting ? WAITING_NOTICE : decisionMessage(result.decision))
  parts.push(`Acompanhe a execução: ${link}`)
  return parts.join('\n\n')
}

function labelsToAdd(result, currentSize, current) {
  const sizeLabels = result.kind === 'resized' ? [result.size] : []
  return [...sizeLabels, ...result.blocks].filter((name) => !current.includes(name) && name !== currentSize)
}

async function publishAgentResult({ text, issueNumber, repository, token, link, checkDir }) {
  const result = readResult(text)
  const issue = await githubRequest(token, issueUrl(repository, issueNumber), 'GET')
  const current = issue.labels.map((label) => label.name)
  const currentSize = currentSizeOf(current)
  const problems = problemsOf(result, currentSize)
  if (problems.length > 0) throw new Error(`O resultado do agente não pode ser publicado: ${problems.join('; ')}.`)
  const waiting = current.includes(WAITING_LABEL)
  const newLabels = labelsToAdd(result, currentSize, current)
  if (newLabels.length > 0) await githubRequest(token, `${issueUrl(repository, issueNumber)}/labels`, 'POST', { labels: newLabels })
  if (result.kind === 'resized') await githubRequest(token, `${issueUrl(repository, issueNumber)}/labels/${encodeURIComponent(currentSize)}`, 'DELETE')
  await createIssueComment(issueNumber, commentBody(result, currentSize, waiting, link))
  fs.writeFileSync(path.join(checkDir, AGENT_COMMENTED_FILE), 'yes\n')
}

function parseIssueNumber(value) {
  if (!ISSUE_NUMBER_PATTERN.test(value || '')) throw new Error('Informe o número da issue.')
  return Number(value)
}

async function main() {
  const [resultFile, issueArgument] = process.argv.slice(2)
  if (!resultFile || !fs.existsSync(resultFile)) return
  const issueNumber = parseIssueNumber(issueArgument)
  await publishAgentResult({
    text: fs.readFileSync(resultFile, 'utf8'),
    issueNumber,
    repository: process.env.GITHUB_REPOSITORY,
    token: process.env.GITHUB_TOKEN,
    link: process.env.RUN_LINK,
    checkDir: process.env.CHECK_DIR
  })
  console.log(`Resultado do agente publicado na issue ${issueNumber}.`)
}

if (require.main === module) {
  main().catch((error) => {
    console.log(`::error::${error.message}`)
    process.exit(1)
  })
}

module.exports = { publishAgentResult, AGENT_RESULT_FILE, AGENT_COMMENTED_FILE }
