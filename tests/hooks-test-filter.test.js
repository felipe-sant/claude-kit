const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const SCRIPT = '.claude/hooks/test-filter.cjs'
const SETTINGS = '.claude/settings.json'
const LOCK = '.claude/claude-kit.lock.json'

const settings = (target) => JSON.parse(h.read(target, SETTINGS))
const lock = (target) => JSON.parse(h.read(target, LOCK))
const writeJson = (target, rel, value) => h.write(path.join(target, rel), JSON.stringify(value))
const sync = (target, ...args) => h.run(h.repoRoot, target, ...args)
const bashEntries = (target) => settings(target).hooks?.PreToolUse || []
const isFilterEntry = (entry) => entry.hooks.some((hook) => hook.command.includes(SCRIPT))
const filterEntries = (target) => bashEntries(target).filter(isFilterEntry)
const idOf = (value) => crypto.createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 10)
const oldGuard = { matcher: 'Bash', hooks: [{ type: 'command', command: 'guarda antiga', timeout: 10 }] }

function git(folder, ...args) {
  const result = spawnSync('git', ['-c', 'user.name=teste', '-c', 'user.email=teste@example.com', ...args], {
    cwd: folder,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: folder }
  })
  assert.equal(result.status, 0, result.stderr)
}

function enabledTarget() {
  const target = h.makeTarget()
  git(target, 'init', '--quiet')
  const result = sync(target, '--test-filter')
  assert.equal(result.status, 0, result.output)
  return target
}

test('sem a opção o projeto não recebe o filtro de testes', () => {
  const target = h.makeTarget()
  const result = sync(target)

  assert.equal(result.status, 0, result.output)
  assert.ok(!h.exists(target, SCRIPT))
  assert.deepEqual(filterEntries(target), [])
  assert.doesNotMatch(result.stdout, /Filtro de testes/)
})

test('com --test-filter o projeto recebe o script e o gancho e a escolha fica guardada', () => {
  const target = h.makeTarget()
  const result = sync(target, '--test-filter')

  assert.equal(result.status, 0, result.output)
  assert.ok(h.exists(target, SCRIPT))
  assert.equal(filterEntries(target).length, 1)
  assert.equal(filterEntries(target)[0].matcher, 'Bash')
  assert.equal(settings(target).hooks.PostToolUse.length, 1)
  assert.deepEqual(lock(target).options, { testFilter: true })
  assert.match(result.stdout, /Filtro de testes ligado \(para desligar, use --no-test-filter\)\./)

  const again = sync(target)
  assert.ok(h.exists(target, SCRIPT))
  assert.equal(filterEntries(target).length, 1)
  assert.match(again.stdout, /Filtro de testes ligado/)
})

test('--no-test-filter retira o script e o gancho, mantém o de formatação e permite religar', () => {
  const target = enabledTarget()
  const result = sync(target, '--no-test-filter')

  assert.equal(result.status, 0, result.output)
  assert.ok(!h.exists(target, SCRIPT))
  assert.ok(!('PreToolUse' in settings(target).hooks))
  assert.equal(settings(target).hooks.PostToolUse.length, 1)
  assert.equal(lock(target).options, undefined)
  assert.match(result.stdout, /Filtro de testes desligado \(--no-test-filter\)\./)

  sync(target, '--test-filter')
  assert.ok(h.exists(target, SCRIPT))
  assert.equal(filterEntries(target).length, 1)
})

test('--no-test-filter não retira um gancho que a pessoa editou e avisa', () => {
  const target = enabledTarget()
  const value = settings(target)
  value.hooks.PreToolUse[0].hooks[0].timeout = 99
  writeJson(target, SETTINGS, value)
  const result = sync(target, '--no-test-filter')

  assert.equal(filterEntries(target)[0].hooks[0].timeout, 99)
  assert.match(result.stdout, /Avisos:[\s\S]*filtro de testes/)
})

test('o gancho que a pessoa apagou não volta sozinho, só com --test-filter', () => {
  const target = enabledTarget()
  const value = settings(target)
  delete value.hooks.PreToolUse
  writeJson(target, SETTINGS, value)

  sync(target)
  assert.deepEqual(filterEntries(target), [])

  sync(target, '--test-filter')
  assert.equal(filterEntries(target).length, 1)
})

test('o gancho de proteção antigo que ainda está no projeto é mantido ao lado do filtro', () => {
  const target = h.makeTarget()
  writeJson(target, SETTINGS, { hooks: { PreToolUse: [oldGuard] } })
  writeJson(target, LOCK, { files: {}, settings: { applied: [`hooks.PreToolUse.${idOf(oldGuard)}`] } })
  sync(target, '--test-filter')

  assert.deepEqual(bashEntries(target)[0], oldGuard)
  assert.equal(filterEntries(target).length, 1)
})

test('quem apagou à mão o gancho de proteção antigo recebe o filtro mesmo assim', () => {
  const target = h.makeTarget()
  writeJson(target, SETTINGS, {})
  writeJson(target, LOCK, { files: {}, settings: { applied: [`hooks.PreToolUse.${idOf(oldGuard)}`] } })
  sync(target, '--test-filter')

  assert.equal(filterEntries(target).length, 1)
})

test('com --profile a opção também instala o filtro', () => {
  const target = h.makeTarget()
  const result = sync(target, '--profile', 'tooling', '--test-filter')

  assert.equal(result.status, 0, result.output)
  assert.ok(h.exists(target, SCRIPT))
  assert.equal(filterEntries(target).length, 1)
})

function runHook(target, toolInput, env = {}) {
  const result = spawnSync('/bin/sh', ['-c', filterEntries(target)[0].hooks[0].command], {
    input: typeof toolInput === 'string' ? toolInput : JSON.stringify({ tool_name: 'Bash', tool_input: toolInput }),
    cwd: target,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: h.tempDir('home'), CLAUDE_PROJECT_DIR: target, ...env }
  })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

const rewrite = (target, command) => JSON.parse(runHook(target, { command, description: 'roda' })).hookSpecificOutput

function runTests(target, command, { lines, exitCode = 0 }) {
  const bin = h.tempDir('runner')
  const script = `#!/bin/sh\ncat <<'END'\n${lines.join('\n')}\nEND\necho "args: $@" >&2\nexit ${exitCode}\n`
  for (const name of ['npm', 'npx', 'node-fake']) fs.writeFileSync(path.join(bin, name), script, { mode: 0o755 })
  const result = spawnSync('/bin/sh', ['-c', rewrite(target, command).updatedInput.command], {
    cwd: target,
    encoding: 'utf8',
    env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, HOME: h.tempDir('home') }
  })
  return { status: result.status, output: result.stdout + result.stderr }
}

test('o gancho reescreve o comando de teste simples e o aprova', () => {
  const target = enabledTarget()
  const output = rewrite(target, 'npm test')

  assert.equal(output.hookEventName, 'PreToolUse')
  assert.equal(output.permissionDecision, 'allow')
  assert.equal(output.updatedInput.description, 'roda')
  assert.match(output.updatedInput.command, /^node \S*test-filter\.cjs npm test$/)
})

test('os executores de teste conhecidos são reconhecidos', () => {
  const target = enabledTarget()
  const commands = [
    'npm t',
    'npm run test:unit',
    'pnpm test',
    'yarn test --coverage',
    'npx vitest run src/a.test.ts',
    'pnpm exec vitest run',
    'npx jest',
    'npx playwright test',
    'node --test',
    'node ace test',
    'php artisan test',
    'vendor/bin/phpunit'
  ]
  for (const command of commands) assert.ok(rewrite(target, command).updatedInput.command.endsWith(` ${command}`), command)
})

test('comando encadeado, redirecionado, interativo ou desconhecido segue sem alteração', () => {
  const target = enabledTarget()
  const commands = [
    'npm test && rm -rf x',
    'npm test; ls',
    'npm test | tail',
    'npm test > saida.txt',
    'npm test 2>&1',
    'npm test &',
    'npm test\nrm x',
    'npm test $(whoami)',
    'npm test `whoami`',
    'CI=1 npm test',
    'cd app && npm test',
    'npm install',
    'npm run build',
    'npm run test:watch',
    'npx -c test',
    'npx vitest --ui',
    'npx vitest watch',
    'jest --watchAll',
    'node --test --watch',
    'node script.js --test',
    'npx playwright show-report',
    'ls'
  ]
  for (const command of commands) assert.equal(runHook(target, { command }), '', command)
})

test('argumento fora da lista segura não é reescrito nem aprovado', () => {
  const target = enabledTarget()
  const commands = [
    'npm test --script-shell=./x',
    'npm test --prefix=outro',
    'pnpm test --dir outro',
    'npm test -- --outputFile=saida.json',
    'node --test --require=./x.js',
    'node --test --test-reporter-destination=saida.txt',
    'npx vitest --config=outro.config.js',
    'npx vitest init browser',
    'npx jest --init',
    'npm test /tmp/x.test.js',
    'npx vitest run ../fora.test.js',
    'npx vitest run src/../../fora.test.js'
  ]
  for (const command of commands) assert.equal(runHook(target, { command }), '', command)
})

test('arquivo que não parece de teste não é reescrito nem aprovado', () => {
  const target = enabledTarget()
  const commands = [
    'node --test scripts/deploy.js',
    'npm test scripts/deploy.js',
    'node --test run',
    'vendor/bin/phpunit scripts/deploy.php',
    'vendor/bin/pest scripts/deploy.php',
    'php artisan test scripts/deploy.php'
  ]
  for (const command of commands) assert.equal(runHook(target, { command }), '', command)
})

test('arquivo de teste dentro de node_modules ou .claude não é reescrito nem aprovado', () => {
  const target = enabledTarget()
  const commands = [
    'node --test node_modules/pacote/a.test.js',
    'npx vitest run ./node_modules/pacote/a.test.ts',
    'npm test .claude/a.test.js',
    'node --test app/.claude/hooks/a.test.js'
  ]
  for (const command of commands) assert.equal(runHook(target, { command }), '', command)
})

test('arquivos de teste continuam reconhecidos', () => {
  const target = enabledTarget()
  const commands = ['node --test tests/a.test.js', 'npx vitest run src/a.spec.tsx', 'vendor/bin/phpunit tests/SomaTest.php']
  for (const command of commands) assert.equal(rewrite(target, command).permissionDecision, 'allow', command)
})

test('opções comuns de teste continuam reconhecidas', () => {
  const target = enabledTarget()
  const commands = ['npm test -- --run', 'npx vitest run --coverage --reporter=verbose', 'npx jest --silent --bail --passWithNoTests']
  for (const command of commands) assert.equal(rewrite(target, command).permissionDecision, 'allow', command)
})

test('comando em segundo plano, entrada inválida ou gancho desligado não mudam nada', () => {
  const target = enabledTarget()

  assert.equal(runHook(target, { command: 'npm test', run_in_background: true }), '')
  assert.equal(runHook(target, 'isto não é json'), '')
  assert.equal(runHook(target, { command: 'npm test' }, { CLAUDE_KIT_HOOKS_OFF: '1' }), '')
})

test('sem o script o comando original roda', () => {
  const target = enabledTarget()
  fs.rmSync(path.join(target, SCRIPT))

  assert.equal(runHook(target, { command: 'npm test' }), '')
})

test('execução verde mostra o resumo e esconde os testes que passaram', () => {
  const target = enabledTarget()
  const result = runTests(target, 'npm test', {
    lines: [' ✓ src/a.test.ts (2)', '   \u001b[32m✓\u001b[39m soma', 'PASS src/b.test.js', ' Test Files  1 passed (1)', '      Tests  2 passed (2)']
  })

  assert.equal(result.status, 0, result.output)
  assert.match(result.output, /Tests {2}2 passed/)
  assert.doesNotMatch(result.output, /soma|a\.test\.ts|PASS/)
})

test('execução com falha mostra o nome e a mensagem e preserva o código de saída', () => {
  const target = enabledTarget()
  const filler = Array.from({ length: 60 }, (_, index) => `linha de contexto ${index}`)
  const result = runTests(target, 'npm test', {
    lines: ['   ✓ soma', '   × subtrai', 'AssertionError: esperado 1, veio 2', ...filler, ' Tests  1 failed | 1 passed (2)'],
    exitCode: 3
  })

  assert.equal(result.status, 3)
  assert.match(result.output, /× subtrai/)
  assert.match(result.output, /esperado 1, veio 2/)
  assert.match(result.output, /linha de contexto 0/)
  assert.match(result.output, /1 failed \| 1 passed/)
  assert.match(result.output, /args: test/)
  assert.doesNotMatch(result.output, /soma/)
})

test('a saída TAP do node esconde os casos que passaram e mantém a falha', () => {
  const target = enabledTarget()
  const result = runTests(target, 'npm test', {
    lines: [
      'TAP version 13',
      '# Subtest: soma',
      'ok 1 - soma',
      '  ---',
      '  duration_ms: 1.5',
      '  ...',
      '# Subtest: subtrai',
      'not ok 2 - subtrai',
      '  ---',
      "  error: 'esperado 1'",
      '  ...',
      'ok 3 - pulado # SKIP',
      '# pass 1',
      '# fail 1'
    ],
    exitCode: 1
  })

  assert.equal(result.status, 1)
  assert.match(result.output, /not ok 2 - subtrai/)
  assert.match(result.output, /esperado 1/)
  assert.match(result.output, /ok 3 - pulado # SKIP/)
  assert.match(result.output, /# fail 1/)
  assert.doesNotMatch(result.output, /soma|duration_ms/)
})

test('execução verde longa mostra só o fim e diz quantas linhas omitiu', () => {
  const target = enabledTarget()
  const lines = [...Array.from({ length: 50 }, (_, index) => `log ${index}.`), 'Tests  9 passed']
  const result = runTests(target, 'npm test', { lines })

  assert.match(result.output, /Tests {2}9 passed/)
  assert.doesNotMatch(result.output, /log 0\./)
  assert.match(result.output, /linhas omitidas/)
})

test('o script recusa rodar um comando que não é de teste', () => {
  const target = enabledTarget()
  const result = spawnSync('node', [path.join(target, SCRIPT), 'touch', 'criado'], { cwd: target, encoding: 'utf8' })

  assert.equal(result.status, 2)
  assert.ok(!h.exists(target, 'criado'))
})

test('executor que não existe termina com o código 127', () => {
  const target = enabledTarget()
  const result = spawnSync(process.execPath, [path.join(target, SCRIPT), 'vendor/bin/phpunit'], { cwd: target, encoding: 'utf8' })

  assert.equal(result.status, 127)
  assert.match(result.stderr, /vendor\/bin\/phpunit/)
})

test('o filtro roda em projeto que usa módulos ES', () => {
  const target = h.makeTarget({ 'package.json': '{ "type": "module" }' })
  git(target, 'init', '--quiet')
  sync(target, '--test-filter')

  assert.match(rewrite(target, 'npm test').updatedInput.command, /npm test$/)
})

test('sem pasta temporária o comando roda sem filtro e mantém o código de saída', () => {
  const target = enabledTarget()
  const bin = h.tempDir('runner')
  fs.writeFileSync(path.join(bin, 'npm'), '#!/bin/sh\necho "✓ soma"\nexit 4\n', { mode: 0o755 })
  const result = spawnSync(process.execPath, [path.join(target, SCRIPT), 'npm', 'test'], {
    cwd: target,
    encoding: 'utf8',
    env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, TMPDIR: '/nao-existe' }
  })

  assert.equal(result.status, 4, result.stderr)
  assert.match(result.stdout, /✓ soma/)
})

test('execução verde mantém o resumo mesmo com um relatório longo depois dele', () => {
  const target = enabledTarget()
  const coverage = Array.from({ length: 30 }, (_, index) => `arquivo${index}.ts | 100 |`)
  const result = runTests(target, 'npm test', { lines: [' Test Files  1 passed (1)', '      Tests  2 passed (2)', ...coverage] })

  assert.match(result.output, /Test Files {2}1 passed/)
  assert.match(result.output, /Tests {2}2 passed/)
  assert.match(result.output, /arquivo29\.ts/)
})

test('--no-test-filter retira o gancho intacto mesmo sem o registro do ai-sync', () => {
  const target = enabledTarget()
  fs.rmSync(path.join(target, LOCK))
  sync(target, '--no-test-filter')

  assert.deepEqual(filterEntries(target), [])
})

const SOURCES = {
  usuario: (target, home) => path.join(home, '.claude', 'settings.json'),
  projeto: (target) => path.join(target, SETTINGS),
  local: (target) => path.join(target, '.claude', 'settings.local.json')
}

function hookWithRules(source, content, command = 'npm test') {
  const target = enabledTarget()
  const home = h.tempDir('home')
  const hookCommand = filterEntries(target)[0].hooks[0].command
  const file = SOURCES[source](target, home)
  if (content === null) fs.rmSync(file, { force: true })
  else h.write(file, typeof content === 'string' ? content : JSON.stringify(content))
  const result = spawnSync('/bin/sh', ['-c', hookCommand], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
    cwd: target,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: home, CLAUDE_PROJECT_DIR: target }
  })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

for (const source of Object.keys(SOURCES)) {
  for (const list of ['deny', 'ask']) {
    test(`regra ${list} nas configurações de ${source} que casa com o comando impede a reescrita`, () => {
      assert.equal(hookWithRules(source, { permissions: { [list]: ['Bash(npm test)'] } }), '')
    })
  }
}

test('regras com prefixo e curinga que casam com o comando impedem a reescrita', () => {
  const cases = [
    ['Bash(npm test:*)', 'npm test'],
    ['Bash(npm test:*)', 'npm test -- --run'],
    ['Bash(npm:*)', 'npm test'],
    ['Bash(npm test *)', 'npm test'],
    ['Bash(npm *)', 'npm run test:unit'],
    ['Bash(npm * --coverage)', 'npm test --coverage'],
    ['Bash(*vitest*)', 'npx vitest run'],
    ['Bash(*)', 'npm test'],
    ['Bash', 'npm test'],
    ['*', 'npm test'],
    ['Bash(npm test)', 'npm   test']
  ]
  for (const [rule, command] of cases) assert.equal(hookWithRules('usuario', { permissions: { deny: [rule] } }, command), '', `${rule} ${command}`)
})

test('regra que não casa com o comando não impede a reescrita', () => {
  const rules = ['Bash(npm publish)', 'Bash(npm test)', 'Bash(npm te:*)', 'Bash(git *)', 'Read(./.env)']
  const output = hookWithRules('projeto', { ...{ permissions: { deny: rules, ask: [], allow: ['Bash(npm:*)'] } }, hooks: {} }, 'npm test --coverage')

  assert.match(output, /"permissionDecision":"allow"/)
})

test('sem arquivo de configuração do usuário ou local o gancho segue agindo', () => {
  assert.match(hookWithRules('usuario', null), /allow/)
  assert.match(hookWithRules('local', null), /allow/)
})

test('sem o arquivo de configuração do projeto o gancho não age', () => {
  assert.equal(hookWithRules('projeto', null), '')
})

test('configuração ilegível ou em formato inesperado faz o gancho não agir', () => {
  const broken = ['{ ruim', '[]', { permissions: [] }, { permissions: { deny: 'Bash' } }, { permissions: { ask: [1] } }]
  for (const source of Object.keys(SOURCES)) {
    for (const content of broken) assert.equal(hookWithRules(source, content), '', `${source} ${JSON.stringify(content)}`)
  }
})

function worktreeHook(mainLocalSettings) {
  const main = h.makeTarget()
  git(main, 'init', '--quiet')
  git(main, 'commit', '--quiet', '--allow-empty', '-m', 'inicial')
  const worktree = path.join(h.tempDir('copias'), 'tarefa')
  git(main, 'worktree', 'add', '--quiet', worktree)
  assert.equal(sync(worktree, '--test-filter').status, 0)
  if (mainLocalSettings !== null) h.write(path.join(main, '.claude', 'settings.local.json'), mainLocalSettings)
  return runHook(worktree, { command: 'npm test' })
}

for (const list of ['deny', 'ask']) {
  test(`numa worktree a regra ${list} local da cópia principal impede a reescrita`, () => {
    assert.equal(worktreeHook(JSON.stringify({ permissions: { [list]: ['Bash(npm test)'] } })), '')
  })
}

test('numa worktree a configuração local ilegível da cópia principal faz o gancho não agir', () => {
  assert.equal(worktreeHook('{ ruim'), '')
})

test('numa worktree sem regra local na cópia principal o gancho age', () => {
  assert.match(worktreeHook(null), /"permissionDecision":"allow"/)
})

test('quando o git falha o gancho não age', () => {
  const target = enabledTarget()
  fs.rmSync(path.join(target, '.git'), { recursive: true, force: true })

  assert.equal(runHook(target, { command: 'npm test' }), '')
})
