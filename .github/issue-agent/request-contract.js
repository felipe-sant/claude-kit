const MENTION_PATTERN = /(?<![\w-])@jerry-the-helper(?![\w-])/i
const HIDDEN_PATTERN = /<!--[\s\S]*?(?:-->|$)/g
const CODE_PATTERN = /^[ \t]*(`{3,}|~{3,})[\s\S]*?(?:^[ \t]*\1[`~]*[ \t]*$|(?![\s\S]))|(?<!`)(`+)(?!`)(?:(?!\2(?!`))[^\n])*?\2(?!`)/gm
const QUOTE_PATTERN = /^\s*>.*$/gm
const REPLY_LIMIT = 6000
const RESULT_KINDS = {
  mudou: 'Mudei',
  respondeu: 'Respondi',
  'precisa-de-resposta': 'Preciso de uma resposta',
  recusou: 'Recusei',
  'nao-fez': 'Não fiz'
}
const UNSENT_CHANGE = 'Tentei mudar, sem enviar'
const UNCONFIRMED_CHANGE = 'Mudei, sem confirmar o envio'
const APP_CHECKS = 'As checagens do GitHub rodam sozinhas no pull request.'
const APPROVAL_CHECKS = 'O envio saiu pela automação do GitHub: para as checagens rodarem, abra o pull request e escolha "Approve workflows to run".'
const REGENERATED = 'Os arquivos gerados foram refeitos a partir das fontes.'
const NOTHING_SENT = 'Não enviei nada: a branch continua como estava.'
const OUTCOMES = {
  'em-dia': 'A branch já está em dia com a principal: não há o que fazer.',
  atualizada: 'Atualizei a branch deste pull request com a principal. Não mesclei o pull request.',
  respondida: `Só respondi. ${NOTHING_SENT}`,
  pergunta: `Preciso da sua resposta antes de continuar. ${NOTHING_SENT} Para seguir, responda marcando o Jerry.`,
  'checagem-falhou': `As checagens não passaram depois da junção. ${NOTHING_SENT}`,
  moveu: `Alguém enviou algo para a branch enquanto eu trabalhava. ${NOTHING_SENT} O envio de quem chegou primeiro está inteiro: peça de novo.`,
  'envio-recusado': `O GitHub recusou o envio, em geral por falta de permissão, por exemplo quando a junção traz mudanças nas automações. ${NOTHING_SENT} Atualize a branch à mão.`,
  'spec-com-codigo': `Este pull request é só de especificação e o trabalho traria código. ${NOTHING_SENT}`,
  workflow: `O trabalho mudaria as automações do GitHub, que eu não altero. ${NOTHING_SENT}`,
  falhou: `Não consegui concluir o pedido. ${NOTHING_SENT}`,
  apagada: 'A branch deste pull request não existe mais. Não enviei nada.',
  'sem-conferencia': 'Não consegui falar com o GitHub para conferir a branch. Não enviei nada. Marque o Jerry de novo.',
  'envio-incerto': 'O envio falhou e não consegui conferir se chegou ao GitHub. Confira o último commit da branch antes de pedir de novo.'
}
const REFUSALS = {
  copia: 'Este pull request vem de uma cópia do repositório, e eu só atendo os deste repositório.',
  fechado: 'Este pull request está fechado: não mudei nada.',
  protegida: 'Esta branch é a principal ou a do pull request de versão, que eu nunca altero.'
}

const spokenText = (body) => String(body || '').replace(HIDDEN_PATTERN, ' ').replace(CODE_PATTERN, ' ').replace(QUOTE_PATTERN, ' ')

const mentionsJerry = (body) => MENTION_PATTERN.test(spokenText(body))

const isBareMention = (body) => mentionsJerry(body) && spokenText(body).replace(MENTION_PATTERN, '').trim() === ''

const stripped = (text) => text.replace(/@/g, '').replace(HIDDEN_PATTERN, '').replace(/<!--/g, '')

function withoutHidden(text) {
  const next = stripped(text)
  return next === text ? text : withoutHidden(next)
}

function sanitize(text, limit = REPLY_LIMIT) {
  const clean = withoutHidden(String(text || '')).trim()
  return clean.length > limit ? `${clean.slice(0, limit)}…` : clean
}

const keyMarker = (key) => `<!-- jerry-pedido:${key} -->`

const isText = (value) => typeof value === 'string' && value.trim() !== ''

function parseResult(raw) {
  let result
  try {
    result = JSON.parse(raw)
  } catch {
    return null
  }
  const { update, points, conflicts = [] } = result || {}
  if (typeof update !== 'boolean' || !Array.isArray(points) || points.length === 0 || !Array.isArray(conflicts)) return null
  if (!points.every((point) => point && Object.hasOwn(RESULT_KINDS, point.kind) && isText(point.text))) return null
  if (!conflicts.every((conflict) => conflict && isText(conflict.file) && isText(conflict.resolution))) return null
  return { update, points, conflicts }
}

const listOf = (title, lines) => (lines.length > 0 ? `**${title}**\n${lines.map((line) => `- ${line}`).join('\n')}` : '')

function buildReply({ key, outcome, result, pushedWithApp, regenerated, detail }) {
  const sent = outcome === 'atualizada'
  const unsentChange = outcome === 'envio-incerto' ? UNCONFIRMED_CHANGE : UNSENT_CHANGE
  const labelOf = (kind) => (kind === 'mudou' && !sent ? unsentChange : RESULT_KINDS[kind])
  const points = (result?.points || []).map((point) => `${labelOf(point.kind)}: ${sanitize(point.text)}`)
  const conflicts = (result?.conflicts || []).map((conflict) => `${sanitize(conflict.file)}: ${sanitize(conflict.resolution)}`)
  const parts = [
    OUTCOMES[outcome],
    listOf('O pedido, ponto a ponto', points),
    listOf(sent ? 'Conflitos e como resolvi' : 'Conflitos encontrados', conflicts),
    sent && regenerated ? REGENERATED : '',
    sent ? (pushedWithApp ? APP_CHECKS : APPROVAL_CHECKS) : '',
    detail ? sanitize(detail) : '',
    keyMarker(key)
  ]
  return sanitizeLength(parts.filter(Boolean).join('\n\n'))
}

function sanitizeLength(body) {
  return body.length > REPLY_LIMIT * 2 ? `${body.slice(0, REPLY_LIMIT * 2)}…\n\n${body.slice(body.lastIndexOf('<!--'))}` : body
}

const refusalReply = (key, reason) => `${REFUSALS[reason]}\n\n${keyMarker(key)}`

const ACKNOWLEDGEMENT = 'Recebi o pedido. Começo assim que a fila do Jerry liberar e respondo aqui.'
const NOT_FORWARDED = 'Não consegui encaminhar o pedido: o GitHub não confirmou o recebimento. Marque o Jerry de novo em um novo comentário.'

module.exports = { mentionsJerry, isBareMention, sanitize, parseResult, buildReply, refusalReply, keyMarker, ACKNOWLEDGEMENT, NOT_FORWARDED }
