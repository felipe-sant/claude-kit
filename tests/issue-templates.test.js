const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

afterEach(h.cleanup)

const SOURCE_DIR = 'templates/issue'
const BUG_FILE = `${SOURCE_DIR}/bug.md`
const FEATURE_FILE = `${SOURCE_DIR}/feature.md`
const LABELS_SENTENCE = /a de bug \(`([^`]+)` ou `([^`]+)`\) para bug e a de funcionalidade \(`([^`]+)` ou `([^`]+)`\) para funcionalidade/

function labelNames(value) {
  return value.split(',').map((name) => name.trim()).sort().join(', ')
}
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
    bug: { headings: headings(fenceAfter(corpo, 'Issue de bug')), label: labels ? labelNames(`${labels[1]}, ${labels[2]}`) : null },
    feature: { headings: headings(fenceAfter(corpo, 'Issue de funcionalidade')), label: labels ? labelNames(`${labels[3]}, ${labels[4]}`) : null }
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
    if (labelNames(fields.labels || '') !== expected.label) errors.push('a etiqueta do modelo não é a da regra')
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
    assert.equal(labelNames(fields.labels), rules.label)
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
  const swapped = expectations(rule.replace('(`bug` ou `Bug`) para bug', '(`defeito` ou `Defeito`) para bug'))
  const missing = expectations(rule.replace('para funcionalidade', 'para outra coisa'))

  assert.ok(templateErrors(swapped.bug, bug).length > 0)
  assert.ok(templateErrors(missing.feature, readRepoFile(FEATURE_FILE)).length > 0)
})

test('a comparação reprova modelo sem cabeçalho, com campo a mais ou pedindo tamanho', () => {
  const bug = readRepoFile(BUG_FILE)

  assert.ok(templateErrors(expected.bug, body(bug)).length > 0)
  assert.ok(templateErrors(expected.bug, bug.replace('labels: Bug, bug', 'labels: Bug, bug\ntitle: x')).length > 0)
  assert.ok(templateErrors(expected.bug, `${bug}\nTamanho:\n`).length > 0)
})

const FOLDER_TARGET = '.github/ISSUE_TEMPLATE'
const BUG_TARGET = `${FOLDER_TARGET}/bug.md`
const FEATURE_TARGET = `${FOLDER_TARGET}/feature.md`
const LOCK = '.claude/claude-kit.lock.json'
const PROFILES = ['default', 'frontend', 'backend', 'tooling']
const COPIED = ['bin', 'catalog.json', 'agents', 'rules', 'skills', 'stacks', 'templates', 'profiles', 'package.json']

function copyKit() {
  const kit = h.tempDir('kit')
  for (const rel of COPIED) fs.cpSync(path.join(h.repoRoot, rel), path.join(kit, rel), { recursive: true })
  return kit
}

function dropItem(kit, name) {
  const file = path.join(kit, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'))
  delete catalog.github[name]
  fs.writeFileSync(file, JSON.stringify(catalog, null, 2))
  for (const profileName of PROFILES) {
    const profileFile = path.join(kit, 'profiles', `${profileName}.json`)
    const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'))
    profile.github = profile.github.filter((item) => item !== name)
    fs.writeFileSync(profileFile, JSON.stringify(profile, null, 2))
  }
}

function locked(target) {
  return JSON.parse(h.read(target, LOCK)).files
}

test('o item dos modelos aponta para a pasta-fonte com destino e alcance corretos', () => {
  const { github } = JSON.parse(readRepoFile('catalog.json'))

  assert.equal(github['issue-templates'].path, SOURCE_DIR)
  assert.equal(github['issue-templates'].target, FOLDER_TARGET)
  assert.deepEqual(github['issue-templates'].applies, ['all'])
})

test('a sincronização sem perfil entrega os modelos de issue iguais às fontes', () => {
  const target = h.makeTarget()
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, BUG_TARGET), readRepoFile(BUG_FILE))
  assert.equal(h.read(target, FEATURE_TARGET), readRepoFile(FEATURE_FILE))
})

test('a sincronização em projeto React também entrega os modelos de issue', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { react: '^19.0.0' } }) })
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, BUG_TARGET), readRepoFile(BUG_FILE))
})

for (const profile of PROFILES) {
  test(`o perfil ${profile} entrega os modelos de issue`, () => {
    const target = h.makeTarget()
    const result = h.run(h.repoRoot, target, '--profile', profile)

    assert.equal(result.status, 0, result.output)
    assert.equal(h.read(target, BUG_TARGET), readRepoFile(BUG_FILE))
    assert.equal(h.read(target, FEATURE_TARGET), readRepoFile(FEATURE_FILE))
  })
}

test('modelos novos são criados e registrados', () => {
  const target = h.makeTarget()
  const result = h.run(copyKit(), target)

  assert.match(result.stdout, /Criados:[\s\S]*\.github\/ISSUE_TEMPLATE\/bug\.md[\s\S]*\.github\/ISSUE_TEMPLATE\/feature\.md/)
  assert.ok(locked(target)[BUG_TARGET] && locked(target)[FEATURE_TARGET])
})

test('modelo próprio no mesmo caminho é mantido com aviso e o outro é entregue', () => {
  const target = h.makeTarget({ [BUG_TARGET]: 'meu bug\n' })
  const result = h.run(copyKit(), target)

  assert.equal(h.read(target, BUG_TARGET), 'meu bug\n')
  assert.match(result.stdout, /\.github\/ISSUE_TEMPLATE\/bug\.md: já existe um arquivo seu/)
  assert.equal(h.read(target, FEATURE_TARGET), readRepoFile(FEATURE_FILE))
})

test('--force sobrescreve o modelo do usuário', () => {
  const target = h.makeTarget({ [BUG_TARGET]: 'meu bug\n' })
  const result = h.run(copyKit(), target, '--force')

  assert.equal(h.read(target, BUG_TARGET), readRepoFile(BUG_FILE))
  assert.match(result.stdout, /Sobrescritos \(--force\):[\s\S]*\.github\/ISSUE_TEMPLATE\/bug\.md/)
})

test('modelo idêntico no mesmo caminho passa a ser acompanhado sem alteração', () => {
  const target = h.makeTarget({ [BUG_TARGET]: readRepoFile(BUG_FILE) })
  const result = h.run(copyKit(), target)

  assert.match(result.stdout, /Já em dia[\s\S]*\.github\/ISSUE_TEMPLATE\/bug\.md/)
  assert.ok(locked(target)[BUG_TARGET])
})

test('só o modelo alterado na fonte é atualizado', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  fs.appendFileSync(path.join(kit, BUG_FILE), '\nlinha nova\n')
  const result = h.run(kit, target)

  assert.match(h.read(target, BUG_TARGET), /linha nova/)
  assert.match(result.stdout, /Atualizados:\n {2}\.github\/ISSUE_TEMPLATE\/bug\.md\n(?!\s*\.github)/)
  assert.equal(h.read(target, FEATURE_TARGET), readRepoFile(FEATURE_FILE))
})

test('modelo editado pelo usuário é mantido com aviso de versão nova', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  fs.writeFileSync(path.join(target, BUG_TARGET), 'editado\n')
  fs.appendFileSync(path.join(kit, BUG_FILE), '\nlinha nova\n')
  const result = h.run(kit, target)

  assert.equal(h.read(target, BUG_TARGET), 'editado\n')
  assert.match(result.stdout, /\.github\/ISSUE_TEMPLATE\/bug\.md: você editou este arquivo; não mexi nele\. Há uma versão nova/)
})

test('item dos modelos retirado do catálogo e intocado é removido sem tirar a pasta do GitHub', () => {
  const kit = copyKit()
  const target = h.makeTarget({ '.github/workflows/ci.yml': 'ci\n' })
  h.run(kit, target)
  dropItem(kit, 'issue-templates')
  const result = h.run(kit, target)

  assert.equal(h.exists(target, FOLDER_TARGET), false)
  assert.match(result.stdout, /Removidos:[\s\S]*\.github\/ISSUE_TEMPLATE\/bug\.md/)
  assert.ok(h.exists(target, '.github/CONTRIBUTING.md'))
  assert.ok(h.exists(target, '.github/pull_request_template.md'))
  assert.equal(h.read(target, '.github/workflows/ci.yml'), 'ci\n')
})

test('item retirado com arquivo do usuário na pasta de modelos preserva a pasta e o arquivo', () => {
  const kit = copyKit()
  const target = h.makeTarget({ [`${FOLDER_TARGET}/config.yml`]: 'config\n' })
  h.run(kit, target)
  dropItem(kit, 'issue-templates')
  h.run(kit, target)

  assert.equal(h.read(target, `${FOLDER_TARGET}/config.yml`), 'config\n')
  assert.equal(h.exists(target, BUG_TARGET), false)
})

test('item retirado e modelo editado pelo usuário é mantido com aviso', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  fs.writeFileSync(path.join(target, BUG_TARGET), 'editado\n')
  dropItem(kit, 'issue-templates')
  const result = h.run(kit, target)

  assert.equal(h.read(target, BUG_TARGET), 'editado\n')
  assert.match(result.stdout, /\.github\/ISSUE_TEMPLATE\/bug\.md: saiu do claude-kit, mas você editou este arquivo; não removi/)
  assert.equal(h.exists(target, FEATURE_TARGET), false)
})

test('modelo com outro nome, config.yml e automações ficam intocados e sem aviso, com e sem --force', () => {
  const files = {
    [`${FOLDER_TARGET}/meu-modelo.md`]: 'meu\n',
    [`${FOLDER_TARGET}/config.yml`]: 'config\n',
    '.github/workflows/ci.yml': 'ci\n'
  }
  const kit = copyKit()
  const target = h.makeTarget(files)

  for (const extra of [[], ['--force']]) {
    const result = h.run(kit, target, ...extra)
    assert.equal(result.status, 0, result.output)
    assert.doesNotMatch(result.stdout, /Avisos/)
    for (const [rel, content] of Object.entries(files)) assert.equal(h.read(target, rel), content)
  }
})

test('segunda execução sem mudanças não altera nada', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  const before = h.snapshot(target)
  const result = h.run(kit, target)

  assert.match(result.stdout, /Tudo em dia, nada mudou\./)
  assert.equal(h.snapshot(target), before)
})
