const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

afterEach(h.cleanup)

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

  assert.ok(expectedHeadings(rule).length > 0)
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

const TEMPLATE_TARGET = '.github/pull_request_template.md'
const CONTRIBUTING_TARGET = '.github/CONTRIBUTING.md'
const LOCK = '.claude/claude-kit.lock.json'
const PROFILES = ['default', 'frontend', 'backend', 'tooling']
const COPIED = ['bin', 'catalog.json', 'agents', 'rules', 'skills', 'stacks', 'templates', 'profiles', 'package.json']

function copyKit() {
  const kit = h.tempDir('kit')
  for (const rel of COPIED) fs.cpSync(path.join(h.repoRoot, rel), path.join(kit, rel), { recursive: true })
  return kit
}

function dropTemplateItem(kit) {
  const file = path.join(kit, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'))
  delete catalog.github['pull-request-template']
  fs.writeFileSync(file, JSON.stringify(catalog, null, 2))
  for (const name of PROFILES) {
    const profileFile = path.join(kit, 'profiles', `${name}.json`)
    const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'))
    profile.github = profile.github.filter((item) => item !== 'pull-request-template')
    fs.writeFileSync(profileFile, JSON.stringify(profile, null, 2))
  }
}

function locked(target) {
  return JSON.parse(h.read(target, LOCK)).files
}

test('o item do modelo aponta para o arquivo-fonte com destino e alcance corretos', () => {
  const { github } = JSON.parse(readRepoFile('catalog.json'))

  assert.equal(github['pull-request-template'].path, 'templates/pull-request.md')
  assert.equal(github['pull-request-template'].target, TEMPLATE_TARGET)
  assert.deepEqual(github['pull-request-template'].applies, ['all'])
})

test('a sincronização sem perfil entrega o modelo de pull request igual à fonte', () => {
  const target = h.makeTarget()
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, TEMPLATE_TARGET), readRepoFile(templateFile))
})

test('a sincronização em projeto React também entrega o modelo de pull request', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { react: '^19.0.0' } }) })
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, TEMPLATE_TARGET), readRepoFile(templateFile))
})

for (const profile of PROFILES) {
  test(`o perfil ${profile} entrega o modelo de pull request`, () => {
    const target = h.makeTarget()
    const result = h.run(h.repoRoot, target, '--profile', profile)

    assert.equal(result.status, 0, result.output)
    assert.equal(h.read(target, TEMPLATE_TARGET), readRepoFile(templateFile))
  })
}

test('modelo novo é criado e registrado', () => {
  const target = h.makeTarget()
  const result = h.run(copyKit(), target)

  assert.match(result.stdout, /Criados:[\s\S]*\.github\/pull_request_template\.md/)
  assert.ok(locked(target)[TEMPLATE_TARGET])
})

test('modelo próprio do usuário no mesmo caminho é mantido com aviso', () => {
  const target = h.makeTarget({ [TEMPLATE_TARGET]: 'meu modelo\n' })
  const result = h.run(copyKit(), target)

  assert.equal(h.read(target, TEMPLATE_TARGET), 'meu modelo\n')
  assert.match(result.stdout, /\.github\/pull_request_template\.md: já existe um arquivo seu/)
})

test('--force sobrescreve o modelo do usuário', () => {
  const target = h.makeTarget({ [TEMPLATE_TARGET]: 'meu modelo\n' })
  const result = h.run(copyKit(), target, '--force')

  assert.equal(h.read(target, TEMPLATE_TARGET), readRepoFile(templateFile))
  assert.match(result.stdout, /Sobrescritos \(--force\):[\s\S]*\.github\/pull_request_template\.md/)
})

test('modelo idêntico no mesmo caminho passa a ser acompanhado sem alteração', () => {
  const target = h.makeTarget({ [TEMPLATE_TARGET]: readRepoFile(templateFile) })
  const result = h.run(copyKit(), target)

  assert.match(result.stdout, /Já em dia[\s\S]*\.github\/pull_request_template\.md/)
  assert.ok(locked(target)[TEMPLATE_TARGET])
})

test('modelo intocado é atualizado quando a fonte muda', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  fs.appendFileSync(path.join(kit, templateFile), '\nlinha nova\n')
  const result = h.run(kit, target)

  assert.match(h.read(target, TEMPLATE_TARGET), /linha nova/)
  assert.match(result.stdout, /Atualizados:[\s\S]*\.github\/pull_request_template\.md/)
})

test('modelo editado pelo usuário é mantido com aviso de versão nova', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  fs.writeFileSync(path.join(target, TEMPLATE_TARGET), 'editado\n')
  fs.appendFileSync(path.join(kit, templateFile), '\nlinha nova\n')
  const result = h.run(kit, target)

  assert.equal(h.read(target, TEMPLATE_TARGET), 'editado\n')
  assert.match(result.stdout, /\.github\/pull_request_template\.md: você editou este arquivo; não mexi nele\. Há uma versão nova/)
})

test('item do modelo retirado do catálogo e intocado é removido sem tirar o arquivo de contribuição', () => {
  const kit = copyKit()
  const target = h.makeTarget({ '.github/workflows/ci.yml': 'ci\n' })
  h.run(kit, target)
  dropTemplateItem(kit)
  const result = h.run(kit, target)

  assert.equal(h.exists(target, TEMPLATE_TARGET), false)
  assert.match(result.stdout, /Removidos:[\s\S]*\.github\/pull_request_template\.md/)
  assert.ok(h.exists(target, CONTRIBUTING_TARGET))
  assert.equal(h.read(target, '.github/workflows/ci.yml'), 'ci\n')
})

test('item do modelo retirado do catálogo e editado pelo usuário é mantido com aviso', () => {
  const kit = copyKit()
  const target = h.makeTarget()
  h.run(kit, target)
  fs.writeFileSync(path.join(target, TEMPLATE_TARGET), 'editado\n')
  dropTemplateItem(kit)
  const result = h.run(kit, target)

  assert.equal(h.read(target, TEMPLATE_TARGET), 'editado\n')
  assert.match(result.stdout, /\.github\/pull_request_template\.md: saiu do claude-kit, mas você editou este arquivo; não removi/)
})

test('a pasta de vários modelos e as automações do GitHub ficam intocadas, sem aviso, com ou sem --force', () => {
  const files = {
    '.github/PULL_REQUEST_TEMPLATE/outro.md': 'outro\n',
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

test('o catálogo real não cria o modelo de pull request quando o projeto tem o seu na pasta de documentação, em maiúsculas', () => {
  const target = h.makeTarget({ 'docs/PULL_REQUEST_TEMPLATE.md': 'docs\n' })
  const result = h.run(copyKit(), target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.exists(target, TEMPLATE_TARGET), false)
  assert.equal(locked(target)[TEMPLATE_TARGET], undefined)
  assert.match(result.stdout, /docs\/PULL_REQUEST_TEMPLATE\.md: o projeto já tem este arquivo/)
  assert.ok(h.exists(target, CONTRIBUTING_TARGET))
  assert.ok(h.exists(target, '.github/ISSUE_TEMPLATE/bug.md'))
  assert.equal(h.read(target, 'docs/PULL_REQUEST_TEMPLATE.md'), 'docs\n')
})

test('o catálogo real também reconhece o modelo de pull request em texto puro na raiz', () => {
  const target = h.makeTarget({ 'pull_request_template.txt': 'raiz\n' })
  h.run(copyKit(), target)

  assert.equal(h.exists(target, TEMPLATE_TARGET), false)
})

test('com --force o modelo do kit é criado e os do projeto ficam intactos', () => {
  const files = { 'pull_request_template.md': 'raiz\n', 'docs/pull_request_template.md': 'docs\n' }
  const target = h.makeTarget(files)
  const result = h.run(copyKit(), target, '--force')

  assert.equal(h.read(target, TEMPLATE_TARGET), readRepoFile(templateFile))
  assert.match(result.stdout, /passa na frente de pull_request_template\.md/)
  for (const [rel, content] of Object.entries(files)) assert.equal(h.read(target, rel), content)
})

test('modelo em maiúsculas do usuário é mantido com aviso, e com --force recebe o modelo do kit sem mudar de nome', () => {
  const upperCaseTemplate = '.github/PULL_REQUEST_TEMPLATE.md'
  const kit = copyKit()
  const target = h.makeTarget({ [upperCaseTemplate]: 'maiúsculas\n' })
  const templateNames = () => fs.readdirSync(path.join(target, '.github')).filter((name) => name.toLowerCase() === 'pull_request_template.md')

  const kept = h.run(kit, target)
  assert.equal(kept.status, 0, kept.output)
  assert.match(kept.stdout, /PULL_REQUEST_TEMPLATE\.md \(no claude-kit: \.github\/pull_request_template\.md\): já existe um arquivo seu/)
  assert.equal(h.read(target, upperCaseTemplate), 'maiúsculas\n')
  assert.deepEqual(templateNames(), ['PULL_REQUEST_TEMPLATE.md'])

  const forced = h.run(kit, target, '--force')
  assert.equal(forced.status, 0, forced.output)
  assert.equal(h.read(target, upperCaseTemplate), readRepoFile(templateFile))
  assert.deepEqual(templateNames(), ['PULL_REQUEST_TEMPLATE.md'])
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

test('o catálogo real reconhece o modelo de pull request sem extensão na raiz e em docs', () => {
  for (const rel of ['pull_request_template', 'PULL_REQUEST_TEMPLATE', 'docs/pull_request_template', 'docs/Pull_Request_Template']) {
    const target = h.makeTarget({ [rel]: 'meu\n' })
    const result = h.run(h.repoRoot, target)

    assert.equal(h.exists(target, '.github/pull_request_template.md'), false, rel)
    assert.match(result.stdout, new RegExp(`${rel}: o projeto já tem este arquivo`), rel)
  }
})

test('a pasta de vários modelos sem extensão no nome não conta como o modelo do projeto', () => {
  const target = h.makeTarget({ 'docs/PULL_REQUEST_TEMPLATE/um.md': 'um\n' })
  h.run(h.repoRoot, target)

  assert.ok(h.exists(target, '.github/pull_request_template.md'))
})

for (const rel of ['pull_request_template.md', 'docs/pull_request_template.md', 'pull_request_template', 'docs/pull_request_template', 'pull_request_template.txt', 'docs/pull_request_template.txt']) {
  test(`o catálogo real não cria o modelo de pull request quando o projeto tem ${rel}`, () => {
    const target = h.makeTarget({ [rel]: 'meu\n' })
    const result = h.run(h.repoRoot, target)

    assert.equal(result.status, 0, result.output)
    assert.equal(h.exists(target, '.github/pull_request_template.md'), false)
    assert.equal(h.read(target, rel), 'meu\n')
  })
}
