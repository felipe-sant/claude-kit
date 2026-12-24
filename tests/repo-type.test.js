const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')
const PACKAGE_RULES = require('./package-rule-names')

afterEach(h.cleanup)

const TYPES = {
  app: { description: 'Aplicação.', default: true },
  package: { description: 'Pacote publicado.', detect: { publishable: true } },
  service: { description: 'Serviço.' }
}

function checkCore({ types = TYPES, stacks = {}, items = [] } = {}) {
  return h.makeCore({ types, stacks, items })
}

const check = (core) => h.run(core, null, '--check')

test('a checagem do catálogo aceita um item com applies de tipo', () => {
  const core = checkCore({
    items: [
      { group: 'agents', name: 'publisher', applies: ['package'], files: 'a\n' },
      { group: 'rules', name: 'package-standard', applies: ['package'], files: '# P\n' },
      { group: 'skills', name: 'release', applies: ['package', 'service'], files: { 'SKILL.md': 's\n' } }
    ]
  })

  const result = check(core)

  assert.equal(result.status, 0, result.output)
})

test('a checagem do catálogo sem a lista de tipos continua passando', () => {
  const result = check(checkCore({ types: null }))

  assert.equal(result.status, 0, result.output)
})

const INVALID_CATALOGS = [
  ['sem tipo padrão', { types: { app: { description: 'A.' } } }, /exatamente um tipo padrão/],
  ['com dois tipos padrão', { types: { app: { description: 'A.', default: true }, service: { description: 'S.', default: true } } }, /exatamente um tipo padrão/],
  ['com tipo sem descrição', { types: { app: { default: true } } }, /types\/app: falta "description"/],
  ['com detect de chave desconhecida', { types: { app: { description: 'A.', default: true, detect: { private: true } } } }, /types\/app: chave desconhecida em "detect": private/],
  ['com tipo de mesmo nome de uma stack', { stacks: { app: { description: 'Stack.' } } }, /types\/app: já existe uma stack com esse nome/],
  ['com applies que não é stack nem tipo', { items: [{ group: 'rules', name: 'r', applies: ['library'], files: '# R\n' }] }, /rules\/r: "library" não está em "stacks" nem em "types"/],
  ['com modelo de configuração ligado a um tipo', { items: [{ group: 'settings', name: 's', applies: ['package'], files: {} }] }, /settings\/s: só agentes, regras e skills podem ser ligados a um tipo \("package"\)/],
  ['com arquivo do GitHub ligado a um tipo', { items: [{ group: 'github', name: 'g', applies: ['package'], target: '.github/g.md', files: 'g\n' }] }, /github\/g: só agentes, regras e skills podem ser ligados a um tipo \("package"\)/]
]

for (const [situation, overrides, message] of INVALID_CATALOGS) {
  test(`a checagem do catálogo falha ${situation}`, () => {
    const result = check(checkCore(overrides))

    assert.equal(result.status, 1, result.output)
    assert.match(result.output, message)
  })
}

test('a checagem do catálogo falha com gancho ligado a um tipo', () => {
  const core = checkCore()
  h.setContent(core, 'hooks/g.cjs', 'x\n')
  const catalog = JSON.parse(h.read(core, 'catalog.json'))
  catalog.hooks = { g: { path: 'hooks/g.cjs', applies: ['package'], description: 'g' } }
  h.setContent(core, 'catalog.json', JSON.stringify(catalog))

  const result = check(core)

  assert.equal(result.status, 1, result.output)
  assert.match(result.output, /hooks\/g: só agentes, regras e skills podem ser ligados a um tipo/)
})

const LOCK = '.claude/claude-kit.lock.json'
const AGENT = '.claude/agents/publisher.md'
const RULE = '.claude/rules/package-standard.md'
const SKILL = '.claude/skills/release/SKILL.md'
const TYPE_FILES = [AGENT, RULE, SKILL]
const FLAG = 'CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS'
const NOTHING_CHANGED = /Tudo em dia, nada mudou\./
const ONLY_GENERAL = /foi aplicado só o que vale para qualquer projeto/

const lock = (target) => JSON.parse(h.read(target, LOCK))
const typeLine = (type, origin) => `Tipo do repositório: ${type} (${origin}). Para mudar, use --type <tipo>.`
const publishable = (extra = {}) => ({ 'package.json': JSON.stringify({ name: 'lib', version: '1.0.0', files: ['index.js'], ...extra }) })

const basicProfile = { agents: [], rules: ['general-standard'], skills: [], settings: [], github: [] }

function typedCore({ types = TYPES, withTypeItems = true, profiles } = {}) {
  return h.makeCore({
    types,
    stacks: {
      format: { description: 'Estilo.' },
      'test-filter': { description: 'Filtro.' },
      react: { description: 'React.', detect: { dependencies: ['react'] } }
    },
    items: [
      { group: 'rules', name: 'general-standard', files: '# Geral\n' },
      { group: 'rules', name: 'react-standard', applies: ['react'], files: '# React\n' },
      { group: 'rules', name: 'format-standard', applies: ['format'], files: '# Estilo\n' },
      ...(withTypeItems
        ? [
            { group: 'agents', name: 'publisher', applies: ['package'], files: 'publisher\n' },
            { group: 'rules', name: 'package-standard', applies: ['package'], files: '# Pacote\n' },
            { group: 'skills', name: 'release', applies: ['package'], files: { 'SKILL.md': 'release\n' } }
          ]
        : [])
    ],
    profiles: profiles || {
      basic: basicProfile,
      listed: { ...basicProfile, rules: ['general-standard', 'package-standard'] }
    }
  })
}

function sync(core, target, ...args) {
  const result = h.run(core, target, ...args)
  assert.equal(result.status, 0, result.output)
  return result
}

const assertHasTypeFiles = (target, expected) => {
  for (const file of TYPE_FILES) assert.equal(h.exists(target, file), expected, file)
}

test('com --type package o projeto recebe o item do tipo e o registro guarda o tipo', () => {
  const core = typedCore()
  const target = h.makeTarget()

  const result = sync(core, target, '--type', 'package')

  assertHasTypeFiles(target, true)
  assert.equal(lock(target).options.type, 'package')
  for (const file of TYPE_FILES) assert.ok(lock(target).files[file], file)
  assert.ok(result.output.includes(typeLine('package', 'informado')), result.output)
})

for (const type of ['app', 'service']) {
  test(`com --type ${type} o que é só de pacote publicado não entra`, () => {
    const target = h.makeTarget()

    const result = sync(typedCore(), target, '--type', type)

    assertHasTypeFiles(target, false)
    assert.equal(lock(target).options.type, type)
    assert.ok(result.output.includes(typeLine(type, 'informado')), result.output)
  })
}

for (const profile of ['basic', 'listed']) {
  test(`com o perfil ${profile} o item do tipo entra uma vez só`, () => {
    const target = h.makeTarget()

    const result = sync(typedCore(), target, '--type', 'package', '--profile', profile)

    assertHasTypeFiles(target, true)
    assert.equal(result.output.split(`  ${RULE}\n`).length, 2, result.output)
  })
}

const REFUSED = [
  ['um valor fora da lista', ['--type', 'library'], 'Tipo "library" não é aceito. Tipos aceitos: app, package, service.'],
  ['um valor em maiúsculas', ['--type', 'Package'], 'Tipo "Package" não é aceito. Tipos aceitos: app, package, service.'],
  ['um valor com espaço', ['--type', 'package '], 'Tipo "package " não é aceito. Tipos aceitos: app, package, service.'],
  ['um valor vazio', ['--type', ''], 'Tipo "" não é aceito. Tipos aceitos: app, package, service.'],
  ['outra opção no lugar do valor', ['--type', '--force'], 'Falta o tipo depois de --type. Tipos aceitos: app, package, service.'],
  ['nada depois da opção', ['--type'], 'Falta o tipo depois de --type. Tipos aceitos: app, package, service.']
]

for (const [situation, args, message] of REFUSED) {
  test(`--type com ${situation} é recusado sem copiar nem alterar nada`, () => {
    const core = typedCore()
    const empty = h.makeTarget()
    const synced = h.makeTarget()
    sync(core, synced, '--type', 'package')
    const before = h.snapshot(synced)

    for (const target of [empty, synced]) {
      const result = h.run(core, target, ...args)

      assert.equal(result.status, 1, result.output)
      assert.ok(result.stderr.includes(message), result.output)
    }
    assert.equal(h.exists(empty, '.claude'), false)
    assert.equal(h.snapshot(synced), before)
  })
}

test('a última --type da linha de comando vence', () => {
  const target = h.makeTarget()

  sync(typedCore(), target, '--type', 'library', '--type', 'service')

  assert.equal(lock(target).options.type, 'service')
})

for (const profile of [[], ['--profile', 'basic']]) {
  test(`o tipo guardado vale na rodada seguinte ${profile.length ? 'com' : 'sem'} perfil`, () => {
    const core = typedCore()
    const target = h.makeTarget(publishable())
    sync(core, target, '--type', 'service', ...profile)
    const before = h.snapshot(target)

    const result = sync(core, target, ...profile)

    assert.ok(result.output.includes(typeLine('service', 'guardado')), result.output)
    assert.match(result.output, NOTHING_CHANGED)
    assert.equal(h.snapshot(target), before)
  })
}

test('repetir o mesmo --type não muda nada', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'package')
  const before = h.snapshot(target)

  const result = sync(core, target, '--type', 'package')

  assert.match(result.output, NOTHING_CHANGED)
  assert.doesNotMatch(result.output, /mudou de/)
  assert.equal(h.snapshot(target), before)
})

for (const signal of [{ files: ['index.js'] }, { publishConfig: { access: 'public' } }, { bin: 'cli.js' }, { exports: './index.js' }]) {
  test(`pacote publicável com ${Object.keys(signal)[0]} é descoberto e guardado`, () => {
    const target = h.makeTarget({ 'package.json': JSON.stringify({ name: 'lib', version: '1.0.0', ...signal }) })

    const result = sync(typedCore(), target)

    assertHasTypeFiles(target, true)
    assert.equal(lock(target).options.type, 'package')
    assert.ok(result.output.includes(typeLine('package', 'descoberto')), result.output)
  })
}

const NOT_DISCOVERED = [
  ['pacote privado', publishable({ private: true })],
  ['pacote sem sinal de publicação', { 'package.json': JSON.stringify({ name: 'lib', version: '1.0.0' }) }],
  ['pacote sem nome', { 'package.json': JSON.stringify({ version: '1.0.0', files: [] }) }],
  ['pacote sem versão', { 'package.json': JSON.stringify({ name: 'lib', files: [] }) }],
  ['pacote só em subpasta', { 'lib/package.json': JSON.stringify({ name: 'lib', version: '1.0.0', files: [] }) }],
  ['projeto só de Composer', { 'composer.json': JSON.stringify({ name: 'a/b', version: '1.0.0', bin: ['x'] }) }],
  ['raiz com workspaces do npm', publishable({ workspaces: ['packages/*'] })],
  ['raiz com vários pacotes do pnpm', { ...publishable(), 'pnpm-workspace.yaml': 'packages:\n  - packages/*\n' }],
  ['raiz com a lista de pacotes do pnpm depois de outro ajuste', { ...publishable(), 'pnpm-workspace.yaml': 'nodeLinker: hoisted\r\npackages: [packages/*]\r\n' }],
  ['raiz com a lista de pacotes do pnpm entre aspas e com marca de ordem de bytes', { ...publishable(), 'pnpm-workspace.yaml': '\uFEFF"packages" :\n- apps/*\n' }],
  ['raiz com o arquivo do pnpm escrito entre chaves', { ...publishable(), 'pnpm-workspace.yaml': '# ajustes\n{ packages: [a] }\n' }],
  ['raiz com o arquivo do pnpm ilegível', { ...publishable(), 'pnpm-workspace.yaml/x': 'x\n' }],
  ['arquivo de pacote ilegível', { 'package.json': '{ quebrado' }],
  ['arquivo de pacote que não é um objeto', { 'package.json': 'null' }]
]

for (const [situation, files] of NOT_DISCOVERED) {
  test(`${situation} não é descoberto como pacote publicado`, () => {
    const target = h.makeTarget(files)

    const result = sync(typedCore(), target, '--profile', 'basic')

    assertHasTypeFiles(target, false)
    assert.ok(result.output.includes(typeLine('app', 'padrão, sem pergunta em automação')), result.output)
    assert.equal(lock(target).options, undefined)
  })
}

const SETTINGS_ONLY = ['', 'nodeLinker: hoisted\n', '# packages: comentado\ncatalog:\n  packages: 1.0.0\nonlyBuiltDependencies:\n  - esbuild\n']

for (const [index, content] of SETTINGS_ONLY.entries()) {
  test(`arquivo do pnpm só com ajustes (${index + 1}) não impede a descoberta do pacote`, () => {
    const target = h.makeTarget({ ...publishable(), 'pnpm-workspace.yaml': content })

    sync(typedCore(), target)

    assert.equal(lock(target).options.type, 'package')
  })
}

test('dependência com o nome de um tipo não muda o tipo', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { package: '1', service: '1' } }) })

  const result = sync(typedCore(), target)

  assertHasTypeFiles(target, false)
  assert.ok(result.output.includes(typeLine('app', 'padrão, sem pergunta em automação')), result.output)
  assert.match(result.output, /Stacks detectadas: nenhuma/)
})

test('sem tipo e sem terminal o registro fica byte a byte igual ao de um catálogo sem tipos', () => {
  const typed = h.makeTarget()
  const untyped = h.makeTarget()

  const after = sync(typedCore({ withTypeItems: false }), typed)
  const before = sync(typedCore({ types: null, withTypeItems: false }), untyped)

  assert.equal(h.read(typed, LOCK), h.read(untyped, LOCK))
  const lines = (result, target) => result.output.split(target).join('<pasta>').split('\n')
  assert.deepEqual(lines(after, typed).filter((line) => !line.startsWith('Tipo do repositório')), lines(before, untyped))
})

test('um registro de versão anterior, sem tipo, continua igual depois de sincronizar de novo', () => {
  const target = h.makeTarget()
  sync(typedCore({ types: null, withTypeItems: false }), target, '--format')
  const before = h.snapshot(target)

  const result = sync(typedCore({ withTypeItems: false }), target)

  assert.match(result.output, NOTHING_CHANGED)
  assert.equal(h.snapshot(target), before)
})

test('com --type o registro guarda o tipo mesmo quando nada é instalado', () => {
  const target = h.makeTarget()
  const core = h.makeCore({ types: TYPES })

  sync(core, target, '--type', 'service')

  assert.deepEqual(lock(target), { files: {}, options: { type: 'service' } })
})

test('tipo guardado que não é mais aceito gera aviso e o tipo é decidido de novo', () => {
  const core = typedCore()
  const target = h.makeTarget(publishable())
  sync(core, target)
  h.write(`${target}/${LOCK}`, JSON.stringify({ ...lock(target), options: { type: 'library' } }))

  const result = sync(core, target)

  assert.ok(result.output.includes('.claude/claude-kit.lock.json: o tipo guardado "library" não é mais aceito; usei package.'), result.output)
  assert.doesNotMatch(result.output, /mudou de/)
  assert.equal(lock(target).options.type, 'package')
})

test('trocar o tipo retira o que não foi editado e mostra a mudança', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'package')

  const result = sync(core, target, '--type', 'app')

  assertHasTypeFiles(target, false)
  assert.equal(lock(target).options.type, 'app')
  assert.equal(lock(target).files[RULE], undefined)
  assert.match(result.output, /Removidos:/)
  assert.ok(result.output.includes(`Tipo do repositório mudou de package para app.\n${typeLine('app', 'informado')}`), result.output)
})

test('trocar o tipo sem mudança de arquivo não diz que nada mudou', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'app')

  const result = sync(core, target, '--type', 'service')

  assert.ok(result.output.includes('Tipo do repositório mudou de app para service.'), result.output)
  assert.doesNotMatch(result.output, NOTHING_CHANGED)
})

test('trocar o tipo mantém o que o usuário editou, inclusive na volta ao tipo anterior', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'package')
  h.write(`${target}/${RULE}`, '# Minha versão\n')

  const away = sync(core, target, '--type', 'app')

  assert.equal(h.read(target, RULE), '# Minha versão\n')
  assert.equal(h.exists(target, AGENT), false)
  assert.equal(lock(target).options.type, 'app')
  assert.ok(away.output.includes(`${RULE}: deixou de valer para este projeto (por tipo, tecnologia, perfil ou opção), mas você editou este arquivo; mantive e você pode apagá-lo.`), away.output)
  assert.ok(!away.output.includes('saiu do claude-kit'), away.output)

  const back = sync(core, target, '--type', 'package')

  assert.equal(h.read(target, RULE), '# Minha versão\n')
  assert.ok(back.output.includes(`${RULE}: já existe um arquivo seu com esse nome`), back.output)
})

test('arquivo do usuário no caminho do item do tipo é mantido e só --force o sobrescreve', () => {
  const core = typedCore()
  const target = h.makeTarget({ [RULE]: '# Do usuário\n' })

  const kept = sync(core, target, '--type', 'package')

  assert.equal(h.read(target, RULE), '# Do usuário\n')
  assert.ok(kept.output.includes(`${RULE}: já existe um arquivo seu com esse nome`), kept.output)

  const forced = sync(core, target, '--force')

  assert.equal(h.read(target, RULE), '# Pacote\n')
  assert.ok(forced.output.includes(`Sobrescritos (--force):\n  ${RULE}`), forced.output)
})

test('item do tipo retirado do catálogo sai se não foi editado e fica se foi', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'package')
  h.write(`${target}/${RULE}`, '# Minha versão\n')
  h.removeItem(core, 'rules', 'package-standard')
  h.removeItem(core, 'agents', 'publisher')

  sync(core, target)

  assert.equal(h.read(target, RULE), '# Minha versão\n')
  assert.equal(h.exists(target, AGENT), false)
})

test('com o registro apagado o tipo é decidido de novo e nada instalado é apagado', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'package')
  fs.rmSync(`${target}/${LOCK}`)

  const result = sync(core, target)

  assertHasTypeFiles(target, true)
  assert.ok(result.output.includes(typeLine('app', 'padrão, sem pergunta em automação')), result.output)
})

test('a lista de stacks detectadas não cita o tipo e a frase do que vale para todos some quando o tipo instala algo', () => {
  const core = typedCore()

  const withContent = sync(core, h.makeTarget(), '--type', 'package')
  const withoutContent = sync(core, h.makeTarget(), '--type', 'service')

  assert.match(withContent.output, /Stacks detectadas: nenhuma\n/)
  assert.doesNotMatch(withContent.output, ONLY_GENERAL)
  assert.match(withoutContent.output, ONLY_GENERAL)
})

test('--type vale junto com --format, --test-filter, --teams e --force', () => {
  const target = h.makeTarget({ [RULE]: '# Do usuário\n' })

  sync(typedCore(), target, '--type', 'package', '--format', '--test-filter', '--teams', '--force')

  assert.equal(h.exists(target, '.claude/rules/format-standard.md'), true)
  assert.equal(h.exists(target, '.claude/hooks/test-filter.md'), false)
  assert.equal(h.read(target, RULE), '# Pacote\n')
  assert.deepEqual(Object.keys(lock(target).options), ['format', 'testFilter', 'type'])
  assert.equal(JSON.parse(h.read(target, '.claude/settings.local.json')).env[FLAG], '1')
})

test('a linha do tipo vem depois das linhas de --format', () => {
  const result = sync(typedCore(), h.makeTarget(), '--type', 'app', '--format')

  assert.ok(result.output.indexOf('Padrão de estilo de código ligado') < result.output.indexOf(typeLine('app', 'informado')), result.output)
})

test('a ajuda cita --type, os tipos, o padrão e que a escolha fica guardada', () => {
  const result = h.run(typedCore(), null, '--help')

  assert.ok(result.output.includes('[--type app|package|service]'), result.output)
  assert.ok(result.output.includes('--type escolhe o tipo do repositório (app, package ou service; padrão app) e guarda a escolha; sem ela, o tipo guardado vale, ou o ai-sync o descobre ou pergunta. Sem pergunta em automação (sem terminal ou com a variável CI definida), usa o padrão sem guardá-lo.'), result.output)
})

test('com um catálogo sem tipos --type é recusado e nenhuma linha de tipo aparece', () => {
  const core = typedCore({ types: null, withTypeItems: false })
  const target = h.makeTarget(publishable())

  const refused = h.run(core, target, '--type', 'app')

  assert.equal(refused.status, 1, refused.output)
  assert.ok(refused.stderr.includes('Tipo "app" não é aceito. Tipos aceitos: nenhum.'), refused.output)
  assert.equal(h.exists(target, '.claude'), false)

  const result = sync(core, target)

  assert.doesNotMatch(result.output, /Tipo do repositório/)
  assert.equal(lock(target).options, undefined)
})

const QUESTION = 'Qual é o tipo deste repositório? (app, package, service) [app]: '
const FAKE_TERMINAL = path.join(__dirname, 'fake-terminal.js')

function answer(core, target, input, args = [], env = {}) {
  const result = spawnSync('node', ['-r', FAKE_TERMINAL, path.join(core, 'bin', 'ai-sync.js'), target, ...args], {
    encoding: 'utf8',
    input,
    env: { ...process.env, CI: '', ...env },
    timeout: 20000
  })
  assert.equal(result.status, 0, `${result.signal} ${result.stdout}${result.stderr}`)
  return result.stdout
}

const questions = (output) => output.split(QUESTION).length - 1

for (const value of ['true', '1', 'yes']) {
  test(`em CI (CI=${value}) o terminal não recebe pergunta e o padrão não é guardado`, () => {
    const target = h.makeTarget()

    const output = answer(typedCore(), target, 'package\n', [], { CI: value })

    assert.equal(questions(output), 0, output)
    assert.equal(lock(target).options, undefined)
    assertHasTypeFiles(target, false)
    assert.ok(output.includes(typeLine('app', 'padrão, sem pergunta em automação')), output)
  })
}

for (const value of ['', '0', 'false']) {
  test(`com a variável CI igual a "${value}" o sincronizador pergunta`, () => {
    const target = h.makeTarget()

    const output = answer(typedCore(), target, 'service\n', [], { CI: value })

    assert.equal(questions(output), 1, output)
    assert.equal(lock(target).options.type, 'service')
  })
}

test('em terminal sem tipo o sincronizador pergunta e guarda a resposta', () => {
  const target = h.makeTarget()

  const output = answer(typedCore(), target, 'package\n')

  assert.equal(questions(output), 1, output)
  assertHasTypeFiles(target, true)
  assert.equal(lock(target).options.type, 'package')
  assert.ok(output.includes(typeLine('package', 'respondido')), output)
})

test('Enter na pergunta usa o tipo padrão e o guarda', () => {
  const target = h.makeTarget()

  const output = answer(typedCore(), target, '\n')

  assert.equal(lock(target).options.type, 'app')
  assert.ok(output.includes(typeLine('app', 'respondido')), output)
})

test('resposta fora da lista é recusada e a pergunta se repete antes de copiar qualquer coisa', () => {
  const target = h.makeTarget()

  const output = answer(typedCore(), target, 'library\nPackage\nservice\n')

  assert.equal(questions(output), 3, output)
  assert.ok(output.includes('Tipo "library" não é aceito. Tipos aceitos: app, package, service.'), output)
  assert.ok(output.includes('Tipo "Package" não é aceito.'), output)
  assert.ok(output.lastIndexOf(QUESTION) < output.indexOf('Criados:'), output)
  assert.equal(lock(target).options.type, 'service')
})

test('fim da entrada na pergunta usa o padrão sem guardar e a sincronização segue', () => {
  const target = h.makeTarget()

  const output = answer(typedCore(), target, '')

  assert.equal(questions(output), 1, output)
  assert.equal(h.exists(target, '.claude/rules/general-standard.md'), true)
  assert.equal(lock(target).options, undefined)
  assert.ok(output.includes(typeLine('app', 'padrão, sem resposta')), output)
})

test('resposta sem quebra de linha antes do fim da entrada é aceita', () => {
  const target = h.makeTarget()

  answer(typedCore(), target, 'service')

  assert.equal(lock(target).options.type, 'service')
})

test('a resposta é lida mesmo quando a entrada ainda não está pronta', () => {
  const target = h.makeTarget()

  answer(typedCore(), target, 'service\n', [], { FAKE_TERMINAL_BUSY_READS: '3' })

  assert.equal(lock(target).options.type, 'service')
})

test('com tipo informado, guardado ou descoberto o terminal não recebe pergunta', () => {
  const core = typedCore()
  const stored = h.makeTarget()
  sync(core, stored, '--type', 'service')

  const informed = answer(core, h.makeTarget(), 'package\n', ['--type', 'app'])
  const kept = answer(core, stored, 'package\n')
  const discovered = answer(core, h.makeTarget(publishable()), 'app\n')

  assert.equal(questions(informed) + questions(kept) + questions(discovered), 0, `${informed}${kept}${discovered}`)
})

test('sem terminal o sincronizador não pergunta nem lê a entrada', () => {
  const core = typedCore()
  const target = h.makeTarget()

  const result = spawnSync('node', [path.join(core, 'bin', 'ai-sync.js'), target], { encoding: 'utf8', input: 'package\n', timeout: 20000 })

  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.equal(questions(result.stdout), 0, result.stdout)
  assert.equal(lock(target).options, undefined)
  assertHasTypeFiles(target, false)
})

test('a checagem do catálogo não pergunta em terminal', () => {
  const output = answer(typedCore(), h.makeTarget(), 'package\n', ['--check'])

  assert.equal(questions(output), 0, output)
})

test('com o registro antigo ilegível a recusa vem antes da pergunta', () => {
  const core = typedCore()
  const target = h.makeTarget({ '.claude/claude-core.lock.json': '{ quebrado' })

  const result = spawnSync('node', ['-r', FAKE_TERMINAL, path.join(core, 'bin', 'ai-sync.js'), target], { encoding: 'utf8', input: 'package\n', timeout: 20000 })

  assert.equal(result.status, 1, result.stdout)
  assert.equal(questions(result.stdout), 0, result.stdout)
})

const realLock = () => JSON.parse(h.read(h.repoRoot, LOCK))

test('o registro do próprio kit guarda o tipo pacote publicado', () => {
  assert.equal(realLock().options?.type, 'package')
})

test('com o catálogo real só o pacote publicado instala as regras de pacote além do que os outros tipos recebem', () => {
  const [app, published, service] = ['app', 'package', 'service'].map((type) => {
    const target = h.makeTarget()
    sync(h.repoRoot, target, '--type', type)
    assert.equal(lock(target).options.type, type)
    return lock(target).files
  })
  const packageRuleFiles = PACKAGE_RULES.map((name) => `.claude/rules/${name}.md`)

  assert.deepEqual(service, app)
  assert.deepEqual(Object.keys(published).sort(), [...Object.keys(app), ...packageRuleFiles].sort())
  for (const [file, entry] of Object.entries(app)) assert.deepEqual(published[file], entry, file)
})

test('com o catálogo real uma aplicação sem terminal não guarda opção nenhuma', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ name: 'x', version: '1.0.0', private: true }) })

  const result = sync(h.repoRoot, target)

  assert.equal(lock(target).options, undefined)
  assert.ok(result.output.includes(typeLine('app', 'padrão, sem pergunta em automação')), result.output)
})

for (const type of ['app', 'service']) {
  test(`com o perfil que lista um item só de pacote publicado o tipo ${type} não o recebe`, () => {
    const target = h.makeTarget()

    const result = sync(typedCore(), target, '--type', type, '--profile', 'listed')

    assert.equal(h.exists(target, RULE), false)
    assert.equal(h.exists(target, '.claude/rules/general-standard.md'), true)
    assert.equal(lock(target).files[RULE], undefined)
    assert.ok(result.output.includes(typeLine(type, 'informado')), result.output)
  })

  test(`com o perfil que lista o item, trocar entre package e ${type} o retira e o devolve`, () => {
    const core = typedCore()
    const target = h.makeTarget()
    sync(core, target, '--type', 'package', '--profile', 'listed')

    const away = sync(core, target, '--type', type, '--profile', 'listed')

    assert.equal(h.exists(target, RULE), false)
    assert.ok(away.output.includes(`Removidos:\n`) && away.output.includes(`  ${RULE}`), away.output)

    sync(core, target, '--type', 'package', '--profile', 'listed')

    assert.equal(h.read(target, RULE), '# Pacote\n')
  })
}

test('com o perfil que lista o item, a troca de tipo preserva o arquivo editado nos dois sentidos', () => {
  const core = typedCore()
  const target = h.makeTarget()
  sync(core, target, '--type', 'package', '--profile', 'listed')
  h.write(`${target}/${RULE}`, '# Minha versão\n')

  const away = sync(core, target, '--type', 'app', '--profile', 'listed')

  assert.equal(h.read(target, RULE), '# Minha versão\n')
  assert.ok(away.output.includes(`${RULE}: deixou de valer para este projeto (por tipo, tecnologia, perfil ou opção), mas você editou este arquivo; mantive e você pode apagá-lo.`), away.output)

  const back = sync(core, target, '--type', 'package', '--profile', 'listed')

  assert.equal(h.read(target, RULE), '# Minha versão\n')
  assert.ok(back.output.includes(`${RULE}: já existe um arquivo seu com esse nome`), back.output)
})

for (const [stream, fd] of [['a entrada', '0'], ['a saída', '1']]) {
  test(`com só ${stream} fora do terminal o sincronizador não pergunta`, () => {
    const target = h.makeTarget()

    const output = answer(typedCore(), target, 'service\n', [], { FAKE_TERMINAL_REDIRECTED_FD: fd })

    assert.equal(questions(output), 0, output)
    assert.equal(lock(target).options, undefined)
    assert.ok(output.includes(typeLine('app', 'padrão, sem pergunta em automação')), output)
  })
}

function mixedCore() {
  return h.makeCore({
    types: TYPES,
    stacks: { react: { description: 'React.', detect: { dependencies: ['react'] } } },
    items: [{ group: 'rules', name: 'mixed-standard', applies: ['react', 'package'], files: '# Misto\n' }],
    profiles: { mixed: { agents: [], rules: ['mixed-standard'], skills: [], settings: [], github: [] } }
  })
}

const MIXED = '.claude/rules/mixed-standard.md'
const WITH_REACT = { 'package.json': JSON.stringify({ dependencies: { react: '1' } }) }

for (const [situation, files, type, expected] of [
  ['só a stack vale', WITH_REACT, 'app', true],
  ['só o tipo vale', {}, 'package', true],
  ['nem a stack nem o tipo valem', {}, 'app', false]
]) {
  test(`item com stack e tipo, quando ${situation}, ${expected ? 'entra' : 'não entra'}`, () => {
    const target = h.makeTarget(files)

    sync(mixedCore(), target, '--type', type)

    assert.equal(h.exists(target, MIXED), expected)
  })
}

test('item com stack e tipo listado no perfil entra mesmo em outro tipo', () => {
  const target = h.makeTarget()

  sync(mixedCore(), target, '--type', 'app', '--profile', 'mixed')

  assert.equal(h.exists(target, MIXED), true)
})
