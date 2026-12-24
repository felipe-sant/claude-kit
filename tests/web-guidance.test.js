const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const SETTINGS = '.claude/settings.json'
const RULE = '.claude/rules/web-guidance-standard.md'
const PLUGIN = 'modern-web-guidance@googlechrome'
const DENY = 'Skill(modern-web-guidance:chrome-extensions)'
const MARKETPLACE = { source: { source: 'github', repo: 'GoogleChrome/modern-web-guidance' } }

const projectWith = (dependencies, files = {}) => h.makeTarget({ 'package.json': JSON.stringify({ dependencies }), ...files })

function sync(target, ...args) {
  const home = h.makeTarget()
  const result = spawnSync('node', [path.join(h.repoRoot, 'bin', 'ai-sync.js'), target, ...args], {
    encoding: 'utf8',
    env: { ...process.env, HOME: home, CLAUDE_CONFIG_DIR: home }
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return result.stdout
}

const settings = (target) => JSON.parse(h.read(target, SETTINGS))

function assertHasGuides(target) {
  assert.deepEqual(settings(target).extraKnownMarketplaces, { googlechrome: MARKETPLACE })
  assert.deepEqual(settings(target).enabledPlugins, { [PLUGIN]: true })
  assert.deepEqual(settings(target).permissions.deny, [DENY])
  assert.deepEqual(JSON.parse(h.read(target, '.mwgrc')), { telemetry: false })
  assert.ok(h.exists(target, RULE))
}

function assertHasNoGuides(target) {
  const value = h.exists(target, SETTINGS) ? settings(target) : {}
  assert.equal(value.extraKnownMarketplaces, undefined)
  assert.equal(value.enabledPlugins, undefined)
  assert.equal(value.permissions?.deny, undefined)
  assert.ok(!h.exists(target, '.mwgrc'))
  assert.ok(!h.exists(target, RULE))
}

function assertNoGrants(target) {
  assert.equal(settings(target).permissions?.allow, undefined)
  assert.equal(settings(target).permissions?.ask, undefined)
}

for (const dependency of ['react-dom', 'next']) {
  test(`projeto novo com ${dependency} recebe o plugin, a origem, o bloqueio, o arquivo de envio e a regra, sem liberação`, () => {
    const target = projectWith({ [dependency]: '1' })
    sync(target)

    assertHasGuides(target)
    assertNoGrants(target)
  })
}

for (const [name, dependencies] of [['só com react', { react: '18' }], ['sem telas', { express: '4' }]]) {
  test(`projeto ${name} não recebe nada dos guias de tela`, () => {
    const target = projectWith(dependencies)
    sync(target)

    assertHasNoGuides(target)
  })
}

for (const profile of ['default', 'frontend']) {
  test(`o perfil ${profile} entrega os guias de tela`, () => {
    const target = h.makeTarget()
    sync(target, '--profile', profile)

    assertHasGuides(target)
  })
}

for (const profile of ['backend', 'tooling']) {
  test(`o perfil ${profile} não entrega os guias de tela, mesmo em projeto web`, () => {
    const target = projectWith({ 'react-dom': '18' })
    sync(target, '--profile', profile)

    assertHasNoGuides(target)
  })
}

test('projeto que já usava o kit ganha os guias ao virar web e mantém a sua configuração', () => {
  const target = projectWith({ express: '4' })
  sync(target)
  h.write(path.join(target, SETTINGS), JSON.stringify({ ...settings(target), permissions: { deny: ['Bash(rm *)'] } }))
  h.write(path.join(target, 'package.json'), JSON.stringify({ dependencies: { 'react-dom': '18' } }))
  sync(target)

  assert.deepEqual(settings(target).permissions.deny, ['Bash(rm *)', DENY])
  assert.equal(settings(target).enabledPlugins[PLUGIN], true)
})

test('desligar retira os guias e religar os traz de volta', () => {
  const target = projectWith({ 'react-dom': '18' })
  sync(target)
  sync(target, '--no-web-guidance')

  assert.equal(settings(target).enabledPlugins, undefined)
  assert.equal(settings(target).extraKnownMarketplaces, undefined)
  assert.equal(settings(target).permissions?.deny, undefined)
  assert.ok(!h.exists(target, RULE))

  sync(target, '--web-guidance')
  assertHasGuides(target)
  assertNoGrants(target)
})
