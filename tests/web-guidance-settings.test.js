const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const SETTINGS = '.claude/settings.json'
const LOCK = '.claude/claude-kit.lock.json'
const MARKET = 'googlechrome'
const PLUGIN = 'modern-web-guidance@googlechrome'
const DENY = 'Skill(modern-web-guidance:chrome-extensions)'
const SOURCE = { source: 'github', repo: 'GoogleChrome/modern-web-guidance' }

const template = (source = SOURCE, deny = [DENY]) => ({
  extraKnownMarketplaces: { [MARKET]: { source } },
  enabledPlugins: { [PLUGIN]: true },
  permissions: { deny }
})

function core(webTemplate = template(), baseTemplate = null) {
  const items = [{ group: 'settings', name: 'web-guidance', applies: ['web'], files: webTemplate }]
  if (baseTemplate) items.push({ group: 'settings', name: 'base', files: baseTemplate })
  return h.makeCore({
    stacks: { web: { description: 'Web.', detect: { dependencies: ['react-dom'] } } },
    items,
    profiles: { plain: { agents: [], rules: [], skills: [], settings: [], github: [] } }
  })
}

const webPackage = JSON.stringify({ dependencies: { 'react-dom': '18' } })

function project(settings, extra = {}) {
  const files = { 'package.json': webPackage, ...extra }
  if (settings !== undefined) files[SETTINGS] = typeof settings === 'string' ? settings : `${JSON.stringify(settings, null, 2)}\n`
  return h.makeTarget(files)
}

function sync(source, target, ...args) {
  const personal = h.makeTarget()
  const result = spawnSync('node', [path.join(source, 'bin', 'ai-sync.js'), target, ...args], {
    encoding: 'utf8',
    env: { ...process.env, HOME: personal, CLAUDE_CONFIG_DIR: personal }
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return result.stdout
}

const settings = (target) => JSON.parse(h.read(target, SETTINGS))
const saveSettings = (target, value) => h.write(path.join(target, SETTINGS), `${JSON.stringify(value, null, 2)}\n`)
const applied = (target) => (h.exists(target, LOCK) ? JSON.parse(h.read(target, LOCK)).settings?.applied || [] : [])
const ours = (target) => applied(target).filter((entry) => entry.startsWith('webGuidance.'))
const edit = (target, change) => {
  const value = settings(target)
  change(value)
  saveSettings(target, value)
}

const idOf = (value) => crypto.createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 10)
const ENTRIES = [
  `webGuidance.enabledPlugins.${PLUGIN}.${idOf(true)}`,
  `webGuidance.extraKnownMarketplaces.${MARKET}.${idOf({ source: SOURCE })}`,
  `webGuidance.permissions.deny.${idOf(DENY)}`
]

function assertStable(source, target) {
  const before = h.snapshot(target)
  sync(source, target)
  assert.equal(h.snapshot(target), before)
}

test('projeto que já tem permissions.deny recebe o bloqueio ao lado dos seus, sem perder nada', () => {
  const source = core()
  const target = project({ model: 'x', permissions: { allow: ['Bash(ls)'], deny: ['Bash(rm *)'] }, enabledPlugins: { 'outro@loja': true } })
  sync(source, target)

  assert.deepEqual(settings(target), {
    model: 'x',
    permissions: { allow: ['Bash(ls)'], deny: ['Bash(rm *)', DENY] },
    enabledPlugins: { 'outro@loja': true, [PLUGIN]: true },
    extraKnownMarketplaces: { [MARKET]: { source: SOURCE } }
  })
  assert.deepEqual(ours(target), ENTRIES)
  assertStable(source, target)
})

test('projeto sem configuração recebe os três itens e nenhuma liberação nem pergunta', () => {
  const source = core()
  const target = project()
  sync(source, target)

  assert.deepEqual(settings(target), template())
  assert.equal(ours(target).length, 3)
  assertStable(source, target)
})

test('itens iguais postos pela pessoa nunca viram do kit e a opção de desligar os mantém e avisa', () => {
  const source = core()
  const target = project(template())
  sync(source, target)
  assert.deepEqual(ours(target), [])

  const output = sync(source, target, '--no-web-guidance')
  assert.deepEqual(settings(target), template())
  assert.match(output, /settings\.json: .*não foi o kit que pôs/)
})

test('item apagado pela pessoa não volta, e volta com --web-guidance', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    value.permissions.deny = []
    delete value.extraKnownMarketplaces
  })
  sync(source, target)

  assert.deepEqual(settings(target).permissions.deny, [])
  assert.equal(settings(target).extraKnownMarketplaces, undefined)

  sync(source, target, '--web-guidance')
  assert.deepEqual(settings(target).permissions.deny, [DENY])
  assert.deepEqual(settings(target).extraKnownMarketplaces, { [MARKET]: { source: SOURCE } })
})

test('com o plugin apagado pela pessoa nada novo é posto, até --web-guidance', () => {
  const source = core()
  const target = project()
  sync(source, target)
  saveSettings(target, {})
  sync(source, target)
  assert.deepEqual(settings(target), {})

  sync(source, target, '--web-guidance')
  assert.deepEqual(settings(target), template())
})

test('plugin desligado no projeto antes da primeira sincronização fica desligado, sem complementos nem sugestão', () => {
  const source = core()
  const target = project({ enabledPlugins: { [PLUGIN]: false } })
  const output = sync(source, target)

  assert.deepEqual(settings(target), { enabledPlugins: { [PLUGIN]: false } })
  assert.deepEqual(ours(target), [])
  assert.doesNotMatch(output, /Sugerido/)
})

test('plugin marcado como false continua false com --web-guidance, e a saída avisa', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    value.enabledPlugins[PLUGIN] = false
  })
  const output = sync(source, target, '--web-guidance')

  assert.equal(settings(target).enabledPlugins[PLUGIN], false)
  assert.match(output, /settings\.json: .*está desligado no projeto/)
})

test('plugin com outro valor é mantido e o valor do kit é sugerido', () => {
  const source = core()
  const target = project({ enabledPlugins: { [PLUGIN]: ['1.0.0'] } })
  const output = sync(source, target)

  assert.deepEqual(settings(target), { enabledPlugins: { [PLUGIN]: ['1.0.0'] } })
  assert.deepEqual(ours(target), [])
  assertStable(source, target)
  assert.match(output, /enabledPlugins\.modern-web-guidance@googlechrome: está \["1\.0\.0"\], recomendado true/)
})

test('origem de mesmo nome apontando para outro lugar impede o plugin e avisa', () => {
  const source = core()
  const other = { [MARKET]: { source: { source: 'github', repo: 'alguem/outro' } } }
  const target = project({ extraKnownMarketplaces: other })
  const output = sync(source, target)

  assert.deepEqual(settings(target), { extraKnownMarketplaces: other })
  assert.match(output, /settings\.json: .*origem "googlechrome" .*outro lugar/)
})

test('origem do mesmo repositório com ref é mantida sem sugestão e o plugin entra', () => {
  const source = core()
  const mine = { [MARKET]: { source: { source: 'github', repo: 'googlechrome/Modern-Web-Guidance', ref: 'v1' }, autoUpdate: true } }
  const target = project({ extraKnownMarketplaces: mine })
  const output = sync(source, target)

  assert.deepEqual(settings(target), { extraKnownMarketplaces: mine, enabledPlugins: { [PLUGIN]: true }, permissions: { deny: [DENY] } })
  assert.deepEqual(ours(target), [ENTRIES[0], ENTRIES[2]])
  assertStable(source, target)
  assert.doesNotMatch(output, /Sugerido/)
})

for (const [state, enabled, deny] of [['ligado', true, [DENY]], ['desligado', false, undefined]]) {
  test(`o mesmo plugin ${state} vindo de outra origem impede o do kit`, () => {
    const source = core()
    const target = project({ enabledPlugins: { 'modern-web-guidance@oficial': enabled } })
    sync(source, target)

    assert.deepEqual(settings(target).enabledPlugins, { 'modern-web-guidance@oficial': enabled })
    assert.equal(settings(target).extraKnownMarketplaces, undefined)
    assert.deepEqual(settings(target).permissions?.deny, deny)
  })
}

test('com o registro apagado os itens ficam sem anotação e --no-web-guidance os mantém e avisa', () => {
  const source = core()
  const target = project()
  sync(source, target)
  fs.rmSync(path.join(target, LOCK))
  sync(source, target)
  assert.deepEqual(ours(target), [])

  const output = sync(source, target, '--no-web-guidance')
  assert.deepEqual(settings(target), template())
  assert.match(output, /apague à mão/)
})

test('com o registro recriado o item que falta entra e é anotado, e os presentes não', () => {
  const source = core()
  const target = project()
  sync(source, target)
  fs.rmSync(path.join(target, LOCK))
  edit(target, (value) => {
    delete value.permissions
  })
  sync(source, target)

  assert.deepEqual(settings(target), template())
  assert.deepEqual(ours(target), [ENTRIES[2]])
})

test('configuração que é um link para fora da pasta não é alterada', () => {
  const source = core()
  const target = project()
  const outside = h.makeTarget({ 'fora.json': '{}' })
  fs.mkdirSync(path.join(target, '.claude'), { recursive: true })
  fs.symlinkSync(path.join(outside, 'fora.json'), path.join(target, SETTINGS))
  const output = sync(source, target)

  assert.equal(h.read(outside, 'fora.json'), '{}')
  assert.match(output, /settings\.json: .*link simbólico/)
  assert.deepEqual(ours(target), [])
})

test('valor novo do kit substitui no mesmo lugar o que o kit pôs', () => {
  const target = project({ permissions: { deny: ['Bash(a)'] } })
  sync(core(), target)
  edit(target, (value) => value.permissions.deny.push('Bash(b)'))
  const newer = template({ source: 'github', repo: 'GoogleChrome/modern-web-guidance', ref: 'v2' }, ['Skill(novo:skill)'])
  sync(core(newer), target)

  assert.deepEqual(settings(target).permissions.deny, ['Bash(a)', 'Skill(novo:skill)', 'Bash(b)'])
  assert.deepEqual(settings(target).extraKnownMarketplaces, newer.extraKnownMarketplaces)
  assert.equal(ours(target).length, 3)
})

test('valor novo do kit não substitui a origem que a pessoa mudou, e sugere', () => {
  const target = project()
  sync(core(), target)
  const mine = { source: { ...SOURCE, ref: 'minha' } }
  edit(target, (value) => {
    value.extraKnownMarketplaces[MARKET] = mine
  })
  const output = sync(core(template({ ...SOURCE, ref: 'v2' })), target)

  assert.deepEqual(settings(target).extraKnownMarketplaces[MARKET], mine)
  assert.match(output, /extraKnownMarketplaces\.googlechrome: está .*recomendado/)
})

test('bloqueio apagado não volta nem quando o kit muda o valor', () => {
  const target = project()
  sync(core(), target)
  edit(target, (value) => {
    value.permissions.deny = []
  })
  sync(core(template(SOURCE, ['Skill(novo:skill)'])), target)

  assert.deepEqual(settings(target).permissions.deny, [])
})

test('--no-web-guidance retira só o que o kit pôs, apaga os grupos vazios e não volta', () => {
  const source = core()
  const target = project({ permissions: { allow: ['Bash(ls)'] } })
  sync(source, target)
  const output = sync(source, target, '--no-web-guidance')

  assert.deepEqual(settings(target), { permissions: { allow: ['Bash(ls)'] } })
  assert.deepEqual(ours(target), [])
  assert.match(output, /Retirado de \.claude\/settings\.json:/)
  assertStable(source, target)
})

test('--no-web-guidance mantém o que a pessoa mudou e avisa uma vez', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    value.enabledPlugins[PLUGIN] = false
  })
  const output = sync(source, target, '--no-web-guidance')

  assert.deepEqual(settings(target), { enabledPlugins: { [PLUGIN]: false } })
  assert.match(output, /settings\.json: .*você mudou/)
  assert.doesNotMatch(sync(source, target), /você mudou/)
})

test('--no-web-guidance mantém a origem que outro plugin do projeto usa e avisa', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    value.enabledPlugins['outro@googlechrome'] = true
  })
  const output = sync(source, target, '--no-web-guidance')

  assert.deepEqual(settings(target).extraKnownMarketplaces, { [MARKET]: { source: SOURCE } })
  assert.deepEqual(settings(target).enabledPlugins, { 'outro@googlechrome': true })
  assert.match(output, /outro plugin do projeto usa a origem/)
})

test('--chrome-extensions retira só o bloqueio do kit e a escolha vale depois', () => {
  const source = core()
  const target = project({ permissions: { deny: ['Bash(a)'] } })
  sync(source, target)
  sync(source, target, '--chrome-extensions')

  assert.deepEqual(settings(target).permissions.deny, ['Bash(a)'])
  assert.equal(settings(target).enabledPlugins[PLUGIN], true)
  sync(source, target)
  assert.deepEqual(settings(target).permissions.deny, ['Bash(a)'])

  sync(source, target, '--no-chrome-extensions')
  assert.deepEqual(settings(target).permissions.deny, ['Bash(a)', DENY])
})

test('--chrome-extensions mantém o bloqueio posto pela pessoa e avisa', () => {
  const source = core()
  const target = project({ permissions: { deny: [DENY] } })
  sync(source, target)
  const output = sync(source, target, '--chrome-extensions')

  assert.deepEqual(settings(target).permissions.deny, [DENY])
  assert.match(output, /o bloqueio .*continua valendo/)
})

test('--no-chrome-extensions repõe o bloqueio apagado, só com o plugin ligado', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    delete value.permissions
  })
  sync(source, target, '--no-chrome-extensions')
  assert.deepEqual(settings(target).permissions.deny, [DENY])

  edit(target, (value) => {
    delete value.permissions
    value.enabledPlugins[PLUGIN] = false
  })
  sync(source, target, '--no-chrome-extensions')
  assert.equal(settings(target).permissions, undefined)
})

for (const [name, value] of [['permissions', 'x'], ['permissions', { deny: 'x' }]]) {
  test(`${name} em formato inesperado (${JSON.stringify(value)}) fica como está, com aviso, e o plugin entra`, () => {
    const source = core()
    const target = project({ [name]: value })
    const output = sync(source, target)

    assert.deepEqual(settings(target), { [name]: value, extraKnownMarketplaces: { [MARKET]: { source: SOURCE } }, enabledPlugins: { [PLUGIN]: true } })
    assert.deepEqual(ours(target), ENTRIES.slice(0, 2))
    assert.match(output, /settings\.json: .*formato inesperado/)
  })
}

for (const group of ['enabledPlugins', 'extraKnownMarketplaces']) {
  test(`${group} em formato inesperado impede a origem e o plugin, com aviso`, () => {
    const source = core()
    const target = project({ [group]: ['x'] })
    const output = sync(source, target)

    assert.deepEqual(settings(target), { [group]: ['x'] })
    assert.match(output, /settings\.json: .*formato inesperado/)
  })
}

test('configuração que não é JSON válido fica como está', () => {
  const source = core()
  const target = project('{ x')
  const output = sync(source, target)

  assert.equal(h.read(target, SETTINGS), '{ x')
  assert.match(output, /não é um JSON válido/)
})

test('projeto que deixa de ser web perde o que o kit pôs, e ao voltar recebe de novo menos o apagado', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    delete value.permissions
  })
  h.write(path.join(target, 'package.json'), '{}')
  sync(source, target)
  assert.deepEqual(settings(target), {})
  assert.equal(JSON.parse(h.read(target, LOCK)).options, undefined)

  h.write(path.join(target, 'package.json'), webPackage)
  sync(source, target)
  assert.deepEqual(settings(target), { extraKnownMarketplaces: { [MARKET]: { source: SOURCE } }, enabledPlugins: { [PLUGIN]: true } })
})

test('trocar para um perfil sem telas retira o que o kit pôs', () => {
  const source = core()
  const target = project()
  sync(source, target)
  sync(source, target, '--profile', 'plain')

  assert.deepEqual(settings(target), {})
})

test('projeto que não é web não ganha configuração nem registro', () => {
  const source = core()
  const target = h.makeTarget()
  sync(source, target)

  assert.ok(!h.exists(target, SETTINGS))
  assert.deepEqual(ours(target), [])
})

test('a anotação do bloqueio não impede outro modelo do kit de entregar chaves em permissions', () => {
  const target = project()
  sync(core(), target)
  edit(target, (value) => {
    delete value.permissions
  })
  sync(core(template(), { permissions: { defaultMode: 'plan' } }), target)

  assert.deepEqual(settings(target), { extraKnownMarketplaces: { [MARKET]: { source: SOURCE } }, enabledPlugins: { [PLUGIN]: true }, permissions: { defaultMode: 'plan' } })
})

const ALIAS = 'additionalMarketplaces'
const CANONICAL = 'extraKnownMarketplaces'
const THEIRS = { b: { source: { source: 'git', url: 'u' } } }
const OURS = { [MARKET]: { source: SOURCE } }

test('com só o nome alternativo das origens o kit grava nele e não cria o outro', () => {
  const source = core()
  const target = project({ [ALIAS]: THEIRS, enabledPlugins: { 'a@b': true } })
  sync(source, target)

  assert.deepEqual(settings(target), { [ALIAS]: { ...THEIRS, ...OURS }, enabledPlugins: { 'a@b': true, [PLUGIN]: true }, permissions: { deny: [DENY] } })
  assert.deepEqual(ours(target), ENTRIES)
  assertStable(source, target)

  sync(source, target, '--no-web-guidance')
  assert.deepEqual(settings(target), { [ALIAS]: THEIRS, enabledPlugins: { 'a@b': true } })
})

test('com as duas grafias o kit grava só na que vale', () => {
  const source = core()
  const target = project({ [ALIAS]: THEIRS, [CANONICAL]: { c: THEIRS.b } })
  sync(source, target)

  assert.deepEqual(settings(target)[CANONICAL], { c: THEIRS.b, ...OURS })
  assert.deepEqual(settings(target)[ALIAS], THEIRS)
})

for (const written of [ALIAS, CANONICAL]) {
  test(`origem de mesmo nome em outro lugar escrita em ${written}, com as duas grafias, impede o plugin e avisa`, () => {
    const source = core()
    const other = { [MARKET]: { source: { source: 'github', repo: 'alguem/outro' } } }
    const initial = { [ALIAS]: {}, [CANONICAL]: {}, [written]: other }
    const target = project(initial)
    const output = sync(source, target)

    assert.deepEqual(settings(target), initial)
    assert.match(output, /origem "googlechrome" .*outro lugar/)
  })
}

test('quem troca uma grafia pela outra depois de instalado não perde nada, e desligar retira a entrada de onde estiver', () => {
  const source = core()
  const target = project()
  sync(source, target)
  edit(target, (value) => {
    value[ALIAS] = { ...value[CANONICAL], ...THEIRS }
    delete value[CANONICAL]
  })
  assertStable(source, target)

  sync(source, target, '--no-web-guidance')
  assert.deepEqual(settings(target), { [ALIAS]: THEIRS })
})

test('desligar retira a entrada do kit da grafia ignorada quando a pessoa cria a outra depois', () => {
  const source = core()
  const target = project({ [ALIAS]: THEIRS })
  sync(source, target)
  edit(target, (value) => {
    value[CANONICAL] = { c: THEIRS.b }
  })
  sync(source, target, '--no-web-guidance')

  assert.deepEqual(settings(target), { [ALIAS]: THEIRS, [CANONICAL]: { c: THEIRS.b } })
})

test('nome alternativo em formato inesperado não é sobrescrito e gera aviso', () => {
  const source = core()
  const target = project({ [ALIAS]: ['x'] })
  const output = sync(source, target)

  assert.deepEqual(settings(target), { [ALIAS]: ['x'] })
  assert.match(output, /"additionalMarketplaces" está em um formato inesperado/)
})
