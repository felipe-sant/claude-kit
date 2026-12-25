const KEY_SOURCE = '(?:comment|review):[0-9]+'
const PENDING_MARK = new RegExp(`<!-- jerry-pendentes:(?:nenhum|(${KEY_SOURCE}(?:,${KEY_SOURCE})*)/([0-9]+(?:,[0-9]+)*)) -->`)
const NO_PENDING_MARK = '<!-- jerry-pendentes:nenhum -->'
const MAX_ROUNDS = 5
const CLOSING_KINDS = {
  atualizada: ['mudou', 'respondeu', 'recusou', 'retirado'],
  respondida: ['respondeu', 'recusou', 'retirado'],
  'em-dia': ['respondeu', 'recusou', 'retirado']
}

const idOf = (number) => `P${number}`

async function lastChain(replies, isTrusted) {
  const trusted = []
  let lost = 0
  let current
  for (const reply of [...replies].reverse()) {
    const mark = reply.body.match(PENDING_MARK)
    if (!mark) continue
    const isEnd = !mark[1]
    if (!(await isTrusted(reply))) {
      if (!current) lost += 1
      continue
    }
    current = current || mark
    if (isEnd) break
    trusted.unshift(reply)
  }
  if (!current?.[1]) return { keys: [], open: [], replies: [], lost }
  return { keys: current[1].split(','), open: current[2].split(',').map(Number), replies: trusted, lost }
}

function pointLines(original, open) {
  if (!original) return open.map((number) => `[${idOf(number)}] (não consegui reler o texto deste ponto)`)
  if (!original.sections) return open.includes(1) ? [`[P1] o pedido: ${original.request}`] : []
  const opening = original.opening ? [`Texto da revisão: ${original.opening}`] : []
  const points = original.sections.flatMap((section, index) => (open.includes(index + 1) ? [[section.earlier, `[${idOf(index + 1)}] comentário ${index + 1}: ${section.body}`].filter(Boolean).join('\n')] : []))
  return [...opening, ...points]
}

function pendingRequest({ original, open, answers, current, omitted, lost }) {
  return [
    'Pedido original, com os pontos que continuam pendentes:',
    ...pointLines(original, open),
    omitted > 0 ? `${omitted} respostas antigas ficaram de fora.` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) desta cadeia.` : '',
    ...answers.map((answer) => `Resposta anterior do dono:\n${answer}`),
    `Pedido atual do dono:\n${current}`
  ].filter(Boolean).join('\n\n')
}

async function resume({ replies, isTrusted, read, asked }) {
  const chain = await lastChain(replies, isTrusted)
  if (chain.open.length === 0) {
    const size = asked.sections?.length || 1
    return { keys: [asked.key], open: Array.from({ length: size }, (_, index) => index + 1), inherited: false, lost: chain.lost }
  }
  const [originalKey, ...answerKeys] = chain.keys
  const recent = answerKeys.slice(-MAX_ROUNDS)
  let lost = chain.lost
  const reread = async (key) => {
    const found = await read(key)
    if (!found) lost += 1
    return found
  }
  const original = await reread(originalKey)
  const answers = []
  for (const key of recent) {
    const found = await reread(key)
    if (found) answers.push(found.request)
  }
  const request = pendingRequest({ original, open: chain.open, answers, current: asked.request, omitted: answerKeys.length - recent.length, lost })
  const items = chain.open.map((number) => ({ id: idOf(number), ...pointContext(original?.context?.[number - 1]) }))
  const previous = chain.replies.map((reply) => reply.body).join('\n\n---\n\n')
  return { keys: [...chain.keys, asked.key], open: chain.open, inherited: true, lost, request, previous, items }
}

function pointContext(context) {
  if (!context) return {}
  return { arquivo: context.arquivo, linha: context.linha, trecho: context.trecho, ...(context.jaRespondidos ? { jaRespondidos: context.jaRespondidos } : {}), ...(context.outraPessoa ? { outraPessoa: true } : {}) }
}

function settle({ keys, open, inherited, accuse, outcome, points, question = false }) {
  const numbers = String(open).split(',').filter(Boolean).map(Number)
  const closing = question ? [] : CLOSING_KINDS[outcome] || []
  const about = (number) => points.filter((point) => (point.refs || []).includes(idOf(number)))
  const isClosed = (number) => about(number).length > 0 && about(number).every((point) => closing.includes(point.kind))
  const remaining = numbers.filter((number) => !isClosed(number))
  const forgotten = accuse ? numbers.filter((number) => about(number).length === 0) : []
  const isKept = inherited || question || outcome === 'pergunta'
  if (!isKept) return { open: [], forgotten: [], marker: '' }
  return { open: remaining, forgotten, marker: remaining.length > 0 ? `<!-- jerry-pendentes:${keys}/${remaining.join(',')} -->` : NO_PENDING_MARK }
}

function pendingSection({ repository, number, keys, open, forgotten, lost }) {
  const [kind, id] = String(keys).split(',')[0].split(':')
  const anchor = kind === 'review' ? `pullrequestreview-${id}` : `issuecomment-${id}`
  const link = `[pedido](https://github.com/${repository}/pull/${number}#${anchor})`
  const names = (numbers) => numbers.map((point) => (kind === 'review' ? `comentário ${point}` : 'o pedido')).join(', ')
  return [
    open.length > 0 ? `Continua pendente: ${names(open)} (${link}). Na próxima resposta marcando o Jerry eu retomo; para tirar algum, diga qual.` : '',
    forgotten.length > 0 ? `Não tratei nesta resposta: ${names(forgotten)}.` : '',
    lost > 0 ? `Não consegui reler ${lost} mensagem(ns) anterior(es) deste pedido.` : ''
  ].filter(Boolean).join('\n')
}

module.exports = { resume, settle, pendingSection, MAX_ROUNDS }
