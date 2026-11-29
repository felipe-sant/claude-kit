const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const SOURCE_DIR = 'templates/issue'
const BUG_FILE = `${SOURCE_DIR}/bug.md`
const FEATURE_FILE = `${SOURCE_DIR}/feature.md`
const LABELS_SENTENCE = /use `([^`]+)` para bug e `([^`]+)` para funcionalidade/
const FORBIDDEN = /tamanho|prioridade|size|priority|<!--/i
const REQUIRED_HEADER_KEYS = ['about', 'labels', 'name']

function readRepoFile(rel) {
  return fs.readFileSync(path.join(h.repoRoot, rel), 'utf8')
}

function fenceAfter(text, marker) {
  const start = text.indexOf(marker)
  if (start === -1) return ''
  const fence = text.slice(start).match(/```\n([\s\S]*?)```/)
  return fence ? fence[1] : ''
}

function headings(text) {
  return text.split('\n').filter((line) => /^#{1,2} /.test(line))
}

function header(template) {
  const match = template.match(/^---\n([\s\S]*?)\n---\n/)
  if (!match) return null
  return Object.fromEntries(match[1].split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]))
}

function body(template) {
  return template.replace(/^---\n[\s\S]*?\n---\n/, '')
}

function expectations(rule) {
  const corpo = rule.slice(rule.indexOf('## Corpo'))
  const labels = rule.match(LABELS_SENTENCE)
  return {
    bug: { headings: headings(fenceAfter(corpo, 'Issue de bug')), label: labels ? labels[1] : null },
    feature: { headings: headings(fenceAfter(corpo, 'Issue de funcionalidade')), label: labels ? labels[2] : null }
  }
}

function templateErrors(expected, template) {
  const errors = []
  if (expected.headings.length === 0) errors.push('a regra não tem o bloco de títulos')
  if (!expected.label) errors.push('a regra não diz a etiqueta')
  if (JSON.stringify(headings(body(template))) !== JSON.stringify(expected.headings)) errors.push('os títulos do modelo não são os da regra, na mesma ordem')
  const fields = header(template)
  if (!fields) errors.push('o modelo não tem cabeçalho')
  else {
    if (JSON.stringify(Object.keys(fields).sort()) !== JSON.stringify(REQUIRED_HEADER_KEYS)) errors.push('o cabeçalho deve ter só name, about e labels')
    if (!fields.name || !fields.about) errors.push('name e about não podem ser vazios')
    if (fields.labels !== expected.label) errors.push('a etiqueta do modelo não é a da regra')
  }
  if (FORBIDDEN.test(template)) errors.push('o modelo tem comentário escondido ou pede tamanho ou prioridade')
  return errors
}

const rule = readRepoFile('rules/issue-standard.md')
const expected = expectations(rule)

test('o modelo de bug tem as seções da regra na mesma ordem', () => {
  assert.ok(expected.bug.headings.length > 0)
  assert.deepEqual(headings(body(readRepoFile(BUG_FILE))), expected.bug.headings)
})

test('o modelo de funcionalidade tem as seções da regra na mesma ordem', () => {
  assert.ok(expected.feature.headings.length > 0)
  assert.deepEqual(headings(body(readRepoFile(FEATURE_FILE))), expected.feature.headings)
})

test('o cabeçalho dos modelos tem só name, about e labels, com a etiqueta da regra', () => {
  for (const [file, rules] of [[BUG_FILE, expected.bug], [FEATURE_FILE, expected.feature]]) {
    const fields = header(readRepoFile(file))
    assert.deepEqual(Object.keys(fields).sort(), REQUIRED_HEADER_KEYS)
    assert.ok(fields.name.length > 0 && fields.about.length > 0)
    assert.equal(fields.labels, rules.label)
  }
})

test('os modelos não têm comentário escondido, pedido de tamanho ou prioridade nem explicações da regra', () => {
  for (const file of [BUG_FILE, FEATURE_FILE]) {
    const content = readRepoFile(file)
    assert.doesNotMatch(content, FORBIDDEN)
    assert.doesNotMatch(content, /linguagem simples|Uma frase em português/)
  }
})

test('a pasta-fonte dos modelos tem só o de bug e o de funcionalidade', () => {
  assert.deepEqual(fs.readdirSync(path.join(h.repoRoot, SOURCE_DIR)).sort(), ['bug.md', 'feature.md'])
})

test('a comparação aprova os modelos e a regra reais', () => {
  assert.deepEqual(templateErrors(expected.bug, readRepoFile(BUG_FILE)), [])
  assert.deepEqual(templateErrors(expected.feature, readRepoFile(FEATURE_FILE)), [])
})

test('a comparação reprova quando a regra ganha, perde ou reordena seções', () => {
  const bug = readRepoFile(BUG_FILE)
  const withMore = expectations(rule.replace('## Sugestão\n', '## Sugestão\n## Riscos\n'))
  const withLess = expectations(rule.replace('## Impacto\n', ''))
  const reordered = expectations(rule.replace('## O que aconteceu\n## Impacto\n', '## Impacto\n## O que aconteceu\n'))

  for (const changed of [withMore, withLess, reordered]) assert.ok(templateErrors(changed.bug, bug).length > 0)
})

test('a comparação reprova quando a regra troca a etiqueta ou perde a frase das etiquetas', () => {
  const bug = readRepoFile(BUG_FILE)
  const swapped = expectations(rule.replace('use `bug` para bug', 'use `defeito` para bug'))
  const missing = expectations(rule.replace('para funcionalidade', 'para outra coisa'))

  assert.ok(templateErrors(swapped.bug, bug).length > 0)
  assert.ok(templateErrors(missing.feature, readRepoFile(FEATURE_FILE)).length > 0)
})

test('a comparação reprova modelo sem cabeçalho, com campo a mais ou pedindo tamanho', () => {
  const bug = readRepoFile(BUG_FILE)

  assert.ok(templateErrors(expected.bug, body(bug)).length > 0)
  assert.ok(templateErrors(expected.bug, bug.replace('labels: bug', 'labels: bug\ntitle: x')).length > 0)
  assert.ok(templateErrors(expected.bug, `${bug}\nTamanho:\n`).length > 0)
})
