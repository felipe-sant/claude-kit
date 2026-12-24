const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const { publishAgentResult, publishWorkflowRefusal, hasSavedWork, AGENT_RESULT_FILE, AGENT_COMMENTED_FILE } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'publish-agent-result.js'))
const { retryPolicy } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'fetch-with-retry.js'))

const { selectAgent } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'select-issues.js'))
const openPullRequestPath = path.join(h.repoRoot, '.github', 'issue-agent', 'open-pull-request.js')
const WORKFLOW_TOKEN = 'workflow-token-de-teste-123456'
const APP_TOKEN = 'app-token-de-teste-1234567890'
const REPOSITORY = 'o/r'
const LINK = 'https://github.com/o/r/actions/runs/1'
const API = `https://api.github.com/repos/${REPOSITORY}/issues`
const ISSUE = 5
const WAITING = 'aguardando resposta'
const BLOCK_SECURITY = 'Bloqueio: segurança ou automação'
const BLOCK_DELETE = 'Bloqueio: apagar arquivo'
const SIX_PARTS = ['O que entendi', 'O que encontrei e por que parei', 'Decisão necessária', 'Opções', 'Recomendação', 'Como responder']
const blocksOf = (...labels) => labels.map((label) => ({ label, reason: `Motivo de ${label}.` }))
const askedBefore = [{ user: { login: 'github-actions[bot]', type: 'Bot' }, body: '<!-- jerry-bloqueio: aguardando resposta -->' }]
const originalFetch = globalThis.fetch
const originalEnv = {
  ISSUE_COMMENT_TOKEN: process.env.ISSUE_COMMENT_TOKEN,
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  GITHUB_REPOSITORY: process.env.GITHUB_REPOSITORY
}

retryPolicy.delayMs = 0

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [name, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  h.cleanup()
})

function useTokens() {
  process.env.ISSUE_COMMENT_TOKEN = APP_TOKEN
  process.env.GITHUB_TOKEN = WORKFLOW_TOKEN
  process.env.GITHUB_REPOSITORY = REPOSITORY
}

function response(status, payload) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload }
}

function stubGitHub(labels, commentStatusByToken = {}, comments = []) {
  const calls = []
  globalThis.fetch = async (url, options = {}) => {
    const method = options.method || 'GET'
    const token = options.headers.Authorization.replace('Bearer ', '')
    const body = options.body ? JSON.parse(options.body) : undefined
    calls.push({ url, method, token, body })
    const [numberText, ...pieces] = url.slice(API.length + 1).split('/')
    const rest = pieces.length > 0 ? `/${pieces.join('/')}` : ''
    const number = Number(numberText)
    if (method === 'GET' && rest === '') return response(200, { number, labels: (labels[number] || []).map((name) => ({ name })) })
    if (method === 'GET' && rest.startsWith('/comments?')) return response(200, comments)
    if (rest === '/labels' || rest.startsWith('/labels/')) return response(200, [])
    if (rest === '/comments') {
      const status = commentStatusByToken[token] ?? 201
      return status === 201 ? response(201, { id: 1 }) : response(status, {})
    }
    return response(404, {})
  }
  return calls
}

function useStubbedGitHub(labels = ['Size: P'], commentStatusByToken = {}, comments = []) {
  useTokens()
  return stubGitHub({ [ISSUE]: labels }, commentStatusByToken, comments)
}

function publish(result, { labels = ['Size: P'], commentStatusByToken = {}, comments = [], savedWork = false } = {}) {
  const calls = useStubbedGitHub(labels, commentStatusByToken, comments)
  const checkDir = h.tempDir('verificacao')
  const text = typeof result === 'string' ? result : JSON.stringify(result)
  return publishAgentResult({ text, issueNumber: ISSUE, repository: REPOSITORY, token: WORKFLOW_TOKEN, link: LINK, checkDir, savedWork })
    .then(() => ({ calls, checkDir, error: undefined }))
    .catch((error) => ({ calls, checkDir, error }))
}

const postsTo = (calls, suffix) => calls.filter((call) => call.method === 'POST' && call.url === `${API}/${ISSUE}${suffix}`)
const labelBodies = (calls) => postsTo(calls, '/labels').map((call) => call.body.labels)
const commentBodies = (calls) => postsTo(calls, '/comments').map((call) => call.body.body)
const agentCommented = (checkDir) => fs.existsSync(path.join(checkDir, AGENT_COMMENTED_FILE))

const decision = {
  understood: 'Entendi que o aviso deve sair em outro lugar.',
  found: 'Há duas formas de fazer e cada uma muda o fluxo.',
  question: 'Qual forma seguir?',
  options: [
    { name: 'Forma A', advantages: 'Simples.', risks: 'Mais lenta.' },
    { name: 'Forma B', advantages: 'Rápida.', risks: 'Mais complexa.' }
  ],
  recommendation: 'Forma A.',
  answer: 'Responda com o nome da forma escolhida.'
}

const blocked = (overrides = {}) => ({ kind: 'blocked', reason: 'Mexe no fluxo de publicação.', blocks: blocksOf(BLOCK_SECURITY), size: 'Size: P', ...overrides })
const stopped = (overrides = {}) => ({ kind: 'stopped', reason: 'O serviço de testes está fora do ar.', blocks: [], size: 'Size: P', ...overrides })
const resized = (overrides = {}) => ({ kind: 'resized', reason: 'Precisa mexer em três partes do projeto.', blocks: [], size: 'Size: M', ...overrides })

test('bloqueio com decisão gera um comentário com as seis partes, a etiqueta e nenhum pull request', async () => {
  const result = { kind: 'blocked', reason: 'Precisa de uma escolha.', blocks: blocksOf(WAITING), size: 'Size: P', decision }
  const context = await publish(result)
  assert.equal(context.error, undefined)
  assert.deepEqual(labelBodies(context.calls), [[WAITING]])
  const [body] = commentBodies(context.calls)
  for (const part of SIX_PARTS) assert.ok(body.includes(`### ${part}`), `faltou a parte: ${part}`)
  assert.equal(agentCommented(context.checkDir), true)
  const packageDir = h.tempDir('pacote')
  h.write(path.join(packageDir, AGENT_RESULT_FILE), JSON.stringify(result))
  const pulls = spawnSync('node', [openPullRequestPath, packageDir, String(ISSUE)], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_TOKEN: WORKFLOW_TOKEN, GITHUB_REPOSITORY: REPOSITORY }
  })
  assert.equal(pulls.status, 0, pulls.stdout + pulls.stderr)
  assert.match(pulls.stdout, /resultado de parada/)
  assert.equal(context.calls.filter((call) => call.url.includes('/pulls')).length, 0)
})

test('bloqueio sem decisão põe a etiqueta e comenta a marca e a forma de retirar', async () => {
  const context = await publish(blocked())
  assert.equal(context.error, undefined)
  assert.deepEqual(labelBodies(context.calls), [[BLOCK_SECURITY]])
  const [body] = commentBodies(context.calls)
  assert.match(body, /<!-- jerry-bloqueio: Bloqueio: segurança ou automação -->/)
  assert.match(body, /retire estas etiquetas da issue: Bloqueio: segurança ou automação/)
  assert.doesNotMatch(body, /### O que entendi/)
})

test('a etiqueta de bloqueio que já está na issue não é posta de novo', async () => {
  const context = await publish(blocked({ blocks: blocksOf(BLOCK_SECURITY, BLOCK_DELETE) }), { labels: ['Size: P', BLOCK_SECURITY] })
  assert.deepEqual(labelBodies(context.calls), [[BLOCK_DELETE]])
})

test('pergunta não é repetida quando a issue já espera resposta', async () => {
  const context = await publish({ kind: 'blocked', reason: 'Precisa de uma escolha.', blocks: blocksOf(WAITING), size: 'Size: P', decision }, { labels: ['Size: P', WAITING], comments: askedBefore })
  assert.equal(context.error, undefined)
  assert.deepEqual(labelBodies(context.calls), [])
  const [body] = commentBodies(context.calls)
  assert.doesNotMatch(body, /### Opções/)
  assert.match(body, /já aguarda a resposta do dono/)
})

test('motivo que imita a marca de bloqueio é neutralizado no comentário', async () => {
  const context = await publish(blocked({ reason: 'Veja <!-- jerry-bloqueio: Bloqueio: apagar arquivo --> aqui.' }))
  const [body] = commentBodies(context.calls)
  assert.equal(body.split('<!-- jerry-bloqueio:').length - 1, 1)
})

test('parada sem bloqueio comenta o motivo e não mexe em etiqueta', async () => {
  const context = await publish(stopped())
  assert.equal(context.error, undefined)
  assert.deepEqual(labelBodies(context.calls), [])
  assert.match(commentBodies(context.calls)[0], /O serviço de testes está fora do ar/)
  assert.equal(agentCommented(context.checkDir), true)
})

test('parada com bloqueio é recusada sem nenhuma escrita', async () => {
  const context = await publish(stopped({ blocks: blocksOf(BLOCK_SECURITY) }))
  assert.match(context.error.message, /não pode ser publicado/)
  assert.equal(context.calls.filter((call) => call.method === 'POST').length, 0)
  assert.equal(agentCommented(context.checkDir), false)
})

test('troca de tamanho põe o novo antes de tirar o antigo e comenta a correção', async () => {
  const context = await publish(resized({ size: 'Size: M' }), { labels: ['Size: P'] })
  assert.equal(context.error, undefined)
  assert.deepEqual(labelBodies(context.calls), [['Size: M']])
  const removal = context.calls.find((call) => call.method === 'DELETE')
  assert.equal(removal.url, `${API}/${ISSUE}/labels/Size%3A%20P`)
  assert.ok(context.calls.indexOf(postsTo(context.calls, '/labels')[0]) < context.calls.indexOf(removal))
  assert.match(commentBodies(context.calls)[0], /de P para M/)
  assert.equal(agentCommented(context.checkDir), true)
})

test('troca de tamanho para o mesmo tamanho atual é recusada', async () => {
  const context = await publish(resized({ size: 'Size: P' }), { labels: ['Size: P'] })
  assert.match(context.error.message, /não pode ser publicado/)
  assert.equal(context.calls.filter((call) => call.method === 'POST' || call.method === 'DELETE').length, 0)
})

test('troca de tamanho para um tamanho menor é recusada sem escrita', async () => {
  const context = await publish(resized({ size: 'Size: PP' }), { labels: ['Size: M'] })
  assert.match(context.error.message, /não é maior que o atual/)
  assert.equal(context.calls.filter((call) => call.method === 'POST' || call.method === 'DELETE').length, 0)
})

test('de PP para P é troca de tamanho válida', async () => {
  const context = await publish(resized({ size: 'Size: P' }), { labels: ['Size: PP'] })
  assert.equal(context.error, undefined)
  assert.deepEqual(labelBodies(context.calls), [['Size: P']])
})

test('resultado que não é JSON é recusado com mensagem e sem escrita', async () => {
  const context = await publish('{ isto não é json')
  assert.match(context.error.message, /não pode ser lido/)
  assert.equal(context.calls.filter((call) => call.method !== 'GET').length, 0)
})

test('tipo de resultado desconhecido é recusado', async () => {
  const context = await publish({ ...stopped(), kind: 'merge' })
  assert.match(context.error.message, /tipo do resultado não é conhecido/)
})

test('bloqueio fora da lista de etiquetas é recusado', async () => {
  const context = await publish(blocked({ blocks: blocksOf('Bloqueio: inventado') }))
  assert.match(context.error.message, /bloqueio não está na lista/)
  assert.equal(context.calls.filter((call) => call.method === 'POST').length, 0)
})

test('"bloqueado" sem bloqueio nenhum é recusado', async () => {
  const context = await publish(blocked({ blocks: [] }))
  assert.match(context.error.message, /bloqueio não traz etiqueta/)
})

test('decisão sem a etiqueta de espera é recusada', async () => {
  const context = await publish(blocked({ blocks: blocksOf(BLOCK_SECURITY), decision }))
  assert.match(context.error.message, /sem a etiqueta aguardando resposta/)
})

test('espera sem decisão é recusada', async () => {
  const context = await publish(blocked({ blocks: blocksOf(WAITING) }))
  assert.match(context.error.message, /aguardando resposta" sem decisão/)
})

test('decisão sem opções é recusada antes de qualquer escrita', async () => {
  const context = await publish(blocked({ blocks: blocksOf(WAITING), decision: { ...decision, options: [] } }))
  assert.match(context.error.message, /não tem opções/)
  assert.equal(context.calls.filter((call) => call.method === 'POST').length, 0)
})

test('issue sem etiqueta de tamanho única não recebe nada', async () => {
  const context = await publish(stopped(), { labels: [] })
  assert.match(context.error.message, /tamanho/)
  assert.equal(context.calls.filter((call) => call.method !== 'GET').length, 0)
})

test('comentário recusado pelo aplicativo sai uma vez pelo token do workflow', async () => {
  const context = await publish(stopped(), { commentStatusByToken: { [APP_TOKEN]: 403 } })
  assert.equal(context.error, undefined)
  assert.equal(commentBodies(context.calls).length, 2)
  assert.equal(context.calls.filter((call) => call.method === 'POST' && call.url.endsWith('/comments')).pop().token, WORKFLOW_TOKEN)
  assert.equal(agentCommented(context.checkDir), true)
})

test('etiqueta entra mas o comentário não sai por nenhum autor: falha visível e sem marca de comentário', async () => {
  const context = await publish(blocked(), { commentStatusByToken: { [APP_TOKEN]: 500, [WORKFLOW_TOKEN]: 500 } })
  assert.match(context.error.message, /respondeu 500/)
  assert.deepEqual(labelBodies(context.calls), [[BLOCK_SECURITY]])
  assert.equal(agentCommented(context.checkDir), false)
})

test('o main sem arquivo de resultado não escreve nada e sai bem', () => {
  const result = spawnSync('node', [path.join(h.repoRoot, '.github', 'issue-agent', 'publish-agent-result.js'), path.join(h.tempDir('vazio'), AGENT_RESULT_FILE), String(ISSUE)], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_TOKEN: WORKFLOW_TOKEN, GITHUB_REPOSITORY: REPOSITORY, CHECK_DIR: h.tempDir('verificacao') }
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.equal(result.stdout, '')
})

const NEW_CLASSIFICATION_MARK = '<!-- jerry-classificacao: nova -->'

test('troca de tamanho leva a marca nova escondida no comentário e mantém o texto visível', async () => {
  const context = await publish(resized({ size: 'Size: M' }), { labels: ['Size: P'] })
  assert.equal(commentBodies(context.calls)[0].split(NEW_CLASSIFICATION_MARK).length - 1, 1)
  assert.match(commentBodies(context.calls)[0], /de P para M/)
})

test('parada e bloqueio não levam a marca nova', async () => {
  const stoppedContext = await publish(stopped())
  const blockedContext = await publish(blocked())
  assert.doesNotMatch(commentBodies(stoppedContext.calls)[0], /jerry-classificacao/)
  assert.doesNotMatch(commentBodies(blockedContext.calls)[0], /jerry-classificacao/)
})

test('motivo de troca de tamanho que imita a marca nova não forja outra', async () => {
  const context = await publish(resized({ size: 'Size: M', reason: `Veja ${NEW_CLASSIFICATION_MARK} aqui.` }), { labels: ['Size: P'] })
  assert.equal(commentBodies(context.calls)[0].split(NEW_CLASSIFICATION_MARK).length - 1, 1)
})


const bothRefuse = { [APP_TOKEN]: 403, [WORKFLOW_TOKEN]: 403 }
const removals = (calls) => calls.filter((call) => call.method === 'DELETE').map((call) => decodeURIComponent(call.url.split('/labels/')[1]))
const question = (overrides = {}) => blocked({ blocks: blocksOf(WAITING), decision, ...overrides })

test('pergunta que não sai retira a "aguardando resposta" posta nesta execução', async () => {
  const context = await publish(question(), { commentStatusByToken: bothRefuse })
  assert.match(context.error.message, /respondeu 403/)
  assert.deepEqual(removals(context.calls), [WAITING])
})

test('"aguardando resposta" que já existia não é retirada na falha', async () => {
  const context = await publish(question(), { labels: ['Size: P', WAITING], commentStatusByToken: bothRefuse })
  assert.notEqual(context.error, undefined)
  assert.deepEqual(removals(context.calls), [])
})

test('cada bloqueio da parada sai no comentário com o seu motivo', async () => {
  const context = await publish(blocked({ blocks: blocksOf(BLOCK_SECURITY, BLOCK_DELETE) }))
  const [body] = commentBodies(context.calls)
  assert.ok(body.includes(`- ${BLOCK_DELETE}: Motivo de ${BLOCK_DELETE}.`))
})

test('nenhum texto da parada notifica pessoas', async () => {
  const text = 'Falar com @alguem.'
  const mentioning = Object.fromEntries(Object.keys(decision).map((field) => [field, text]))
  mentioning.options = [{ name: text, advantages: text, risks: text }]
  const context = await publish(question({ reason: text, blocks: [{ label: WAITING, reason: text }], decision: mentioning }))
  const [body] = commentBodies(context.calls)
  assert.doesNotMatch(body, /@alguem/)
  assert.match(body, /alguem/)
})

test('comentário grande demais é recusado antes de qualquer etiqueta', async () => {
  const long = 'a'.repeat(4000)
  const options = Array.from({ length: 5 }, () => ({ name: long, advantages: long, risks: long }))
  const context = await publish(question({ decision: { ...decision, understood: long, found: long, options } }))
  assert.match(context.error.message, /grande demais/)
  assert.equal(context.calls.filter((call) => call.method !== 'GET').length, 0)
})

test('"aguardando resposta" posta à mão recebe a pergunta, sem falar em repetição', async () => {
  const context = await publish(question(), { labels: ['Size: P', WAITING] })
  const [body] = commentBodies(context.calls)
  assert.match(body, /### Opções/)
  assert.doesNotMatch(body, /não foi repetida/)
})

function runMain({ refused, labels = ['Size: P'] }) {
  const checkDir = h.tempDir('recusa')
  if (refused) h.write(path.join(checkDir, 'workflow-refused'), 'yes\n')
  const calls = useStubbedGitHub(labels)
  return publishWorkflowRefusal({ issueNumber: ISSUE, repository: REPOSITORY, token: WORKFLOW_TOKEN, link: LINK, checkDir })
    .then((published) => ({ published, calls, checkDir }))
}

test('recusa por automação põe o bloqueio e explica que tirá-lo não resolve', async () => {
  const context = await runMain({ refused: true })
  assert.equal(context.published, true)
  assert.deepEqual(labelBodies(context.calls), [[BLOCK_SECURITY]])
  const [body] = commentBodies(context.calls)
  assert.match(body, /<!-- jerry-bloqueio: Bloqueio: segurança ou automação -->/)
  assert.match(body, /O time precisa fazer essa mudança\. Tirar o bloqueio não resolve\./)
  assert.match(body, /work\.bundle/)
  assert.match(body, /7 dias/)
  assert.doesNotMatch(body, /Para o Jerry retomar/)
  assert.equal(agentCommented(context.checkDir), true)
})

test('sem a marca de recusa nada é publicado', async () => {
  const context = await runMain({ refused: false })
  assert.equal(context.published, false)
  assert.equal(context.calls.length, 0)
})

test('parada técnica do agente põe a issue atrás da não tentada na fila', async () => {
  const context = await publish(stopped())
  assert.equal(commentBodies(context.calls).length, 1)
  const [body] = commentBodies(context.calls)
  const queued = (number, createdAt, comments) => ({ number, createdAt, isPullRequest: false, authorAssociation: 'OWNER', assignees: [], labels: ['Size: P'], linkedPullRequests: 0, body: '', comments })
  const stoppedIssue = queued(ISSUE, '2025-01-01T00:00:00Z', [{ author: 'jerry-the-helper[bot]', body }])
  const untried = queued(9, '2026-01-01T00:00:00Z', [])
  assert.equal(selectAgent({ issues: [stoppedIssue, untried], branches: [], requested: null }).prIssue, 9)
})

test('só a parada técnica leva a marca de falha', async () => {
  for (const result of [blocked(), resized()]) {
    const context = await publish(result)
    assert.doesNotMatch(commentBodies(context.calls)[0], /issue-agent-falha/)
  }
})

test('pergunta recusada desfaz só a espera e mantém os outros bloqueios', async () => {
  const context = await publish(question({ blocks: blocksOf(WAITING, BLOCK_SECURITY) }), { commentStatusByToken: bothRefuse })
  assert.deepEqual(labelBodies(context.calls), [[WAITING, BLOCK_SECURITY]])
  assert.deepEqual(removals(context.calls), [WAITING])
})

test('parada que deixou branch com trabalho diz por quanto tempo fica guardado e como recuperar', async () => {
  for (const result of [stopped(), blocked(), resized()]) {
    const [kept] = commentBodies((await publish(result, { savedWork: true })).calls)
    assert.match(kept, /7 dias/)
    assert.match(kept, /work\.bundle/)
    const [empty] = commentBodies((await publish(result)).calls)
    assert.doesNotMatch(empty, /work\.bundle/)
  }
})

test('o main reconhece o trabalho guardado pelo arquivo do pacote', () => {
  const packageDir = h.tempDir('com-trabalho')
  h.write(path.join(packageDir, 'work.bundle'), 'x')
  assert.equal(hasSavedWork(path.join(packageDir, AGENT_RESULT_FILE)), true)
  assert.equal(hasSavedWork(path.join(h.tempDir('sem-trabalho'), AGENT_RESULT_FILE)), false)
})

test('na M retomada, uma pergunta nova para de novo e promete a retomada', async () => {
  useTokens()
  const calls = useStubbedGitHub(['Size: M', 'especificação aprovada'], {}, askedBefore)
  const checkDir = h.tempDir('pergunta')
  const text = JSON.stringify(question({ size: 'Size: M', decision: { ...decision, question: 'Pergunta que surgiu na retomada?' } }))
  await publishAgentResult({ text, issueNumber: ISSUE, repository: REPOSITORY, token: WORKFLOW_TOKEN, link: LINK, checkDir })
  assert.deepEqual(labelBodies(calls), [[WAITING]])
  const [body] = commentBodies(calls)
  assert.match(body, /Pergunta que surgiu na retomada\?/)
  assert.match(body, /Para o Jerry retomar/)
})

function runScriptMain(script, args, env, issueLabels) {
  const root = h.tempDir('principal')
  const posted = path.join(root, 'comentario')
  const stub = path.join(root, 'api.js')
  h.write(stub, `const fs = require('node:fs')
globalThis.fetch = async (url, options = {}) => {
  const method = options.method || 'GET'
  const answer = (status, payload) => ({ ok: true, status, json: async () => payload })
  if (method === 'POST' && url.endsWith('/comments')) fs.writeFileSync(${JSON.stringify(posted)}, JSON.parse(options.body).body)
  if (method === 'GET' && url.includes('/comments')) return answer(200, [])
  if (method === 'GET') return answer(200, { labels: ${JSON.stringify(issueLabels)}.map((name) => ({ name })) })
  return answer(201, { id: 1 })
}
`)
  const result = spawnSync(process.execPath, ['-r', stub, path.join(h.repoRoot, '.github', 'issue-agent', script), ...args], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_TOKEN: WORKFLOW_TOKEN, GITHUB_REPOSITORY: REPOSITORY, RUN_LINK: LINK, CHECK_DIR: root, ...env }
  })
  return { result, body: fs.existsSync(posted) ? fs.readFileSync(posted, 'utf8') : '' }
}

function stoppedInPackage(withBundle) {
  const packageDir = h.tempDir('pacote')
  const resultFile = path.join(packageDir, AGENT_RESULT_FILE)
  h.write(resultFile, JSON.stringify({ kind: 'stopped', reason: 'Não consegui terminar.', blocks: [], size: 'Size: M' }))
  if (withBundle) h.write(path.join(packageDir, 'work.bundle'), 'pacote')
  return runScriptMain('publish-agent-result.js', [resultFile, String(ISSUE)], {}, ['Size: M'])
}

test('com trabalho no pacote, o comentário da parada avisa dos 7 dias e leva a marca de falha', () => {
  const { result, body } = stoppedInPackage(true)
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(body, /por 7 dias/)
  assert.match(body, /<!-- issue-agent-falha -->/)
})

test('sem trabalho no pacote, o comentário da parada não fala em recuperar', () => {
  const { result, body } = stoppedInPackage(false)
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.doesNotMatch(body, /7 dias/)
  assert.match(body, /<!-- issue-agent-falha -->/)
})

const SAME_DAY = 'Tirado o bloqueio no mesmo dia desta tentativa, o Jerry só volta a esta issue sozinho no dia seguinte (horário de Brasília), ou antes por pedido manual com o número da issue.'

test('no tamanho que o agente não retoma, o comentário do bloqueio não promete prazo', async () => {
  useTokens()
  const calls = useStubbedGitHub(['Size: XG'])
  const checkDir = h.tempDir('sem-prazo')
  await publishAgentResult({ text: JSON.stringify(blocked({ size: 'Size: XG' })), issueNumber: ISSUE, repository: REPOSITORY, token: WORKFLOW_TOKEN, link: LINK, checkDir })
  assert.doesNotMatch(commentBodies(calls)[0], /dia seguinte/)
})

test('na G, a frase de retomada promete só a especificação', async () => {
  for (const [size, expected] of [['Size: G', /Para o Jerry retomar e entregar a especificação, retire/], ['Size: M', /Para o Jerry retomar, retire/]]) {
    useTokens()
    const calls = useStubbedGitHub([size])
    const checkDir = h.tempDir('frase')
    await publishAgentResult({ text: JSON.stringify(blocked({ size })), issueNumber: ISSUE, repository: REPOSITORY, token: WORKFLOW_TOKEN, link: LINK, checkDir })
    assert.match(commentBodies(calls)[0], expected, size)
    assert.ok(commentBodies(calls)[0].includes(SAME_DAY), size)
  }
})

function refusalComment(stage) {
  const checkDir = h.tempDir('recusa-fase')
  h.write(path.join(checkDir, 'workflow-refused'), 'yes\n')
  const { result, body } = runScriptMain('publish-agent-result.js', [path.join(checkDir, 'sem-resultado.json'), String(ISSUE)], { CHECK_DIR: checkDir, STAGE: stage, SPEC_PULL_STATE: stage === 'build' ? 'draft' : '' }, ['Size: M'])
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return body
}

test('na retomada recusada por automação, o comentário diz que o pull request da especificação continua aberto e o código não foi publicado', () => {
  const body = refusalComment('build')
  assert.doesNotMatch(body, /pull request não foi aberto/)
  assert.match(body, /o código não foi publicado/)
  assert.match(body, /O pull request da especificação continua aberto, em rascunho/)
  assert.match(body, /O time precisa fazer essa mudança\. Tirar o bloqueio não resolve\./)
  assert.match(body, /artefato pacote-do-agente desta execução por 7 dias/)
  assert.match(body, /<!-- jerry-bloqueio: Bloqueio: segurança ou automação -->/)
})

test('fora da retomada, a recusa por automação continua dizendo que o pull request não foi aberto', () => {
  const body = refusalComment('small')
  assert.match(body, /o pull request não foi aberto/)
  assert.doesNotMatch(body, /especificação/)
})

test('na recusa por automação sem pull request de especificação encontrado, o comentário não diz que ele continua aberto', () => {
  const checkDir = h.tempDir('recusa-sem-pr')
  h.write(path.join(checkDir, 'workflow-refused'), 'yes\n')
  const { result, body } = runScriptMain('publish-agent-result.js', [path.join(checkDir, 'sem-resultado.json'), String(ISSUE)], { CHECK_DIR: checkDir, STAGE: 'build' }, ['Size: M'])
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(body, /o código não foi publicado/)
  assert.doesNotMatch(body, /continua aberto/)
})
