const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const agentDir = path.join(h.repoRoot, '.github', 'issue-agent')
const { gate } = require(path.join(agentDir, 'request-gate.js'))
const { QUEUE_WORKFLOWS } = require(path.join(agentDir, 'request-queue.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User' }
const BOT = { id: 41898282, type: 'Bot' }
const originalFetch = global.fetch

afterEach(() => {
  global.fetch = originalFetch
})

const running = (extra = {}) => ({ event: 'workflow_dispatch', head_branch: 'main', status: 'in_progress', conclusion: null, display_title: 'outra coisa', ...extra })
const finished = (extra = {}) => ({ event: 'workflow_dispatch', head_branch: 'main', status: 'completed', conclusion: 'success', display_title: 'outra coisa', ...extra })
const SAME = 'Pedido do PR 3 (review:50)'

function api({ runs = {}, replies = [], queue, dispatchStatus = 204 } = {}) {
  const calls = []
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '')
    const method = options.method || 'GET'
    const sent = options.body ? JSON.parse(options.body) : undefined
    calls.push({ method, where, sent })
    const answer = (payload, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => payload })
    const listed = where.match(/\/actions\/workflows\/([^/]+)\/runs/)
    if (listed) return queue ? answer(queue.payload, queue.status) : answer({ workflow_runs: runs[listed[1]] || [] })
    if (where.endsWith('/dispatches')) return answer({}, dispatchStatus)
    if (method === 'GET' && where.includes('/issues/3/comments')) return answer(replies)
    return answer({ id: 1 })
  }
  return calls
}

const commentEvent = { payload: { issue: { number: 3, pull_request: {} }, comment: { id: 7, user: OWNER, body: '@jerry-the-helper ajusta' }, repository: { owner: { id: OWNER.id } } }, event: 'issue_comment' }
const reviewEvent = { payload: { review: { id: 50, user: OWNER, body: '@jerry-the-helper ajusta' }, pull_request: { number: 3, head: { repo: { full_name: REPOSITORY } } }, repository: { owner: { id: OWNER.id } } }, event: 'pull_request_review' }
const run = (received) => gate({ ...received, repository: REPOSITORY, token: 'fluxo' })
const posted = (calls) => calls.filter((call) => call.method === 'POST' && call.where.endsWith('/issues/3/comments')).map((call) => call.sent.body)
const dispatched = (calls) => calls.filter((call) => call.where.endsWith('/dispatches'))
const EVENTS = [['comentário', commentEvent], ['revisão', reviewEvent]]
const QUEUED = /^Recebi o pedido\. Começo assim que a fila do Jerry liberar/

for (const [name, received] of EVENTS) {
  test(`${name} com a fila vazia segue sem comentar`, async () => {
    const calls = api({ runs: { 'issue-request.yml': [finished()], 'issue-size-set.yml': [finished({ conclusion: 'failure' })] } })
    await run(received)
    assert.equal(dispatched(calls).length, 1)
    assert.deepEqual(posted(calls), [])
  })

  for (const workflow of QUEUE_WORKFLOWS) {
    for (const status of ['in_progress', 'queued', 'pending', 'waiting', 'requested']) {
      test(`${name} avisa a fila quando ${workflow} tem execução ${status}`, async () => {
        const calls = api({ runs: { [workflow]: [running({ status })] } })
        await run(received)
        assert.equal(posted(calls).length, 1)
        assert.match(posted(calls)[0], QUEUED)
      })
    }
  }

  test(`${name} consulta a fila antes de encaminhar, para não contar o próprio pedido`, async () => {
    const calls = api()
    await run(received)
    const last = calls.map((call) => call.where.includes('/runs')).lastIndexOf(true)
    assert.equal(last < calls.findIndex((call) => call.where.endsWith('/dispatches')), true)
  })

  for (const [how, queue] of [['falha', { payload: {}, status: 404 }], ['vem sem a lista', { payload: { message: 'x' }, status: 200 }]]) {
    test(`${name}: quando a consulta da fila ${how}, o aviso sai sem falar em fila`, async () => {
      const calls = api({ queue })
      await run(received)
      assert.equal(dispatched(calls).length, 1)
      assert.equal(posted(calls).length, 1)
      assert.match(posted(calls)[0], /^Recebi o pedido\. Respondo aqui\./)
      assert.doesNotMatch(posted(calls)[0], /fila/)
    })
  }
}

test('o aviso de revisão continua levando a marca de recebido', async () => {
  const calls = api({ runs: { 'issue-claude-agent.yml': [running()] } })
  await run(reviewEvent)
  assert.match(posted(calls)[0], /<!-- jerry-recebido:review:50 -->$/)
})

for (const [name, extra] of [['na fila', running({ status: 'pending', display_title: SAME })], ['terminada', finished({ display_title: SAME })]]) {
  test(`outro evento da revisão já encaminhada em silêncio, com a execução ${name}, não encaminha nem comenta`, async () => {
    const calls = api({ runs: { 'issue-request.yml': [extra] } })
    await run(reviewEvent)
    assert.deepEqual(dispatched(calls), [])
    assert.deepEqual(posted(calls), [])
  })
}

test('revisão já respondida não é encaminhada de novo', async () => {
  const calls = api({ replies: [{ user: BOT, body: 'Feito.\n<!-- jerry-pedido:review:50 -->' }] })
  await run(reviewEvent)
  assert.deepEqual(dispatched(calls), [])
})

for (const conclusion of ['failure', 'cancelled']) {
  test(`execução anterior da mesma revisão que terminou em ${conclusion} não conta como encaminhada`, async () => {
    const calls = api({ runs: { 'issue-request.yml': [finished({ conclusion, display_title: SAME })] } })
    await run(reviewEvent)
    assert.equal(dispatched(calls).length, 1)
  })
}

test('primeiro evento encaminhado em silêncio e o segundo sem conseguir ler os comentários: nenhum aviso de falha', async () => {
  const calls = api({ runs: { 'issue-request.yml': [finished({ display_title: SAME })] } })
  const original = global.fetch
  global.fetch = async (url, options = {}) => (String(url).includes('/issues/3/comments') && !options.method ? { ok: false, status: 404, json: async () => ({}) } : original(url, options))
  await assert.rejects(run(reviewEvent))
  assert.deepEqual(posted(calls), [])
})

test('encaminhamento que falha, sem execução anterior, continua avisando', async () => {
  const calls = api({ dispatchStatus: 404 })
  await assert.rejects(run(reviewEvent))
  assert.match(posted(calls).join(), /Não consegui encaminhar/)
})

test('a lista de fluxos da fila é a dos que dividem o grupo do Jerry', () => {
  const folder = path.join(h.repoRoot, '.github', 'workflows')
  const sharing = fs.readdirSync(folder).filter((file) => /^\s*group: issue-agent$/m.test(fs.readFileSync(path.join(folder, file), 'utf8')))
  assert.deepEqual([...QUEUE_WORKFLOWS].sort(), sharing.sort())
})

test('o nome da execução do pedido traz o pull request e a chave, que é o que o porteiro procura', () => {
  const flow = fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'issue-request.yml'), 'utf8')
  assert.equal(flow.match(/^run-name: (.*)$/m)[1], "Pedido do PR ${{ inputs.pull }} (${{ inputs.review && format('review:{0}', inputs.review) || format('comment:{0}', inputs.comment) }})")
})

for (const [name, extra] of [['não veio de um encaminhamento', { event: 'push' }], ['roda o fluxo de outra branch', { head_branch: 'feat/1-x' }]]) {
  test(`execução com o mesmo título que ${name} não conta como encaminhada`, async () => {
    const calls = api({ runs: { 'issue-request.yml': [finished({ display_title: SAME, ...extra })] } })
    await run(reviewEvent)
    assert.equal(dispatched(calls).length, 1)
  })
}
