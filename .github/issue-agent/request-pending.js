const { sanitize } = require('./request-contract')

const KEY_SOURCE = '(?:comment|review):[0-9]+'
const PENDING_MARK = new RegExp(`<!-- jerry-pendentes:(?:nenhum|(${KEY_SOURCE}(?:,${KEY_SOURCE})*)/([0-9]+(?:,[0-9]+)*)/([0-9]+)/([0-9]+)) -->`)
const NOTES_MARK = /<!-- jerry-pontos:([A-Za-z0-9+/=]+) -->/
const QUESTION_MARK = '<!-- jerry-resultado:pergunta -->'
const NO_PENDING_MARK = '<!-- jerry-pendentes:nenhum -->'
const MAX_ROUNDS = 5
const NOTE_LIMIT = 300
const SHORT_NOTE = 60
const DONE_LIMIT = 20
const REGISTRY_LIMIT = 30000
const SECTION_LIMIT = 20000
const DONE_KINDS = ['mudou', 'respondeu']
const SETTLED_KINDS = ['retirado', 'impossivel', 'recusou']
const QUESTION_OUTCOME = 'pergunta'
const ANSWERED_OUTCOMES = ['atualizada', 'respondida', 'em-dia', 'pendente-esquecido', QUESTION_OUTCOME]
const CLOSING_KINDS = {
  atualizada: ['mudou', 'respondeu', ...SETTLED_KINDS],
  respondida: ['respondeu', ...SETTLED_KINDS],
  'em-dia': ['respondeu', ...SETTLED_KINDS],
  [QUESTION_OUTCOME]: SETTLED_KINDS
}

const idOf = (number) => `P${number}`

const decodeNotes = (encoded) => ({ p: {}, f: [], ...(encoded ? JSON.parse(Buffer.from(encoded, 'base64').toString()) : {}) })

const encode = (registry) => Buffer.from(JSON.stringify(registry)).toString('base64')

function encodeNotes(registry) {
  if (Object.keys(registry.p).length === 0 && registry.f.length === 0) return ''
  const encoded = encode(registry)
  if (encoded.length <= REGISTRY_LIMIT) return encoded
  const shortened = Object.entries(registry.p).map(([number, entry]) => [number, entry.t ? { ...entry, t: entry.t.slice(0, SHORT_NOTE) } : entry])
  return encode({ p: Object.fromEntries(shortened), f: [] })
}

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

const sectionText = (section, name) => [section.earlier, `${name}: ${section.body}`].filter(Boolean).join('\n')

const linesOf = (source) => source?.sections || []

function commentName(number, base, sources, id) {
  if (number <= base) return `comentário ${number}`
  const source = sources.find((candidate) => linesOf(candidate).some((section) => section.id === id))
  return `comentário ${linesOf(source).findIndex((section) => section.id === id) + 1} de outra revisão`
}

function pointLines({ original, sources, registry, open, base, numbers }) {
  return numbers.map((number) => {
    const entry = registry.p[number] || {}
    const label = open.includes(number) ? `[${idOf(number)}] ` : ''
    const mark = open.includes(number) ? '' : ' (já feito ou tirado)'
    if (entry.c) {
      const section = sources.flatMap(linesOf).find((candidate) => candidate.id === entry.c)
      if (!section) return `${label}comentário ${number}${mark}: (não consegui reler o texto deste ponto)`
      return `${label}${sectionText(section, `${commentName(number, base, sources, entry.c)}${mark}`)}`
    }
    if (number > base) return `${label}ponto registrado nesta conversa${mark}: o resumo está em pending.json e o que o dono pediu está no texto dele.`
    if (!original) return `${label}o pedido${mark}: (não consegui reler o texto deste ponto)`
    return `${label}o pedido${mark}: ${original.request}`
  })
}

function answerText(source, registry, open) {
  if (!source.sections) return source.request
  return source.sections.map((section, index) => {
    const [number] = Object.entries(registry.p).find(([, entry]) => entry.c === section.id) || []
    const state = open.includes(Number(number)) ? `pendente, ${idOf(number)}` : 'já feito ou tirado'
    return sectionText(section, `comentário ${index + 1} (${state})`)
  }).join('\n\n')
}

function currentText(asked, registry) {
  if (!asked.sections) return asked.request
  const numberOf = (id) => Object.entries(registry.p).find(([, entry]) => entry.c === id)?.[0]
  return [asked.opening, ...asked.sections.map((section, index) => sectionText(section, `[${idOf(numberOf(section.id))}] comentário ${index + 1} da revisão atual`))].filter(Boolean).join('\n\n')
}

function pendingRequest({ original, answers, sources, registry, open, base, current, lost }) {
  const numbers = Object.keys(registry.p).map(Number)
  const done = numbers.filter((number) => !open.includes(number) && (registry.p[number].c || number > base || !original?.sections))
  const view = { original, sources, registry, open, base }
  const isWholeDone = open.every((number) => number !== 1) && original && !original.sections
  return [
    'Pedido original, com os pontos que continuam pendentes:',
    original?.opening ? `Texto da revisão: ${original.opening}` : '',
    ...pointLines({ ...view, numbers: open }),
    done.length > 0 || isWholeDone || registry.f.length > 0 ? 'Já feitos ou tirados, não refaça (o resumo do que foi feito está em pending.json):' : '',
    ...pointLines({ ...view, numbers: done }),
    isWholeDone ? `Texto do pedido original, para os pontos registrados depois: ${original.request}` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) desta cadeia.` : '',
    ...answers.map((answer) => `Resposta anterior do dono, sem refazer o que já foi feito:\n${answerText(answer, registry, open)}`),
    `Pedido atual do dono:\n${current}`
  ].filter(Boolean).join('\n\n')
}

function register(sections, after, key) {
  return Object.fromEntries(sections.map((section, index) => [after + index + 1, { c: section.id, k: key }]))
}

async function resume({ replies, isTrusted, read, asked, bare }) {
  const chain = await lastChain(replies, isTrusted)
  if (chain.open.length === 0) {
    const size = asked.sections?.length || 1
    const registry = { p: register(asked.sections || [], 0, asked.key), f: [] }
    return { keys: [asked.key], open: Array.from({ length: size }, (_, index) => index + 1), last: size, base: size, notes: encodeNotes(registry), inherited: false, lost: chain.lost, gone: [] }
  }
  const [originalKey, ...answerKeys] = chain.keys
  let lost = chain.lost
  const found = new Map()
  for (const key of [originalKey, ...answerKeys]) {
    const source = await read(key)
    if (source) found.set(key, source)
    else lost += 1
  }
  const registry = chain.notes
  const isGone = (number) => {
    const entry = registry.p[number]
    return Boolean(entry?.c) && found.has(entry.k) && !linesOf(found.get(entry.k)).some((section) => section.id === entry.c)
  }
  const gone = chain.open.filter(isGone)
  const open = chain.open.filter((number) => !gone.includes(number))
  gone.forEach((number) => delete registry.p[number])
  const fresh = bare ? {} : register(asked.sections || [], chain.last, asked.key)
  Object.assign(registry.p, fresh)
  const added = Object.keys(fresh).map(Number)
  const all = [...open, ...added]
  const original = found.get(originalKey)
  const answers = answerKeys.flatMap((key) => (found.has(key) ? [found.get(key)] : []))
  const sources = [...found.values()]
  const request = pendingRequest({ original, answers, sources, registry, open: all.filter((number) => !added.includes(number)), base: chain.base, current: currentText(asked, registry), lost })
  const contextOf = (number) => {
    const id = registry.p[number]?.c
    const source = sources.find((candidate) => linesOf(candidate).some((section) => section.id === id))
    return pointContext(source?.context?.[linesOf(source).findIndex((section) => section.id === id)])
  }
  const items = open.map((number) => ({ id: idOf(number), ...(registry.p[number]?.c ? contextOf(number) : { resumo: registry.p[number]?.t }) }))
  const previous = chain.replies.map((reply) => reply.body).join('\n\n---\n\n')
  const keys = bare ? chain.keys : [...chain.keys, asked.key]
  return { keys, open: all, last: Math.max(chain.last, ...added), base: chain.base, notes: encodeNotes(registry), question: chain.question, inherited: true, lost, gone, request, previous, items, done: registry.f }
}

function pointContext(context) {
  if (!context) return {}
  return { arquivo: context.arquivo, linha: context.linha, trecho: context.trecho, ...(context.jaRespondidos ? { jaRespondidos: context.jaRespondidos } : {}), ...(context.outraPessoa ? { outraPessoa: true } : {}) }
}

const refsOf = (point) => point.refs || []

function settle({ keys, open, last, base, notes = '', inherited, accuse, bare = false, outcome, points, question = false, unproven = false }) {
  const numbers = String(open).split(',').filter(Boolean).map(Number)
  const registry = decodeNotes(notes)
  const isFrozen = bare && inherited
  const isQuestion = question || outcome === QUESTION_OUTCOME
  const allowed = CLOSING_KINDS[isQuestion ? QUESTION_OUTCOME : outcome] || []
  const closing = unproven ? allowed.filter((kind) => kind !== 'mudou') : allowed
  const about = (number) => points.filter((point) => refsOf(point).includes(idOf(number)))
  const isClosed = (number) => about(number).length > 0 && about(number).every((point) => closing.includes(point.kind))
  const isSent = outcome === 'atualizada' && !unproven
  const isUnfinished = (point) => !SETTLED_KINDS.includes(point.kind) && point.kind !== 'respondeu' && !(point.kind === 'mudou' && isSent)
  const isNew = (point) => !numbers.some((number) => refsOf(point).includes(idOf(number)))
  const isWhole = !inherited && isQuestion
  const isRepeatAsked = !inherited && !isQuestion && !ANSWERED_OUTCOMES.includes(outcome)
  if (isRepeatAsked) return { open: [], forgotten: [], dropped: [], notes: '', marker: '' }
  const added = isFrozen || isWhole ? [] : points.filter((point) => isNew(point) && isUnfinished(point))
  const addedNumbers = added.map((point, index) => Number(last) + index + 1)
  addedNumbers.forEach((number, index) => { registry.p[number] = { t: sanitize(added[index].text, NOTE_LIMIT) } })
  const isOpen = (number) => {
    if (isFrozen || isWhole) return true
    if (inherited || registry.p[number]?.c) return !isClosed(number)
    return about(number).length > 0 && !isClosed(number)
  }
  const remaining = [...numbers.filter(isOpen), ...addedNumbers]
  const forgotten = accuse ? numbers.filter((number) => about(number).length === 0) : []
  const isOver = !isFrozen && remaining.length > 0 && keys.split(',').length > MAX_ROUNDS
  const kept = isOver ? [] : remaining
  const finished = points.filter((point) => DONE_KINDS.includes(point.kind) && closing.includes(point.kind)).map((point) => sanitize(point.text, NOTE_LIMIT))
  registry.f = [...registry.f, ...finished].slice(-DONE_LIMIT)
  const keptNotes = kept.length > 0 ? encodeNotes(registry) : ''
  const marker = () => {
    if (kept.length === 0) return inherited || isOver ? NO_PENDING_MARK : ''
    const pendingMark = `<!-- jerry-pendentes:${keys}/${kept.join(',')}/${Math.max(Number(last), ...addedNumbers)}/${base} -->`
    return keptNotes ? `${pendingMark}\n<!-- jerry-pontos:${keptNotes} -->` : pendingMark
  }
  return { open: kept, forgotten, dropped: isOver ? remaining : [], notes: encodeNotes(registry), marker: marker() }
}

function pendingSection({ repository, number, keys, base, open, forgotten, dropped = [], gone = [], notes = '', points = [], lost, question, bare = false }) {
  const [kind, id] = String(keys).split(',')[0].split(':')
  const pull = `https://github.com/${repository}/pull/${number}`
  const link = `[pedido](${pull}#${kind === 'review' ? `pullrequestreview-${id}` : `issuecomment-${id}`})`
  const registry = decodeNotes(notes)
  const nameOf = (point) => {
    if (point > base) return `ponto ${point}`
    return kind === 'review' ? `comentário ${point}` : 'o pedido'
  }
  const reasonOf = (point) => points.filter((entry) => refsOf(entry).includes(idOf(point))).map((entry) => sanitize(entry.text, NOTE_LIMIT)).join(' ') || registry.p[point]?.t || ''
  const names = (numbers) => numbers.map(nameOf).join(', ')
  const section = (withReasons) => [
    bare && question && open.length > 0 ? `Há pedidos esperando a sua resposta: veja a [última pergunta](${pull}#issuecomment-${question}).` : '',
    open.length > 0 ? `Ainda por fazer (${link}):\n${open.map((point) => `- ${[nameOf(point), withReasons ? reasonOf(point) : ''].filter(Boolean).join(': ')}`).join('\n')}` : '',
    open.length > 0 ? 'Na próxima resposta marcando o Jerry eu retomo; para tirar algum, diga qual.' : '',
    forgotten.length > 0 ? `Não tratei nesta resposta: ${names(forgotten)}.` : '',
    gone.length > 0 ? `O que você pediu em ${names(gone)} não existe mais, então tirei da lista.` : '',
    dropped.length > 0 ? `Já foram ${MAX_ROUNDS} rodadas, então tirei da lista: ${names(dropped)}. Se ainda quiser, peça de novo.` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) deste pedido.` : ''
  ].filter(Boolean).join('\n')
  const full = section(true)
  return (full.length > SECTION_LIMIT ? section(false) : full).slice(0, SECTION_LIMIT)
}

module.exports = { resume, settle, pendingSection, MAX_ROUNDS }
