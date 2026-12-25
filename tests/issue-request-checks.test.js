const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const checks = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-checks.js'))

test('a lista de testes que rodam acompanha o comando de teste do projeto', () => {
  const command = require(path.join(h.repoRoot, 'package.json')).scripts.test
  assert.equal(command, `node --test "${checks.RUN_TESTS_GLOB}"`)
  assert.equal(checks.isRunTest('tests/a.test.js'), true)
  assert.equal(checks.isRunTest('tests/sub/a.test.js'), true)
  assert.equal(checks.isRunTest('tests/a.js'), false)
})

const CONFIG = ['.npmrc', 'sub/.npmrc', '.oxlintrc.json', 'sub/.oxlintrc.json', 'oxlint.config.ts', '.eslintignore', '.gitignore', 'package-lock.json', 'npm-shrinkwrap.json', 'lint/content.js', 'lint/no-comments-plugin.js', '.changeset/config.json', '.github/actionlint.yaml', '.gitattributes']

test('a configuração que muda o que as checagens executam está na lista', () => {
  for (const file of CONFIG) assert.equal(checks.isCheckConfig(file), true, file)
  for (const file of ['src/a.js', '.changeset/nota.md', 'docs/lint.md', 'package.json']) assert.equal(checks.isCheckConfig(file), false, file)
})

test('as checagens do projeto que a lista cobre são as do CI', () => {
  const fs = require('node:fs')
  const ci = fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'ci.yml'), 'utf8')
  assert.deepEqual([...ci.matchAll(/run: (npm .+)/g)].map((match) => match[1]).sort(), ['npm ci', 'npm ci', 'npm run lint', 'npm test'])
  assert.equal(require(path.join(h.repoRoot, 'package.json')).scripts.lint, 'oxlint --deny-warnings . && node lint/content.js')
})
