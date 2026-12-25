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
  for (const [file, content] of Object.entries(files)) {
    if (content === null) fs.rmSync(path.join(dir, file))
    else h.write(path.join(dir, file), content)
  }
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', message)
  return git(dir, 'rev-parse', 'HEAD')
}

const lockOf = (dir) => ['a.txt', 'b.txt'].map((file) => `${file}=${fs.existsSync(path.join(dir, file)) ? read(dir, file).trim() : ''}`).join(' ') + '\n'
const sync = (dir) => h.write(path.join(dir, LOCK), lockOf(dir))

function declare(actions) {
  const out = h.tempDir('saida')
  const conflicts = Object.entries(actions).map(([file, action]) => ({ file, action, resolution: 'Explicação.' }))
  h.write(path.join(out, 'result.json'), JSON.stringify({ update: true, points: [{ kind: 'respondeu', text: 'Feito.' }], conflicts }))
  return out
}

function repository({ base = {}, onBranch = {}, onMain = {} } = {}) {
  const dir = h.tempDir('pedido')
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'config', 'user.name', 'teste')
  git(dir, 'config', 'user.email', 'teste@exemplo.com')
  commit(dir, { 'a.txt': 'um\n', 'b.txt': 'um\n', [LOCK]: 'a.txt=um b.txt=um\n', [GUIDE]: 'guia\n', ...base }, 'base')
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
  assert.equal(finishAgent({ ...repo, aside, out: declare({ 'a.txt': 'juntei' }) }).state, 'atualizada')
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
  assert.equal(finishAgent({ ...repo, aside, out: declare({ [GUIDE]: 'juntei' }) }).state, 'atualizada')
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
  const result = finishAgent({ ...repo, aside, out: declare({ 'a.txt': 'juntei' }) })
  assert.equal(result.state, 'atualizada')
  assert.equal(result.regenerated, true)
  assert.equal(git(repo.dir, 'show', `HEAD:${LOCK}`), 'a.txt=os dois b.txt=um')
})

const picture = (tail) => Buffer.from([0, 1, 2, ...tail])
const SILENT_CONFLICTS = {
  'apagado na branch e mudado na principal': { onBranch: { 'a.txt': null }, onMain: { 'a.txt': 'deles\n' } },
  'mudado na branch e apagado na principal': { onBranch: { 'a.txt': 'meu\n' }, onMain: { 'a.txt': null } },
  binário: { base: { 'f.bin': picture([3]) }, onBranch: { 'f.bin': picture([4]) }, onMain: { 'f.bin': picture([5]) } },
  'renomeado dos dois lados': { onBranch: { 'a.txt': null, 'meu.txt': 'um\n' }, onMain: { 'a.txt': null, 'deles.txt': 'um\n' } }
}

function finishUntouched(changes, actions = {}) {
  const repo = repository(changes)
  const aside = h.tempDir('config')
  const { files } = stageForAgent({ ...repo, aside })
  return { repo, files, result: finishAgent({ ...repo, aside, out: declare(actions) }) }
}

for (const [name, changes] of Object.entries(SILENT_CONFLICTS)) {
  test(`conflito sem marca de texto, ${name}, não passa por resolvido sem ninguém tocar`, () => {
    const { repo, result } = finishUntouched(changes)
    assert.equal(result.state, 'conflito')
    assert.equal(git(repo.dir, 'rev-parse', 'HEAD'), repo.head)
  })

  test(`conflito sem marca de texto, ${name}, não vale como juntado sem nenhuma edição`, () => {
    const probe = finishUntouched(changes)
    const actions = Object.fromEntries(probe.files.map((file) => [file, 'juntei']))
    assert.equal(finishUntouched(changes, actions).result.state, 'conflito')
  })
}

test('arquivo editado mas não declarado continua em conflito', () => {
  const repo = repository(TEXT_CONFLICT)
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  h.write(path.join(repo.dir, 'a.txt'), 'os dois\n')
  assert.equal(finishAgent({ ...repo, aside, out: declare({}) }).state, 'conflito')
})

test('a lista de conflitos não vem de arquivo que o agente alcança', () => {
  const repo = repository(SILENT_CONFLICTS.binário)
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  h.write(path.join(aside, 'state.json'), JSON.stringify({ files: [], held: [] }))
  assert.equal(finishAgent({ ...repo, aside, out: declare({}) }).state, 'conflito')
})

const sideOf = (dir, file) => spawnSync('git', ['cat-file', 'blob', `HEAD:${file}`], { cwd: dir }).stdout

for (const [action, expected] of [['branch', picture([4])], ['principal', picture([5])]]) {
  test(`no binário, escolher o lado ${action} leva os bytes dele`, () => {
    const { repo, result } = finishUntouched(SILENT_CONFLICTS.binário, { 'f.bin': action })
    assert.equal(result.state, 'atualizada')
    assert.deepEqual(sideOf(repo.dir, 'f.bin'), expected)
    assert.deepEqual(result.resolved, [{ file: 'f.bin', action }])
  })
}

test('apagar remove o arquivo em conflito', () => {
  const { repo, result } = finishUntouched(SILENT_CONFLICTS['mudado na branch e apagado na principal'], { 'a.txt': 'apagar' })
  assert.equal(result.state, 'atualizada')
  assert.equal(git(repo.dir, 'ls-files', 'a.txt'), '')
})

test('escolher o lado que apagou o arquivo o apaga e diz isso', () => {
  const { repo, result } = finishUntouched(SILENT_CONFLICTS['apagado na branch e mudado na principal'], { 'a.txt': 'branch' })
  assert.equal(git(repo.dir, 'ls-files', 'a.txt'), '')
  assert.deepEqual(result.resolved, [{ file: 'a.txt', action: 'apagar' }])
})

test('o renomeado dos dois lados é resolvido com uma declaração por nome', () => {
  const { repo, result } = finishUntouched(SILENT_CONFLICTS['renomeado dos dois lados'], { 'a.txt': 'apagar', 'meu.txt': 'branch', 'deles.txt': 'apagar' })
  assert.equal(result.state, 'atualizada')
  assert.equal(git(repo.dir, 'ls-files', 'a.txt', 'meu.txt', 'deles.txt'), 'meu.txt')
})

const BRANCH_INSTRUCTIONS = { 'CLAUDE.local.md': 'da branch\n', 'sub/CLAUDE.md': 'da branch\n', 'sub/CLAUDE.local.md': 'da branch\n', 'sub/.claude/rules/x.md': 'da branch\n', 'AGENTS.md': 'da branch\n', 'sub/.mcp.json': '{}\n' }
const onDisk = (repo, file) => fs.existsSync(path.join(repo.dir, file))

function staged(changes) {
  const repo = repository(changes)
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  return { repo, aside }
}

function assertKept({ repo, aside }, files) {
  finishAgent({ ...repo, aside, out: declare({}) })
  assert.equal(git(repo.dir, 'status', '--porcelain'), '')
  for (const [file, content] of Object.entries(files)) assert.equal(git(repo.dir, 'show', `HEAD:${file}`), content.trim())
}

test('instruções que só a branch tem não chegam ao agente e continuam na branch', () => {
  const session = staged({ onBranch: BRANCH_INSTRUCTIONS })
  for (const file of Object.keys(BRANCH_INSTRUCTIONS)) assert.equal(onDisk(session.repo, file), false, file)
  assertKept(session, BRANCH_INSTRUCTIONS)
})

const IMPORTING = { [GUIDE]: 'guia\n@../rules/commit.md\n`@../solto.md`\n', 'rules/commit.md': 'regra @extra.md\n', 'solto.md': 'solto\n' }
const BRANCH_IMPORTS = { 'rules/commit.md': 'regra da branch\n', 'rules/extra.md': 'extra da branch\n', 'solto.md': 'solto da branch\n' }

for (const [name, onMain] of [['em dia', {}], ['atrasada', { 'd.txt': 'principal\n' }]]) {
  test(`os arquivos que o guia da principal importa vêm da principal, com a branch ${name}`, () => {
    const session = staged({ base: IMPORTING, onBranch: BRANCH_IMPORTS, onMain })
    assert.equal(read(session.repo.dir, 'rules/commit.md'), 'regra @extra.md\n')
    assert.equal(onDisk(session.repo, 'rules/extra.md'), false)
    assert.equal(read(session.repo.dir, 'solto.md'), 'solto da branch\n')
    assertKept(session, BRANCH_IMPORTS)
  })
}

test('um atalho criado pela branch no lugar de uma pasta não desvia a escrita da principal', () => {
  const outside = h.tempDir('fora')
  const repo = repository({ base: IMPORTING })
  git(repo.dir, 'switch', '-q', 'feat/1-x')
  fs.rmSync(path.join(repo.dir, 'rules'), { recursive: true })
  fs.symlinkSync(outside, path.join(repo.dir, 'rules'))
  git(repo.dir, 'add', '-A')
  git(repo.dir, 'commit', '-q', '-m', 'atalho')
  const head = git(repo.dir, 'rev-parse', 'HEAD')
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, head, aside })
  assert.deepEqual(fs.readdirSync(outside), [])
  assert.equal(read(repo.dir, 'rules/commit.md'), 'regra @extra.md\n')
  finishAgent({ ...repo, head, aside, out: declare({}) })
  assert.equal(git(repo.dir, 'status', '--porcelain'), '')
  assert.equal(fs.lstatSync(path.join(repo.dir, 'rules')).isSymbolicLink(), true)
})

test('lista de cópias adulterada não põe instrução plantada no commit', () => {
  const session = staged({ ...TEXT_CONFLICT, onBranch: { 'a.txt': 'meu\n', [GUIDE]: 'instrução da branch\n' } })
  h.write(path.join(session.aside, GUIDE), 'plantada\n')
  h.write(path.join(session.aside, 'state.json'), JSON.stringify({ files: ['a.txt'], held: [GUIDE] }))
  h.write(path.join(session.repo.dir, 'a.txt'), 'os dois\n')
  assert.equal(finishAgent({ ...session.repo, aside: session.aside, out: declare({ 'a.txt': 'juntei' }) }).state, 'atualizada')
  assert.equal(git(session.repo.dir, 'show', `HEAD:${GUIDE}`), 'instrução da branch')
})

test('lista de cópias adulterada não escreve fora da pasta', () => {
  const repo = repository(TEXT_CONFLICT)
  const root = h.tempDir('config')
  const aside = path.join(root, 'juncao')
  stageForAgent({ ...repo, aside })
  const name = `fora-${path.basename(root)}`
  const target = path.join(repo.dir, '..', name)
  h.write(path.join(root, name), 'x\n')
  h.write(path.join(aside, 'state.json'), JSON.stringify({ files: [], held: [`../${name}`] }))
  finishAgent({ ...repo, aside, out: declare({}) })
  const written = fs.existsSync(target)
  fs.rmSync(target, { force: true })
  assert.equal(written, false)
})

const LONG = 'l1\nl2\nl3\nl4\nl5\nl6\nl7\nl8\n'
const edited = (text) => LONG.replace('l4', text)
const RENAMED = {
  principal: { base: { 'velho.txt': LONG }, onBranch: { 'velho.txt': null, 'novo.txt': edited('da branch') }, onMain: { 'velho.txt': edited('da principal') } },
  branch: { base: { 'velho.txt': LONG }, onBranch: { 'velho.txt': edited('da branch') }, onMain: { 'velho.txt': null, 'novo.txt': edited('da principal') } }
}

for (const [action, changes] of Object.entries(RENAMED)) {
  test(`escolher o lado ${action} é recusado quando ele tem o conteúdo com o nome antigo`, () => {
    const { repo, files, result } = finishUntouched(changes, { 'novo.txt': action })
    assert.deepEqual(files, ['novo.txt'])
    assert.deepEqual(result, { state: 'conflito', files: ['novo.txt'], renamed: ['novo.txt'], regenerated: false })
    assert.equal(git(repo.dir, 'rev-parse', 'HEAD'), repo.head)
  })
}

test('um atalho no lugar do arquivo em conflito não vale como juntado', () => {
  const repo = repository(TEXT_CONFLICT)
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  fs.rmSync(path.join(repo.dir, 'a.txt'))
  fs.symlinkSync('b.txt', path.join(repo.dir, 'a.txt'))
  assert.equal(finishAgent({ ...repo, aside, out: declare({ 'a.txt': 'juntei' }) }).state, 'conflito')
})

test('com a branch em dia, o arquivo novo e a correção do agente entram no commit', () => {
  const session = staged({ onBranch: { 'c.txt': 'com erro\n' } })
  h.write(path.join(session.repo.dir, 'c.txt'), 'corrigido\n')
  h.write(path.join(session.repo.dir, 'novo.txt'), 'novo\n')
  assert.equal(finishAgent({ ...session.repo, aside: session.aside, out: declare({}) }).state, 'atualizada')
  assert.equal(git(session.repo.dir, 'show', 'HEAD:c.txt'), 'corrigido')
  assert.equal(git(session.repo.dir, 'show', 'HEAD:novo.txt'), 'novo')
  assert.deepEqual(parents(session.repo.dir), [session.repo.head])
})

for (const [name, onMain] of [['em dia', {}], ['atrasada', { 'd.txt': 'principal\n' }]]) {
  test(`o guia apagado na branch ${name} chega ao agente pela principal e continua apagado`, () => {
    const session = staged({ onBranch: { [GUIDE]: null }, onMain })
    assert.equal(read(session.repo.dir, GUIDE), 'guia\n')
    finishAgent({ ...session.repo, aside: session.aside, out: declare({}) })
    assert.equal(git(session.repo.dir, 'ls-files', GUIDE), '')
    assert.equal(git(session.repo.dir, 'status', '--porcelain'), '')
  })
}

const TABBED = 'com\ttabulação.txt'

test('arquivo com tabulação no nome em conflito é listado inteiro e resolvido', () => {
  const { repo, files, result } = finishUntouched({ base: { [TABBED]: 'um\n' }, onBranch: { [TABBED]: 'meu\n' }, onMain: { [TABBED]: 'deles\n' } }, { [TABBED]: 'branch' })
  assert.deepEqual(files, [TABBED])
  assert.equal(result.state, 'atualizada')
  assert.equal(git(repo.dir, 'show', `HEAD:${TABBED}`), 'meu')
})

test('edição do agente em arquivo de instruções é descartada e listada', () => {
  const session = staged({ onBranch: { 'c.txt': 'x\n' } })
  h.write(path.join(session.repo.dir, GUIDE), 'mexido pelo agente\n')
  h.write(path.join(session.repo.dir, 'sub', 'CLAUDE.md'), 'novo\n')
  const result = finishAgent({ ...session.repo, aside: session.aside, out: declare({}) })
  assert.deepEqual(result.discarded.sort(), [GUIDE, 'sub/CLAUDE.md'])
  assert.equal(git(session.repo.dir, 'show', `HEAD:${GUIDE}`), 'guia')
})

test('sem edição do agente nada é listado como descartado, mesmo com a branch diferente da principal', () => {
  const session = staged({ onBranch: { [GUIDE]: 'guia da branch\n', 'CLAUDE.local.md': 'da branch\n' } })
  assert.equal(finishAgent({ ...session.repo, aside: session.aside, out: declare({}) }).discarded, undefined)
})

test('a mudança pedida com a branch atrasada vai junto da junção', () => {
  const session = staged({ ...TEXT_CONFLICT, onBranch: { 'a.txt': 'meu\n', 'c.txt': 'x\n' } })
  h.write(path.join(session.repo.dir, 'a.txt'), 'os dois\n')
  h.write(path.join(session.repo.dir, 'novo.txt'), 'pedido\n')
  assert.equal(finishAgent({ ...session.repo, aside: session.aside, out: declare({ 'a.txt': 'juntei' }) }).state, 'atualizada')
  assert.equal(git(session.repo.dir, 'show', 'HEAD:novo.txt'), 'pedido')
  assert.equal(parents(session.repo.dir).length, 2)
})

const { conflictsOf } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-prepare.js'))

test('a lista de conflitos falha quando o git não consegue simular a junção', () => {
  const repo = repository()
  assert.throws(() => conflictsOf(repo.dir, 'f'.repeat(40), repo.main), /merge-tree/)
})

const copyOf = (session, file) => path.join(session.aside, 'mudancas', `${file}.proposta`)

function declareInstructions(files) {
  const out = h.tempDir('saida')
  h.write(path.join(out, 'result.json'), JSON.stringify({ update: true, points: [{ kind: 'mudou', text: 'Feito.' }], conflicts: [], instructions: files }))
  return out
}

const finishWith = (session, files) => finishAgent({ ...session.repo, aside: session.aside, out: declareInstructions(files) })
const atHead = (session, file) => git(session.repo.dir, 'show', `HEAD:${file}`)

test('a mudança pedida nas instruções sai da cópia declarada, e o agente continua lendo a principal', () => {
  const session = staged({ onBranch: { [GUIDE]: 'guia da branch\n' } })
  assert.equal(read(session.aside, `mudancas/${GUIDE}.proposta`), 'guia da branch\n')
  h.write(copyOf(session, GUIDE), 'guia da branch\nnova linha\n')
  assert.equal(read(session.repo.dir, GUIDE), 'guia\n')
  const result = finishWith(session, [GUIDE])
  assert.equal(result.state, 'atualizada')
  assert.equal(atHead(session, GUIDE), 'guia da branch\nnova linha')
  assert.equal(result.discarded, undefined)
  assert.equal(result.rejected, undefined)
})

test('cópia mudada sem declaração é descartada e listada', () => {
  const session = staged({ onBranch: { [GUIDE]: 'guia da branch\n' } })
  h.write(copyOf(session, GUIDE), 'outra\n')
  const result = finishWith(session, [])
  assert.deepEqual(result.discarded, [GUIDE])
  assert.equal(atHead(session, GUIDE), 'guia da branch')
})

test('arquivo de instruções novo e arquivo que o guia importa mudam pela cópia', () => {
  const session = staged({ base: { [GUIDE]: 'guia\n@../rules/commit.md\n', 'rules/commit.md': 'regra\n' } })
  h.write(copyOf(session, 'rules/commit.md'), 'regra nova\n')
  h.write(copyOf(session, 'sub/CLAUDE.md'), 'da pasta\n')
  assert.equal(finishWith(session, ['rules/commit.md', 'sub/CLAUDE.md']).state, 'atualizada')
  assert.equal(atHead(session, 'rules/commit.md'), 'regra nova')
  assert.equal(atHead(session, 'sub/CLAUDE.md'), 'da pasta')
})

const NOT_EDITABLE = ['../fora.md', '/tmp/fora.md', 'sub/../CLAUDE.md', '.claude/settings.json', '.mcp.json', 'sub/.mcp.json', 'sub/.claude/settings.local.json', 'sub/.claude/hooks/x.md', 'sub/.claude/hooks/CLAUDE.md', 'sub/.claude/agents/x.md', '.claude/rules/gerada.md', 'a.txt']

for (const file of NOT_EDITABLE) {
  test(`declarar ${file} não muda nada e é informado`, () => {
    const session = staged({ onBranch: { 'c.txt': 'x\n' } })
    h.write(path.join(session.aside, 'mudancas', `${file}.proposta`), 'plantado\n')
    const result = finishWith(session, [file])
    assert.deepEqual(result.rejected, [file])
    assert.equal(result.state, 'em-dia')
    assert.equal(git(session.repo.dir, 'status', '--porcelain'), '')
  })
}

test('cópia que é um atalho não é aplicada', () => {
  const session = staged({ onBranch: { 'c.txt': 'x\n' } })
  fs.mkdirSync(path.dirname(copyOf(session, GUIDE)), { recursive: true })
  fs.rmSync(copyOf(session, GUIDE), { force: true })
  fs.symlinkSync('/etc/hostname', copyOf(session, GUIDE))
  assert.deepEqual(finishWith(session, [GUIDE]).rejected, [GUIDE])
  assert.equal(atHead(session, GUIDE), 'guia')
})

test('arquivo que na branch é um atalho não é escrito através dele', () => {
  const outside = path.join(h.tempDir('fora'), 'alvo')
  h.write(outside, 'intocado\n')
  const repo = repository()
  git(repo.dir, 'switch', '-q', 'feat/1-x')
  fs.symlinkSync(outside, path.join(repo.dir, 'CLAUDE.local.md'))
  git(repo.dir, 'add', '-A')
  git(repo.dir, 'commit', '-q', '-m', 'atalho')
  const head = git(repo.dir, 'rev-parse', 'HEAD')
  const aside = h.tempDir('config')
  const session = { repo: { ...repo, head }, aside }
  stageForAgent({ ...session.repo, aside })
  h.write(copyOf(session, 'CLAUDE.local.md'), 'novo\n')
  assert.deepEqual(finishWith(session, ['CLAUDE.local.md']).rejected, ['CLAUDE.local.md'])
  assert.equal(fs.readFileSync(outside, 'utf8'), 'intocado\n')
})

test('arquivo de instruções resolvido como conflito e também declarado não é dito como não mudado', () => {
  const repo = repository({ onBranch: { [GUIDE]: 'meu guia\n' }, onMain: { [GUIDE]: 'guia novo\n' } })
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  h.write(path.join(aside, GUIDE), 'guia dos dois\n')
  const out = declareInstructions([GUIDE])
  h.write(path.join(out, 'result.json'), JSON.stringify({ instructions: [GUIDE], conflicts: [{ file: GUIDE, action: 'juntei' }] }))
  const result = finishAgent({ ...repo, aside, out })
  assert.equal(result.state, 'atualizada')
  assert.equal(result.rejected, undefined)
})

const PR_FILE = 'pull-request.json'
const PR_LIMITS = () => require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-pull.js'))

function stagedPull(changes) {
  const repo = repository(changes)
  const aside = h.tempDir('juncao')
  stageForAgent({ ...repo, aside })
  const text = read(aside, PR_FILE)
  return { repo, text, pull: JSON.parse(text) }
}

const named = (pull) => pull.arquivos.map((entry) => [entry.arquivo, entry.mudanca])

test('com a branch atrás e a junção preparada, a lista do pull request não traz o que veio da principal', () => {
  const { repo, pull, text } = stagedPull({ onBranch: { 'prova.txt': 'prova\n', 'nota.md': '---\n---\n' }, onMain: { 'conversa.js': 'da principal\n', 'a.txt': 'deles\n' } })
  assert.match(git(repo.dir, 'diff', '--cached', '--name-only'), /conversa\.js/)
  assert.deepEqual(named(pull), [['nota.md', 'criado'], ['prova.txt', 'criado']])
  assert.match(pull.arquivos[1].diferenca, /^\+prova$/m)
  assert.doesNotMatch(text, /da principal|deles|conversa\.js/)
})

test('a lista diz o tipo de cada mudança', () => {
  const { pull } = stagedPull({ base: { 'velho.txt': 'x\ny\nz\n' }, onBranch: { 'a.txt': 'dois\n', 'b.txt': null, 'velho.txt': null, 'novo.txt': 'x\ny\nz\n' } })
  assert.deepEqual(named(pull), [['a.txt', 'alterado'], ['b.txt', 'apagado'], ['novo.txt', 'renomeado']])
  assert.equal(pull.arquivos[2].antes, 'velho.txt')
})

test('com conflito, a diferença continua sendo só a do pull request', () => {
  const { pull } = stagedPull(TEXT_CONFLICT)
  assert.deepEqual(named(pull), [['a.txt', 'alterado']])
  assert.doesNotMatch(pull.arquivos[0].diferenca, /deles|<<<<<<</)
})

test('arquivo gerado entra na lista sem a diferença', () => {
  const { pull } = stagedPull({ onBranch: { [LOCK]: 'a.txt=dois b.txt=um\n' } })
  assert.deepEqual(pull.arquivos, [{ arquivo: LOCK, mudanca: 'alterado', gerado: true }])
})

test('diferença grande é cortada e contada', () => {
  const { ITEM_LIMIT } = PR_LIMITS()
  const { pull } = stagedPull({ onBranch: { 'grande.txt': `${'x'.repeat(ITEM_LIMIT * 2)}\n` } })
  assert.equal(pull.arquivos[0].diferenca.length, ITEM_LIMIT + ' [cortado]'.length)
  assert.equal(pull.diferencasCortadas, 1)
  assert.equal(pull.diferencasDeFora, 0)
})

test('o arquivo respeita o teto: os nomes ficam e as diferenças que não cabem são contadas', () => {
  const { TOTAL_LIMIT } = PR_LIMITS()
  const files = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`f${String(index).padStart(2, '0')}.txt`, `${'x'.repeat(7000)}\n`]))
  const { pull, text } = stagedPull({ onBranch: files })
  assert.equal(text.length <= TOTAL_LIMIT, true)
  assert.equal(pull.arquivos.length, 12)
  assert.equal(pull.diferencasDeFora > 0, true)
  assert.equal(pull.arquivos.filter((entry) => entry.diferenca).length + pull.diferencasDeFora, 12)
  assert.equal(pull.arquivosDeFora, 0)
})

test('nomes demais também são cortados e contados', () => {
  const { TOTAL_LIMIT } = PR_LIMITS()
  const files = Object.fromEntries(Array.from({ length: 700 }, (_, index) => [`${'n'.repeat(60)}${String(index).padStart(3, '0')}`, 'x\n']))
  const { pull, text } = stagedPull({ onBranch: files })
  assert.equal(text.length <= TOTAL_LIMIT, true)
  assert.equal(pull.arquivosDeFora > 0, true)
  assert.equal(pull.arquivos.length + pull.arquivosDeFora, 700)
})

const { snapshotOf } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-prepare.js'))

function prepared(changes, result = {}) {
  const repo = repository(changes)
  const aside = h.tempDir('config')
  stageForAgent({ ...repo, aside })
  const baseline = snapshotOf({ ...repo, aside })
  const out = h.tempDir('saida')
  h.write(path.join(out, 'result.json'), JSON.stringify({ update: false, points: [{ kind: 'respondeu', text: 'Sim.' }], conflicts: [], ...result }))
  return { repo, aside, finish: (extra = {}) => finishAgent({ ...repo, aside, out, baseline, ...extra }) }
}

const BEHIND = { onBranch: { 'c.txt': 'novo\n', [GUIDE]: 'instrução da branch\n' }, onMain: { 'd.txt': 'outro\n' } }
const NOTHING_TO_SEND = { state: 'sem-envio', files: [], regenerated: false }

for (const [name, changes] of [['atrasada', BEHIND], ['em dia', { onBranch: { 'c.txt': 'novo\n' } }]]) {
  test(`pergunta com a pasta intacta e a branch ${name} não deixa trabalho para conferir nem enviar`, () => {
    const { repo, finish } = prepared(changes)
    assert.deepEqual(finish(), NOTHING_TO_SEND)
    assert.equal(git(repo.dir, 'rev-parse', 'HEAD'), repo.head)
  })
}

const TOUCHED = [
  ['editou um arquivo', ({ repo }) => h.write(path.join(repo.dir, 'c.txt'), 'mexido\n')],
  ['trocou o conteúdo sem mudar o tamanho', ({ repo }) => h.write(path.join(repo.dir, 'c.txt'), 'NOVO\n')],
  ['criou um arquivo', ({ repo }) => h.write(path.join(repo.dir, 'extra.txt'), 'x\n')],
  ['apagou um arquivo que veio da principal', ({ repo }) => fs.rmSync(path.join(repo.dir, 'd.txt'))],
  ['mexeu em arquivo de instruções', ({ repo }) => h.write(path.join(repo.dir, GUIDE), 'mexido\n')],
  ['escreveu uma proposta de instrução', ({ aside }) => h.write(path.join(aside, 'mudancas', `${GUIDE}.proposta`), 'proposta\n')],
  ['mudou a permissão de execução', ({ repo }) => fs.chmodSync(path.join(repo.dir, 'c.txt'), 0o755)]
]

for (const [name, touch] of TOUCHED) {
  test(`diz que só respondeu, mas ${name}: vale o caminho completo`, () => {
    const started = prepared(BEHIND)
    touch(started)
    assert.notEqual(started.finish().state, 'sem-envio')
  })
}

for (const [name, result, extra] of [['o agente pede envio', { update: true }, {}], ['o resultado não é válido', { points: [] }, {}], ['não há retrato da pasta entregue', {}, { baseline: '' }]]) {
  test(`com a pasta intacta, quando ${name}, vale o caminho completo`, () => assert.equal(prepared(BEHIND, result).finish(extra).state, 'atualizada'))
}

test('pergunta com conflito continua pelo caminho que lista o conflito', () => {
  assert.deepEqual(prepared(TEXT_CONFLICT).finish(), { state: 'conflito', files: ['a.txt'], regenerated: false })
})

test('o comando que prepara a pasta entrega o retrato dela como saída', () => {
  const repo = repository(BEHIND)
  const output = path.join(h.tempDir('cli'), 'saida')
  const script = path.join(h.repoRoot, '.github', 'issue-agent', 'request-prepare.js')
  const result = spawnSync(process.execPath, [script, 'stage'], { cwd: repo.dir, encoding: 'utf8', env: { PATH: process.env.PATH, BRANCH: repo.branch, HEAD_SHA: repo.head, MAIN_SHA: repo.main, ASIDE_DIR: h.tempDir('config'), GITHUB_OUTPUT: output } })
  assert.equal(result.status, 0, result.stderr)
  assert.match(fs.readFileSync(output, 'utf8'), /^baseline=[0-9a-f]{64}$/m)
})

test('a contagem de cortadas não inclui a diferença cortada que acabou ficando de fora', () => {
  const { ITEM_LIMIT } = PR_LIMITS()
  const files = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`g${String(index).padStart(2, '0')}.txt`, `${'x'.repeat(ITEM_LIMIT + 100)}\n`]))
  const { pull } = stagedPull({ onBranch: files })
  assert.equal(pull.diferencasDeFora > 0, true)
  assert.equal(pull.diferencasCortadas, pull.arquivos.filter((entry) => entry.diferenca).length)
})

test('nome de arquivo com sinais de busca não puxa a diferença de outro', () => {
  const { pull } = stagedPull({ onBranch: { 'f[1].txt': 'do colchete\n', 'f1.txt': 'do numero\n' } })
  const bracket = pull.arquivos.find((entry) => entry.arquivo === 'f[1].txt')
  assert.match(bracket.diferenca, /do colchete/)
  assert.doesNotMatch(bracket.diferenca, /do numero/)
})

function stacked(extra = {}) {
  const repo = repository({ onBranch: { 'baixo.txt': 'do pull request de baixo\n' }, onMain: { 'd.txt': 'principal\n' } })
  git(repo.dir, 'switch', '-q', '-c', 'feat/2-y', repo.head)
  const head = commit(repo.dir, { 'cima.txt': 'deste\n' }, 'de cima')
  const aside = h.tempDir('juncao')
  stageForAgent({ ...repo, branch: 'feat/2-y', head, base: repo.head, aside, ...extra })
  return JSON.parse(read(aside, PR_FILE))
}

test('em pull request empilhado, a lista é calculada contra a base dele', () => {
  const pull = stacked()
  assert.deepEqual(named(pull), [['cima.txt', 'criado']])
  assert.equal(pull.aviso, undefined)
})

test('quando a base não está disponível, a lista é contra a principal e o arquivo avisa', () => {
  const pull = stacked({ base: '0'.repeat(40) })
  assert.deepEqual(named(pull), [['baixo.txt', 'criado'], ['cima.txt', 'criado']])
  assert.match(pull.aviso, /base deste pull request/)
})

function stackedWithMain() {
  const repo = repository({ onBranch: { 'baixo.txt': 'do pull request de baixo\n' }, onMain: { 'da-principal.txt': 'principal\n' } })
  git(repo.dir, 'switch', '-q', '-c', 'feat/2-y', repo.head)
  commit(repo.dir, { 'meu.txt': 'deste\n' }, 'de cima')
  git(repo.dir, 'merge', '-q', '--no-edit', repo.main)
  return { ...repo, branch: 'feat/2-y', head: git(repo.dir, 'rev-parse', 'HEAD'), base: repo.head }
}

test('em pull request empilhado que já juntou a principal, o que veio dela não entra na lista e o arquivo avisa', () => {
  const aside = h.tempDir('juncao')
  stageForAgent({ ...stackedWithMain(), aside })
  const pull = JSON.parse(read(aside, PR_FILE))
  assert.deepEqual(named(pull), [['baixo.txt', 'criado'], ['meu.txt', 'criado']])
  assert.match(pull.aviso, /base deste pull request[^\n]*outro pull request/)
})

test('o comando que prepara a pasta calcula a lista contra a base recebida', () => {
  const repo = repository({ onBranch: { 'baixo.txt': 'do pull request de baixo\n' } })
  git(repo.dir, 'switch', '-q', '-c', 'feat/2-y', repo.head)
  const head = commit(repo.dir, { 'meu.txt': 'deste\n' }, 'de cima')
  const aside = h.tempDir('juncao')
  const script = path.join(h.repoRoot, '.github', 'issue-agent', 'request-prepare.js')
  const result = spawnSync(process.execPath, [script, 'stage'], { cwd: repo.dir, encoding: 'utf8', env: { PATH: process.env.PATH, BRANCH: 'feat/2-y', HEAD_SHA: head, MAIN_SHA: repo.main, BASE_SHA: repo.head, ASIDE_DIR: aside } })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(named(JSON.parse(read(aside, PR_FILE))), [['meu.txt', 'criado']])
})

const day = (number) => `2026-01-${String(number).padStart(2, '0')}T12:00:00Z`

function dated(dir, date, ...args) {
  const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: day(date), GIT_COMMITTER_DATE: day(date) } })
  assert.equal(result.status, 0, result.stderr)
}

function history(steps) {
  const dir = h.tempDir('historico')
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'config', 'user.name', 'teste')
  git(dir, 'config', 'user.email', 'teste@exemplo.com')
  const on = (branch) => git(dir, 'switch', '-q', branch)
  const add = (branch, file, date) => {
    on(branch)
    h.write(path.join(dir, file), `${file}\n`)
    git(dir, 'add', '-A')
    dated(dir, date, 'commit', '-q', '-m', file)
  }
  const merge = (branch, other, date) => {
    on(branch)
    dated(dir, date, 'merge', '-q', '--no-ff', '--no-edit', other)
  }
  h.write(path.join(dir, LOCK), 'x\n')
  h.write(path.join(dir, GUIDE), 'guia\n')
  git(dir, 'add', '-A')
  dated(dir, 1, 'commit', '-q', '-m', 'base')
  git(dir, 'branch', 'pai')
  steps({ dir, add, merge, fork: () => git(dir, 'branch', 'filho', 'pai') })
  const revision = (name) => git(dir, 'rev-parse', name)
  const repo = { dir, branch: 'filho', head: revision('filho'), main: revision('main'), base: revision('pai'), sync }
  const aside = h.tempDir('juncao')
  stageForAgent({ ...repo, aside })
  const pull = JSON.parse(read(aside, PR_FILE))
  return { files: pull.arquivos.map((entry) => entry.arquivo), warned: Boolean(pull.aviso) }
}

const stack = ({ add, fork }, dates = [2, 3]) => {
  add('pai', 'do-pai', dates[0])
  fork()
  add('filho', 'meu', dates[1])
}

for (const [name, parentDate, mainDate] of [['o commit do pai é mais novo', 6, 3], ['o commit da principal é mais novo', 3, 6]]) {
  test(`com o pai e o filho tendo juntado a principal, quando ${name}, vai a lista contra a principal com aviso`, () => {
    const result = history((tools) => {
      stack(tools, [parentDate, parentDate + 1])
      tools.add('main', 'da-principal', mainDate)
      tools.merge('pai', 'main', 8)
      tools.merge('filho', 'main', 9)
    })
    assert.deepEqual(result, { files: ['do-pai', 'meu'], warned: true })
  })
}

const SHAPES = [
  ['o pai juntou a principal e o filho não', (tools) => {
    stack(tools)
    tools.add('main', 'da-principal', 4)
    tools.merge('pai', 'main', 5)
  }, { files: ['meu'], warned: false }],
  ['o filho juntou o pai depois', (tools) => {
    stack(tools)
    tools.add('pai', 'mais-do-pai', 4)
    tools.merge('filho', 'pai', 5)
  }, { files: ['meu'], warned: false }],
  ['o pai juntou a principal e depois o filho juntou o pai', (tools) => {
    stack(tools)
    tools.add('main', 'da-principal', 4)
    tools.merge('pai', 'main', 5)
    tools.merge('filho', 'pai', 6)
  }, { files: ['meu'], warned: false }],
  ['o pai já foi mesclado na principal', (tools) => {
    stack(tools)
    tools.merge('main', 'pai', 4)
    tools.add('main', 'da-principal', 5)
  }, { files: ['meu'], warned: false }],
  ['o pai já foi mesclado na principal e o filho juntou a principal', (tools) => {
    stack(tools)
    tools.merge('main', 'pai', 4)
    tools.add('main', 'da-principal', 5)
    tools.merge('filho', 'main', 6)
  }, { files: ['meu'], warned: true }],
  ['o filho não tem origem comum com o pai', (tools) => {
    stack(tools)
    git(tools.dir, 'switch', '-q', '--orphan', 'solto')
    h.write(path.join(tools.dir, 'de-outro-historico'), 'x\n')
    git(tools.dir, 'add', '-A')
    dated(tools.dir, 4, 'commit', '-q', '-m', 'solto')
    git(tools.dir, 'branch', '-f', 'pai', 'solto')
  }, { files: ['do-pai', 'meu'], warned: true }]
]

for (const [name, steps, expected] of SHAPES) {
  test(`pull request empilhado em que ${name}`, () => assert.deepEqual(history(steps), expected))
}

const README_BASE = 'O arquivo de contribuição serve a quem usa o Claude.\n'
const FROM_BRANCH = 'O arquivo de contribuição serve a quem usa o Claude. O --force não sobrescreve através de um atalho o que você escreveu.\n'
const FROM_MAIN = 'O arquivo de contribuição serve a quem abre issue ou pull request direto no GitHub, sem usar o Claude.\n'
const added = (diff) => diff.split('\n').filter((line) => /^\+(?!\+\+)/.test(line)).join('\n')

function sidesOf(changes) {
  const repo = repository(changes)
  const aside = h.tempDir('juncao')
  stageForAgent({ ...repo, aside })
  return fs.existsSync(path.join(aside, 'lados.json')) ? JSON.parse(read(aside, 'lados.json')) : null
}

test('em cada arquivo em conflito, o agente recebe o que cada lado mudou desde a origem comum, sem trocar os lados', () => {
  const sides = sidesOf({ base: { 'README.md': README_BASE }, onBranch: { 'README.md': FROM_BRANCH }, onMain: { 'README.md': FROM_MAIN, 'outro.txt': 'x\n' } })
  assert.deepEqual(sides.arquivos.map((entry) => entry.arquivo), ['README.md'])
  const [readme] = sides.arquivos
  assert.match(added(readme.branch), /--force/)
  assert.doesNotMatch(added(readme.branch), /direto no GitHub/)
  assert.match(added(readme.principal), /direto no GitHub/)
  assert.doesNotMatch(added(readme.principal), /--force/)
  assert.equal(sides.aviso, undefined)
})

test('sem conflito não há arquivo de lados', () => {
  assert.equal(sidesOf({ onBranch: { 'c.txt': 'x\n' }, onMain: { 'd.txt': 'y\n' } }), null)
})

test('arquivo apagado de um lado aparece como apagado naquele lado', () => {
  const [entry] = sidesOf({ onBranch: { 'a.txt': null }, onMain: { 'a.txt': 'deles\n' } }).arquivos
  assert.match(entry.branch, /^deleted file/m)
  assert.match(added(entry.principal), /deles/)
})

test('os lados respeitam o teto e contam o que ficou de fora', () => {
  const { ITEM_LIMIT, TOTAL_LIMIT } = PR_LIMITS()
  const names = Array.from({ length: 8 }, (_, index) => `f${index}.txt`)
  const contents = (word) => Object.fromEntries(names.map((name) => [name, `${word.repeat(ITEM_LIMIT)}\n`]))
  const sides = sidesOf({ base: contents('a'), onBranch: contents('b'), onMain: contents('c') })
  assert.equal(JSON.stringify(sides, null, 2).length <= TOTAL_LIMIT, true)
  assert.equal(sides.arquivos.length, 8)
  assert.equal(sides.diferencasDeFora > 0, true)
  assert.equal(sides.arquivos.every((entry) => !entry.branch || entry.branch.length <= ITEM_LIMIT + ' [cortado]'.length), true)
})

test('as instruções dizem de onde vem cada lado do conflito', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, '.github', 'issue-agent', 'request-prompt.md'), 'utf8')
  assert.match(text, /lados\.json[^\n]*`branch`[^\n]*`principal`/)
  assert.match(text, /só atribua um trecho a um lado[^\n]*lados\.json/i)
})

test('com mais de uma origem comum o arquivo de lados avisa', () => {
  const repo = h.tempDir('cruzado')
  git(repo, 'init', '-q', '-b', 'main')
  git(repo, 'config', 'user.name', 'teste')
  git(repo, 'config', 'user.email', 'teste@exemplo.com')
  const save = (file, text) => {
    h.write(path.join(repo, file), text)
    git(repo, 'add', file)
    git(repo, 'commit', '-q', '-m', file)
    return git(repo, 'rev-parse', 'HEAD')
  }
  save('a.txt', 'um\n')
  git(repo, 'switch', '-q', '-c', 'outra')
  const left = save('b.txt', 'b\n')
  git(repo, 'switch', '-q', 'main')
  const right = save('c.txt', 'c\n')
  git(repo, 'merge', '-q', '--no-edit', left)
  const main = save('d.txt', 'principal\n')
  git(repo, 'switch', '-q', 'outra')
  git(repo, 'merge', '-q', '--no-edit', right)
  const head = save('d.txt', 'branch\n')
  const { conflictSides } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-pull.js'))
  assert.match(JSON.parse(conflictSides({ dir: repo, head, main }, ['d.txt'])).aviso, /mais de uma origem/)
})
