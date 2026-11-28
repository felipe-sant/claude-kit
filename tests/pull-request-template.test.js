const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const RULE_SECTION = '## Descrição do pull request'
const CLOSES_PATTERN = /`(Closes #<número>)`/

function readRepoFile(rel) {
  return fs.readFileSync(path.join(h.repoRoot, rel), 'utf8')
}

function ruleDescriptionBlock(rule) {
  const section = rule.slice(rule.indexOf(RULE_SECTION))
  const fence = section.match(/```\n([\s\S]*?)```/)
  return fence ? fence[1] : ''
}

function headings(text) {
  return text.split('\n').filter((line) => /^#{1,2} /.test(line))
}

function expectedHeadings(rule) {
  return headings(ruleDescriptionBlock(rule))
}

function closesLine(rule) {
  const found = rule.slice(rule.indexOf(RULE_SECTION)).match(CLOSES_PATTERN)
  return found ? found[1] : null
}

function templateErrors(rule, template) {
  const errors = []
  const expected = expectedHeadings(rule)
  if (expected.length === 0) errors.push('a regra não tem o bloco de títulos')
  if (JSON.stringify(headings(template)) !== JSON.stringify(expected)) errors.push('os títulos do modelo não são os da regra, na mesma ordem')
  const closes = closesLine(rule)
  if (!closes) errors.push('a regra não tem a linha que fecha a issue')
  else if (!template.split('\n').includes(closes)) errors.push('o modelo não tem a linha que fecha a issue como linha própria')
  if (template.includes('<!--')) errors.push('o modelo tem comentário escondido')
  return errors
}

const rule = readRepoFile('rules/pull-request-standard.md')
const templateFile = 'templates/pull-request.md'

test('o modelo de pull request tem as seções da regra na mesma ordem', () => {
  const template = readRepoFile(templateFile)

  assert.deepEqual(expectedHeadings(rule), ['## O que muda', '## Como foi verificado', '## Observações'])
  assert.deepEqual(headings(template), expectedHeadings(rule))
})

test('o modelo de pull request traz a linha que fecha a issue e o lembrete visível', () => {
  const template = readRepoFile(templateFile)

  assert.ok(template.split('\n').includes(closesLine(rule)))
  assert.match(template, /Se este pull request conclui uma issue, troque `<número>` pelo número dela na linha abaixo\. Se não conclui, apague a linha\./)
})

test('o modelo de pull request não copia as explicações da regra nem tem comentário escondido', () => {
  const template = readRepoFile(templateFile)

  assert.doesNotMatch(template, /<!--/)
  assert.doesNotMatch(template, /O que muda diz o resultado/)
  assert.doesNotMatch(template, /linguagem simples/)
})

test('a comparação aprova o modelo e a regra reais', () => {
  assert.deepEqual(templateErrors(rule, readRepoFile(templateFile)), [])
})

test('a comparação reprova quando a regra ganha uma seção que o modelo não tem', () => {
  const changed = rule.replace('## Observações\n', '## Observações\n## Riscos\n')

  assert.ok(templateErrors(changed, readRepoFile(templateFile)).length > 0)
})

test('a comparação reprova quando a regra perde uma seção', () => {
  const changed = rule.replace('## Como foi verificado\n', '')

  assert.ok(templateErrors(changed, readRepoFile(templateFile)).length > 0)
})

test('a comparação reprova quando a regra reordena as seções', () => {
  const changed = rule.replace('## O que muda\n## Como foi verificado\n', '## Como foi verificado\n## O que muda\n')

  assert.ok(templateErrors(changed, readRepoFile(templateFile)).length > 0)
})

test('a comparação reprova quando a regra muda a linha que fecha a issue', () => {
  const changed = rule.replace('`Closes #<número>`', '`Fixes #<número>`')

  assert.ok(templateErrors(changed, readRepoFile(templateFile)).length > 0)
})
