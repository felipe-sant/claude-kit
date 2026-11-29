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

const options = { skip: symlinksAllowed() ? false : 'o sistema não permite criar link simbólico' }
const LOCK = '.claude/claude-kit.lock.json'

function kit(extraItems = [], profiles = {}) {
  return h.makeCore({
    items: [
      { group: 'rules', name: 'regra', files: 'regra\n' },
      { group: 'github', name: 'contributing', target: '.github/CONTRIBUTING.md', files: 'contribuir\n' },
      { group: 'github', name: 'modelos', target: '.github/ISSUE_TEMPLATE', files: { 'bug.md': 'bug\n', 'feature.md': 'feature\n' } },
      ...extraItems
    ],
    profiles
  })
}

function sandbox() {
  const dir = h.tempDir('sandbox')
  const repo = path.join(dir, 'repo')
  const outside = path.join(dir, 'fora')
  fs.mkdirSync(repo)
  fs.mkdirSync(outside)
  return { repo, outside, dir }
}

function link(target, at) {
  fs.mkdirSync(path.dirname(at), { recursive: true })
  fs.symlinkSync(target, at)
}

function listing(dir) {
  return fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).sort() : []
}

test('destino que é link simbólico quebrado não cria arquivo fora da pasta', options, () => {
  const { repo, outside } = sandbox()
  link(path.join(outside, 'criado.md'), path.join(repo, '.github', 'CONTRIBUTING.md'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 0, result.output)
  assert.equal(fs.existsSync(path.join(outside, 'criado.md')), false)
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: o caminho passa por um link simbólico que leva para fora desta pasta ou está quebrado; não mexi nele\./)
  assert.equal(h.read(repo, '.github/ISSUE_TEMPLATE/bug.md'), 'bug\n')
  assert.equal(h.read(repo, '.claude/rules/regra.md'), 'regra\n')
})

test('pasta .github como link para fora não recebe nada e a pasta do Claude é entregue', options, () => {
  const { repo, outside } = sandbox()
  link(outside, path.join(repo, '.github'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 0, result.output)
  assert.deepEqual(listing(outside), [])
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: o caminho passa por um link simbólico/)
  assert.match(result.stdout, /\.github\/ISSUE_TEMPLATE\/bug\.md: o caminho passa por um link simbólico/)
  assert.equal(h.read(repo, '.claude/rules/regra.md'), 'regra\n')
})

test('pasta de modelos como link para fora não recebe nada', options, () => {
  const { repo, outside } = sandbox()
  link(outside, path.join(repo, '.github', 'ISSUE_TEMPLATE'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 0, result.output)
  assert.deepEqual(listing(outside), [])
  assert.equal(h.read(repo, '.github/CONTRIBUTING.md'), 'contribuir\n')
})

test('subpasta do Claude como link para fora não recebe nada', options, () => {
  const { repo, outside } = sandbox()
  link(outside, path.join(repo, '.claude', 'rules'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 0, result.output)
  assert.deepEqual(listing(outside), [])
  assert.match(result.stdout, /\.claude\/rules\/regra\.md: o caminho passa por um link simbólico/)
  assert.equal(h.read(repo, '.github/CONTRIBUTING.md'), 'contribuir\n')
})

test('arquivo de destino que é link para fora não é alterado', options, () => {
  const { repo, outside } = sandbox()
  fs.writeFileSync(path.join(outside, 'meu.md'), 'meu\n')
  link(path.join(outside, 'meu.md'), path.join(repo, '.github', 'CONTRIBUTING.md'))
  const result = h.run(kit(), repo, '--force')

  assert.equal(fs.readFileSync(path.join(outside, 'meu.md'), 'utf8'), 'meu\n')
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: o caminho passa por um link simbólico/)
})

test('com --force o link para fora continua sem receber nada', options, () => {
  const { repo, outside } = sandbox()
  link(outside, path.join(repo, '.github'))
  const result = h.run(kit(), repo, '--force')

  assert.equal(result.status, 0, result.output)
  assert.deepEqual(listing(outside), [])
})

test('arquivo retirado do catálogo atrás de link para fora não é removido', options, () => {
  const { repo, outside } = sandbox()
  const core = kit()
  h.run(core, repo)
  fs.cpSync(path.join(repo, '.github'), path.join(outside, 'gh'), { recursive: true })
  fs.rmSync(path.join(repo, '.github'), { recursive: true })
  link(path.join(outside, 'gh'), path.join(repo, '.github'))
  h.removeItem(core, 'github', 'contributing')
  const result = h.run(core, repo)

  assert.equal(fs.readFileSync(path.join(outside, 'gh', 'CONTRIBUTING.md'), 'utf8'), 'contribuir\n')
  assert.match(result.stdout, /\.github\/CONTRIBUTING\.md: saiu do claude-kit, mas o caminho passa por um link simbólico que leva para fora desta pasta ou está quebrado; não removi\./)
  assert.ok(JSON.parse(h.read(repo, LOCK)).files['.github/CONTRIBUTING.md'])
})

test('registro anterior de arquivo barrado é mantido e a sincronização seguinte retoma', options, () => {
  const { repo, outside } = sandbox()
  const core = kit()
  h.run(core, repo)
  const gh = path.join(repo, '.github')
  fs.renameSync(gh, path.join(outside, 'gh'))
  link(path.join(outside, 'gh'), gh)
  h.setContent(core, 'github/contributing.md', 'novo\n')
  h.run(core, repo)

  assert.ok(JSON.parse(h.read(repo, LOCK)).files['.github/CONTRIBUTING.md'])
  fs.rmSync(gh)
  fs.renameSync(path.join(outside, 'gh'), gh)
  const result = h.run(core, repo)

  assert.equal(h.read(repo, '.github/CONTRIBUTING.md'), 'novo\n')
  assert.match(result.stdout, /Atualizados:[\s\S]*\.github\/CONTRIBUTING\.md/)
})

test('pasta .claude como link para fora para com erro e não grava nada', options, () => {
  const { repo, outside } = sandbox()
  link(outside, path.join(repo, '.claude'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 1)
  assert.match(result.stderr, /A pasta \.claude \(ou o registro \.claude\/claude-kit\.lock\.json\) é um link simbólico que leva para fora desta pasta ou está quebrado/)
  assert.match(result.stderr, /Nada foi copiado\./)
  assert.deepEqual(listing(outside), [])
  assert.equal(fs.existsSync(path.join(repo, '.github')), false)
})

test('registro como link para fora para com erro e não grava nada', options, () => {
  const { repo, outside } = sandbox()
  fs.writeFileSync(path.join(outside, 'lock.json'), '{}')
  link(path.join(outside, 'lock.json'), path.join(repo, '.claude', 'claude-kit.lock.json'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 1)
  assert.equal(fs.readFileSync(path.join(outside, 'lock.json'), 'utf8'), '{}')
  assert.equal(fs.existsSync(path.join(repo, '.github')), false)
})

test('configuração do Claude como link para fora não é gravada e não entra como aplicada', options, () => {
  const { repo, outside } = sandbox()
  const core = kit([{ group: 'settings', name: 'base', files: { effortLevel: 'low' } }], { manual: { settings: ['base'] } })
  fs.writeFileSync(path.join(outside, 'settings.json'), '{}')
  link(path.join(outside, 'settings.json'), path.join(repo, '.claude', 'settings.json'))
  const result = h.run(core, repo, '--profile', 'manual')

  assert.equal(result.status, 0, result.output)
  assert.equal(fs.readFileSync(path.join(outside, 'settings.json'), 'utf8'), '{}')
  assert.match(result.stdout, /\.claude\/settings\.json: o caminho passa por um link simbólico/)
  const lock = fs.existsSync(path.join(repo, LOCK)) ? JSON.parse(h.read(repo, LOCK)) : {}
  assert.equal(lock.settings, undefined)
})

test('configuração local como link para fora não é gravada', options, () => {
  const { repo, outside } = sandbox()
  fs.writeFileSync(path.join(outside, 'local.json'), '{}')
  link(path.join(outside, 'local.json'), path.join(repo, '.claude', 'settings.local.json'))
  const result = h.run(kit(), repo)

  assert.equal(result.status, 0, result.output)
  assert.equal(fs.readFileSync(path.join(outside, 'local.json'), 'utf8'), '{}')
  assert.match(result.stdout, /\.claude\/settings\.local\.json: o caminho passa por um link simbólico/)
})

test('pastas .github, de modelos e .claude como link para dentro funcionam e a remoção não tira o link', options, () => {
  const { repo } = sandbox()
  fs.mkdirSync(path.join(repo, 'infra', 'gh', 'modelos-reais'), { recursive: true })
  fs.mkdirSync(path.join(repo, 'infra', 'claude'), { recursive: true })
  link(path.join(repo, 'infra', 'gh'), path.join(repo, '.github'))
  link(path.join(repo, 'infra', 'gh', 'modelos-reais'), path.join(repo, 'infra', 'gh', 'ISSUE_TEMPLATE'))
  link(path.join(repo, 'infra', 'claude'), path.join(repo, '.claude'))
  const core = kit()
  const result = h.run(core, repo)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(repo, 'infra/gh/CONTRIBUTING.md'), 'contribuir\n')
  assert.equal(h.read(repo, 'infra/gh/modelos-reais/bug.md'), 'bug\n')
  assert.equal(h.read(repo, 'infra/claude/rules/regra.md'), 'regra\n')

  h.removeItem(core, 'github', 'modelos')
  h.removeItem(core, 'github', 'contributing')
  const removed = h.run(core, repo)

  assert.equal(removed.status, 0, removed.output)
  assert.equal(fs.lstatSync(path.join(repo, '.github')).isSymbolicLink(), true)
  assert.equal(fs.lstatSync(path.join(repo, 'infra', 'gh', 'ISSUE_TEMPLATE')).isSymbolicLink(), true)
  assert.equal(fs.existsSync(path.join(repo, 'infra/gh/modelos-reais/bug.md')), false)
})

test('pasta sincronizada alcançada por link simbólico funciona como antes', options, () => {
  const { repo, dir } = sandbox()
  const alias = path.join(dir, 'atalho')
  link(repo, alias)
  const result = h.run(kit(), alias)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(repo, '.github/CONTRIBUTING.md'), 'contribuir\n')
  assert.equal(h.read(repo, '.claude/rules/regra.md'), 'regra\n')
})
