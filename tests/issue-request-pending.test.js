const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')

const agentDir = path.join(h.repoRoot, '.github', 'issue-agent')
const { check, writeCheck } = require(path.join(agentDir, 'request-gate.js'))
const { settle, pendingSection, MAX_ROUNDS } = require(path.join(agentDir, 'request-pending.js'))
const { buildReply, parseResult } = require(path.join(agentDir, 'request-contract.js'))

const REPOSITORY = 'dono/repo'
const OWNER = { id: 10, type: 'User', login: 'dono' }
const JERRY = { id: 361794406, type: 'Bot', login: 'jerry-the-helper[bot]' }
const originalFetch = global.fetch
const originalEnv = { ...process.env }

afterEach(() => {
  global.fetch = originalFetch
  process.env = { ...originalEnv }
  h.cleanup()
})

const at = (minute) => `2026-12-25T18:${String(minute).padStart(2, '0')}:00Z`
const PULL_API = `https://api.github.com/repos/${REPOSITORY}/pulls/3`
const LINES = ['Troca para Jery the Helper', 'aumenta mais esse texto', 'Coloca em vez dessa frase, o texto dessa imagem', 'Coloca esse arquivo em ingles']
const FIRST_ANSWER = '@jerry-the-helper\n\n3. esta escrito que o Jerry é mt maneiro\n1. Jerry com 2 R\n2. pode escrever oq vc quiser com quantas linhas vc quiser\n4. só aquela parte'
const SECOND_ANSWER = '@jerry-the-helper só a aquele arquivo, só traduza para ingles aquele arquivo'
const lines = LINES.map((body, index) => ({ id: 61 + index, node_id: `C_${61 + index}`, user: OWNER, body, path: 'segunda-prova.md', line: index + 1, diff_hunk: '@@\n+x', pull_request_review_id: 40, created_at: at(20) }))
const review = { id: 40, node_id: 'R_40', user: OWNER, body: '@jerry-the-helper arruma ai', submitted_at: at(21), state: 'COMMENTED', pull_request_url: PULL_API }
const comment = (id, user, body, minute) => ({ id, node_id: `I_${id}`, user, body, created_at: at(minute), issue_url: `https://api.github.com/repos/${REPOSITORY}/issues/3` })
const REGISTRY = Buffer.from(JSON.stringify({ p: Object.fromEntries([1, 2, 3, 4].map((number) => [number, { c: 60 + number, k: 'review:40' }])) })).toString('base64')
const asked = (id, keys, open, minute, text = 'Preciso da sua resposta.', last = 4) => comment(id, JERRY, `${text}\n\n<!-- jerry-pendentes:${keys}/${open}/${last}/4 -->\n<!-- jerry-pontos:${REGISTRY} -->\n\n<!-- jerry-pedido:${keys.split(',').at(-1)} -->`, minute)

const FIRST_REPLY = asked(1, 'review:40', '1,2,3,4', 24, 'Comentário 3: não consigo ver a imagem.')
const SECOND_REPLY = asked(3, 'review:40,comment:2', '1,2,3,4', 47, 'Comentário 4: qual parte?')
const CHAIN = [FIRST_REPLY, comment(2, OWNER, FIRST_ANSWER, 45), SECOND_REPLY]

function api({ comments = CHAIN, current = SECOND_ANSWER, edits = {}, reviews = [review] } = {}) {
  const request = comment(7, OWNER, current, 49)
  process.env.GITHUB_REPOSITORY = REPOSITORY
  global.fetch = async (url, options = {}) => {
    const where = String(url).replace('https://api.github.com', '').replace(/[?&]per_page=\d+&page=\d+/, '')
    const sent = options.body ? JSON.parse(options.body) : undefined
    const answer = (payload) => ({ ok: true, status: 200, json: async () => payload })
    if (where === '/graphql') return answer(h.conversationGraphql(sent, edits) || { data: { node: edits[sent.variables.id] || { lastEditedAt: null } } })
    const single = where.match(/\/issues\/comments\/(\d+)$/)
    if (single) return answer([...comments, request].find((item) => item.id === Number(single[1])))
    if (where.endsWith('/issues/3/comments') && !options.method) return answer([...comments, request])
    if (where.endsWith('/pulls/3/reviews')) return answer(reviews)
    if (where.endsWith('/pulls/3/comments')) return answer(lines)
    if (where.endsWith('/pulls/3')) return answer({ state: 'open', user: OWNER, body: '', node_id: 'P', created_at: at(1), head: { ref: 'feat/1-x', sha: 'a', repo: { full_name: REPOSITORY } } })
    if (where.endsWith('/git/ref/heads/main')) return answer({ object: { sha: 'b' } })
    return answer({ id: 1 })
  }
}

const run = () => check({ repository: REPOSITORY, number: 3, commentId: 7, ownerId: OWNER.id, token: 'fluxo' })

function written(result) {
  const dir = h.tempDir('pedido')
  const output = path.join(dir, 'saida')
  writeCheck(dir, output, result)
  const read = (name) => (fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), 'utf8') : '')
  return { request: read('request.txt'), previous: read('previous.txt'), pending: read('pending.json'), output: fs.readFileSync(output, 'utf8') }
}

test('a resposta do dono retoma o pedido inteiro, com o que ele já esclareceu nas rodadas anteriores', async () => {
  api()
  const { request, output } = written(await run())
  for (const [index, text] of LINES.entries()) assert.match(request, new RegExp(`\\[P${index + 1}\\] comentário ${index + 1}: ${text}`))
  assert.match(request, /Jerry com 2 R[\s\S]*mt maneiro|mt maneiro[\s\S]*Jerry com 2 R/)
  assert.ok(request.indexOf('Jerry com 2 R') < request.indexOf('só a aquele arquivo'))
  assert.doesNotMatch(request, /não consigo ver a imagem|qual parte/)
  assert.match(output, /^pendentes=review:40,comment:2,comment:7\/1,2,3,4,5\/5\/4$/m)
  assert.match(output, /^herdado=true$/m)
  assert.match(output, /^cobrar=true$/m)
})

test('as perguntas do Jerry e o arquivo de cada ponto vão como dado, fora do pedido', async () => {
  api()
  const { request, previous, pending } = written(await run())
  assert.match(previous, /não consigo ver a imagem[\s\S]*qual parte/)
  assert.deepEqual(JSON.parse(pending).itens.map((item) => [item.id, item.arquivo, item.linha]), [1, 2, 3, 4].map((n) => [`P${n}`, 'segunda-prova.md', n]))
  assert.doesNotMatch(request, /segunda-prova\.md/)
})

test('só o que continua aberto é retomado', async () => {
  api({ comments: [asked(1, 'review:40', '2,4', 24)] })
  const { request, output } = written(await run())
  assert.doesNotMatch(request, /\[P1\]|\[P3\]/)
  assert.match(request, /\[P2\][\s\S]*\[P4\]/)
  assert.match(output, /^pendentes=review:40,comment:7\/2,4,5\/5\/4$/m)
})

test('sem pendência o pedido segue como antes e a saída guarda só o pedido atual', async () => {
  api({ comments: [] })
  const { request, output, pending } = written(await run())
  assert.equal(request, SECOND_ANSWER)
  assert.equal(pending, '')
  assert.match(output, /^pendentes=comment:7\/1\/1\/1$/m)
  assert.match(output, /^herdado=false$/m)
  assert.match(output, /^cobrar=false$/m)
})

test('uma revisão nova conta um ponto por comentário dela', async () => {
  api({ comments: [] })
  const result = await check({ repository: REPOSITORY, number: 3, reviewId: 40, ownerId: OWNER.id, token: 'fluxo' })
  assert.match(written(result).output, /^pendentes=review:40\/1,2,3,4,5\/5\/4$/m)
})

test('a marca de nenhum pendente encerra a cadeia', async () => {
  api({ comments: [...CHAIN, comment(4, JERRY, 'Feito.\n<!-- jerry-pendentes:nenhum -->\n<!-- jerry-pedido:comment:6 -->', 48)] })
  assert.equal(written(await run()).request, SECOND_ANSWER)
})

test('resposta sem a marca, como uma recusa, não encerra a cadeia', async () => {
  api({ comments: [...CHAIN, comment(4, JERRY, 'Não consegui ler.\n<!-- jerry-pedido:comment:6 -->', 48)] })
  assert.match(written(await run()).request, /\[P1\]/)
})

test('a marca escrita por uma pessoa não cria pendência', async () => {
  api({ comments: [comment(1, OWNER, '<!-- jerry-pendentes:review:40/1 -->', 24)] })
  assert.equal(written(await run()).request, SECOND_ANSWER)
})

test('marcação sozinha depois da pergunta continua sendo atualizar e guarda os pendentes sem cobrar', async () => {
  api({ current: '@jerry-the-helper' })
  const result = await run()
  const { request, output } = written(result)
  assert.equal(result.bare, true)
  assert.equal(request, '@jerry-the-helper')
  assert.match(output, /^pendentes=review:40,comment:2\/1,2,3,4\/4\/4$/m)
  assert.match(output, /^herdado=true$/m)
  assert.match(output, /^cobrar=false$/m)
})

for (const [name, options] of [['o pedido original foi apagado', { reviews: [] }], ['a resposta do Jerry foi editada por outra pessoa', { edits: { I_3: { lastEditedAt: at(48), editor: { databaseId: 12 } } } }], ['uma resposta do dono foi editada por outra pessoa', { edits: { I_2: { lastEditedAt: at(48), editor: { databaseId: 12 } } } }]]) {
  test(`quando ${name}, o que não deu para reler é contado e avisado`, async () => {
    api(options)
    const { request, output } = written(await run())
    assert.match(output, /^perdidos=1$/m)
    assert.match(request, /Não consegui reler/)
  })
}

test('uma pergunta antiga da cadeia com marca de confirmação não vale para confirmar', async () => {
  api({ comments: [asked(1, 'review:40', '1', 24, 'Confirma?\n<!-- jerry-confirma:RN-01 -->'), comment(2, OWNER, FIRST_ANSWER, 45), SECOND_REPLY] })
  assert.equal((await run()).confirmable, undefined)
})

const point = (kind, ...refs) => ({ kind, text: 'x', refs })
const CHAINED = { keys: 'review:40,comment:7', open: '1,2,3', last: 3, base: 3, inherited: true, accuse: true }
const settled = (outcome, points, extra = {}) => settle({ ...CHAINED, ...extra, outcome, points })

test('os pontos da prova real: traduzir e deixar os outros como não fiz mantém os outros pendentes', () => {
  const result = settled('atualizada', [point('mudou', 'P3'), point('nao-fez', 'P1', 'P2')])
  assert.deepEqual([result.open, result.forgotten], [[1, 2], []])
  assert.match(result.marker, /<!-- jerry-pendentes:review:40,comment:7\/1,2\/3\/3 -->/)
})

test('ponto que a resposta nem cita é acusado e continua pendente', () => {
  const result = settled('atualizada', [point('mudou', 'P3')])
  assert.deepEqual([result.open, result.forgotten], [[1, 2], [1, 2]])
})

test('feito, respondido, recusado e retirado encerram a pendência', () => {
  const result = settled('atualizada', [point('mudou', 'P1'), point('respondeu', 'P2'), point('retirado', 'P3')])
  assert.deepEqual([result.open, result.marker], [[], '<!-- jerry-pendentes:nenhum -->'])
  assert.deepEqual(settled('respondida', [point('recusou', 'P1', 'P2'), point('retirado', 'P3')]).open, [])
})

for (const [outcome, kind] of [['respondida', 'mudou'], ['pergunta', 'respondeu'], ['checagem-falhou', 'mudou'], ['falhou', 'retirado']]) {
  test(`em ${outcome}, um ponto ${kind} não encerra a pendência`, () => assert.deepEqual(settled(outcome, [point(kind, 'P1', 'P2', 'P3')]).open, [1, 2, 3]))
}

test('a primeira pergunta abre a pendência com todos os pontos', () => {
  const result = settled('pergunta', [point('precisa-de-resposta')], { keys: 'review:40', open: '1,2', last: 2, base: 2, inherited: false, accuse: false })
  assert.deepEqual([result.marker, result.forgotten], ['<!-- jerry-pendentes:review:40/1,2/2/2 -->', []])
})

test('pedido atendido sem pergunta não grava marca nenhuma', () => {
  assert.equal(settled('atualizada', [point('mudou')], { inherited: false, accuse: false }).marker, '')
})

test('a resposta lista o que continua pendente e o que não foi citado, com o link do pedido', () => {
  const section = pendingSection({ repository: REPOSITORY, number: 3, keys: 'review:40,comment:7', base: 4, open: [1, 2], forgotten: [2], lost: 1 })
  assert.match(section, /Ainda por fazer \(\[pedido\]\(https:\/\/github\.com\/dono\/repo\/pull\/3#pullrequestreview-40\)\):\n- comentário 1\n- comentário 2/)
  assert.match(section, /Não tratei nesta resposta: comentário 2/)
  assert.match(section, /Não consegui reler 1/)
  assert.match(pendingSection({ repository: REPOSITORY, number: 3, keys: 'comment:9', base: 1, open: [1], forgotten: [], lost: 0 }), /#issuecomment-9[^\n]*\n- o pedido/)
  assert.equal(pendingSection({ repository: REPOSITORY, number: 3, keys: 'comment:9', base: 1, open: [], forgotten: [], lost: 0 }), '')
})

test('a resposta leva a seção e a marca, e com pendência não conta como atendida', () => {
  const body = buildReply({ key: 'comment:7', outcome: 'atualizada', changedFiles: ['a'], result: { points: [{ kind: 'mudou', text: 'x' }] }, pending: { section: 'SECAO', marker: '<!-- jerry-pendentes:review:40/1 -->', isOpen: true } })
  assert.match(body, /SECAO/)
  assert.match(body, /<!-- jerry-pendentes:review:40\/1 -->[\s\S]*<!-- jerry-pedido:comment:7 -->$/)
  assert.match(body, /<!-- jerry-resultado:parcial -->/)
})

test('o ponto retirado é aceito no resultado e aparece como tirado', () => {
  const raw = JSON.stringify({ update: false, points: [{ kind: 'retirado', text: 'o título', refs: ['P1'] }] })
  assert.deepEqual(parseResult(raw).points[0].refs, ['P1'])
  assert.match(buildReply({ key: 'comment:7', outcome: 'respondida', result: parseResult(raw) }), /Tirei, a seu pedido: o título/)
})

test('as instruções tratam os pendentes e não deixam perguntar o que é claro', () => {
  const prompt = fs.readFileSync(path.join(agentDir, 'request-prompt.md'), 'utf8')
  for (const expected of [/\[P1\][^\n]*continua valendo/i, /`refs`/, /só o dono retira[^\n]*`retirado`/i, /pending\.json[^\n]*dado/i, /"esse arquivo"[^\n]*arquivo do comentário/i, /não pergunte o que já está claro/i]) assert.match(prompt, expected)
})

test('o fluxo leva a pendência da conferência à publicação', () => {
  const flow = fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'issue-request.yml'), 'utf8')
  for (const [output, variable] of [['pendentes', 'PENDING'], ['herdado', 'INHERITED'], ['cobrar', 'ACCUSE'], ['perdidos', 'LOST'], ['pergunta', 'QUESTION'], ['notas', 'NOTES'], ['bare', 'BARE']]) {
    assert.match(flow, new RegExp(`${output}: \\$\\{\\{ steps\\.check\\.outputs\\.${output} \\}\\}`))
    assert.match(flow, new RegExp(`${variable}: \\$\\{\\{ needs\\.check\\.outputs\\.${output} \\}\\}`))
  }
})

test('as perguntas de uma cadeia já encerrada não voltam na seguinte', async () => {
  api({ comments: [asked(1, 'review:40', '1', 24, 'PERGUNTA VELHA'), comment(4, JERRY, 'Feito.\n<!-- jerry-pendentes:nenhum -->', 30), asked(5, 'review:40', '2', 40, 'PERGUNTA NOVA')] })
  const { previous } = written(await run())
  assert.match(previous, /PERGUNTA NOVA/)
  assert.doesNotMatch(previous, /PERGUNTA VELHA|Feito/)
})

test('um ponto feito em parte continua pendente', () => {
  assert.deepEqual(settled('atualizada', [point('mudou', 'P1', 'P2', 'P3'), point('nao-fez', 'P2')]).open, [2])
})

test('quando a resposta pede confirmação, nada é dado como resolvido', () => {
  assert.deepEqual(settled('respondida', [point('respondeu', 'P1', 'P2', 'P3')], { question: true }).open, [1, 2, 3])
})

const REAL_LAST = [point('mudou', 'P4'), { kind: 'nao-fez', text: 'agora você pediu só a tradução', refs: ['P1', 'P2', 'P3'] }]

test('a última resposta do caso real não descarta os pontos 1, 2 e 3', () => {
  const result = settle({ keys: 'review:40,comment:2,comment:7', open: '1,2,3,4', last: 4, base: 4, inherited: true, accuse: true, outcome: 'atualizada', points: REAL_LAST })
  assert.deepEqual([result.open, result.dropped], [[1, 2, 3], []])
  const section = pendingSection({ repository: REPOSITORY, number: 3, keys: 'review:40', base: 4, ...result, points: REAL_LAST, lost: 0 })
  assert.match(section, /- comentário 1: agora você pediu só a tradução\n- comentário 2/)
})

test('ponto que o Jerry não consegue fazer sai da cadeia', () => {
  assert.deepEqual(settled('pergunta', [point('impossivel', 'P1'), point('recusou', 'P2'), point('retirado', 'P3')]).open, [])
})

const NEW_POINT = { kind: 'nao-fez', text: 'criar o arquivo de ajuda' }
const notesOf = (marker) => JSON.parse(Buffer.from(marker.match(/jerry-pontos:([A-Za-z0-9+/=]+) /)[1], 'base64').toString())

test('ponto novo no meio da cadeia que fica por fazer ganha número e segue pendente', () => {
  const result = settled('atualizada', [point('mudou', 'P1', 'P2', 'P3'), NEW_POINT])
  assert.deepEqual(result.open, [4])
  assert.match(result.marker, /jerry-pendentes:review:40,comment:7\/4\/4\/3 /)
  assert.deepEqual(notesOf(result.marker).p, { 4: { t: 'criar o arquivo de ajuda' } })
})

test('um número usado na cadeia não volta a ser usado', () => {
  assert.deepEqual(settled('atualizada', [point('mudou', 'P1', 'P2', 'P3'), NEW_POINT], { last: 7 }).open, [8])
})

test('um comentário geral com vários pedidos guarda o que ficou por fazer', () => {
  const points = [{ kind: 'mudou', text: 'o título' }, NEW_POINT]
  const result = settled('atualizada', points, { keys: 'comment:7', open: '1', last: 1, base: 1, inherited: false, accuse: false })
  assert.deepEqual(result.open, [2])
  assert.deepEqual(notesOf(result.marker).p, { 2: { t: 'criar o arquivo de ajuda' } })
})

test('o ponto novo pendente volta no pedido seguinte com o texto do pedido original', async () => {
  const marker = settled('atualizada', [NEW_POINT], { keys: 'comment:2', open: '1', last: 1, base: 1, inherited: false, accuse: false }).marker
  api({ comments: [comment(2, OWNER, '@jerry-the-helper muda o título e cria o arquivo de ajuda', 20), comment(3, JERRY, `Feito em parte.\n${marker}`, 30)] })
  const { request, pending } = written(await run())
  assert.match(request, /\[P2\] ponto registrado nesta conversa/)
  assert.match(request, /muda o título e cria o arquivo de ajuda/)
  assert.doesNotMatch(request, /\[P1\]/)
  assert.equal(JSON.parse(pending).itens[0].resumo, 'criar o arquivo de ajuda')
})

test('no teto de rodadas a cadeia acaba e o dono é avisado dos pontos que saíram', () => {
  const keys = ['review:40', ...Array.from({ length: MAX_ROUNDS }, (_, index) => `comment:${index + 1}`)].join(',')
  const result = settled('atualizada', [point('mudou', 'P1'), point('nao-fez', 'P2', 'P3')], { keys })
  assert.deepEqual([result.open, result.dropped, result.marker], [[], [2, 3], '<!-- jerry-pendentes:nenhum -->'])
  assert.match(pendingSection({ repository: REPOSITORY, number: 3, keys, base: 3, ...result, points: [], lost: 0 }), new RegExp(`${MAX_ROUNDS} rodadas[^\\n]*comentário 2, comentário 3`))
})

test('antes do teto os pontos continuam', () => {
  const keys = ['review:40', ...Array.from({ length: MAX_ROUNDS - 1 }, (_, index) => `comment:${index + 1}`)].join(',')
  assert.deepEqual(settled('atualizada', [point('nao-fez', 'P1', 'P2', 'P3')], { keys }).open, [1, 2, 3])
})

test('marcação sozinha não resolve nada e lembra o dono com o link da última pergunta', async () => {
  api({ current: '@jerry-the-helper', comments: [asked(1, 'review:40', '1,2', 24, 'Qual?\n<!-- jerry-resultado:pergunta -->')] })
  assert.match(written(await run()).output, /^pergunta=1$/m)
  const result = settled('atualizada', [], { bare: true, accuse: false })
  assert.deepEqual(result.open, [1, 2, 3])
  const section = pendingSection({ repository: REPOSITORY, number: 3, keys: 'review:40', base: 3, ...result, points: [], lost: 0, question: '1', bare: true })
  assert.match(section, /esperando a sua resposta[^\n]*#issuecomment-1\)/)
})

for (const outcome of ['falhou', 'checagem-falhou', 'workflow', 'moveu']) {
  test(`pedido novo que termina em ${outcome} não abre cadeia, porque a resposta já pede para repetir`, () => {
    const result = settled(outcome, [point('mudou'), NEW_POINT], { keys: 'comment:7', open: '1', last: 1, base: 1, inherited: false, accuse: false })
    assert.deepEqual([result.open, result.marker], [[], ''])
  })
}

test('numa cadeia aberta, falha não apaga ponto e guarda o novo', () => {
  assert.deepEqual(settled('checagem-falhou', [point('mudou', 'P1', 'P2', 'P3'), NEW_POINT]).open, [1, 2, 3, 4])
})

test('só referências no formato P e número valem no resultado', () => {
  const refsOf = (refs) => parseResult(JSON.stringify({ update: false, points: [{ kind: 'mudou', text: 'x', refs }] })).points[0].refs
  assert.deepEqual(refsOf(['P1', 'p2', 3, 'P0', 'P12']), ['P1', 'P12'])
  for (const wrong of ['P12', 1, { P1: true }, null]) assert.deepEqual(refsOf(wrong), [])
})

test('a publicação recebe a pendência inteira pelas variáveis do fluxo', () => {
  const { pendingFrom } = require(path.join(agentDir, 'request-publish.js'))
  assert.equal(pendingFrom({}), undefined)
  assert.deepEqual(pendingFrom({ PENDING: 'review:40/1,2/4/3', INHERITED: 'true', ACCUSE: 'false', LOST: '2', QUESTION: '9', NOTES: 'e30=', BARE: 'true' }), { keys: 'review:40', open: '1,2', last: 4, base: 3, question: '9', notes: 'e30=', bare: true, inherited: true, accuse: false, lost: 2, gone: [] })
})

test('as instruções não repetem o que é proibido nem confundem uma revisão nova com os pontos antigos', () => {
  const prompt = fs.readFileSync(path.join(agentDir, 'request-prompt.md'), 'utf8')
  const forbidden = prompt.split('\n').filter((line) => /fica com o dono/.test(line))
  assert.equal(forbidden.length > 0, true)
  for (const line of forbidden) assert.doesNotMatch(line, /`nao-fez`/)
  assert.match(prompt, /sem pontos \[P[^\n]*o comentário n é o ponto Pn/i)
  assert.match(prompt, /com pontos \[P[^\n]*não são os pontos antigos/i)
})
