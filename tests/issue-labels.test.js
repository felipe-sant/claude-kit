const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const automationDir = path.join(h.repoRoot, '.github', 'issue-agent')
const vocabulary = require(path.join(automationDir, 'issue-vocabulary.js'))
const { findBlockMarks } = require(path.join(automationDir, 'decision-message.js'))
const workflowsDir = path.join(h.repoRoot, '.github', 'workflows')
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8')
const workflows = fs.readdirSync(workflowsDir).filter((file) => file.startsWith('issue-'))
const automation = fs.readdirSync(automationDir)
const everything = [...automation.map((file) => [file, read(automationDir, file)]), ...workflows.map((file) => [file, read(workflowsDir, file)])]

function labelsNamedIn(text) {
  const jq = [...text.matchAll(/(?<![\w.])\. == "([^"$]+)"/g)].map((match) => match[1])
  const expression = [...text.matchAll(/label\.name == '([^']+)'/g)].map((match) => match[1])
  const lists = [...text.matchAll(/fromJSON\('(\[[^']*\])'\), github\.event\.label\.name/g)].flatMap((match) => JSON.parse(match[1]))
  const prefixed = [...text.matchAll(/"((?:Size|Bloqueio): [^"|$)*]+)"/g)].map((match) => match[1])
  return [...jq, ...expression, ...lists, ...prefixed]
}

test('os nomes novos são os que o repositório tem', () => {
  assert.equal(vocabulary.SPEC_APPROVED_LABEL, 'Spec Aprovada')
  assert.equal(vocabulary.SPEC_ONLY_LABEL, 'Spec')
  assert.equal(vocabulary.WAITING_LABEL, 'Aguardando Resposta')
  assert.ok(vocabulary.BLOCK_LABELS.includes(vocabulary.WAITING_LABEL))
})

test('toda etiqueta comparada nas automações existe no vocabulário', () => {
  for (const file of workflows) {
    for (const name of labelsNamedIn(read(workflowsDir, file))) assert.ok(vocabulary.REQUIRED_LABELS.includes(name), `${file}: ${name}`)
  }
  const agent = labelsNamedIn(read(workflowsDir, 'issue-claude-agent.yml'))
  assert.equal(agent.filter((name) => name === vocabulary.WAITING_LABEL).length, 3)
  const queue = labelsNamedIn(read(workflowsDir, 'issue-queue-resume.yml'))
  assert.deepEqual(queue.filter((name) => name === vocabulary.SPEC_APPROVED_LABEL), [vocabulary.SPEC_APPROVED_LABEL])
  for (const name of vocabulary.BLOCK_LABELS) assert.ok(queue.includes(name), name)
})

test('nenhuma automação nem instrução cita o nome antigo de uma etiqueta', () => {
  for (const [file, text] of everything) {
    assert.doesNotMatch(text, /aguardando resposta/, file)
    assert.doesNotMatch(text, /["'`](especificação aprovada|só especificação)["'`]/, file)
  }
})

test('entre os scripts, só o vocabulário escreve o nome das etiquetas de especificação e de espera', () => {
  const names = [vocabulary.SPEC_APPROVED_LABEL, vocabulary.SPEC_ONLY_LABEL, vocabulary.WAITING_LABEL]
  for (const file of automation.filter((name) => name.endsWith('.js') && name !== 'issue-vocabulary.js')) {
    const text = read(automationDir, file)
    for (const name of names) assert.doesNotMatch(text, new RegExp(`["'\`]${name}["'\`]`), `${file}: ${name}`)
  }
})

test('o bloqueio marcado em comentário antigo é reconhecido com o nome atual', () => {
  const body = '<!-- jerry-bloqueio: aguardando resposta -->'
  assert.deepEqual(findBlockMarks(body), [[vocabulary.WAITING_LABEL]])
})
