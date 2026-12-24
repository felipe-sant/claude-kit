const fs = require('node:fs')
const { fetchWithRetry } = require('./fetch-with-retry')
const { createIssueComment } = require('./issue-comment')
const { SIZE_LABELS, BLOCK_LABELS, CLASSIFICATION_MARK, NEW_CLASSIFICATION_MARK } = require('./issue-vocabulary')
const { decisionProblems, decisionMessage, blockMark, removalText, neutralizeMarks, isFilledText } = require('./decision-message')

const API_URL = 'https://api.github.com'
const WAITING_LABEL = 'aguardando resposta'
const XG_LABEL = 'Size: XG'
const SIZE_PREFIX = 'Size:'
const SIZE_PREFIX_PATTERN = /^Size: /
const ISSUE_NUMBER_PATTERN = /^[1-9][0-9]*$/
const INVALID_RESULT = 'O resultado da classificação não pode ser lido.'
const MISSING_RESULT = 'Não há resultado da classificação para publicar.'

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

function parseRequested(value) {
  const numbers = value.split(',').map((part) => part.trim()).filter((part) => part !== '')
  if (numbers.some((part) => !ISSUE_NUMBER_PATTERN.test(part))) throw new Error('A lista de issues pedida não é válida.')
  return numbers.map(Number)
}

function readList(text) {
  let list
  try {
    list = JSON.parse(text)
  } catch {
    throw new Error(INVALID_RESULT)
  }
  if (!Array.isArray(list)) throw new Error(INVALID_RESULT)
  return list
}

function itemNumberProblems(item, requested) {
  if (!Number.isInteger(item.number)) return ['o número não é válido']
  if (!requested.includes(item.number)) return ['a issue não está na lista pedida']
  return []
}

function blocksProblems(blocks) {
  if (!Array.isArray(blocks)) return ['os bloqueios não são uma lista']
  if (blocks.some((block) => !BLOCK_LABELS.includes(block))) return ['um bloqueio não está na lista de etiquetas']
  if (new Set(blocks).size !== blocks.length) return ['um bloqueio aparece mais de uma vez']
  return []
}

function decisionRules(item) {
  const waiting = Array.isArray(item.blocks) && item.blocks.includes(WAITING_LABEL)
  if (item.decision === undefined) return waiting ? ['"aguardando resposta" sem decisão'] : []
  const missingWaiting = waiting ? [] : ['há decisão sem a etiqueta aguardando resposta']
  return [...decisionProblems(item.decision), ...missingWaiting]
}

function itemProblems(item, requested) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return ['o item não é um objeto']
  const problems = [
    ...itemNumberProblems(item, requested),
    ...(SIZE_LABELS.includes(item.size) ? [] : ['o tamanho não está na lista']),
    ...(isFilledText(item.reason) ? [] : ['falta o motivo ou ele é longo demais']),
    ...blocksProblems(item.blocks),
    ...(item.size === XG_LABEL && !isFilledText(item.division) ? ['XG sem sugestão de divisão em partes'] : []),
    ...(item.division !== undefined && !isFilledText(item.division) ? ['a divisão está vazia ou é longa demais'] : []),
    ...decisionRules(item)
  ]
  return problems
}

function checkItems(list, requested) {
  const valid = []
  const problems = []
  const seen = new Set()
  list.forEach((item, index) => {
    const found = itemProblems(item, requested)
    if (found.length === 0 && seen.has(item.number)) found.push('a issue já aparece antes na lista')
    if (found.length > 0) {
      problems.push(`Item ${index + 1} ignorado: ${found.join('; ')}.`)
      return
    }
    seen.add(item.number)
    valid.push(item)
  })
  return { valid, problems }
}

function classificationBody(item, link, waiting) {
  const parts = [NEW_CLASSIFICATION_MARK, `${CLASSIFICATION_MARK}: ${item.size.replace(SIZE_PREFIX_PATTERN, '')}.`, `Motivo: ${neutralizeMarks(item.reason)}`]
  if (item.division) parts.push(`Como dividir: ${neutralizeMarks(item.division)}`)
  if (item.blocks.length > 0) parts.push(blockMark(item.blocks), removalText(item.blocks))
  if (item.decision !== undefined) parts.push(waiting ? 'A issue já aguarda a resposta do dono: a pergunta não foi repetida.' : decisionMessage(item.decision))
  parts.push(`Acompanhe a execução: ${link}`)
  return parts.join('\n\n')
}

async function publishItem({ item, repository, token, link }) {
  const issue = await githubRequest(token, issueUrl(repository, item.number), 'GET')
  const current = issue.labels.map((label) => label.name)
  if (current.some((name) => name.startsWith(SIZE_PREFIX))) return 'skipped'
  const waiting = current.includes(WAITING_LABEL)
  const labels = [item.size, ...item.blocks].filter((name) => !current.includes(name))
  await githubRequest(token, `${issueUrl(repository, item.number)}/labels`, 'POST', { labels })
  await createIssueComment(item.number, classificationBody(item, link, waiting))
  return 'published'
}

async function publishClassification({ text, requested, repository, token, link }) {
  const { valid, problems } = checkItems(readList(text), requested)
  const published = []
  const failed = []
  const notices = []
  for (const item of valid) {
    try {
      const outcome = await publishItem({ item, repository, token, link })
      if (outcome === 'skipped') notices.push(item.number)
      else published.push(item.number)
    } catch {
      failed.push(item.number)
    }
  }
  return { published, failed, notices, problems }
}

function readResultFile(file) {
  if (!file || !fs.existsSync(file)) throw new Error(MISSING_RESULT)
  return fs.readFileSync(file, 'utf8')
}

async function main() {
  const requested = parseRequested(process.env.CLASSIFY || '')
  const text = readResultFile(process.argv[2])
  const result = await publishClassification({
    text,
    requested,
    repository: process.env.GITHUB_REPOSITORY,
    token: process.env.GITHUB_TOKEN,
    link: process.env.RUN_LINK
  })
  for (const problem of result.problems) console.log(`::warning::${problem}`)
  for (const number of result.notices) console.log(`A issue ${number} já tem tamanho: não foi alterada.`)
  if (process.env.PUBLISHED_FILE) fs.writeFileSync(process.env.PUBLISHED_FILE, result.published.map((number) => `${number}\n`).join(''))
  if (result.failed.length > 0) throw new Error(`Não foi possível publicar a classificação das issues: ${result.failed.join(', ')}.`)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

module.exports = { publishClassification }
