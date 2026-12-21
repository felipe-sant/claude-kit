const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const h = require('./helpers')

afterEach(h.cleanup)

const FLAG = 'CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS'
const RULE = '.claude/rules/format-standard.md'
const LINE = 'Padrão de estilo de código ligado (--format).'

function core() {
  return h.makeCore({
    stacks: {
      format: { description: 'Padrão de estilo de código, ligado só pela opção --format.' },
      react: { description: 'React.', detect: { dependencies: ['react'] } }
    },
    items: [
      { group: 'rules', name: 'general-standard', files: '# Geral\n' },
      { group: 'rules', name: 'react-standard', applies: ['react'], files: '# React\n' },
      { group: 'rules', name: 'format-standard', applies: ['format'], files: '# Padrão de estilo de código\n' }
    ],
    profiles: { basic: { agents: [], rules: ['general-standard'], skills: [], settings: [], github: [] } }
  })
}

const packageWith = (dependency) => JSON.stringify({ dependencies: { [dependency]: '1.0.0' } })

test('com --format sem perfil o projeto recebe a regra de estilo e o relatório diz que o padrão foi ligado', () => {
  const target = h.makeTarget()
  const result = h.run(core(), target, '--format')

  assert.equal(result.status, 0, result.output)
  assert.ok(h.exists(target, RULE))
  assert.ok(h.exists(target, '.claude/rules/general-standard.md'))
  assert.ok(JSON.parse(h.read(target, '.claude/claude-kit.lock.json')).files[RULE])
  assert.match(result.stdout, /Criados:[\s\S]*format-standard\.md/)
  assert.match(result.stdout, /Stacks detectadas: nenhuma/)
  assert.doesNotMatch(result.stdout, /foi aplicado só o que vale para qualquer projeto/)
  assert.ok(result.stdout.includes(LINE))
})

test('sem --format a regra de estilo não é instalada e o relatório não cita o padrão', () => {
  const target = h.makeTarget()
  const result = h.run(core(), target)

  assert.ok(!h.exists(target, RULE))
  assert.match(result.stdout, /foi aplicado só o que vale para qualquer projeto/)
  assert.ok(!result.stdout.includes(LINE))
})

test('com --format em projeto React as stacks detectadas não citam o padrão de estilo', () => {
  const target = h.makeTarget({ 'package.json': packageWith('react') })
  const result = h.run(core(), target, '--format')

  assert.ok(h.exists(target, RULE))
  assert.ok(h.exists(target, '.claude/rules/react-standard.md'))
  assert.match(result.stdout, /Stacks detectadas: react\n/)
})

test('com --profile e --format o projeto recebe o perfil e a regra de estilo uma única vez', () => {
  const target = h.makeTarget()
  const result = h.run(core(), target, '--profile', 'basic', '--format')
  const files = Object.keys(JSON.parse(h.read(target, '.claude/claude-kit.lock.json')).files)

  assert.equal(result.status, 0, result.output)
  assert.deepEqual(files.filter((file) => file === RULE), [RULE])
  assert.ok(h.exists(target, '.claude/rules/general-standard.md'))
  assert.ok(result.stdout.includes(LINE))
})

test('com --profile sem --format a regra de estilo não é instalada', () => {
  const target = h.makeTarget()
  h.run(core(), target, '--profile', 'basic')

  assert.ok(!h.exists(target, RULE))
})

test('--format não cria arquivo de configuração de Prettier, oxlint nem TypeScript', () => {
  const target = h.makeTarget()
  h.run(core(), target, '--format')
  const unwanted = ['.prettierrc', '.prettierrc.json', 'prettier.config.js', '.oxlintrc.json', 'tsconfig.json']

  for (const file of unwanted) assert.ok(!h.exists(target, file), file)
})

test('arquivo do usuário com o nome da regra é mantido com aviso e --force o sobrescreve', () => {
  const target = h.makeTarget({ [RULE]: 'meu texto\n' })
  const kept = h.run(core(), target, '--format')

  assert.equal(h.read(target, RULE), 'meu texto\n')
  assert.match(kept.stdout, /Deixados como estavam:[\s\S]*format-standard\.md/)
  assert.match(kept.stdout, /já existe um arquivo seu com esse nome/)

  const forced = h.run(core(), target, '--format', '--force')

  assert.equal(h.read(target, RULE), '# Padrão de estilo de código\n')
  assert.match(forced.stdout, /Sobrescritos \(--force\):[\s\S]*format-standard\.md/)
})

test('regra de estilo editada pelo usuário é mantida com aviso ao sincronizar de novo com --format', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  h.write(`${target}/${RULE}`, 'editado\n')
  const result = h.run(sourceCore, target, '--format')

  assert.equal(h.read(target, RULE), 'editado\n')
  assert.match(result.stdout, /você editou este arquivo/)
})

test('sincronizar de novo com --format sem mudança diz que está tudo em dia e não altera nada', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  const before = h.snapshot(target)
  const result = h.run(sourceCore, target, '--format')

  assert.equal(h.snapshot(target), before)
  assert.match(result.stdout, /Tudo em dia, nada mudou\./)
})

test('--format junto com --teams liga as duas coisas', () => {
  const target = h.makeTarget()
  h.run(core(), target, '--format', '--teams')

  assert.ok(h.exists(target, RULE))
  assert.equal(JSON.parse(h.read(target, '.claude/settings.local.json')).env[FLAG], '1')
})

test('projeto com dependência chamada format e sem a opção não recebe a regra de estilo', () => {
  const target = h.makeTarget({ 'package.json': packageWith('format') })
  h.run(core(), target)

  assert.ok(!h.exists(target, RULE))
})

test('--help cita --format e o que ela instala', () => {
  const result = h.run(core(), null, '--help')

  assert.equal(result.status, 0)
  assert.match(result.stdout, /--format instala a regra de padrão de estilo de código/)
})
