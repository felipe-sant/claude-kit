const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const agentDir = path.join(h.repoRoot, '.github', 'issue-agent')
const { check } = require(path.join(agentDir, 'request-gate.js'))
const { compose, forgetsPoint, pendingFrom } = require(path.join(agentDir, 'request-publish.js'))
const { settle, MAX_ROUNDS } = require(path.join(agentDir, 'request-pending.js'))
const { buildReply, parseResult } = require(path.join(agentDir, 'request-contract.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User', login: 'dono' }
const JERRY = { id: 361794406, type: 'Bot', login: 'jerry-the-helper[bot]' }
const PULL_API = `https://api.github.com/repos/${REPOSITORY}/pulls/3`
const MENTION = '@jerry-the-helper'
const SEEDS = 400
const ROUNDS = 8
const originalFetch = global.fetch
const originalEnv = { ...process.env }

afterEach(() => {
  global.fetch = originalFetch
  process.env = { ...originalEnv }
})

const tokensIn = (text) => String(text || '').match(/tk\d+x/g) || []

const labelsIn = (text) => [...new Set([...String(text).matchAll(/\[P(\d+)\]/g)].map((match) => Number(match[1])))]

function world() {
  const state = { issue: [], reviews: [], lines: [], edits: {}, clock: 0, ids: 100 }
  const stamp = () => new Date(Date.UTC(2026, 11, 25, 0, 0, (state.clock += 1))).toISOString()
  const nextId = () => (state.ids += 1)
  state.say = (user, body) => {
    const id = nextId()
    const made = { id, node_id: `I_${id}`, user, body, created_at: stamp(), issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/3` }
    state.issue.push(made)
    return made
  }
  state.review = (body, bodies) => {
    const id = nextId()
    state.reviews.push({ id, node_id: `R_${id}`, user: OWNER, body, submitted_at: stamp(), state: 'COMMENTED', pull_request_url: PULL_API })
    const made = bodies.map((text, index) => {
      const lineId = nextId()
      return { id: lineId, node_id: `C_${lineId}`, user: OWNER, body: text, path: 'a.md', line: index + 1, diff_hunk: '@@\n+x', pull_request_review_id: id, created_at: stamp() }
    })
    state.lines.push(...made)
    return { id, lines: made }
  }
  state.tamper = (nodeId) => { state.edits[nodeId] = { lastEditedAt: stamp(), editor: { databaseId: 12 } } }
  return state
}

function serve(state) {
  process.env.GITHUB_REPOSITORY = REPOSITORY
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+&page=\d+/, '')
    const sent = options.body ? JSON.parse(options.body) : undefined
    const answer = (payload) => ({ ok: payload !== undefined, status: payload === undefined ? 404 : 200, json: async () => payload })
    if (where === '/graphql') return answer(h.conversationGraphql(sent, state.edits) || { data: { node: state.edits[sent.variables.id] || { lastEditedAt: null } } })
    const single = where.match(/\/issues\/comments\/(\d+)$/)
    if (single) return answer(state.issue.find((item) => item.id === Number(single[1])))
    if (where.endsWith('/issues/3/comments')) return answer([...state.issue])
    if (where.endsWith('/pulls/3/reviews')) return answer([...state.reviews])
    if (where.endsWith('/pulls/3/comments')) return answer([...state.lines])
    if (where.endsWith('/pulls/3')) return answer({ state: 'open', user: OWNER, body: '', node_id: 'P', created_at: new Date(Date.UTC(2026, 11, 24)).toISOString(), head: { ref: 'feat/1-x', sha: 'a', repo: { full_name: REPOSITORY } } })
    if (where.endsWith('/git/ref/heads/main')) return answer({ object: { sha: 'b' } })
    return answer({ id: 1 })
  }
}

const receive = (state, asked) => check({ repository: REPOSITORY, number: 3, ...(asked.reviewId ? { reviewId: asked.reviewId } : { commentId: asked.commentId }), ownerId: OWNER.id, token: 'fluxo' })

function pendingOf(received) {
  const work = received.pendingWork
  return pendingFrom({ PENDING: work.pendentes, INHERITED: String(work.herdado), ACCUSE: String(work.cobrar), LOST: String(work.perdidos), QUESTION: work.pergunta, NOTES: work.notas, BARE: String(received.bare), GONE: work.sumidos })
}

function reply(state, asked, received, { outcome, points = [], ran = true, question = false }) {
  const pending = pendingOf(received)
  pending.accuse = pending.accuse && ran
  const forgotten = outcome === 'atualizada' && forgetsPoint(pending, points)
  const final = forgotten ? 'pendente-esquecido' : outcome
  const tally = compose({ pending, outcome: final, points, question, unproven: false, repository: REPOSITORY, number: 3 })
  const body = buildReply({ key: asked.key, outcome: final, result: { points }, changedFiles: ['a.md'], pending: tally })
  state.say(JERRY, body)
  return { body, final }
}

function markOf(body) {
  const mark = body.match(/<!-- jerry-pendentes:((?:comment|review):[^/]*)\/([0-9,]+)\//)
  return mark ? mark[2].split(',').map(Number) : []
}

function registryOf(body) {
  const encoded = body.match(/<!-- jerry-pontos:([A-Za-z0-9+/=]+) -->/)?.[1]
  return encoded ? JSON.parse(Buffer.from(encoded, 'base64').toString()) : { p: {}, f: [] }
}

function textOfPoint(state, entry) {
  if (!entry) return ''
  if (entry.c === undefined) return entry.t
  const [kind, id] = String(entry.c).split(':')
  if (kind === 'comment') return state.issue.find((item) => item.id === Number(id))?.body
  if (kind === 'review') return state.reviews.find((item) => item.id === Number(id))?.body
  return state.lines.find((item) => item.id === entry.c)?.body
}

const point = (kind, text, ...refs) => ({ kind, text, ...(refs.length > 0 ? { refs: refs.map((number) => `P${number}`) } : {}) })

const last = (state) => state.issue.filter((item) => item.user === JERRY).at(-1).body

async function ask(state, body) {
  const made = state.say(OWNER, body)
  const asked = { commentId: made.id, key: `comment:${made.id}` }
  return { asked, received: await receive(state, asked) }
}

async function submit(state, body, bodies) {
  const made = state.review(body, bodies)
  const asked = { reviewId: made.id, key: `review:${made.id}` }
  return { asked, received: await receive(state, asked), made }
}

async function opened() {
  const state = world()
  serve(state)
  const first = await ask(state, `${MENTION} faz ALFA`)
  reply(state, first.asked, first.received, { outcome: 'pergunta', points: [point('precisa-de-resposta', 'qual?')] })
  return state
}

const sectionOf = (body) => body.replace(/<!--[\s\S]*?-->/g, '')

test('o texto da revisão que chega no meio da cadeia não se perde quando o agente cai', async () => {
  const state = await opened()
  const review = await submit(state, `${MENTION} ALFA assim. Faz também BETA`, [`${MENTION} GAMA`])
  const [, line, text] = markOf(last(state)).concat(markOf(reply(state, review.asked, review.received, { outcome: 'falhou', ran: false }).body))
  assert.ok(line && text)
  const next = await ask(state, `${MENTION} e aí?`)
  assert.match(next.received.request, /\[P\d+\][\s\S]*Faz também BETA/)
  assert.match(next.received.request, /GAMA/)
})

test('o texto da revisão que chega no meio da cadeia continua pendente quando a resposta é uma pergunta', async () => {
  const state = await opened()
  const review = await submit(state, `${MENTION} Faz também BETA`, [`${MENTION} GAMA`])
  const { body } = reply(state, review.asked, review.received, { outcome: 'pergunta', points: [point('precisa-de-resposta', 'qual?', 2)] })
  assert.equal(markOf(body).length, 3)
  assert.match(sectionOf(body), /texto da revisão/)
})

test('comentário geral no meio da cadeia que termina sem resultado ganha número e é listado', async () => {
  const state = await opened()
  const second = await ask(state, `${MENTION} faz também BETA`)
  const { body } = reply(state, second.asked, second.received, { outcome: 'falhou', ran: false })
  assert.deepEqual(markOf(body), [1, 2])
  assert.match(sectionOf(body), /ponto 2[^\n]*BETA/)
})

test('o teto de rodadas cita também o comentário geral que chegou na cadeia', async () => {
  const state = await opened()
  let body = ''
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const next = await ask(state, `${MENTION} faz também ITEM${round}`)
    body = reply(state, next.asked, next.received, { outcome: 'falhou', ran: false }).body
  }
  assert.match(sectionOf(body), new RegExp(`${MAX_ROUNDS} rodadas[^\\n]*ponto ${MAX_ROUNDS + 1}`))
})

test('resposta do Jerry editada por outra pessoa é avisada mesmo sem pendência nova', async () => {
  const state = await opened()
  state.tamper(state.issue.at(-1).node_id)
  const next = await ask(state, `${MENTION} faz BETA`)
  const { body } = reply(state, next.asked, next.received, { outcome: 'atualizada', points: [point('mudou', 'BETA')] })
  assert.match(sectionOf(body), /Não consegui reler 1 mensagem/)
})

test('linha só com a marcação, sem cadeia, não vira ponto e não trava o pedido seguinte', async () => {
  const state = world()
  serve(state)
  const review = await submit(state, '', [MENTION])
  const { body } = reply(state, review.asked, review.received, { outcome: 'atualizada', ran: false })
  assert.doesNotMatch(body, /Ainda por fazer|jerry-pendentes:review/)
  const next = await ask(state, `${MENTION} faz BETA`)
  assert.equal(next.received.pendingWork.herdado, false)
})

for (const kind of ['impossivel', 'recusou', 'retirado']) {
  test(`na primeira resposta com pergunta, o ponto ${kind} não fica por fazer`, async () => {
    const state = world()
    serve(state)
    const review = await submit(state, '', [`${MENTION} ALFA`, 'BETA'])
    const { body } = reply(state, review.asked, review.received, { outcome: 'pergunta', points: [point(kind, 'ALFA', 1), point('precisa-de-resposta', 'qual?', 2)] })
    assert.deepEqual(markOf(body), [2])
  })
}

for (const kind of ['recusou', 'retirado']) {
  test(`item ${kind} de um comentário geral não volta como pedido inteiro`, async () => {
    const state = world()
    serve(state)
    const first = await ask(state, `${MENTION} faz ALFA e BETA`)
    const { body } = reply(state, first.asked, first.received, { outcome: 'atualizada', points: [point(kind, 'ALFA'), point('nao-fez', 'BETA')] })
    assert.deepEqual(markOf(body), [1])
    assert.deepEqual(registryOf(body).f, ['ALFA'])
    const next = await ask(state, `${MENTION} e aí?`)
    assert.doesNotMatch(next.received.request, /\[P1\][^\n]*ALFA e BETA/)
    assert.match(next.received.request, /Já feitos ou tirados[\s\S]*Texto do pedido original[^\n]*ALFA e BETA/)
  })
}

test('o que foi feito fica guardado para não ser refeito', async () => {
  const state = await opened()
  const next = await ask(state, `${MENTION} pode ser azul`)
  const { body } = reply(state, next.asked, next.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA pronto', 1), point('nao-fez', 'BETA', 2)] })
  assert.deepEqual(registryOf(body).f, ['ALFA pronto'])
})

test('marcação sozinha numa cadeia aberta não encerra nada, mesmo com o agente dizendo que fez', async () => {
  const state = await opened()
  const next = await ask(state, MENTION)
  const { body } = reply(state, next.asked, next.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('mudou', 'outro')] })
  assert.deepEqual(markOf(body), [1])
})

test('a pergunta de confirmação de regra não manda repetir o pedido', () => {
  const body = buildReply({ key: 'comment:7', outcome: 'spec-aprovada', result: { points: [] }, askToConfirm: ['RN-01'] })
  assert.doesNotMatch(body, /não ficou guardado/)
})

test('o ponto de origem só fecha quando todos os que o citam fecham', () => {
  const notes = Buffer.from(JSON.stringify({ p: { 1: { c: 'comment:7', k: 'comment:7', n: 1 } }, f: [] })).toString('base64')
  const pending = { keys: 'comment:7', open: '1', last: 1, base: 1, inherited: false, accuse: false, notes }
  assert.deepEqual(settle({ ...pending, outcome: 'atualizada', points: [point('mudou', 'a', 1), point('nao-fez', 'b', 1)] }).open, [1])
})

function random(seed) {
  let value = seed
  const next = () => {
    value = (value + 0x6d2b79f5) | 0
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  return { chance: (share) => next() < share, below: (size) => Math.floor(next() * size), pick: (list) => list[Math.floor(next() * list.length)] }
}

function ownerTurn(context) {
  const { state, dice, word } = context
  const phrase = () => (dice.chance(0.2) ? `${word()} e ${word()}` : word())
  if (dice.chance(0.12)) return { kind: 'comment', body: MENTION, bare: true }
  if (dice.chance(0.55)) return { kind: 'comment', body: `${MENTION} ${phrase()}` }
  if (dice.chance(0.08)) return { kind: 'review', body: '', lines: [MENTION], bare: true }
  const count = dice.below(3) + 1
  const lines = Array.from({ length: count }, (_, index) => (index === 0 ? `${MENTION} ${phrase()}` : dice.chance(0.1) ? MENTION : phrase()))
  const body = state.lines.length >= 0 && dice.chance(0.6) ? `${MENTION} ${dice.chance(0.5) ? 'arruma ai' : phrase()}` : ''
  return { kind: 'review', body, lines }
}

function meddle(context) {
  const { state, dice, live, word } = context
  if (state.lines.length > 0 && dice.chance(0.08)) {
    const line = dice.pick(state.lines)
    state.lines.splice(state.lines.indexOf(line), 1)
    tokensIn(line.body).forEach((token) => live.delete(token))
  }
  if (state.lines.length > 0 && dice.chance(0.06)) {
    const line = dice.pick(state.lines)
    const tracked = tokensIn(line.body).filter((token) => live.has(token))
    if (tracked.length === 0) return
    tracked.forEach((token) => live.delete(token))
    const fresh = word()
    line.body = fresh
    live.add(fresh)
  }
}

function meddleText(context) {
  const { state, dice, live, word, erased } = context
  const newest = state.issue.filter((item) => item.user === JERRY).at(-1)
  if (!newest) return
  const registry = registryOf(newest.body)
  const open = markOf(newest.body).map((number) => String(registry.p[number]?.c))
  const listed = state.issue.filter((item) => open.includes(`comment:${item.id}`))
  if (listed.length === 0) return
  const chosen = dice.pick(listed)
  if (dice.chance(0.04)) {
    state.issue.splice(state.issue.indexOf(chosen), 1)
    tokensIn(chosen.body).forEach((token) => erased.add(token))
    return
  }
  if (!dice.chance(0.06) || !tokensIn(chosen.body).some((token) => live.has(token))) return
  tokensIn(chosen.body).forEach((token) => live.delete(token))
  const fresh = word()
  chosen.body = `${MENTION} ${fresh}`
  live.add(fresh)
}

function agentTurn(context, received, turn) {
  const { state, dice, cooperative } = context
  if (!cooperative && dice.chance(0.2)) return { outcome: dice.pick(['falhou', 'moveu', 'checagem-falhou']), ran: false, points: [] }
  if (turn.bare && !cooperative && dice.chance(0.5)) return { outcome: 'atualizada', ran: false, points: [] }
  const work = received.pendingWork
  const registry = registryOf(`<!-- jerry-pontos:${work.notas} -->`)
  const [, open] = work.pendentes.split('/')
  const numbers = open.split(',').filter(Boolean).map(Number)
  const cited = work.herdado ? labelsIn(received.request).filter((number) => numbers.includes(number)) : numbers
  const outcome = cooperative ? 'atualizada' : dice.pick(['atualizada', 'atualizada', 'atualizada', 'respondida', 'pergunta', 'falhou', 'checagem-falhou', 'em-dia'])
  const kindFor = () => (cooperative ? 'mudou' : dice.pick(['mudou', 'mudou', 'mudou', 'nao-fez', 'nao-fez', 'respondeu', 'retirado', 'impossivel', 'recusou']))
  const points = []
  for (const number of cited) {
    if (!cooperative && cited.length > 1 && dice.chance(0.12)) continue
    const entry = registry.p[number]
    const words = tokensIn(textOfPoint(state, entry))
    const isCurrentText = !work.herdado && entry?.c === turn.key
    if (entry?.a && words.length === 0 && dice.chance(0.7)) points.push(noRequest(number))
    else if (isCurrentText && dice.chance(0.7)) words.forEach((token) => points.push(point(kindFor(), token)))
    else points.push(point(kindFor(), words.join(' ') || 'sem texto', number))
  }
  if (!cooperative && dice.chance(0.15)) points.filter((entry) => entry.kind !== 'sem-pedido' && dice.chance(0.5)).forEach((entry) => delete entry.refs)
  if (outcome === 'pergunta') points.push(point('precisa-de-resposta', 'qual?'))
  if (points.length === 0) points.push(numbers.length > 0 ? point('nao-fez', 'nada', numbers[0]) : point('respondeu', 'nada'))
  return { outcome, ran: true, points }
}

const SETTLED = ['retirado', 'impossivel', 'recusou']

function closedBy(outcome, points) {
  if (points.some((entry) => entry.kind === 'precisa-de-resposta') || outcome === 'pergunta') return SETTLED
  if (outcome === 'atualizada') return ['mudou', 'respondeu', ...SETTLED]
  return outcome === 'respondida' || outcome === 'em-dia' ? ['respondeu', ...SETTLED] : []
}

async function converse(seed) {
  const dice = random(seed)
  const state = world()
  serve(state)
  let words = 0
  const word = () => `tk${(words += 1)}x`
  const live = new Set()
  const done = new Set()
  const erased = new Set()
  const context = { state, dice, word, live, done, erased, cooperative: false }
  const trail = []
  const fail = (message) => `semente ${seed}, rodada ${trail.length}: ${message}\n${trail.join('\n')}`
  let tampered = false
  let gone = false
  for (let round = 0; round < ROUNDS + MAX_ROUNDS + 2; round += 1) {
    context.cooperative = round >= ROUNDS
    if (context.cooperative && markOf(state.issue.filter((item) => item.user === JERRY).at(-1)?.body || '').length === 0) return
    if (!context.cooperative) meddle(context)
    if (!context.cooperative) meddleText(context)
    const jerry = state.issue.filter((item) => item.user === JERRY)
    if (!context.cooperative && !tampered && jerry.length > 0 && dice.chance(0.04)) {
      state.tamper(dice.pick(jerry).node_id)
      tampered = true
    }
    if (!context.cooperative && dice.chance(0.04)) state.say(OWNER, `<!-- jerry-pendentes:comment:1/9/9/9 --> ${MENTION}`)
    const turn = context.cooperative ? { kind: 'comment', body: `${MENTION} segue` } : ownerTurn(context)
    const before = markOf(jerry.at(-1)?.body || '')
    const made = turn.kind === 'comment' ? await ask(state, turn.body) : await submit(state, turn.body, turn.lines)
    turn.key = made.asked.key
    if (!made.received.go) continue
    const spoken = turn.bare || context.cooperative ? [] : tokensIn([turn.body, ...(turn.lines || [])].join(' '))
    spoken.forEach((token) => live.add(token))
    const agent = agentTurn(context, made.received, turn)
    const { body, final } = reply(state, made.asked, made.received, agent)
    const marked = markOf(body)
    const registry = registryOf(body)
    const text = sectionOf(body)
    trail.push(`${turn.kind} ${JSON.stringify([turn.body, turn.lines])} -> ${final} ${JSON.stringify(agent.points)} aberto ${marked}`)
    if (made.received.pendingWork.herdado) {
      const labels = labelsIn(made.received.request)
      const work = made.received.pendingWork
      if (!turn.bare) before.filter((number) => !work.sumidos.split(',').includes(String(number))).forEach((number) => assert.ok(work.perdidos > 0 || labels.includes(number), fail(`o ponto ${number} não chegou ao agente`)))
    }
    if (final === 'atualizada' && !turn.bare && made.received.pendingWork.cobrar && made.received.pendingWork.perdidos === 0 && agent.ran) {
      const cited = agent.points.flatMap((entry) => entry.refs || [])
      const known = registryOf(`<!-- jerry-pontos:${made.received.pendingWork.notas} -->`).p
      labelsIn(made.received.request).filter((number) => before.includes(number) && !known[number]?.a).forEach((number) => assert.ok(cited.includes(`P${number}`), fail(`enviou sem tratar o ponto ${number}`)))
    }
    const closing = turn.bare ? [] : closedBy(final, agent.points)
    const handled = new Map()
    const isSole = !made.received.pendingWork.herdado && made.received.pendingWork.pendentes.split('/')[1].split(',').length === 1
    agent.points.forEach((entry) => tokensIn(entry.text).forEach((token) => handled.set(token, (handled.get(token) ?? true) && closing.includes(entry.kind) && (isSole || Boolean(entry.refs)))))
    for (const [token, isClosed] of handled) {
      if (!isClosed || !live.has(token)) continue
      live.delete(token)
      done.add(token)
    }
    const carried = new Set(marked.flatMap((number) => tokensIn(textOfPoint(state, registry.p[number]))))
    const isStored = !/não ficou guardado/.test(body)
    const isDropped = /rodadas, então tirei/.test(body)
    const isLost = /Não consegui reler/.test(body)
    gone = gone || isLost
    if (!isStored) spoken.forEach((token) => live.delete(token))
    if (isDropped) live.clear()
    if (tampered && isLost) [...live].filter((token) => !carried.has(token)).forEach((token) => live.delete(token))
    for (const [quote] of text.matchAll(/Não tratei o texto da revisão: "[^"]*"/g)) tokensIn(quote).forEach((token) => live.delete(token))
    for (const token of erased) {
      if (!live.has(token) || carried.has(token)) continue
      assert.ok(isLost, fail(`${token} saiu de um comentário apagado sem aviso`))
      live.delete(token)
    }
    for (const token of live) assert.ok(carried.has(token), fail(`${token} se perdeu`))
    for (const token of done) {
      if (tampered || !carried.has(token)) continue
      assert.ok(registry.f.some((entry) => entry.includes(token)), fail(`${token} voltou como pendente sem constar como feito`))
    }
    if (marked.length > 0) assert.equal((text.split('Ainda por fazer')[1]?.match(/^- /gm) || []).length, marked.length, fail('a resposta não lista todos os pendentes'))
  }
  assert.deepEqual(markOf(state.issue.filter((item) => item.user === JERRY).at(-1).body), [], fail('a cadeia não acabou'))
}

test(`em ${SEEDS} conversas geradas com semente fixa, nenhum pedido some, volta depois de feito ou trava a cadeia`, async () => {
  for (let seed = 1; seed <= SEEDS; seed += 1) await converse(seed)
})

test('as instruções dizem que o texto atual e o da revisão têm número e como citá-los', () => {
  const prompt = fs.readFileSync(path.join(agentDir, 'request-prompt.md'), 'utf8')
  for (const expected of [/texto da revisão[^\n]*ponto seguinte ao último comentário/i, /pedido atual[^\n]*número[^\n]*cite/i, /esclarece[^\n]*os dois números/i]) assert.match(prompt, expected)
})

test('um registro de pontos ilegível não derruba a conferência nem some com a lista', async () => {
  const state = await opened()
  const jerry = state.issue.at(-1)
  jerry.body = jerry.body.replace(/jerry-pontos:[A-Za-z0-9+/=]+/, `jerry-pontos:${Buffer.from('{').toString('base64')}`)
  const next = await ask(state, `${MENTION} pode ser azul`)
  assert.equal(next.received.go, true)
  assert.match(next.received.request, /\[P1\]/)
})

test('linha só com a marcação em uma revisão com pedidos não vira ponto', async () => {
  const state = world()
  serve(state)
  const review = await submit(state, '', [`${MENTION} ALFA`, MENTION])
  const { body } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1)] })
  assert.deepEqual(markOf(body), [])
  assert.doesNotMatch(body, /Ainda por fazer/)
})

test('o aviso de mensagem que não deu para reler sai uma vez só', async () => {
  const state = await opened()
  state.tamper(state.issue.at(-1).node_id)
  const second = await ask(state, `${MENTION} faz BETA`)
  reply(state, second.asked, second.received, { outcome: 'atualizada', points: [point('mudou', 'BETA')] })
  const third = await ask(state, `${MENTION} faz GAMA`)
  const { body } = reply(state, third.asked, third.received, { outcome: 'atualizada', points: [point('mudou', 'GAMA')] })
  assert.doesNotMatch(body, /Não consegui reler/)
})

const noRequest = (number) => point('sem-pedido', 'só abre a revisão', number)

async function openedReview(body, bodies) {
  const state = world()
  serve(state)
  const review = await submit(state, body, bodies)
  return { state, review }
}

test('abertura sem pedido próprio fecha com as linhas feitas, sem linha a mais na resposta', async () => {
  const { state, review } = await openedReview(`${MENTION} arruma ai`, ['ALFA'])
  const { body, final } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), noRequest(2)] })
  assert.equal(final, 'atualizada')
  assert.deepEqual(markOf(body), [])
  assert.doesNotMatch(body, /só abre a revisão|arruma ai|Ainda por fazer|Não tratei/)
})

test('abertura sem pedido próprio não fica pendente junto com a linha que falta', async () => {
  const { state, review } = await openedReview(`${MENTION} Corrige ai`, ['ALFA', 'BETA'])
  const { body } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('nao-fez', 'BETA', 2), noRequest(3)] })
  assert.deepEqual(markOf(body), [2])
  assert.doesNotMatch(body, /só abre a revisão|Corrige ai/)
  assert.deepEqual(registryOf(body).f, ['ALFA'])
})

test('abertura com pedido que ficou por fazer continua cobrada', async () => {
  const { state, review } = await openedReview(`${MENTION} Faz também BETA`, ['ALFA'])
  const { body } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('nao-fez', 'BETA', 2)] })
  assert.deepEqual(markOf(body), [2])
})

test('abertura esquecida pelo agente não barra o envio e o dono é avisado com o texto dela', async () => {
  const { state, review } = await openedReview(`${MENTION} Faz também BETA`, ['ALFA'])
  const { body, final } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1)] })
  assert.equal(final, 'atualizada')
  assert.deepEqual(markOf(body), [])
  assert.match(sectionOf(body), /Não tratei o texto da revisão: "Faz também BETA"/)
})

test('abertura esquecida segue na lista enquanto há linha pendente e nunca barra o envio depois', async () => {
  const { state, review } = await openedReview(`${MENTION} Faz também BETA`, ['ALFA', 'GAMA'])
  const first = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('nao-fez', 'GAMA', 2)] })
  assert.deepEqual(markOf(first.body), [2, 3])
  const next = await ask(state, `${MENTION} vai`)
  const second = reply(state, next.asked, next.received, { outcome: 'atualizada', points: [point('mudou', 'GAMA', 2), point('mudou', 'vai', 4)] })
  assert.equal(second.final, 'atualizada')
  assert.deepEqual(markOf(second.body), [])
  assert.match(sectionOf(second.body), /Não tratei o texto da revisão: "Faz também BETA"/)
})

for (const [name, target] of [['uma linha', 1], ['um comentário geral', undefined]]) {
  test(`dizer que ${name} não traz pedido não fecha o ponto`, async () => {
    const state = world()
    serve(state)
    const made = target ? await submit(state, '', [`${MENTION} ALFA`]) : await ask(state, `${MENTION} faz ALFA`)
    const item = target ? noRequest(target) : point('sem-pedido', 'nada')
    const { body } = reply(state, made.asked, made.received, { outcome: 'atualizada', points: [item] })
    assert.deepEqual(markOf(body), [1])
  })
}

test('o resultado aceita a marca de sem pedido e as instruções dizem quando usar', () => {
  assert.ok(parseResult(JSON.stringify({ update: false, points: [noRequest(2)] })))
  const prompt = fs.readFileSync(path.join(agentDir, 'request-prompt.md'), 'utf8')
  assert.match(prompt, /abertura[^\n]*sem pedido próprio[^\n]*`sem-pedido`/i)
})

test('item sem número não fecha o texto da revisão que o agente não citou', async () => {
  const { state, review } = await openedReview(`${MENTION} Faz também BETA`, ['ALFA', 'GAMA'])
  const { body } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('nao-fez', 'GAMA', 2), point('respondeu', 'outra coisa')] })
  assert.deepEqual(markOf(body), [2, 3])
  assert.match(sectionOf(body), /texto da revisão[^\n]*BETA/)
})

test('com as linhas feitas, o item sem número não esconde a abertura não citada', async () => {
  const { state, review } = await openedReview(`${MENTION} Faz também BETA`, ['ALFA'])
  const { body } = reply(state, review.asked, review.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('respondeu', 'outra coisa')] })
  assert.match(sectionOf(body), /Não tratei o texto da revisão: "Faz também BETA"/)
})

test('item sem número não fecha o comentário geral não citado no meio da cadeia', async () => {
  const state = await opened()
  const next = await ask(state, `${MENTION} faz BETA`)
  const { body } = reply(state, next.asked, next.received, { outcome: 'atualizada', points: [point('mudou', 'ALFA', 1), point('respondeu', 'outra coisa')] })
  assert.deepEqual(markOf(body), [2])
  assert.match(sectionOf(body), /ponto 2[^\n]*BETA/)
})

test('em pedido único, sem cadeia, o item sem número é dele', async () => {
  const state = world()
  serve(state)
  const made = await ask(state, `${MENTION} faz BETA`)
  const { body } = reply(state, made.asked, made.received, { outcome: 'atualizada', points: [point('mudou', 'BETA')] })
  assert.deepEqual(markOf(body), [])
  assert.doesNotMatch(body, /Ainda por fazer/)
})

test('as instruções mandam citar sempre o número', () => {
  assert.match(fs.readFileSync(path.join(agentDir, 'request-prompt.md'), 'utf8'), /cite sempre o número[^\n]*sem número não fecha/i)
})
