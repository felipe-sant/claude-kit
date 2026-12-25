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
const asked = (id, keys, open, minute, text = 'Preciso da sua resposta.') => comment(id, JERRY, `${text}\n\n<!-- jerry-pendentes:${keys}/${open} -->\n\n<!-- jerry-pedido:${keys.split(',').at(-1)} -->`, minute)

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
  assert.match(output, /^pendentes=review:40,comment:2,comment:7\/1,2,3,4$/m)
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
  assert.match(output, /^pendentes=review:40,comment:7\/2,4$/m)
})

test('sem pendência o pedido segue como antes e a saída guarda só o pedido atual', async () => {
  api({ comments: [] })
  const { request, output, pending } = written(await run())
  assert.equal(request, SECOND_ANSWER)
  assert.equal(pending, '')
  assert.match(output, /^pendentes=comment:7\/1$/m)
  assert.match(output, /^herdado=false$/m)
  assert.match(output, /^cobrar=false$/m)
})

test('uma revisão nova conta um ponto por comentário dela', async () => {
  api({ comments: [] })
  const result = await check({ repository: REPOSITORY, number: 3, reviewId: 40, ownerId: OWNER.id, token: 'fluxo' })
  assert.match(written(result).output, /^pendentes=review:40\/1,2,3,4$/m)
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
  assert.match(output, /^pendentes=review:40,comment:2,comment:7\/1,2,3,4$/m)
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

test('cadeia muito longa mantém o pedido original e as rodadas mais recentes, e conta o resto', async () => {
  const answers = Array.from({ length: MAX_ROUNDS + 2 }, (_, index) => comment(100 + index, OWNER, `@jerry-the-helper resposta ${index}`, 25 + index))
  const keys = ['review:40', ...answers.map((answer) => `comment:${answer.id}`)].join(',')
  api({ comments: [...answers, asked(3, keys, '1', 40)] })
  const { request } = written(await run())
  assert.match(request, /\[P1\]/)
  assert.doesNotMatch(request, /resposta 0\n|resposta 1\n/)
  assert.match(request, new RegExp(`resposta ${MAX_ROUNDS + 1}`))
  assert.match(request, /2 respostas antigas ficaram de fora/)
})

test('uma pergunta antiga da cadeia com marca de confirmação não vale para confirmar', async () => {
  api({ comments: [asked(1, 'review:40', '1', 24, 'Confirma?\n<!-- jerry-confirma:RN-01 -->'), comment(2, OWNER, FIRST_ANSWER, 45), SECOND_REPLY] })
  assert.equal((await run()).confirmable, undefined)
})

const point = (kind, ...refs) => ({ kind, text: 'x', refs })
const CHAINED = { keys: 'review:40,comment:7', open: '1,2,3', inherited: true, accuse: true }
const settled = (outcome, points, extra = {}) => settle({ ...CHAINED, ...extra, outcome, points })

test('os pontos da prova real: traduzir e deixar os outros como não fiz mantém os outros pendentes', () => {
  const result = settled('atualizada', [point('mudou', 'P3'), point('nao-fez', 'P1', 'P2')])
  assert.deepEqual([result.open, result.forgotten, result.marker], [[1, 2], [], '<!-- jerry-pendentes:review:40,comment:7/1,2 -->'])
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

for (const [outcome, kind] of [['respondida', 'mudou'], ['pergunta', 'respondeu'], ['pergunta', 'retirado'], ['checagem-falhou', 'mudou'], ['falhou', 'retirado']]) {
  test(`em ${outcome}, um ponto ${kind} não encerra a pendência`, () => assert.deepEqual(settled(outcome, [point(kind, 'P1', 'P2', 'P3')]).open, [1, 2, 3]))
}

test('a primeira pergunta abre a pendência com todos os pontos', () => {
  const result = settled('pergunta', [point('precisa-de-resposta')], { keys: 'review:40', open: '1,2', inherited: false, accuse: false })
  assert.deepEqual([result.marker, result.forgotten], ['<!-- jerry-pendentes:review:40/1,2 -->', []])
})

test('pedido atendido sem pergunta não grava marca nenhuma', () => {
  assert.equal(settled('atualizada', [point('mudou')], { inherited: false, accuse: false }).marker, '')
})

test('a resposta lista o que continua pendente e o que não foi citado, com o link do pedido', () => {
  const section = pendingSection({ repository: REPOSITORY, number: 3, keys: 'review:40,comment:7', open: [1, 2], forgotten: [2], lost: 1 })
  assert.match(section, /Continua pendente: comentário 1, comentário 2 \(\[pedido\]\(https:\/\/github\.com\/dono\/repo\/pull\/3#pullrequestreview-40\)\)/)
  assert.match(section, /Não tratei nesta resposta: comentário 2/)
  assert.match(section, /Não consegui reler 1/)
  assert.match(pendingSection({ repository: REPOSITORY, number: 3, keys: 'comment:9', open: [1], forgotten: [], lost: 0 }), /o pedido[^\n]*#issuecomment-9/)
  assert.equal(pendingSection({ repository: REPOSITORY, number: 3, keys: 'comment:9', open: [], forgotten: [], lost: 0 }), '')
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
  for (const [output, variable] of [['pendentes', 'PENDING'], ['herdado', 'INHERITED'], ['cobrar', 'ACCUSE'], ['perdidos', 'LOST']]) {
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
