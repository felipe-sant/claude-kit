const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const { selectAgent, extractDependencies, normalizeIssue, ISSUES_QUERY } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'select-issues.js'))

let counter = 0
function issue(overrides = {}) {
  counter += 1
  return {
    number: counter,
    createdAt: `2026-01-${String(counter).padStart(2, '0')}T00:00:00Z`,
    isPullRequest: false,
    authorAssociation: 'OWNER',
    assignees: [],
    labels: ['Size: P'],
    linkedPullRequests: 0,
    comments: [],
    body: '',
    ...overrides
  }
}

function approvedPull(issueNumber, overrides = {}) {
  return specPull(issueNumber, { labels: ['Spec', 'Spec Aprovada'], ...overrides })
}

function select(issues, extra = {}) {
  return selectAgent({ issues, branches: [], requested: null, ...extra })
}

const agentComment = { author: 'claude[bot]', body: 'Tamanho definido pelo agente de issues: P' }
const newClassificationComment = { author: 'claude[bot]', body: '<!-- jerry-classificacao: nova -->\n\nTamanho definido pelo agente de issues: M.' }

function specPull(issueNumber, overrides = {}) {
  return { number: 1000 + issueNumber, branch: `feat/${issueNumber}-especificacao`, labels: ['Spec'], fromRepo: true, body: 'Texto.\n\nAberto pelo agente de issues.', ...overrides }
}

test('P sem pull request, branch e responsável vira pr_issue', () => {
  const target = issue()
  const result = select([target])
  assert.equal(result.prIssue, target.number)
  assert.equal(result.reason, `Pull request da issue ${target.number}.`)
})

test('P com comentário de classificação do agente continua na fila', () => {
  const target = issue({ comments: [agentComment] })
  assert.equal(select([target]).prIssue, target.number)
})

test('P que também tem M ou G nunca entra na fila', () => {
  assert.equal(select([issue({ labels: ['Size: P', 'Size: M'] }), issue({ labels: ['Size: G', 'Size: P'] })]).prIssue, '')
})

test('issue sem tamanho P nunca entra na fila', () => {
  assert.equal(select([issue({ labels: [] }), issue({ labels: ['Size: M'] })]).prIssue, '')
})

test('PP sem bloqueio entra na fila', () => {
  const target = issue({ labels: ['Size: PP'] })
  assert.equal(select([target]).prIssue, target.number)
})

test('de PP e P sem bloqueio, a fila escolhe a mais antiga, seja qual for o tamanho', () => {
  const olderPp = issue({ labels: ['Size: PP'], createdAt: '2025-01-01T00:00:00Z' })
  const newerP = issue({ labels: ['Size: P'] })
  assert.equal(select([newerP, olderPp]).prIssue, olderPp.number)
  const olderP = issue({ labels: ['Size: P'], createdAt: '2025-01-01T00:00:00Z' })
  const newerPp = issue({ labels: ['Size: PP'] })
  assert.equal(select([newerPp, olderP]).prIssue, olderP.number)
})

for (const block of ['Aguardando Resposta', 'Bloqueio: mudança que quebra', 'Bloqueio: apagar arquivo']) {
  test(`P com a etiqueta "${block}" fica fora da fila`, () => {
    const blocked = issue({ labels: ['Size: P', block] })
    const next = issue()
    assert.equal(select([blocked, next]).prIssue, next.number)
  })
}

test('PP com bloqueio fica fora da fila', () => {
  assert.equal(select([issue({ labels: ['Size: PP', 'Bloqueio: não reproduz'] })]).prIssue, '')
})

const DAY_START = new Date('2026-12-24T03:00:00Z')
const TRIED_REASON = 'As issues que restam já foram tentadas hoje e voltam amanhã.'
const tried = (...pairs) => new Set(pairs.map(([number, stage]) => `${number}:${stage}`))

function jerryPull(issueNumber, overrides = {}) {
  return { number: 2000 + issueNumber, branch: `feat/${issueNumber}-mudanca`, labels: [], fromRepo: true, body: 'Texto.\n\nAberto pelo agente de issues.', ...overrides }
}

function jerrySpecPull(issueNumber, overrides = {}) {
  return jerryPull(issueNumber, { labels: ['Spec'], ...overrides })
}

const approvedJerryPull = (issueNumber, overrides = {}) => jerrySpecPull(issueNumber, { labels: ['Spec', 'Spec Aprovada'], ...overrides })

const waitingThree = () => [jerryPull(901), jerryPull(902), jerryPull(903)]

test('já houve trabalho hoje e há issue livre: a fila começa a próxima', () => {
  const done = issue()
  const next = issue()
  assert.equal(select([done, next], { tried: tried([done.number, 'small']) }).prIssue, next.number)
})

test('só restam issues já tentadas hoje: nada começa e o motivo diz que voltam amanhã', () => {
  const done = issue()
  const result = select([done], { tried: tried([done.number, 'small']) })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, TRIED_REASON)
})

test('pedido manual começa a issue mesmo já tentada hoje e com 3 esperando', () => {
  const target = issue({ comments: [failureComment('2026-12-24T12:00:00Z')] })
  const result = select([target], { requested: String(target.number), tried: tried([target.number, 'small']), pulls: waitingThree(), dayStart: DAY_START })
  assert.equal(result.prIssue, target.number)
})

test('número só com espaços conta como pedido automático e respeita o que já foi tentado', () => {
  const done = issue()
  assert.equal(select([done], { requested: '   ', tried: tried([done.number, 'small']) }).reason, TRIED_REASON)
})

test('retomada tentada hoje com a aprovação ainda na issue não se repete sozinha', () => {
  const approved = issue({ labels: ['Size: M', ] })
  const result = select([approved], { pulls: [approvedPull(approved.number)], tried: tried([approved.number, 'build']) })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, TRIED_REASON)
})

test('especificação escrita hoje e aprovada hoje é retomada no mesmo dia, porque é outra fase', () => {
  const approved = issue({ labels: ['Size: M', ] })
  const result = select([approved], { pulls: [approvedPull(approved.number)], tried: tried([approved.number, 'spec']) })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
})

function failureComment(updatedAt, overrides = {}) {
  return { author: 'claude[bot]', body: 'Não deu.\n\n<!-- issue-agent-falha -->', updatedAt, ...overrides }
}

test('issue que falhou hoje fica para amanhã e a próxima começa', () => {
  const failed = issue({ comments: [failureComment('2026-12-24T03:00:00Z')] })
  const next = issue()
  assert.equal(select([failed, next], { dayStart: DAY_START }).prIssue, next.number)
})

test('issue que falhou exatamente na virada do dia não é retomada nem quando é a única', () => {
  const failed = issue({ comments: [failureComment('2026-12-24T03:00:00Z')] })
  const result = select([failed], { dayStart: DAY_START })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, TRIED_REASON)
})

test('issue que falhou antes de hoje volta a ser candidata', () => {
  const failed = issue({ comments: [failureComment('2026-12-24T02:59:59Z')] })
  assert.equal(select([failed], { dayStart: DAY_START }).prIssue, failed.number)
})

test('marca de falha já resolvida, ou escrita por pessoa, não segura a issue', () => {
  const resolved = issue({ comments: [failureComment('2026-12-24T12:00:00Z', { body: '<!-- issue-agent-falha --> <!-- issue-agent-falha-resolvida -->' })] })
  const quoted = issue({ comments: [failureComment('2026-12-24T12:00:00Z', { author: 'maria' })] })
  assert.equal(select([resolved], { dayStart: DAY_START }).prIssue, resolved.number)
  assert.equal(select([quoted], { dayStart: DAY_START }).prIssue, quoted.number)
})

test('com 2 pull requests esperando o dono, a issue nova ainda começa', () => {
  const target = issue()
  assert.equal(select([target], { pulls: [jerryPull(901), jerryPull(902)] }).prIssue, target.number)
})

for (const total of [3, 4]) {
  test(`com ${total} pull requests esperando o dono, nada novo começa e o motivo lista os números`, () => {
    const pulls = [901, 902, 903, 904].slice(0, total).map((number) => jerryPull(number))
    const result = select([issue(), issue({ labels: ['Size: M'], comments: [newClassificationComment] })], { pulls })
    assert.equal(result.prIssue, '')
    assert.equal(result.reason, `Há ${total} pull requests esperando você: ${pulls.map((pull) => `#${pull.number}`).join(', ')}.`)
  })
}

test('com 3 esperando, a M aprovada é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'] })
  const result = select([approved], { pulls: [...waitingThree(), approvedJerryPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
})

test('pull request de especificação cuja issue já fechou continua contando no limite', () => {
  const pulls = [jerryPull(901), jerryPull(902), jerrySpecPull(903)]
  assert.equal(select([issue()], { pulls }).prIssue, '')
})

const WAITING_REASON = 'Há 3 pull requests esperando você: #2901, #2902, #2903.'

test('com 3 esperando e a M aprovada já tentada hoje, o motivo diz também quando ela volta', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'] })
  const pulls = [...waitingThree(), approvedJerryPull(approved.number)]
  const expected = `${WAITING_REASON} A especificação aprovada da issue ${approved.number} já foi tentada hoje: ela volta amanhã, ou antes por pedido manual.`
  assert.equal(select([approved], { pulls, tried: tried([approved.number, 'build']) }).reason, expected)
  const failed = { ...approved, comments: [failureComment('2026-12-24T12:00:00Z')] }
  assert.equal(select([failed], { pulls, dayStart: DAY_START }).reason, expected)
})

test('com 3 esperando e a M aprovada bloqueada, o motivo cita o bloqueio junto do pull request dela', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada', 'Aguardando Resposta', 'Bloqueio: apagar arquivo'] })
  const own = approvedJerryPull(approved.number)
  const result = select([approved], { pulls: [jerryPull(901), jerryPull(902), own] })
  assert.equal(result.reason, `Há 3 pull requests esperando você: #2901, #2902, #${own.number} (a issue ${approved.number} tem etiqueta de bloqueio: Aguardando Resposta, Bloqueio: apagar arquivo).`)
})

test('a G aprovada em desenvolvimento não ocupa vaga no limite de três, mesmo sem a etiqueta de especificação', () => {
  const large = issue({ labels: ['Size: G', 'Spec Aprovada'] })
  const developing = jerryPull(large.number, { labels: ['Spec Aprovada'] })
  const result = select([large, issue()], { pulls: [...waitingThree(), developing] })
  assert.equal(result.reason, WAITING_REASON)
})

test('o bloqueio de uma especificação ainda não aprovada não entra na lista de pull requests', () => {
  const waiting = issue({ labels: ['Size: M', 'Aguardando Resposta'] })
  const result = select([waiting], { pulls: [jerryPull(901), jerryPull(902), jerrySpecPull(waiting.number)] })
  assert.equal(result.reason, `Há 3 pull requests esperando você: #2901, #2902, #${2000 + waiting.number}.`)
})

test('fila só com issues bloqueadas diz que elas esperam o dono e quais são', () => {
  const small = issue({ labels: ['Size: P', 'Aguardando Resposta'] })
  const medium = issue({ labels: ['Size: M', 'Bloqueio: apagar arquivo'] })
  const ignored = [
    issue({ labels: ['Size: XG', 'Aguardando Resposta'] }),
    issue({ labels: ['Aguardando Resposta'] }),
    issue({ labels: ['Size: P', 'Aguardando Resposta'], assignees: ['x'] }),
    issue({ labels: ['Size: G', 'Aguardando Resposta'] })
  ]
  const result = select([medium, small, ...ignored], { pulls: [jerryPull(ignored.at(-1).number, { labels: ['Spec Aprovada'] })] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `Há issues esperando você, com etiqueta de bloqueio: #${small.number}, #${medium.number}.`)
})

const NOT_FROM_JERRY = [
  ['de pessoa, sem a frase', { body: 'Correção.' }],
  ['de cópia de terceiros', { fromRepo: false }],
  ['que só cita a frase no meio do texto', { body: 'A frase "Aberto pelo agente de issues." aparece aqui.' }],
  ['de branch fora do formato', { branch: 'ajuste-solto' }],
  ['sem descrição', { body: '' }]
]

for (const [name, overrides] of NOT_FROM_JERRY) {
  test(`pull request ${name} não conta no limite`, () => {
    const target = issue()
    const pulls = [jerryPull(901), jerryPull(902), jerryPull(903, overrides)]
    assert.equal(select([target], { pulls }).prIssue, target.number)
  })
}

test('a frase do agente com fim de linha do Windows também conta', () => {
  const pulls = [jerryPull(901), jerryPull(902), jerryPull(903, { body: 'Texto.\r\n\r\nAberto pelo agente de issues.\r\n' })]
  assert.equal(select([issue()], { pulls }).prIssue, '')
})

const SPEC_WAITING = [
  ['especificação esperando aprovação conta', ['Size: M'], ['Spec'], true],
  ['especificação de M aprovada não conta', ['Size: M', 'Spec Aprovada'], ['Spec'], false],
  ['especificação de G aprovada não conta', ['Size: G', 'Spec Aprovada'], ['Spec'], false],
  ['G aprovada com etiqueta de bloqueio não conta', ['Size: G', 'Spec Aprovada', 'Aguardando Resposta'], ['Spec'], false],
  ['M aprovada com etiqueta de bloqueio conta', ['Size: M', 'Spec Aprovada', 'Aguardando Resposta'], ['Spec'], true],
  ['depois de entregue o código, volta a contar', ['Size: M', 'Spec Aprovada'], [], true],
  ['G aprovada em desenvolvimento não conta', ['Size: G', 'Spec Aprovada'], [], false],
  ['especificação de G sem aprovação conta', ['Size: G'], ['Spec'], true],
  ['código de G sem aprovação conta', ['Size: G'], [], true],
  ['código de PP conta', ['Size: PP', 'Spec Aprovada'], [], true],
  ['código de P conta', ['Size: P', 'Spec Aprovada'], [], true],
  ['código de issue com G e outro tamanho conta', ['Size: G', 'Size: M', 'Spec Aprovada'], [], true],
  ['especificação aprovada de issue com mais de um tamanho conta', ['Size: G', 'Size: M', 'Spec Aprovada'], ['Spec'], true]
]

for (const [name, issueLabels, pullLabels, counts] of SPEC_WAITING) {
  test(`limite de três: ${name}`, () => {
    const owner = issue({ labels: issueLabels.filter((label) => label !== 'Spec Aprovada'), linkedPullRequests: 1 })
    const target = issue()
    const approval = issueLabels.includes('Spec Aprovada') ? ['Spec Aprovada'] : []
    const pulls = [jerryPull(901), jerryPull(902), jerryPull(owner.number, { labels: [...pullLabels, ...approval] })]
    assert.equal(select([owner, target], { pulls }).prIssue === target.number, !counts)
  })
}

test('P com branch própria é ignorada', () => {
  const target = issue()
  assert.equal(select([target], { branches: [`feat/${target.number}-algo`] }).prIssue, '')
})

test('branch de outro número não tira a P da fila', () => {
  const target = issue()
  assert.equal(select([target], { branches: [`feat/${target.number}0-algo`, 'main'] }).prIssue, target.number)
})

test('P com responsável ou pull request ligado é ignorada', () => {
  assert.equal(select([issue({ assignees: ['x'] }), issue({ linkedPullRequests: 1 })]).prIssue, '')
})

test('a única P de quem não é colaborador não vira pr_issue', () => {
  assert.equal(select([issue({ authorAssociation: 'NONE' })]).prIssue, '')
})

test('pull request na lista de issues é ignorado', () => {
  assert.equal(select([issue({ isPullRequest: true })]).prIssue, '')
})

test('duas P na fila escolhem a mais antiga', () => {
  const older = issue({ createdAt: '2025-01-01T00:00:00Z' })
  const newer = issue()
  assert.equal(select([newer, older]).prIssue, older.number)
})

test('cada execução devolve uma única issue, a mais antiga', () => {
  const older = issue()
  const newer = issue()
  assert.equal(select([newer, older]).prIssue, older.number)
})

test('issue com pull request ligado continua fora da fila abaixo do limite', () => {
  const closedWithoutMerge = issue({ linkedPullRequests: 1 })
  const result = select([closedWithoutMerge], {})
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, 'Nenhuma issue PP, P, M ou G na fila.')
})

test('pull request de outra pessoa não bloqueia', () => {
  const target = issue()
  assert.equal(select([target], { openPulls: [{ author: 'felipe', body: 'Closes #1' }] }).prIssue, target.number)
})

test('sem P na fila o motivo diz que a fila está vazia', () => {
  assert.equal(select([]).reason, 'Nenhuma issue PP, P, M ou G na fila.')
})

test('o modo agent não recebe nem olha o evento issues', () => {
  const older = issue()
  const newer = issue()
  assert.equal(select([older, newer], { eventIssue: newer.number }).prIssue, older.number)
})

test('número informado escolhe só essa issue, mesmo havendo P mais antiga', () => {
  const older = issue()
  const target = issue()
  assert.equal(select([older, target], { requested: String(target.number) }).prIssue, target.number)
})

test('número com espaços nas pontas é aceito', () => {
  const target = issue()
  assert.equal(select([target], { requested: `  ${target.number} ` }).prIssue, target.number)
})

test('número só com espaços conta como campo vazio', () => {
  const older = issue()
  assert.equal(select([older, issue()], { requested: '   ' }).prIssue, older.number)
})

for (const invalid of ['abc', '0', '-1', '76a', '1 2', '07', '1.5']) {
  test(`o número "${invalid}" é recusado como inválido`, () => {
    const result = select([issue()], { requested: invalid })
    assert.equal(result.prIssue, '')
    assert.equal(result.reason, 'O número informado não é válido: use só dígitos, como 76.')
  })
}

test('abaixo do limite, a issue com branch própria continua recusada com o motivo', () => {
  const target = issue()
  const result = select([target], { requested: String(target.number), branches: [`fix/${target.number}-algo`] })
  assert.equal(result.reason, `A issue ${target.number} já tem branch própria.`)
})

test('número de issue que não está entre as abertas é recusado', () => {
  const result = select([issue()], { requested: '9999' })
  assert.equal(result.reason, 'A issue 9999 não foi encontrada entre as issues abertas: ela não existe, está fechada ou é um pull request.')
})

test('número de pull request na lista é recusado como não encontrado', () => {
  const pull = issue({ isPullRequest: true })
  assert.match(select([pull], { requested: String(pull.number) }).reason, /não foi encontrada entre as issues abertas/)
})

const refusals = [
  ['aberta por quem não é colaborador', { authorAssociation: 'NONE' }, 'não foi aberta por dono, membro ou colaborador do repositório.'],
  ['com responsável', { assignees: ['x'] }, 'tem responsável.'],
  ['com pull request ligado', { linkedPullRequests: 1 }, 'já tem pull request ligado.'],
  ['com tamanho XG', { labels: ['Size: XG'] }, 'tem o tamanho Size: XG, que o agente de issues não pega.'],
  ['com tamanho P e M', { labels: ['Size: P', 'Size: M'] }, 'precisa ter exatamente uma etiqueta de tamanho: Size: PP, Size: P, Size: M, Size: G, Size: XG.'],
  ['sem tamanho', { labels: [] }, 'precisa ter exatamente uma etiqueta de tamanho: Size: PP, Size: P, Size: M, Size: G, Size: XG.'],
  ['com PP e P ao mesmo tempo', { labels: ['Size: PP', 'Size: P'] }, 'precisa ter exatamente uma etiqueta de tamanho: Size: PP, Size: P, Size: M, Size: G, Size: XG.'],
  ['com a etiqueta Aguardando Resposta', { labels: ['Size: P', 'Aguardando Resposta'] }, 'tem etiqueta de bloqueio: Aguardando Resposta.'],
  ['com duas etiquetas de bloqueio', { labels: ['Size: P', 'Bloqueio: apagar arquivo', 'Bloqueio: não reproduz'] }, 'tem etiqueta de bloqueio: Bloqueio: apagar arquivo, Bloqueio: não reproduz.']
]

for (const [name, overrides, ending] of refusals) {
  test(`número de issue ${name} é recusado com o motivo`, () => {
    const target = issue(overrides)
    const result = select([target], { requested: String(target.number) })
    assert.equal(result.prIssue, '')
    assert.equal(result.reason, `A issue ${target.number} ${ending}`)
  })
}

test('número de issue com branch própria é recusado com o motivo', () => {
  const target = issue()
  const result = select([target], { requested: String(target.number), branches: [`fix/${target.number}-algo`] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${target.number} já tem branch própria.`)
})

function dependent(body, overrides = {}) {
  return issue({ body, ...overrides })
}

test('P que depende de issue aberta fica fora da fila e a seguinte é escolhida', () => {
  const blocker = issue({ labels: [] })
  const waiting = dependent(`Depende de #${blocker.number}`)
  const next = issue()
  assert.equal(select([blocker, waiting, next]).prIssue, next.number)
})

test('P que depende de issue já fechada é tratada normalmente', () => {
  const waiting = dependent('depende de #9999')
  assert.equal(select([waiting]).prIssue, waiting.number)
})

test('a única P que espera dependência aberta deixa a fila vazia', () => {
  const blocker = issue({ labels: [] })
  const waiting = dependent(`depende de #${blocker.number}`)
  const result = select([blocker, waiting])
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, 'Nenhuma issue PP, P, M ou G na fila.')
})

test('citação de issue sem a expressão depende de não bloqueia', () => {
  const blocker = issue({ labels: [] })
  const related = dependent(`relacionada a #${blocker.number}, ver #${blocker.number}`)
  assert.equal(select([blocker, related]).prIssue, related.number)
})

test('com várias dependências, uma aberta basta para esperar', () => {
  const open = issue({ labels: [] })
  const waiting = dependent(`depende de #9998 e #${open.number}`)
  assert.equal(select([open, waiting]).prIssue, '')
})

test('com várias dependências todas fechadas, a issue é tratada', () => {
  const waiting = dependent('depende de #9997 e #9998')
  assert.equal(select([waiting]).prIssue, waiting.number)
})

test('depende do e depende da, em qualquer caixa, também esperam', () => {
  const blocker = issue({ labels: [] })
  for (const phrase of ['depende do', 'DEPENDE DA', 'Depende De']) {
    const waiting = dependent(`${phrase} #${blocker.number}`)
    assert.equal(select([blocker, waiting]).prIssue, '', phrase)
  }
})

test('número que é de pull request aberto, e não de issue, não bloqueia', () => {
  const pull = issue({ isPullRequest: true })
  const waiting = dependent(`depende de #${pull.number}`)
  assert.equal(select([pull, waiting]).prIssue, waiting.number)
})

test('depende de escrito só em comentário é ignorado mesmo com a issue aberta', () => {
  const blocker = issue({ labels: [] })
  const waiting = issue({ comments: [{ author: 'felipe', body: `depende de #${blocker.number}` }] })
  assert.equal(select([blocker, waiting]).prIssue, waiting.number)
})

test('com a issue fechada depois, ela volta à fila', () => {
  const blocker = issue({ labels: [] })
  const waiting = dependent(`depende de #${blocker.number}`)
  assert.equal(select([blocker, waiting]).prIssue, '')
  assert.equal(select([waiting]).prIssue, waiting.number)
})

test('disparo à mão de issue que espera dependência aberta é recusado com o motivo', () => {
  const blocker = issue({ labels: [] })
  const waiting = dependent(`depende de #${blocker.number}`)
  const result = select([blocker, waiting], { requested: String(waiting.number) })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${waiting.number} depende da issue #${blocker.number}, ainda aberta.`)
})

test('disparo à mão com várias dependências lista só as abertas em ordem crescente', () => {
  const first = issue({ labels: [] })
  const second = issue({ labels: [] })
  const waiting = dependent(`depende de #${second.number}, #9995 e #${first.number}`)
  const result = select([first, second, waiting], { requested: String(waiting.number) })
  assert.equal(result.reason, `A issue ${waiting.number} depende das issues #${first.number}, #${second.number}, ainda abertas.`)
})

test('disparo à mão de issue sem dependência aberta é tratado', () => {
  const waiting = dependent('depende de #9994')
  assert.equal(select([waiting], { requested: String(waiting.number) }).prIssue, waiting.number)
})

test('extrai os números citados depois de depende de, do e da', () => {
  assert.deepEqual(extractDependencies('Depende de #3 e #4', 1), [3, 4])
  assert.deepEqual(extractDependencies('depende do #5', 1), [5])
  assert.deepEqual(extractDependencies('DEPENDE DA #6', 1), [6])
  assert.deepEqual(extractDependencies('depende de #3, #4 e #7', 1), [3, 4, 7])
})

test('ignora citação sem a expressão, a própria issue e outro repositório', () => {
  assert.deepEqual(extractDependencies('ver #3 e relacionada a #4', 1), [])
  assert.deepEqual(extractDependencies('depende de #1', 1), [])
  assert.deepEqual(extractDependencies('depende de dono/repo#3', 1), [])
  assert.deepEqual(extractDependencies('depende de #3 e dono/repo#4', 1), [3])
})

test('ignora a dependência dentro de bloco de código e de código na linha', () => {
  assert.deepEqual(extractDependencies('```\ndepende de #3\n```', 1), [])
  assert.deepEqual(extractDependencies('veja `depende de #3` aqui', 1), [])
  assert.deepEqual(extractDependencies('```\ndepende de #3\n```\ndepende de #4', 1), [4])
})

test('corpo vazio ou nulo não tem dependência', () => {
  assert.deepEqual(extractDependencies('', 1), [])
  assert.deepEqual(extractDependencies(null, 1), [])
})

test('com muitos pull requests do agente abertos, a P mais antiga continua sendo tratada', () => {
  const older = issue()
  const newer = issue()
  const openPulls = Array.from({ length: 50 }, () => ({ author: 'claude[bot]', body: '' }))
  assert.equal(select([newer, older], { openPulls }).prIssue, older.number)
})

test('com muitos pull requests do agente abertos, o disparo à mão da issue continua sendo tratado', () => {
  const target = issue()
  const openPulls = Array.from({ length: 50 }, () => ({ author: 'claude[bot]', body: '' }))
  assert.equal(select([target], { requested: String(target.number), openPulls }).prIssue, target.number)
})

test('M antiga sem bloqueio e sem a marca nova não entra na fila, mas a M marcada entra', () => {
  const old = issue({ labels: ['Size: M'], createdAt: '2025-01-01T00:00:00Z' })
  const marked = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  assert.equal(select([old]).prIssue, '')
  const result = select([old, marked])
  assert.equal(result.prIssue, marked.number)
  assert.equal(result.stage, 'spec')
})

test('G com a marca nova entra na fila de especificação', () => {
  const target = issue({ labels: ['Size: G'], comments: [newClassificationComment] })
  const result = select([target])
  assert.equal(result.prIssue, target.number)
  assert.equal(result.stage, 'spec')
})

test('a marca nova de quem não é robô reconhecido não vale', () => {
  const forged = issue({ labels: ['Size: M'], comments: [{ author: 'felipe', body: newClassificationComment.body }] })
  assert.equal(select([forged]).prIssue, '')
})

test('a marca nova vale pelo autor que o GraphQL devolve como app, e não por um usuário de mesmo login', () => {
  const node = (resourcePath) => ({
    number: 77,
    createdAt: '2025-01-01T00:00:00Z',
    authorAssociation: 'OWNER',
    assignees: { totalCount: 0 },
    labels: { nodes: [{ name: 'Size: M' }] },
    closedByPullRequestsReferences: { totalCount: 0, nodes: [] },
    body: '',
    comments: { nodes: [{ body: newClassificationComment.body, author: { login: 'claude', resourcePath } }] }
  })
  assert.equal(selectAgent({ issues: [normalizeIssue(node('/apps/claude'))], branches: [], requested: null }).prIssue, 77)
  assert.equal(selectAgent({ issues: [normalizeIssue(node('/claude'))], branches: [], requested: null }).prIssue, '')
})

test('M marcada mas com bloqueio continua fora da fila', () => {
  const blocked = issue({ labels: ['Size: M', 'Bloqueio: apagar arquivo'], comments: [newClassificationComment] })
  assert.equal(select([blocked]).prIssue, '')
})

test('M marcada com branch própria não entra na fila de especificação', () => {
  const target = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  assert.equal(select([target], { branches: [`feat/${target.number}-algo`] }).prIssue, '')
})

test('M aprovada com um único pull request de especificação é retomada antes de qualquer fila', () => {
  const older = issue({ labels: ['Size: PP'], createdAt: '2025-01-01T00:00:00Z' })
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  const result = select([older, approved], { pulls: [approvedPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
  assert.equal(result.specBranch, `feat/${approved.number}-especificacao`)
  assert.equal(result.specPull, 1000 + approved.number)
})

test('M aprovada com bloqueio não é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada', 'Bloqueio: não reproduz'] })
  assert.equal(select([approved], { pulls: [approvedPull(approved.number)] }).prIssue, '')
})

test('a etiqueta de aprovação só na issue não aprova nada e a M segue esperando o dono', () => {
  const waiting = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  assert.equal(select([waiting], { pulls: [specPull(waiting.number)] }).prIssue, '')
  assert.match(select([waiting], { pulls: [specPull(waiting.number)], requested: String(waiting.number) }).reason, /sem a etiqueta "Spec Aprovada"/)
})

test('a M recusada, sem pull request aberto, volta à fila de especificação mesmo com a etiqueta antiga na issue', () => {
  const refused = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  const result = select([refused])
  assert.equal(result.prIssue, refused.number)
  assert.equal(result.stage, 'spec')
})

test('M aprovada com dois pull requests de especificação não é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  const pulls = [approvedPull(approved.number), specPull(approved.number, { number: 9001 })]
  assert.equal(select([approved], { pulls }).prIssue, '')
})

test('pull request de fork ou sem a etiqueta só especificação não conta como de especificação', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  assert.notEqual(select([approved], { pulls: [approvedPull(approved.number, { fromRepo: false })] }).stage, 'build')
  assert.notEqual(select([approved], { pulls: [approvedPull(approved.number, { labels: ['Spec Aprovada'] })] }).stage, 'build')
})

test('pull request sem a linha do Jerry não aprova, mesmo com as duas etiquetas', () => {
  const waiting = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  assert.equal(select([waiting], { pulls: [approvedPull(waiting.number, { body: 'Correção.' })] }).prIssue, '')
})

test('a aprovação em um pull request que não é o de especificação não retoma o que está esperando', () => {
  const waiting = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  const pulls = [specPull(waiting.number), approvedPull(waiting.number, { number: 9001, labels: ['Spec Aprovada'] })]
  assert.equal(select([waiting], { pulls }).prIssue, '')
})

const approvalBesideSpec = (number) => [specPull(number), approvedPull(number, { number: 9001, labels: ['Spec Aprovada'] })]

test('no pedido manual, a aprovação em outro pull request ao lado do de especificação sem aprovação é recusada', () => {
  const waiting = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  const result = select([waiting], { pulls: approvalBesideSpec(waiting.number), requested: String(waiting.number) })
  assert.equal(result.prIssue, '')
  assert.match(result.reason, /sem a etiqueta "Spec Aprovada" posta por uma pessoa/)
})

test('no limite de três, a aprovação em outro pull request não tira da espera o de especificação sem aprovação', () => {
  const waiting = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  const result = select([waiting, issue()], { pulls: [jerryPull(901), ...approvalBesideSpec(waiting.number)] })
  assert.equal(result.prIssue, '')
  assert.match(result.reason, /Há 3 pull requests esperando você/)
})

test('a M aprovada com responsável não é retomada, nem sozinha nem pelo pedido manual', () => {
  const assigned = issue({ labels: ['Size: M'], assignees: ['x'] })
  const pulls = [approvedPull(assigned.number)]
  assert.equal(select([assigned], { pulls }).prIssue, '')
  const manual = select([assigned], { pulls, requested: String(assigned.number) })
  assert.equal(manual.prIssue, '')
  assert.equal(manual.reason, `A issue ${assigned.number} tem responsável.`)
})

test('a G ou M sem especificação e com responsável não entra na fila de especificação', () => {
  for (const size of ['Size: M', 'Size: G']) {
    assert.equal(select([issue({ labels: [size], assignees: ['x'], comments: [newClassificationComment] })]).prIssue, '', size)
  }
})

test('M aprovada no pedido manual sem pull request diz o motivo', () => {
  const approved = issue({ labels: ['Size: M'] })
  const result = select([approved], { requested: String(approved.number), pulls: [approvedPull(approved.number, { labels: ['Spec Aprovada'] })] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${approved.number} tem especificação aprovada, mas não há pull request de especificação aberto para ela.`)
})

test('M aprovada no pedido manual com dois pull requests diz o motivo', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'] })
  const pulls = [approvedPull(approved.number), specPull(approved.number, { number: 9001 })]
  const result = select([approved], { requested: String(approved.number), pulls })
  assert.equal(result.reason, `A issue ${approved.number} tem especificação aprovada, mas há mais de um pull request de especificação aberto para ela.`)
})

test('M aprovada no pedido manual com um pull request é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'] })
  const result = select([approved], { requested: String(approved.number), pulls: [approvedPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
})

test('G aprovada com pull request é recusada no pedido manual e segue com o time', () => {
  const approved = issue({ labels: ['Size: G'] })
  const result = select([approved], { requested: String(approved.number), pulls: [approvedPull(approved.number)] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${approved.number} tem especificação aprovada: a G segue com o time, o agente de issues não a retoma.`)
})

test('M sem aprovação com pull request de especificação espera o dono e não é pega sozinha', () => {
  const waiting = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  const pulls = [specPull(waiting.number)]
  assert.equal(select([waiting], { pulls }).prIssue, '')
  const manual = select([waiting], { requested: String(waiting.number), pulls })
  assert.equal(manual.prIssue, '')
  assert.equal(manual.reason, `A issue ${waiting.number} tem pull request de especificação aberto, sem a etiqueta "Spec Aprovada" posta por uma pessoa. Se o código ainda não foi enviado a ele, aprove com a etiqueta no pull request; se já foi, não a ponha: termine o pull request à mão.`)
})

test('M ou G antiga no pedido manual começa pela especificação', () => {
  const oldM = issue({ labels: ['Size: M'] })
  const oldG = issue({ labels: ['Size: G'] })
  assert.equal(select([oldM], { requested: String(oldM.number) }).prIssue, oldM.number)
  const result = select([oldG], { requested: String(oldG.number) })
  assert.equal(result.prIssue, oldG.number)
  assert.equal(result.stage, 'spec')
})

test('M antiga no pedido manual com bloqueio é recusada com o motivo do bloqueio', () => {
  const blocked = issue({ labels: ['Size: M', 'Aguardando Resposta'] })
  assert.equal(select([blocked], { requested: String(blocked.number) }).reason, `A issue ${blocked.number} tem etiqueta de bloqueio: Aguardando Resposta.`)
})

test('XG continua recusada no pedido manual, mesmo com a especificação aprovada', () => {
  const xg = issue({ labels: ['Size: XG', 'Spec Aprovada'] })
  const result = select([xg], { requested: String(xg.number), pulls: [specPull(xg.number)] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${xg.number} tem o tamanho Size: XG, que o agente de issues não pega.`)
})

test('a M com especificação de outra issue não é retomada por engano', () => {
  const approved = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  const other = issue({ labels: ['Size: M', 'Spec Aprovada'] })
  const result = select([approved], { pulls: [approvedPull(other.number)] })
  assert.deepEqual([result.prIssue, result.stage, result.specPull], [approved.number, 'spec', ''])
})

test('M classificada pelo agente antes desta entrega, sem a marca nova, fica parada mesmo com o autor reconhecido', () => {
  const oldClassified = issue({ labels: ['Size: M'], comments: [agentComment] })
  assert.equal(select([oldClassified]).prIssue, '')
  assert.equal(select([oldClassified], { requested: String(oldClassified.number) }).stage, 'spec')
})

test('M aprovada pelo dono é retomada sozinha mesmo sem a marca de classificação nova', () => {
  const approved = issue({ labels: ['Size: M'] })
  const result = select([approved], { pulls: [approvedPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
  assert.equal(select([approved], { requested: String(approved.number), pulls: [approvedPull(approved.number)] }).stage, 'build')
})

const MERGED_REASON = /já tem especificação na principal/

test('M com especificação já na principal não ganha outra especificação', () => {
  const target = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  const specFiles = [`feat-${target.number}-especificacao.md`]
  assert.equal(select([target], { specFiles }).prIssue, '')
  assert.match(select([target], { specFiles, requested: String(target.number) }).reason, MERGED_REASON)
})

test('especificação de outra issue não tira a M da fila e P não depende disso', () => {
  const medium = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  assert.equal(select([medium], { specFiles: [`feat-${medium.number}0-outra.md`] }).prIssue, medium.number)
  const small = issue()
  assert.equal(select([small], { specFiles: [`feat-${small.number}-algo.md`] }).prIssue, small.number)
})


test('issue com mais de uma etiqueta de tamanho não entra na fila e o pedido explica o motivo', () => {
  for (const labels of [['Size: P', 'Size: GG'], ['Size: PP', 'Size: P']]) {
    const target = issue({ labels })
    assert.equal(select([target]).prIssue, '')
    assert.match(selectAgent({ issues: [target], branches: [], requested: String(target.number) }).reason, /exatamente uma etiqueta de tamanho/)
  }
  const unsized = issue({ labels: [] })
  assert.match(selectAgent({ issues: [unsized], branches: [], requested: String(unsized.number) }).reason, /exatamente uma etiqueta de tamanho/)
})

const failure = { author: 'jerry-the-helper[bot]', body: 'Falhou.\n\n<!-- issue-agent-falha -->' }
const older = (overrides) => issue({ createdAt: '2025-01-01T00:00:00Z', ...overrides })

test('issue que falhou na última tentativa fica atrás da não tentada mais nova', () => {
  const failed = older({ comments: [failure] })
  const fresh = issue()
  assert.equal(select([failed, fresh]).prIssue, fresh.number)
  assert.equal(select([failed]).prIssue, failed.number)
})

test('falha resolvida ou marca escrita por outra pessoa não atrasam a issue', () => {
  const resolved = older({ comments: [{ ...failure, body: `${failure.body}\n<!-- issue-agent-falha-resolvida -->` }] })
  const imitated = older({ comments: [{ ...failure, author: 'alguem' }] })
  for (const target of [resolved, imitated]) assert.equal(select([issue(), target]).prIssue, target.number)
})

test('fila só com falhas segue da mais antiga e o pedido manual não muda', () => {
  const first = older({ comments: [failure] })
  const second = issue({ comments: [failure] })
  assert.equal(select([second, first]).prIssue, first.number)
  assert.equal(select([first, second], { requested: String(second.number) }).prIssue, second.number)
})

test('tamanho que não existe é recusado como não reconhecido', () => {
  const target = issue({ labels: ['Size: GG'] })
  assert.equal(select([target]).prIssue, '')
  assert.equal(selectAgent({ issues: [target], branches: [], requested: String(target.number) }).reason, `A issue ${target.number} tem a etiqueta Size: GG, que não é um tamanho reconhecido.`)
})

const stopped = { author: 'jerry-the-helper[bot]', body: 'Parou.\n\n<!-- issue-agent-falha -->' }

test('M ou G com parada marcada vai para trás das que ainda não foram tentadas', () => {
  for (const size of ['Size: M', 'Size: G']) {
    const failed = issue({ labels: [size], createdAt: '2025-01-01T00:00:00Z', comments: [newClassificationComment, stopped] })
    const untried = issue({ labels: [size], comments: [newClassificationComment] })
    assert.equal(select([failed, untried]).prIssue, untried.number, size)
  }
})

test('M aprovada com parada marcada é retomada depois das que ainda não foram tentadas', () => {
  const failed = issue({ labels: ['Size: M', 'Spec Aprovada'], createdAt: '2025-01-01T00:00:00Z', comments: [newClassificationComment, stopped] })
  const untried = issue({ labels: ['Size: M', 'Spec Aprovada'], comments: [newClassificationComment] })
  const result = select([failed, untried], { pulls: [approvedPull(failed.number), approvedPull(untried.number)] })
  assert.equal(result.prIssue, untried.number)
})

const SPEC_MARK = `<!-- jerry-spec-commit: ${'a'.repeat(40)} -->`

function linkedNode(number, overrides = {}) {
  return { merged: false, isCrossRepository: false, headRefName: `feat/${number}-especificacao`, body: `${SPEC_MARK}\nCloses #${number}`, labels: { nodes: [{ name: 'Spec' }] }, ...overrides }
}

function linkedIssue(labels, nodes, totalCount = nodes.length) {
  const number = 190
  return normalizeIssue({
    number,
    createdAt: '2025-01-01T00:00:00Z',
    authorAssociation: 'OWNER',
    assignees: { totalCount: 0 },
    labels: { nodes: labels.map((name) => ({ name })) },
    closedByPullRequestsReferences: { totalCount, nodes },
    body: '',
    comments: { nodes: [{ body: newClassificationComment.body, author: { login: 'claude', resourcePath: '/apps/claude' } }] }
  })
}

const APPROVED_MEDIUM = ['Size: M', 'Spec Aprovada']

const LINKS_OF_THE_SPEC = [
  ['feita pela publicação', linkedNode(190)],
  ['feita à mão em um pull request antigo', linkedNode(190, { body: `${SPEC_MARK}\nIssue: #190` })]
]

for (const [name, node] of LINKS_OF_THE_SPEC) {
  test(`M aprovada é retomada com a ligação ${name}, na fila e no pedido manual`, () => {
    const target = linkedIssue(APPROVED_MEDIUM, [node])
    for (const requested of [null, '190']) {
      const result = select([target], { pulls: [approvedPull(190)], requested })
      assert.equal(result.stage, 'build', result.reason)
      assert.equal(result.specPull, 1190)
    }
  })
}

test('especificação fechada sem merge não prende a issue: ela volta à fila', () => {
  const result = select([linkedIssue(['Size: M'], [linkedNode(190)])])
  assert.equal(result.stage, 'spec', result.reason)
})

const LINKS_THAT_STILL_COUNT = [
  ['mesclado', { merged: true }],
  ['de outro repositório', { isCrossRepository: true }],
  ['de branch de outra issue', { headRefName: 'feat/1900-especificacao' }],
  ['sem a etiqueta de especificação', { labels: { nodes: [] } }],
  ['que já não é só a especificação', { body: 'Closes #190' }]
]

for (const [name, overrides] of LINKS_THAT_STILL_COUNT) {
  test(`pull request ligado ${name} continua tirando a issue da fila`, () => {
    assert.equal(linkedIssue(['Size: M'], [linkedNode(190, overrides)]).linkedPullRequests, 1)
  })
}

test('ligação que não veio na lista continua contando', () => {
  assert.equal(linkedIssue(['Size: M'], [linkedNode(190)], 3).linkedPullRequests, 2)
})

test('a consulta pede o que identifica o pull request da especificação ligado à issue', () => {
  assert.match(ISSUES_QUERY, /closedByPullRequestsReferences\(first: 10, includeClosedPrs: true\) \{ totalCount nodes \{ merged isCrossRepository headRefName body labels\(first: 20\) \{ nodes \{ name \} \} \} \}/)
})

test('M que espera a aprovação, com a especificação ligada, não é escolhida', () => {
  const result = select([linkedIssue(['Size: M'], [linkedNode(190)])], { pulls: [specPull(190)] })
  assert.equal(result.prIssue, '')
})

test('M aprovada com outro pull request ligado além do da especificação não é retomada', () => {
  const target = linkedIssue(APPROVED_MEDIUM, [linkedNode(190), linkedNode(190, { headRefName: 'fix/190-outro', labels: { nodes: [] } })])
  assert.equal(select([target], { pulls: [approvedPull(190)] }).prIssue, '')
})
