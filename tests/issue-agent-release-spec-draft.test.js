const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'release-spec-draft.js')
const originalFetch = globalThis.fetch

after(() => {
  globalThis.fetch = originalFetch
})

const REPOSITORY = 'dono/repo'
const SPEC_FILE = '.specs/feat-95-algo.md'
const MARK = `<!-- jerry-spec-commit: ${'a'.repeat(40)} -->`
const RISK = '> **Mudança de risco:** workflows. Revise antes de marcar como pronto.'
const NEW_NOTICE = '> **Só especificação:** este pull request traz só a especificação.\n>\n> Na G, a saída é automática.\n>\n> **Atenção:** mesclar só a especificação fecha a issue.'
const OLD_NOTICE = '> **Só especificação:** este pull request traz só a especificação, sem código.\n>\n> Ao terminar, tire este aviso do topo.'
const rest = (link) => `## O que muda\nTexto.\n\n${MARK}\n${link}\n\n## Como foi verificado\nNada.\n\n## Observações\n> Uma citação do autor.\n\nAberto pelo agente de issues.`

function scenario({
  draft = true,
  labels = ['Spec', 'Spec Aprovada'],
  issueLabels = ['Size: G'],
  approvedBy = 'User',
  files = [SPEC_FILE, 'src/a.js'],
  body = `${NEW_NOTICE}\n\n${rest('Closes #95')}`,
  title = 'Feat :sparkles: [#95] Algo (só especificação)',
  branch = 'feat/95-algo',
  repo = REPOSITORY,
  state = 'open',
  fail = []
} = {}) {
  const calls = []
  const reply = (payload, status = 200) => ({ ok: status < 400, status, json: async () => payload })
  globalThis.fetch = async (url, options = {}) => {
    const method = options.method || 'GET'
    const where = url.replace('https://api.github.com', '')
    const token = options.headers.Authorization.replace('Bearer ', '')
    const sent = options.body ? JSON.parse(options.body) : undefined
    calls.push({ method, where, token, sent })
    if (where === '/graphql') {
      if (fail.includes('ready')) return reply({ errors: [{ message: 'Resource not accessible by integration' }] })
      return reply({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } })
    }
    if (method === 'PATCH') return reply({}, fail.includes('text') ? 500 : 200)
    if (method === 'DELETE') return reply({}, fail.includes('label') ? 403 : 200)
    if (method === 'POST') return reply([], fail.includes('restore') ? 403 : 200)
    if (where.startsWith('/repos/dono/repo/issues/7/events')) {
      return reply([{ event: 'labeled', label: { name: 'Spec Aprovada' }, actor: { type: approvedBy } }])
    }
    if (where.startsWith('/repos/dono/repo/pulls/7/files')) {
      const page = Number(new URL(url).searchParams.get('page'))
      return reply(files.slice((page - 1) * 100, page * 100).map((file) => (typeof file === 'string' ? { filename: file } : file)))
    }
    if (where === '/repos/dono/repo/pulls/7') {
      return reply({ number: 7, node_id: 'PR_7', draft, state, title, body, labels: labels.map((name) => ({ name })), head: { ref: branch, repo: repo === null ? null : { full_name: repo } } })
    }
    if (where === '/repos/dono/repo/issues/95') return reply({ labels: issueLabels.map((name) => ({ name })) })
    return reply({}, 404)
  }
  return calls
}

const release = () => require(scriptPath).releaseSpecDraft({ repository: REPOSITORY, number: 7, token: 'token-do-fluxo', appToken: 'token-do-app' })
const writes = (calls) => calls.filter((call) => call.method !== 'GET')
const steps = (calls) => writes(calls).map((call) => `${call.method} ${call.where}`)

test('a G aprovada com código troca o texto, tira a etiqueta e só então sai do rascunho', async () => {
  const calls = scenario()
  await release()
  assert.deepEqual(steps(calls), ['PATCH /repos/dono/repo/pulls/7', 'DELETE /repos/dono/repo/issues/7/labels/Spec', 'POST /graphql'])
  const [text, label, ready] = writes(calls)
  assert.deepEqual(text.sent, { title: 'Feat :sparkles: [#95] Algo', body: rest('Closes #95') })
  assert.deepEqual(ready.sent.variables, { id: 'PR_7' })
  assert.deepEqual([text.token, label.token, ready.token], ['token-do-app', 'token-do-fluxo', 'token-do-app'])
})

test('o aviso antigo sai e o vínculo antigo fica como está, sem vínculo novo', async () => {
  const calls = scenario({ body: `${OLD_NOTICE}\n\n${rest('Issue: #95')}` })
  await release()
  assert.equal(writes(calls)[0].sent.body, rest('Issue: #95'))
})

test('o aviso de risco antes do bloco fica, e a quebra de linha do editor do GitHub não atrapalha', async () => {
  const crlf = (text) => text.replace(/\n/g, '\r\n')
  const calls = scenario({ body: crlf(`${RISK}\n\n${NEW_NOTICE}\n\n${rest('Closes #95')}`) })
  await release()
  assert.equal(writes(calls)[0].sent.body, crlf(`${RISK}\n\n${rest('Closes #95')}`))
})

const KEPT_AS_DRAFT = [
  ['só a especificação', { files: [SPEC_FILE] }],
  ['só a especificação e a nota de mudança', { files: [SPEC_FILE, '.changeset/feat-95-algo.md'] }],
  ['só notas de mudança', { files: ['.changeset/a.md', '.changeset/b.md'] }],
  ['sem a aprovação', { labels: ['Spec'] }],
  ['com a aprovação só na issue', { labels: ['Spec'], issueLabels: ['Size: G', 'Spec Aprovada'] }],
  ['com a aprovação posta por robô', { approvedBy: 'Bot' }],
  ['sem descrição', { body: null }],
  ['sem a linha do Jerry', { body: `${NEW_NOTICE}\n\nCorreção.` }],
  ['de issue M', { issueLabels: ['Size: M'] }],
  ['de issue XG', { issueLabels: ['Size: XG'] }],
  ['de issue com mais de uma etiqueta de tamanho', { issueLabels: ['Size: G', 'Size: M'] }],
  ['de uma cópia do repositório', { repo: 'outro/repo' }],
  ['de cópia apagada', { repo: null }],
  ['sem a etiqueta, como depois de liberado e devolvido ao rascunho pelo dono', { labels: [] }],
  ['de branch sem número de issue', { branch: 'feat/algo' }],
  ['fechado', { state: 'closed' }]
]

for (const [name, options] of KEPT_AS_DRAFT) {
  test(`pull request ${name}: nada muda`, async () => {
    const calls = scenario(options)
    await release()
    assert.deepEqual(writes(calls), [])
  })
}

const DEVELOPMENT = [
  ['a especificação de outra issue', [SPEC_FILE, '.specs/feat-96-outra.md']],
  ['o README da pasta de notas', [SPEC_FILE, '.changeset/README.md']],
  ['um arquivo movido para o lugar de uma nota', [SPEC_FILE, { filename: '.changeset/a.md', previous_filename: 'src/a.js' }]],
  ['uma nota de mudança renomeada para código', [SPEC_FILE, { filename: 'src/a.js', previous_filename: '.changeset/a.md' }]],
  ['um código que só aparece na segunda página', [...Array.from({ length: 100 }, (_, index) => `.changeset/${index}.md`), 'src/a.js']]
]

for (const [name, files] of DEVELOPMENT) {
  test(`conta como desenvolvimento ${name}`, async () => {
    const calls = scenario({ files })
    await release()
    assert.equal(steps(calls).at(-1), 'POST /graphql')
  })
}

test('pull request que já não é rascunho é limpo sem chamar a saída do rascunho', async () => {
  const calls = scenario({ draft: false })
  await release()
  assert.deepEqual(steps(calls), ['PATCH /repos/dono/repo/pulls/7', 'DELETE /repos/dono/repo/issues/7/labels/Spec'])
})

test('descrição só com a linha do Jerry não impede a saída do rascunho', async () => {
  const calls = scenario({ body: 'Aberto pelo agente de issues.' })
  await release()
  assert.equal(writes(calls)[0].sent.body, 'Aberto pelo agente de issues.')
  assert.equal(steps(calls).at(-1), 'POST /graphql')
})

test('se a troca do texto falha, a etiqueta e o rascunho ficam', async () => {
  const calls = scenario({ fail: ['text'] })
  await assert.rejects(release(), /500/)
  assert.ok(steps(calls).every((step) => step.startsWith('PATCH')))
})

test('se a retirada da etiqueta falha, o rascunho fica', async () => {
  const calls = scenario({ fail: ['label'] })
  await assert.rejects(release(), /403/)
  assert.ok(!steps(calls).includes('POST /graphql'))
})

test('se a saída do rascunho falha, a etiqueta volta e a execução termina com erro', async () => {
  const calls = scenario({ fail: ['ready'] })
  await assert.rejects(release(), /recusou tirar o pull request do rascunho/)
  const restored = writes(calls).at(-1)
  assert.equal(`${restored.method} ${restored.where}`, 'POST /repos/dono/repo/issues/7/labels')
  assert.deepEqual(restored.sent, { labels: ['Spec'] })
})

test('se nem a etiqueta puder voltar, o erro diz para pô-la à mão', async () => {
  scenario({ fail: ['ready', 'restore'] })
  await assert.rejects(release(), /ponha a etiqueta "Spec" à mão/)
})

test('sem o token do aplicativo o script termina com erro antes de falar com o GitHub', () => {
  const stub = path.join(h.tempDir('rascunho'), 'sem-rede.js')
  h.write(stub, "globalThis.fetch = async () => { console.log('chamou a API'); return { ok: false, status: 500, json: async () => ({}) } }")
  const result = spawnSync(process.execPath, ['--require', stub, scriptPath], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_REPOSITORY: REPOSITORY, GITHUB_TOKEN: 'token-do-fluxo', PULL_NUMBER: '7' }
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /O token do aplicativo não foi gerado/)
  assert.doesNotMatch(result.stdout, /chamou a API/)
})

test('recusa número de pull request que não seja só dígitos', () => {
  const { parsePullNumber } = require(scriptPath)
  assert.equal(parsePullNumber('7'), 7)
  for (const value of ['', undefined, '7; ls', '0', '-1']) assert.throws(() => parsePullNumber(value), /número do pull request/)
})
