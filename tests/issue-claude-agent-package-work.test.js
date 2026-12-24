const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')
const repo = require('./publication-repo')

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'package-work.js')

after(h.cleanup)

function scenario({ branches = [], existing = ['main'], body, report } = {}) {
  const { root, clone } = repo.makeRemote()
  const workspace = clone('agente')
  for (const { name, commits = 1 } of branches) {
    repo.git(workspace, 'switch', '-q', '-c', name, 'origin/main')
    for (let index = 0; index < commits; index += 1) repo.commitFile(workspace, `${name.replace('/', '-')}-${index}.txt`, 'novo\n', `commit ${index}`)
  }
  const contextDir = path.join(root, 'contexto')
  const checkDir = path.join(root, 'conferencia')
  const reportDir = path.join(root, 'relatorio')
  const outDir = path.join(root, 'pacote')
  for (const dir of [contextDir, checkDir, reportDir]) fs.mkdirSync(dir)
  h.write(path.join(checkDir, 'branches-95'), existing.map((name) => `${name}\n`).join(''))
  if (body !== undefined) h.write(path.join(contextDir, 'pull-request-body.md'), body)
  if (report !== undefined) h.write(path.join(reportDir, 'report-data.json'), report)
  const run = () =>
    spawnSync('node', [scriptPath, outDir, '95', contextDir, reportDir], { cwd: workspace, encoding: 'utf8', env: { ...process.env, CHECK_DIR: checkDir } })
  return { root, workspace, contextDir, outDir, run, read: (file) => fs.readFileSync(path.join(outDir, file), 'utf8'), has: (file) => fs.existsSync(path.join(outDir, file)) }
}

const headsOf = (context) => repo.git(context.workspace, 'bundle', 'list-heads', path.join(context.outDir, 'work.bundle')).split('\n').map((line) => line.split(' ')[1])

test('com uma branch nova da issue o pacote traz a branch e a descrição', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }], body: 'descrição\n', report: '{"denied":[]}' })
  const result = context.run()
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.deepEqual(JSON.parse(context.read('branches.json')), ['fix/95-algo'])
  assert.deepEqual(headsOf(context), ['refs/heads/fix/95-algo'])
  assert.equal(context.read('pull-request-body.md'), 'descrição\n')
  assert.equal(context.read('report-data.json'), '{"denied":[]}')
})

test('sem branch nova o pacote traz a lista vazia e nenhum commit', () => {
  const context = scenario()
  assert.equal(context.run().status, 0)
  assert.deepEqual(JSON.parse(context.read('branches.json')), [])
  assert.equal(context.has('work.bundle'), false)
  assert.equal(context.has('pull-request-body.md'), false)
  assert.equal(context.has('report-data.json'), false)
})

test('com duas branches da issue o pacote traz as duas', () => {
  const context = scenario({ branches: [{ name: 'feat/95-b' }, { name: 'fix/95-a' }] })
  assert.equal(context.run().status, 0)
  assert.deepEqual(JSON.parse(context.read('branches.json')), ['feat/95-b', 'fix/95-a'])
  assert.deepEqual(headsOf(context).sort(), ['refs/heads/feat/95-b', 'refs/heads/fix/95-a'])
})

test('branch sem commit novo aparece na lista e não derruba o script', () => {
  const context = scenario({ branches: [{ name: 'fix/95-vazia', commits: 0 }] })
  const result = context.run()
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.deepEqual(JSON.parse(context.read('branches.json')), ['fix/95-vazia'])
  assert.equal(context.has('work.bundle'), false)
})

test('ficam fora a principal, a branch de outra issue e a que já existia antes', () => {
  const context = scenario({ branches: [{ name: 'fix/950-outra' }, { name: 'fix/95-antiga' }], existing: ['main', 'fix/95-antiga'] })
  assert.equal(context.run().status, 0)
  assert.deepEqual(JSON.parse(context.read('branches.json')), [])
  assert.equal(context.has('work.bundle'), false)
})

test('descrição que é atalho para outro arquivo não entra no pacote', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }] })
  fs.symlinkSync(path.join(context.workspace, 'README.md'), path.join(context.contextDir, 'pull-request-body.md'))
  assert.equal(context.run().status, 0)
  assert.equal(context.has('pull-request-body.md'), false)
})

test('sem a foto das branches de antes o script falha', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }] })
  const result = spawnSync('node', [scriptPath, context.outDir, '95', context.contextDir, context.root], { cwd: context.workspace, encoding: 'utf8', env: { ...process.env, CHECK_DIR: path.join(context.root, 'nada') } })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /Falta a foto das branches/)
})

test('o resultado de parada do agente vai no pacote, junto da branch e da descrição', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }], body: 'descrição\n' })
  h.write(path.join(context.contextDir, 'agent-result.json'), '{"kind":"stopped"}\n')
  assert.equal(context.run().status, 0)
  assert.equal(context.read('agent-result.json'), '{"kind":"stopped"}\n')
  assert.equal(context.read('pull-request-body.md'), 'descrição\n')
})

test('resultado de parada que é atalho para outro arquivo não entra no pacote', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }] })
  fs.symlinkSync(path.join(context.workspace, 'README.md'), path.join(context.contextDir, 'agent-result.json'))
  assert.equal(context.run().status, 0)
  assert.equal(context.has('agent-result.json'), false)
})

function buildScenario({ newWork = true, specBranch = 'feat/95-algo', mergedMain = false } = {}) {
  const { root, seed, clone } = repo.makeRemote()
  const workspace = clone('agente')
  repo.git(workspace, 'switch', '-q', '-c', 'feat/95-algo', 'origin/main')
  repo.commitFile(workspace, '.specs/feat-95-algo.md', 'x\n', 'Docs :bulb: [#95] Especificação')
  repo.git(workspace, 'push', '-q', 'origin', 'feat/95-algo')
  if (mergedMain) {
    repo.commitFile(seed, 'principal.txt', 'x\n', 'Docs :bulb: principal avança')
    repo.git(seed, 'push', '-q', 'origin', 'main')
    repo.git(workspace, 'fetch', '-q', 'origin')
    repo.git(workspace, 'merge', '-q', '--no-edit', 'origin/main')
  }
  const mergedHead = repo.git(workspace, 'rev-parse', 'HEAD')
  if (newWork) repo.commitFile(workspace, 'codigo.txt', 'novo\n', 'Feat :sparkles: [#95] Código')
  const contextDir = path.join(root, 'contexto')
  const checkDir = path.join(root, 'conferencia')
  const reportDir = path.join(root, 'relatorio')
  const outDir = path.join(root, 'pacote')
  for (const dir of [contextDir, checkDir, reportDir]) fs.mkdirSync(dir)
  h.write(path.join(checkDir, 'merged-head'), `${mergedHead}\n`)
  const run = () =>
    spawnSync('node', [scriptPath, outDir, '95', contextDir, reportDir], {
      cwd: workspace,
      encoding: 'utf8',
      env: { ...process.env, CHECK_DIR: checkDir, STAGE: 'build', SPEC_BRANCH: specBranch }
    })
  return { root, workspace, outDir, mergedHead, run, read: (file) => fs.readFileSync(path.join(outDir, file), 'utf8'), has: (file) => fs.existsSync(path.join(outDir, file)) }
}

test('na fase build o pacote traz só a branch da especificação, com o commit novo além do ponto remoto', () => {
  const context = buildScenario()
  const result = context.run()
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.deepEqual(JSON.parse(context.read('branches.json')), ['feat/95-algo'])
  assert.deepEqual(headsOf(context), ['refs/heads/feat/95-algo'])
  assert.match(repo.git(context.workspace, 'bundle', 'verify', path.join(context.outDir, 'work.bundle')), new RegExp(context.mergedHead))
})

test('na fase build sem trabalho além da junção com a principal não gera pacote de commits', () => {
  const context = buildScenario({ newWork: false })
  assert.equal(context.run().status, 0)
  assert.deepEqual(JSON.parse(context.read('branches.json')), ['feat/95-algo'])
  assert.equal(context.has('work.bundle'), false)
})

test('na fase build uma branch que não segue o padrão da issue é recusada', () => {
  const context = buildScenario({ specBranch: 'feat/950-outra' })
  const result = context.run()
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /não segue o padrão da issue 95/)
})

test('na fase build, uma junção com a principal seguida de nenhum trabalho não gera pacote de commits', () => {
  const context = buildScenario({ newWork: false, mergedMain: true })
  assert.equal(context.run().status, 0)
  assert.deepEqual(JSON.parse(context.read('branches.json')), ['feat/95-algo'])
  assert.equal(context.has('work.bundle'), false)
})


test('se o pacote de commits falha, o relatório fica e a lista de branches não é gravada', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }], body: 'descrição\n', report: '{"denied":["x"]}' })
  fs.mkdirSync(path.join(context.outDir, 'work.bundle'), { recursive: true })
  assert.notEqual(context.run().status, 0)
  assert.equal(context.has('branches.json'), false)
  assert.equal(context.read('report-data.json'), '{"denied":["x"]}')
})

test('o sinal de bloqueio em aberto vai no pacote sem o conteúdo, mesmo vazio ou ilegível', () => {
  for (const prepare of [(file) => h.write(file, 'sim, com detalhes\n'), (file) => h.write(file, ''), (file) => { h.write(file, 'sim'); fs.chmodSync(file, 0) }, (file) => fs.mkdirSync(file)]) {
    const context = scenario({ branches: [{ name: 'fix/95-algo' }] })
    prepare(path.join(context.contextDir, 'review-blocked.md'))
    const result = context.run()
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(context.read('review-blocked.md'), '')
  }
})

test('sem sinal de bloqueio o pacote não traz o arquivo', () => {
  const context = scenario({ branches: [{ name: 'fix/95-algo' }] })
  assert.equal(context.run().status, 0)
  assert.equal(context.has('review-blocked.md'), false)
})
