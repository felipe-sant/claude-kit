const MAX_TEXT_LENGTH = 4000
const BLOCK_MARK_PATTERN = /<!-- jerry-bloqueio: ([^]*?) -->/g
const BLOCK_SEPARATOR = '; '
const TEXT_FIELDS = ['understood', 'found', 'question', 'recommendation', 'answer']
const OPTION_FIELDS = ['name', 'advantages', 'risks']
const SECTIONS = [
  ['O que entendi', (decision) => decision.understood],
  ['O que encontrei e por que parei', (decision) => decision.found],
  ['Decisão necessária', (decision) => decision.question],
  ['Opções', (decision) => optionsText(decision.options)],
  ['Recomendação', (decision) => decision.recommendation],
  ['Como responder', (decision) => decision.answer]
]

function isFilledText(value) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_TEXT_LENGTH
}

function neutralizeMarks(text) {
  return text.replace(/<!--/g, '&lt;!--').replace(/-->/g, '--&gt;')
}

function optionsText(options) {
  return options.map((option) => `- **${neutralizeMarks(option.name)}**: vantagens: ${neutralizeMarks(option.advantages)}. Riscos: ${neutralizeMarks(option.risks)}.`).join('\n')
}

function decisionProblems(decision) {
  if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return ['a decisão não é um objeto']
  const problems = TEXT_FIELDS.filter((field) => !isFilledText(decision[field])).map((field) => `a decisão está sem o campo ${field}`)
  if (!Array.isArray(decision.options) || decision.options.length === 0) return [...problems, 'a decisão não tem opções']
  const incompleteOption = decision.options.some((option) => !option || typeof option !== 'object' || OPTION_FIELDS.some((field) => !isFilledText(option[field])))
  return incompleteOption ? [...problems, 'uma opção está sem nome, vantagens ou riscos'] : problems
}

function decisionMessage(decision) {
  return SECTIONS.map(([title, textOf]) => `### ${title}\n\n${neutralizeMarks(textOf(decision))}`).join('\n\n')
}

function blockMark(blocks) {
  return `<!-- jerry-bloqueio: ${blocks.join(BLOCK_SEPARATOR)} -->`
}

function findBlockMarks(body) {
  return [...body.matchAll(BLOCK_MARK_PATTERN)].map((match) => match[1].split(BLOCK_SEPARATOR))
}

function removalText(blocks) {
  return `Para o Jerry retomar, retire estas etiquetas da issue: ${blocks.join(', ')}. Ele só retoma quando nenhuma delas estiver na issue.`
}

module.exports = { MAX_TEXT_LENGTH, decisionProblems, decisionMessage, blockMark, findBlockMarks, removalText, neutralizeMarks, isFilledText }
