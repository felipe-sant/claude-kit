const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const { riskReasons, noteTypeOf } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'risk-check.js'))

const modified = (filename) => ({ status: 'modified', filename })

test('mexer em cada área sensível é mudança de risco', () => {
  for (const filename of ['.github/issue-agent/x.js', '.githooks/pre-commit', 'bin/ai-sync.js', 'hooks/gancho.js', 'templates/settings.json', 'scripts/resolve-release.js', 'package.json', 'package-lock.json', '.changeset/config.json', '.claude/settings.json']) {
    assert.notDeepEqual(riskReasons([modified(filename)], ''), [], filename)
  }
})

test('mexer em arquivo comum não é mudança de risco', () => {
  for (const filename of ['docs/guia.md', 'agents/dev-backend.md', 'src/app.js', '.changeset/nota.md', '.claude/CLAUDE.md', 'stacks/react/hooks/usa.js']) {
    assert.deepEqual(riskReasons([modified(filename)], ''), [], filename)
  }
})

test('o motivo fala em linguagem simples e não traz o caminho do arquivo', () => {
  const [reason] = riskReasons([modified('bin/ai-sync.js')], '')
  assert.match(reason, /sincronizador/)
  assert.doesNotMatch(reason, /bin|\.js/)
})

test('apagar um arquivo é mudança de risco mesmo fora da área sensível', () => {
  assert.match(riskReasons([{ status: 'removed', filename: 'docs/guia.md' }], '').join(' '), /apaga um arquivo/)
})

test('renomear um arquivo é mudança de risco pela origem e pelo destino', () => {
  const outward = { status: 'renamed', filename: 'docs/a.md', previousFilename: 'bin/a.js' }
  const inward = { status: 'renamed', filename: 'templates/b.md', previousFilename: 'docs/b.md' }
  assert.match(riskReasons([outward], '').join(' '), /renomeia um arquivo.*sincronizador|sincronizador.*renomeia um arquivo/)
  assert.match(riskReasons([inward], '').join(' '), /modelos de configuração/)
})

test('renomear um arquivo comum dentro de área comum é risco só pela renomeação', () => {
  assert.deepEqual(riskReasons([{ status: 'renamed', filename: 'docs/b.md', previousFilename: 'docs/a.md' }], ''), ['renomeia um arquivo'])
})

test('nota de mudança major é mudança de risco e as outras não', () => {
  assert.notDeepEqual(riskReasons([], 'major'), [])
  assert.deepEqual(riskReasons([], 'minor'), [])
  assert.deepEqual(riskReasons([], 'patch'), [])
  assert.deepEqual(riskReasons([], ''), [])
})

test('cada motivo aparece uma vez, mesmo com vários arquivos da mesma área', () => {
  assert.equal(riskReasons([modified('bin/a.js'), modified('bin/b.js')], '').length, 1)
})

test('lê o tipo da nota pelo cabeçalho, com patch, minor ou major', () => {
  assert.equal(noteTypeOf('---\n"@felipe-sant/claude-kit": major\n---\n\nTexto.\n'), 'major')
  assert.equal(noteTypeOf('---\n"@felipe-sant/claude-kit": minor\n---\n\nTexto.\n'), 'minor')
  assert.equal(noteTypeOf('---\n---\n'), '')
})

test('lê a nota major com aspas simples, espaços e quebra de linha do Windows', () => {
  assert.equal(noteTypeOf("---\r\n'@felipe-sant/claude-kit':   major  \r\n---\r\n\r\nTexto.\r\n"), 'major')
})

test('major é reconhecido com aspas, com comentário na linha ou depois de outro pacote', () => {
  const header = (lines) => `---\n${lines}\n---\n\nTexto.\n`
  assert.equal(noteTypeOf(header('"@felipe-sant/claude-kit": "major"')), 'major')
  assert.equal(noteTypeOf(header('"@felipe-sant/claude-kit": major # quebra')), 'major')
  assert.equal(noteTypeOf(header('"outro": patch\n"@felipe-sant/claude-kit": major')), 'major')
})

test('nota fora do formato é mudança de risco, com motivo simples', () => {
  assert.deepEqual(riskReasons([], '', { invalidNote: true }), ['a nota de mudança está fora do formato'])
})

test('arquivo gerado igual à fonte não é mudança de risco', () => {
  const files = [modified('.github/CONTRIBUTING.md')]
  assert.deepEqual(riskReasons(files, '', { generatedCopies: new Set(['.github/CONTRIBUTING.md']) }), [])
  assert.notDeepEqual(riskReasons(files, ''), [])
})
