const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

afterEach(h.cleanup)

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

const LOCK = '.claude/claude-kit.lock.json'
const GUIDE = '.github/CONTRIBUTING.md'
const AGENT = '.claude/agents/qa.md'
const MINE = 'meu texto\n'
const KIT = 'contribuir\n'
const REFUSED = /não é um arquivo que o claude-kit entrega/

function makeKit() {
  return h.makeCore({
    items: [
      { group: 'github', name: 'contributing', target: GUIDE, files: KIT },
      { group: 'agents', name: 'qa', files: 'agente qa\n' }
    ],
    profiles: { vazio: { agents: [] } }
  })
}

function sync(core, target, ...args) {
  const result = h.run(core, target, ...args)
  assert.equal(result.status, 0, result.output)
  return result
}

const link = (target, rel, to) => {
  fs.mkdirSync(path.dirname(path.join(target, rel)), { recursive: true })
  fs.symlinkSync(to, path.join(target, rel))
}

const isLink = (target, rel) => fs.lstatSync(path.join(target, rel)).isSymbolicLink()
const recorded = (target) => JSON.parse(h.read(target, LOCK)).files

const outsideCases = [
  ['o arquivo é um link para outro arquivo do projeto', 'docs/guia.adoc', GUIDE, (target) => link(target, GUIDE, '../docs/guia.adoc')],
  ['o arquivo chega lá por uma cadeia de links', 'docs/guia.adoc', GUIDE, (target) => {
    link(target, '.github/atalho.md', '../docs/guia.adoc')
    link(target, GUIDE, 'atalho.md')
  }],
  ['a pasta .github é um link', 'gh/CONTRIBUTING.md', 'gh', (target) => link(target, '.github', 'gh')],
  ['a pasta .claude é um link', 'cl/agents/qa.md', 'cl', (target) => link(target, '.claude', 'cl')],
  ['uma subpasta é um link', 'time/qa.md', 'time', (target) => link(target, '.claude/agents', '../time')]
]

for (const [label, userFile, mentioned, prepare] of outsideCases) {
  test(`com --force, não troca o texto de fora das pastas do kit quando ${label}`, links, () => {
    const core = makeKit()
    const target = h.makeTarget({ [userFile]: MINE })
    prepare(target)
    const rel = userFile.endsWith('qa.md') ? AGENT : GUIDE
    for (let run = 0; run < 2; run++) {
      const result = sync(core, target, '--force')
      const warning = result.output.split('\n').find((line) => line.includes(rel) && REFUSED.test(line))
      assert.ok(warning && warning.includes(mentioned), result.output)
      assert.doesNotMatch(result.output, /Sobrescritos/)
      assert.equal(h.read(target, userFile), MINE)
    }
    assert.equal(h.read(target, rel === AGENT ? GUIDE : AGENT), rel === AGENT ? KIT : 'agente qa\n')
  })
}

test('com --force, não troca o texto editado através do link e mantém o registro', links, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  const before = recorded(target)[GUIDE]
  fs.rmSync(path.join(target, GUIDE))
  h.write(path.join(target, 'docs/guia.adoc'), MINE)
  link(target, GUIDE, '../docs/guia.adoc')
  h.setContent(core, 'github/contributing.md', 'novo\n')
  assert.match(sync(core, target, '--force').output, REFUSED)
  assert.equal(h.read(target, 'docs/guia.adoc'), MINE)
  assert.equal(isLink(target, GUIDE), true)
  assert.deepEqual(recorded(target)[GUIDE], before)
})

for (const args of [[], ['--force']]) {
  const suffix = args.length ? ' com --force' : ''

  test(`atualiza através do link o arquivo do kit que está intacto${suffix}`, links, () => {
    const core = makeKit()
    const target = h.makeTarget()
    sync(core, target)
    fs.mkdirSync(path.join(target, 'docs'))
    fs.renameSync(path.join(target, GUIDE), path.join(target, 'docs/guia.adoc'))
    link(target, GUIDE, '../docs/guia.adoc')
    h.setContent(core, 'github/contributing.md', 'novo\n')
    const result = sync(core, target, ...args)
    assert.doesNotMatch(result.output, REFUSED)
    assert.equal(h.read(target, 'docs/guia.adoc'), 'novo\n')
    assert.equal(isLink(target, GUIDE), true)
  })

  test(`cria e atualiza os arquivos intactos pela pasta .github ligada${suffix}`, links, () => {
    const core = makeKit()
    const target = h.makeTarget({ 'gh/meu.md': MINE })
    link(target, '.github', 'gh')
    sync(core, target, ...args)
    assert.equal(h.read(target, 'gh/CONTRIBUTING.md'), KIT)
    h.setContent(core, 'github/contributing.md', 'novo\n')
    assert.doesNotMatch(sync(core, target, ...args).output, REFUSED)
    assert.equal(h.read(target, 'gh/CONTRIBUTING.md'), 'novo\n')
  })
}

test('não remove o link que leva para fora das pastas do kit quando o item sai do catálogo', links, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  const before = recorded(target)[GUIDE]
  fs.mkdirSync(path.join(target, 'docs'))
  fs.renameSync(path.join(target, GUIDE), path.join(target, 'docs/guia.adoc'))
  link(target, GUIDE, '../docs/guia.adoc')
  h.removeItem(core, 'github', 'contributing')
  for (const args of [[], ['--force']]) {
    const result = sync(core, target, ...args)
    assert.match(result.output, REFUSED)
    assert.match(result.output, /docs\/guia\.adoc/)
    assert.equal(isLink(target, GUIDE), true)
    assert.equal(h.read(target, 'docs/guia.adoc'), KIT)
    assert.deepEqual(recorded(target)[GUIDE], before)
  }
})

test('remove o arquivo intacto que está em uma pasta ligada quando o item sai do catálogo', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'gh/meu.md': MINE })
  link(target, '.github', 'gh')
  sync(core, target)
  h.removeItem(core, 'github', 'contributing')
  sync(core, target, '--force')
  assert.equal(h.exists(target, 'gh/CONTRIBUTING.md'), false)
  assert.equal(h.read(target, 'gh/meu.md'), MINE)
  assert.equal(isLink(target, '.github'), true)
})

const keptList = (output) => {
  const lines = output.split('\n')
  const rest = lines.slice(lines.indexOf('Deixados como estavam:') + 1)
  return rest.slice(0, rest.findIndex((line) => !line.startsWith('  '))).map((line) => line.trim())
}

const warningFor = (output, rel) => output.split('\n').find((line) => line.startsWith(`  ${rel}:`))

for (const [label, rel, userFile, to] of [
  ['o CLAUDE.md do projeto', GUIDE, '.claude/CLAUDE.md', '../.claude/CLAUDE.md'],
  ['um agente seu', AGENT, '.claude/agents/meu.md', 'meu.md'],
  ['outro arquivo da .github', GUIDE, '.github/meu.md', 'meu.md'],
  ['uma pasta de nome parecido', GUIDE, '.github-velho/guia.md', '../.github-velho/guia.md']
]) {
  test(`com --force, não grava através de link para ${label}`, links, () => {
    const core = makeKit()
    const target = h.makeTarget({ [userFile]: MINE })
    link(target, rel, to)
    const result = sync(core, target, '--force')
    assert.ok(warningFor(result.output, rel)?.includes(userFile), result.output)
    assert.match(warningFor(result.output, rel), REFUSED)
    assert.ok(keptList(result.output).includes(rel), result.output)
    assert.equal(h.read(target, userFile), MINE)
  })
}

test('o aviso de link de arquivo diz para apagar o link e que o arquivo continua onde está', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'docs/guia.adoc': MINE })
  link(target, GUIDE, '../docs/guia.adoc')
  assert.match(warningFor(sync(core, target, '--force').output, GUIDE), /apague o link \(o seu arquivo continua em docs\/guia\.adoc\) e rode de novo/)
})

test('o aviso de pasta ligada pede para copiar antes o que quiser manter', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'gh/CONTRIBUTING.md': MINE })
  link(target, '.github', 'gh')
  const warning = warningFor(sync(core, target, '--force').output, GUIDE)
  assert.match(warning, /copie antes o que quiser manter/)
  assert.doesNotMatch(warning, /apague o link/)
})

const DEV = '.claude/agents/dev.md'

function pairKit(names) {
  return h.makeCore({ items: names.map((name) => ({ group: 'agents', name, files: `agente ${name}\n` })) })
}

for (const names of [['dev', 'qa'], ['qa', 'dev']]) {
  for (const [linked, owner] of [[AGENT, DEV], [DEV, AGENT]]) {
    for (const args of [[], ['--force']]) {
      test(`dois itens no mesmo arquivo: ${path.basename(linked)} ligado, ordem ${names.join(' e ')}${args.length ? ', com --force' : ''}`, links, () => {
        const core = pairKit(names)
        const target = h.makeTarget()
        sync(core, target)
        fs.rmSync(path.join(target, linked))
        link(target, linked, path.basename(owner))
        h.setContent(core, 'agents/dev.md', 'dev novo\n')
        h.setContent(core, 'agents/qa.md', 'qa novo\n')
        const expected = `${path.basename(owner, '.md')} novo\n`
        for (let run = 0; run < 3; run++) {
          sync(core, target, ...args)
          assert.equal(h.read(target, owner), expected)
          assert.equal(isLink(target, linked), true)
        }
      })
    }
  }
}

test('não cria pelo link o arquivo que outro item entrega no mesmo lugar', links, () => {
  const core = h.makeCore({ items: [{ group: 'agents', name: 'x', files: 'agente\n' }, { group: 'rules', name: 'x', files: 'regra\n' }] })
  const target = h.makeTarget({ '.claude/rules/meu.md': MINE })
  link(target, '.claude/agents', 'rules')
  sync(core, target)
  assert.equal(h.read(target, '.claude/rules/x.md'), 'regra\n')
  h.removeItem(core, 'agents', 'x')
  sync(core, target)
  assert.equal(h.read(target, '.claude/rules/x.md'), 'regra\n')
})

test('item retirado não apaga o arquivo que outro item entrega, através de uma pasta ligada', links, () => {
  const core = h.makeCore({ items: [{ group: 'agents', name: 'x', files: 'igual\n' }, { group: 'rules', name: 'x', files: 'igual\n' }] })
  const target = h.makeTarget()
  sync(core, target)
  fs.rmSync(path.join(target, '.claude/agents'), { recursive: true })
  link(target, '.claude/agents', 'rules')
  h.removeItem(core, 'agents', 'x')
  sync(core, target)
  assert.equal(h.read(target, '.claude/rules/x.md'), 'igual\n')
})

test('item retirado mantém o link que leva a um arquivo seu dentro das pastas do kit', links, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  fs.renameSync(path.join(target, GUIDE), path.join(target, '.github/meu.md'))
  link(target, GUIDE, 'meu.md')
  h.removeItem(core, 'github', 'contributing')
  const result = sync(core, target)
  assert.equal(isLink(target, GUIDE), true)
  assert.ok(keptList(result.output).includes(GUIDE), result.output)
})

test('item retirado com texto editado atrás do link mantém o link e o texto', links, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  fs.rmSync(path.join(target, GUIDE))
  h.write(path.join(target, 'docs/guia.adoc'), MINE)
  link(target, GUIDE, '../docs/guia.adoc')
  h.removeItem(core, 'github', 'contributing')
  const result = sync(core, target, '--force')
  assert.match(result.output, /você editou este arquivo/)
  assert.ok(keptList(result.output).includes(GUIDE), result.output)
  assert.equal(isLink(target, GUIDE), true)
  assert.equal(h.read(target, 'docs/guia.adoc'), MINE)
})

for (const args of [[], ['--force']]) {
  test(`o aviso é verdadeiro quando dois itens estão ligados ao mesmo arquivo seu${args.length ? ', com --force' : ''}`, links, () => {
    const core = pairKit(['dev', 'qa'])
    const target = h.makeTarget()
    sync(core, target)
    for (const rel of [DEV, AGENT]) {
      fs.copyFileSync(path.join(target, rel), path.join(target, '.claude/agents/meu.md'))
      fs.rmSync(path.join(target, rel))
      link(target, rel, 'meu.md')
    }
    h.write(path.join(target, '.claude/agents/meu.md'), MINE)
    h.setContent(core, 'agents/dev.md', 'dev novo\n')
    h.setContent(core, 'agents/qa.md', 'qa novo\n')
    const result = sync(core, target, ...args)

    assert.equal(h.read(target, '.claude/agents/meu.md'), MINE)
    if (args.length) assert.match(warningFor(result.output, DEV), /meu\.md, que também é o destino de outro arquivo do claude-kit; não gravei por ele\./)
  })
}

test('com --force, o aviso de link para o arquivo de outro item não manda apagar o link nem diz que ele não é entregue', links, () => {
  const core = pairKit(['dev', 'qa'])
  const target = h.makeTarget()
  sync(core, target)
  fs.rmSync(path.join(target, AGENT))
  link(target, AGENT, 'dev.md')
  h.setContent(core, 'agents/qa.md', 'qa novo\n')
  const warning = warningFor(sync(core, target, '--force').output, AGENT)

  assert.match(warning, /dev\.md, que também é o destino de outro arquivo do claude-kit; não gravei por ele\.$/)
  assert.doesNotMatch(warning, REFUSED)
})
