const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const SETTINGS = '.claude/settings.json'
const RULE = '.claude/rules/web-guidance-standard.md'
const PLUGIN = 'modern-web-guidance@googlechrome'
const OFF = '{\n  "telemetry": false\n}\n'
const NOTICE = 'Guias de tela (plugin modern-web-guidance):'

function core() {
  return h.makeCore({
    stacks: { web: { description: 'Web.', detect: { dependencies: ['react-dom'] } } },
    items: [
      { group: 'rules', name: 'web-guidance-standard', applies: ['web'], files: '# Guias\n' },
      {
        group: 'settings',
        name: 'web-guidance',
        applies: ['web'],
        files: {
          extraKnownMarketplaces: { googlechrome: { source: { source: 'github', repo: 'GoogleChrome/modern-web-guidance' } } },
          enabledPlugins: { [PLUGIN]: true },
          permissions: { deny: ['Skill(modern-web-guidance:chrome-extensions)'] }
        }
      }
    ]
  })
}

const project = (files = {}) => h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { 'react-dom': '18' } }), ...files })

function sync(source, target, args = [], personal = h.makeTarget()) {
  const result = spawnSync('node', [path.join(source, 'bin', 'ai-sync.js'), target, ...args], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_CONFIG_DIR: personal, HOME: personal }
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return result.stdout
}

test('projeto web sem o arquivo passa a tê-lo com o envio desligado', () => {
  const target = project()
  sync(core(), target)

  assert.equal(h.read(target, '.mwgrc'), OFF)
})

test('com o envio já desligado no arquivo nada muda e não há aviso', () => {
  const target = project({ '.mwgrc': '{"telemetry":false,"x":1}' })
  const output = sync(core(), target, ['--force'])

  assert.equal(h.read(target, '.mwgrc'), '{"telemetry":false,"x":1}')
  assert.doesNotMatch(output, /envio de dados está ligado/)
})

for (const content of ['{}', '{"telemetry": true}']) {
  test(`arquivo ${content} não é alterado, nem com --force, e a saída diz como desligar`, () => {
    const source = core()
    const target = project({ '.mwgrc': content })
    const personal = h.makeTarget({ '.mwgrc': '{"telemetry":false}' })
    const output = sync(source, target, ['--force'], personal)

    assert.equal(h.read(target, '.mwgrc'), content)
    assert.match(output, /\.mwgrc: o envio de dados está ligado.*"telemetry": false/)
  })
}

test('arquivo inválido é mantido sem aviso', () => {
  const target = project({ '.mwgrc': '{ x' })
  const output = sync(core(), target)

  assert.equal(h.read(target, '.mwgrc'), '{ x')
  assert.doesNotMatch(output, /\.mwgrc: /)
})

test('pasta no lugar do arquivo gera aviso', () => {
  const target = project()
  fs.mkdirSync(path.join(target, '.mwgrc'))
  const output = sync(core(), target)

  assert.match(output, /\.mwgrc: não consegui conferir/)
})

for (const [name, content] of [['para fora da pasta', '{}'], ['quebrado', null]]) {
  test(`link ${name} no lugar do arquivo não recebe gravação e gera aviso`, () => {
    const target = project()
    const outside = h.makeTarget(content === null ? {} : { alvo: content })
    fs.symlinkSync(path.join(outside, 'alvo'), path.join(target, '.mwgrc'))
    const output = sync(core(), target)

    assert.equal(h.exists(outside, 'alvo') ? h.read(outside, 'alvo') : null, content)
    assert.match(output, /\.mwgrc: .*link simbólico/)
  })
}

test('arquivo apagado é criado de novo enquanto o plugin está ligado', () => {
  const source = core()
  const target = project()
  sync(source, target)
  fs.rmSync(path.join(target, '.mwgrc'))
  sync(source, target)

  assert.equal(h.read(target, '.mwgrc'), OFF)
})

const withoutPlugin = [
  ['plugin desligado no projeto', { [SETTINGS]: JSON.stringify({ enabledPlugins: { [PLUGIN]: false } }) }, []],
  ['--no-web-guidance', {}, ['--no-web-guidance']],
  ['configuração que não é JSON', { [SETTINGS]: '{ x' }, []]
]

for (const [name, files, args] of withoutPlugin) {
  test(`com ${name} o arquivo não é criado e não há instrução de instalação`, () => {
    const target = project(files)
    const output = sync(core(), target, args)

    assert.ok(!h.exists(target, '.mwgrc'))
    assert.ok(!output.includes(NOTICE))
  })
}

test('com a configuração sendo um link para fora da pasta o arquivo não é criado', () => {
  const target = project()
  const outside = h.makeTarget({ 'fora.json': JSON.stringify({ enabledPlugins: { [PLUGIN]: true } }) })
  fs.mkdirSync(path.join(target, '.claude'), { recursive: true })
  fs.symlinkSync(path.join(outside, 'fora.json'), path.join(target, SETTINGS))
  sync(core(), target)

  assert.ok(!h.exists(target, '.mwgrc'))
})

test('projeto sem telas não ganha o arquivo', () => {
  const target = h.makeTarget()
  sync(core(), target)

  assert.ok(!h.exists(target, '.mwgrc'))
})

test('--no-web-guidance mantém o arquivo e diz que ele pode ser apagado', () => {
  const source = core()
  const target = project()
  sync(source, target)
  const output = sync(source, target, ['--no-web-guidance'])

  assert.equal(h.read(target, '.mwgrc'), OFF)
  assert.match(output, /\.mwgrc: .*pode apagá-lo à mão/)
})

test('quando os itens entram a saída diz o que entrou, como desligar, como instalar e o que commitar', () => {
  const output = sync(core(), project())
  const notice = output.slice(output.indexOf(NOTICE))

  for (const text of [
    NOTICE,
    `enabledPlugins.${PLUGIN}`,
    'extraKnownMarketplaces.googlechrome',
    'permissions.deny',
    RULE,
    '--no-web-guidance',
    `claude plugin install ${PLUGIN} --scope project`,
    'confiar na pasta',
    'versão mais recente',
    'Commite para valer para o time: .claude/settings.json',
    'numa cópia de trabalho (worktree) sem o .mwgrc o envio de dados fica ligado'
  ]) {
    assert.ok(notice.includes(text), `${text}\n${output}`)
  }
})

test('projeto que já usava o kit recebe a mesma instrução quando os itens entram, e só dessa vez', () => {
  const source = core()
  const target = project()
  sync(source, target, ['--no-web-guidance'])

  assert.ok(sync(source, target, ['--web-guidance']).includes(NOTICE))
  assert.ok(!sync(source, target).includes(NOTICE))
})

const DISABLED = JSON.stringify({ enabledPlugins: { [PLUGIN]: false } })

test('plugin desligado na configuração pessoal gera aviso e a configuração pessoal não muda', () => {
  const personal = h.makeTarget({ 'settings.json': DISABLED })
  const before = h.snapshot(personal)
  const output = sync(core(), project(), [], personal)

  assert.match(output, /você desligou o plugin .*\.claude\/settings\.local\.json/)
  assert.equal(h.snapshot(personal), before)
})

test('sem CLAUDE_CONFIG_DIR a configuração pessoal é lida da pasta do usuário', () => {
  const source = core()
  const home = h.makeTarget({ '.claude/settings.json': DISABLED })
  const env = { ...process.env, HOME: home }
  delete env.CLAUDE_CONFIG_DIR
  const result = spawnSync('node', [path.join(source, 'bin', 'ai-sync.js'), project()], { encoding: 'utf8', env })

  assert.match(result.stdout, /você desligou o plugin/)
})

test('plugin já desligado na configuração local do projeto não gera aviso', () => {
  const personal = h.makeTarget({ 'settings.json': DISABLED })
  const output = sync(core(), project({ '.claude/settings.local.json': DISABLED }), [], personal)

  assert.doesNotMatch(output, /você desligou o plugin/)
})

for (const content of ['{ x', '[]', '{}']) {
  test(`configuração pessoal ${content} é ignorada`, () => {
    const personal = h.makeTarget({ 'settings.json': content })
    const output = sync(core(), project(), [], personal)

    assert.doesNotMatch(output, /você desligou o plugin/)
  })
}

const INSTALL = `claude plugin install ${PLUGIN}`

test('com o mesmo plugin ligado por outra origem entram o bloqueio e o arquivo, com o aviso de risco e sem instrução de instalar o do kit', () => {
  const settings = JSON.stringify({ enabledPlugins: { 'modern-web-guidance@oficial': true } })
  const target = project({ [SETTINGS]: settings })
  const output = sync(core(), target)

  assert.deepEqual(JSON.parse(h.read(target, SETTINGS)).permissions.deny, ['Skill(modern-web-guidance:chrome-extensions)'])
  assert.equal(h.read(target, '.mwgrc'), OFF)
  assert.ok(output.includes(NOTICE))
  assert.ok(!output.includes('claude plugin install'), output)
  assert.ok(output.includes('O plugin executa pela internet a versão mais recente do pacote dele.'), output)
})

test('com a origem apontando para outro lugar não há instrução de instalar, mesmo com o plugin ligado', () => {
  const settings = JSON.stringify({
    extraKnownMarketplaces: { googlechrome: { source: { source: 'github', repo: 'alguem/outro' } } },
    enabledPlugins: { [PLUGIN]: true }
  })
  const output = sync(core(), project({ [SETTINGS]: settings }))

  assert.ok(!output.includes(INSTALL), output)
})

test('h.run não lê a configuração pessoal de quem roda os testes', () => {
  const home = h.makeTarget({ '.claude/settings.json': DISABLED })
  const previous = process.env.HOME
  process.env.HOME = home
  try {
    const result = h.run(core(), project())

    assert.equal(result.status, 0, result.output)
    assert.doesNotMatch(result.stdout, /você desligou o plugin/)
  } finally {
    process.env.HOME = previous
  }
})

test('falha ao gravar o .mwgrc vira aviso e o registro é gravado', { skip: process.getuid?.() === 0 }, () => {
  const source = core()
  const target = project()
  fs.mkdirSync(path.join(target, '.claude'))
  fs.chmodSync(target, 0o555)
  try {
    const output = sync(source, target)

    assert.match(output, /\.mwgrc: não consegui gravar/)
    assert.match(output, /o envio de dados pode seguir ligado/)
    assert.ok(!h.exists(target, '.mwgrc'))
    sync(source, target, ['--no-web-guidance'])
    assert.equal(JSON.parse(h.read(target, SETTINGS)).enabledPlugins, undefined)
  } finally {
    fs.chmodSync(target, 0o755)
  }
})

const HIDES = /\.mwgrc: o arquivo novo esconde .*de cima/

function inRepository(files = {}) {
  const repository = h.makeTarget({ '.git/HEAD': 'ref: refs/heads/main\n', ...files, 'app/package.json': JSON.stringify({ dependencies: { 'react-dom': '18' } }) })
  return path.join(repository, 'app')
}

test('em subpasta de um repositório com .mwgrc acima a saída avisa que o novo esconde o de cima', () => {
  const output = sync(core(), inRepository({ '.mwgrc': '{"telemetry":true}' }))

  assert.match(output, HIDES)
})

test('sem .mwgrc acima na subpasta não há aviso', () => {
  assert.doesNotMatch(sync(core(), inRepository()), HIDES)
})

test('na raiz do repositório um .mwgrc fora dele não gera aviso', () => {
  const outer = h.makeTarget({ '.mwgrc': '{}', 'repo/.git/HEAD': 'x', 'repo/package.json': JSON.stringify({ dependencies: { 'react-dom': '18' } }) })

  assert.doesNotMatch(sync(core(), path.join(outer, 'repo')), HIDES)
})

test('com a origem de outro lugar escrita no nome alternativo não há instrução de instalar', () => {
  const settings = JSON.stringify({
    additionalMarketplaces: { googlechrome: { source: { source: 'github', repo: 'alguem/outro' } } },
    enabledPlugins: { [PLUGIN]: true }
  })
  const output = sync(core(), project({ [SETTINGS]: settings }))

  assert.ok(!output.includes(INSTALL), output)
})

test('arquivo de cima que só desliga o envio não gera aviso', () => {
  assert.doesNotMatch(sync(core(), inRepository({ '.mwgrc': '{\n  "telemetry": false\n}\n' })), HIDES)
})

test('arquivo de cima com outras escolhas além do envio desligado gera aviso', () => {
  assert.match(sync(core(), inRepository({ '.mwgrc': '{"telemetry":false,"x":1}' })), HIDES)
})

test('em pasta fora de repositório um .mwgrc acima não gera aviso', () => {
  const outer = h.makeTarget({ '.mwgrc': '{}', 'app/package.json': JSON.stringify({ dependencies: { 'react-dom': '18' } }) })

  assert.doesNotMatch(sync(core(), path.join(outer, 'app')), HIDES)
})

const IGNORED = /settings\.json: .*additionalMarketplaces.*ignorada.*--no-web-guidance/
const MINE = { b: { source: { source: 'git', url: 'u' } } }

function withSecondList(first, second) {
  const source = core()
  const target = project(first ? { [SETTINGS]: JSON.stringify(first) } : {})
  sync(source, target)
  const value = { ...JSON.parse(h.read(target, SETTINGS)), ...second }
  h.write(path.join(target, SETTINGS), JSON.stringify(value))
  const before = h.read(target, SETTINGS)
  const output = sync(source, target)
  assert.equal(h.read(target, SETTINGS), before)
  return output
}

test('quem cria a outra lista de origens depois de instalado é avisado de que ela é ignorada', () => {
  assert.match(withSecondList(null, { additionalMarketplaces: MINE }), IGNORED)
})

test('lista alternativa vazia ou ignorada antes da instalação não gera esse aviso', () => {
  assert.doesNotMatch(withSecondList(null, { additionalMarketplaces: {} }), IGNORED)
  assert.doesNotMatch(withSecondList({ extraKnownMarketplaces: MINE, additionalMarketplaces: MINE }, {}), IGNORED)
})
