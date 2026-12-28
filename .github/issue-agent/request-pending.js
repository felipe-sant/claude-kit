const { sanitize, isBareMention } = require('./request-contract')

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
const SETTLED_KINDS = ['retirado', 'impossivel', 'recusou']
const QUESTION_OUTCOME = 'pergunta'
const NO_REQUEST = 'sem-pedido'
const ANSWERED_OUTCOMES = ['atualizada', 'respondida', 'em-dia', 'pendente-esquecido', QUESTION_OUTCOME]
const CLOSING_KINDS = {
  atualizada: ['mudou', 'respondeu', ...SETTLED_KINDS],
  respondida: ['respondeu', ...SETTLED_KINDS],
  'em-dia': ['respondeu', ...SETTLED_KINDS],
  [QUESTION_OUTCOME]: SETTLED_KINDS
}

const idOf = (number) => `P${number}`

function decodeNotes(encoded) {
  const empty = { p: {}, f: [] }
  if (!encoded) return empty
  try {
    return { ...empty, ...JSON.parse(Buffer.from(encoded, 'base64').toString()) }
  } catch {
    return empty
  }
}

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

function textOf(source) {
  const body = source.sections ? source.opening : source.request
  return source.bare || !body ? [] : [{ id: source.key, earlier: '', body }]
}

const partsOf = (source) => [...linesOf(source), ...textOf(source)]

const isSilent = (section) => !section.earlier && isBareMention(section.body)

const isTextPoint = (entry) => typeof entry?.c === 'string'

const numberOf = (registry, id) => Number(Object.entries(registry.p).find(([, entry]) => entry.c === id)?.[0]) || 0

const labelOf = (number) => (number ? `[${idOf(number)}] ` : '')

const snippetOf = (body, limit) => sanitize(body.replace(/@jerry-the-helper/gi, '').replace(/\s+/g, ' '), limit)

function commentName(number, base, sources, id) {
  if (number <= base) return `comentário ${number}`
  const source = sources.find((candidate) => linesOf(candidate).some((section) => section.id === id))
  return `comentário ${linesOf(source).findIndex((section) => section.id === id) + 1} de outra revisão`
}

function textName(number, id) {
  if (number === 1) return 'o pedido'
  return id.startsWith('review:') ? 'texto da revisão' : 'mensagem do dono'
}

function pointLines({ original, sources, registry, open, base, numbers }) {
  return numbers.map((number) => {
    const entry = registry.p[number] || {}
    const label = open.includes(number) ? labelOf(number) : ''
    const mark = open.includes(number) ? '' : ' (já feito ou tirado)'
    const unreadable = `${label}comentário ${number}${mark}: (não consegui reler o texto deste ponto)`
    if (isTextPoint(entry)) {
      const part = sources.flatMap(textOf).find((candidate) => candidate.id === entry.c)
      return part ? `${label}${textName(number, entry.c)}${mark}: ${part.body}` : unreadable
    }
    if (entry.c) {
      const section = sources.flatMap(linesOf).find((candidate) => candidate.id === entry.c)
      return section ? `${label}${sectionText(section, `${commentName(number, base, sources, entry.c)}${mark}`)}` : unreadable
    }
    if (entry.de || number > base) return `${label}ponto registrado nesta conversa${mark}: o resumo está em pending.json e o que o dono pediu está no texto dele.`
    if (!original) return `${label}o pedido${mark}: (não consegui reler o texto deste ponto)`
    return `${label}o pedido${mark}: ${original.request}`
  })
}

function answerText(source, registry, open) {
  const stateOf = (number) => (open.includes(number) ? `pendente, ${idOf(number)}` : 'já feito ou tirado')
  const texts = textOf(source).map((part) => {
    const number = numberOf(registry, part.id)
    if (!number) return part.body
    return open.includes(number) ? `${labelOf(number)}pendente:\n${part.body}` : `(${stateOf(number)})\n${part.body}`
  })
  const lines = linesOf(source).map((section, index) => sectionText(section, `comentário ${index + 1} (${stateOf(numberOf(registry, section.id))})`))
  return [...texts, ...lines].join('\n\n') || source.request
}

function currentText(asked, registry) {
  const [text] = textOf(asked)
  if (!asked.sections) return text ? `${labelOf(numberOf(registry, text.id))}${text.body}` : asked.request
  const opening = text ? `${labelOf(numberOf(registry, text.id))}Texto da revisão atual:\n${text.body}` : asked.opening
  return [opening, ...asked.sections.map((section, index) => sectionText(section, `${labelOf(numberOf(registry, section.id))}comentário ${index + 1} da revisão atual`))].filter(Boolean).join('\n\n')
}

function pendingRequest({ original, answers, sources, registry, open, all, base, current, lost }) {
  const answered = answers.map((answer) => answer.key)
  const isListed = (number) => !answered.includes(registry.p[number]?.c)
  const numbers = Object.keys(registry.p).map(Number).filter(isListed)
  const done = numbers.filter((number) => !all.includes(number) && (registry.p[number].c || number > base || !original?.sections))
  const view = { original, sources, registry, open, base }
  const isWholeDone = (open.every((number) => number !== 1) || Boolean(registry.p[1]?.de)) && original && !original.sections && !registry.p[1]?.c
  return [
    'Pedido original, com os pontos que continuam pendentes:',
    original?.opening && !numberOf(registry, original.key) ? `Texto da revisão: ${original.opening}` : '',
    ...pointLines({ ...view, numbers: open.filter(isListed) }),
    done.length > 0 || isWholeDone || registry.f.length > 0 ? 'Já feitos ou tirados, não refaça (o resumo do que foi feito está em pending.json):' : '',
    ...pointLines({ ...view, numbers: done }),
    isWholeDone ? `Texto do pedido original, para os pontos registrados depois: ${original.request}` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) desta cadeia.` : '',
    ...answers.map((answer) => `Resposta anterior do dono, sem refazer o que já foi feito:\n${answerText(answer, registry, open)}`),
    `Pedido atual do dono:\n${current}`
  ].filter(Boolean).join('\n\n')
}

function register(asked, after, bare) {
  const lines = linesOf(asked)
  const entries = {}
  if (bare) return { entries, last: after, base: lines.length || 1 }
  lines.forEach((section, index) => {
    if (!isSilent(section)) entries[after + index + 1] = { c: section.id, k: asked.key }
  })
  const [text] = textOf(asked)
  const opening = lines.length > 0 ? { a: 1 } : {}
  if (text) entries[after + lines.length + 1] = { c: text.id, k: asked.key, n: 1, t: snippetOf(text.body, opening.a ? NOTE_LIMIT : SHORT_NOTE), ...opening }
  return { entries, last: after + lines.length + (text ? 1 : 0), base: lines.length || 1 }
}

async function resume({ replies, isTrusted, read, asked, bare }) {
  const chain = await lastChain(replies, isTrusted)
  if (chain.open.length === 0) {
    const made = register(asked, 0, bare)
    const notes = encodeNotes({ p: made.entries, f: [] })
    return { keys: [asked.key], open: Object.keys(made.entries).map(Number), last: made.last, base: made.base, notes, inherited: false, lost: chain.lost, gone: [] }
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
    return Boolean(entry?.c) && found.has(entry.k) && !partsOf(found.get(entry.k)).some((part) => part.id === entry.c)
  }
  const gone = chain.open.filter(isGone)
  const open = chain.open.filter((number) => !gone.includes(number))
  gone.forEach((number) => delete registry.p[number])
  const made = register(asked, chain.last, bare)
  Object.assign(registry.p, made.entries)
  const all = [...open, ...Object.keys(made.entries).map(Number)]
  const original = found.get(originalKey)
  const answers = answerKeys.flatMap((key) => (found.has(key) ? [found.get(key)] : []))
  const sources = [...found.values()]
  const request = pendingRequest({ original, answers, sources, registry, open, all, base: chain.base, current: currentText(asked, registry), lost })
  const contextOf = (number) => {
    const id = registry.p[number]?.c
    const source = sources.find((candidate) => linesOf(candidate).some((section) => section.id === id))
    return pointContext(source?.context?.[linesOf(source).findIndex((section) => section.id === id)])
  }
  const items = open.map((number) => ({ id: idOf(number), ...(typeof registry.p[number]?.c === 'number' ? contextOf(number) : { resumo: registry.p[number]?.t }) }))
  const previous = chain.replies.map((reply) => reply.body).join('\n\n---\n\n')
  const keys = bare ? chain.keys : [...chain.keys, asked.key]
  return { keys, open: all, last: made.last, base: chain.base, notes: encodeNotes(registry), question: chain.question, inherited: true, lost, gone, request, previous, items, done: registry.f }
}

function pointContext(context) {
  if (!context) return {}
  return { arquivo: context.arquivo, linha: context.linha, trecho: context.trecho, ...(context.jaRespondidos ? { jaRespondidos: context.jaRespondidos } : {}), ...(context.outraPessoa ? { outraPessoa: true } : {}) }
}

const refsOf = (point) => point.refs || []

function settle({ keys, open, last, base, notes = '', inherited, accuse, bare = false, outcome, points, question = false, unproven = false, lost = 0 }) {
  const numbers = String(open).split(',').filter(Boolean).map(Number)
  const registry = decodeNotes(notes)
  const current = numbers.find((number) => registry.p[number]?.n)
  Object.values(registry.p).forEach((entry) => delete entry.n)
  const isFrozen = bare && inherited
  const isSole = !inherited && numbers.length === 1
  const isQuestion = question || outcome === QUESTION_OUTCOME
  const allowed = CLOSING_KINDS[isQuestion ? QUESTION_OUTCOME : outcome] || []
  const closing = unproven ? allowed.filter((kind) => kind !== 'mudou') : allowed
  const isSplit = !isQuestion && Boolean(CLOSING_KINDS[outcome])
  const about = (number) => points.filter((point) => refsOf(point).includes(idOf(number)))
  const isOpening = (number) => Boolean(registry.p[number]?.a)
  const isDone = (number, list) => list.every((point) => closing.includes(point.kind) || (isOpening(number) && point.kind === NO_REQUEST))
  const isSent = outcome === 'atualizada' && !unproven
  const isUnfinished = (point) => !SETTLED_KINDS.includes(point.kind) && point.kind !== 'respondeu' && point.kind !== NO_REQUEST && !(point.kind === 'mudou' && isSent)
  const isNew = (point) => !numbers.some((number) => refsOf(point).includes(idOf(number)))
  const isWhole = !inherited && isQuestion
  const isRepeatAsked = !inherited && !isQuestion && !ANSWERED_OUTCOMES.includes(outcome)
  if (isRepeatAsked) return { open: [], forgotten: [], dropped: [], ignored: [], notes: '', marker: lost > 0 ? NO_PENDING_MARK : '' }
  const isCovered = current !== undefined && !isSplit
  const added = isFrozen || isWhole || isCovered ? [] : points.filter((point) => isNew(point) && isUnfinished(point))
  const isHandedOver = current !== undefined && added.length > 0 && (isSole || about(current).length > 0) && isDone(current, about(current))
  const addedNumbers = added.map((point, index) => (isHandedOver ? (index === 0 ? current : Number(last) + index) : Number(last) + index + 1))
  const origin = registry.p[current]?.c
  addedNumbers.forEach((number, index) => { registry.p[number] = { t: sanitize(added[index].text, NOTE_LIMIT), ...(origin ? { de: origin } : {}) } })
  const isOpen = (number) => {
    if (isFrozen) return true
    if (number === current) {
      const own = [...about(number), ...points.filter((point) => isNew(point) && point.kind !== NO_REQUEST)]
      const cited = isSole ? own : about(number)
      return cited.length === 0 || !isDone(number, isSplit ? about(number) : own)
    }
    const isCited = about(number).length > 0
    if (isWhole || inherited || registry.p[number]?.c) return !(isCited && isDone(number, about(number)))
    return isCited && !isDone(number, about(number))
  }
  const unsettled = [...numbers.filter((number) => !(isHandedOver && number === current) && isOpen(number)), ...addedNumbers].sort((first, second) => first - second)
  const isForgottenOpening = (number) => isOpening(number) && about(number).length === 0
  const isLeftAlone = isSplit && !isFrozen && points.length > 0 && unsettled.every(isForgottenOpening)
  const remaining = isLeftAlone ? [] : unsettled
  const ignored = isLeftAlone ? unsettled.map((number) => registry.p[number].t) : []
  const forgotten = accuse ? numbers.filter((number) => number !== current && !isOpening(number) && about(number).length === 0) : []
  const isOver = !isFrozen && remaining.length > 0 && keys.split(',').length > MAX_ROUNDS
  const kept = isOver ? [] : remaining
  const finished = isFrozen ? [] : points.filter((point) => closing.includes(point.kind)).map((point) => sanitize(point.text, NOTE_LIMIT))
  registry.f = [...registry.f, ...finished].slice(-DONE_LIMIT)
  const keptNotes = kept.length > 0 ? encodeNotes(registry) : ''
  const marker = () => {
    if (kept.length === 0) return inherited || isOver || lost > 0 || ignored.length > 0 ? NO_PENDING_MARK : ''
    const pendingMark = `<!-- jerry-pendentes:${keys}/${kept.join(',')}/${Math.max(Number(last), ...addedNumbers)}/${base} -->`
    return keptNotes ? `${pendingMark}\n<!-- jerry-pontos:${keptNotes} -->` : pendingMark
  }
  return { open: kept, forgotten, dropped: isOver ? remaining : [], ignored, notes: encodeNotes(registry), marker: marker() }
}

function pendingSection({ repository, number, keys, base, open, forgotten, dropped = [], ignored = [], gone = [], notes = '', points = [], lost, question, bare = false }) {
  const [kind, id] = String(keys).split(',')[0].split(':')
  const pull = `https://github.com/${repository}/pull/${number}`
  const link = `[pedido](${pull}#${kind === 'review' ? `pullrequestreview-${id}` : `issuecomment-${id}`})`
  const registry = decodeNotes(notes)
  const nameOf = (point) => {
    const source = registry.p[point]?.c
    if (typeof source === 'string') {
      const [sourceKind, sourceId] = source.split(':')
      const isReview = sourceKind === 'review'
      const anchor = `${pull}#${isReview ? `pullrequestreview-${sourceId}` : `issuecomment-${sourceId}`}`
      if (point === 1 && !isReview) return 'o pedido'
      return isReview ? `ponto ${point} ([texto da revisão](${anchor}))` : `ponto ${point} ([seu comentário](${anchor}))`
    }
    if (point > base) return `ponto ${point}`
    return kind === 'review' ? `comentário ${point}` : 'o pedido'
  }
  const reasonOf = (point) => points.filter((entry) => refsOf(entry).includes(idOf(point))).map((entry) => sanitize(entry.text, NOTE_LIMIT)).join(' ') || registry.p[point]?.t || ''
  const names = (numbers) => numbers.map(nameOf).join(', ')
  const section = (withReasons) => [
    bare && question && open.length > 0 ? `Há pedidos esperando a sua resposta: veja a [última pergunta](${pull}#issuecomment-${question}).` : '',
    open.length > 0 ? `Ainda por fazer (${link}):\n${open.map((point) => `- ${[nameOf(point), withReasons ? reasonOf(point) : ''].filter(Boolean).join(': ')}`).join('\n')}` : '',
    open.length > 0 ? 'Na próxima resposta marcando o Jerry eu retomo; para tirar algum, diga qual.' : '',
    ...ignored.map((text) => `Não tratei o texto da revisão: "${text}". Se havia um pedido nele, peça de novo.`),
    forgotten.length > 0 ? `Não tratei nesta resposta: ${names(forgotten)}.` : '',
    gone.length > 0 ? `O que você pediu em ${names(gone)} não existe mais, então tirei da lista.` : '',
    dropped.length > 0 ? `Já foram ${MAX_ROUNDS} rodadas, então tirei da lista: ${names(dropped)}. Se ainda quiser, peça de novo.` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) deste pedido.` : ''
  ].filter(Boolean).join('\n')
  const full = section(true)
  return (full.length > SECTION_LIMIT ? section(false) : full).slice(0, SECTION_LIMIT)
}

module.exports = { resume, settle, pendingSection, MAX_ROUNDS }
