const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'open-pull-request.js')
const { findIssueBranch, validateDescription, buildBody, buildTitle, checkSize } = require(scriptPath)

const validDescription = [
  '## O que muda',
  'Texto do que muda.',
  '',
  '## Como foi verificado',
  'Rodei tudo.',
  '',
  '## Observações',
  'Nada de especial.'
].join('\n')

test('monta o corpo com o vínculo ao fim de O que muda e a linha fixa ao fim', () => {
  const body = buildBody(validDescription, 95)
  assert.equal(
    body,
    [
      '## O que muda',
      'Texto do que muda.',
      '',
      'Closes #95',
      '',
      '## Como foi verificado',
      'Rodei tudo.',
      '',
      '## Observações',
      'Nada de especial.',
      '',
      'Aberto pelo agente de issues.'
    ].join('\n')
  )
})

test('monta o título com tipo e ícone da branch, número e título da issue', () => {
  assert.equal(buildTitle('fix/95-algo', 95, 'Agente não abre'), 'Fix :bug: [#95] Agente não abre')
  assert.equal(buildTitle('feat/7-algo', 7, 'Nova coisa'), 'Feat :sparkles: [#7] Nova coisa')
  assert.equal(buildTitle('chore/3-algo', 3, 'Limpa'), 'Chore :see_no_evil: [#3] Limpa')
})

test('acha a única branch nova da issue', () => {
  assert.deepEqual(findIssueBranch(['main', 'fix/95-algo', 'feat/12-outra'], [], 95), { branch: 'fix/95-algo', count: 1 })
})

test('sem branch da issue devolve contagem zero', () => {
  assert.deepEqual(findIssueBranch(['main', 'feat/12-outra'], [], 95), { branch: '', count: 0 })
})

test('com duas branches da issue devolve contagem dois', () => {
  assert.equal(findIssueBranch(['fix/95-a', 'feat/95-b'], [], 95).count, 2)
})

test('não confunde o número da issue com prefixo de outro número', () => {
  assert.equal(findIssueBranch(['fix/950-algo'], [], 95).count, 0)
  assert.equal(findIssueBranch(['fix/9-algo'], [], 95).count, 0)
})

test('ignora branch que já existia antes da execução', () => {
  assert.equal(findIssueBranch(['fix/95-algo'], ['fix/95-algo'], 95).count, 0)
})

test('ignora branch com tipo fora da tabela', () => {
  assert.equal(findIssueBranch(['agente/95-algo'], [], 95).count, 0)
})

test('aceita a descrição com as três seções na ordem', () => {
  assert.equal(validateDescription(validDescription), '')
})

test('recusa descrição vazia', () => {
  assert.notEqual(validateDescription(''), '')
  assert.notEqual(validateDescription('   \n'), '')
})

test('recusa descrição com seções fora de ordem', () => {
  const swapped = ['## Como foi verificado', 'a', '## O que muda', 'b', '## Observações', 'c'].join('\n')
  assert.notEqual(validateDescription(swapped), '')
})

test('recusa descrição sem uma das seções', () => {
  assert.notEqual(validateDescription('## O que muda\na\n\n## Observações\nc'), '')
})

test('recusa vínculo que fecha issue, sem diferenciar maiúsculas', () => {
  for (const word of ['Closes', 'closes', 'FIXES', 'resolves', 'Close', 'Fixed', 'resolved']) {
    assert.notEqual(validateDescription(`${validDescription}\n${word} #12`), '', word)
  }
})

test('aceita menção a issue sem palavra de fechamento', () => {
  assert.equal(validateDescription(`${validDescription}\nVeja a issue #12.`), '')
})

test('aceita só as issues Size: PP e Size: P', () => {
  assert.equal(checkSize(['Size: P', 'bug']), '')
  assert.equal(checkSize(['Size: PP']), '')
  assert.notEqual(checkSize(['Size: M']), '')
  assert.notEqual(checkSize(['bug']), '')
})

test('recusa a issue pequena que ganhou etiqueta de bloqueio', () => {
  assert.match(checkSize(['Size: P', 'Bloqueio: mudança que quebra']), /bloqueio/)
  assert.match(checkSize(['Size: PP', 'aguardando resposta']), /bloqueio/)
})

test('com resultado de parada no pacote não abre nada, mesmo sem ler o resultado', () => {
  const packageDir = h.tempDir('pacote-parada')
  h.write(path.join(packageDir, 'agent-result.json'), '{ isto não é json')
  const { spawnSync } = require('node:child_process')
  const result = spawnSync('node', [scriptPath, packageDir, '95'], { encoding: 'utf8', env: { PATH: process.env.PATH, GITHUB_TOKEN: 'x', GITHUB_REPOSITORY: 'a/b' } })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /resultado de parada/)
})

test('recusa vínculo que fecha issue por URL completa ou por repositório', () => {
  for (const link of [
    'Closes https://github.com/felipe-sant/claude-kit/issues/12',
    'fixes HTTPS://GITHUB.COM/a/b/issues/3',
    'closes felipe-sant/claude-kit#12'
  ]) {
    assert.notEqual(validateDescription(`${validDescription}\n${link}`), '', link)
  }
})

test('aceita GH-n depois de palavra de fechamento, que o GitHub não usa para fechar issue', () => {
  assert.equal(validateDescription(`${validDescription}\nresolves GH-3`), '')
})

const { createPullRequest } = require(scriptPath)

const originalFetch = globalThis.fetch

async function failWith(status, payload) {
  globalThis.fetch = async () => ({ ok: false, status, json: async () => payload })
  try {
    await createPullRequest('token-secreto', 'https://api.github.com/repos/o/r/pulls', { title: 'x' })
    return null
  } catch (error) {
    return error.message
  } finally {
    globalThis.fetch = originalFetch
  }
}

test('no 403 mostra o status, a mensagem da API e a dica da opção do repositório', async () => {
  const message = await failWith(403, { message: 'GitHub Actions is not permitted to create or approve pull requests.' })
  assert.match(message, /403/)
  assert.match(message, /GitHub Actions is not permitted to create or approve pull requests\./)
  assert.match(message, /Allow GitHub Actions to create and approve pull requests/)
  assert.match(message, /Settings > Actions > General > Workflow permissions/)
  assert.doesNotMatch(message, /token-secreto/)
})

test('em outro status mostra o status e a mensagem da API sem a dica', async () => {
  const message = await failWith(422, { message: 'Validation Failed' })
  assert.match(message, /422/)
  assert.match(message, /Validation Failed/)
  assert.doesNotMatch(message, /Allow GitHub Actions/)
})

test('quando a resposta de erro não é JSON mantém o status', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => { throw new SyntaxError('x') } })
  try {
    await assert.rejects(createPullRequest('t', 'https://api.github.com/x', {}), /500/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('devolve a resposta quando a API cria o pull request', async () => {
  globalThis.fetch = async () => ({ ok: true, status: 201, json: async () => ({ html_url: 'https://github.com/o/r/pull/1' }) })
  try {
    assert.deepEqual(await createPullRequest('t', 'https://api.github.com/x', {}), { html_url: 'https://github.com/o/r/pull/1' })
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('grava a saída do passo em linhas chave=valor, sem quebra de linha no valor', () => {
  const fs = require('node:fs')
  const os = require('node:os')
  const { recordOutputs } = require(scriptPath)
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'saida-')), 'output')
  recordOutputs(file, { pull_request_url: 'https://github.com/o/r/pull/3', failure_reason: 'linha um\nlinha dois' })
  assert.equal(fs.readFileSync(file, 'utf8'), 'pull_request_url=https://github.com/o/r/pull/3\nfailure_reason=linha um linha dois\n')
  fs.rmSync(path.dirname(file), { recursive: true })
})

test('sem arquivo de saída do passo não grava nada e não falha', () => {
  const { recordOutputs } = require(scriptPath)
  assert.doesNotThrow(() => recordOutputs('', { failure_reason: 'x' }))
  assert.doesNotThrow(() => recordOutputs(undefined, { failure_reason: 'x' }))
})

test('branch sem nota de mudança não abre pull request', () => {
  const { checkChangesetNote } = require(scriptPath)
  const problem = checkChangesetNote([{ filename: 'README.md', status: 'modified' }], 'fix/95-algo')
  assert.equal(problem, 'A branch fix/95-algo não traz a nota de mudança.')
})

test('aceita branch com nota de mudança adicionada, inclusive a vazia', () => {
  const { checkChangesetNote } = require(scriptPath)
  assert.equal(checkChangesetNote([{ filename: '.changeset/corrige-algo.md', status: 'added' }], 'fix/95-algo'), '')
  assert.equal(checkChangesetNote([{ filename: 'a.js', status: 'modified' }, { filename: '.changeset/vazia.md', status: 'added' }], 'fix/95-algo'), '')
})

test('o README da pasta de notas sozinho não conta como nota', () => {
  const { checkChangesetNote } = require(scriptPath)
  assert.notEqual(checkChangesetNote([{ filename: '.changeset/README.md', status: 'added' }], 'fix/95-algo'), '')
})

test('nota fora da pasta de notas, em subpasta, de outro tipo ou só modificada não conta', () => {
  const { checkChangesetNote } = require(scriptPath)
  for (const file of [
    { filename: 'docs/nota.md', status: 'added' },
    { filename: '.changeset/sub/nota.md', status: 'added' },
    { filename: '.changeset/config.json', status: 'added' },
    { filename: '.changeset/antiga.md', status: 'modified' },
    { filename: '.changeset/removida.md', status: 'removed' }
  ]) {
    assert.notEqual(checkChangesetNote([file], 'fix/95-algo'), '', file.filename)
  }
})

const repo = require('./publication-repo')
const h2 = require('./helpers')
const { packageWork } = require(path.join(h2.repoRoot, '.github', 'issue-agent', 'package-work.js'))

after(h2.cleanup)

const NOTE = { '.changeset/nota.md': '---\n---\n' }

function buildPackage({ files = NOTE, branches = ['fix/95-algo'], body = validDescription, advanceMain = false, rejectPush = false, report = '{"reviewed":true}', baseFiles = {}, prepare = null } = {}) {
  const fs = require('node:fs')
  const setup = repo.makeRemote()
  for (const [file, content] of Object.entries(baseFiles)) repo.commitFile(setup.seed, file, content, `base ${file}`)
  if (Object.keys(baseFiles).length > 0) repo.git(setup.seed, 'push', '-q', 'origin', 'main')
  const workspace = setup.clone('agente')
  for (const name of branches) {
    repo.git(workspace, 'switch', '-q', '-c', name, 'origin/main')
    for (const [file, content] of Object.entries(files)) repo.commitFile(workspace, file, content, `muda ${file}`)
    if (prepare) prepare(workspace)
  }
  const contextDir = path.join(setup.root, 'contexto')
  const checkDir = path.join(setup.root, 'conferencia')
  const reportDir = path.join(setup.root, 'relatorio')
  const packageDir = path.join(setup.root, 'pacote')
  for (const dir of [contextDir, checkDir, reportDir]) fs.mkdirSync(dir)
  fs.writeFileSync(path.join(checkDir, 'branches-95'), 'main\n')
  if (body !== null) fs.writeFileSync(path.join(contextDir, 'pull-request-body.md'), body)
  if (report !== null) fs.writeFileSync(path.join(reportDir, 'report-data.json'), report)
  const cwd = process.cwd()
  const savedCheck = process.env.CHECK_DIR
  process.env.CHECK_DIR = checkDir
  process.chdir(workspace)
  try {
    packageWork(packageDir, 95, contextDir, reportDir)
  } finally {
    process.chdir(cwd)
    if (savedCheck === undefined) delete process.env.CHECK_DIR
    else process.env.CHECK_DIR = savedCheck
  }
  if (advanceMain) {
    repo.commitFile(setup.seed, 'outro.txt', 'outro\n', 'principal avançou')
    repo.git(setup.seed, 'push', '-q', 'origin', 'main')
  }
  const publisher = setup.clone('publicacao')
  if (rejectPush) fs.writeFileSync(path.join(setup.remote, 'hooks', 'pre-receive'), '#!/bin/sh\necho recusado pelo teste >&2\nexit 1\n', { mode: 0o755 })
  return { ...setup, workspace, checkDir, packageDir, publisher }
}

async function publish(context, { openToken, labels = ['Size: P'], openPulls = [], createStatus = 201 } = {}) {
  const fs = require('node:fs')
  const { main } = require(scriptPath)
  const output = path.join(context.root, 'saida')
  const values = { GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'dono/repo', GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '42', CHECK_DIR: context.checkDir, GITHUB_OUTPUT: output, PR_OPEN_TOKEN: openToken }
  const saved = Object.fromEntries(Object.keys(values).map((name) => [name, process.env[name]]))
  const setEnv = (entries) => {
    for (const [name, value] of Object.entries(entries)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
  const argv = process.argv
  const cwd = process.cwd()
  const calls = []
  const answers = {
    '/issues/95': { title: 'Algo', labels: labels.map((name) => ({ name })) },
    '/pulls?state=open': openPulls,
    '/repos/dono/repo': { default_branch: 'main' }
  }
  setEnv(values)
  process.argv = ['node', 'open-pull-request.js', context.packageDir, '95']
  process.chdir(context.publisher)
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, method: options.method || 'GET', body: options.body, authorization: options.headers && options.headers.Authorization })
    if (options.method === 'POST') return { ok: createStatus < 300, status: createStatus, json: async () => ({ html_url: 'https://github.com/dono/repo/pull/1', message: 'recusado' }) }
    const key = Object.keys(answers).find((part) => url.includes(part))
    return { ok: true, status: 200, json: async () => answers[key] }
  }
  try {
    const outcome = await main().then(() => null, (error) => error)
    return { outcome, calls, created: calls.filter((call) => call.method === 'POST'), output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '' }
  } finally {
    globalThis.fetch = originalFetch
    process.argv = argv
    process.chdir(cwd)
    setEnv(saved)
  }
}

async function assertRefused(context, pattern, options) {
  const result = await publish(context, options)
  assert.match(result.outcome.message, pattern)
  assert.equal(result.created.length, 0)
  assert.deepEqual(repo.remoteBranches(context.remote), ['main'])
}

test('sem descrição gravada, a branch não é enviada', async () => {
  await assertRefused(buildPackage({ body: null }), /O agente não gravou o arquivo da descrição do pull request\./)
})

test('com tudo válido, envia a branch com os mesmos commits e abre o pull request no formato de sempre', async () => {
  const context = buildPackage()
  const result = await publish(context)
  assert.equal(result.outcome, null)
  assert.equal(repo.git(context.remote, 'rev-parse', 'refs/heads/fix/95-algo'), repo.git(context.workspace, 'rev-parse', 'fix/95-algo'))
  const payload = JSON.parse(result.created[0].body)
  assert.deepEqual(payload, { title: 'Fix :bug: [#95] Algo', head: 'fix/95-algo', base: 'main', body: buildBody(validDescription, 95) })
  assert.match(result.output, /pull_request_url=https:\/\/github\.com\/dono\/repo\/pull\/1/)
})

test('a cópia limpa continua na principal, sem os arquivos da branch', async () => {
  const fs = require('node:fs')
  const context = buildPackage({ files: { ...NOTE, 'novo.js': 'conteudo\n' } })
  await publish(context)
  assert.equal(repo.git(context.publisher, 'branch', '--show-current'), 'main')
  assert.equal(fs.existsSync(path.join(context.publisher, 'novo.js')), false)
})

test('publica mesmo com a principal à frente do ponto de onde o agente partiu', async () => {
  const context = buildPackage({ advanceMain: true })
  assert.equal((await publish(context)).outcome, null)
  assert.ok(repo.remoteBranches(context.remote).includes('fix/95-algo'))
})

test('branch sem nota de mudança não é enviada', async () => {
  await assertRefused(buildPackage({ files: { 'README.md': 'mudou\n' } }), /A branch fix\/95-algo não traz a nota de mudança\./)
})

test('issue que deixou de ser pequena não é enviada', async () => {
  await assertRefused(buildPackage(), /deixou de ser Size: P/, { labels: ['Size: M'] })
})

test('descrição inválida não envia a branch', async () => {
  await assertRefused(buildPackage({ body: `${validDescription}\nCloses #1` }), /não pode fechar issue/)
})

test('duas branches novas não são enviadas', async () => {
  await assertRefused(buildPackage({ branches: ['fix/95-a', 'feat/95-b'] }), /mais de uma branch nova/)
})

test('branch sem commit além da principal é recusada', async () => {
  await assertRefused(buildPackage({ files: {} }), /não tem commits além da principal/)
})

test('nome fora do padrão da issue no pacote não é enviado', async () => {
  const fs = require('node:fs')
  const context = buildPackage()
  fs.writeFileSync(path.join(context.packageDir, 'branches.json'), JSON.stringify(['main']))
  await assertRefused(context, /não segue o padrão/)
})

test('branch que já existia antes da execução não é enviada', async () => {
  const fs = require('node:fs')
  const context = buildPackage()
  fs.writeFileSync(path.join(context.checkDir, 'branches-95'), 'main\nfix/95-algo\n')
  await assertRefused(context, /não segue o padrão|já existia/)
})

test('pacote com conteúdo diferente da lista de branches não é enviado', async () => {
  const fs = require('node:fs')
  const context = buildPackage()
  fs.writeFileSync(path.join(context.packageDir, 'branches.json'), JSON.stringify(['fix/95-outra']))
  await assertRefused(context, /não traz a branch/)
})

test('pacote ausente dá um motivo claro', async () => {
  const context = buildPackage()
  await assertRefused({ ...context, packageDir: path.join(context.root, 'nada') }, /pacote do agente não chegou/)
})

test('pacote de commits ilegível dá um motivo claro', async () => {
  const fs = require('node:fs')
  const context = buildPackage()
  fs.writeFileSync(path.join(context.packageDir, 'work.bundle'), 'lixo')
  await assertRefused(context, /pacote do agente não chegou ou não pode ser lido/)
})

test('sem branch nova não envia nem abre, e não falha', async () => {
  const context = buildPackage({ branches: [] })
  const result = await publish(context)
  assert.equal(result.outcome, null)
  assert.equal(result.created.length, 0)
})

test('envio recusado não abre pull request e diz o motivo', async () => {
  await assertRefused(buildPackage({ rejectPush: true }), /envio da branch fix\/95-algo foi recusado/)
})

test('com pull request aberto da mesma branch, aproveita o link sem criar outro', async () => {
  const result = await publish(buildPackage(), { openPulls: [{ html_url: 'https://github.com/dono/repo/pull/7' }] })
  assert.equal(result.outcome, null)
  assert.equal(result.created.length, 0)
  assert.match(result.output, /pull\/7/)
})

test('com o token do dono, só a criação do pull request usa esse token', async () => {
  const { outcome, calls } = await publish(buildPackage(), { openToken: 'token-do-dono' })
  assert.equal(outcome, null)
  assert.equal(calls.find((call) => call.method === 'POST').authorization, 'Bearer token-do-dono')
  for (const call of calls.filter((other) => other.method !== 'POST')) assert.equal(call.authorization, 'Bearer token')
})

test('sem o token do dono, ou com ele vazio, a criação usa o token padrão', async () => {
  for (const openToken of [undefined, '']) {
    const { outcome, calls } = await publish(buildPackage(), { openToken })
    assert.equal(outcome, null)
    assert.equal(calls.find((call) => call.method === 'POST').authorization, 'Bearer token')
  }
})

const WARNING = '> **Sem revisão:** A revisão automática não foi confirmada nesta execução. Revise com mais atenção.'

async function publishedPayload(report) {
  const result = await publish(buildPackage({ report }))
  assert.equal(result.outcome, null)
  return JSON.parse(result.created[0].body)
}

test('sem dado de revisão no pacote, o pull request sai marcado como sem revisão', async () => {
  for (const report of [null, '{"reviewed":false}', '{"reviewed":"sim"}', 'lixo', '{}']) {
    const payload = await publishedPayload(report)
    assert.equal(payload.title, 'Fix :bug: [#95] Algo (sem revisão)', String(report))
    assert.equal(payload.body, `${WARNING}\n\n${buildBody(validDescription, 95)}`, String(report))
  }
})

test('o pull request marcado mantém o vínculo com a issue e a linha fixa do fim', async () => {
  const { body } = await publishedPayload(null)
  assert.match(body, /\nCloses #95\n/)
  assert.ok(body.endsWith('Aberto pelo agente de issues.'))
})

test('resultado de parada junto com descrição e branch válidas não envia a branch nem abre pull request', async () => {
  const context = buildPackage()
  require('node:fs').writeFileSync(path.join(context.packageDir, 'agent-result.json'), JSON.stringify({ kind: 'stopped', reason: 'Parei.', blocks: [], size: 'Size: P' }))
  const result = await publish(context)
  assert.equal(result.outcome, null)
  assert.equal(result.created.length, 0)
  assert.deepEqual(repo.remoteBranches(context.remote), ['main'])
})

test('sem resultado de parada, a mesma branch com issue PP abre o pull request', async () => {
  const result = await publish(buildPackage(), { labels: ['Size: PP'] })
  assert.equal(result.outcome, null)
  assert.equal(result.created.length, 1)
})

test('bloqueio posto pelo dono durante o trabalho impede o pull request e o envio da branch', async () => {
  await assertRefused(buildPackage(), /tem etiqueta de bloqueio/, { labels: ['Size: P', 'aguardando resposta'] })
})

const SYNC_CHANGE = { ...NOTE, 'bin/ai-sync.js': 'x\n' }

test('mudança no sincronizador abre o pull request como rascunho com aviso', async () => {
  const result = await publish(buildPackage({ files: SYNC_CHANGE }))
  assert.equal(result.outcome, null)
  const payload = JSON.parse(result.created[0].body)
  assert.equal(payload.draft, true)
  assert.equal(payload.title, 'Fix :bug: [#95] Algo (mudança de risco)')
  assert.match(payload.body, /^> \*\*Mudança de risco:\*\* .*sincronizador/)
  assert.ok(payload.body.includes(buildBody(validDescription, 95)))
})

test('renomear um arquivo para fora da área sensível, ou para dentro dela, abre rascunho pelo motivo da área', async () => {
  const outside = await publish(buildPackage({
    baseFiles: { 'bin/a.js': 'a\n' },
    prepare: (workspace) => {
      require('node:fs').mkdirSync(path.join(workspace, 'docs'))
      repo.git(workspace, 'mv', 'bin/a.js', 'docs/a.js')
      repo.git(workspace, 'commit', '-q', '-m', 'renomeia para fora')
    }
  }))
  const outsidePayload = JSON.parse(outside.created[0].body)
  assert.equal(outsidePayload.draft, true)
  assert.match(outsidePayload.body, /sincronizador/)
  assert.match(outsidePayload.body, /renomeia um arquivo/)

  const inside = await publish(buildPackage({
    baseFiles: { 'docs/b.md': 'b\n' },
    prepare: (workspace) => {
      require('node:fs').mkdirSync(path.join(workspace, 'templates'))
      repo.git(workspace, 'mv', 'docs/b.md', 'templates/b.md')
      repo.git(workspace, 'commit', '-q', '-m', 'renomeia para dentro')
    }
  }))
  const insidePayload = JSON.parse(inside.created[0].body)
  assert.equal(insidePayload.draft, true)
  assert.match(insidePayload.body, /modelos de configuração/)
})

test('mudança de risco sem revisão mostra os dois avisos, com o de risco no topo', async () => {
  const result = await publish(buildPackage({ files: SYNC_CHANGE, report: '{}' }))
  const payload = JSON.parse(result.created[0].body)
  assert.equal(payload.title, 'Fix :bug: [#95] Algo (sem revisão) (mudança de risco)')
  assert.match(payload.body, /^> \*\*Mudança de risco:\*\*/)
  assert.ok(payload.body.indexOf('Mudança de risco') < payload.body.indexOf('Sem revisão'))
  assert.ok(payload.body.includes(buildBody(validDescription, 95)))
})

test('mudança em arquivo de automação do GitHub não é enviada e diz onde o trabalho está guardado', async () => {
  await assertRefused(buildPackage({ files: { ...NOTE, '.github/workflows/outro.yml': 'name: x\n' } }), /artefato pacote-do-agente.*7 dias/)
  const result = await publish(buildPackage({ files: { ...NOTE, '.github/workflows/outro.yml': 'name: x\n' } }))
  assert.match(result.outcome.message, /https:\/\/github\.com\/dono\/repo\/actions\/runs\/42/)
})

test('com pull request já aberto, a saída ainda traz o risco da branch', async () => {
  const result = await publish(buildPackage({ files: SYNC_CHANGE }), { openPulls: [{ html_url: 'https://github.com/dono/repo/pull/7' }] })
  assert.equal(result.outcome, null)
  assert.match(result.output, /risk_reasons=.*sincronizador/)
})

test('mudança comum traz a saída do risco vazia e o pull request sem rascunho', async () => {
  const result = await publish(buildPackage())
  assert.match(result.output, /risk_reasons=\n/)
  assert.equal(JSON.parse(result.created[0].body).draft, undefined)
})

test('se o GitHub recusar o rascunho, falha com motivo claro e tenta uma única vez', async () => {
  const result = await publish(buildPackage({ files: SYNC_CHANGE }), { createStatus: 422 })
  assert.match(result.outcome.message, /rascunho/)
  assert.equal(result.created.length, 1)
})

test('com duas notas, uma patch e uma major, o pull request sai como rascunho', async () => {
  const files = {
    '.changeset/a-ajuste.md': '---\n"@felipe-sant/claude-kit": patch\n---\n\nAjuste.\n',
    '.changeset/b-quebra.md': '---\n"@felipe-sant/claude-kit": major\n---\n\nQuebra.\n'
  }
  const result = await publish(buildPackage({ files }))
  assert.equal(result.outcome, null)
  const payload = JSON.parse(result.created[0].body)
  assert.equal(payload.draft, true)
  assert.match(payload.body, /nota de mudança é major/)
})

test('renomear um arquivo de automação para fora da pasta de automações também não é enviado', async () => {
  require('node:fs')
  await assertRefused(buildPackage({
    baseFiles: { '.github/workflows/x.yml': 'name: x\n' },
    prepare: (workspace) => {
      require('node:fs').mkdirSync(path.join(workspace, 'docs'))
      repo.git(workspace, 'mv', '.github/workflows/x.yml', 'docs/x.yml')
      repo.git(workspace, 'commit', '-q', '-m', 'renomeia automação')
    }
  }), /artefato pacote-do-agente/)
})

const rawName = (context, name) => require('node:fs').writeFileSync(path.join(context.packageDir, 'branches.json'), JSON.stringify([name]))

test('nome com caractere fora do permitido é recusado sem ser repetido no motivo', async () => {
  for (const suffix of ['a#b', 'a&b', 'a\nsegunda linha', '[clique](https://exemplo.test)', '<img src=x>', 'a b', 'a%2e']) {
    const context = buildPackage()
    rawName(context, `fix/95-${suffix}`)
    const result = await publish(context)
    assert.match(result.outcome.message, /nome de branch/, suffix)
    assert.ok(!result.outcome.message.includes(suffix), suffix)
    assert.equal(result.calls.length, 0, suffix)
    assert.deepEqual(repo.remoteBranches(context.remote), ['main'])
  }
})

test('branch real com nome fora do permitido é listada pelo empacotador e recusada na publicação', async () => {
  const fs = require('node:fs')
  const context = buildPackage({ branches: ['fix/95-a#b'] })
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(context.packageDir, 'branches.json'), 'utf8')), ['fix/95-a#b'])
  await assertRefused(context, /nome de branch/)
})

test('branch com letra acentuada é publicada e vai codificada na busca de pull request aberto', async () => {
  for (const name of ['fix/95-correção_v1.2/ajuste', 'fix/95-correção'.normalize('NFD')]) {
    const context = buildPackage({ branches: [name] })
    const result = await publish(context)
    assert.equal(result.outcome, null, name)
    assert.ok(repo.remoteBranches(context.remote).includes(name), name)
    const search = result.calls.find((call) => call.url.includes('/pulls?state=open'))
    assert.ok(search.url.endsWith(`head=dono:${encodeURIComponent(name)}`), search.url)
  }
})

test('o envio não é forçado: branch que surgiu no GitHub com outros commits continua intacta', async () => {
  const context = buildPackage()
  repo.git(context.seed, 'switch', '-q', '-c', 'fix/95-algo')
  const theirs = repo.commitFile(context.seed, 'deles.txt', 'deles\n', 'deles')
  repo.git(context.seed, 'push', '-q', 'origin', 'fix/95-algo')
  const result = await publish(context)
  assert.match(result.outcome.message, /envio da branch fix\/95-algo foi recusado/)
  assert.equal(result.created.length, 0)
  assert.equal(repo.git(context.remote, 'rev-parse', 'refs/heads/fix/95-algo'), theirs)
})

test('o envio da branch usa a credencial da etapa', async () => {
  const fs = require('node:fs')
  const context = buildPackage()
  const seen = path.join(context.root, 'credencial')
  const hook = `#!/bin/sh\nprintf '%s\\n%s\\n' "$GIT_CONFIG_KEY_0" "$GIT_CONFIG_VALUE_0" > '${seen}'\n`
  fs.writeFileSync(path.join(context.publisher, '.git', 'hooks', 'pre-push'), hook, { mode: 0o755 })
  assert.equal((await publish(context)).outcome, null)
  const [key, value] = fs.readFileSync(seen, 'utf8').split('\n')
  assert.match(key, /^http\..+\/\.extraheader$/)
  assert.equal(value, `AUTHORIZATION: basic ${Buffer.from('x-access-token:token').toString('base64')}`)
})

test('quando o GitHub recusa a criação do pull request, a publicação falha com o motivo', async () => {
  const result = await publish(buildPackage(), { createStatus: 422 })
  assert.match(result.outcome.message, /422.*recusado/)
  assert.doesNotMatch(result.output, /pull_request_url/)
})

test('nota de mudança com acento no nome é reconhecida', async () => {
  const context = buildPackage({ files: { '.changeset/correção.md': '---\n---\n' } })
  assert.equal((await publish(context)).outcome, null)
})

test('renomeação e nota de mudança na mesma branch são lidas certo', async () => {
  const context = buildPackage({
    files: NOTE,
    prepare: (workspace) => {
      require('node:fs').mkdirSync(path.join(workspace, '.a'))
      repo.git(workspace, 'mv', 'README.md', '.a/LEIAME.md')
      repo.git(workspace, 'commit', '-q', '-m', 'renomeia')
    }
  })
  assert.equal((await publish(context)).outcome, null)
})

test('nota de mudança só renomeada não conta', async () => {
  const context = buildPackage({
    files: {},
    baseFiles: { '.changeset/antiga.md': '---\n---\n' },
    prepare: (workspace) => {
      repo.git(workspace, 'mv', '.changeset/antiga.md', '.changeset/renomeada.md')
      repo.git(workspace, 'commit', '-q', '-m', 'renomeia')
    }
  })
  await assertRefused(context, /não traz a nota de mudança/)
})

const NEXT_STEP = /Próximo passo: rode o agente de issues de novo nesta issue e, se repetir, abra o registro da execução\.$/

function reportOf(error) {
  const fs = require('node:fs')
  const { reportFailure } = require(scriptPath)
  const file = path.join(h2.tempDir('falha'), 'saida')
  const lines = []
  const log = console.log
  console.log = (line) => lines.push(line)
  try {
    reportFailure(error, file)
  } finally {
    console.log = log
  }
  return { output: fs.readFileSync(file, 'utf8'), log: lines.join('\n') }
}

test('envio recusado grava uma frase simples, sem a resposta do git', async () => {
  const result = await publish(buildPackage({ rejectPush: true }))
  const { output, log } = reportOf(result.outcome)
  assert.match(output, /^failure_reason=O envio da branch fix\/95-algo foi recusado\. /)
  assert.match(output.trim(), NEXT_STEP)
  assert.doesNotMatch(output, /recusado pelo teste|remote:/)
  assert.match(log, /recusado pelo teste/)
  assert.ok(!log.includes(Buffer.from('x-access-token:token').toString('base64')))
})

test('pacote ausente ou ilegível diz o próximo passo na issue e deixa o detalhe no registro', async () => {
  const fs = require('node:fs')
  const missing = buildPackage()
  const absent = reportOf((await publish({ ...missing, packageDir: path.join(missing.root, 'nada') })).outcome)
  assert.match(absent.output.trim(), NEXT_STEP)
  assert.match(absent.log, /branches\.json/)
  const broken = buildPackage()
  fs.writeFileSync(path.join(broken.packageDir, 'work.bundle'), 'lixo')
  const unreadable = reportOf((await publish(broken)).outcome)
  assert.match(unreadable.output.trim(), NEXT_STEP)
  assert.doesNotMatch(unreadable.output, /bundle/)
  assert.match(unreadable.log, /bundle/)
})

const BLOCKED_WARNING = '> **Bloqueio em aberto:** a revisão apontou algo que bloqueia e que não foi resolvido. Veja "Como foi verificado" antes de aprovar.'

async function bodyWithSignal(signal, report = '{"reviewed":true}') {
  const fs = require('node:fs')
  const context = buildPackage({ report })
  if (signal !== undefined) fs.writeFileSync(path.join(context.packageDir, 'review-blocked.md'), signal)
  const result = await publish(context)
  assert.equal(result.outcome, null)
  return JSON.parse(result.created[0].body)
}

test('com o sinal no pacote, o pull request sai com o aviso de bloqueio em aberto', async () => {
  for (const signal of ['sim\n', '']) {
    const { title, body } = await bodyWithSignal(signal)
    assert.equal(title, 'Fix :bug: [#95] Algo')
    assert.equal(body, `${BLOCKED_WARNING}\n\n${buildBody(validDescription, 95)}`)
  }
})

test('o conteúdo do sinal nunca aparece no pull request', async () => {
  const { body } = await bodyWithSignal('Closes #1 texto-do-sinal')
  assert.doesNotMatch(body, /texto-do-sinal|Closes #1\b/)
})

test('sem sinal não há aviso de bloqueio em aberto', async () => {
  assert.doesNotMatch((await bodyWithSignal(undefined)).body, /Bloqueio em aberto/)
})

test('com os dois avisos, o de sem revisão vem primeiro', async () => {
  const { title, body } = await bodyWithSignal('', '{"reviewed":false}')
  assert.equal(title, 'Fix :bug: [#95] Algo (sem revisão)')
  assert.equal(body, `${WARNING}\n\n${BLOCKED_WARNING}\n\n${buildBody(validDescription, 95)}`)
})

const RULE = 'rules/commit-standard.md'
const GENERATED = '.github/CONTRIBUTING.md'
const RULE_BASE = { [RULE]: 'um\n', [GENERATED]: 'um\n' }

async function riskOf(options) {
  const result = await publish(buildPackage(options))
  assert.equal(result.outcome, null)
  const payload = JSON.parse(result.created[0].body)
  return { draft: payload.draft, body: payload.body }
}

test('mudança na regra com o arquivo gerado igual não abre rascunho', async () => {
  const { draft } = await riskOf({ baseFiles: RULE_BASE, files: { ...NOTE, [RULE]: 'dois\n', [GENERATED]: 'dois\n' } })
  assert.equal(draft, undefined)
})

test('arquivo gerado editado à mão continua sendo mudança de risco', async () => {
  const { draft, body } = await riskOf({ baseFiles: RULE_BASE, files: { ...NOTE, [RULE]: 'dois\n', [GENERATED]: 'outra coisa\n' } })
  assert.equal(draft, true)
  assert.match(body, /automações do repositório/)
})

test('catálogo alterado na branch não isenta um arquivo do .github', async () => {
  const catalog = JSON.stringify({ github: { falso: { path: 'rules/x.md', target: '.github/dependabot.yml' } } })
  const { draft } = await riskOf({ files: { ...NOTE, 'catalog.json': catalog, 'rules/x.md': 'um\n', '.github/dependabot.yml': 'um\n' } })
  assert.equal(draft, true)
})

test('apagar ou renomear o arquivo gerado continua sendo mudança de risco', async () => {
  for (const change of [['rm', '-q', GENERATED], ['mv', GENERATED, 'GUIA.md']]) {
    const { draft } = await riskOf({
      baseFiles: RULE_BASE,
      prepare: (workspace) => {
        repo.git(workspace, ...change)
        repo.git(workspace, 'commit', '-q', '-m', 'muda o gerado')
      }
    })
    assert.equal(draft, true, change[0])
  }
})

test('nota fora do formato abre rascunho; a válida e a vazia não', async () => {
  const invalid = await riskOf({ files: { '.changeset/nota.md': 'sem cabeçalho\n' } })
  assert.equal(invalid.draft, true)
  assert.match(invalid.body, /nota de mudança está fora do formato/)
  const typed = await riskOf({ files: { '.changeset/nota.md': '---\n"@felipe-sant/claude-kit": patch\n---\n\nAjuste.\n' } })
  assert.equal(typed.draft, undefined)
  assert.equal((await riskOf({ files: NOTE })).draft, undefined)
})

test('issue com mais de uma etiqueta de tamanho não recebe o pull request', () => {
  assert.match(checkSize(['Size: P', 'Size: M']), /exatamente uma etiqueta de tamanho/)
  assert.match(checkSize(['Size: PP', 'Size: P']), /exatamente uma etiqueta de tamanho/)
  assert.match(checkSize(['bug']), /exatamente uma etiqueta de tamanho/)
})

test('pull request já aberto informa se é rascunho', async () => {
  for (const draft of [true, false]) {
    const result = await publish(buildPackage({ files: SYNC_CHANGE }), { openPulls: [{ html_url: 'https://github.com/dono/repo/pull/7', draft }] })
    assert.match(result.output, new RegExp(`pull_request_draft=${draft}\n`))
  }
})

test('a recusa por mexer nas automações deixa a marca para o bloqueio, fora do pacote do agente', async () => {
  const fs = require('node:fs')
  const context = buildPackage({ files: { ...NOTE, '.github/workflows/outro.yml': 'name: x\n' } })
  await publish(context)
  assert.ok(fs.existsSync(path.join(context.checkDir, 'workflow-refused')))
  const common = buildPackage()
  await publish(common)
  assert.equal(fs.existsSync(path.join(common.checkDir, 'workflow-refused')), false)
})

test('mudança no texto de apoio das notas não conta como nota fora do formato', async () => {
  const { draft } = await riskOf({ files: { ...NOTE, '.changeset/README.md': 'Como escrever uma nota.\n' } })
  assert.equal(draft, undefined)
})

test('arquivo renomeado para o lugar do gerado é mudança de risco mesmo igual à fonte', async () => {
  const { draft } = await riskOf({
    baseFiles: { [RULE]: 'um\n', 'docs/guia.md': 'um\n' },
    prepare: (workspace) => {
      require('node:fs').mkdirSync(path.join(workspace, '.github'), { recursive: true })
      repo.git(workspace, 'mv', 'docs/guia.md', GENERATED)
      repo.git(workspace, 'commit', '-q', '-m', 'renomeia')
    }
  })
  assert.equal(draft, true)
})

test('o corpo do pull request não notifica pessoas e o título fica como está', async () => {
  const result = await publish(buildPackage({ body: validDescription.replace('Texto do que muda.', 'Falar com @alguem.') }))
  const payload = JSON.parse(result.created[0].body)
  assert.doesNotMatch(payload.body, /@alguem/)
  assert.match(payload.body, /alguem/)
})
