const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const h = require('./helpers')

const testsDir = path.join(h.repoRoot, 'tests')
const INHERITED = { PATH: process.env.PATH, TMPDIR: '/pasta/temporaria', HOME: '/casa', INVENTADA_AGORA: '1', STAGE: 'build', GITHUB_OUTPUT: '/saida', CI: 'true' }

function namesAfterLoading(moduleName) {
  const script = `require(${JSON.stringify(path.join(testsDir, moduleName))}); console.log(JSON.stringify(Object.keys(process.env)))`
  return JSON.parse(execFileSync(process.execPath, ['-e', script], { env: INHERITED, encoding: 'utf8' }))
}

for (const moduleName of ['isolated-env', 'helpers']) {
  test(`ao carregar ${moduleName}, uma variável que ninguém listou não chega aos testes`, () => {
    assert.deepEqual(namesAfterLoading(moduleName).sort(), ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0', 'HOME', 'PATH', 'TMPDIR'])
  })
}

test('todo arquivo de teste isola o ambiente antes de carregar qualquer código do projeto', () => {
  const files = fs.readdirSync(testsDir, { recursive: true }).filter((file) => file.endsWith('.test.js'))
  const unisolated = files.filter((file) => {
    const source = fs.readFileSync(path.join(testsDir, file), 'utf8')
    const first = [...source.matchAll(/require\((?!'node:)([^)]*)\)/g)][0]
    return !first || !/^'(?:\.\.?\/)+(?:helpers|isolated-env)'$/.test(first[1]) || !/(?:^|\n)(?:const \w+ = )?$/.test(source.slice(0, first.index))
  })
  assert.ok(files.length > 0)
  assert.deepEqual(unisolated, [])
})
