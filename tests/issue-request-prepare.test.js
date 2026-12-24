const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const { mergeMain, stageForAgent, finishAgent } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-prepare.js'))

afterEach(h.cleanup)

const LOCK = '.claude/claude-kit.lock.json'
const GUIDE = '.claude/CLAUDE.md'

function git(dir, ...args) {
  const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8')

function commit(dir, files, message) {
  for (const [file, content] of Object.entries(files)) h.write(path.join(dir, file), content)
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', message)
  return git(dir, 'rev-parse', 'HEAD')
}

const lockOf = (dir) => ['a.txt', 'b.txt'].map((file) => `${file}=${fs.existsSync(path.join(dir, file)) ? read(dir, file).trim() : ''}`).join(' ') + '\n'
const sync = (dir) => h.write(path.join(dir, LOCK), lockOf(dir))

function repository({ onBranch = {}, onMain = {} } = {}) {
  const dir = h.tempDir('pedido')
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'config', 'user.name', 'teste')
  git(dir, 'config', 'user.email', 'teste@exemplo.com')
  commit(dir, { 'a.txt': 'um\n', 'b.txt': 'um\n', [LOCK]: 'a.txt=um b.txt=um\n', [GUIDE]: 'guia\n' }, 'base')
  git(dir, 'switch', '-q', '-c', 'feat/1-x')
  const head = Object.keys(onBranch).length > 0 ? commit(dir, onBranch, 'branch') : git(dir, 'rev-parse', 'HEAD')
  git(dir, 'switch', '-q', 'main')
  const main = Object.keys(onMain).length > 0 ? commit(dir, onMain, 'principal') : git(dir, 'rev-parse', 'HEAD')
  return { dir, branch: 'feat/1-x', head, main, sync }
}

const parents = (dir) => git(dir, 'log', '-1', '--format=%P').split(' ')

test('branch em dia não muda', () => {
  const repo = repository({ onBranch: { 'a.txt': 'dois\n', [LOCK]: 'a.txt=dois b.txt=um\n' } })
  assert.deepEqual(mergeMain(repo), { state: 'em-dia', files: [], regenerated: false })
  assert.equal(git(repo.dir, 'rev-parse', 'HEAD'), repo.head)
})

test('branch só atrasada recebe um commit de junção que mantém o histórico', () => {
  const repo = repository({ onBranch: { 'c.txt': 'novo\n' }, onMain: { 'd.txt': 'outro\n' } })
  assert.deepEqual(mergeMain(repo), { state: 'atualizada', files: [], regenerated: false })
  assert.deepEqual(parents(repo.dir), [repo.head, repo.main])
})

test('conflito só nos arquivos gerados é refeito a partir das fontes', () => {
  const repo = repository({
    onBranch: { 'a.txt': 'dois\n', [LOCK]: 'a.txt=dois b.txt=um\n' },
    onMain: { 'b.txt': 'três\n', [LOCK]: 'a.txt=um b.txt=três\n' }
  })
  assert.deepEqual(mergeMain(repo), { state: 'atualizada', files: [LOCK], regenerated: true })
  assert.equal(read(repo.dir, LOCK), 'a.txt=dois b.txt=três\n')
  assert.equal(git(repo.dir, 'show', `HEAD:${LOCK}`), 'a.txt=dois b.txt=três')
})

const TEXT_CONFLICT = { onBranch: { 'a.txt': 'meu\n' }, onMain: { 'a.txt': 'deles\n' } }

test('conflito de texto não é resolvido sem o agente e a branch fica como estava', () => {
  const repo = repository(TEXT_CONFLICT)
  assert.deepEqual(mergeMain(repo), { state: 'conflito', files: ['a.txt'], regenerated: false })
  assert.equal(git(repo.dir, 'rev-parse', 'HEAD'), repo.head)
  assert.equal(git(repo.dir, 'status', '--porcelain'), '')
})

test('o agente recebe o conflito com a configuração da principal', () => {
  const repo = repository({ onBranch: { 'a.txt': 'meu\n', [GUIDE]: 'instrução da branch\n', '.mcp.json': '{}\n' }, onMain: { 'a.txt': 'deles\n' } })
  const aside = h.tempDir('config')
  assert.deepEqual(stageForAgent({ ...repo, aside }), { files: ['a.txt'], aside: [] })
  assert.match(read(repo.dir, 'a.txt'), /^<<<<<<< /m)
  assert.equal(read(repo.dir, GUIDE), 'guia\n')
  assert.equal(fs.existsSync(path.join(repo.dir, '.mcp.json')), false)
})

test('depois do agente a junção leva a resolução e devolve a configuração da branch', () => {
  const repo = repository({ onBranch: { 'a.txt': 'meu\n', [GUIDE]: 'instrução da branch\n' }, onMain: { 'a.txt': 'deles\n' } })
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  h.write(path.join(repo.dir, 'a.txt'), 'os dois\n')
  assert.equal(finishAgent({ ...repo, aside }).state, 'atualizada')
  assert.equal(git(repo.dir, 'show', 'HEAD:a.txt'), 'os dois')
  assert.equal(git(repo.dir, 'show', `HEAD:${GUIDE}`), 'instrução da branch')
  assert.deepEqual(parents(repo.dir), [repo.head, repo.main])
  assert.equal(git(repo.dir, 'status', '--porcelain'), '')
})

test('conflito no guia é resolvido em uma cópia à parte', () => {
  const repo = repository({ onBranch: { [GUIDE]: 'meu guia\n' }, onMain: { [GUIDE]: 'guia novo\n' } })
  const aside = h.tempDir('config')
  assert.deepEqual(stageForAgent({ ...repo, aside }), { files: [GUIDE], aside: [GUIDE] })
  assert.equal(read(repo.dir, GUIDE), 'guia novo\n')
  assert.match(read(aside, GUIDE), /^<<<<<<< /m)
  h.write(path.join(aside, GUIDE), 'guia dos dois\n')
  assert.equal(finishAgent({ ...repo, aside }).state, 'atualizada')
  assert.equal(git(repo.dir, 'show', `HEAD:${GUIDE}`), 'guia dos dois')
})

test('conflito que sobra sem resolver não vira commit', () => {
  const repo = repository(TEXT_CONFLICT)
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  assert.deepEqual(finishAgent({ ...repo, aside }), { state: 'conflito', files: ['a.txt'], regenerated: false })
  assert.equal(git(repo.dir, 'rev-parse', 'HEAD'), repo.head)
})

test('o gancho de commit expõe a lista de gerados sem rodar ao ser carregado', () => {
  const result = spawnSync(process.execPath, ['-e', "console.log(require('./.githooks/check-sync.js').GENERATED_PATHS.length)"], { cwd: h.repoRoot, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim(), '9')
})

test('com conflito de texto e de gerado juntos, o agente só resolve o texto', () => {
  const repo = repository({
    onBranch: { 'a.txt': 'meu\n', [LOCK]: 'a.txt=meu b.txt=um\n' },
    onMain: { 'a.txt': 'deles\n', [LOCK]: 'a.txt=deles b.txt=um\n' }
  })
  const aside = h.tempDir('config')
  assert.deepEqual(stageForAgent({ ...repo, aside }).aside, [])
  assert.doesNotMatch(read(repo.dir, LOCK), /^<<<<<<< /m)
  h.write(path.join(repo.dir, 'a.txt'), 'os dois\n')
  const result = finishAgent({ ...repo, aside })
  assert.equal(result.state, 'atualizada')
  assert.equal(result.regenerated, true)
  assert.equal(git(repo.dir, 'show', `HEAD:${LOCK}`), 'a.txt=os dois b.txt=um')
})
