const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const h = require('./helpers')
const { resumeEnding } = require('./resume-ending-helpers')

after(h.cleanup)

const APPROVED = 'Spec Aprovada'
const SECURITY = 'Bloqueio: segurança ou automação'
const REMOVED = /A aprovação foi retirada do pull request\./
const RETRY = /Para tentar de novo, ponha a etiqueta "Spec Aprovada" outra vez no pull request da especificação\. Aprovada de novo, a retomada acontece sozinha só no dia seguinte \(horário de Brasília\), ou antes por pedido manual com o número da issue\./
const PULL_OPEN = /O pull request da especificação continua aberto, em rascunho/
const decision = {
  understood: 'Entendi.',
  found: 'Encontrei.',
  question: 'Qual forma seguir?',
  options: [{ name: 'A', advantages: 'Simples.', risks: 'Pouco.' }],
  recommendation: 'A.',
  answer: 'Responda.'
}
const blocks = (label) => [{ label, reason: 'Motivo.' }]

const stopped = { kind: 'stopped', reason: 'Não consegui terminar.', blocks: [], size: 'Size: M' }

test('na retomada parada, o único comentário diz que a aprovação saiu, que o pull request segue em rascunho e como tentar de novo', () => {
  const { labels, pullLabels, comments } = resumeEnding({ result: stopped })
  assert.deepEqual(labels, ['Size: M'])
  assert.ok(!pullLabels.includes(APPROVED))
  assert.equal(comments.length, 1)
  assert.match(comments[0], /Não consegui terminar\./)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], PULL_OPEN)
  assert.match(comments[0], /o código não foi publicado/)
  assert.match(comments[0], RETRY)
  assert.match(comments[0], /<!-- issue-agent-falha -->/)
})

test('se a etiqueta de aprovação não sai, o comentário da parada não diz que ela saiu', () => {
  const { pullLabels, comments } = resumeEnding({ result: stopped, env: { FAIL_LABEL_DELETE: '1' } })
  assert.ok(pullLabels.includes(APPROVED))
  assert.equal(comments.length, 1)
  assert.doesNotMatch(comments[0], REMOVED)
  assert.match(comments[0], /Não foi possível retirar a aprovação do pull request: tire a etiqueta "Spec Aprovada" dele à mão/)
})

test('sem o resultado da retirada da aprovação, o comentário manda conferir a etiqueta no pull request', () => {
  const { comments } = resumeEnding({ result: stopped, endEnv: { APPROVAL_RELEASE: '' } })
  assert.match(comments[0], /Confira se a etiqueta "Spec Aprovada" continua no pull request\./)
})

test('se o comentário da parada não pode ser editado, o acompanhamento fica e diz o estado da issue', () => {
  const { comments } = resumeEnding({ result: stopped, env: { FAIL_EDIT: '2' } })
  assert.equal(comments.length, 2)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], RETRY)
})

for (const [name, result] of [
  ['bloqueio', { kind: 'blocked', reason: 'Mexe em automação.', blocks: blocks(SECURITY), size: 'Size: M' }],
  ['decisão pendente', { kind: 'blocked', reason: 'Falta decidir.', blocks: blocks('Aguardando Resposta'), size: 'Size: M', decision }]
]) {
  test(`na retomada com ${name}, o comentário diz que a aprovação continua e que o pull request segue em rascunho`, () => {
    const { pullLabels, comments } = resumeEnding({ result })
    assert.ok(pullLabels.includes(APPROVED))
    assert.equal(comments.length, 1)
    assert.match(comments[0], /A aprovação continua no pull request/)
    assert.match(comments[0], /Para o Jerry retomar, retire/)
    assert.match(comments[0], /Tirado o bloqueio no mesmo dia desta tentativa, o Jerry só volta a esta issue sozinho no dia seguinte/)
    assert.match(comments[0], PULL_OPEN)
    assert.doesNotMatch(comments[0], REMOVED)
  })
}

for (const size of ['Size: G', 'Size: XG']) {
  test(`na retomada que vira ${size}, o comentário diz que o agente não retoma e que a mudança segue com o time`, () => {
    const { pullLabels, comments } = resumeEnding({ result: { kind: 'resized', reason: 'É maior.', blocks: blocks(SECURITY), size } })
    assert.ok(pullLabels.includes(APPROVED))
    assert.equal(comments.length, 1)
    assert.match(comments[0], /A aprovação continua no pull request, mas o agente de issues não retoma a mudança porque a issue deixou de ser M: ela segue com o time\./)
    assert.match(comments[0], PULL_OPEN)
    assert.doesNotMatch(comments[0], /Para o Jerry retomar/)
  })
}

test('na retomada recusada por automação, o comentário diz que a aprovação saiu e que o time precisa fazer', () => {
  const { labels, comments } = resumeEnding({ refused: true })
  assert.deepEqual(labels, ['Size: M', SECURITY])
  assert.equal(comments.length, 1)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], PULL_OPEN)
  assert.match(comments[0], /O time precisa fazer essa mudança/)
  assert.doesNotMatch(comments[0], RETRY)
})

const NOT_AGAIN = /Não a ponha de novo/
const TRY_AGAIN = /Para tentar de novo/
const BY_HAND = /Não foi possível retirar a aprovação do pull request: tire a etiqueta "Spec Aprovada" dele à mão/
const blockedResult = { kind: 'blocked', reason: 'Mexe em automação.', blocks: blocks(SECURITY), size: 'Size: M' }

for (const [name, result, headline] of [
  ['parada', stopped, /parou nesta issue e o código não foi publicado\./],
  ['com bloqueio', blockedResult, /por causa de um bloqueio e o código não foi publicado\./],
  ['que vira G', { kind: 'resized', reason: 'É maior.', blocks: blocks(SECURITY), size: 'Size: G' }, /de M para G\. O código não foi publicado\./]
]) {
  test(`na retomada ${name}, o comentário não diz que nenhum pull request foi aberto`, () => {
    const { comments } = resumeEnding({ result })
    assert.match(comments[0], headline)
    assert.doesNotMatch(comments[0], /não abriu pull request/)
  })
}

test('se a etiqueta não sai na parada, o comentário avisa que o agente pode retomar sozinho e não convida a pôr outra vez', () => {
  const { comments } = resumeEnding({ result: stopped, env: { FAIL_LABEL_DELETE: '1' } })
  assert.match(comments[0], BY_HAND)
  assert.match(comments[0], /Enquanto ela estiver no pull request, o agente pode retomar a mudança sozinho\./)
  assert.doesNotMatch(comments[0], TRY_AGAIN)
})

for (const [name, env, expected] of [
  ['e a etiqueta sai', {}, REMOVED],
  ['e a etiqueta não sai', { FAIL_LABEL_DELETE: '1' }, BY_HAND]
]) {
  test(`se o comentário da parada não é publicado ${name}, o acompanhamento diz o estado da issue e não é apagado`, () => {
    const { comments } = resumeEnding({ result: stopped, env: { FAIL_POST: '1', ...env } })
    assert.equal(comments.length, 1)
    assert.match(comments[0], /o resultado que ele gravou não pôde ser lido ou publicado/)
    assert.match(comments[0], PULL_OPEN)
    assert.match(comments[0], expected)
  })
}

for (const [name, env, endEnv] of [
  ['o comentário não é publicado', { FAIL_POST: '1' }, {}],
  ['a etiqueta de bloqueio não entra', { FAIL_LABEL_ADD: '1' }, {}]
]) {
  test(`na recusa por automação em que ${name}, o acompanhamento não convida a aprovar de novo`, () => {
    const { comments } = resumeEnding({ refused: true, env, endEnv: { FAILURE_REASON: 'A mudança mexe na automação.', ...endEnv } })
    assert.equal(comments.length, 1)
    assert.match(comments[0], /A mudança mexe na automação\./)
    assert.match(comments[0], REMOVED)
    assert.match(comments[0], NOT_AGAIN)
    assert.doesNotMatch(comments[0], TRY_AGAIN)
  })
}

test('na recusa por automação em que a etiqueta não sai, o comentário diz que a aprovação ficou e não convida', () => {
  const { comments, pullLabels } = resumeEnding({ refused: true, env: { FAIL_LABEL_DELETE: '1' } })
  assert.ok(pullLabels.includes(APPROVED))
  assert.match(comments[0], BY_HAND)
  assert.match(comments[0], /Ela ficou no pull request e o time precisa fazer a mudança\./)
  assert.doesNotMatch(comments[0], TRY_AGAIN)
  assert.doesNotMatch(comments[0], /pode retomar a mudança sozinho/)
})

for (const [state, expected] of [['ready', /continua aberto e já não é rascunho\./], ['', null]]) {
  test(`com o pull request da especificação ${state || 'não encontrado'}, a parada só diz sobre ele o que é verdade`, () => {
    const { comments } = resumeEnding({ result: stopped, env: { SPEC_PULL_STATE: state } })
    assert.doesNotMatch(comments[0], PULL_OPEN)
    if (expected) assert.match(comments[0], expected)
    else assert.doesNotMatch(comments[0], /continua aberto/)
  })
}

test('quando a tarefa já é do time na retomada recusada, o comentário não convida a aprovar de novo', () => {
  const { comments, approval } = resumeEnding({ labels: ['Size: G', APPROVED], env: { RESUME_END: 'team' }, endEnv: { OPEN_OUTCOME: 'failure', FAILURE_REASON: 'A issue virou Size: G: a tarefa segue com o time.' } })
  assert.equal(approval, 'kept')
  assert.match(comments[0], /a tarefa segue com o time/)
  assert.match(comments[0], /a mudança porque a issue deixou de ser M: ela segue com o time\./)
  assert.doesNotMatch(comments[0], TRY_AGAIN)
})

test('com a branch apagada, o comentário não manda repor a aprovação', () => {
  const { comments } = resumeEnding({ env: { RESUME_END: 'gone', SPEC_PULL_STATE: '' }, endEnv: { OPEN_OUTCOME: 'failure', FAILURE_REASON: 'A branch não existe mais no GitHub: não há o que retomar.' } })
  assert.match(comments[0], /não há o que retomar/)
  assert.match(comments[0], REMOVED)
  assert.match(comments[0], /Para recomeçar, feche o pull request de especificação/)
  assert.doesNotMatch(comments[0], TRY_AGAIN)
  assert.doesNotMatch(comments[0], /continua aberto/)
})

test('com a branch apagada e a aprovação que ficou por bloqueio, o comentário manda tirar a etiqueta', () => {
  const root = resumeEnding({ result: blockedResult, env: { RESUME_END: 'gone', SPEC_PULL_STATE: '' } })
  assert.match(root.comments[0], /feche o pull request de especificação, se ainda estiver aberto, e rode o agente de issues nesta issue de novo/)
  assert.doesNotMatch(root.comments[0], /antes de tentar de novo|retoma a mudança/)
})

test('sem a etiqueta de aprovação, a parada e a recusa do time dizem isso, e só a parada ensina a tentar de novo', () => {
  const plain = resumeEnding({ result: stopped, endEnv: { APPROVAL_RELEASE: 'absent' } })
  assert.match(plain.comments[0], /O pull request já está sem a etiqueta "Spec Aprovada"\. Para tentar de novo/)
  const team = resumeEnding({ result: stopped, env: { RESUME_END: 'team' }, endEnv: { APPROVAL_RELEASE: 'absent' } })
  assert.match(team.comments[0], /O pull request já está sem a etiqueta "Spec Aprovada"\./)
  assert.doesNotMatch(team.comments[0], TRY_AGAIN)
})

const skippedOpen = { AGENT_OUTCOME: 'failure', OPEN_OUTCOME: 'skipped' }

test('com a branch apagada já na troca, o comentário do fim diz que não há o que retomar e não convida a aprovar', () => {
  const reason = 'A branch não existe mais no GitHub: não há o que retomar.'
  const { comments } = resumeEnding({ env: { SPEC_PULL_STATE: '' }, endEnv: { ...skippedOpen, MERGE_FAILURE: reason, RESUME_END: 'gone' } })
  assert.match(comments[0], /não há o que retomar/)
  assert.match(comments[0], /Para recomeçar, feche o pull request de especificação/)
  assert.doesNotMatch(comments[0], TRY_AGAIN)
  assert.doesNotMatch(comments[0], /continua aberto/)
})

for (const [name, endEnv, expected, report] of [
  ['limite de uso', {}, /o limite de uso do Claude foi atingido/, { limitReached: true }],
  ['conflito na junção', { MERGE_FAILURE: 'A branch da especificação não pôde ser juntada com a principal: resolva o conflito à mão.' }, /resolva o conflito à mão/]
]) {
  test(`na falha do agente por ${name}, o comentário não fala do estado do pull request que não foi conferido`, () => {
    const { comments } = resumeEnding({ report, env: { SPEC_PULL_STATE: '' }, endEnv: { ...skippedOpen, ...endEnv } })
    assert.match(comments[0], expected)
    assert.match(comments[0], REMOVED)
    assert.match(comments[0], TRY_AGAIN)
    assert.doesNotMatch(comments[0], /continua aberto/)
  })
}

test('na falha do agente com o pull request conferido, o comentário diz que ele continua aberto em rascunho', () => {
  const { comments } = resumeEnding({ endEnv: skippedOpen })
  assert.match(comments[0], /falhou durante a execução/)
  assert.match(comments[0], PULL_OPEN)
})

test('com resultado ilegível, o comentário diz o estado do pull request conferido', () => {
  const { comments } = resumeEnding({ result: { kind: 'qualquer' } })
  assert.match(comments[0], /o resultado que ele gravou não pôde ser lido ou publicado/)
  assert.match(comments[0], PULL_OPEN)
  assert.match(comments[0], REMOVED)
})

test('sem um único pull request de especificação, o comentário diz o motivo e não diz que ele continua aberto', () => {
  const reason = 'A branch não tem um único pull request de especificação aberto: o pull request não foi atualizado.'
  const { comments } = resumeEnding({ env: { SPEC_PULL_STATE: '' }, endEnv: { OPEN_OUTCOME: 'failure', FAILURE_REASON: reason } })
  assert.match(comments[0], /não tem um único pull request de especificação aberto/)
  assert.doesNotMatch(comments[0], /continua aberto/)
})

test('com a branch apagada, o motivo da recusa não é repetido depois da frase sobre a branch', () => {
  const { comments } = resumeEnding({ env: { SPEC_PULL_STATE: 'gone' }, endEnv: { OPEN_OUTCOME: 'failure', FAILURE_REASON: 'A branch feat/95-algo não existe mais no GitHub: o pull request não foi atualizado.' } })
  assert.match(comments[0], /o código não foi publicado\. A branch da especificação não existe mais no GitHub/)
  assert.doesNotMatch(comments[0], /feat\/95-algo/)
})
