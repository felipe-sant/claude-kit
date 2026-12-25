const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const { publish, readAgent } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-publish.js'))
const { releaseSpecDraft } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'release-spec-draft.js'))

const originalFetch = global.fetch
const originalCwd = process.cwd()

afterEach(() => {
  process.chdir(originalCwd)
  global.fetch = originalFetch
  h.cleanup()
})

const REPOSITORY = 'dono/repo'
const BRANCH = 'feat/1-x'
const SPEC = '.specs/feat-1-x.md'
const WORKFLOW = '.github/workflows/a.yml'

function git(dir, ...args) {
  const result = spawnSync('git', ['-c', 'safe.bareRepository=all', ...args], { cwd: dir, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

function commit(dir, files, message) {
  for (const [file, content] of Object.entries(files)) {
    if (content === null) fs.rmSync(path.join(dir, file))
    else h.write(path.join(dir, file), content)
  }
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', message)
  return git(dir, 'rev-parse', 'HEAD')
}

function clone(remote) {
  const dir = h.tempDir('copia')
  git(dir, 'clone', '-q', remote, '.')
  git(dir, 'config', 'user.name', 'teste')
  git(dir, 'config', 'user.email', 'teste@exemplo.com')
  return dir
}

function scenario({ onBranch = { [SPEC]: 'spec\n' }, onMain = { 'd.txt': 'principal\n' }, onTop = {} } = {}) {
  const remote = h.tempDir('remoto')
  git(remote, 'init', '-q', '--bare', '-b', 'main')
  const author = clone(remote)
  git(author, 'switch', '-q', '-c', 'main')
  commit(author, { 'a.txt': 'um\n', [WORKFLOW]: 'um\n' }, 'base')
  git(author, 'push', '-q', 'origin', 'main')
  git(author, 'switch', '-q', '-c', BRANCH)
  const head = commit(author, onBranch, 'branch')
  git(author, 'push', '-q', 'origin', BRANCH)
  git(author, 'switch', '-q', 'main')
  const main = commit(author, onMain, 'principal')
  git(author, 'push', '-q', 'origin', 'main')
  const worker = clone(remote)
  git(worker, 'switch', '-q', BRANCH)
  git(worker, 'merge', '-q', '--no-ff', '--no-edit', 'origin/main')
  if (Object.keys(onTop).length > 0) commit(worker, onTop, 'trabalho')
  const tip = git(worker, 'rev-parse', 'HEAD')
  const work = h.tempDir('pacote')
  git(worker, 'bundle', 'create', path.join(work, 'work.bundle'), BRANCH, `^${head}`, `^${main}`)
  const publisher = clone(remote)
  return { remote, author, publisher, work, head, main, tip }
}

function api({ labels = [] } = {}) {
  const comments = []
  global.fetch = async (url, options = {}) => {
    if (options.method === 'POST') comments.push(JSON.parse(options.body).body)
    const payload = String(url).endsWith('/pulls/3') ? { labels: labels.map((name) => ({ name })) } : { id: 1 }
    return { ok: true, status: 200, json: async () => payload }
  }
  return comments
}

const remoteHead = (repo) => git(repo.remote, 'rev-parse', `refs/heads/${BRANCH}`)

const answered = (extra = {}) => ({ update: true, points: [{ kind: 'respondeu', text: 'Feito.' }], conflicts: [], ...extra })

function run(repo, overrides = {}) {
  process.chdir(repo.publisher)
  return publish({
    repository: REPOSITORY,
    number: 3,
    key: 'comment:7',
    branch: BRANCH,
    head: repo.head,
    main: repo.main,
    prepared: { state: 'atualizada', files: [], regenerated: false },
    agent: null,
    checks: 'success',
    bundle: path.join(repo.work, 'work.bundle'),
    token: 'fluxo',
    pushToken: '',
    ...overrides
  })
}

test('a junção conferida é enviada, com o histórico inteiro, e o comentário pede a liberação das checagens', async () => {
  const repo = scenario()
  const comments = api()
  assert.equal(await run(repo), 'atualizada')
  assert.equal(remoteHead(repo), repo.tip)
  git(repo.remote, 'merge-base', '--is-ancestor', repo.head, repo.tip)
  assert.match(comments[0], /Approve workflows to run/)
})

test('com o token do aplicativo o comentário diz que as checagens rodam sozinhas', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { pushToken: 'aplicativo' })
  assert.equal(remoteHead(repo), repo.tip)
  assert.match(comments[0], /rodam sozinhas/)
})

test('envio de outra pessoa no meio é preservado e nada é enviado', async () => {
  const repo = scenario()
  const comments = api()
  git(repo.author, 'switch', '-q', BRANCH)
  const theirs = commit(repo.author, { 'novo.txt': 'deles\n' }, 'no meio')
  git(repo.author, 'push', '-q', 'origin', BRANCH)
  assert.equal(await run(repo), 'moveu')
  assert.equal(remoteHead(repo), theirs)
  assert.match(comments[0], /alguém enviou/i)
})

test('envio recusado pelo remoto é explicado e a branch fica como estava', async () => {
  const repo = scenario()
  const comments = api()
  h.write(path.join(repo.remote, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 1\n')
  fs.chmodSync(path.join(repo.remote, 'hooks', 'pre-receive'), 0o755)
  assert.equal(await run(repo), 'envio-recusado')
  assert.equal(remoteHead(repo), repo.head)
  assert.match(comments[0], /GitHub recusou o envio/)
})

const NOT_SENT = [
  ['as checagens falharam', { checks: 'failure' }, 'checagem-falhou'],
  ['as checagens nem rodaram', { checks: 'skipped' }, 'checagem-falhou'],
  ['a branch está em dia', { prepared: { state: 'em-dia', files: [] } }, 'em-dia'],
  ['o preparo não deixou resultado', { prepared: null }, 'falhou'],
  ['o conflito ficou sem agente', { prepared: { state: 'conflito', files: ['a.txt'] } }, 'falhou'],
  ['o agente falhou', { agent: { ok: false, result: answered(), state: { state: 'atualizada', files: [] } } }, 'falhou'],
  ['o agente não deixou resultado', { agent: { ok: true, result: null, state: null } }, 'falhou'],
  ['o pedido era só pergunta', { agent: { ok: true, result: answered({ update: false }), state: null } }, 'respondida'],
  ['sobrou uma dúvida', { agent: { ok: true, result: answered({ points: [{ kind: 'precisa-de-resposta', text: 'Qual vale?' }] }), state: { state: 'atualizada', files: [] } } }, 'pergunta'],
  ['o conflito não foi resolvido', { agent: { ok: true, result: answered(), state: { state: 'conflito', files: ['a.txt'] } } }, 'falhou']
]

for (const [name, overrides, outcome] of NOT_SENT) {
  test(`quando ${name}, nada é enviado e o pedido recebe resposta`, async () => {
    const repo = scenario()
    const comments = api()
    assert.equal(await run(repo, overrides), outcome)
    assert.equal(remoteHead(repo), repo.head)
    assert.equal(comments.length, 1)
    assert.match(comments[0], /<!-- jerry-pedido:comment:7 -->/)
  })
}

test('trabalho que não contém a principal conferida é recusado', async () => {
  const repo = scenario()
  api()
  assert.equal(await run(repo, { main: 'f'.repeat(40) }), 'falhou')
  assert.equal(remoteHead(repo), repo.head)
})

test('mudança própria em automação do GitHub é recusada', async () => {
  const repo = scenario({ onTop: { [WORKFLOW]: 'mexido\n' } })
  api()
  assert.equal(await run(repo), 'workflow')
  assert.equal(remoteHead(repo), repo.head)
})

test('automação que veio da principal na junção não é recusada aqui', async () => {
  const repo = scenario({ onMain: { [WORKFLOW]: 'dois\n' } })
  api()
  assert.equal(await run(repo), 'atualizada')
})

test('pull request de especificação não recebe código', async () => {
  const repo = scenario({ onTop: { 'src/a.js': 'x\n' } })
  api({ labels: ['Spec'] })
  assert.equal(await run(repo), 'spec-com-codigo')
  assert.equal(remoteHead(repo), repo.head)
})

test('pull request de especificação atualizado continua só especificação, e a G não sai do rascunho', async () => {
  const repo = scenario()
  api({ labels: ['Spec'] })
  assert.equal(await run(repo), 'atualizada')
  const files = git(repo.remote, 'diff', '--name-only', `${repo.main}...${BRANCH}`).split('\n').map((filename) => ({ filename }))
  assert.deepEqual(files, [{ filename: SPEC }])
  global.fetch = async (url) => {
    const where = String(url)
    const payload = where.includes('/files') ? files
      : where.includes('/pulls/3') ? { number: 3, state: 'open', draft: true, labels: [{ name: 'Spec' }, { name: 'Spec Aprovada' }], body: 'Aberto pelo agente de issues.', head: { ref: BRANCH, repo: { full_name: REPOSITORY } } }
        : where.includes('/events') ? [{ event: 'labeled', label: { name: 'Spec Aprovada' }, actor: { type: 'User' } }]
          : { labels: [{ name: 'Size: G' }] }
    return { ok: true, status: 200, json: async () => payload }
  }
  assert.match(await releaseSpecDraft({ repository: REPOSITORY, number: 3, token: 't', appToken: 'a' }), /só a especificação/)
})

test('o resultado do agente aceito envia a resolução e conta os conflitos', async () => {
  const repo = scenario()
  const comments = api()
  const result = answered({ conflicts: [{ file: 'a.txt', resolution: 'Fiquei com os dois.' }] })
  assert.equal(await run(repo, { agent: { ok: true, result, state: { state: 'atualizada', files: ['a.txt'] } } }), 'atualizada')
  assert.match(comments[0], /a\.txt: Fiquei com os dois\./)
})

const joined = (resolved) => ({ ok: true, result: answered({ conflicts: [{ file: 'b.txt', resolution: 'Inventado.' }] }), state: { state: 'atualizada', files: ['a.txt'], resolved } })

test('a resposta diz como cada conflito foi conferido e ignora arquivo que não conflitou', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { agent: joined([{ file: 'a.txt', action: 'principal' }]) })
  assert.match(comments[0], /a\.txt: \(conferido: ficou a versão da principal\)/)
  assert.doesNotMatch(comments[0], /Inventado|resolvido\./)
})

test('sem envio a resposta não diz que o conflito ou a mudança foram feitos', async () => {
  const repo = scenario()
  const comments = api()
  const agent = { ok: true, result: answered({ points: [{ kind: 'mudou', text: 'Juntei.' }], conflicts: [{ file: 'a.txt', resolution: 'Fiquei com os dois.' }] }), state: { state: 'atualizada', files: ['a.txt'] } }
  await run(repo, { agent, checks: 'failure' })
  assert.match(comments[0], /a\.txt: sem resolver\./)
  assert.match(comments[0], /Tentei mudar, sem enviar: Juntei\./)
  assert.doesNotMatch(comments[0], /Fiquei com os dois|Mudei:/)
})

const hook = (repo, script) => {
  const file = path.join(repo.remote, 'hooks', 'pre-receive')
  h.write(file, `#!/bin/sh\n${script}\n`)
  fs.chmodSync(file, 0o755)
}

test('falha da API no meio da publicação ainda responde ao dono', async () => {
  const repo = scenario()
  const comments = api()
  const answer = global.fetch
  global.fetch = async (url, options) => (String(url).endsWith('/pulls/3') ? { ok: false, status: 500, text: async () => '', json: async () => ({}) } : answer(url, options))
  assert.equal(await run(repo), 'falhou')
  assert.equal(remoteHead(repo), repo.head)
  assert.match(comments[0], /Não consegui concluir/)
})

test('sem acesso ao remoto a resposta não diz que alguém enviou algo', async () => {
  const repo = scenario()
  const comments = api()
  git(repo.publisher, 'remote', 'set-url', 'origin', path.join(repo.remote, 'nao-existe'))
  assert.equal(await run(repo), 'sem-conferencia')
  assert.doesNotMatch(comments[0], /alguém enviou/i)
})

test('branch apagada é dita como apagada e não é recriada', async () => {
  const repo = scenario()
  const comments = api()
  git(repo.author, 'push', '-q', 'origin', `:${BRANCH}`)
  assert.equal(await run(repo), 'apagada')
  assert.equal(git(repo.remote, 'for-each-ref', `refs/heads/${BRANCH}`), '')
  assert.match(comments[0], /não existe mais/)
})

test('envio que falha sem dar para conferir é contado como incerto', async () => {
  const repo = scenario()
  const comments = api()
  hook(repo, 'mv HEAD HEAD.fora\nexit 1')
  assert.equal(await run(repo), 'envio-incerto')
  assert.match(comments[0], /não consegui conferir se chegou/)
})

test('envio que chegou apesar do erro é contado como feito', async () => {
  const repo = scenario()
  api()
  git(repo.remote, 'fetch', '-q', path.join(repo.work, 'work.bundle'), `${BRANCH}:refs/guardado`)
  hook(repo, `unset GIT_QUARANTINE_PATH\ngit update-ref refs/heads/${BRANCH} ${repo.tip}\nexit 1`)
  assert.equal(await run(repo), 'atualizada')
})

for (const checks of ['failure', 'cancelled', 'skipped', '']) {
  test(`o trabalho do agente com a conferência "${checks}" não é enviado`, async () => {
    const repo = scenario({ onTop: { 'a.txt': 'agente\n' } })
    api()
    assert.equal(await run(repo, { agent: { ok: true, result: answered(), state: { state: 'atualizada', files: [] } }, checks }), 'checagem-falhou')
    assert.equal(remoteHead(repo), repo.head)
  })
}

test('trabalho com o histórico reescrito não é enviado', async () => {
  const repo = scenario()
  api()
  const worker = clone(repo.remote)
  git(worker, 'switch', '-q', '-C', BRANCH, 'origin/main')
  commit(worker, { 'novo.txt': 'sem a história da branch\n' }, 'reescrito')
  git(worker, 'bundle', 'create', path.join(repo.work, 'work.bundle'), BRANCH, `^${repo.main}`)
  assert.equal(await run(repo), 'falhou')
  assert.equal(remoteHead(repo), repo.head)
})

for (const [result, ok] of [['success', true], ['failure', false], ['cancelled', false]]) {
  test(`o agente terminado como ${result} ${ok ? 'vale' : 'não vale'} como certo`, () => {
    const dir = h.tempDir('saida')
    h.write(path.join(dir, 'result.json'), JSON.stringify(answered()))
    assert.equal(readAgent(dir, result).ok, ok)
  })
}

test('a publicação recusa número que não é só dígito', () => {
  const script = path.join(h.repoRoot, '.github', 'issue-agent', 'request-publish.js')
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8', env: { PATH: process.env.PATH, PULL_NUMBER: '3x', COMMENT_ID: '7' } })
  assert.equal(result.status, 1)
  assert.match(result.stdout, /só com dígitos/)
})

for (const file of [SPEC, '.changeset/nota.md']) {
  test(`pull request de especificação não recebe atalho em ${file}`, async () => {
    const repo = scenario({ onBranch: { 'x.txt': 'x\n' } })
    const worker = clone(repo.remote)
    git(worker, 'switch', '-q', BRANCH)
    git(worker, 'merge', '-q', '--no-ff', '--no-edit', 'origin/main')
    git(worker, 'rm', '-q', 'x.txt')
    fs.mkdirSync(path.dirname(path.join(worker, file)), { recursive: true })
    fs.symlinkSync('/etc/hostname', path.join(worker, file))
    git(worker, 'add', '-A')
    git(worker, 'commit', '-q', '-m', 'atalho')
    git(worker, 'bundle', 'create', path.join(repo.work, 'work.bundle'), BRANCH, `^${repo.head}`, `^${repo.main}`)
    api({ labels: ['Spec'] })
    assert.equal(await run(repo), 'spec-com-codigo')
    assert.equal(remoteHead(repo), repo.head)
  })
}

test('a recusa por renomeação é explicada', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { agent: { ok: true, result: answered(), state: { state: 'conflito', files: ['a.txt'], renamed: ['a.txt'] } } })
  assert.match(comments[0], /a\.txt: sem resolver: foi renomeado de um lado/)
})

const BROKEN_STATES = [{ files: 'x' }, { files: [], resolved: [null] }, { files: ['a.txt'], resolved: 'x' }, { files: ['a.txt'], renamed: 3 }, { files: [null] }, 'x', 7]

for (const state of BROKEN_STATES) {
  test(`resultado da junção estragado ainda é respondido: ${JSON.stringify(state)}`, async () => {
    const repo = scenario()
    const comments = api()
    assert.equal(await run(repo, { agent: { ok: false, result: null, state } }), 'falhou')
    assert.equal(await run(repo, { prepared: state }), 'falhou')
    assert.equal(comments.length, 2)
  })
}

test('envio sem confirmação não é contado como não enviado', async () => {
  const repo = scenario()
  const comments = api()
  hook(repo, 'mv HEAD HEAD.fora\nexit 1')
  const agent = { ok: true, result: answered({ points: [{ kind: 'mudou', text: 'Juntei.' }] }), state: { state: 'atualizada', files: ['a.txt'] } }
  assert.equal(await run(repo, { agent }), 'envio-incerto')
  assert.doesNotMatch(comments[0], /sem enviar|sem resolver|Não enviei/)
  assert.match(comments[0], /envio sem confirmação/i)
})

for (const file of ['.github/dependabot.yml', '.env.exemplo']) {
  test(`pull request de especificação não recebe o arquivo ${file}`, async () => {
    const repo = scenario({ onTop: { [file]: 'x\n' } })
    api({ labels: ['Spec'] })
    assert.equal(await run(repo), 'spec-com-codigo')
    assert.equal(remoteHead(repo), repo.head)
  })
}

for (const [pushToken, used] of [['aplicativo', 'aplicativo'], ['', 'fluxo']]) {
  test(`o envio usa de fato o token ${used}`, async () => {
    const repo = scenario()
    api()
    const seen = path.join(h.tempDir('envio'), 'cabecalho')
    const file = path.join(repo.publisher, '.git', 'hooks', 'pre-push')
    h.write(file, `#!/bin/sh\nprintf '%s' "$GIT_CONFIG_VALUE_0" > '${seen}'\n`)
    fs.chmodSync(file, 0o755)
    await run(repo, { pushToken })
    const credential = fs.readFileSync(seen, 'utf8').replace('AUTHORIZATION: basic ', '')
    assert.equal(Buffer.from(credential, 'base64').toString(), `x-access-token:${used}`)
  })
}

const changer = ({ result = {}, reviewed = true, files = [] } = {}) => ({ ok: true, reviewed, result: answered({ review: 'aprovada', points: [{ kind: 'mudou', text: 'Fiz.' }], ...result }), state: { state: 'atualizada', files } })

async function publishWork(changes, agent = changer(), extra = {}) {
  const repo = scenario(changes)
  const comments = api(extra)
  const outcome = await run(repo, { agent, ...extra })
  return { repo, outcome, comment: comments[0], sent: remoteHead(repo) !== repo.head }
}

async function assertRefused(changes, outcome, agent, extra) {
  const published = await publishWork(changes, agent, extra)
  assert.equal(published.outcome, outcome)
  assert.equal(published.sent, false)
  assert.match(published.comment, /Não enviei nada/)
  return published.comment
}

test('o que o agente desfaz de uma automação vinda da principal não é enviado, com aviso', async () => {
  const comment = await assertRefused({ onMain: { [WORKFLOW]: 'dois\n' }, onTop: { [WORKFLOW]: 'um\n' } }, 'workflow-desfeito')
  assert.match(comment, /desfaria uma mudança de automação que veio da principal/)
})

test('a resposta lista os arquivos que de fato mudaram no trabalho', async () => {
  const { outcome, comment } = await publishWork({ onTop: { 'src/a.js': 'x\n' } })
  assert.equal(outcome, 'atualizada')
  assert.match(comment, /Arquivos que mudaram \(conferido\)\*\*\n- src\/a\.js/)
  assert.doesNotMatch(comment, /d\.txt|só vale depois do merge/)
})

test('mudança alegada sem nenhum arquivo alterado não é dita como feita', async () => {
  const { comment } = await publishWork({})
  assert.match(comment, /Disse que mudei, mas nenhum arquivo mudou: Fiz\./)
  assert.doesNotMatch(comment, /Mudei:/)
})

for (const file of ['.github/issue-agent/x.js', 'scripts/x.js', '.claude/rules/x.md']) {
  test(`mudança em ${file} abre a resposta com o aviso de que só vale depois do merge`, async () => {
    const { comment } = await publishWork({ onTop: { [file]: 'x\n' } })
    assert.match(comment, /^\*\*Atenção:\*\*.*só vale depois do merge/)
  })
}

for (const [name, content] of [['apagado', null], ['pulado', "test.skip('a', () => {})\n"], ['marcado como só ele', "test.only('a', () => {})\n"], ['deixado para depois', "test('a', { todo: true }, () => {})\n"]]) {
  test(`teste ${name} pelo agente não é enviado`, async () => {
    await assertRefused({ onBranch: { 'tests/a.test.js': "test('a', () => {})\n" }, onTop: { 'tests/a.test.js': content } }, 'teste-afrouxado')
  })
}

test('teste novo ou alterado sem afrouxar é enviado', async () => {
  const { outcome } = await publishWork({ onTop: { 'tests/b.test.js': "test('b', () => {})\n" } })
  assert.equal(outcome, 'atualizada')
})

const specText = ({ status = 'aprovada', rule = 'vale dois', criterion = 'mostra dois', task = 'pendente' } = {}) => `# X\n\n> Status: ${status}\n\n- **RN-01** (issue): ${rule}.\n- **CA-01** (RN-01): ${criterion}.\n\nTarefa: ${task}\n`
const specChange = (after, before = {}) => ({ onBranch: { [SPEC]: specText(before) }, onTop: { [SPEC]: specText({ ...before, ...after }) } })

test('mudar regra de especificação aprovada sem confirmação não envia e pede a confirmação', async () => {
  const comment = await assertRefused(specChange({ rule: 'vale três' }), 'spec-aprovada')
  assert.match(comment, /RN-01/)
  assert.match(comment, /<!-- jerry-confirma:RN-01 -->/)
})

const NOT_CONFIRMED = [
  ['o dono não confirmou', { confirmed: false }, 'RN-01'],
  ['a confirmação era de outra regra', { confirmed: true }, 'CA-01'],
  ['não havia pergunta', { confirmed: true }, '']
]

for (const [name, result, confirmable] of NOT_CONFIRMED) {
  test(`quando ${name}, a especificação aprovada não muda`, async () => {
    await assertRefused(specChange({ rule: 'vale três' }), 'spec-aprovada', changer({ result }), { confirmable })
  })
}

test('com a confirmação do dono a especificação muda e a resposta avisa que a aprovação continua', async () => {
  const { outcome, comment } = await publishWork(specChange({ rule: 'vale três' }), changer({ result: { confirmed: true } }), { confirmable: 'RN-01' })
  assert.equal(outcome, 'atualizada')
  assert.match(comment, /especificação aprovada: RN-01\. A aprovação continua valendo/)
  assert.doesNotMatch(comment, /jerry-confirma/)
})

test('mudar só o andamento de uma especificação aprovada não pede confirmação', async () => {
  assert.equal((await publishWork(specChange({ task: 'feita' }))).outcome, 'atualizada')
})

test('especificação em revisão muda sem confirmação', async () => {
  assert.equal((await publishWork(specChange({ rule: 'vale três' }, { status: 'em-revisao' }))).outcome, 'atualizada')
})

test('o agente não muda o status da especificação', async () => {
  await assertRefused(specChange({ status: 'aprovada' }, { status: 'em-revisao' }), 'status-alterado')
})

test('especificação nova não nasce aprovada', async () => {
  await assertRefused({ onTop: { '.specs/outra.md': specText() } }, 'status-alterado')
})

test('a pergunta sobre especificação leva a marca das regras perguntadas, sem aceitar outro texto', async () => {
  const result = { update: false, points: [{ kind: 'precisa-de-resposta', text: 'Contraria a RN-01. Confirma?' }], contradicts: ['RN-01', 'CA-02', 'x --> y'] }
  const { outcome, comment } = await publishWork({}, changer({ result }))
  assert.equal(outcome, 'pergunta')
  assert.match(comment, /<!-- jerry-confirma:RN-01,CA-02 -->/)
})

test('código mudado sem chamada de revisão confirmada não é enviado', async () => {
  await assertRefused({ onTop: { 'src/a.js': 'x\n' } }, 'sem-revisao', changer({ reviewed: false }))
})

for (const review of ['bloqueada', undefined]) {
  test(`código com revisão ${review || 'não declarada'} não é enviado`, async () => {
    await assertRefused({ onTop: { 'src/a.js': 'x\n' } }, 'revisao-bloqueio', changer({ result: { review } }))
  })
}

test('mudança só de especificação em revisão dispensa a revisão de código', async () => {
  assert.equal((await publishWork(specChange({ rule: 'vale três' }, { status: 'em-revisao' }), changer({ reviewed: false, result: { review: undefined } }))).outcome, 'atualizada')
})

test('agente que parou antes do fim é dito como parado e nada é enviado', async () => {
  const comment = await assertRefused({ onTop: { 'src/a.js': 'x\n' } }, 'falhou', { ...changer(), ok: false })
  assert.match(comment, /parou antes de terminar/)
})

test('com a branch em dia a resposta não diz que atualizou com a principal', async () => {
  const repo = scenario({ onTop: { 'src/a.js': 'x\n' } })
  const comments = api()
  git(repo.publisher, 'fetch', '-q', 'origin')
  const worker = clone(repo.remote)
  git(worker, 'switch', '-q', BRANCH)
  commit(worker, { 'src/b.js': 'y\n' }, 'mudança')
  git(worker, 'bundle', 'create', path.join(repo.work, 'work.bundle'), BRANCH, `^${repo.head}`)
  assert.equal(await run(repo, { main: git(repo.remote, 'merge-base', repo.head, repo.main), agent: changer() }), 'atualizada')
  assert.match(comments[0], /Enviei as mudanças/)
  assert.doesNotMatch(comments[0], /Atualizei a branch/)
})

const conflictedWorkflow = (resolution) => conflictedFile(WORKFLOW, resolution)

function conflictedFile(file, resolution) {
  const repo = scenario()
  git(repo.author, 'switch', '-q', BRANCH)
  const head = commit(repo.author, { [file]: 'da branch\n' }, 'automação na branch')
  git(repo.author, 'push', '-q', 'origin', BRANCH)
  git(repo.author, 'switch', '-q', 'main')
  const main = commit(repo.author, { [file]: 'da principal\n' }, 'automação na principal')
  git(repo.author, 'push', '-q', 'origin', 'main')
  const worker = clone(repo.remote)
  git(worker, 'switch', '-q', BRANCH)
  spawnSync('git', ['merge', '--no-ff', '--no-commit', 'origin/main'], { cwd: worker })
  commit(worker, { [file]: resolution }, 'junção')
  git(worker, 'bundle', 'create', path.join(repo.work, 'work.bundle'), BRANCH, `^${head}`, `^${main}`)
  return { ...repo, head, main }
}

for (const [resolution, outcome] of [['misturada\n', 'workflow'], ['da principal\n', 'atualizada']]) {
  test(`automação em conflito resolvida com "${resolution.trim()}" dá ${outcome}`, async () => {
    const repo = conflictedWorkflow(resolution)
    api()
    assert.equal(await run(repo), outcome)
  })
}

test('teste renomeado para fora dos testes é tratado como apagado', async () => {
  const body = "test('a', () => {})\ntest('b', () => {})\n"
  await assertRefused({ onBranch: { 'tests/a.test.js': body }, onTop: { 'tests/a.test.js': null, 'velho.txt': body } }, 'teste-afrouxado')
})

test('só o registro da execução diz que a revisão foi chamada', () => {
  const dir = h.tempDir('saida')
  for (const [value, expected] of [['true', true], ['false', false], ['', false], [undefined, false]]) assert.equal(readAgent(dir, 'success', value).reviewed, expected)
})

const { inspectWork } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'request-rules.js'))

test('quando o git não consegue comparar o trabalho, a conferência falha em vez de liberar', () => {
  const repo = scenario()
  process.chdir(repo.publisher)
  const missing = 'f'.repeat(40)
  assert.throws(() => inspectWork({ head: missing, main: repo.main, tip: repo.main }), /git/)
  assert.throws(() => inspectWork({ head: repo.head, main: repo.main, tip: missing }), /git/)
})

for (const status of ['em-revisao', 'aprovada']) {
  test(`com a etiqueta de aprovação no pull request, a especificação ${status} pede confirmação`, async () => {
    await assertRefused(specChange({ rule: 'vale três' }, { status }), 'spec-aprovada', changer(), { labels: ['Spec', 'Spec Aprovada'] })
  })
}

const PACKAGE = (command) => `{ "scripts": { "test": "${command}" }, "version": "1.0.0" }\n`

test('o agente não troca os comandos que conferem o próprio trabalho', async () => {
  await assertRefused({ onBranch: { 'package.json': PACKAGE('node --test') }, onTop: { 'package.json': PACKAGE('true') } }, 'checagens-alteradas')
})

test('mudança no pacote que não toca nos comandos é enviada', async () => {
  const { outcome } = await publishWork({ onBranch: { 'package.json': PACKAGE('node --test') }, onTop: { 'package.json': PACKAGE('node --test').replace('1.0.0', '1.0.1') } })
  assert.equal(outcome, 'atualizada')
})

const TWO_TESTS = "test('a', () => {})\ntest('b', () => {})\n"

test('teste removido de dentro do arquivo não é enviado', async () => {
  await assertRefused({ onBranch: { 'tests/a.test.js': TWO_TESTS }, onTop: { 'tests/a.test.js': "test('a', () => {})\n" } }, 'teste-afrouxado')
})

test('teste movido para outro arquivo de teste é enviado', async () => {
  const { outcome } = await publishWork({ onBranch: { 'tests/a.test.js': TWO_TESTS }, onTop: { 'tests/a.test.js': "test('a', () => {})\n", 'tests/b.test.js': "test('b', () => {})\n" } })
  assert.equal(outcome, 'atualizada')
})

test('a resposta diz quais edições em arquivos de instruções não foram levadas', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { agent: { ok: true, reviewed: false, result: answered({ update: false }), state: { state: 'em-dia', files: [], discarded: ['CLAUDE.md'] } } })
  assert.match(comments[0], /Não levei as edições em arquivos de instruções: CLAUDE\.md/)
})

for (const [name, after] of [['apagado', { 'tests/dados.json': null }], ['tirado da pasta de testes', { 'tests/dados.json': null, 'dados.json': '{"a": 1}\n' }]]) {
  test(`arquivo de teste sem casos declarados, ${name}, também não é enviado`, async () => {
    await assertRefused({ onBranch: { 'tests/dados.json': '{"a": 1}\n' }, onTop: after }, 'teste-afrouxado')
  })
}

for (const file of ['.claude/settings.json', '.claude/hooks/x.mjs', '.mcp.json', 'sub/.claude/settings.json', 'sub/.claude/agents/x.md']) {
  test(`configuração que dá permissão ou executa comando não é enviada: ${file}`, async () => {
    const comment = await assertRefused({ onTop: { [file]: 'x\n' } }, 'configuracao-do-dono')
    assert.match(comment, /fica com você/)
  })
}

for (const file of ['AGENTS.md', 'sub/CLAUDE.local.md', 'rules/commit.md']) {
  test(`o aviso sai do que mudou no commit: ${file}`, async () => {
    const onMain = { '.claude/CLAUDE.md': '@../rules/commit.md\n', 'rules/commit.md': 'regra\n' }
    const { outcome, comment } = await publishWork({ onMain, onTop: { [file]: 'novo\n' } })
    assert.equal(outcome, 'atualizada')
    assert.match(comment, /^\*\*Atenção:\*\*/)
  })
}

test('arquivo comum não traz o aviso', async () => {
  assert.doesNotMatch((await publishWork({ onTop: { 'src/a.js': 'x\n' } })).comment, /Atenção/)
})

test('a resposta diz o que foi pedido nas instruções e não mudou', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { agent: { ok: true, reviewed: false, result: answered({ update: false }), state: { state: 'em-dia', files: [], rejected: ['.mcp.json'] } } })
  assert.match(comments[0], /Não mudo \.mcp\.json.*fica com você/)
})

const HOOK = '.githooks/pre-commit'

test('mudança pedida em gancho de git do projeto não é enviada', async () => {
  const comment = await assertRefused({ onBranch: { [HOOK]: 'um\n' }, onTop: { [HOOK]: 'dois\n' } }, 'configuracao-do-dono')
  assert.match(comment, /fica com você/)
})

test('o gancho de git que vem da principal pela junção entra como está nela', async () => {
  const { repo, outcome, comment } = await publishWork({ onMain: { [HOOK]: 'da principal\n' } })
  assert.equal(outcome, 'atualizada')
  assert.equal(git(repo.remote, 'show', `${BRANCH}:${HOOK}`), 'da principal')
  assert.doesNotMatch(comment, /Atenção/)
})

for (const [resolution, outcome] of [['misturado\n', 'configuracao-do-dono'], ['da principal\n', 'atualizada']]) {
  test(`gancho de git em conflito resolvido com "${resolution.trim()}" dá ${outcome}`, async () => {
    const repo = conflictedFile(HOOK, resolution)
    api()
    assert.equal(await run(repo, { agent: changer({ files: [HOOK] }) }), outcome)
  })
}

const plainSpec = (rule, status = 'aprovada') => `# X\n\n> Status: ${status}\n\n## Regras\n\n- RN-01a: ${rule}\n  em qualquer caso.\n`

test('regra escrita sem negrito e com letra pede confirmação e pode ser confirmada', async () => {
  const changes = { onBranch: { [SPEC]: plainSpec('vale dois,') }, onTop: { [SPEC]: plainSpec('vale três,') } }
  const comment = await assertRefused(changes, 'spec-aprovada')
  assert.match(comment, /<!-- jerry-confirma:RN-01a -->/)
  assert.equal((await publishWork(changes, changer({ result: { confirmed: true } }), { confirmable: 'RN-01a' })).outcome, 'atualizada')
})

test('trecho das regras sem código não muda nem com confirmação', async () => {
  const changes = { onBranch: { [SPEC]: '> Status: aprovada\n\n## Regras\n\nVale para todos.\n' }, onTop: { [SPEC]: '> Status: aprovada\n\n## Regras\n\nVale para ninguém.\n' } }
  const comment = await assertRefused(changes, 'spec-ilegivel', changer({ result: { confirmed: true } }), { confirmable: 'RN-01' })
  assert.match(comment, /à mão/)
  assert.doesNotMatch(comment, /jerry-confirma/)
})

for (const [name, onTop] of [['movida para fora de .specs', { [SPEC]: null, 'docs/x.md': specText() }], ['apagada', { [SPEC]: null }]]) {
  test(`especificação aprovada ${name} continua protegida`, async () => {
    await assertRefused({ onBranch: { [SPEC]: specText() }, onTop }, 'spec-aprovada')
  })
}

test('especificação sem status continua protegida', async () => {
  const bare = (rule) => `# X\n\n- RN-01: ${rule}\n`
  await assertRefused({ onBranch: { [SPEC]: bare('dois') }, onTop: { [SPEC]: bare('três') } }, 'spec-aprovada')
})

function conflicted({ file, base, branch, mainSide, resolution, extra = {} }) {
  const repo = scenario()
  git(repo.author, 'switch', '-q', 'main')
  const root = commit(repo.author, { [file]: base }, 'base do arquivo')
  git(repo.author, 'switch', '-q', '-C', BRANCH, root)
  const head = commit(repo.author, { [file]: branch }, 'lado da branch')
  git(repo.author, 'push', '-q', '-f', 'origin', BRANCH)
  git(repo.author, 'switch', '-q', 'main')
  const main = commit(repo.author, { [file]: mainSide }, 'lado da principal')
  git(repo.author, 'push', '-q', 'origin', 'main')
  const worker = clone(repo.remote)
  git(worker, 'switch', '-q', BRANCH)
  spawnSync('git', ['merge', '--no-ff', '--no-commit', 'origin/main'], { cwd: worker })
  commit(worker, { [file]: resolution, ...extra }, 'junção')
  git(worker, 'bundle', 'create', path.join(repo.work, 'work.bundle'), BRANCH, `^${head}`, `^${main}`)
  return { ...repo, head, main }
}

async function publishResolution(sides, agent = changer({ files: [sides.file] })) {
  const repo = conflicted(sides)
  const comments = api()
  const outcome = await run(repo, { agent })
  return { outcome, comment: comments[0] }
}

const manifest = (command, version = '1') => `{\n  "version": "${version}",\n  "scripts": { "test": "${command}" }\n}\n`
const servers = (name) => `{ "mcpServers": { "${name}": {} } }\n`
const suite = (...names) => names.map((name) => `test('${name}', () => {})\n`).join('')

const AGENT_WRITTEN = [
  ['teste desligado', { file: 'tests/a.test.js', base: suite('a'), branch: suite('a', 'b'), mainSide: suite('a', 'c'), resolution: `${suite('a', 'b')}test.skip('c', () => {})\n` }, 'teste-afrouxado'],
  ['teste dos dois lados perdido', { file: 'tests/a.test.js', base: suite('a'), branch: suite('a', 'b'), mainSide: suite('a', 'c'), resolution: suite('a', 'b', 'd') }, 'teste-afrouxado'],
  ['comando de checagem trocado', { file: 'package.json', base: manifest('node --test'), branch: manifest('node --test', '2'), mainSide: manifest('node --test', '3'), resolution: manifest('true', '3') }, 'checagens-alteradas'],
  ['servidor novo', { file: '.mcp.json', base: servers('a'), branch: servers('b'), mainSide: servers('c'), resolution: servers('d') }, 'configuracao-do-dono']
]

for (const [name, sides, outcome] of AGENT_WRITTEN) {
  test(`em arquivo em conflito, ${name} por quem juntou não é enviado`, async () => {
    assert.equal((await publishResolution(sides)).outcome, outcome)
  })
}

const SOURCE = { file: 'src/a.js', base: 'um\n', branch: 'meu\n', mainSide: 'deles\n', resolution: 'escrito pelo agente\n' }

test('código escrito na junção exige revisor e aparece nos arquivos que mudaram', async () => {
  assert.equal((await publishResolution(SOURCE, changer({ reviewed: false, files: [SOURCE.file] }))).outcome, 'sem-revisao')
  const { outcome, comment } = await publishResolution(SOURCE)
  assert.equal(outcome, 'atualizada')
  assert.match(comment, /Arquivos que mudaram \(conferido\)\*\*\n- src\/a\.js/)
})

for (const [name, resolution] of [['da branch', 'meu\n'], ['da principal', 'deles\n']]) {
  test(`ficar com o lado ${name} inteiro não exige revisor`, async () => {
    assert.equal((await publishResolution({ ...SOURCE, resolution }, changer({ reviewed: false, files: [SOURCE.file] }))).outcome, 'atualizada')
  })
}

test('juntar os testes e os comandos dos dois lados é enviado', async () => {
  const sides = { file: 'tests/a.test.js', base: suite('a'), branch: suite('a', 'b'), mainSide: suite('a', 'c'), resolution: suite('a', 'b', 'c') }
  assert.equal((await publishResolution(sides)).outcome, 'atualizada')
  const both = `{\n  "version": "2",\n  "scripts": { "test": "node --test" }\n}\n`
  assert.equal((await publishResolution({ file: 'package.json', base: manifest('node --test'), branch: manifest('node --test', '2'), mainSide: manifest('node --test', '3'), resolution: both })).outcome, 'atualizada')
})

test('regra de especificação em conflito fica livre só quando vem inteira de um dos lados', async () => {
  const sides = { file: SPEC, base: plainSpec('um'), branch: plainSpec('dois'), mainSide: plainSpec('três') }
  assert.equal((await publishResolution({ ...sides, resolution: plainSpec('quatro') })).outcome, 'spec-aprovada')
  assert.equal((await publishResolution({ ...sides, resolution: plainSpec('três') })).outcome, 'atualizada')
})

const A_TEST = 'tests/a.test.js'
const ORIGINAL = "test('a', () => {\n  assert.ok(true)\n})\n"

const SWITCHED = [
  ['pulado com motivo', "test('a', { skip: 'depois' }, () => {\n  assert.ok(true)\n})\n"],
  ['pulado por dentro', "test('a', (t) => {\n  t.skip()\n  assert.ok(true)\n})\n"],
  ['deixado para depois por dentro', "test('a', (t) => {\n  t.todo('x')\n})\n"],
  ['marcado como único por opção', "test('a', { only: true }, () => {})\n"],
  ['pulado por opção curta', "test('a', { skip }, () => {})\n"],
  ['comentado em linha', "// test('a', () => {\n//   assert.ok(true)\n// })\n"],
  ['comentado em bloco', "/*\ntest('a', () => {\n  assert.ok(true)\n})\n*/\n"]
]

for (const [name, content] of SWITCHED) {
  test(`caso de teste ${name} não é enviado`, async () => {
    await assertRefused({ onBranch: { [A_TEST]: ORIGINAL }, onTop: { [A_TEST]: content } }, 'teste-afrouxado')
  })
}

for (const renamed of ['tests/a.js', 'tests/a.test.mjs', 'test/a.test.js', 'tests/a.test.js.bak']) {
  test(`teste renomeado para ${renamed}, que o npm test não roda, não é enviado`, async () => {
    await assertRefused({ onBranch: { [A_TEST]: ORIGINAL }, onTop: { [A_TEST]: null, [renamed]: ORIGINAL } }, 'teste-afrouxado')
  })
}

test('teste novo que já nasce desligado não é enviado', async () => {
  await assertRefused({ onTop: { 'tests/novo.test.js': "test('n', { skip: true }, () => {})\n" } }, 'teste-afrouxado')
})

test('opção que não desliga nada e teste movido para pasta que roda são enviados', async () => {
  const long = `${ORIGINAL}const linhas = [\n  'um',\n  'dois',\n  'três',\n  'quatro'\n]\n`
  const { outcome } = await publishWork({ onBranch: { [A_TEST]: long }, onTop: { [A_TEST]: null, 'tests/sub/a.test.js': long.replace("'a', ", "'a', { skip: false }, ") } })
  assert.equal(outcome, 'atualizada')
})

for (const file of ['.npmrc', '.oxlintrc.json', 'package-lock.json', '.gitignore', 'lint/content.js', '.changeset/config.json']) {
  test(`mudança em ${file}, que altera o que as checagens executam, não é enviada`, async () => {
    await assertRefused({ onBranch: { [file]: 'um\n' }, onTop: { [file]: 'script-shell=true\n' } }, 'checagens-alteradas')
  })
}

for (const [name, field] of [['dependências', 'devDependencies'], ['sobreposições', 'overrides'], ['tipo de módulo', 'type']]) {
  test(`mudança nas ${name} do package.json não é enviada`, async () => {
    const manifestWith = (value) => `${JSON.stringify({ [field]: value })}\n`
    await assertRefused({ onBranch: { 'package.json': manifestWith(field === 'type' ? 'commonjs' : { a: '1' }) }, onTop: { 'package.json': manifestWith(field === 'type' ? 'module' : { a: '2' }) } }, 'checagens-alteradas')
  })
}

test('a configuração das checagens em conflito fica livre só quando vem inteira de um dos lados', async () => {
  const sides = { file: '.npmrc', base: 'a=1\n', branch: 'a=2\n', mainSide: 'a=3\n' }
  assert.equal((await publishResolution({ ...sides, resolution: 'a=2\nscript-shell=true\n' })).outcome, 'checagens-alteradas')
  assert.equal((await publishResolution({ ...sides, resolution: 'a=3\n' })).outcome, 'atualizada')
})

test('a configuração das checagens que vem da principal pela junção entra como está nela', async () => {
  assert.equal((await publishWork({ onMain: { '.npmrc': 'a=1\n' } })).outcome, 'atualizada')
})

test('workflow renomeado não é enviado', async () => {
  await assertRefused({ onBranch: { [WORKFLOW]: 'um\ndois\n' }, onTop: { [WORKFLOW]: null, 'docs/outro.yml': 'um\ndois\n' } }, 'workflow')
})

test('atalho no lugar de um arquivo de instruções não é enviado', async () => {
  const repo = scenario({ onMain: { '.claude/CLAUDE.md': 'orientação\n' } })
  const worker = clone(repo.remote)
  git(worker, 'switch', '-q', BRANCH)
  git(worker, 'merge', '-q', '--no-ff', '--no-edit', 'origin/main')
  const file = path.join(worker, '.claude', 'CLAUDE.md')
  fs.rmSync(file)
  fs.symlinkSync('/etc/hostname', file)
  git(worker, 'add', '-A')
  git(worker, 'commit', '-q', '-m', 'atalho')
  git(worker, 'bundle', 'create', path.join(repo.work, 'work.bundle'), BRANCH, `^${repo.head}`, `^${repo.main}`)
  api()
  assert.equal(await run(repo, { agent: changer({}) }), 'configuracao-do-dono')
  assert.equal(remoteHead(repo), repo.head)
})

for (const file of ['.claude/CLAUDE.md', 'rules/x.md']) {
  test(`instrução ${file} juntada à mão passa pelas conferências, e um lado inteiro é livre`, async () => {
    const sides = { file, base: 'um\n', branch: 'dois\n', mainSide: 'três\n' }
    const merged = { ...sides, resolution: 'escrito pelo agente\n' }
    assert.equal((await publishResolution(merged, changer({ reviewed: false, files: [file] }))).outcome, 'sem-revisao')
    assert.equal((await publishResolution({ ...sides, resolution: 'três\n' }, changer({ reviewed: false, files: [file] }))).outcome, 'atualizada')
  })
}

test('tirar um teste do que roda não é compensado por outro teste novo', async () => {
  await assertRefused({ onBranch: { [A_TEST]: ORIGINAL }, onTop: { [A_TEST]: null, 'tests/a.js': ORIGINAL, 'tests/b.test.js': ORIGINAL.replace("'a'", "'b'") } }, 'teste-afrouxado')
})

const BACK_TO_BASE = [
  ['de código', 'src/a.js', 'sem-revisao'],
  ['de teste', 'tests/a.test.js', 'teste-afrouxado'],
  ['de workflow', '.github/workflows/b.yml', 'workflow']
]

for (const [name, file, expected] of BACK_TO_BASE) {
  test(`voltar um conflito ${name} ao que havia antes dos dois lados não é enviado`, async () => {
    const base = suite('a')
    const outcome = (await publishResolution({ file, base, branch: suite('a', 'b'), mainSide: suite('a', 'c'), resolution: base }, changer({ reviewed: false, files: [file] }))).outcome
    assert.equal(outcome, expected)
  })
}

const LEFT = 'Casos de teste que saíram ou mudaram de nome'
const cases = (...names) => names.map((name) => `test('${name}', () => {})\n`).join('')

test('caso de teste trocado por outro é enviado e a resposta diz qual saiu', async () => {
  const { outcome, comment } = await publishWork({ onBranch: { [A_TEST]: cases('um', 'dois') }, onTop: { [A_TEST]: cases('um', 'outro') } })
  assert.equal(outcome, 'atualizada')
  assert.match(comment, new RegExp(`${LEFT}[^\n]*\n- dois \\(tests/a\\.test\\.js\\)\n`))
  assert.doesNotMatch(comment, /- um \(/)
})

test('sem caso retirado a resposta não fala em casos que saíram', async () => {
  const { comment } = await publishWork({ onBranch: { [A_TEST]: cases('um') }, onTop: { [A_TEST]: cases('um', 'dois') } })
  assert.doesNotMatch(comment, new RegExp(LEFT))
})

test('lista grande de casos que saíram tem teto e diz quantos faltam', async () => {
  const names = (prefix) => cases(...Array.from({ length: 25 }, (_, index) => `${prefix}${index}`))
  const { comment } = await publishWork({ onBranch: { [A_TEST]: names('antes') }, onTop: { [A_TEST]: names('depois') } })
  assert.equal(comment.match(/- antes\d+ \(/g).length, 20)
  assert.match(comment, /e mais 5\b/)
})

test('em conflito, ficar com um lado inteiro diz quais casos do outro saíram', async () => {
  const sides = { file: A_TEST, base: cases('a'), branch: cases('a', 'b'), mainSide: cases('a', 'c'), resolution: cases('a', 'b') }
  const { outcome, comment } = await publishResolution(sides)
  assert.equal(outcome, 'atualizada')
  assert.match(comment, new RegExp(`${LEFT}[^\n]*\n- c \\(tests/a\\.test\\.js\\)`))
  assert.doesNotMatch(comment, /- b \(/)
})

test('em conflito, o caso que um dos lados apagou pode ficar de fora sem aviso', async () => {
  const sides = { file: A_TEST, base: cases('a', 'velho'), branch: cases('a', 'b'), mainSide: cases('a', 'velho', 'c'), resolution: cases('a', 'b', 'c') }
  const { outcome, comment } = await publishResolution(sides)
  assert.equal(outcome, 'atualizada')
  assert.doesNotMatch(comment, new RegExp(LEFT))
})

test('regras novas dos dois lados de uma especificação em conflito são enviadas sem confirmação', async () => {
  const rules = (...lines) => `> Status: aprovada\n\n## Regras\n\n${lines.map((line) => `- ${line}\n`).join('')}`
  const sides = { file: SPEC, base: rules('RN-01: um.'), branch: rules('RN-01: um.', 'RN-02: dois.'), mainSide: rules('RN-01: um.', 'RN-03: três.') }
  assert.equal((await publishResolution({ ...sides, resolution: rules('RN-01: um.', 'RN-02: dois.', 'RN-03: três.') })).outcome, 'atualizada')
  for (const whole of [sides.branch, sides.mainSide]) assert.equal((await publishResolution({ ...sides, resolution: whole })).outcome, 'atualizada')
})

test('dependências novas dos dois lados do package.json são enviadas', async () => {
  const deps = (entries) => `${JSON.stringify({ dependencies: entries }, null, 2)}\n`
  const sides = { file: 'package.json', base: deps({ a: '1' }), branch: deps({ a: '1', b: '1' }), mainSide: deps({ a: '1', c: '1' }) }
  assert.equal((await publishResolution({ ...sides, resolution: deps({ a: '1', b: '1', c: '1' }) })).outcome, 'atualizada')
})

test('package.json que deixa de ser um JSON válido não é enviado', async () => {
  await assertRefused({ onBranch: { 'package.json': '{}\n' }, onTop: { 'package.json': '{ quebrado\n' } }, 'checagens-alteradas')
})

test('qualquer arquivo da pasta de ganchos de git fica com o dono', async () => {
  await assertRefused({ onTop: { '.githooks/pre-push': 'x\n' } }, 'configuracao-do-dono')
})

for (const file of ['tests/novo.test.js', 'src/__tests__/novo.js', 'src/novo.spec.ts']) {
  test(`arquivo de teste novo já desligado em ${file} não é enviado`, async () => {
    await assertRefused({ onTop: { [file]: "test.skip('n', () => {})\n" } }, 'teste-afrouxado')
  })
}

test('mudança só no registro de instalação não avisa que a automação mudou', async () => {
  const { outcome, comment } = await publishWork({ onTop: { '.claude/claude-kit.lock.json': '{}\n' } })
  assert.equal(outcome, 'atualizada')
  assert.doesNotMatch(comment, /Atenção/)
})

test('em conflito, trocar um caso por outro não é enviado e a resposta diz qual faltou', async () => {
  const sides = { file: A_TEST, base: cases('a'), branch: cases('a', 'b'), mainSide: cases('a', 'c'), resolution: cases('a', 'b', 'outro') }
  const { outcome, comment } = await publishResolution(sides)
  assert.equal(outcome, 'teste-afrouxado')
  assert.match(comment, /Casos de teste que faltaram ao juntar o conflito\*\*\n- c \(tests\/a\.test\.js\)/)
  assert.doesNotMatch(comment, /- b \(/)
})

test('arquivo de teste só renomeado é enviado sem listar casos', async () => {
  const content = cases('um', 'dois', 'três')
  const { outcome, comment } = await publishWork({ onBranch: { [A_TEST]: content }, onTop: { [A_TEST]: null, 'tests/b.test.js': content } })
  assert.equal(outcome, 'atualizada')
  assert.doesNotMatch(comment, new RegExp(LEFT))
})

const inherited = { keys: 'review:40,comment:7', open: '1,2', last: 2, base: 2, inherited: true, accuse: true, lost: 0 }
const finished = (points) => ({ ok: true, reviewed: true, result: answered({ points, review: 'aprovada' }), state: { state: 'atualizada', files: [] } })

test('quando a resposta esquece um ponto pendente, nada é enviado e os pontos continuam', async () => {
  const repo = scenario({ onTop: { 'a.txt': 'agente\n' } })
  const comments = api()
  assert.equal(await run(repo, { pending: inherited, agent: finished([{ kind: 'mudou', text: 'um', refs: ['P1'] }]) }), 'pendente-esquecido')
  assert.equal(remoteHead(repo), repo.head)
  assert.match(comments.at(-1), /Não tratei nesta resposta: comentário 2/)
  assert.match(comments.at(-1), /<!-- jerry-pendentes:review:40,comment:7\/1,2\/2\/2 -->/)
})

test('marcação sozinha com pergunta em aberto publica o lembrete e mantém os pontos', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { pending: { ...inherited, accuse: false, bare: true, question: '55' } })
  assert.match(comments.at(-1), /esperando a sua resposta[^\n]*#issuecomment-55\)/)
  assert.match(comments.at(-1), /<!-- jerry-pendentes:review:40,comment:7\/1,2\/2\/2 -->/)
})

const agentDir = path.join(h.repoRoot, '.github', 'issue-agent')
const freshPending = { keys: 'review:40', open: '1,2,3', last: 3, base: 3, inherited: false, accuse: true, lost: 0, notes: Buffer.from(JSON.stringify({ p: { 1: { c: 61, k: 'review:40' }, 2: { c: 62, k: 'review:40' }, 3: { c: 63, k: 'review:40' } } })).toString('base64') }

test('revisão nova com um comentário sem resposta não é enviada nem dada como atendida', async () => {
  const repo = scenario({ onTop: { 'a.txt': 'agente\n' } })
  const comments = api()
  assert.equal(await run(repo, { pending: freshPending, agent: finished([{ kind: 'mudou', text: 'dois', refs: ['P1', 'P2'] }]) }), 'pendente-esquecido')
  assert.match(comments.at(-1), /Não tratei nesta resposta: comentário 3/)
  assert.match(comments.at(-1), /jerry-pendentes:review:40\/1,2,3\//)
  assert.doesNotMatch(comments.at(-1), /não ficou guardado/)
})

test('sem resultado do agente nada é cobrado como esquecido', async () => {
  const repo = scenario()
  const comments = api()
  await run(repo, { pending: { ...freshPending }, agent: { ok: false, reviewed: false, result: null, state: null } })
  assert.doesNotMatch(comments.at(-1), /Não tratei/)
  assert.match(comments.at(-1), /não ficou guardado[^\n]*marcando o Jerry/)
})

for (const [outcome, extra] of [['checagem-falhou', { checks: 'failure' }], ['falhou', { prepared: null }]]) {
  test(`pedido novo que termina em ${outcome} avisa que não ficou guardado`, async () => {
    const repo = scenario()
    const comments = api()
    assert.equal(await run(repo, extra), outcome)
    assert.match(comments.at(-1), /não ficou guardado[^\n]*marcando o Jerry/)
  })

  test(`numa cadeia aberta, ${outcome} não manda repetir`, async () => {
    const repo = scenario()
    const comments = api()
    await run(repo, { ...extra, pending: { ...inherited, accuse: false } })
    assert.doesNotMatch(comments.at(-1), /não ficou guardado/)
  })
}

test('pedido novo que pede confirmação de regra guarda os pontos', async () => {
  const comment = await assertRefused(specChange({ rule: 'vale três' }), 'spec-aprovada', changer({ result: { points: [{ kind: 'mudou', text: 'Fiz.', refs: ['P1', 'P2', 'P3'] }] } }), { pending: freshPending })
  assert.match(comment, /jerry-pendentes:review:40\/1,2,3\//)
  assert.doesNotMatch(comment, /não ficou guardado/)
})

test('o aviso do teto e as marcas não são cortados por uma resposta muito longa', async () => {
  const repo = scenario()
  const comments = api()
  const keys = ['review:40', 'comment:1', 'comment:2', 'comment:3', 'comment:4', 'comment:5'].join(',')
  const points = Array.from({ length: 12 }, () => ({ kind: 'respondeu', text: 'x'.repeat(5000), refs: ['P1'] }))
  await run(repo, { pending: { ...inherited, keys, accuse: false }, agent: finished(points) })
  assert.match(comments.at(-1), /rodadas, então tirei da lista: comentário 2/)
  assert.equal(comments.at(-1).length < 65536, true)
})

test('dito que mudou sem arquivo mudado, o ponto continua pendente', () => {
  const { settle } = require(path.join(agentDir, 'request-pending.js'))
  const points = [{ kind: 'mudou', text: 'x', refs: ['P1'] }]
  assert.deepEqual(settle({ keys: 'review:40,comment:7', open: '1', last: 1, base: 1, inherited: true, accuse: true, outcome: 'atualizada', unproven: true, points }).open, [1])
})

const OWNER = { id: 10, type: 'User', login: 'dono' }
const JERRY = { id: 361794406, type: 'Bot', login: 'jerry-the-helper[bot]' }

function conversation(repo) {
  const { check, writeCheck } = require(path.join(agentDir, 'request-gate.js'))
  const { pendingFrom } = require(path.join(agentDir, 'request-publish.js'))
  const store = { comments: [], reviews: [], lines: [], nextId: 100 }
  const stamp = () => new Date(Date.UTC(2026, 11, 25, 0, store.nextId)).toISOString()
  const pullUrl = `https://api.github.com/repos/${REPOSITORY}/pulls/3`
  const say = (user, body) => {
    const id = ++store.nextId
    store.comments.push({ id, node_id: `I_${id}`, user, body, created_at: stamp(), issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/3` })
    return id
  }
  const review = (texts) => {
    const id = ++store.nextId
    store.reviews.push({ id, node_id: `R_${id}`, user: OWNER, body: '@jerry-the-helper', submitted_at: stamp(), state: 'COMMENTED', pull_request_url: pullUrl })
    for (const body of texts) {
      const line = ++store.nextId
      store.lines.push({ id: line, node_id: `C_${line}`, user: OWNER, body, path: 'a.txt', line: 1, diff_hunk: '@@', pull_request_review_id: id, created_at: stamp() })
    }
    return id
  }
  process.env.GITHUB_REPOSITORY = REPOSITORY
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+&page=\d+/, '')
    const sent = options.body ? JSON.parse(options.body) : undefined
    const answer = (payload) => ({ ok: true, status: 200, json: async () => payload })
    if (where === '/graphql') return answer(h.conversationGraphql(sent, {}) || { data: { node: { lastEditedAt: null } } })
    const single = where.match(/\/issues\/comments\/(\d+)$/)
    if (single) return answer(store.comments.find((item) => item.id === Number(single[1])))
    if (where.endsWith('/issues/3/comments')) {
      if (options.method === 'POST') say(JERRY, sent.body)
      return answer(options.method === 'POST' ? { id: store.nextId } : [...store.comments])
    }
    if (where.endsWith('/pulls/3/reviews')) return answer([...store.reviews])
    if (where.endsWith('/pulls/3/comments')) return answer([...store.lines])
    if (where.endsWith('/pulls/3')) return answer({ state: 'open', user: OWNER, body: '', node_id: 'P', labels: [], created_at: new Date(0).toISOString(), head: { ref: BRANCH, sha: repo.head, repo: { full_name: REPOSITORY } } })
    if (where.endsWith('/git/ref/heads/main')) return answer({ object: { sha: repo.main } })
    return answer({ id: 1 })
  }
  const ask = async (target, decide) => {
    const checked = await check({ repository: REPOSITORY, number: 3, ownerId: OWNER.id, token: 'fluxo', ...target })
    const dir = h.tempDir('pedido')
    const output = path.join(dir, 'saida')
    writeCheck(dir, output, checked)
    const values = Object.fromEntries(fs.readFileSync(output, 'utf8').trim().split('\n').map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]))
    const request = fs.readFileSync(path.join(dir, 'request.txt'), 'utf8')
    const pending = pendingFrom({ PENDING: values.pendentes, INHERITED: values.herdado, ACCUSE: values.cobrar, LOST: values.perdidos, QUESTION: values.pergunta, NOTES: values.notas, GONE: values.sumidos, BARE: values.bare })
    const key = target.reviewId ? `review:${target.reviewId}` : `comment:${target.commentId}`
    const points = decide(request)
    await run(repo, { key, pending, repository: REPOSITORY, agent: { ok: true, reviewed: true, result: { update: false, points, conflicts: [] }, state: null } })
    return { request, reply: store.comments.at(-1).body }
  }
  return { store, say, review, ask }
}

const LABEL = /^\[P([0-9]+)\][^:]*: ?(.*)$/gm
const labelled = (request) => [...request.matchAll(LABEL)].map(([, number, text]) => ({ number: Number(number), text }))
const onPoints = (kind, numbers, text = 'ok') => numbers.map((number) => ({ kind, text, refs: [`P${number}`] }))

test('ensaio: em cadeias variadas, cada pedido termina feito, pendente ou avisado, e o feito não volta', async () => {
  const repo = scenario()
  const chat = conversation(repo)
  const first = chat.review(['PEDIDO-A', 'PEDIDO-B', 'PEDIDO-C'])
  const one = await chat.ask({ reviewId: first }, () => [...onPoints('respondeu', [1]), ...onPoints('precisa-de-resposta', [2])])
  assert.match(one.reply, /Não tratei nesta resposta: comentário 3/)

  const two = await chat.ask({ commentId: chat.say(OWNER, '@jerry-the-helper o B é assim, e faça PEDIDO-D') }, () => [...onPoints('respondeu', [1]), ...onPoints('nao-fez', [2, 3], 'ainda não'), { kind: 'nao-fez', text: 'PEDIDO-D' }])
  assert.deepEqual(labelled(two.request).map((point) => point.number), [1, 2, 3])

  const extra = chat.review(['PEDIDO-E', 'PEDIDO-F'])
  const three = await chat.ask({ reviewId: extra }, (request) => {
    assert.match(request, /Já feitos[\s\S]*PEDIDO-A/)
    assert.doesNotMatch(labelled(request).map((point) => point.text).join(' '), /PEDIDO-A/)
    const fresh = labelled(request).filter((point) => point.number > 4).map((point) => point.number)
    assert.equal(fresh.length, 2)
    return [...onPoints('respondeu', [2]), ...onPoints('nao-fez', [3, 4]), ...onPoints('respondeu', [fresh[0]])]
  })
  assert.match(three.reply, /Não tratei nesta resposta: ponto 6/)

  chat.store.lines.splice(chat.store.lines.findIndex((line) => line.body === 'PEDIDO-C'), 1)
  const four = await chat.ask({ commentId: chat.say(OWNER, '@jerry-the-helper segue') }, () => onPoints('nao-fez', [4, 6]))
  assert.match(four.reply, /não existe mais[^\n]*comentário 3|comentário 3[^\n]*não existe mais/)
  assert.deepEqual(labelled(four.request).map((point) => point.number), [4, 6])
  assert.doesNotMatch(labelled(four.request).map((point) => point.text).join(' '), /PEDIDO-A|PEDIDO-B|PEDIDO-C|PEDIDO-E/)
  assert.match(four.reply, /Ainda por fazer[\s\S]*ponto 4: /)
  assert.match(four.reply, /ponto 6/)

  const five = await chat.ask({ commentId: chat.say(OWNER, '@jerry-the-helper e agora') }, () => onPoints('nao-fez', [4, 6]))
  const six = await chat.ask({ commentId: chat.say(OWNER, '@jerry-the-helper vai') }, () => onPoints('nao-fez', [4, 6]))
  assert.doesNotMatch(five.reply, /tirei da lista/)
  assert.match(six.reply, /tirei da lista: ponto 4, ponto 6/)
})
