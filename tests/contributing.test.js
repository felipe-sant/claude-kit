const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

afterEach(h.cleanup)

const CONTRIBUTING = '.github/CONTRIBUTING.md'
const RULE = '.claude/rules/commit-standard.md'
const PROFILES = ['default', 'frontend', 'backend', 'tooling']

function catalog() {
  return JSON.parse(fs.readFileSync(path.join(h.repoRoot, 'catalog.json'), 'utf8'))
}

test('o item do arquivo de contribuição aponta para a mesma fonte da regra de commit', () => {
  const { github, rules } = catalog()

  assert.equal(github.contributing.path, rules['commit-standard'].path)
  assert.equal(github.contributing.target, CONTRIBUTING)
  assert.deepEqual(github.contributing.applies, ['all'])
})

test('a fonte da regra de commit começa com o título e sem cabeçalho', () => {
  const source = fs.readFileSync(path.join(h.repoRoot, 'rules', 'commit-standard.md'), 'utf8')

  assert.match(source, /^# /)
})

test('a sincronização sem perfil entrega o arquivo de contribuição igual à regra de commit', () => {
  const target = h.makeTarget()
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, CONTRIBUTING), h.read(target, RULE))
})

test('a sincronização em projeto React também entrega o arquivo de contribuição', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { react: '^19.0.0' } }) })
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, CONTRIBUTING), h.read(target, RULE))
})

for (const profile of PROFILES) {
  test(`o perfil ${profile} entrega o arquivo de contribuição`, () => {
    const target = h.makeTarget()
    const result = h.run(h.repoRoot, target, '--profile', profile)

    assert.equal(result.status, 0, result.output)
    assert.equal(h.read(target, CONTRIBUTING), h.read(target, RULE))
  })
}

test('o catálogo real não cria o arquivo de contribuição quando o projeto tem o seu na raiz', () => {
  const target = h.makeTarget({ 'CONTRIBUTING.md': 'raiz\n' })
  const result = h.run(h.repoRoot, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.exists(target, CONTRIBUTING), false)
  assert.match(result.stdout, /CONTRIBUTING\.md: o projeto já tem este arquivo/)
  assert.ok(h.exists(target, '.github/pull_request_template.md'))
  assert.ok(h.exists(target, '.github/ISSUE_TEMPLATE/bug.md'))
  assert.equal(h.read(target, 'CONTRIBUTING.md'), 'raiz\n')
})

test('o catálogo real reconhece os nomes sem extensão e em texto puro, sem diferenciar maiúsculas', () => {
  for (const rel of ['docs/Contributing', 'CONTRIBUTING.txt', 'contributing.md']) {
    const target = h.makeTarget({ [rel]: 'meu\n' })
    h.run(h.repoRoot, target)

    assert.equal(h.exists(target, CONTRIBUTING), false, rel)
  }
})

test('com --force o arquivo do kit é criado e o do projeto fica intacto', () => {
  const target = h.makeTarget({ 'CONTRIBUTING.md': 'raiz\n' })
  h.run(h.repoRoot, target, '--force')

  assert.equal(h.read(target, CONTRIBUTING), h.read(target, RULE))
  assert.equal(h.read(target, 'CONTRIBUTING.md'), 'raiz\n')
})

test('o catálogo e os perfis do claude-kit passam na checagem', () => {
  const result = h.run(h.repoRoot, null, '--check')

  assert.equal(result.status, 0, result.output)
})

test('o catálogo real reconhece o arquivo de contribuição em reStructuredText na raiz e em docs', () => {
  for (const rel of ['CONTRIBUTING.rst', 'docs/contributing.rst']) {
    const target = h.makeTarget({ [rel]: 'meu\n' })
    const result = h.run(h.repoRoot, target)

    assert.equal(h.exists(target, CONTRIBUTING), false, rel)
    assert.match(result.stdout, new RegExp(`${rel}: o projeto já tem este arquivo`), rel)
  }
})

for (const rel of ['CONTRIBUTING.md', 'docs/CONTRIBUTING.md', 'CONTRIBUTING', 'docs/CONTRIBUTING', 'CONTRIBUTING.txt', 'docs/CONTRIBUTING.txt', 'CONTRIBUTING.rst', 'docs/CONTRIBUTING.rst']) {
  test(`o catálogo real não cria o arquivo de contribuição quando o projeto tem ${rel}`, () => {
    const target = h.makeTarget({ [rel]: 'meu\n' })
    const result = h.run(h.repoRoot, target)

    assert.equal(result.status, 0, result.output)
    assert.equal(h.exists(target, '.github/CONTRIBUTING.md'), false)
    assert.equal(h.read(target, rel), 'meu\n')
  })
}
