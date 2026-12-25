const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const { readRules, UNREAD } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-spec.js'))

const spec = (rules, extra = '') => `# X\n\n## Regras\n\n${rules}\n\n## Tarefas\n\n- T1 atende RN-01.\n${extra}`
const changedIds = (before, after) => {
  const [was, is] = [readRules(before), readRules(after)]
  return [...new Set([...was.keys(), ...is.keys()])].filter((id) => was.get(id) !== is.get(id))
}

const FORMATS = [
  ['lista simples', '- RN-01: vale dois.', 'RN-01'],
  ['negrito', '- **RN-01** (issue): vale dois.', 'RN-01'],
  ['com letra', '- RN-01a: vale dois.', 'RN-01a'],
  ['sublista', '  - CA-02: vale dois.', 'CA-02'],
  ['com fonte antes dos dois pontos', '- CA-02 (RN-01): vale dois.', 'CA-02'],
  ['numerada', '1. RN-01: vale dois.', 'RN-01'],
  ['título', '### RN-01\n\nvale dois.', 'RN-01'],
  ['tabela', '| RN-01 | vale dois |', 'RN-01']
]

for (const [name, rules, id] of FORMATS) {
  test(`regra em formato de ${name} mudada é percebida`, () => {
    assert.deepEqual(changedIds(spec(rules), spec(rules.replace('dois', 'três'))), [id])
  })

  test(`regra em formato de ${name} apagada é percebida`, () => {
    assert.ok(changedIds(spec(rules), spec('')).includes(id))
  })
}

test('a continuação nas linhas seguintes faz parte da regra', () => {
  const rules = '- RN-01: vale\n  dois,\n\n  sempre.\n- RN-02: outra.'
  assert.deepEqual(changedIds(spec(rules), spec(rules.replace('sempre', 'nunca'))), ['RN-01'])
  assert.deepEqual(changedIds(spec(rules), spec(rules.replace('dois', 'três'))), ['RN-01'])
})

test('o que o leitor não liga a um código, dentro das regras, conta como mudado', () => {
  assert.deepEqual(changedIds(spec('Vale para todos.\n\n- RN-01: x.'), spec('Vale para ninguém.\n\n- RN-01: x.')), [UNREAD])
})

test('andamento e plano mudam livremente', () => {
  assert.deepEqual(changedIds(spec('- RN-01: x.'), spec('- RN-01: x.', '- T2 feita.\n\n## Plano de execução\n\n- T1 -> T2\n')), [])
})

test('regra empurrada para dentro das tarefas é percebida como apagada', () => {
  assert.ok(changedIds(spec('- RN-01: x.'), '# X\n\n## Tarefas\n\n## Regras\n\n## Tarefas\n\n- RN-01: x.\n').includes('RN-01'))
})

const FREE_HEADING = /^## (Tarefas|Plano)/
const LOOSE_DEFINITION = /^[\s>*_`~|#+-]*(?:\d+[.)]\s*)?[\s*_`~]*(?:RN|CA)-?\d/

function definitionLines(text) {
  let free = false
  return text.split('\n').flatMap((line, index) => {
    if (line.startsWith('## ')) free = FREE_HEADING.test(line)
    return !free && LOOSE_DEFINITION.test(line) ? [index] : []
  })
}

test('em todas as especificações do repositório, mudar ou apagar uma linha que define RN ou CA é percebido', () => {
  const folder = path.join(h.repoRoot, '.specs')
  let checked = 0
  for (const file of fs.readdirSync(folder)) {
    const text = fs.readFileSync(path.join(folder, file), 'utf8')
    const rows = text.split('\n')
    for (const index of definitionLines(text)) {
      checked += 1
      const edited = rows.map((row, at) => (at === index ? `${row} mudou` : row)).join('\n')
      const removed = rows.filter((row, at) => at !== index).join('\n')
      for (const after of [edited, removed]) assert.notDeepEqual(changedIds(text, after), [], `${file}:${index + 1}`)
    }
  }
  assert.ok(checked > 1000, `poucas linhas conferidas: ${checked}`)
})
