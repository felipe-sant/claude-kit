const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

afterEach(h.cleanup)

const CONTRIBUTING = '.github/CONTRIBUTING.md'
const LOCK = '.claude/claude-kit.lock.json'

function contributingCore(content = '# Contribuir\n') {
  return h.makeCore({
    items: [{ group: 'github', name: 'contributing', target: CONTRIBUTING, files: content }],
    profiles: { manual: { github: ['contributing'] }, vazio: { agents: [] } }
  })
}

function templatesCore() {
  return h.makeCore({
    items: [{ group: 'github', name: 'modelos', target: '.github/ISSUE_TEMPLATE', files: { 'bug.md': 'bug\n', 'feature.md': 'feature\n' } }],
    profiles: { manual: { github: ['modelos'] }, vazio: { agents: [] } }
  })
}

function lockedFiles(target) {
  return JSON.parse(h.read(target, LOCK)).files
}

test('item do grupo github é criado no destino do catálogo e registrado', () => {
  const core = contributingCore('# Contribuir\n')
  const target = h.makeTarget()
  const result = h.run(core, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
  assert.match(result.stdout, /Criados:[\s\S]*\.github\/CONTRIBUTING\.md/)
  assert.ok(lockedFiles(target)[CONTRIBUTING])
})

test('perfil manual com a lista github entrega o item', () => {
  const core = contributingCore()
  const target = h.makeTarget()
  const result = h.run(core, target, '--profile', 'manual')

  assert.equal(result.status, 0, result.output)
  assert.ok(h.exists(target, CONTRIBUTING))
})

test('perfil sem a lista github não entrega o item', () => {
  const core = contributingCore()
  const target = h.makeTarget()
  const result = h.run(core, target, '--profile', 'vazio')

  assert.equal(result.status, 0, result.output)
  assert.equal(h.exists(target, CONTRIBUTING), false)
})

test('arquivo do usuário no mesmo caminho é mantido com aviso', () => {
  const core = contributingCore()
  const target = h.makeTarget({ [CONTRIBUTING]: 'meu arquivo\n' })
  const result = h.run(core, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, CONTRIBUTING), 'meu arquivo\n')
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: já existe um arquivo seu/)
  assert.equal(h.exists(target, LOCK) && lockedFiles(target)[CONTRIBUTING] !== undefined, false)
})

test('--force sobrescreve o arquivo do usuário e o lista como sobrescrito', () => {
  const core = contributingCore()
  const target = h.makeTarget({ [CONTRIBUTING]: 'meu arquivo\n' })
  const result = h.run(core, target, '--force')

  assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
  assert.match(result.stdout, /Sobrescritos \(--force\):[\s\S]*\.github\/CONTRIBUTING\.md/)
  assert.ok(lockedFiles(target)[CONTRIBUTING])
})

test('arquivo idêntico no mesmo caminho passa a ser acompanhado sem alteração', () => {
  const core = contributingCore()
  const target = h.makeTarget({ [CONTRIBUTING]: '# Contribuir\n' })
  const result = h.run(core, target)

  assert.match(result.stdout, /Já em dia[\s\S]*\.github\/CONTRIBUTING\.md/)
  assert.ok(lockedFiles(target)[CONTRIBUTING])
})

test('arquivo entregue e não editado é atualizado quando a fonte muda', () => {
  const core = contributingCore('v1\n')
  const target = h.makeTarget()
  h.run(core, target)
  h.setContent(core, 'github/contributing.md', 'v2\n')
  const result = h.run(core, target)

  assert.equal(h.read(target, CONTRIBUTING), 'v2\n')
  assert.match(result.stdout, /Atualizados:[\s\S]*\.github\/CONTRIBUTING\.md/)
})

test('arquivo entregue e editado pelo usuário é mantido com aviso de versão nova', () => {
  const core = contributingCore('v1\n')
  const target = h.makeTarget()
  h.run(core, target)
  fs.writeFileSync(path.join(target, CONTRIBUTING), 'editado\n')
  h.setContent(core, 'github/contributing.md', 'v2\n')
  const result = h.run(core, target)

  assert.equal(h.read(target, CONTRIBUTING), 'editado\n')
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: você editou este arquivo; não mexi nele\. Há uma versão nova/)
})

test('item retirado do catálogo e sem alteração é removido sem apagar a pasta .github', () => {
  const core = contributingCore()
  const target = h.makeTarget()
  h.run(core, target)
  h.removeItem(core, 'github', 'contributing')
  const result = h.run(core, target)

  assert.equal(h.exists(target, CONTRIBUTING), false)
  assert.match(result.stdout, /Removidos:[\s\S]*\.github\/CONTRIBUTING\.md/)
  assert.ok(h.exists(target, '.github'))
})

test('item retirado do catálogo e editado pelo usuário é mantido com aviso', () => {
  const core = contributingCore()
  const target = h.makeTarget()
  h.run(core, target)
  fs.writeFileSync(path.join(target, CONTRIBUTING), 'editado\n')
  h.removeItem(core, 'github', 'contributing')
  const result = h.run(core, target)

  assert.equal(h.read(target, CONTRIBUTING), 'editado\n')
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: saiu do claude-kit, mas você editou este arquivo; não removi/)
})

test('remover o item preserva os outros arquivos do usuário na pasta .github', () => {
  const core = contributingCore()
  const target = h.makeTarget({ '.github/workflows/ci.yml': 'ci\n', '.github/CODEOWNERS': 'dono\n' })
  h.run(core, target)
  h.removeItem(core, 'github', 'contributing')
  h.run(core, target)

  assert.equal(h.read(target, '.github/workflows/ci.yml'), 'ci\n')
  assert.equal(h.read(target, '.github/CODEOWNERS'), 'dono\n')
})

const ALTERNATIVES = ['CONTRIBUTING.md', 'CONTRIBUTING', 'docs/CONTRIBUTING.md', 'docs/CONTRIBUTING']

function guardedCore(content = '# Contribuir\n') {
  return h.makeCore({
    items: [{ group: 'github', name: 'contributing', target: CONTRIBUTING, alternatives: ALTERNATIVES, files: content }],
    profiles: { manual: { github: ['contributing'] }, vazio: { agents: [] } }
  })
}

test('arquivo de contribuição do projeto na raiz impede a criação do do kit e gera aviso', () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'CONTRIBUTING.md': 'raiz\n' })
  const result = h.run(core, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.exists(target, CONTRIBUTING), false)
  assert.equal(h.exists(target, LOCK) && lockedFiles(target)[CONTRIBUTING] !== undefined, false)
  assert.doesNotMatch(result.stdout, /Criados:[\s\S]*CONTRIBUTING/)
  assert.match(result.stdout, /CONTRIBUTING\.md: o projeto já tem este arquivo/)
  assert.match(result.stdout, /--force/)
  assert.match(result.stdout, /sobrescreve/)
  assert.equal(h.read(target, 'CONTRIBUTING.md'), 'raiz\n')
})

test('arquivo de contribuição só na pasta de documentação também impede a criação', () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'docs/CONTRIBUTING.md': 'docs\n' })
  const result = h.run(core, target)

  assert.equal(h.exists(target, CONTRIBUTING), false)
  assert.match(result.stdout, /docs\/CONTRIBUTING\.md: o projeto já tem este arquivo/)
})

test('nome com maiúsculas trocadas na pasta de documentação também impede a criação', () => {
  for (const name of ['contributing.md', 'Contributing.md', 'Contributing']) {
    const core = guardedCore()
    const target = h.makeTarget({ [`docs/${name}`]: 'docs\n' })
    const result = h.run(core, target)

    assert.equal(h.exists(target, CONTRIBUTING), false, name)
    assert.match(result.stdout, new RegExp(`docs/${name}: o projeto já tem este arquivo`), name)
  }
})

test('nome com maiúsculas trocadas na raiz impede a criação', () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'contributing.md': 'raiz\n' })
  h.run(core, target)

  assert.equal(h.exists(target, CONTRIBUTING), false)
})

test('--force cria o arquivo do kit mesmo com o do projeto, que fica intacto, e avisa que o do kit passa na frente', () => {
  const core = guardedCore()
  const files = { 'CONTRIBUTING.md': 'raiz\n', 'docs/CONTRIBUTING.md': 'docs\n' }
  const target = h.makeTarget(files)
  const result = h.run(core, target, '--force')

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
  assert.match(result.stdout, /Criados:[\s\S]*\.github\/CONTRIBUTING\.md/)
  assert.ok(lockedFiles(target)[CONTRIBUTING])
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: passa na frente de CONTRIBUTING\.md/)
  for (const [rel, content] of Object.entries(files)) assert.equal(h.read(target, rel), content)
})

test('arquivo do kit já instalado e intocado mais o do projeto ficam os dois, com aviso a cada sincronização', () => {
  const core = guardedCore()
  const target = h.makeTarget()
  h.run(core, target)
  fs.writeFileSync(path.join(target, 'CONTRIBUTING.md'), 'raiz\n')

  for (let round = 0; round < 2; round++) {
    const result = h.run(core, target)
    assert.equal(result.status, 0, result.output)
    assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
    assert.equal(h.read(target, 'CONTRIBUTING.md'), 'raiz\n')
    assert.ok(lockedFiles(target)[CONTRIBUTING])
    assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: passa na frente de CONTRIBUTING\.md/)
    assert.doesNotMatch(result.stdout, /Removidos/)
  }
})

test('arquivo igual ao do kit ainda fora do registro, mais o do projeto, também avisa na primeira sincronização', () => {
  const core = guardedCore()
  const target = h.makeTarget({ [CONTRIBUTING]: '# Contribuir\n', 'CONTRIBUTING.md': 'raiz\n' })
  const result = h.run(core, target)

  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: passa na frente de CONTRIBUTING\.md/)
  assert.equal(h.read(target, 'CONTRIBUTING.md'), 'raiz\n')
})

test('arquivo do kit já instalado e editado mais o do projeto ficam os dois com aviso', () => {
  const core = guardedCore()
  const target = h.makeTarget()
  h.run(core, target)
  fs.writeFileSync(path.join(target, CONTRIBUTING), 'editado\n')
  fs.writeFileSync(path.join(target, 'CONTRIBUTING.md'), 'raiz\n')
  const result = h.run(core, target)

  assert.equal(h.read(target, CONTRIBUTING), 'editado\n')
  assert.match(result.stdout, /passa na frente de CONTRIBUTING\.md/)
})

test('segunda execução sem mudança, com o arquivo do kit não criado, não altera nada e repete o aviso', () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'CONTRIBUTING.md': 'raiz\n' })
  h.run(core, target)
  const before = h.snapshot(target)
  const result = h.run(core, target)

  assert.equal(h.snapshot(target), before)
  assert.match(result.stdout, /o projeto já tem este arquivo/)
})

test('pasta com o nome do arquivo e nome só parecido não impedem a criação', () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'CONTRIBUTING.md/nota.txt': 'x\n', 'docs/CONTRIBUTING-old.md': 'velho\n' })
  const result = h.run(core, target)

  assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
  assert.doesNotMatch(result.stdout, /o projeto já tem este arquivo|passa na frente/)
})

test('arquivo do usuário no mesmo caminho do GitHub mais o da raiz mantém o comportamento de hoje', () => {
  const core = guardedCore()
  const target = h.makeTarget({ [CONTRIBUTING]: 'meu\n', 'CONTRIBUTING.md': 'raiz\n' })
  const result = h.run(core, target)

  assert.equal(h.read(target, CONTRIBUTING), 'meu\n')
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: já existe um arquivo seu/)
  assert.doesNotMatch(result.stdout, /passa na frente|o projeto já tem este arquivo/)

  const forced = h.run(core, target, '--force')
  assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
  assert.match(forced.stdout, /Sobrescritos[^\n]*:[\s\S]*\.github\/CONTRIBUTING\.md/)
  assert.equal(h.read(target, 'CONTRIBUTING.md'), 'raiz\n')
})

test('item sem lista de lugares e outros arquivos do GitHub ficam como hoje, com ou sem --force', () => {
  const core = contributingCore()
  const files = { 'CONTRIBUTING.md': 'raiz\n', 'docs/CONTRIBUTING.md': 'docs\n', '.github/workflows/ci.yml': 'ci\n' }
  const target = h.makeTarget(files)

  for (const extra of [[], ['--force']]) {
    const result = h.run(core, target, ...extra)
    assert.equal(result.status, 0, result.output)
    assert.doesNotMatch(result.stdout, /Avisos/)
    for (const [rel, content] of Object.entries(files)) assert.equal(h.read(target, rel), content)
  }
})

test('segunda execução sem mudanças não altera nada', () => {
  const core = contributingCore()
  const target = h.makeTarget({ '.github/workflows/ci.yml': 'ci\n' })
  h.run(core, target)
  const before = h.snapshot(target)
  const result = h.run(core, target)

  assert.match(result.stdout, /Tudo em dia, nada mudou\./)
  assert.equal(h.snapshot(target), before)
})

test('item de pasta é entregue arquivo por arquivo e removido com as subpastas vazias, sem tirar a .github', () => {
  const core = templatesCore()
  const target = h.makeTarget()
  h.run(core, target)

  assert.equal(h.read(target, '.github/ISSUE_TEMPLATE/bug.md'), 'bug\n')
  assert.equal(h.read(target, '.github/ISSUE_TEMPLATE/feature.md'), 'feature\n')

  h.removeItem(core, 'github', 'modelos')
  h.run(core, target)

  assert.equal(h.exists(target, '.github/ISSUE_TEMPLATE'), false)
  assert.ok(h.exists(target, '.github'))
})

test('subpasta entregue com arquivo do usuário ou editado continua existindo ao retirar o item', () => {
  const core = templatesCore()
  const target = h.makeTarget()
  h.run(core, target)
  fs.writeFileSync(path.join(target, '.github/ISSUE_TEMPLATE/bug.md'), 'editado\n')
  fs.writeFileSync(path.join(target, '.github/ISSUE_TEMPLATE/meu.md'), 'meu\n')
  h.removeItem(core, 'github', 'modelos')
  h.run(core, target)

  assert.equal(h.read(target, '.github/ISSUE_TEMPLATE/bug.md'), 'editado\n')
  assert.equal(h.read(target, '.github/ISSUE_TEMPLATE/meu.md'), 'meu\n')
  assert.equal(h.exists(target, '.github/ISSUE_TEMPLATE/feature.md'), false)
})

test('retirar uma skill continua removendo a pasta vazia dentro de .claude sem tocar a .claude', () => {
  const core = h.makeCore({ items: [{ group: 'skills', name: 'x', files: { 'SKILL.md': 'x\n' } }] })
  const target = h.makeTarget()
  h.run(core, target)
  h.removeItem(core, 'skills', 'x')
  h.run(core, target)

  assert.equal(h.exists(target, '.claude/skills/x'), false)
  assert.ok(h.exists(target, '.claude'))
})

function checkWith(github, profiles = {}) {
  const core = h.makeCore({ items: [], profiles })
  const catalogFile = path.join(core, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'))
  catalog.github = github
  fs.writeFileSync(catalogFile, JSON.stringify(catalog))
  h.write(path.join(core, 'github/a.md'), 'a\n')
  return h.run(core, null, '--check')
}

const validItem = { path: 'github/a.md', target: '.github/A.md', applies: ['all'], description: 'a' }

test('--check aprova item github válido', () => {
  const result = checkWith({ a: validItem })

  assert.equal(result.status, 0, result.output)
})

test('--check aprova item github com lista de lugares válida', () => {
  const result = checkWith({ a: { ...validItem, alternatives: ['CONTRIBUTING.md', 'docs/CONTRIBUTING.md'] } })

  assert.equal(result.status, 0, result.output)
})

test('--check reprova lista de lugares do GitHub que não é lista de textos', () => {
  for (const alternatives of ['CONTRIBUTING.md', [], ['ok.md', 3], [''], { a: 1 }]) {
    const result = checkWith({ a: { ...validItem, alternatives } })

    assert.equal(result.status, 1, JSON.stringify(alternatives))
    assert.match(result.stderr, /github\/a: "alternatives" deve ser uma lista de caminhos/)
  }
})

test('--check reprova lista de lugares do GitHub com caminho absoluto', () => {
  const result = checkWith({ a: { ...validItem, alternatives: ['/etc/CONTRIBUTING.md'] } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "alternatives" tem caminho absoluto \(\/etc\/CONTRIBUTING\.md\)/)
})

test('--check reprova lista de lugares do GitHub com caminho que sai da pasta do repositório', () => {
  const result = checkWith({ a: { ...validItem, alternatives: ['../CONTRIBUTING.md'] } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "alternatives" tem caminho que sai da pasta do repositório/)
})

test('--check reprova lista de lugares do GitHub com caminho dentro de .github', () => {
  const result = checkWith({ a: { ...validItem, alternatives: ['.github/CONTRIBUTING.md'] } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "alternatives" não pode ter caminho dentro de \.github\//)
})

test('a entrega recusa lista de lugares do GitHub inválida e não copia nada', () => {
  const core = h.makeCore({
    items: [{ group: 'github', name: 'contributing', target: CONTRIBUTING, alternatives: ['/etc/x'], files: '# Contribuir\n' }]
  })
  const target = h.makeTarget()
  const result = h.run(core, target)

  assert.equal(result.status, 1)
  assert.equal(h.exists(target, CONTRIBUTING), false)
})

test('--check reprova item github sem destino', () => {
  const semDestino = { ...validItem }
  delete semDestino.target
  const result = checkWith({ a: semDestino })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: falta "target"/)
})

test('--check reprova item github com destino fora da pasta do GitHub', () => {
  const result = checkWith({ a: { ...validItem, target: 'docs/A.md' } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "target" deve ficar dentro de \.github\//)
})

test('--check reprova item github com destino absoluto', () => {
  const result = checkWith({ a: { ...validItem, target: '/etc/A.md' } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "target" deve ficar dentro de \.github\//)
})

test('--check reprova item github com destino que sai da pasta do repositório', () => {
  const result = checkWith({ a: { ...validItem, target: '.github/../../A.md' } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "target" deve ficar dentro de \.github\//)
})

test('--check reprova dois itens github com o mesmo destino', () => {
  const result = checkWith({ a: validItem, b: { ...validItem } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/b: "target" repetido/)
})

test('--check reprova perfil que cita item github inexistente', () => {
  const result = checkWith({ a: validItem }, { manual: { github: ['nao-existe'] } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /perfil manual\.json: github\/nao-existe não está no catalog\.json/)
})

test('--check reprova destino que é só a pasta .github', () => {
  const result = checkWith({ a: { ...validItem, target: '.github/' } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "target" deve ficar dentro de \.github\//)
})

test('--check reprova item github cujo destino fica dentro do destino de outro item', () => {
  const result = checkWith({ a: { ...validItem, target: '.github/ISSUE_TEMPLATE' }, b: { ...validItem, target: '.github/ISSUE_TEMPLATE/bug.md' } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/b: "target" sobrepõe github\/a/)
})

test('a entrega recusa destino fora da pasta do GitHub e não copia nada', () => {
  const core = h.makeCore({ items: [{ group: 'github', name: 'a', target: '../fora-github-test.md', files: 'a\n' }] })
  const sandbox = h.tempDir('sandbox')
  const target = path.join(sandbox, 'repo')
  fs.mkdirSync(target)
  const result = h.run(core, target)

  assert.equal(result.status, 1)
  assert.match(result.output, /github\/a: "target" deve ficar dentro de \.github\//)
  assert.equal(fs.existsSync(path.join(sandbox, 'fora-github-test.md')), false)
})

function overlapCore(secondTarget = '.github/ISSUE_TEMPLATE/bug.md') {
  return h.makeCore({
    items: [
      { group: 'github', name: 'pasta', target: '.github/ISSUE_TEMPLATE', files: { 'bug.md': 'bug\n' } },
      { group: 'github', name: 'arquivo', target: secondTarget, files: 'outro\n' }
    ],
    profiles: { ambos: { github: ['pasta', 'arquivo'] }, so_pasta: { github: ['pasta'] } }
  })
}

test('itens do GitHub com um destino dentro do outro param a sincronização sem copiar nada', () => {
  const core = overlapCore()
  const target = h.makeTarget({ '.github/workflows/ci.yml': 'ci\n' })
  const before = h.snapshot(target)
  const result = h.run(core, target, '--profile', 'ambos')

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/arquivo: "target" sobrepõe github\/pasta/)
  assert.match(result.stderr, /nada foi copiado/)
  assert.equal(h.snapshot(target), before)
})

test('itens do GitHub com o mesmo destino param a sincronização sem copiar nada', () => {
  const core = overlapCore('.github/ISSUE_TEMPLATE')
  const target = h.makeTarget()
  const result = h.run(core, target, '--profile', 'ambos')

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/arquivo: "target" repetido/)
  assert.equal(h.exists(target, '.github'), false)
})

test('a sobreposição não mexe em arquivos já entregues nem no registro anterior', () => {
  const core = overlapCore()
  const target = h.makeTarget()
  h.run(core, target, '--profile', 'so_pasta')
  const before = h.snapshot(target)
  const result = h.run(core, target, '--profile', 'ambos')

  assert.equal(result.status, 1)
  assert.equal(h.snapshot(target), before)
})

test('perfil que escolhe só um dos itens sobrepostos sincroniza normalmente', () => {
  const core = overlapCore()
  const target = h.makeTarget()
  const result = h.run(core, target, '--profile', 'so_pasta')

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, '.github/ISSUE_TEMPLATE/bug.md'), 'bug\n')
})

function symlinksAllowed() {
  const dir = h.tempDir('probe')
  try {
    fs.symlinkSync(dir, path.join(dir, 'link'))
    return true
  } catch {
    return false
  }
}

const links = { skip: symlinksAllowed() ? false : 'o sistema não permite criar link simbólico' }

const link = (target, rel, to) => {
  fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true })
  fs.symlinkSync(to, path.join(target, rel))
}

const MINE = 'meu texto\n'
const AHEAD = /passa na frente/
const SAME_FILE = /é o mesmo arquivo que/

const sharedByKitPath = [
  ['o caminho do kit é link para a raiz', 'CONTRIBUTING.md', (target) => link(target, CONTRIBUTING, '../CONTRIBUTING.md')],
  ['o caminho do kit chega à raiz por uma cadeia de links', 'CONTRIBUTING.md', (target) => {
    link(target, '.github/atalho.md', '../CONTRIBUTING.md')
    link(target, CONTRIBUTING, 'atalho.md')
  }],
  ['a pasta do GitHub é link para docs', 'docs/CONTRIBUTING.md', (target) => link(target, '.github', 'docs')]
]

for (const [label, userFile, prepare] of sharedByKitPath) {
  test(`com --force, não grava por cima do texto do projeto quando ${label}`, links, () => {
    const core = guardedCore()
    const target = h.makeTarget({ [userFile]: MINE })
    prepare(target)
    for (const args of [['--force'], []]) {
      const result = h.run(core, target, ...args)
      assert.equal(result.status, 0, result.output)
      assert.doesNotMatch(result.output, AHEAD)
      assert.equal(h.read(target, userFile), MINE)
    }
    assert.match(h.run(core, target, '--force').output, new RegExp(`${SAME_FILE.source} ${userFile.replace('.', '\\.')}`))
  })
}

const sharedByProjectPath = [
  ['a raiz é link para o arquivo do kit', 'CONTRIBUTING.md', (target) => link(target, 'CONTRIBUTING.md', CONTRIBUTING)],
  ['a pasta de documentação é link para a pasta do GitHub', 'docs/CONTRIBUTING.md', (target) => link(target, 'docs', '.github')]
]

for (const [label, projectPath, prepare] of sharedByProjectPath) {
  test(`não manda apagar nem grava por cima do único arquivo quando ${label}`, links, () => {
    const core = guardedCore()
    const target = h.makeTarget()
    h.run(core, target)
    prepare(target)
    const same = h.run(core, target)
    assert.doesNotMatch(same.output, AHEAD)
    assert.doesNotMatch(same.output, SAME_FILE)
    h.setContent(core, 'github/contributing.md', '# Novo\n')
    for (const args of [[], ['--force']]) {
      const result = h.run(core, target, ...args)
      assert.doesNotMatch(result.output, AHEAD)
      assert.match(result.output, SAME_FILE)
      assert.equal(h.read(target, projectPath), '# Contribuir\n')
    }
  })

  test(`não remove o único arquivo ao deixar de valer quando ${label}`, links, () => {
    const core = guardedCore()
    const target = h.makeTarget()
    h.run(core, target)
    prepare(target)
    const result = h.run(core, target, '--profile', 'vazio')
    assert.match(result.output, SAME_FILE)
    assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
    assert.equal(h.read(target, projectPath), '# Contribuir\n')
    assert.ok(lockedFiles(target)[CONTRIBUTING])
  })
}

test('não remove o texto do projeto ao deixar de valer quando a pasta do GitHub é link para docs', links, () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'docs/CONTRIBUTING.md': '# Contribuir\n' })
  link(target, '.github', 'docs')
  h.run(core, target)
  h.run(core, target, '--profile', 'vazio')

  assert.equal(h.read(target, 'docs/CONTRIBUTING.md'), '# Contribuir\n')
})

test('com --force, um link circular no lugar do projeto não impede o arquivo do kit', links, () => {
  const core = guardedCore()
  const target = h.makeTarget()
  link(target, 'CONTRIBUTING.md', 'CONTRIBUTING')
  link(target, 'CONTRIBUTING', 'CONTRIBUTING.md')
  const result = h.run(core, target, '--force')

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
})

test('--check reprova lista de lugares do GitHub em item de pasta', () => {
  const result = checkWith({ a: { ...validItem, path: 'github', target: '.github/ISSUE_TEMPLATE', alternatives: ['CONTRIBUTING.md'] } })

  assert.equal(result.status, 1)
  assert.match(result.stderr, /github\/a: "alternatives" só vale em item de arquivo único/)
})

for (const [label, prepare] of [
  ['o arquivo', (target, outside) => link(target, 'CONTRIBUTING.md', path.join(outside, 'CONTRIBUTING.md'))],
  ['a pasta de documentação', (target, outside) => link(target, 'docs', outside)]
]) {
  test(`não conta como arquivo do projeto quando ${label} é link para fora`, links, () => {
    const core = guardedCore()
    const outside = h.tempDir('fora')
    h.write(path.join(outside, 'CONTRIBUTING.md'), MINE)
    const target = h.makeTarget()
    prepare(target, outside)
    const result = h.run(core, target)

    assert.equal(h.read(target, CONTRIBUTING), '# Contribuir\n')
    assert.doesNotMatch(result.output, AHEAD)
    assert.equal(h.read(outside, 'CONTRIBUTING.md'), MINE)
  })
}

test('--check reprova lista de lugares do GitHub com caminho absoluto do Windows', () => {
  for (const alternative of ['C:\\docs\\CONTRIBUTING.md', '\\\\servidor\\pasta\\CONTRIBUTING.md']) {
    const result = checkWith({ a: { ...validItem, alternatives: [alternative] } })

    assert.equal(result.status, 1, alternative)
    assert.match(result.stderr, /github\/a: "alternatives" tem caminho absoluto/)
  }
})

test('o registro é mantido quando o arquivo não é gravado por ser o mesmo do projeto', links, () => {
  const core = guardedCore()
  const target = h.makeTarget()
  h.run(core, target)
  const before = lockedFiles(target)[CONTRIBUTING]
  link(target, 'CONTRIBUTING.md', CONTRIBUTING)
  h.setContent(core, 'github/contributing.md', '# Novo\n')
  h.run(core, target, '--force')

  assert.deepEqual(lockedFiles(target)[CONTRIBUTING], before)
})

test('com --force, acha o mesmo arquivo mesmo quando ele não é o primeiro da lista', links, () => {
  const core = guardedCore()
  const target = h.makeTarget({ 'CONTRIBUTING.md': 'raiz\n', 'docs/CONTRIBUTING': MINE })
  link(target, CONTRIBUTING, '../docs/CONTRIBUTING')
  const result = h.run(core, target, '--force')

  assert.match(result.output, /é o mesmo arquivo que docs\/CONTRIBUTING/)
  assert.equal(h.read(target, 'docs/CONTRIBUTING'), MINE)
})
