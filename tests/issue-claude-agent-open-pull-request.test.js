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
  assert.match(checkSize(['Size: PP', 'Aguardando Resposta']), /bloqueio/)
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

test('recusa GH-n de outra issue depois de palavra de fechamento', () => {
  assert.notEqual(validateDescription(`${validDescription}\nresolves GH-3`), '')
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
  const { recordOutputs } = require(scriptPath)
  const file = path.join(h.tempDir('saida'), 'output')
  recordOutputs(file, { pull_request_url: 'https://github.com/o/r/pull/3', failure_reason: 'linha um\nlinha dois' })
  assert.equal(fs.readFileSync(file, 'utf8'), 'pull_request_url=https://github.com/o/r/pull/3\nfailure_reason=linha um linha dois\n')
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

async function publish(context, { openToken, labels = ['Size: P'], openPulls = [], createStatus = 201, stage = 'small', labelStatus = 200, extraEnv = {}, respond = null } = {}) {
  const fs = require('node:fs')
  const { main } = require(scriptPath)
  const output = path.join(context.root, 'saida')
  const values = { GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'dono/repo', GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '42', CHECK_DIR: context.checkDir, GITHUB_OUTPUT: output, PR_OPEN_TOKEN: openToken, STAGE: stage, ...extraEnv }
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
    const custom = respond ? respond(url, options) : undefined
    if (custom) return custom
    if (options.method === 'POST' && url.endsWith('/labels')) return { ok: labelStatus < 300, status: labelStatus, json: async () => ({ message: 'etiqueta recusada' }) }
    if (options.method === 'POST') return { ok: createStatus < 300, status: createStatus, json: async () => ({ html_url: 'https://github.com/dono/repo/pull/1', number: 1, message: 'recusado' }) }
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

const closingLines = (body) => (body.match(/closes #95\b/gi) || []).length

test('a linha que é só o vínculo da própria issue é retirada e o pull request sai com um vínculo só', async () => {
  for (const line of ['Closes #95', 'closes: #95', '  Fixes #95  ', 'Resolved #95']) {
    const result = await publish(buildPackage({ body: `${validDescription}\n\n${line}\n` }), {})
    assert.equal(result.outcome, null, line)
    const created = JSON.parse(result.created[0].body)
    assert.equal(closingLines(created.body), 1, line)
    assert.doesNotMatch(created.body, /fixes #95|resolved #95|closes: #95/i, line)
    assert.ok(created.body.includes('Nada de especial.'), line)
  }
})

test('na continuação, a linha do vínculo da própria issue é retirada e o corpo leva um vínculo só', async () => {
  const context = continuationPackage({ body: `${validDescription}\n\nCloses #95` })
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null)
  const updates = result.calls.filter((call) => call.method === 'PATCH' && call.body && JSON.parse(call.body).body)
  assert.equal(updates.length, 1)
  assert.equal(closingLines(JSON.parse(updates[0].body).body), 1)
})

test('na especificação, a linha do vínculo da própria issue é retirada e o corpo leva um vínculo só', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'], body: `${validDescription}\n\nCloses #95` })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec' })
  assert.equal(result.outcome, null)
  assert.equal(closingLines(JSON.parse(result.created[0].body).body), 1)
})

const OWN_CLOSING_FORMS = [
  ['com o nome do repositório', 'Closes dono/repo#95'],
  ['com o endereço completo', 'Fixes https://github.com/dono/repo/issues/95'],
  ['como item de lista', '- Closes #95'],
  ['como item numerado', '1. Closes #95'],
  ['em negrito', '**Closes #95**'],
  ['com ponto final', 'Closes #95.'],
  ['em negrito, com ponto final e item de lista', '* **Closes #95.**'],
  ['na forma GH-N', 'Closes GH-95']
]

for (const [form, line] of OWN_CLOSING_FORMS) {
  test(`o vínculo da própria issue ${form} é retirado e o pull request sai com um vínculo só`, async () => {
    const result = await publish(buildPackage({ body: `${validDescription}\n\n${line}` }), {})
    assert.equal(result.outcome, null)
    const { body } = JSON.parse(result.created[0].body)
    assert.equal(body.match(/\b(?:closes|fixes)\b/gi).length, 1)
    assert.doesNotMatch(body, /GH-95|dono\/repo(?:#|\/issues\/)95/)
  })
}

test('vínculo com outra issue ou no meio de uma frase continua recusado', async () => {
  const refused = [
    'Closes #9', 'Closes #950', 'Closes #95\nCloses #1', 'Isto closes #95 de vez.', '- Closes #9', '**Closes #1**', 'Closes #1.',
    'Closes GH-240', 'Closes GH-950', 'Closes outro/repo#95', 'Closes dono/repo#96', 'Closes https://github.com/outro/repo/issues/95',
    'Closes https://github.com/dono/repo/issues/950'
  ]
  for (const text of refused) await assertRefused(buildPackage({ body: `${validDescription}\n${text}` }), /não pode fechar issue/)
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
  await assertRefused(buildPackage(), /tem etiqueta de bloqueio/, { labels: ['Size: P', 'Aguardando Resposta'] })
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

const SPEC_FILE = '.specs/feat-95-algo.md'
const SPEC_TEXT = '# Algo\n\n> Status: em-revisao\n\nTexto da especificação.\n'
const SPEC_FILES = { [SPEC_FILE]: SPEC_TEXT, ...NOTE }

test('na fase de especificação aceita só M e G, e bloqueio recusa sempre', () => {
  assert.equal(checkSize(['Size: M'], 'spec'), '')
  assert.equal(checkSize(['Size: G'], 'spec'), '')
  assert.notEqual(checkSize(['Size: P'], 'spec'), '')
  assert.notEqual(checkSize(['Size: M'], 'small'), '')
  assert.notEqual(checkSize(['Size: M', 'Bloqueio: mudança que quebra'], 'spec'), '')
})

test('a especificação de uma M abre rascunho com etiqueta e ligado à issue', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec' })
  assert.equal(result.outcome, null)
  const payload = JSON.parse(result.created[0].body)
  assert.equal(payload.draft, true)
  assert.equal(payload.title, 'Feat :sparkles: [#95] Algo (só especificação)')
  assert.equal(payload.body.match(/^Closes #95$/gm).length, 1)
  assert.doesNotMatch(payload.body, /Issue: #95/)
  const label = result.calls.find((call) => call.url.endsWith('/issues/1/labels'))
  assert.equal(label.method, 'POST')
  assert.deepEqual(JSON.parse(label.body), { labels: ['Spec'] })
})

test('o topo da especificação de uma M explica como aprovar, pedir ajuste e recusar', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec' })
  const payload = JSON.parse(result.created[0].body)
  assert.match(payload.body, /^> \*\*Só especificação/)
  assert.match(payload.body, /ponha a etiqueta "Spec Aprovada" neste pull request\./)
  assert.match(payload.body, /pedir ajuste/)
  assert.match(payload.body, /feche este pull request/)
  assert.match(payload.body, /O agente de issues retoma a mudança/)
  assert.match(payload.body, /mesclar só a especificação fecha a issue/)
  assert.match(payload.body, /Só faça o merge depois que o código estiver neste pull request/)
  assert.doesNotMatch(payload.body, /segue com o time/)
})

test('o topo da especificação de uma G também explica como o time continua e o que tirar ao fim', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] })
  const result = await publish(context, { labels: ['Size: G'], stage: 'spec' })
  const payload = JSON.parse(result.created[0].body)
  assert.match(payload.body, /segue com o time/)
  assert.match(payload.body, /sai do rascunho sozinho/)
  assert.match(payload.body, /enviado antes da aprovação, o pull request sai do rascunho no envio seguinte/)
  assert.doesNotMatch(payload.body, /"Spec Aprovada" na issue/)
  assert.doesNotMatch(payload.body, /tire este aviso do topo|marque como pronto para revisão/)
  assert.match(payload.body, /mesclar só a especificação fecha a issue/)
  assert.doesNotMatch(payload.body, /O agente de issues retoma/)
})

test('a especificação não leva o aviso de sem revisão nem o de sem validação', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'], report: '{"reviewed":false}' })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec' })
  const payload = JSON.parse(result.created[0].body)
  assert.doesNotMatch(payload.title, /sem revisão/)
  assert.doesNotMatch(payload.body, /Sem revisão|sem validação/)
})

test('fase ausente ou desconhecida recusa antes de enviar a branch', async () => {
  await assertRefused(buildPackage(), /Fase/, { stage: '' })
  await assertRefused(buildPackage(), /branch da especificação/, { stage: 'build' })
})

test('especificação de PP ou P não é enviada pela fase de especificação', async () => {
  await assertRefused(buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] }), /deixou de ser Size: M ou Size: G/, { labels: ['Size: P'], stage: 'spec' })
})

test('entrega da especificação com arquivo além da especificação e da nota não é enviada', async () => {
  await assertRefused(buildPackage({ files: { ...SPEC_FILES, 'novo.js': 'conteudo\n' }, branches: ['feat/95-algo'] }), /além da especificação/, { labels: ['Size: M'], stage: 'spec' })
})

test('entrega sem a especificação não é enviada', async () => {
  await assertRefused(buildPackage({ files: NOTE, branches: ['feat/95-algo'] }), /não traz a especificação/, { labels: ['Size: M'], stage: 'spec' })
})

test('especificação que não está em revisão não é enviada', async () => {
  await assertRefused(buildPackage({ files: { [SPEC_FILE]: '# Algo\n\n> Status: aprovada\n', ...NOTE }, branches: ['feat/95-algo'] }), /em revisão/, { labels: ['Size: M'], stage: 'spec' })
})

test('nota de mudança com tipo não é enviada na fase de especificação', async () => {
  const typed = { [SPEC_FILE]: SPEC_TEXT, '.changeset/nota.md': '---\n"@felipe-sant/claude-kit": patch\n---\nAjuste.\n' }
  await assertRefused(buildPackage({ files: typed, branches: ['feat/95-algo'] }), /nota de mudança precisa ser vazia/, { labels: ['Size: M'], stage: 'spec' })
})

test('especificação gravada como link simbólico não é enviada', async () => {
  const fs = require('node:fs')
  const prepare = (workspace) => {
    fs.mkdirSync(path.join(workspace, '.specs'), { recursive: true })
    fs.symlinkSync('../README.md', path.join(workspace, SPEC_FILE))
    repo.git(workspace, 'add', SPEC_FILE)
    repo.git(workspace, 'commit', '-q', '-m', 'Docs :bulb: link')
  }
  await assertRefused(buildPackage({ files: NOTE, branches: ['feat/95-algo'], prepare }), /link simbólico/, { labels: ['Size: M'], stage: 'spec' })
})

test('etiqueta recusada deixa a execução com falha visível e pede a etiqueta à mão', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec', labelStatus: 422 })
  assert.match(result.outcome.message, /só especificação/)
  assert.match(result.outcome.message, /à mão/)
  assert.equal(result.created.length, 2)
})

test('rascunho recusado pelo GitHub na especificação falha com o motivo do rascunho', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec', createStatus: 422 })
  assert.match(result.outcome.message, /rascunho/)
  assert.equal(result.created.length, 1)
})

const CONTINUATION_BRANCH = 'feat/95-algo'
const BUILD_ENV = { STAGE: 'build', SPEC_BRANCH: CONTINUATION_BRANCH, SPEC_PULL: '1' }
const APPROVED_LABELS = ['Size: M']

function specPullRequest(overrides = {}) {
  return {
    number: 1,
    node_id: 'PR_kwDO1',
    html_url: 'https://github.com/dono/repo/pull/1',
    draft: true,
    head: { ref: CONTINUATION_BRANCH, repo: { full_name: 'dono/repo' } },
    labels: [{ name: 'Spec' }, { name: 'Spec Aprovada' }],
    ...overrides
  }
}

function buildResponder({ patch = 200, labelRemoval = 200, graphql = { data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } }, graphqlStatus = 200 } = {}) {
  return (url, options) => {
    if (options.method === 'PATCH' && url.endsWith('/pulls/1')) return { ok: patch < 300, status: patch, json: async () => ({}) }
    if (options.method === 'DELETE' && url.includes('/issues/1/labels/')) return { ok: labelRemoval < 300 || labelRemoval === 404, status: labelRemoval, json: async () => ({}) }
    if (options.method === 'DELETE' && url.includes('/issues/95/labels/')) return { ok: true, status: 204, json: async () => ({}) }
    if (url.endsWith('/graphql')) return { ok: graphqlStatus < 300, status: graphqlStatus, json: async () => graphql }
    return undefined
  }
}

function continuationPackage({ body = validDescription, report = '{"reviewed":true,"validated":true}', work = { 'codigo.js': 'codigo\n' }, mainMovesAfterPackage = false, ownerEdit = null } = {}) {
  const fs = require('node:fs')
  const setup = repo.makeRemote()
  const workspace = setup.clone('agente')
  repo.git(workspace, 'switch', '-q', '-c', CONTINUATION_BRANCH, 'origin/main')
  repo.commitFile(workspace, SPEC_FILE, SPEC_TEXT, 'Docs :bulb: [#95] Especificação')
  repo.commitFile(workspace, '.changeset/nota.md', '---\n---\n', 'Docs :bulb: [#95] Nota vazia')
  const published = repo.git(workspace, 'rev-parse', 'HEAD')
  if (ownerEdit) repo.commitFile(workspace, SPEC_FILE, ownerEdit, 'Docs :bulb: [#95] Ajusta a especificação')
  repo.git(workspace, 'push', '-q', 'origin', CONTINUATION_BRANCH)
  const mergedHead = repo.git(workspace, 'rev-parse', 'HEAD')
  for (const [file, content] of Object.entries(work)) repo.commitFile(workspace, file, content, `Feat :sparkles: [#95] ${file}`)
  const contextDir = path.join(setup.root, 'contexto')
  const checkDir = path.join(setup.root, 'conferencia')
  const reportDir = path.join(setup.root, 'relatorio')
  const packageDir = path.join(setup.root, 'pacote')
  for (const dir of [contextDir, checkDir, reportDir]) fs.mkdirSync(dir)
  fs.writeFileSync(path.join(checkDir, 'branches-95'), 'main\n')
  fs.writeFileSync(path.join(checkDir, 'merged-head'), `${mergedHead}\n`)
  if (body !== null) fs.writeFileSync(path.join(contextDir, 'pull-request-body.md'), body)
  if (report !== null) fs.writeFileSync(path.join(reportDir, 'report-data.json'), report)
  const cwd = process.cwd()
  const saved = { CHECK_DIR: process.env.CHECK_DIR, STAGE: process.env.STAGE, SPEC_BRANCH: process.env.SPEC_BRANCH }
  Object.assign(process.env, { CHECK_DIR: checkDir, ...BUILD_ENV })
  process.chdir(workspace)
  try {
    packageWork(packageDir, 95, contextDir, reportDir)
  } finally {
    process.chdir(cwd)
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
  if (mainMovesAfterPackage) {
    repo.commitFile(setup.seed, '.github/workflows/outra.yml', 'name: outra\n', 'Chore :see_no_evil: Muda automação na principal')
    repo.git(setup.seed, 'push', '-q', 'origin', 'main')
  }
  const publisher = setup.clone('publicacao')
  return { ...setup, workspace, checkDir, packageDir, publisher, published }
}

const remoteHead = (context) => repo.git(context.remote, 'rev-parse', `refs/heads/${CONTINUATION_BRANCH}`)

test('a M aprovada envia o código à mesma branch e atualiza o mesmo pull request', async () => {
  const context = continuationPackage()
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.equal(remoteHead(context), repo.git(context.workspace, 'rev-parse', 'HEAD'))
  assert.equal(result.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/pulls')).length, 0)
  const patch = result.calls.find((call) => call.method === 'PATCH')
  assert.equal(JSON.parse(patch.body).title, 'Feat :sparkles: [#95] Algo')
  assert.match(JSON.parse(patch.body).body, /Closes #95/)
  assert.match(result.output, /pull_request_url=https:\/\/github\.com\/dono\/repo\/pull\/1/)
  assert.match(result.output, /release_approval=no/)
})

test('a retomada recusa quando o pull request perdeu a aprovação, mesmo com a etiqueta na issue, sem enviar nada', async () => {
  const context = continuationPackage()
  const pull = specPullRequest({ labels: [{ name: 'Spec' }] })
  const result = await publish(context, { labels: ['Size: M', 'Spec Aprovada'], stage: 'build', openPulls: [pull], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome.message, 'O pull request perdeu a etiqueta "Spec Aprovada": ele não foi atualizado.')
  assert.deepEqual(remoteBranchesOf(context), [CONTINUATION_BRANCH, 'main'])
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
})

test('a retomada com bloqueio recusa e não envia nada', async () => {
  const context = continuationPackage()
  const before = remoteHead(context)
  const result = await publish(context, { labels: [...APPROVED_LABELS, 'Bloqueio: mudança que quebra'], stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.match(result.outcome.message, /bloqueio/)
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
  assert.equal(remoteHead(context), before)
})

test('segunda execução depois da entrega, com o pull request já sem a etiqueta de especificação, recusa e não envia', async () => {
  const context = continuationPackage()
  const before = remoteHead(context)
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest({ labels: [] })], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.match(result.outcome.message, /pull request de especificação/)
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
  assert.equal(remoteHead(context), before)
})

test('a retomada recusa quando o pull request de especificação não é o único esperado', async () => {
  const context = continuationPackage()
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest({ number: 7 })], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.match(result.outcome.message, /pull request de especificação/)
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
})

test('se a branch mudou no meio do trabalho, não envia e diz que mudou', async () => {
  const context = continuationPackage()
  const other = repo.git(context.remote, 'rev-parse', 'HEAD')
  const moved = context.workspace
  repo.git(moved, 'remote', 'set-url', 'origin', context.remote)
  const elsewhere = context.clone('outro')
  repo.git(elsewhere, 'switch', '-q', CONTINUATION_BRANCH)
  repo.commitFile(elsewhere, 'mudanca-alheia.txt', 'x\n', 'Docs :bulb: [#95] Alguém mexeu')
  repo.git(elsewhere, 'push', '-q', 'origin', CONTINUATION_BRANCH)
  assert.notEqual(other, remoteHead(context))
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.match(result.outcome.message, /mudou/)
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
})

test('sem trabalho novo além da junção com a principal, não envia nada', async () => {
  const context = continuationPackage({ work: {} })
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.ok(result.outcome, 'deveria recusar')
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
})

test('com risco, o título leva o sufixo de risco e o pull request continua rascunho', async () => {
  const context = continuationPackage({ work: { 'bin/ai-sync.js': 'x\n' } })
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.match(JSON.parse(result.calls.find((call) => call.method === 'PATCH').body).title, /\(mudança de risco\)$/)
  assert.equal(result.calls.filter((call) => call.url.endsWith('/graphql')).length, 0)
})

test('sem risco, o pull request sai de rascunho e perde a etiqueta de especificação', async () => {
  const context = continuationPackage()
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.ok(result.calls.some((call) => call.method === 'DELETE' && call.url.includes('/issues/1/labels/')))
  assert.ok(result.calls.some((call) => call.url.endsWith('/graphql') && /markPullRequestReadyForReview/.test(call.body)))
})

test('sem validação do qa, o título e o topo da descrição avisam', async () => {
  const context = continuationPackage({ report: '{"reviewed":true,"validated":false}' })
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  const payload = JSON.parse(result.calls.find((call) => call.method === 'PATCH').body)
  assert.match(payload.title, /\(sem validação\)$/)
  assert.match(payload.body, /^> \*\*Sem validação:\*\*/)
})

test('falha ao tirar a etiqueta de especificação pede a retirada da aprovação e avisa', async () => {
  const context = continuationPackage()
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder({ labelRemoval: 422 }), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.match(result.output, /delivered=yes/)
  assert.match(result.output, /release_approval=yes/)
  assert.match(result.output, /notes=.*etiqueta "Spec"/)
  assert.equal(result.calls.filter((call) => call.method === 'DELETE' && call.url.includes('/issues/95/labels/')).length, 0)
})

test('se o GitHub não tira o rascunho, a entrega fica e a execução avisa que falta marcar como pronto', async () => {
  const context = continuationPackage()
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder({ graphql: { errors: [{ message: 'x' }] }, graphqlStatus: 200 }), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.equal(remoteHead(context), repo.git(context.workspace, 'rev-parse', 'HEAD'))
  assert.match(result.output, /notes=.*pronto/)
})

const resume = (context, extraEnv = {}) => publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: { ...BUILD_ENV, ...extraEnv } })

const leftDraft = (result) => result.calls.filter((call) => call.url.endsWith('/graphql')).length === 0

test('com o token de envio do aplicativo, a branch vai por ele e não pede aprovação das checagens', async () => {
  const context = continuationPackage()
  const result = await resume(context, { PUSH_TOKEN: 'token-de-envio' })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.equal(remoteHead(context), repo.git(context.workspace, 'rev-parse', 'HEAD'))
  assert.doesNotMatch(result.output, /Approve workflows/)
  assert.equal(result.calls.filter((call) => call.url.includes('/actions/workflows/')).length, 0)
})

test('sem o token de envio do aplicativo, envia pela automação e pede a aprovação das checagens', async () => {
  const context = continuationPackage()
  const result = await resume(context)
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.equal(remoteHead(context), repo.git(context.workspace, 'rev-parse', 'HEAD'))
  assert.match(result.output, /notes=.*Approve workflows to run/)
})

test('sem revisão ou sem validação confirmada, o pull request continua rascunho e a execução diz por quê', async () => {
  for (const report of ['{"reviewed":false,"validated":true}', '{"reviewed":true,"validated":false}']) {
    const result = await resume(continuationPackage({ report }))
    assert.equal(result.outcome, null, result.outcome && result.outcome.message)
    assert.ok(leftDraft(result), report)
    assert.match(result.output, /notes=.*continua rascunho/, report)
  }
})

function remoteBranchesOf(context) {
  return repo.remoteBranches(context.remote).sort()
}

test('a principal que mexe em arquivo de automação depois do empacotamento não trava a retomada', async () => {
  const context = continuationPackage({ mainMovesAfterPackage: true })
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.ok(result.calls.some((call) => call.method === 'PATCH'))
})

test('se o título e a descrição não atualizam, a etiqueta e o rascunho ficam como estavam e a issue diz o que fazer', async () => {
  const context = continuationPackage()
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder({ patch: 422 }), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.equal(result.calls.filter((call) => call.method === 'DELETE').length, 0)
  assert.equal(result.calls.filter((call) => call.url.endsWith('/graphql')).length, 0)
  assert.match(result.output, /delivered=yes/)
  assert.match(result.output, /release_approval=yes/)
  assert.match(result.output, /notes=.*título e a descrição.*Closes #95.*etiqueta "Spec".*pronto/)
})

test('a retomada recusa quando o tamanho foi trocado durante o trabalho, sem enviar nada', async () => {
  const context = continuationPackage()
  const before = remoteHead(context)
  const result = await publish(context, { labels: ['Size: G'], stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.match(result.outcome.message, /virou Size: G: a tarefa segue com o time/)
  assert.match(result.output, /resume_end=team/)
  assert.equal(remoteHead(context), before)
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
})

test('a especificação que só altera arquivo existente é recusada', async () => {
  const context = buildPackage({ files: { [SPEC_FILE]: SPEC_TEXT, 'velho.md': 'novo\n' }, baseFiles: { 'velho.md': 'velho\n' }, branches: ['feat/95-algo'] })
  await assertRefused(context, /só criar arquivos novos/, { labels: ['Size: M'], stage: 'spec' })
})

test('a retomada que só mexe na especificação e na nota é recusada sem enviar nada', async () => {
  const context = continuationPackage({ work: { [SPEC_FILE]: '# Algo\n\n> Status: aprovada\n' } })
  const before = remoteHead(context)
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.match(result.outcome?.message || '', /só traz a especificação/)
  assert.equal(remoteHead(context), before)
  assert.equal(result.calls.filter((call) => call.method === 'PATCH').length, 0)
})

const SPEC_CHANGED = /A especificação mudou depois de publicada para aprovação/
const SPEC_UNKNOWN = /Não foi possível conferir se a especificação mudou/

async function resumedBodyWith(context, pullBody) {
  const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest({ body: pullBody })], respond: buildResponder(), extraEnv: BUILD_ENV })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  return JSON.parse(result.calls.find((call) => call.method === 'PATCH').body).body
}

const specMark = (context) => `<!-- jerry-spec-commit: ${context.published} -->`

test('o rascunho de especificação guarda o commit publicado para aprovação', async () => {
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'] })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec' })
  const commit = repo.git(context.remote, 'rev-parse', 'refs/heads/feat/95-algo')
  assert.ok(JSON.parse(result.created[0].body).body.includes(`<!-- jerry-spec-commit: ${commit} -->`))
})

test('especificação igual à publicada não gera aviso na retomada', async () => {
  const context = continuationPackage()
  const body = await resumedBodyWith(context, specMark(context))
  assert.doesNotMatch(body, SPEC_CHANGED)
  assert.doesNotMatch(body, SPEC_UNKNOWN)
})

test('especificação alterada depois de publicada gera aviso no topo, sem bloquear', async () => {
  const context = continuationPackage({ ownerEdit: `${SPEC_TEXT}Mais uma linha.\n` })
  assert.match(await resumedBodyWith(context, specMark(context)), /^> \*\*Atenção:\*\* A especificação mudou depois de publicada para aprovação/)
})

test('sem o commit publicado, ou com um que não existe, a retomada avisa que não conferiu', async () => {
  for (const body of ['', `<!-- jerry-spec-commit: ${'0'.repeat(40)} -->`]) {
    assert.match(await resumedBodyWith(continuationPackage(), body), SPEC_UNKNOWN, body)
  }
})

async function credentialsOfPush(context, extraEnv) {
  const fs = require('node:fs')
  const log = path.join(context.root, 'credenciais')
  const bin = path.join(context.root, 'atalho')
  const realGit = require('node:child_process').execFileSync('which', ['git'], { encoding: 'utf8' }).trim()
  fs.mkdirSync(bin)
  fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\n[ "$1" = push ] && printf '%s\\n' "$GIT_CONFIG_VALUE_0" >> '${log}'\nexec '${realGit}' "$@"\n`, { mode: 0o755 })
  const result = await resume(context, { PATH: `${bin}${path.delimiter}${process.env.PATH}`, ...extraEnv })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  return fs.readFileSync(log, 'utf8').trim().split('\n').map((line) => Buffer.from(line.replace('AUTHORIZATION: basic ', ''), 'base64').toString())
}

test('o envio da retomada usa a credencial do token de envio do aplicativo', async () => {
  assert.deepEqual(await credentialsOfPush(continuationPackage(), { PUSH_TOKEN: 'token-de-envio' }), ['x-access-token:token-de-envio'])
})

test('sem o token de envio, o envio da retomada usa a credencial da automação', async () => {
  assert.deepEqual(await credentialsOfPush(continuationPackage(), {}), ['x-access-token:token'])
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

test('a retomada usa a mesma regra de nome de branch da fase da especificação', () => {
  const { specBranchFromEnv } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'open-pull-request.js'))
  const previous = process.env.SPEC_BRANCH
  try {
    process.env.SPEC_BRANCH = 'feat/95-ação-rápida'
    assert.equal(specBranchFromEnv(95), 'feat/95-ação-rápida')
    for (const refused of ['feat/95-a$b', 'feat/96-algo', 'wip/95-algo', 'feat/95-a b']) {
      process.env.SPEC_BRANCH = refused
      assert.throws(() => specBranchFromEnv(95), /não segue o padrão da issue 95/, refused)
    }
  } finally {
    if (previous === undefined) delete process.env.SPEC_BRANCH
    else process.env.SPEC_BRANCH = previous
  }
})

test('com bloqueio em aberto na revisão, a M retomada continua rascunho, com o aviso no topo e o motivo na execução', async () => {
  const context = continuationPackage()
  require('node:fs').writeFileSync(path.join(context.packageDir, 'review-blocked.md'), '')
  const result = await resume(context)
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.ok(leftDraft(result))
  const patch = result.calls.find((call) => call.method === 'PATCH')
  const body = JSON.parse(patch.body).body
  assert.ok(body.includes('> **Bloqueio em aberto:**'))
  assert.ok(body.indexOf('> **Bloqueio em aberto:**') < body.indexOf('## O que muda'))
  assert.match(result.output, /notes=.*continua rascunho porque há bloqueio em aberto na revisão/)
  assert.doesNotMatch(result.output, /revisão ou a validação não foi confirmada/)
})

test('com bloqueio em aberto e sem validação, a execução dá os dois motivos do rascunho', async () => {
  const context = continuationPackage({ report: '{"reviewed":true,"validated":false}' })
  require('node:fs').writeFileSync(path.join(context.packageDir, 'review-blocked.md'), '')
  const result = await resume(context)
  assert.ok(leftDraft(result))
  assert.match(result.output, /há bloqueio em aberto na revisão/)
  assert.match(result.output, /revisão ou a validação não foi confirmada/)
})

test('na especificação, menção e marca escritas na descrição saem neutralizadas e só vale a marca da automação', async () => {
  const forged = `<!-- jerry-spec-commit: ${'0'.repeat(40)} -->`
  const description = validDescription.replace('Texto do que muda.', `Pedido de @fulano. ${forged}`)
  const context = buildPackage({ files: SPEC_FILES, branches: ['feat/95-algo'], body: description })
  const result = await publish(context, { labels: ['Size: M'], stage: 'spec' })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  const { body } = JSON.parse(result.created[0].body)
  assert.doesNotMatch(body, /@fulano/)
  assert.ok(!body.includes(forged))
  assert.equal(body.match(/<!-- jerry-spec-commit: [0-9a-f]{40} -->/g).length, 1)
})

test('na retomada recusada por mexer nas automações, a issue recebe o bloqueio de segurança e o mesmo comentário', async () => {
  const context = continuationPackage({ work: { '.github/workflows/novo.yml': 'name: novo\n' } })
  const before = remoteHead(context)
  const result = await resume(context)
  assert.match(result.outcome.message, /mexe nas automações do GitHub/)
  assert.equal(remoteHead(context), before)
  const { publishWorkflowRefusal } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'publish-agent-result.js'))
  const posted = []
  const fetchBefore = globalThis.fetch
  const tokenBefore = process.env.ISSUE_COMMENT_TOKEN
  globalThis.fetch = async (url, options = {}) => {
    if (options.method === 'POST') posted.push({ url, body: JSON.parse(options.body) })
    return { ok: true, status: options.method === 'POST' ? 201 : 200, json: async () => ({ id: 1, labels: APPROVED_LABELS.map((name) => ({ name })) }) }
  }
  try {
    process.env.ISSUE_COMMENT_TOKEN = 'token-de-issues'
    const published = await publishWorkflowRefusal({ issueNumber: 95, repository: 'dono/repo', token: 'token', link: 'https://github.com/dono/repo/actions/runs/42', checkDir: context.checkDir })
    assert.equal(published, true)
  } finally {
    globalThis.fetch = fetchBefore
    if (tokenBefore === undefined) delete process.env.ISSUE_COMMENT_TOKEN
    else process.env.ISSUE_COMMENT_TOKEN = tokenBefore
  }
  assert.deepEqual(posted.find((call) => call.url.endsWith('/labels')).body, { labels: ['Bloqueio: segurança ou automação'] })
  const comment = posted.find((call) => call.url.endsWith('/comments')).body.body
  assert.match(comment, /O time precisa fazer essa mudança\. Tirar o bloqueio não resolve\./)
})


const { buildEndMessage } = require(path.join(h2.repoRoot, '.github', 'issue-agent', 'progress-comment.js'))

const outputValue = (result, name) => (result.output.match(new RegExp(`^${name}=(.*)$`, 'm')) || [])[1]

const publishedSpec = (context, overrides = {}) => specPullRequest({ body: `<!-- jerry-spec-commit: ${context.published} -->`, ...overrides })

async function resumeWith(context, { pull, respond = buildResponder(), labels = APPROVED_LABELS } = {}) {
  return publish(context, { labels, stage: 'build', openPulls: pull === null ? [] : [pull || publishedSpec(context)], respond, extraEnv: BUILD_ENV })
}

function endMessage(result, report) {
  return buildEndMessage({
    stage: 'build',
    agentOutcome: 'success',
    openOutcome: 'success',
    pullRequestUrl: outputValue(result, 'pull_request_url'),
    pullRequestDraft: outputValue(result, 'pull_request_draft') !== 'false',
    riskReasons: outputValue(result, 'risk_reasons'),
    notes: outputValue(result, 'notes'),
    approval: 'released',
    runUrl: 'https://github.com/dono/repo/actions/runs/42',
    denied: [],
    ...report
  })
}

const blocker = (context) => require('node:fs').writeFileSync(path.join(context.packageDir, 'review-blocked.md'), '')

for (const [name, options, expected] of [
  ['bloqueio em aberto', { prepare: blocker }, /Ficam em aberto: há bloqueio em aberto na revisão\./],
  ['mudança de risco', { work: { 'bin/ai-sync.js': 'x\n' } }, /Ficam em aberto: há mudança de risco \(.+\)\./],
  ['falta de revisão', { report: '{"reviewed":false,"validated":true}' }, /Ficam em aberto: a revisão automática não foi confirmada\./],
  ['falta de validação', { report: '{"reviewed":true,"validated":false}' }, /Ficam em aberto: a validação do qa não foi confirmada\./],
  ['especificação alterada', { ownerEdit: '# Outra\n' }, /Ficam em aberto: a especificação mudou depois de publicada para aprovação\./],
  ['especificação não conferida', { pull: specPullRequest() }, /Ficam em aberto: não foi possível conferir se a especificação mudou/]
]) {
  test(`com o texto não atualizado e ${name}, o comentário diz o que falta e não manda marcar como pronto`, async () => {
    const context = continuationPackage(options)
    if (options.prepare) options.prepare(context)
    const result = await resumeWith(context, { pull: options.pull, respond: buildResponder({ patch: 422 }) })
    const message = endMessage(result, JSON.parse(options.report || '{"reviewed":true,"validated":true}'))
    assert.match(message, expected)
    assert.match(message, /Não marque como pronto antes de resolver\./)
    assert.doesNotMatch(message, /marque como pronto\.(?! antes)|Depois, marque como pronto/)
  })
}

test('com o texto não atualizado e nada em aberto, o comentário manda marcar como pronto e não cita pendência', async () => {
  const context = continuationPackage()
  const result = await resumeWith(context, { respond: buildResponder({ patch: 422 }) })
  const message = endMessage(result, { reviewed: true, validated: true })
  assert.match(message, /Depois, marque como pronto\./)
  assert.doesNotMatch(message, /Ficam em aberto/)
})

for (const patch of [200, 422]) {
  test(`com o pull request já marcado como pronto e bloqueio, o comentário não o chama de rascunho (texto ${patch})`, async () => {
    const context = continuationPackage({ work: { 'bin/ai-sync.js': 'x\n' } })
    blocker(context)
    const result = await resumeWith(context, { pull: publishedSpec(context, { draft: false }), respond: buildResponder({ patch }) })
    const message = endMessage(result, { reviewed: true, validated: true })
    assert.doesNotMatch(message, /continua rascunho|marque como pronto/)
    assert.match(message, /já não é rascunho/)
    assert.match(message, /[Nn]ão (o )?mescle antes de resolver/)
    assert.equal(result.calls.filter((call) => call.url.endsWith('/graphql')).length, 0)
  })
}

test('com o pull request já pronto e sem validação, o comentário diz que ele não é rascunho', async () => {
  const context = continuationPackage({ report: '{"reviewed":true,"validated":false}' })
  const result = await resumeWith(context, { pull: publishedSpec(context, { draft: false }) })
  const message = endMessage(result, { reviewed: true, validated: false })
  assert.match(message, /já não é rascunho, mas a revisão ou a validação não foi confirmada/)
  assert.doesNotMatch(message, /continua rascunho/)
})

const stopPackage = () => {
  const context = continuationPackage()
  require('node:fs').writeFileSync(path.join(context.packageDir, 'agent-result.json'), '{}')
  return context
}

for (const [draft, expected] of [[true, 'draft'], [false, 'ready']]) {
  test(`na parada, sem recusa antes, a publicação informa o estado ${expected} e não altera nada`, async () => {
    const context = stopPackage()
    const result = await resumeWith(context, { pull: publishedSpec(context, { draft }) })
    assert.equal(result.outcome, null)
    assert.equal(outputValue(result, 'spec_pull_state'), expected)
    assert.equal(result.calls.filter((call) => call.method !== 'GET').length, 0)
  })
}

test('na parada com a branch apagada, a publicação informa que ela sumiu', async () => {
  const context = stopPackage()
  repo.git(context.remote, 'update-ref', '-d', `refs/heads/${CONTINUATION_BRANCH}`)
  const result = await resumeWith(context)
  assert.equal(result.outcome, null)
  assert.equal(outputValue(result, 'spec_pull_state'), 'gone')
})

test('sem nenhuma branch no pacote, a retomada também informa o estado do pull request', async () => {
  const context = continuationPackage()
  require('node:fs').rmSync(path.join(context.packageDir, 'work.bundle'))
  require('node:fs').writeFileSync(path.join(context.packageDir, 'branches.json'), '[]')
  const result = await resumeWith(context, { pull: null })
  assert.equal(result.outcome, null)
  assert.equal(outputValue(result, 'spec_pull_state'), 'closed')
})

for (const mode of ['publicação', 'parada']) {
  test(`se a consulta à branch falha na ${mode}, o estado fica desconhecido e a branch não é dada como apagada`, async () => {
    const context = mode === 'parada' ? stopPackage() : continuationPackage()
    repo.git(context.publisher, 'remote', 'set-url', 'origin', path.join(context.root, 'nao-existe'))
    const result = await resumeWith(context)
    assert.equal(outputValue(result, 'spec_pull_state'), 'unknown')
    assert.doesNotMatch(result.outcome?.message || '', /não existe mais/)
    if (mode === 'publicação') assert.match(result.outcome.message, /Não foi possível consultar a branch/)
  })
}

test('se a lista de pull requests falha, o estado fica desconhecido', async () => {
  const context = stopPackage()
  const respond = (url) => (url.includes('/pulls?') ? { ok: false, status: 500, json: async () => ({}) } : undefined)
  const result = await resumeWith(context, { respond })
  assert.equal(outputValue(result, 'spec_pull_state'), 'unknown')
})

test('com o pull request já pronto, o texto não atualizado e nada em aberto, o comentário não fala em rascunho nem manda marcar', async () => {
  const context = continuationPackage()
  const result = await resumeWith(context, { pull: publishedSpec(context, { draft: false }), respond: buildResponder({ patch: 422 }) })
  const message = endMessage(result, { reviewed: true, validated: true })
  assert.match(message, /já não é rascunho/)
  assert.doesNotMatch(message, /marque como pronto|continua rascunho|Ficam em aberto/)
})

for (const invalid of ['', '0', 'abc', '9x']) {
  test(`a conferência do estado recusa o número de issue inválido "${invalid}" sem consultar nada`, async () => {
    const context = continuationPackage()
    const argv = process.argv
    const { main } = require(scriptPath)
    let called = 0
    const saved = { GITHUB_TOKEN: process.env.GITHUB_TOKEN, GITHUB_REPOSITORY: process.env.GITHUB_REPOSITORY }
    Object.assign(process.env, { GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'dono/repo' })
    process.argv = ['node', 'open-pull-request.js', '--spec-pull-state', invalid]
    globalThis.fetch = async () => {
      called += 1
      return { ok: true, status: 200, json: async () => [] }
    }
    try {
      await assert.rejects(main(), /número da issue/)
      assert.equal(called, 0)
      assert.ok(context)
    } finally {
      globalThis.fetch = originalFetch
      process.argv = argv
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  })
}

for (const [draft, expected] of [[true, 'draft'], [false, 'ready']]) {
  test(`a retomada informa o estado ${expected} do pull request da especificação, também na recusa e na parada`, async () => {
    const context = continuationPackage()
    const pull = publishedSpec(context, { draft })
    const refused = await resumeWith(context, { pull: { ...pull, labels: [{ name: 'Spec' }] } })
    assert.match(refused.outcome.message, /perdeu a etiqueta "Spec Aprovada"/)
    assert.equal(outputValue(refused, 'spec_pull_state'), expected)
    require('node:fs').writeFileSync(path.join(context.packageDir, 'agent-result.json'), '{}')
    const stoppedRun = await resumeWith(context, { pull })
    assert.equal(stoppedRun.outcome, null)
    assert.equal(outputValue(stoppedRun, 'spec_pull_state'), expected)
    assert.equal(stoppedRun.calls.filter((call) => call.method !== 'GET').length, 0)
  })
}

test('sem um único pull request de especificação, a retomada não informa estado e essa recusa vem antes da de etiqueta', async () => {
  const context = continuationPackage()
  const result = await resumeWith(context, { pull: null, labels: ['Size: M', 'Bloqueio: decisão do dono'] })
  assert.match(result.outcome.message, /não tem um único pull request de especificação/)
  assert.equal(outputValue(result, 'spec_pull_state'), 'closed')
})

test('com a branch apagada, a retomada diz que não há o que retomar, sem mandar repor a aprovação', async () => {
  const context = continuationPackage()
  repo.git(context.remote, 'update-ref', '-d', `refs/heads/${CONTINUATION_BRANCH}`)
  const result = await resumeWith(context)
  assert.match(result.outcome.message, /não existe mais no GitHub: o pull request não foi atualizado/)
  assert.doesNotMatch(result.outcome.message, /Spec Aprovada/)
  assert.equal(outputValue(result, 'spec_pull_state'), 'gone')
})

async function specStateOnly(context, pulls) {
  const argv = process.argv
  const { main } = require(scriptPath)
  const output = path.join(context.root, 'saida-estado')
  const values = { GITHUB_TOKEN: 'token', GITHUB_REPOSITORY: 'dono/repo', GITHUB_SERVER_URL: 'https://github.com', GITHUB_OUTPUT: output, ...BUILD_ENV }
  const saved = Object.fromEntries(Object.keys(values).map((name) => [name, process.env[name]]))
  const cwd = process.cwd()
  const calls = []
  Object.assign(process.env, values)
  process.argv = ['node', 'open-pull-request.js', '--spec-pull-state', '95']
  process.chdir(context.publisher)
  globalThis.fetch = async (url, options = {}) => {
    calls.push(options.method || 'GET')
    return { ok: true, status: 200, json: async () => pulls }
  }
  try {
    await main()
    const fs = require('node:fs')
    return { calls, output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '' }
  } finally {
    globalThis.fetch = originalFetch
    process.argv = argv
    process.chdir(cwd)
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

for (const [name, pulls, expected] of [
  ['em rascunho', [specPullRequest()], 'draft'],
  ['já pronto', [specPullRequest({ draft: false })], 'ready'],
  ['fechado', [], 'closed'],
  ['duplicado na mesma branch', [specPullRequest(), specPullRequest({ number: 2 })], 'duplicated'],
  ['duplicado em outra branch da issue', [specPullRequest(), specPullRequest({ number: 2, head: { ref: 'fix/95-outra', repo: { full_name: 'dono/repo' } } })], 'duplicated'],
  ['de um fork, que não conta', [specPullRequest({ head: { ref: CONTINUATION_BRANCH, repo: { full_name: 'outro/repo' } } })], 'closed']
]) {
  test(`quando o agente falha, a publicação confere o pull request da especificação ${name} sem alterar nada`, async () => {
    const result = await specStateOnly(continuationPackage(), pulls)
    assert.equal(outputValue(result, 'spec_pull_state'), expected)
    assert.ok(result.calls.every((method) => method === 'GET'))
  })
}

test('quando o agente falha e a branch foi apagada, a conferência informa que não há o que retomar', async () => {
  const context = continuationPackage()
  repo.git(context.remote, 'update-ref', '-d', `refs/heads/${CONTINUATION_BRANCH}`)
  const result = await specStateOnly(context, [])
  assert.equal(outputValue(result, 'spec_pull_state'), 'gone')
})

const { resumeEnding } = require('./resume-ending-helpers')
const blockedStop = { kind: 'blocked', reason: 'Falta apagar um arquivo.', blocks: [{ label: 'Bloqueio: apagar arquivo', reason: 'Motivo.' }], size: 'Size: M' }

for (const [name, prepare, pull, expected] of [
  ['o pull request fechado', () => {}, null, /Não há pull request de especificação aberto para esta issue/],
  ['a branch apagada', (context) => repo.git(context.remote, 'update-ref', '-d', `refs/heads/${CONTINUATION_BRANCH}`), undefined, /não existe mais no GitHub: não há o que retomar/]
]) {
  test(`em sequência, da publicação ao comentário, a parada bloqueada com ${name} não promete retomada`, async () => {
    const context = stopPackage()
    prepare(context)
    const looked = await resumeWith(context, { pull })
    const done = resumeEnding({ result: blockedStop, env: { SPEC_PULL_STATE: outputValue(looked, 'spec_pull_state') } })
    const comments = done.comments.join('\n')
    assert.match(comments, expected)
    assert.doesNotMatch(comments, /Para o Jerry retomar|o agente de issues retoma|Para tentar de novo, ponha/)
  })
}

for (const [name, damage] of [
  ['sem a lista de branches', (context) => require('node:fs').rmSync(path.join(context.packageDir, 'branches.json'))],
  ['com a lista de branches ilegível', (context) => require('node:fs').writeFileSync(path.join(context.packageDir, 'branches.json'), '{')],
  ['que não chegou', (context) => require('node:fs').rmSync(context.packageDir, { recursive: true })]
]) {
  for (const [state, pulls] of [['closed', []], ['duplicated', [specPullRequest(), specPullRequest({ number: 2 })]]]) {
    test(`com o pacote ${name}, a retomada recusa e ainda informa o estado ${state}`, async () => {
      const context = continuationPackage()
      damage(context)
      const result = await publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: pulls, respond: buildResponder(), extraEnv: BUILD_ENV })
      assert.ok(result.outcome)
      assert.equal(outputValue(result, 'spec_pull_state'), state)
      assert.equal(result.calls.filter((call) => call.method !== 'GET').length, 0)
    })
  }
}

const { retryPolicy } = require(path.join(h2.repoRoot, '.github', 'issue-agent', 'fetch-with-retry.js'))

const RESUME_LOST = /^failure_reason=O pacote do agente não chegou ou não pode ser lido\. Se repetir, abra o registro da execução\.$/
const resumeBuild = (context, options = {}) => publish(context, { labels: APPROVED_LABELS, stage: 'build', openPulls: [specPullRequest()], respond: buildResponder(), extraEnv: BUILD_ENV, ...options })

for (const [name, damage] of [
  ['sem a lista de branches', (context) => require('node:fs').rmSync(path.join(context.packageDir, 'branches.json'))],
  ['com os commits ilegíveis', (context) => require('node:fs').writeFileSync(path.join(context.packageDir, 'work.bundle'), 'lixo')]
]) {
  test(`na retomada, o pacote ${name} não manda rodar o agente de novo`, async () => {
    const context = continuationPackage()
    damage(context)
    const { output } = reportOf((await resumeBuild(context)).outcome)
    assert.match(output.trim(), RESUME_LOST)
  })
}

test('na retomada, o envio recusado não manda rodar o agente de novo', async () => {
  const context = continuationPackage()
  require('node:fs').writeFileSync(path.join(context.remote, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const { output } = reportOf((await resumeBuild(context)).outcome)
  assert.equal(output, `failure_reason=O envio da branch ${CONTINUATION_BRANCH} foi recusado. Se repetir, abra o registro da execução.\n`)
})

test('na fase de especificação, o pacote perdido continua mandando rodar o agente de novo', async () => {
  const context = buildPackage()
  const { output } = reportOf((await publish({ ...context, packageDir: path.join(context.root, 'nada') }, { stage: 'spec' })).outcome)
  assert.match(output.trim(), NEXT_STEP)
})

const ISSUE_ADDRESS = 'https://api.github.com/repos/dono/repo/issues/95'
const issueDown = (url) => {
  if (url !== ISSUE_ADDRESS) return undefined
  return Promise.reject(new TypeError('fetch failed'))
}
const issueBroken = (url) => (url === ISSUE_ADDRESS ? { ok: false, status: 500, json: async () => ({}) } : undefined)

async function withoutRetryDelay(action) {
  const delay = retryPolicy.delayMs
  retryPolicy.delayMs = 0
  try {
    return await action()
  } finally {
    retryPolicy.delayMs = delay
  }
}

for (const stage of ['small', 'spec', 'build']) {
  for (const [name, failure, sentence] of [
    ['não responde', issueDown, 'Não foi possível falar com a API do GitHub'],
    ['responde com erro', issueBroken, 'A API do GitHub respondeu 500']
  ]) {
    test(`na fase ${stage}, quando o GitHub ${name}, o endereço fica só no registro`, async () => {
      const respond = (url, options) => failure(url) || (stage === 'build' ? buildResponder()(url, options) : undefined)
      const result = await withoutRetryDelay(() => (stage === 'build' ? resumeBuild(continuationPackage(), { respond }) : publish(buildPackage(), { stage, respond })))
      const { output, log } = reportOf(result.outcome)
      assert.equal(output, `failure_reason=${sentence}.\n`)
      assert.ok(log.includes(`::error::${sentence} em ${ISSUE_ADDRESS}.`), log)
    })
  }
}

const PULLS_ADDRESS = 'https://api.github.com/repos/dono/repo/pulls'

for (const [name, answer, sentence, detail] of [
  ['sem permissão', async () => ({ ok: false, status: 403, json: async () => ({ message: 'Proibido.' }) }), 'A API do GitHub respondeu 403', ' Mensagem da API: Proibido. Ligue a opção "Allow GitHub Actions to create and approve pull requests" em Settings > Actions > General > Workflow permissions.'],
  ['sem resposta', async () => { throw new TypeError('fetch failed') }, 'Não foi possível falar com a API do GitHub', '']
]) {
  test(`a criação do pull request ${name} mantém a mensagem e a dica sem mostrar o endereço`, async () => {
    const respond = (url, options) => (options.method === 'POST' && url === PULLS_ADDRESS ? answer() : undefined)
    const result = await withoutRetryDelay(() => publish(buildPackage(), { respond }))
    const { output, log } = reportOf(result.outcome)
    assert.equal(output, `failure_reason=${sentence}.${detail}\n`)
    assert.ok(log.includes(`::error::${sentence} em ${PULLS_ADDRESS}.${detail}`), log)
  })
}

const WRONG_BRANCH_REASON = `O pacote não traz só a branch da especificação ${CONTINUATION_BRANCH}: o pull request não foi atualizado.`

for (const [state, pulls, gone] of [
  ['closed', [], false],
  ['duplicated', [specPullRequest(), specPullRequest({ number: 2 })], false],
  ['gone', [], true]
]) {
  test(`com a branch errada no pacote e o estado ${state}, o motivo é o do pacote e o estado é informado`, async () => {
    const context = continuationPackage()
    require('node:fs').writeFileSync(path.join(context.packageDir, 'branches.json'), JSON.stringify(['feat/95-outra']))
    if (gone) repo.git(context.remote, 'update-ref', '-d', `refs/heads/${CONTINUATION_BRANCH}`)
    const result = await resumeBuild(context, { openPulls: pulls })
    assert.equal(result.outcome && result.outcome.message, WRONG_BRANCH_REASON)
    assert.equal(outputValue(result, 'spec_pull_state'), state)
    assert.equal(result.calls.filter((call) => call.method !== 'GET').length, 0)
  })
}

const otherPulls = (count) => Array.from({ length: count }, (_, index) => specPullRequest({ number: 100 + index, head: { ref: `feat/${200 + index}-outra`, repo: { full_name: 'dono/repo' } }, labels: [] }))

const pagedPulls = (pages) => (url, options) => {
  const match = url.match(/\/pulls\?state=open&per_page=100&page=(\d+)$/)
  if (!match) return buildResponder()(url, options)
  return { ok: true, status: 200, json: async () => pages[Number(match[1]) - 1] || [] }
}

test('o pull request da especificação que só aparece na segunda página é encontrado', async () => {
  const context = continuationPackage()
  const result = await resumeBuild(context, { respond: pagedPulls([otherPulls(100), [specPullRequest()]]) })
  assert.equal(result.outcome, null, result.outcome && result.outcome.message)
  assert.equal(remoteHead(context), repo.git(context.workspace, 'rev-parse', 'HEAD'))
})

test('um segundo pull request de especificação em outra página conta como duplicado', async () => {
  const context = continuationPackage()
  const pages = [[specPullRequest(), ...otherPulls(99)], [specPullRequest({ number: 2 })]]
  const result = await resumeBuild(context, { respond: pagedPulls(pages) })
  assert.equal(outputValue(result, 'spec_pull_state'), 'duplicated')
  assert.ok(result.outcome)
  assert.equal(result.calls.filter((call) => call.method !== 'GET').length, 0)
})

for (const [name, pull] of [
  ['tem outro número', specPullRequest({ number: 7 })],
  ['está em outra branch', specPullRequest({ head: { ref: 'feat/95-outra', repo: { full_name: 'dono/repo' } } })]
]) {
  test(`quando o pull request aberto ${name}, o motivo diz que não é mais o retomado`, async () => {
    const context = continuationPackage()
    const published = remoteHead(context)
    const result = await resumeBuild(context, { openPulls: [pull] })
    assert.equal(result.outcome && result.outcome.message, 'O pull request de especificação desta issue não é mais o que foi retomado: o pull request não foi atualizado.')
    assert.equal(remoteHead(context), published)
    assert.equal(result.calls.filter((call) => call.method !== 'GET').length, 0)
  })
}
