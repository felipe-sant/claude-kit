const { SPEC_ID } = require('./request-spec')

const MENTION_PATTERN = /(?<![\w-])@jerry-the-helper(?![\w-])/i
const HIDDEN_PATTERN = /<!--[\s\S]*?(?:-->|$)/g
const CODE_PATTERN = /^[ \t]*(`{3,}|~{3,})[\s\S]*?(?:^[ \t]*\1[`~]*[ \t]*$|(?![\s\S]))|(?<!`)(`+)(?!`)(?:(?!\2(?!`))[^\n])*?\2(?!`)/gm
const QUOTE_PATTERN = /^\s*>.*$/gm
const REPLY_LIMIT = 6000
const POINT_REF = /^P[1-9][0-9]*$/
const DROPPED_LIMIT = 20
const NAME_LIMIT = 200
const RESULT_KINDS = {
  mudou: 'Mudei',
  respondeu: 'Respondi',
  'precisa-de-resposta': 'Preciso de uma resposta',
  recusou: 'Recusei',
  'nao-fez': 'Não fiz',
  retirado: 'Tirei, a seu pedido',
  impossivel: 'Não consigo fazer',
  'sem-pedido': ''
}
const UNSENT_CHANGE = 'Tentei mudar, sem enviar'
const UNCONFIRMED_CHANGE = 'Mudei, sem confirmar o envio'
const APP_CHECKS = 'As checagens do GitHub rodam sozinhas no pull request.'
const APPROVAL_CHECKS = 'O envio saiu pela automação do GitHub: para as checagens rodarem, abra o pull request e escolha "Approve workflows to run".'
const SENT_CHANGES = 'Enviei as mudanças para a branch deste pull request. Não mesclei o pull request.'
const UNPROVEN_CHANGE = 'Disse que mudei, mas nenhum arquivo mudou'
const OWN_AUTOMATION_WARNING = '**Atenção:** este trabalho muda as automações do próprio Jerry ou a configuração do Claude, e só vale depois do merge.'
const REGENERATED = 'Os arquivos gerados foram refeitos a partir das fontes.'
const NOTHING_SENT = 'Não enviei nada: a branch continua como estava.'
const OUTCOMES = {
  'em-dia': 'A branch já está em dia com a principal: não há o que fazer.',
  atualizada: 'Atualizei a branch deste pull request com a principal. Não mesclei o pull request.',
  respondida: `Só respondi. ${NOTHING_SENT}`,
  pergunta: `Preciso da sua resposta antes de continuar. ${NOTHING_SENT} Para seguir, responda marcando o Jerry.`,
  'checagem-falhou': `As checagens não passaram no trabalho. ${NOTHING_SENT}`,
  'workflow-desfeito': `O trabalho desfaria uma mudança de automação que veio da principal. ${NOTHING_SENT}`,
  'teste-afrouxado': `O trabalho apagaria ou desligaria um teste, o que eu não faço. ${NOTHING_SENT} Se for isso mesmo, faça essa parte à mão.`,
  'checagens-alteradas': `O trabalho mudaria o que confere o próprio trabalho: comandos, dependências, arquivo de travamento ou configuração das checagens. ${NOTHING_SENT} Se for isso mesmo, faça essa parte à mão.`,
  'configuracao-do-dono': `O trabalho mudaria configuração que dá permissão ou executa comando, ou um arquivo de instruções que eu não mudo. Isso fica com você. ${NOTHING_SENT}`,
  'status-alterado': `O trabalho mudaria o status de uma especificação, e comentário não aprova nem retira aprovação. ${NOTHING_SENT}`,
  'spec-aprovada': `O trabalho mudaria regra ou critério de uma especificação aprovada sem a sua confirmação. ${NOTHING_SENT} Para confirmar, responda marcando o Jerry.`,
  'spec-ilegivel': `O trabalho mudaria, em uma especificação aprovada, um trecho das regras que não sei ligar a um código, e por isso não há como confirmar. ${NOTHING_SENT} Faça essa parte à mão.`,
  'sem-revisao': `Não consegui confirmar a revisão do trabalho. ${NOTHING_SENT}`,
  'revisao-bloqueio': `A revisão do trabalho ficou com problema em aberto ou sem veredito. ${NOTHING_SENT}`,
  moveu: `Alguém enviou algo para a branch enquanto eu trabalhava. ${NOTHING_SENT} O envio de quem chegou primeiro está inteiro.`,
  'envio-recusado': `O GitHub recusou o envio, em geral por falta de permissão, por exemplo quando a junção traz mudanças nas automações. ${NOTHING_SENT} Atualize a branch à mão.`,
  'spec-com-codigo': `Este pull request é só de especificação e o trabalho traria código. ${NOTHING_SENT}`,
  'pendente-esquecido': `A resposta deixou ponto pendente sem tratar. ${NOTHING_SENT} Para seguir, responda marcando o Jerry.`,
  workflow: `O trabalho mudaria as automações do GitHub, que eu não altero. ${NOTHING_SENT}`,
  falhou: `Não consegui concluir o pedido. ${NOTHING_SENT}`,
  apagada: 'A branch deste pull request não existe mais. Não enviei nada.',
  'sem-conferencia': 'Não consegui falar com o GitHub para conferir a branch. Não enviei nada.',
  'envio-incerto': 'O envio falhou e não consegui conferir se chegou ao GitHub. Confira o último commit da branch antes de pedir de novo.'
}
const NOT_STORED = 'Este pedido não ficou guardado: repita o pedido inteiro, marcando o Jerry.'
const KEPT_OUTCOMES = ['em-dia', 'atualizada', 'respondida', 'pergunta', 'apagada']
const STORED_MARK = /jerry-pendentes:[a-z]+:/
const REFUSALS = {
  copia: 'Este pull request vem de uma cópia do repositório, e eu só atendo os deste repositório.',
  fechado: 'Este pull request está fechado: não mudei nada.',
  protegida: 'Esta branch é a principal ou a do pull request de versão, que eu nunca altero.',
  'conversa-ilegivel': 'Não consegui ler a conversa deste pull request, e não trabalho com ela pela metade. Não enviei nada. Repita o pedido inteiro, marcando o Jerry.',
  'conversa-de-outro': 'Nesta conversa há comentário de outra pessoa, que não leio como pedido, e de você só veio a marcação. Escreva o que quer que eu faça e marque o Jerry.',
  'conversa-respondida': 'O que você escreveu antes nesta conversa eu já respondi, e agora só veio a marcação. Escreva o que quer que eu faça e marque o Jerry. Se a minha resposta foi uma falha ou uma pergunta, repita o pedido inteiro.'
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

const receivedMarker = (key) => `<!-- jerry-recebido:${key} -->`

const failedMarker = (key) => `<!-- jerry-falhou:${key} -->`

const isNumber = (value) => /^[1-9][0-9]*$/.test(String(value || ''))

function originLine(origin) {
  if (!isNumber(origin?.review)) return ''
  const pull = `https://github.com/${origin.repository}/pull/${origin.number}`
  const comments = String(origin.comments || '').split(',').filter(isNumber).map((id, index) => `[comentário ${index + 1}](${pull}#discussion_r${id})`)
  return `Origem: [revisão](${pull}#pullrequestreview-${origin.review})${comments.length > 0 ? `; ${comments.join(', ')}` : ''}.`
}

const isText = (value) => typeof value === 'string' && value.trim() !== ''

const withValidRefs = (point) => (point.refs === undefined ? point : { ...point, refs: Array.isArray(point.refs) ? point.refs.filter((ref) => POINT_REF.test(ref)) : [] })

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
  const { review, confirmed, contradicts } = result
  return { update, points: points.map(withValidRefs), conflicts, ...(review === undefined ? {} : { review }), ...(confirmed === undefined ? {} : { confirmed }), ...(contradicts === undefined ? {} : { contradicts }), ...(result.instructions === undefined ? {} : { instructions: result.instructions }) }
}

const specIds = (ids) => (Array.isArray(ids) ? ids.filter((id) => SPEC_ID.test(id)) : [])

const listOf = (title, lines) => (lines.length > 0 ? `**${title}**\n${lines.map((line) => `- ${line}`).join('\n')}` : '')

function caseLines(cases) {
  const lines = cases.slice(0, DROPPED_LIMIT).map(({ name, file }) => `${sanitize(name, NAME_LIMIT)} (${sanitize(file)})`)
  if (cases.length > DROPPED_LIMIT) lines.push(`e mais ${cases.length - DROPPED_LIMIT}.`)
  return lines
}

const DONE_OUTCOMES = ['em-dia', 'atualizada', 'respondida']
const UNDONE_KINDS = ['recusou', 'nao-fez', 'impossivel']

function answerResult(outcome, points, askToConfirm, unproven) {
  if (askToConfirm.length > 0 || outcome === 'pergunta' || points.some((point) => point.kind === 'precisa-de-resposta')) return 'pergunta'
  if (!DONE_OUTCOMES.includes(outcome) || unproven) return 'falha'
  const isUnsent = (point) => outcome !== 'atualizada' && point.kind === 'mudou'
  const hasUnsent = points.some(isUnsent)
  if (hasUnsent && !points.some((point) => point.kind === 'respondeu')) return 'falha'
  return hasUnsent || points.some((point) => UNDONE_KINDS.includes(point.kind)) ? 'parcial' : 'atendido'
}

const resultMarker = (result) => `<!-- jerry-resultado:${result} -->`

function buildReply({ key, outcome, result, pushedWithApp, regenerated, detail, merged = true, changedFiles, ownAutomation, changedSpec = [], pending, askToConfirm = [], discarded = [], rejected = [], droppedTests = [], lostTests = [], origin }) {
  const sent = outcome === 'atualizada'
  const unsentChange = outcome === 'envio-incerto' ? UNCONFIRMED_CHANGE : UNSENT_CHANGE
  const unproven = sent && changedFiles?.length === 0 && (result?.conflicts || []).length === 0
  const labelOf = (kind) => {
    if (kind !== 'mudou') return RESULT_KINDS[kind]
    if (!sent) return unsentChange
    return unproven ? UNPROVEN_CHANGE : RESULT_KINDS[kind]
  }
  const files = sent ? (changedFiles || []).map((file) => sanitize(file)) : []
  const dropped = sent ? caseLines(droppedTests) : []
  const points = (result?.points || []).filter((point) => point.kind !== 'sem-pedido').map((point) => `${labelOf(point.kind)}: ${sanitize(point.text)}`)
  const conflicts = (result?.conflicts || []).map((conflict) => `${sanitize(conflict.file)}: ${sanitize(conflict.resolution)}`)
  const parts = [
    sent && ownAutomation ? OWN_AUTOMATION_WARNING : '',
    sent && !merged ? SENT_CHANGES : OUTCOMES[outcome],
    listOf('O pedido, ponto a ponto', points),
    listOf(sent ? 'Conflitos e como resolvi' : 'Conflitos encontrados', conflicts),
    listOf('Arquivos que mudaram (conferido)', files),
    listOf('Casos de teste que saíram ou mudaram de nome (conferido por texto)', dropped),
    listOf('Casos de teste que faltaram ao juntar o conflito', caseLines(lostTests)),
    changedSpec.length > 0 ? `Mudei na especificação aprovada: ${changedSpec.join(', ')}. A aprovação continua valendo.` : '',
    askToConfirm.length > 0 ? `Regras e critérios em questão: ${askToConfirm.join(', ')}.` : '',
    sent && regenerated ? REGENERATED : '',
    sent ? (pushedWithApp ? APP_CHECKS : APPROVAL_CHECKS) : '',
    detail ? sanitize(detail) : '',
    discarded.length > 0 ? `Não levei as edições em arquivos de instruções: ${discarded.map((file) => sanitize(file)).join(', ')}. Só vale o que é escrito na cópia à parte e declarado.` : '',
    rejected.length > 0 ? `Não mudo ${rejected.map((file) => sanitize(file)).join(', ')}: dá permissão ou executa comando, é gerado ou está fora da lista de instruções. Isso fica com você.` : '',
  ]
  const answered = answerResult(outcome, result?.points || [], askToConfirm, unproven)
  const markers = [resultMarker(answered === 'atendido' && pending?.isOpen ? 'parcial' : answered), askToConfirm.length > 0 ? `<!-- jerry-confirma:${askToConfirm.join(',')} -->` : '', pending?.marker || '', keyMarker(key)]
  const isLost = !KEPT_OUTCOMES.includes(outcome) && askToConfirm.length === 0 && !STORED_MARK.test(pending?.marker || '')
  return [sanitizeLength(parts.filter(Boolean).join('\n\n')), pending?.section, isLost ? NOT_STORED : '', originLine(origin), ...markers].filter(Boolean).join('\n\n')
}

function sanitizeLength(body) {
  return body.length > REPLY_LIMIT * 2 ? `${body.slice(0, REPLY_LIMIT * 2)}…` : body
}

const refusalReply = (key, reason, origin) => [REFUSALS[reason], originLine(origin), resultMarker('falha'), keyMarker(key)].filter(Boolean).join('\n\n')

const ACKNOWLEDGEMENT = 'Recebi o pedido. Começo assim que a fila do Jerry liberar e respondo aqui.'
const RECEIVED = 'Recebi o pedido. Respondo aqui.'
const LINE_WITHOUT_REVIEW = 'Não consigo atender este comentário de linha, porque o GitHub não o liga a uma revisão. Peça em um comentário geral.'
const FORWARD_UNKNOWN = 'Não consegui confirmar se o pedido foi encaminhado; se a resposta não vier, repita o pedido inteiro, marcando o Jerry.'
const NOT_FORWARDED = 'Não consegui encaminhar o pedido: o GitHub não confirmou o recebimento. Repita o pedido inteiro, marcando o Jerry, em um novo comentário.'

module.exports = { mentionsJerry, isBareMention, sanitize, parseResult, specIds, buildReply, refusalReply, keyMarker, receivedMarker, failedMarker, isNumber, ACKNOWLEDGEMENT, RECEIVED, LINE_WITHOUT_REVIEW, NOT_FORWARDED, FORWARD_UNKNOWN }
