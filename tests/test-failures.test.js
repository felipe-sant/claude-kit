const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const OUTPUT_LIMIT = 10000
const script = path.join(h.repoRoot, 'scripts', 'test-failures.js')

const passing = (name) => `require('node:test').test('${name}', () => {})\n`
const failing = `const assert = require('node:assert/strict')
require('node:test').test('soma dois números', () => {
  assert.equal(1 + 1, 3, 'a soma não bate')
})
`

function project(files) {
  const root = h.tempDir('falhas')
  h.write(path.join(root, 'scripts', 'test-failures.js'), fs.readFileSync(script, 'utf8'))
  for (const [name, content] of Object.entries(files)) h.write(path.join(root, name), content)
  return root
}

function runFailures(root, args = [], cwd = root) {
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'test-failures.js'), ...args], { cwd, env, encoding: 'utf8', timeout: 60000 })
  return { status: result.status, stdout: result.stdout, output: `${result.stdout}${result.stderr}` }
}

test('sem argumentos roda a suíte inteira e mostra só as falhas e o total', () => {
  const root = project({ 'tests/a.test.js': passing('caso que passa'), 'tests/sub/b.test.js': failing, 'tests/helpers.js': 'throw new Error("não é teste")\n' })
  const { status, stdout } = runFailures(root)
  assert.equal(status, 1)
  assert.match(stdout, /Testes: 1 passaram, 1 falharam, 0 pulados, em 2 arquivos\./)
  assert.match(stdout, /soma dois números/)
  assert.match(stdout, /Arquivo: tests\/sub\/b\.test\.js:\d+/)
  assert.match(stdout, /Mensagem: a soma não bate/)
  assert.match(stdout, /Esperado: 3/)
  assert.match(stdout, /Obtido: 2/)
  assert.doesNotMatch(stdout, /caso que passa/)
})

test('com tudo passando sai com zero e mostra o total', () => {
  const root = project({ 'tests/a.test.js': passing('um') + passing('dois') })
  const { status, stdout } = runFailures(root)
  assert.equal(status, 0)
  assert.equal(stdout.trim(), 'Testes: 2 passaram, 0 falharam, 0 pulados, em 1 arquivos.')
})

test('com um arquivo informado roda só ele, mesmo chamado de outra pasta', () => {
  const root = project({ 'tests/a.test.js': passing('um'), 'tests/b.test.js': failing })
  const { status, stdout } = runFailures(root, ['tests/a.test.js'])
  assert.equal(status, 0)
  assert.match(stdout, /Testes: 1 passaram, 0 falharam, 0 pulados, em 1 arquivos\./)
  const elsewhere = runFailures(root, ['tests/b.test.js'], h.tempDir('outra'))
  assert.equal(elsewhere.status, 1)
  assert.match(elsewhere.stdout, /soma dois números/)
})

test('os testes rodam na raiz do repositório, mesmo com o comando chamado de outra pasta', () => {
  const root = project({ 'tests/a.test.js': "const fs = require('node:fs')\nconst path = require('node:path')\nrequire('node:test').test('pasta', () => require('node:assert/strict').equal(process.cwd(), fs.realpathSync(path.join(__dirname, '..'))))\n" })
  const { status, stdout } = runFailures(root, ['tests/a.test.js'], h.tempDir('outra'))
  assert.equal(status, 0, stdout)
})

test('falha acusada pelo executor sem teste apontado não vira sucesso', () => {
  const root = project({
    'tests/a.test.js': passing('um'),
    'executor.js': `require('node:test').run = async function * ({ files }) {
  yield { type: 'test:summary', data: { file: files[0], counts: { tests: 1, skipped: 0 } } }
  yield { type: 'test:summary', data: { success: false, counts: { tests: 1, skipped: 0 } } }
}
`
  })
  const result = spawnSync(process.execPath, ['--require', path.join(root, 'executor.js'), path.join(root, 'scripts', 'test-failures.js')], { cwd: root, encoding: 'utf8', timeout: 60000 })
  assert.equal(result.status, 1, result.stdout)
  assert.match(result.stdout, /O executor de testes acusou falha sem dizer qual teste/)
})

test('link quebrado em tests é falha com mensagem clara', (t) => {
  const root = project({ 'tests/a.test.js': passing('um') })
  try {
    fs.symlinkSync(path.join(root, 'nao-existe.js'), path.join(root, 'tests', 'quebrado.test.js'))
  } catch {
    t.skip('o sistema não permite criar link simbólico')
    return
  }
  const { status, output } = runFailures(root)
  assert.equal(status, 1, output)
  assert.match(output, /Link quebrado: tests\/quebrado\.test\.js/)
  assert.doesNotMatch(output, /ENOENT|node:fs/)
})

const marker = `require('node:fs').writeFileSync(require('node:path').join(__dirname, 'rodou'), '')\n${passing('marca')}`

function assertRefused(root, args) {
  const { status, output } = runFailures(root, ['tests/marca.test.js', ...args])
  assert.equal(status, 2, `${args.join(' ')}: ${output}`)
  assert.match(output, /Argumento recusado/)
  assert.equal(fs.existsSync(path.join(root, 'tests', 'rodou')), false, `rodou teste com ${args.join(' ')}`)
}

test('opção é recusada e nenhum teste roda', () => {
  const root = project({ 'tests/marca.test.js': marker, '-x.test.js': passing('x') })
  for (const option of ['--test-reporter=dot', '-x.test.js', '--', '--require=./tests/marca.test.js', '-x/../tests/marca.test.js']) {
    assertRefused(root, [option])
    assert.match(runFailures(root, [option]).output, /opções não são aceitas/)
  }
})

test('arquivo fora de tests, sem o sufixo de teste ou que não existe é recusado', () => {
  const root = project({ 'tests/marca.test.js': marker, 'tests/helpers.js': 'x\n', 'fora.test.js': passing('fora'), 'tests/pasta.test.js/x.js': 'x\n' })
  for (const file of ['fora.test.js', 'tests/../fora.test.js', path.join(root, 'fora.test.js'), 'tests/helpers.js', 'tests/nao-existe.test.js', 'tests/pasta.test.js', 'tests/*.test.js']) {
    assertRefused(root, [file])
  }
})

test('link que sai de tests é recusado', (t) => {
  const outside = h.tempDir('fora')
  h.write(path.join(outside, 'x.test.js'), passing('fora'))
  const root = project({ 'tests/marca.test.js': marker })
  try {
    fs.symlinkSync(path.join(outside, 'x.test.js'), path.join(root, 'tests', 'arquivo.test.js'))
    fs.symlinkSync(outside, path.join(root, 'tests', 'pasta'), 'dir')
  } catch {
    t.skip('o sistema não permite criar link simbólico')
    return
  }
  assertRefused(root, ['tests/arquivo.test.js'])
  assertRefused(root, ['tests/pasta/x.test.js'])
  assert.equal(runFailures(root).status, 2)
})

test('arquivo que quebra ao carregar aparece como falha com o erro', () => {
  const root = project({ 'tests/a.test.js': passing('um'), 'tests/quebrado.test.js': 'const x = (\n' })
  const { status, stdout } = runFailures(root)
  assert.equal(status, 1)
  assert.match(stdout, /1 passaram, 1 falharam/)
  assert.match(stdout, /Arquivo: tests\/quebrado\.test\.js/)
  assert.match(stdout, /SyntaxError/)
})

test('arquivo que pede um módulo que ainda não existe aparece como falha com o nome dele', () => {
  const root = project({ 'tests/a.test.js': "const soma = require('../lib/soma-que-nao-existe')\n" })
  const { status, stdout } = runFailures(root, ['tests/a.test.js'])
  assert.equal(status, 1)
  assert.match(stdout, /Cannot find module '\.\.\/lib\/soma-que-nao-existe'/)
})

const WITHOUT_TESTS = {
  vazio: 'const x = 1\n',
  'sai antes de registrar': 'process.exit(0)\n',
  'só tem grupo': "require('node:test').describe('grupo', () => {})\n",
  'só tem teste pulado': "require('node:test').test('a', { skip: true }, () => {})\n",
  'encerra no meio': `${passing('a')}require('node:test').test('b', () => { process.exit(0) })\n`
}

for (const [situation, content] of Object.entries(WITHOUT_TESTS)) {
  test(`arquivo que ${situation} nunca conta como sucesso`, () => {
    const root = project({ 'tests/a.test.js': passing('um'), 'tests/b.test.js': content })
    const { status, stdout } = runFailures(root)
    assert.equal(status, 1, stdout)
    assert.match(stdout, /1 falharam/)
    assert.match(stdout, /Arquivo: tests\/b\.test\.js/)
    assert.match(stdout, /não rodou nenhum teste até o fim/)
  })
}

test('pasta de testes sem arquivo de teste é falha', () => {
  const root = project({ 'tests/helpers.js': 'x\n' })
  const { status, output } = runFailures(root)
  assert.equal(status, 1)
  assert.match(output, /Nenhum arquivo de teste/)
})

test('falha de preparação, tempo esgotado e erro depois do teste saem com código diferente de zero', () => {
  const root = project({
    'tests/preparo.test.js': "const { describe, test, before } = require('node:test')\ndescribe('grupo', () => {\n  before(() => { throw new Error('preparo quebrou') })\n  test('a', () => {})\n})\n",
    'tests/tempo.test.js': "require('node:test').test('demora', { timeout: 10 }, () => new Promise((done) => setTimeout(done, 500)))\n",
    'tests/tarde.test.js': `require('node:test').test('a', () => { setTimeout(() => { throw new Error('estourou tarde') }, 5) })\n`
  })
  for (const [file, expected] of [['preparo', /preparo quebrou/], ['tempo', /timed out/], ['tarde', /estourou tarde/]]) {
    const { status, stdout } = runFailures(root, [`tests/${file}.test.js`])
    assert.equal(status, 1, stdout)
    assert.match(stdout, expected)
  }
})

test('falha em subteste aparece uma vez só', () => {
  const root = project({ 'tests/a.test.js': "require('node:test').test('pai', async (t) => { await t.test('filho', () => { throw new Error('x') }) })\n" })
  const { stdout } = runFailures(root)
  assert.match(stdout, /0 passaram, 1 falharam/)
  assert.match(stdout, /1\. filho/)
  assert.doesNotMatch(stdout, /pai/)
})

test('teste pendente que falha não é falha e teste pulado entra no total', () => {
  const root = project({ 'tests/a.test.js': `${passing('um')}require('node:test').test('depois', { todo: true }, () => { throw 1 })\nrequire('node:test').test('fora', { skip: true }, () => {})\n` })
  const { status, stdout } = runFailures(root)
  assert.equal(status, 0, stdout)
  assert.match(stdout, /1 passaram, 0 falharam, 1 pulados/)
})

test('muitas falhas longas cabem no limite da ferramenta e a sobra é contada', () => {
  const root = project({
    'tests/a.test.js': `const assert = require('node:assert/strict')
const { test } = require('node:test')
for (let index = 0; index < 200; index += 1) {
  test('caso ' + index + ' ' + 'n'.repeat(2000), () => {
    assert.equal('a'.repeat(5000), 'b'.repeat(5000), 'm'.repeat(5000))
  })
}
`
  })
  const { status, output } = runFailures(root)
  assert.equal(status, 1)
  assert.ok(output.length < OUTPUT_LIMIT, `saída com ${output.length} caracteres`)
  assert.match(output, /0 passaram, 200 falharam/)
  const shown = output.match(/^\d+\. caso /gm).length
  assert.ok(shown >= 5, `só ${shown} falhas mostradas`)
  assert.match(output, new RegExp(`Mais ${200 - shown} falhas não mostradas`))
})

test('mensagens com muitas linhas também cabem no limite e a sobra é contada', () => {
  const root = project({
    'tests/a.test.js': `const { test } = require('node:test')
for (let index = 0; index < 30; index += 1) {
  test('caso ' + index, () => {
    throw Object.assign(new Error('x\\n'.repeat(5000)), { expected: 'y\\n'.repeat(5000), actual: 'z\\n'.repeat(5000) })
  })
}
`
  })
  const { status, output } = runFailures(root)
  assert.equal(status, 1)
  assert.ok(output.length < OUTPUT_LIMIT, `saída com ${output.length} caracteres`)
  const shown = output.match(/^\d+\. caso /gm).length
  assert.ok(shown > 0)
  assert.match(output, new RegExp(`Mais ${30 - shown} falhas não mostradas`))
})
