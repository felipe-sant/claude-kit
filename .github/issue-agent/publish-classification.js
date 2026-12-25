const fs = require('node:fs')
const { fetchWithRetry } = require('./fetch-with-retry')
const { createIssueComment } = require('./issue-comment')
const { SIZE_LABELS, CLASSIFICATION_MARK, NEW_CLASSIFICATION_MARK, WAITING_LABEL } = require('./issue-vocabulary')
const { fetchBlockComments, labelsMarkedIn } = require('./issue-context')
const { removeLabels } = require('./label-rollback')
const { MAX_COMMENT_LENGTH, labelsOf, blocksProblems, blockReasonsText, decisionProblems, decisionMessage, blockMark, removalText, neutralizeText, wasAsked, isFilledText } = require('./decision-message')

const API_URL = 'https://api.github.com'
const RELEASED_NOTICE = 'Também foram considerados, mas o dono já os tinha liberado, por isso não foram repostos. Se o motivo ainda valer, ponha a etiqueta de volta:'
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

function decisionRules(item) {
  const waiting = Array.isArray(item.blocks) && item.blocks.some((block) => block?.label === WAITING_LABEL)
  if (item.decision === undefined) return waiting ? [`"${WAITING_LABEL}" sem decisão`] : []
  const missingWaiting = waiting ? [] : [`há decisão sem a etiqueta ${WAITING_LABEL}`]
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

function classificationBody({ item, released, link, repeated, assigned }) {
  const parts = [NEW_CLASSIFICATION_MARK, `${CLASSIFICATION_MARK}: ${item.size.replace(SIZE_PREFIX_PATTERN, '')}.`, `Motivo: ${neutralizeText(item.reason)}`]
  if (item.division) parts.push(`Como dividir: ${neutralizeText(item.division)}`)
  if (item.blocks.length > 0) parts.push(blockMark(labelsOf(item.blocks)), blockReasonsText(item.blocks))
  if (item.decision !== undefined) parts.push(repeated ? 'A issue já aguarda a resposta do dono: a pergunta não foi repetida.' : decisionMessage(item.decision))
  if (item.blocks.length > 0) parts.push(removalText(labelsOf(item.blocks), item.size, assigned))
  if (released.length > 0) parts.push(RELEASED_NOTICE, blockReasonsText(released))
  parts.push(`Acompanhe a execução: ${link}`)
  return parts.join('\n\n')
}

function splitReleased(item, blockComments, current) {
  const commented = labelsMarkedIn(blockComments)
  const isNewQuestion = ({ label }) => label === WAITING_LABEL && item.decision !== undefined && !wasAsked(blockComments, item.decision.question)
  const isReleased = (block) => commented.includes(block.label) && !current.includes(block.label) && !isNewQuestion(block)
  const blocks = item.blocks.filter((block) => !isReleased(block))
  const decision = labelsOf(blocks).includes(WAITING_LABEL) ? item.decision : undefined
  const repeated = current.includes(WAITING_LABEL) && commented.includes(WAITING_LABEL)
  return { pending: { ...item, blocks, decision }, released: item.blocks.filter(isReleased), repeated }
}

function releasedLine(number, { label, reason }) {
  return `Issue ${number}: ${label} ficou de fora porque o dono já o tinha liberado. Motivo atual: ${reason.replace(/\s+/g, ' ')} Para repor, ponha a etiqueta de volta.`
}

async function publishItem({ item, repository, token, link }) {
  const url = issueUrl(repository, item.number)
  const issue = await githubRequest(token, url, 'GET')
  const current = issue.labels.map((label) => label.name)
  if (current.some((name) => name.startsWith(SIZE_PREFIX))) return { outcome: 'skipped' }
  const blockComments = item.blocks.length > 0 ? await fetchBlockComments(token, repository, item.number) : []
  const { pending, released, repeated } = splitReleased(item, blockComments, current)
  const body = classificationBody({ item: pending, released, link, repeated, assigned: issue.assignees?.length > 0 })
  if (body.length > MAX_COMMENT_LENGTH) return { outcome: 'oversized' }
  const labels = [pending.size, ...labelsOf(pending.blocks)].filter((name) => !current.includes(name))
  await githubRequest(token, `${url}/labels`, 'POST', { labels })
  try {
    await createIssueComment(item.number, body)
  } catch {
    return { outcome: 'failed', leftover: await removeLabels(token, url, labels) }
  }
  return { outcome: 'published', released: released.map((block) => releasedLine(item.number, block)) }
}

function omittedProblems(list, requested) {
  const received = new Set(list.map((item) => item?.number))
  return requested.filter((number) => !received.has(number)).map((number) => `A issue ${number} foi pedida e não veio no resultado.`)
}

async function publishClassification({ text, requested, repository, token, link }) {
  const list = readList(text)
  const { valid, problems } = checkItems(list, requested)
  problems.push(...omittedProblems(list, requested))
  const published = []
  const failed = []
  const notices = []
  const leftover = []
  const released = []
  for (const item of valid) {
    try {
      const result = await publishItem({ item, repository, token, link })
      if (result.outcome === 'skipped') notices.push(item.number)
      else if (result.outcome === 'oversized') problems.push(`A issue ${item.number} foi ignorada: o comentário ficaria grande demais.`)
      else if (result.outcome === 'failed') {
        failed.push(item.number)
        leftover.push(...result.leftover.map((label) => `issue ${item.number}: ${label}`))
      } else {
        published.push(item.number)
        released.push(...result.released)
      }
    } catch {
      failed.push(item.number)
    }
  }
  return { published, failed, notices, problems, leftover, released }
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
  for (const line of result.released) console.log(line)
  for (const number of result.notices) console.log(`A issue ${number} já tem tamanho: não foi alterada.`)
  if (process.env.PUBLISHED_FILE) fs.writeFileSync(process.env.PUBLISHED_FILE, result.published.map((number) => `${number}\n`).join(''))
  const stuck = result.leftover.length > 0 ? ` Etiquetas que ficaram e precisam ser tiradas à mão: ${result.leftover.join(', ')}.` : ''
  if (result.failed.length > 0) throw new Error(`Não foi possível publicar a classificação das issues: ${result.failed.join(', ')}.${stuck}`)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

module.exports = { publishClassification }
