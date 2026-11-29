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

test('arquivos de contribuição em outros lugares e outros arquivos do GitHub ficam intocados, com ou sem --force', () => {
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
