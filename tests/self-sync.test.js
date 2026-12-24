const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

afterEach(h.cleanup)

test('o .claude deste repositório está sincronizado com o perfil tooling', () => {
  const target = h.makeTarget({ 'package.json': h.read(h.repoRoot, 'package.json') })
  const result = h.run(h.repoRoot, target, '--profile', 'tooling')
  assert.equal(result.status, 0, result.output)

  const expected = JSON.parse(h.read(target, '.claude/claude-kit.lock.json'))
  const lockFile = path.join(h.repoRoot, '.claude', 'claude-kit.lock.json')
  assert.ok(fs.existsSync(lockFile), 'falta o .claude/claude-kit.lock.json: rode npm run sync')
  const actual = JSON.parse(fs.readFileSync(lockFile, 'utf8'))

  assert.deepEqual(Object.keys(actual.files).sort(), Object.keys(expected.files).sort(), 'os arquivos do .claude não batem com o catálogo: rode npm run sync')
  for (const rel of [...Object.keys(expected.files), '.claude/claude-kit.lock.json', '.claude/settings.json']) {
    assert.equal(h.read(h.repoRoot, rel), h.read(target, rel), `${rel} está desatualizado: rode npm run sync`)
  }
})

test('o repositório do kit não recebe plugin, bloqueio, arquivo de envio nem regra dos guias de tela', () => {
  const settings = JSON.parse(h.read(h.repoRoot, '.claude/settings.json'))

  assert.equal(settings.enabledPlugins, undefined)
  assert.equal(settings.extraKnownMarketplaces, undefined)
  assert.equal(settings.permissions?.deny, undefined)
  assert.ok(!h.exists(h.repoRoot, '.mwgrc'))
  assert.ok(!h.exists(h.repoRoot, '.claude/rules/web-guidance-standard.md'))
})

test('o hook de pre-commit roda o sync e adiciona o .claude ao commit', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(h.repoRoot, 'package.json'), 'utf8'))
  const hook = fs.readFileSync(path.join(h.repoRoot, '.githooks', 'pre-commit'), 'utf8')
  const claude = fs.readFileSync(path.join(h.repoRoot, '.claude', 'CLAUDE.md'), 'utf8')

  assert.equal(pkg.scripts.sync, 'node bin/ai-sync.js . --profile tooling')
  assert.match(pkg.scripts.prepare, /core\.hooksPath \.githooks/)
  assert.match(hook, /npm run sync/)
  assert.match(hook, /git add .*\.claude/)
  assert.ok(fs.statSync(path.join(h.repoRoot, '.githooks', 'pre-commit')).mode & 0o111, 'o hook precisa ser executável')
  assert.match(claude, /npm run sync/)
})

test('o hook e a conferência de sincronia tratam só os arquivos gerados do GitHub', () => {
  const hook = fs.readFileSync(path.join(h.repoRoot, '.githooks', 'pre-commit'), 'utf8')
  const checkSync = fs.readFileSync(path.join(h.repoRoot, '.githooks', 'check-sync.js'), 'utf8')

  assert.match(hook, /\.github\/CONTRIBUTING\.md/)
  assert.doesNotMatch(hook, /git add [^\n]*\.github(\s|$)/)
  assert.match(checkSync, /GENERATED_PATHS = \[[^\]]*'\.github\/CONTRIBUTING\.md'/)
  assert.match(hook, /\.github\/pull_request_template\.md/)
  assert.match(checkSync, /GENERATED_PATHS = \[[^\]]*'\.github\/pull_request_template\.md'/)
  for (const file of ['bug.md', 'feature.md']) {
    assert.match(hook, new RegExp(`\\.github/ISSUE_TEMPLATE/${file.replace('.', '\\.')}`))
    assert.match(checkSync, new RegExp(`GENERATED_PATHS = \\[[^\\]]*'\\.github/ISSUE_TEMPLATE/${file.replace('.', '\\.')}'`))
  }
  assert.doesNotMatch(hook, /\.github\/ISSUE_TEMPLATE(\s|"|$)/)
  assert.doesNotMatch(checkSync, /'\.github\/ISSUE_TEMPLATE'/)
})

const { spawnSync } = require('node:child_process')

const generatedPaths = ['.claude/agents', '.claude/rules', '.claude/skills', '.claude/settings.json', '.claude/claude-kit.lock.json', '.github/CONTRIBUTING.md', '.github/pull_request_template.md', '.github/ISSUE_TEMPLATE/bug.md', '.github/ISSUE_TEMPLATE/feature.md']
const copiedPaths = ['bin', 'catalog.json', 'agents', 'rules', 'skills', 'stacks', 'templates', 'profiles', '.claude', '.githooks', '.github/CONTRIBUTING.md', '.github/pull_request_template.md', '.github/ISSUE_TEMPLATE/bug.md', '.github/ISSUE_TEMPLATE/feature.md', 'package.json']
const refusalHint = 'npm run sync'

function gitEnv() {
  const env = { ...process.env }
  for (const name of Object.keys(env)) if (name.startsWith('GIT_')) delete env[name]
  return env
}

function git(cwd, ...args) {
  return gitWithEnv(cwd, {}, ...args)
}

function gitWithEnv(cwd, extraEnv, ...args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...gitEnv(), ...extraEnv } })
  return { status: result.status, output: result.stdout + result.stderr, stdout: result.stdout }
}

function removeGithubItems(repo, items) {
  const catalogFile = path.join(repo, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'))
  for (const [name, file] of Object.entries(items)) {
    fs.rmSync(path.join(repo, file), { recursive: true, force: true })
    delete (catalog.github || {})[name]
  }
  fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 2))
  for (const profileName of fs.readdirSync(path.join(repo, 'profiles'))) {
    const profileFile = path.join(repo, 'profiles', profileName)
    const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'))
    if (profile.github) profile.github = profile.github.filter((name) => !(name in items))
    fs.writeFileSync(profileFile, JSON.stringify(profile, null, 2))
  }
  const synced = spawnSync('npm', ['run', 'sync'], { cwd: repo, encoding: 'utf8', env: gitEnv() })
  assert.equal(synced.status, 0, synced.stderr)
}

const GITHUB_ITEM_FILES = {
  contributing: '.github/CONTRIBUTING.md',
  'pull-request-template': '.github/pull_request_template.md',
  'issue-templates': '.github/ISSUE_TEMPLATE'
}

function removeContributingFromRepo(repo) {
  removeGithubItems(repo, GITHUB_ITEM_FILES)
}

function removePullRequestTemplateFromRepo(repo) {
  removeGithubItems(repo, { 'pull-request-template': GITHUB_ITEM_FILES['pull-request-template'] })
}

function removeIssueTemplatesFromRepo(repo) {
  removeGithubItems(repo, { 'issue-templates': GITHUB_ITEM_FILES['issue-templates'] })
}

function makeHookedRepo({ withoutContributing = false, withoutPullRequestTemplate = false, withoutIssueTemplates = false } = {}) {
  const repo = h.tempDir('hooked')
  for (const rel of copiedPaths) fs.cpSync(path.join(h.repoRoot, rel), path.join(repo, rel), { recursive: true })
  if (withoutContributing) removeContributingFromRepo(repo)
  if (withoutPullRequestTemplate) removePullRequestTemplateFromRepo(repo)
  if (withoutIssueTemplates) removeIssueTemplatesFromRepo(repo)
  git(repo, 'init', '-q', '-b', 'main')
  git(repo, 'config', 'user.name', 'Teste')
  git(repo, 'config', 'user.email', 'teste@example.com')
  git(repo, 'config', 'commit.gpgsign', 'false')
  git(repo, 'config', 'core.hooksPath', '.githooks')
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '--no-verify', '-m', 'base')
  return repo
}

function appendLine(repo, rel, line = 'linha nova') {
  fs.appendFileSync(path.join(repo, rel), `\n${line}\n`)
}

function headIsInSync(repo) {
  const exported = h.tempDir('head')
  const archive = spawnSync('sh', ['-c', `git archive HEAD | tar -x -C "${exported}"`], { cwd: repo, env: gitEnv() })
  assert.equal(archive.status, 0)
  const fresh = h.tempDir('fresh')
  h.write(path.join(fresh, 'package.json'), h.read(exported, 'package.json'))
  const synced = h.run(exported, fresh, '--profile', 'tooling')
  assert.equal(synced.status, 0, synced.output)
  return generatedPaths.every((rel) => {
    const left = path.join(exported, rel)
    const right = path.join(fresh, rel)
    if (!fs.existsSync(left) || !fs.existsSync(right)) return fs.existsSync(left) === fs.existsSync(right)
    return fs.statSync(left).isDirectory() ? h.snapshot(left) === h.snapshot(right) : fs.readFileSync(left, 'utf8') === fs.readFileSync(right, 'utf8')
  })
}

function committedFiles(repo) {
  return git(repo, 'show', '--name-only', '--format=', 'HEAD').stdout.split('\n').filter(Boolean)
}

function stageSnapshot(repo) {
  return `${git(repo, 'diff', '--cached', '--name-status').stdout}\n${git(repo, 'ls-files', '-s').stdout}`
}

function commitWithScratch(repo, ...args) {
  const scratch = h.tempDir('scratch')
  const result = gitWithEnv(repo, { TMPDIR: scratch, NODE_DISABLE_COMPILE_CACHE: '1' }, 'commit', ...args)
  return { result, scratch }
}

function head(repo) {
  return git(repo, 'rev-parse', 'HEAD').stdout.trim()
}

test('commit sem caminhos passa quando o arquivo de contribuição não existe nem está no catálogo', () => {
  const repo = makeHookedRepo({ withoutContributing: true })
  assert.equal(fs.existsSync(path.join(repo, '.github', 'CONTRIBUTING.md')), false)
  appendLine(repo, 'README.md', 'linha nova')
  git(repo, 'add', 'README.md')
  const result = git(repo, 'commit', '-m', 'Altera texto')
  assert.equal(result.status, 0, result.output)
  assert.deepEqual(committedFiles(repo), ['README.md'])
})

test('commit sem caminhos passa quando o modelo de pull request não existe nem está no catálogo', () => {
  const repo = makeHookedRepo({ withoutPullRequestTemplate: true })
  assert.equal(fs.existsSync(path.join(repo, '.github', 'pull_request_template.md')), false)
  assert.equal(fs.existsSync(path.join(repo, '.github', 'CONTRIBUTING.md')), true)
  appendLine(repo, 'README.md', 'linha nova')
  git(repo, 'add', 'README.md')
  const result = git(repo, 'commit', '-m', 'Altera texto')
  assert.equal(result.status, 0, result.output)
  assert.deepEqual(committedFiles(repo), ['README.md'])
})

test('commit sem caminhos passa quando os modelos de issue não existem nem estão no catálogo', () => {
  const repo = makeHookedRepo({ withoutIssueTemplates: true })
  assert.equal(fs.existsSync(path.join(repo, '.github', 'ISSUE_TEMPLATE')), false)
  assert.equal(fs.existsSync(path.join(repo, '.github', 'CONTRIBUTING.md')), true)
  appendLine(repo, 'README.md', 'linha nova')
  git(repo, 'add', 'README.md')
  const result = git(repo, 'commit', '-m', 'Altera texto')
  assert.equal(result.status, 0, result.output)
  assert.deepEqual(committedFiles(repo), ['README.md'])
})

test('commit por caminho só da fonte alterada é recusado e nada é commitado', () => {
  const repo = makeHookedRepo()
  const before = head(repo)
  appendLine(repo, 'rules/commit-standard.md')
  const result = git(repo, 'commit', '-m', 'Altera regra', '--', 'rules/commit-standard.md')
  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, new RegExp(refusalHint))
  assert.match(result.output, /\.claude\/rules\/commit-standard\.md/)
  assert.equal(head(repo), before)
})

test('commit por caminho da fonte com os gerados atualizados passa e fica em sincronia', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'rules/commit-standard.md')
  const synced = spawnSync('npm', ['run', 'sync'], { cwd: repo, encoding: 'utf8', env: gitEnv() })
  assert.equal(synced.status, 0, synced.stderr)
  const result = git(repo, 'commit', '-m', 'Altera regra', '--', 'rules/commit-standard.md', '.claude/rules/commit-standard.md', '.claude/claude-kit.lock.json', '.github/CONTRIBUTING.md')
  assert.equal(result.status, 0, result.output)
  assert.ok(headIsInSync(repo))
})

test('commit sem caminhos com a fonte no stage passa, leva os gerados e fica em sincronia', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'rules/commit-standard.md')
  git(repo, 'add', 'rules/commit-standard.md')
  const result = git(repo, 'commit', '-m', 'Altera regra')
  assert.equal(result.status, 0, result.output)
  assert.ok(committedFiles(repo).includes('.claude/claude-kit.lock.json'))
  assert.ok(headIsInSync(repo))
})

test('commit sem caminhos com fonte de outro agente fora do stage é recusado sem mexer no stage', () => {
  const repo = makeHookedRepo()
  const before = head(repo)
  appendLine(repo, 'rules/commit-standard.md')
  appendLine(repo, 'rules/git-standard.md')
  git(repo, 'add', 'rules/commit-standard.md')
  const stagedBefore = stageSnapshot(repo)
  const result = git(repo, 'commit', '-m', 'Altera regra')
  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, new RegExp(refusalHint))
  assert.equal(head(repo), before)
  assert.equal(stageSnapshot(repo), stagedBefore)
})

test('commit por caminho de uma fonte com outra fonte alterada por outro agente é recusado', () => {
  const repo = makeHookedRepo()
  const before = head(repo)
  appendLine(repo, 'rules/commit-standard.md')
  appendLine(repo, 'rules/git-standard.md')
  const refused = git(repo, 'commit', '-m', 'Altera regra', '--', 'rules/commit-standard.md')
  assert.notEqual(refused.status, 0, refused.output)
  assert.match(refused.output, /outro agente/)
  assert.equal(head(repo), before)
  const withGenerated = git(repo, 'commit', '-m', 'Altera regra', '--', 'rules/commit-standard.md', '.claude/rules/commit-standard.md', '.claude/rules/git-standard.md', '.claude/claude-kit.lock.json')
  assert.notEqual(withGenerated.status, 0, withGenerated.output)
  assert.equal(head(repo), before)
})

test('commit por caminho só da especificação não leva nada do .claude nem é recusado', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'rules/commit-standard.md')
  appendLine(repo, 'rules/git-standard.md')
  h.write(path.join(repo, '.specs/tarefa.md'), 'especificação\n')
  git(repo, 'add', '.specs/tarefa.md')
  const result = git(repo, 'commit', '-m', 'Docs', '--', '.specs/tarefa.md')
  assert.equal(result.status, 0, result.output)
  assert.deepEqual(committedFiles(repo), ['.specs/tarefa.md'])
  const staged = git(repo, 'diff', '--cached', '--name-only').stdout
  assert.equal(staged, '')
})

test('o último commit fora de sincronia faz recusar até o commit que não toca fonte', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'rules/commit-standard.md')
  git(repo, 'add', 'rules/commit-standard.md')
  git(repo, 'commit', '-q', '--no-verify', '-m', 'Fonte sem gerados')
  h.write(path.join(repo, '.specs/tarefa.md'), 'especificação\n')
  git(repo, 'add', '.specs/tarefa.md')
  const result = git(repo, 'commit', '-m', 'Docs', '--', '.specs/tarefa.md')
  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, /o último commit está fora de sincronia/)
  assert.match(result.output, new RegExp(refusalHint))
})

test('em worktree vinculada o commit por caminho da fonte é recusado e o da especificação passa', () => {
  const repo = makeHookedRepo()
  const linked = path.join(h.tempDir('linked'), 'trabalho')
  assert.equal(git(repo, 'worktree', 'add', '-q', '-b', 'tarefa', linked).status, 0)
  appendLine(linked, 'rules/commit-standard.md')
  const before = head(linked)
  const refused = git(linked, 'commit', '-m', 'Altera regra', '--', 'rules/commit-standard.md')
  assert.notEqual(refused.status, 0, refused.output)
  assert.equal(head(linked), before)
  h.write(path.join(linked, '.specs/tarefa.md'), 'especificação\n')
  git(linked, 'add', '.specs/tarefa.md')
  const accepted = git(linked, 'commit', '-m', 'Docs', '--', '.specs/tarefa.md')
  assert.equal(accepted.status, 0, accepted.output)
  assert.deepEqual(committedFiles(linked), ['.specs/tarefa.md'])
})

test('commits recusados e aceitos não deixam pastas temporárias para trás', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'rules/commit-standard.md')
  const refused = commitWithScratch(repo, '-m', 'Altera regra', '--', 'rules/commit-standard.md')
  assert.notEqual(refused.result.status, 0, refused.result.output)
  assert.deepEqual(fs.readdirSync(refused.scratch), [])
  h.write(path.join(repo, '.specs/tarefa.md'), 'especificação\n')
  git(repo, 'add', '.specs/tarefa.md')
  git(repo, 'restore', '--source=HEAD', '--worktree', '--staged', 'rules/commit-standard.md')
  const accepted = commitWithScratch(repo, '-m', 'Docs', '--', '.specs/tarefa.md')
  assert.equal(accepted.result.status, 0, accepted.result.output)
  assert.deepEqual(fs.readdirSync(accepted.scratch), [])
})

function assertSyncFailureRefused(repo, before, stageBefore, { result, scratch }, hint) {
  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, /o sync falhou/)
  assert.match(result.output, /catalog\.json/)
  assert.doesNotMatch(result.output, /SyntaxError/)
  if (hint) assert.match(result.output, hint)
  assert.equal(head(repo), before)
  assert.equal(stageSnapshot(repo), stageBefore)
  assert.deepEqual(fs.readdirSync(scratch), [])
}

test('sync falhando na pasta recusa o commit por caminho com mensagem em português', () => {
  const repo = makeHookedRepo()
  fs.writeFileSync(path.join(repo, 'catalog.json'), '{ quebrado')
  h.write(path.join(repo, '.specs/tarefa.md'), 'especificação\n')
  git(repo, 'add', '.specs/tarefa.md')
  const before = head(repo)
  const stageBefore = stageSnapshot(repo)
  assertSyncFailureRefused(repo, before, stageBefore, commitWithScratch(repo, '-m', 'Docs', '--', '.specs/tarefa.md'), /npm run sync/)
})

test('sync falhando na pasta recusa o commit sem caminhos com mensagem em português', () => {
  const repo = makeHookedRepo()
  fs.writeFileSync(path.join(repo, 'catalog.json'), '{ quebrado')
  git(repo, 'add', 'catalog.json')
  const before = head(repo)
  const stageBefore = stageSnapshot(repo)
  assertSyncFailureRefused(repo, before, stageBefore, commitWithScratch(repo, '-m', 'Quebra catálogo'), /npm run sync/)
})

test('sync falhando só no stage recusa o commit sem caminhos com mensagem em português', () => {
  const repo = makeHookedRepo()
  const validCatalog = fs.readFileSync(path.join(repo, 'catalog.json'), 'utf8')
  fs.writeFileSync(path.join(repo, 'catalog.json'), '{ quebrado')
  git(repo, 'add', 'catalog.json')
  fs.writeFileSync(path.join(repo, 'catalog.json'), validCatalog)
  const before = head(repo)
  const stageBefore = stageSnapshot(repo)
  assertSyncFailureRefused(repo, before, stageBefore, commitWithScratch(repo, '-m', 'Quebra catálogo'), /o que está preparado/)
})

test('catálogo inválido no último commit recusa o commit por caminho da especificação mandando conferir o último commit', () => {
  const repo = makeHookedRepo()
  const validCatalog = fs.readFileSync(path.join(repo, 'catalog.json'), 'utf8')
  fs.writeFileSync(path.join(repo, 'catalog.json'), '{ quebrado')
  git(repo, 'add', 'catalog.json')
  git(repo, 'commit', '-q', '--no-verify', '-m', 'Catálogo quebrado')
  fs.writeFileSync(path.join(repo, 'catalog.json'), validCatalog)
  h.write(path.join(repo, '.specs/tarefa.md'), 'especificação\n')
  git(repo, 'add', '.specs/tarefa.md')
  const before = head(repo)
  const stageBefore = stageSnapshot(repo)
  assertSyncFailureRefused(repo, before, stageBefore, commitWithScratch(repo, '-m', 'Docs', '--', '.specs/tarefa.md'), /o último commit/)
})

test('o arquivo de contribuição do repositório está idêntico à regra de commit e registrado', () => {
  const lock = JSON.parse(h.read(h.repoRoot, '.claude/claude-kit.lock.json'))

  assert.ok(lock.files['.github/CONTRIBUTING.md'])
  assert.equal(h.read(h.repoRoot, '.github/CONTRIBUTING.md'), h.read(h.repoRoot, 'rules/commit-standard.md'))
})

test('commit sem caminhos com a regra de commit no stage leva a regra gerada e o arquivo de contribuição', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'rules/commit-standard.md')
  git(repo, 'add', 'rules/commit-standard.md')
  const result = git(repo, 'commit', '-m', 'Altera regra')

  assert.equal(result.status, 0, result.output)
  const files = committedFiles(repo)
  assert.ok(files.includes('.claude/rules/commit-standard.md'))
  assert.ok(files.includes('.github/CONTRIBUTING.md'))
  assert.ok(files.every((file) => file === 'rules/commit-standard.md' || file.startsWith('.claude/') || file === '.github/CONTRIBUTING.md'))
  assert.ok(headIsInSync(repo))
})

test('commit por caminhos sem o arquivo de contribuição atualizado é recusado', () => {
  const repo = makeHookedRepo()
  const before = head(repo)
  appendLine(repo, 'rules/commit-standard.md')
  const synced = spawnSync('npm', ['run', 'sync'], { cwd: repo, encoding: 'utf8', env: gitEnv() })
  assert.equal(synced.status, 0, synced.stderr)
  const result = git(repo, 'commit', '-m', 'Altera regra', '--', 'rules/commit-standard.md', '.claude/rules/commit-standard.md', '.claude/claude-kit.lock.json')

  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, /\.github\/CONTRIBUTING\.md/)
  assert.equal(head(repo), before)
})

test('o modelo de pull request do repositório está idêntico à fonte e registrado', () => {
  const lock = JSON.parse(h.read(h.repoRoot, '.claude/claude-kit.lock.json'))

  assert.ok(lock.files['.github/pull_request_template.md'])
  assert.equal(h.read(h.repoRoot, '.github/pull_request_template.md'), h.read(h.repoRoot, 'templates/pull-request.md'))
})

test('commit sem caminhos com o modelo no stage leva o modelo gerado e nenhum outro arquivo do GitHub', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'templates/pull-request.md')
  git(repo, 'add', 'templates/pull-request.md')
  const result = git(repo, 'commit', '-m', 'Altera modelo')

  assert.equal(result.status, 0, result.output)
  const files = committedFiles(repo)
  assert.ok(files.includes('.github/pull_request_template.md'))
  assert.ok(files.every((file) => file === 'templates/pull-request.md' || file.startsWith('.claude/') || file === '.github/pull_request_template.md'))
  assert.ok(headIsInSync(repo))
})

test('commit por caminhos sem o modelo de pull request atualizado é recusado', () => {
  const repo = makeHookedRepo()
  const before = head(repo)
  appendLine(repo, 'templates/pull-request.md')
  const synced = spawnSync('npm', ['run', 'sync'], { cwd: repo, encoding: 'utf8', env: gitEnv() })
  assert.equal(synced.status, 0, synced.stderr)
  const result = git(repo, 'commit', '-m', 'Altera modelo', '--', 'templates/pull-request.md', '.claude/claude-kit.lock.json')

  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, /\.github\/pull_request_template\.md/)
  assert.equal(head(repo), before)
})

test('os modelos de issue do repositório estão idênticos às fontes e registrados', () => {
  const lock = JSON.parse(h.read(h.repoRoot, '.claude/claude-kit.lock.json'))

  for (const name of ['bug', 'feature']) {
    assert.ok(lock.files[`.github/ISSUE_TEMPLATE/${name}.md`])
    assert.equal(h.read(h.repoRoot, `.github/ISSUE_TEMPLATE/${name}.md`), h.read(h.repoRoot, `templates/issue/${name}.md`))
  }
})

test('as listas de gerados do GitHub no gancho e na conferência batem com o que o perfil tooling entrega', () => {
  const target = h.makeTarget()
  const result = h.run(h.repoRoot, target, '--profile', 'tooling')
  assert.equal(result.status, 0, result.output)
  const delivered = Object.keys(JSON.parse(h.read(target, '.claude/claude-kit.lock.json')).files)
    .filter((file) => file.startsWith('.github/'))
    .sort()
  const hook = fs.readFileSync(path.join(h.repoRoot, '.githooks', 'pre-commit'), 'utf8')
  const checkSync = fs.readFileSync(path.join(h.repoRoot, '.githooks', 'check-sync.js'), 'utf8')
  const inHook = hook.match(/for generated in ([^;]*); do/)[1].split(/\s+/).sort()
  const inCheckSync = [...checkSync.match(/GENERATED_PATHS = \[([^\]]*)\]/)[1].matchAll(/'(\.github\/[^']+)'/g)].map((found) => found[1]).sort()

  assert.deepEqual(inHook, delivered)
  assert.deepEqual(inCheckSync, delivered)
  assert.deepEqual(generatedPaths.filter((file) => file.startsWith('.github/')).sort(), delivered)
})

test('commit sem caminhos com um modelo de issue no stage leva só os modelos gerados do GitHub', () => {
  const repo = makeHookedRepo()
  appendLine(repo, 'templates/issue/bug.md')
  git(repo, 'add', 'templates/issue/bug.md')
  const result = git(repo, 'commit', '-m', 'Altera modelo')

  assert.equal(result.status, 0, result.output)
  const files = committedFiles(repo)
  assert.ok(files.includes('.github/ISSUE_TEMPLATE/bug.md'))
  assert.ok(files.every((file) => file === 'templates/issue/bug.md' || file.startsWith('.claude/') || file === '.github/ISSUE_TEMPLATE/bug.md'))
  assert.ok(headIsInSync(repo))
})

test('commit por caminhos sem o modelo de issue atualizado é recusado', () => {
  const repo = makeHookedRepo()
  const before = head(repo)
  appendLine(repo, 'templates/issue/bug.md')
  const synced = spawnSync('npm', ['run', 'sync'], { cwd: repo, encoding: 'utf8', env: gitEnv() })
  assert.equal(synced.status, 0, synced.stderr)
  const result = git(repo, 'commit', '-m', 'Altera modelo', '--', 'templates/issue/bug.md', '.claude/claude-kit.lock.json')

  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, /\.github\/ISSUE_TEMPLATE\/bug\.md/)
  assert.equal(head(repo), before)
})

function removeTypesFromRepo(repo) {
  const catalogFile = path.join(repo, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'))
  delete catalog.types
  fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 2))
  fs.rmSync(path.join(repo, '.claude', 'claude-kit.lock.json'))
  const synced = spawnSync('npm', ['run', 'sync'], { cwd: repo, encoding: 'utf8', env: gitEnv() })
  assert.equal(synced.status, 0, synced.stderr)
}

test('o commit que traz os tipos passa quando o commit anterior ainda não os tem', () => {
  const repo = makeHookedRepo()
  const catalog = h.read(repo, 'catalog.json')
  removeTypesFromRepo(repo)
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '--no-verify', '-m', 'sem tipos')
  h.write(path.join(repo, 'catalog.json'), catalog)
  git(repo, 'add', 'catalog.json')

  const result = git(repo, 'commit', '-m', 'Adiciona os tipos')

  assert.equal(result.status, 0, result.output)
  assert.equal(JSON.parse(h.read(repo, '.claude/claude-kit.lock.json')).options.type, 'package')
  assert.ok(headIsInSync(repo))
})

test('commit com o tipo do registro desatualizado é recusado', () => {
  const repo = makeHookedRepo()
  const lockFile = '.claude/claude-kit.lock.json'
  const lock = JSON.parse(h.read(repo, lockFile))
  h.write(path.join(repo, lockFile), `${JSON.stringify({ ...lock, options: { type: 'app' } }, null, 2)}\n`)
  git(repo, 'add', lockFile)
  const before = head(repo)

  const result = git(repo, 'commit', '-m', 'Troca o tipo à mão')

  assert.notEqual(result.status, 0, result.output)
  assert.match(result.output, /claude-kit\.lock\.json/)
  assert.equal(head(repo), before)
})
