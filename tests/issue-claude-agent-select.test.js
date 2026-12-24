const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

const { selectAgent, extractDependencies, normalizeIssue } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'select-issues.js'))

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

function select(issues, extra = {}) {
  return selectAgent({ issues, branches: [], requested: null, ...extra })
}

const agentComment = { author: 'claude[bot]', body: 'Tamanho definido pelo agente de issues: P' }
const newClassificationComment = { author: 'claude[bot]', body: '<!-- jerry-classificacao: nova -->\n\nTamanho definido pelo agente de issues: M.' }

function specPull(issueNumber, overrides = {}) {
  return { number: 1000 + issueNumber, branch: `feat/${issueNumber}-especificacao`, labels: ['só especificação'], fromRepo: true, ...overrides }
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

for (const block of ['aguardando resposta', 'Bloqueio: mudança que quebra', 'Bloqueio: apagar arquivo']) {
  test(`P com a etiqueta "${block}" fica fora da fila`, () => {
    const blocked = issue({ labels: ['Size: P', block] })
    const next = issue()
    assert.equal(select([blocked, next]).prIssue, next.number)
  })
}

test('PP com bloqueio fica fora da fila', () => {
  assert.equal(select([issue({ labels: ['Size: PP', 'Bloqueio: não reproduz'] })]).prIssue, '')
})

test('já houve um trabalho hoje: a fila não pega outra issue sozinha e diz o motivo', () => {
  const result = select([issue()], { ranToday: true })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, 'Já houve um trabalho hoje, no horário de Brasília: a próxima issue fica para o dia seguinte ou para um pedido manual.')
})

test('já houve um trabalho hoje não impede o pedido manual de uma issue P', () => {
  const target = issue()
  assert.equal(select([target], { requested: String(target.number), ranToday: true }).prIssue, target.number)
})

test('número só com espaços conta como pedido automático e respeita o trabalho do dia', () => {
  const result = select([issue()], { requested: '   ', ranToday: true })
  assert.equal(result.prIssue, '')
  assert.match(result.reason, /Já houve um trabalho hoje/)
})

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
  ['com a etiqueta aguardando resposta', { labels: ['Size: P', 'aguardando resposta'] }, 'tem etiqueta de bloqueio: aguardando resposta.'],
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
    closedByPullRequestsReferences: { totalCount: 0 },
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
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'], comments: [newClassificationComment] })
  const result = select([older, approved], { pulls: [specPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
  assert.equal(result.specBranch, `feat/${approved.number}-especificacao`)
  assert.equal(result.specPull, 1000 + approved.number)
})

test('M aprovada com bloqueio não é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada', 'Bloqueio: não reproduz'] })
  assert.equal(select([approved], { pulls: [specPull(approved.number)] }).prIssue, '')
})

test('M aprovada sem pull request de especificação não é retomada nem entra na fila', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'], comments: [newClassificationComment] })
  const result = select([approved])
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, 'Nenhuma issue PP, P, M ou G na fila.')
})

test('M aprovada com dois pull requests de especificação não é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'], comments: [newClassificationComment] })
  const pulls = [specPull(approved.number), specPull(approved.number, { number: 9001 })]
  assert.equal(select([approved], { pulls }).prIssue, '')
})

test('pull request de fork ou sem a etiqueta só especificação não conta como de especificação', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'], comments: [newClassificationComment] })
  assert.equal(select([approved], { pulls: [specPull(approved.number, { fromRepo: false })] }).prIssue, '')
  assert.equal(select([approved], { pulls: [specPull(approved.number, { labels: [] })] }).prIssue, '')
})

test('M aprovada no pedido manual sem pull request diz o motivo', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'] })
  const result = select([approved], { requested: String(approved.number) })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${approved.number} tem especificação aprovada, mas não há pull request de especificação aberto para ela.`)
})

test('M aprovada no pedido manual com dois pull requests diz o motivo', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'] })
  const pulls = [specPull(approved.number), specPull(approved.number, { number: 9001 })]
  const result = select([approved], { requested: String(approved.number), pulls })
  assert.equal(result.reason, `A issue ${approved.number} tem especificação aprovada, mas há mais de um pull request de especificação aberto para ela.`)
})

test('M aprovada no pedido manual com um pull request é retomada', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'] })
  const result = select([approved], { requested: String(approved.number), pulls: [specPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
})

test('G aprovada com pull request é recusada no pedido manual e segue com o time', () => {
  const approved = issue({ labels: ['Size: G', 'especificação aprovada'] })
  const result = select([approved], { requested: String(approved.number), pulls: [specPull(approved.number)] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${approved.number} tem especificação aprovada: a G segue com o time, o agente de issues não a retoma.`)
})

test('M sem aprovação com pull request de especificação espera o dono e não é pega sozinha', () => {
  const waiting = issue({ labels: ['Size: M'], comments: [newClassificationComment] })
  const pulls = [specPull(waiting.number)]
  assert.equal(select([waiting], { pulls }).prIssue, '')
  const manual = select([waiting], { requested: String(waiting.number), pulls })
  assert.equal(manual.prIssue, '')
  assert.equal(manual.reason, `A issue ${waiting.number} tem pull request de especificação aberto e está sem a etiqueta "especificação aprovada". Se o código ainda não foi enviado a ele, aprove com a etiqueta; se já foi, não a ponha: termine o pull request à mão.`)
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
  const blocked = issue({ labels: ['Size: M', 'aguardando resposta'] })
  assert.equal(select([blocked], { requested: String(blocked.number) }).reason, `A issue ${blocked.number} tem etiqueta de bloqueio: aguardando resposta.`)
})

test('XG continua recusada no pedido manual, mesmo com a especificação aprovada', () => {
  const xg = issue({ labels: ['Size: XG', 'especificação aprovada'] })
  const result = select([xg], { requested: String(xg.number), pulls: [specPull(xg.number)] })
  assert.equal(result.prIssue, '')
  assert.equal(result.reason, `A issue ${xg.number} tem o tamanho Size: XG, que o agente de issues não pega.`)
})

test('já houve um trabalho hoje: a M aprovada também não é retomada sozinha', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'] })
  const result = select([approved], { pulls: [specPull(approved.number)], ranToday: true })
  assert.equal(result.prIssue, '')
  assert.match(result.reason, /Já houve um trabalho hoje/)
})

test('a M com especificação de outra issue não é retomada por engano', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'], comments: [newClassificationComment] })
  const other = issue({ labels: ['Size: M', 'especificação aprovada'] })
  assert.equal(select([approved], { pulls: [specPull(other.number)] }).prIssue, '')
})

test('M classificada pelo agente antes desta entrega, sem a marca nova, fica parada mesmo com o autor reconhecido', () => {
  const oldClassified = issue({ labels: ['Size: M'], comments: [agentComment] })
  assert.equal(select([oldClassified]).prIssue, '')
  assert.equal(select([oldClassified], { requested: String(oldClassified.number) }).stage, 'spec')
})

test('M aprovada pelo dono é retomada sozinha mesmo sem a marca de classificação nova', () => {
  const approved = issue({ labels: ['Size: M', 'especificação aprovada'] })
  const result = select([approved], { pulls: [specPull(approved.number)] })
  assert.equal(result.prIssue, approved.number)
  assert.equal(result.stage, 'build')
  assert.equal(select([approved], { requested: String(approved.number), pulls: [specPull(approved.number)] }).stage, 'build')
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
  const failed = issue({ labels: ['Size: M', 'especificação aprovada'], createdAt: '2025-01-01T00:00:00Z', comments: [newClassificationComment, stopped] })
  const untried = issue({ labels: ['Size: M', 'especificação aprovada'], comments: [newClassificationComment] })
  const result = select([failed, untried], { pulls: [specPull(failed.number), specPull(untried.number)] })
  assert.equal(result.prIssue, untried.number)
})
