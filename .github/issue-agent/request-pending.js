const { sanitize } = require('./request-contract')

const KEY_SOURCE = '(?:comment|review):[0-9]+'
const PENDING_MARK = new RegExp(`<!-- jerry-pendentes:(?:nenhum|(${KEY_SOURCE}(?:,${KEY_SOURCE})*)/([0-9]+(?:,[0-9]+)*)/([0-9]+)/([0-9]+)) -->`)
const NOTES_MARK = /<!-- jerry-pontos:([A-Za-z0-9+/=]+) -->/
const QUESTION_MARK = '<!-- jerry-resultado:pergunta -->'
const NO_PENDING_MARK = '<!-- jerry-pendentes:nenhum -->'
const MAX_ROUNDS = 5
const NOTE_LIMIT = 300
const SETTLED_KINDS = ['retirado', 'impossivel', 'recusou']
const QUESTION_OUTCOME = 'pergunta'
const ANSWERED_OUTCOMES = ['atualizada', 'respondida', 'em-dia', QUESTION_OUTCOME]
const CLOSING_KINDS = {
  atualizada: ['mudou', 'respondeu', ...SETTLED_KINDS],
  respondida: ['respondeu', ...SETTLED_KINDS],
  'em-dia': ['respondeu', ...SETTLED_KINDS],
  [QUESTION_OUTCOME]: SETTLED_KINDS
}

const idOf = (number) => `P${number}`

const decodeNotes = (encoded) => (encoded ? JSON.parse(Buffer.from(encoded, 'base64').toString()) : {})

const encodeNotes = (notes) => (Object.keys(notes).length > 0 ? Buffer.from(JSON.stringify(notes)).toString('base64') : '')

async function lastChain(replies, isTrusted) {
  const trusted = []
  let lost = 0
  let current
  let newest
  for (const reply of [...replies].reverse()) {
    const mark = reply.body.match(PENDING_MARK)
    if (!mark) continue
    const isEnd = !mark[1]
    if (!(await isTrusted(reply))) {
      if (!current) lost += 1
      continue
    }
    current = current || mark
    newest = newest || reply
    if (isEnd) break
    trusted.unshift(reply)
  }
  if (!current?.[1]) return { keys: [], open: [], replies: [], lost }
  const question = trusted.filter((reply) => reply.body.includes(QUESTION_MARK)).at(-1)
  return { keys: current[1].split(','), open: current[2].split(',').map(Number), last: Number(current[3]), base: Number(current[4]), notes: decodeNotes(newest.body.match(NOTES_MARK)?.[1]), question: question?.id, replies: trusted, lost }
}

function pointLines(original, open, base) {
  const structural = open.filter((number) => number <= base)
  const added = open.filter((number) => number > base)
  const registered = added.map((number) => `[${idOf(number)}] ponto registrado nesta conversa: o resumo está em pending.json e o que o dono pediu está no texto dele.`)
  if (!original) return [...structural.map((number) => `[${idOf(number)}] (não consegui reler o texto deste ponto)`), ...registered]
  const context = added.length > 0 ? [`Texto do pedido original, para os pontos registrados depois:\n${original.request}`] : []
  if (!original.sections) return [...(structural.length > 0 ? [`[P1] o pedido: ${original.request}`] : context), ...registered]
  const opening = original.opening ? [`Texto da revisão: ${original.opening}`] : []
  const points = original.sections.flatMap((section, index) => (structural.includes(index + 1) ? [[section.earlier, `[${idOf(index + 1)}] comentário ${index + 1}: ${section.body}`].filter(Boolean).join('\n')] : []))
  return [...opening, ...points, ...registered, ...context]
}

function pendingRequest({ original, open, base, answers, current, lost }) {
  return [
    'Pedido original, com os pontos que continuam pendentes:',
    ...pointLines(original, open, base),
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) desta cadeia.` : '',
    ...answers.map((answer) => `Resposta anterior do dono:\n${answer}`),
    `Pedido atual do dono:\n${current}`
  ].filter(Boolean).join('\n\n')
}

async function resume({ replies, isTrusted, read, asked, bare }) {
  const chain = await lastChain(replies, isTrusted)
  if (chain.open.length === 0) {
    const size = asked.sections?.length || 1
    return { keys: [asked.key], open: Array.from({ length: size }, (_, index) => index + 1), last: size, base: size, notes: '', inherited: false, lost: chain.lost }
  }
  const [originalKey, ...answerKeys] = chain.keys
  let lost = chain.lost
  const reread = async (key) => {
    const found = await read(key)
    if (!found) lost += 1
    return found
  }
  const original = await reread(originalKey)
  const answers = []
  for (const key of answerKeys) {
    const found = await reread(key)
    if (found) answers.push(found.request)
  }
  const request = pendingRequest({ original, open: chain.open, base: chain.base, answers, current: asked.request, lost })
  const items = chain.open.map((number) => ({ id: idOf(number), ...(number > chain.base ? { resumo: chain.notes[number] } : pointContext(original?.context?.[number - 1])) }))
  const previous = chain.replies.map((reply) => reply.body).join('\n\n---\n\n')
  const keys = bare ? chain.keys : [...chain.keys, asked.key]
  return { keys, open: chain.open, last: chain.last, base: chain.base, notes: encodeNotes(chain.notes), question: chain.question, inherited: true, lost, request, previous, items }
}

function pointContext(context) {
  if (!context) return {}
  return { arquivo: context.arquivo, linha: context.linha, trecho: context.trecho, ...(context.jaRespondidos ? { jaRespondidos: context.jaRespondidos } : {}), ...(context.outraPessoa ? { outraPessoa: true } : {}) }
}

const refsOf = (point) => point.refs || []

function settle({ keys, open, last, base, notes = '', inherited, accuse, bare = false, outcome, points, question = false }) {
  const numbers = String(open).split(',').filter(Boolean).map(Number)
  const known = decodeNotes(notes)
  const isFrozen = bare && inherited
  const isQuestion = question || outcome === QUESTION_OUTCOME
  const closing = CLOSING_KINDS[isQuestion ? QUESTION_OUTCOME : outcome] || []
  const about = (number) => points.filter((point) => refsOf(point).includes(idOf(number)))
  const isClosed = (number) => about(number).length > 0 && about(number).every((point) => closing.includes(point.kind))
  const isUnfinished = (point) => !SETTLED_KINDS.includes(point.kind) && point.kind !== 'respondeu' && !(point.kind === 'mudou' && outcome === 'atualizada')
  const isNew = (point) => !numbers.some((number) => refsOf(point).includes(idOf(number)))
  const isWhole = !inherited && isQuestion
  const isRepeatAsked = !inherited && !isQuestion && !ANSWERED_OUTCOMES.includes(outcome)
  if (isRepeatAsked) return { open: [], forgotten: [], dropped: [], notes: '', marker: '' }
  const added = isFrozen || isWhole ? [] : points.filter((point) => isNew(point) && isUnfinished(point))
  const addedNumbers = added.map((point, index) => Number(last) + index + 1)
  addedNumbers.forEach((number, index) => { known[number] = sanitize(added[index].text, NOTE_LIMIT) })
  const isOpen = (number) => {
    if (isFrozen || isWhole) return true
    if (inherited) return !isClosed(number)
    return about(number).length > 0 && !isClosed(number)
  }
  const remaining = [...numbers.filter(isOpen), ...addedNumbers]
  const forgotten = accuse ? numbers.filter((number) => about(number).length === 0) : []
  const isOver = !isFrozen && remaining.length > 0 && keys.split(',').length > MAX_ROUNDS
  const kept = isOver ? [] : remaining
  const keptNotes = encodeNotes(Object.fromEntries(kept.filter((number) => known[number]).map((number) => [number, known[number]])))
  const marker = () => {
    if (kept.length === 0) return inherited || isOver ? NO_PENDING_MARK : ''
    const pendingMark = `<!-- jerry-pendentes:${keys}/${kept.join(',')}/${Math.max(Number(last), ...addedNumbers)}/${base} -->`
    return keptNotes ? `${pendingMark}\n<!-- jerry-pontos:${keptNotes} -->` : pendingMark
  }
  return { open: kept, forgotten, dropped: isOver ? remaining : [], notes: keptNotes, marker: marker() }
}

function pendingSection({ repository, number, keys, base, open, forgotten, dropped = [], notes = '', points = [], lost, question, bare = false }) {
  const [kind, id] = String(keys).split(',')[0].split(':')
  const pull = `https://github.com/${repository}/pull/${number}`
  const link = `[pedido](${pull}#${kind === 'review' ? `pullrequestreview-${id}` : `issuecomment-${id}`})`
  const known = decodeNotes(notes)
  const nameOf = (point) => {
    if (point > base) return `ponto ${point}`
    return kind === 'review' ? `comentário ${point}` : 'o pedido'
  }
  const reasonOf = (point) => points.filter((entry) => refsOf(entry).includes(idOf(point))).map((entry) => sanitize(entry.text, NOTE_LIMIT)).join(' ') || known[point] || ''
  const lines = open.map((point) => `- ${[nameOf(point), reasonOf(point)].filter(Boolean).join(': ')}`)
  const names = (numbers) => numbers.map(nameOf).join(', ')
  return [
    bare && question && open.length > 0 ? `Há pedidos esperando a sua resposta: veja a [última pergunta](${pull}#issuecomment-${question}).` : '',
    open.length > 0 ? `Ainda por fazer (${link}):\n${lines.join('\n')}` : '',
    open.length > 0 ? 'Na próxima resposta marcando o Jerry eu retomo; para tirar algum, diga qual.' : '',
    forgotten.length > 0 ? `Não tratei nesta resposta: ${names(forgotten)}.` : '',
    dropped.length > 0 ? `Já foram ${MAX_ROUNDS} rodadas, então tirei da lista: ${names(dropped)}. Se ainda quiser, peça de novo.` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) deste pedido.` : ''
  ].filter(Boolean).join('\n')
}

module.exports = { resume, settle, pendingSection, MAX_ROUNDS }
