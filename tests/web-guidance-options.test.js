const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const h = require('./helpers')

afterEach(h.cleanup)

const RULE = '.claude/rules/web-guidance-standard.md'
const LOCK = '.claude/claude-kit.lock.json'
const NO_EFFECT = 'As opções de guias de tela não têm efeito neste projeto, que não é web; a escolha vale se ele ganhar telas.'

const options = (target) => JSON.parse(h.read(target, LOCK)).options

function core() {
  return h.makeCore({
    stacks: { web: { description: 'Web.', detect: { dependencies: ['react-dom'] } } },
    items: [
      { group: 'rules', name: 'general-standard', files: '# Geral\n' },
      { group: 'rules', name: 'web-guidance-standard', applies: ['web'], files: '# Guias\n' }
    ],
    profiles: {
      screens: { agents: [], rules: ['general-standard', 'web-guidance-standard'], skills: [], settings: [], github: [] },
      plain: { agents: [], rules: ['general-standard'], skills: [], settings: [], github: [] }
    }
  })
}

const webProject = () => h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { 'react-dom': '18' } }) })

function sync(source, target, ...args) {
  const result = h.run(source, target, ...args)
  assert.equal(result.status, 0, result.output)
  return result.stdout
}

for (const [mode, args] of [['detecção', []], ['perfil que lista a regra pelo nome', ['--profile', 'screens']]]) {
  test(`--no-web-guidance não instala a regra e guarda a escolha, com ${mode}`, () => {
    const source = core()
    const target = webProject()
    sync(source, target, ...args, '--no-web-guidance')

    assert.ok(!h.exists(target, RULE))
    assert.equal(options(target).webGuidance, false)

    sync(source, target, ...args)
    assert.ok(!h.exists(target, RULE))
    assert.equal(options(target).webGuidance, false)
  })
}

test('--no-web-guidance retira a regra já instalada e --web-guidance a traz de volta', () => {
  const source = core()
  const target = webProject()
  sync(source, target)
  assert.ok(h.exists(target, RULE))

  sync(source, target, '--no-web-guidance')
  assert.ok(!h.exists(target, RULE))

  sync(source, target, '--web-guidance')
  assert.ok(h.exists(target, RULE))
  assert.equal(options(target)?.webGuidance, undefined)
})

test('--no-web-guidance mantém a regra editada e avisa', () => {
  const source = core()
  const target = webProject()
  sync(source, target)
  h.write(`${target}/${RULE}`, '# Guias\n\n- Regra minha.\n')
  const output = sync(source, target, '--no-web-guidance')

  assert.equal(h.read(target, RULE), '# Guias\n\n- Regra minha.\n')
  assert.match(output, /web-guidance-standard\.md: .*você editou este arquivo/)
})

test('--chrome-extensions guarda a escolha e --no-chrome-extensions a desfaz', () => {
  const source = core()
  const target = webProject()
  sync(source, target, '--chrome-extensions')
  assert.equal(options(target).chromeExtensions, true)

  sync(source, target)
  assert.equal(options(target).chromeExtensions, true)

  sync(source, target, '--no-chrome-extensions')
  assert.equal(options(target)?.chromeExtensions, undefined)
})

test('com opções contrárias na mesma linha vale a última', () => {
  const source = core()
  const target = webProject()

  sync(source, target, '--no-web-guidance', '--web-guidance', '--chrome-extensions', '--no-chrome-extensions')
  assert.ok(h.exists(target, RULE))
  assert.equal(options(target), undefined)

  sync(source, target, '--web-guidance', '--no-web-guidance', '--no-chrome-extensions', '--chrome-extensions')
  assert.ok(!h.exists(target, RULE))
  assert.deepEqual(options(target), { chromeExtensions: true, webGuidance: false })
})

test('sem opção digitada o registro não ganha chave nova', () => {
  const source = core()
  const target = webProject()
  sync(source, target)

  assert.equal(options(target), undefined)
})

for (const flag of ['--no-web-guidance', '--chrome-extensions']) {
  test(`em projeto sem telas ${flag} é guardada, nada é instalado e a saída diz que não tem efeito`, () => {
    const source = core()
    const target = h.makeTarget()
    const output = sync(source, target, flag)

    assert.ok(!h.exists(target, RULE))
    assert.ok(options(target))
    assert.ok(output.includes(NO_EFFECT), output)
  })
}

test('em projeto web a saída não diz que a opção não tem efeito', () => {
  const output = sync(core(), webProject(), '--no-web-guidance')

  assert.ok(!output.includes(NO_EFFECT))
})

test('a ajuda cita as quatro opções', () => {
  const output = sync(core(), null, '--help')

  for (const flag of ['--web-guidance', '--no-web-guidance', '--chrome-extensions', '--no-chrome-extensions']) {
    assert.ok(output.includes(flag), flag)
  }
})
