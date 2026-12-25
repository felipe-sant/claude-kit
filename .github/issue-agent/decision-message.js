const { BLOCK_LABELS, SMALL_SIZE_LABELS, SPEC_SIZE_LABELS } = require('./issue-vocabulary')

const MAX_TEXT_LENGTH = 4000
const MAX_OPTIONS = 5
const MAX_COMMENT_LENGTH = 65536
const SPEC_ONLY_SIZE = 'Size: G'
const MENTION_PATTERN = /@(?=[A-Za-z0-9])/g
const UNLINKED_AT = '@\u200b'
const QUESTION_SECTION_PATTERN = /### Decisão necessária\n\n([^]*?)(?=\n\n### Opções\n|$)/g
const BLOCK_MARK_PATTERN = /<!-- jerry-bloqueio: ([^]*?) -->/g
const BLOCK_SEPARATOR = '; '
const TEXT_FIELDS = ['understood', 'found', 'question', 'recommendation', 'answer']
const OPTION_FIELDS = ['name', 'advantages', 'risks']
const SECTIONS = [
  ['O que entendi', (decision) => neutralizeText(decision.understood)],
  ['O que encontrei e por que parei', (decision) => neutralizeText(decision.found)],
  ['Decisão necessária', (decision) => neutralizeText(decision.question)],
  ['Opções', (decision) => optionsText(decision.options)],
  ['Recomendação', (decision) => neutralizeText(decision.recommendation)],
  ['Como responder', (decision) => neutralizeText(decision.answer)]
]

function isFilledText(value) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_TEXT_LENGTH
}

function neutralizeMentions(text) {
  return text.replace(MENTION_PATTERN, UNLINKED_AT)
}

function neutralizeText(text) {
  return neutralizeMentions(text.replace(/<!--/g, '&lt;!--').replace(/-->/g, '--&gt;'))
}

function comparable(question) {
  return question.toLowerCase().replace(/\s+/g, ' ').trim()
}

function wasAsked(bodies, question) {
  const asked = bodies.flatMap((body) => [...body.matchAll(QUESTION_SECTION_PATTERN)].map((match) => comparable(match[1])))
  return asked.includes(comparable(neutralizeText(question)))
}

function labelsOf(blocks) {
  return blocks.map((block) => block.label)
}

function isBlock(block) {
  return Boolean(block) && typeof block === 'object' && isFilledText(block.reason)
}

function blocksProblems(blocks) {
  if (!Array.isArray(blocks)) return ['os bloqueios não são uma lista']
  if (!blocks.every(isBlock)) return ['um bloqueio está sem etiqueta ou motivo']
  if (labelsOf(blocks).some((label) => !BLOCK_LABELS.includes(label))) return ['um bloqueio não está na lista de etiquetas']
  if (new Set(labelsOf(blocks)).size !== blocks.length) return ['um bloqueio aparece mais de uma vez']
  return []
}

function blockReasonsText(blocks) {
  return blocks.map((block) => `- ${block.label}: ${neutralizeText(block.reason)}`).join('\n')
}

function unpunctuated(text) {
  return neutralizeText(text).replace(/[.\s]+$/, '')
}

function optionsText(options) {
  return options.map((option) => `- **${neutralizeText(option.name)}**: vantagens: ${unpunctuated(option.advantages)}. Riscos: ${unpunctuated(option.risks)}.`).join('\n')
}

function decisionProblems(decision) {
  if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return ['a decisão não é um objeto']
  const problems = TEXT_FIELDS.filter((field) => !isFilledText(decision[field])).map((field) => `a decisão está sem o campo ${field}`)
  if (!Array.isArray(decision.options) || decision.options.length === 0) return [...problems, 'a decisão não tem opções']
  if (decision.options.length > MAX_OPTIONS) return [...problems, `a decisão tem mais de ${MAX_OPTIONS} opções`]
  const incompleteOption = decision.options.some((option) => !option || typeof option !== 'object' || OPTION_FIELDS.some((field) => !isFilledText(option[field])))
  return incompleteOption ? [...problems, 'uma opção está sem nome, vantagens ou riscos'] : problems
}

function decisionMessage(decision) {
  return SECTIONS.map(([title, textOf]) => `### ${title}\n\n${neutralizeText(textOf(decision))}`).join('\n\n')
}

function blockMark(blocks) {
  return `<!-- jerry-bloqueio: ${blocks.join(BLOCK_SEPARATOR)} -->`
}

function currentName(label) {
  return BLOCK_LABELS.find((current) => current.toLowerCase() === label.toLowerCase()) || label
}

function findBlockMarks(body) {
  return [...body.matchAll(BLOCK_MARK_PATTERN)].map((match) => match[1].split(BLOCK_SEPARATOR).map(currentName))
}

function removalText(blocks, size, assigned = false) {
  const labels = blocks.join(', ')
  if (assigned) return `Para liberar a issue, retire estas etiquetas da issue: ${labels}. Enquanto a issue tiver responsável, o Jerry não trabalha nela.`
  if (![...SMALL_SIZE_LABELS, ...SPEC_SIZE_LABELS].includes(size)) return `Para liberar a issue, retire estas etiquetas da issue: ${labels}.`
  const goal = size === SPEC_ONLY_SIZE ? ' e entregar a especificação' : ''
  return `Para o Jerry retomar${goal}, retire estas etiquetas da issue: ${labels}. Ele só retoma quando nenhuma delas estiver na issue.`
}

module.exports = { MAX_TEXT_LENGTH, MAX_COMMENT_LENGTH, labelsOf, blocksProblems, blockReasonsText, decisionProblems, decisionMessage, blockMark, findBlockMarks, removalText, neutralizeText, neutralizeMentions, wasAsked, isFilledText }
