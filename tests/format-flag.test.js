const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const h = require('./helpers')

afterEach(h.cleanup)

const FLAG = 'CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS'
const RULE = '.claude/rules/format-standard.md'
const LINE = 'Padrão de estilo de código ligado (para desligar, use --no-format).'
const OFF_LINE = 'Padrão de estilo de código desligado (--no-format).'
const LOCK = '.claude/claude-kit.lock.json'

const lock = (target) => JSON.parse(h.read(target, LOCK))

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
    profiles: {
      basic: { agents: [], rules: ['general-standard'], skills: [], settings: [], github: [] },
      withformat: { agents: [], rules: ['general-standard', 'format-standard'], skills: [], settings: [], github: [] }
    }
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

test('com perfil que já lista a regra de estilo e --format ela é instalada e registrada uma única vez', () => {
  const target = h.makeTarget()
  const result = h.run(core(), target, '--profile', 'withformat', '--format')
  const created = result.stdout.split('\n').map((line) => line.trim()).filter((line) => line === RULE)

  assert.equal(result.status, 0, result.output)
  assert.deepEqual(created, [RULE])
  assert.equal(Object.keys(lock(target).files).filter((file) => file === RULE).length, 1)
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

test('depois de --format a sincronização sem opção mantém a regra e a escolha no registro', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  const result = h.run(sourceCore, target)

  assert.ok(h.exists(target, RULE))
  assert.deepEqual(lock(target).options, { format: true })
  assert.ok(result.stdout.includes(LINE))
  assert.doesNotMatch(result.stdout, /Removidos:/)
})

test('--format grava options.format no registro depois de files e settings', () => {
  const target = h.makeTarget()
  h.run(core(), target, '--format')
  const keys = Object.keys(lock(target))

  assert.deepEqual(lock(target).options, { format: true })
  assert.equal(keys[keys.length - 1], 'options')
})

test('sem --format o registro não tem a chave options', () => {
  const target = h.makeTarget()
  h.run(core(), target)

  assert.equal(lock(target).options, undefined)
})

test('com o padrão ligado, sincronizar de novo sem opção e sem mudança não altera nada e diz que está tudo em dia', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  const before = h.snapshot(target)
  const result = h.run(sourceCore, target)

  assert.equal(h.snapshot(target), before)
  assert.match(result.stdout, /Tudo em dia, nada mudou\./)
  assert.ok(result.stdout.includes(LINE))
})

test('com o padrão ligado e perfil, sincronizar sem opção mantém a regra', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--profile', 'basic', '--format')
  h.run(sourceCore, target, '--profile', 'basic')

  assert.ok(h.exists(target, RULE))
  assert.deepEqual(lock(target).options, { format: true })
})

test('--no-format remove a regra não editada, apaga a escolha do registro e diz que desligou', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  const result = h.run(sourceCore, target, '--no-format')

  assert.ok(!h.exists(target, RULE))
  assert.equal(lock(target).options, undefined)
  assert.match(result.stdout, /Removidos:[\s\S]*format-standard\.md/)
  assert.ok(result.stdout.includes(OFF_LINE))
})

test('a sincronização depois de --no-format não traz a regra de volta', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  h.run(sourceCore, target, '--no-format')
  const result = h.run(sourceCore, target)

  assert.ok(!h.exists(target, RULE))
  assert.ok(!result.stdout.includes(OFF_LINE))
  assert.ok(!result.stdout.includes(LINE))
})

test('--no-format com a regra editada não a apaga, avisa e apaga a escolha do registro', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  h.write(`${target}/${RULE}`, 'editado\n')
  const result = h.run(sourceCore, target, '--no-format')

  assert.equal(h.read(target, RULE), 'editado\n')
  assert.match(result.stdout, /deixou de valer para este projeto \(por tipo, tecnologia, perfil ou opção\), mas você editou este arquivo; mantive e você pode apagá-lo/)
  assert.doesNotMatch(result.stdout, /saiu do claude-kit/)
  assert.equal(lock(target).options, undefined)
})

test('--no-format em projeto que nunca ligou o padrão não muda nada', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target)
  const before = h.snapshot(target)
  const result = h.run(sourceCore, target, '--no-format')

  assert.equal(h.snapshot(target), before)
  assert.ok(!result.stdout.includes(OFF_LINE))
  assert.ok(!result.stdout.includes(LINE))
})

test('registro sem options deixa o padrão desligado', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target)
  h.run(sourceCore, target)

  assert.ok(!h.exists(target, RULE))
})

test('com --format e --no-format juntos vale a última da linha de comando', () => {
  const offLast = h.makeTarget()
  h.run(core(), offLast, '--format', '--no-format')
  const onLast = h.makeTarget()
  h.run(core(), onLast, '--no-format', '--format')

  assert.ok(!h.exists(offLast, RULE))
  assert.ok(h.exists(onLast, RULE))
})

test('registro apagado depois de ligar: sem opção não toca na regra e com --format ela volta a ser acompanhada', () => {
  const target = h.makeTarget()
  const sourceCore = core()
  h.run(sourceCore, target, '--format')
  fs.rmSync(`${target}/${LOCK}`)
  h.run(sourceCore, target)

  assert.equal(h.read(target, RULE), '# Padrão de estilo de código\n')
  assert.equal(lock(target).options, undefined)

  h.run(sourceCore, target, '--format')

  assert.equal(h.read(target, RULE), '# Padrão de estilo de código\n')

  assert.ok(lock(target).files[RULE])
  assert.deepEqual(lock(target).options, { format: true })
})

test('--help cita --no-format e o que ela faz', () => {
  const result = h.run(core(), null, '--help')

  assert.match(result.stdout, /--no-format a desliga e retira a regra, se você não a editou/)
})
