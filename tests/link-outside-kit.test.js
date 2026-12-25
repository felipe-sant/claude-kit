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
const REFUSED = /fora das pastas do claude-kit/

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

test('com --force, continua sobrescrevendo por um link que leva a outro lugar das pastas do kit', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ '.claude/meu-guia.md': MINE })
  link(target, GUIDE, '../.claude/meu-guia.md')
  const result = sync(core, target, '--force')
  assert.match(result.output, /Sobrescritos/)
  assert.equal(h.read(target, '.claude/meu-guia.md'), KIT)
})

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
