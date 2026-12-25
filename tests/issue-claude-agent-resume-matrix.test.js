const { describe, test, after } = require('node:test')
const os = require('node:os')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')
const { resumeEndingConcurrently } = require('./resume-ending-helpers')
const { isBuildReady } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'select-issues.js'))
const { BLOCK_LABELS } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'issue-vocabulary.js'))

after(h.cleanup)

const APPROVED = 'Spec Aprovada'
const BLOCK = 'Bloqueio: apagar arquivo'
const PROMISE = /Para o Jerry retomar|o agente de issues retoma|Jerry retoma|Para tentar de novo, ponha|pode retomar a mudança sozinho/
const STILL_APPROVED = 'A aprovação continua no pull request: não foi possível retirá-la.'
const APPROVAL_ON_ISSUE = /"Spec Aprovada"( outra vez)? (na|da) issue|aprovação (continua |ficou |foi retirada )?(na|da) issue|Ela (ficou|estiver) na issue|A issue já está sem a etiqueta/
const PRAZO = 'Aprovada de novo, a retomada acontece sozinha só no dia seguinte (horário de Brasília), ou antes por pedido manual com o número da issue.'
const BY_HAND_TO_STOP = 'Para não retomar, tire a etiqueta "Spec Aprovada" do pull request à mão.'
const CONDITIONAL_RESUME = {
  closed: `${STILL_APPROVED} Com um único pull request de especificação aberto, e com a etiqueta, o Jerry retoma a mudança a partir de amanhã, ou antes por pedido manual. ${BY_HAND_TO_STOP}`,
  duplicated: `${STILL_APPROVED} Com um único pull request de especificação aberto, e com a etiqueta, o Jerry retoma a mudança a partir de amanhã, ou antes por pedido manual. ${BY_HAND_TO_STOP}`,
  unknown: `${STILL_APPROVED} Confira o pull request de especificação: com um único aberto, com a etiqueta e a branch presente, o Jerry retoma a mudança a partir de amanhã, ou antes por pedido manual. ${BY_HAND_TO_STOP}`
}
const RESTART_PULLS = {
  closed: /Para recomeçar, feche o pull request(,| e) apague a branch/,
  duplicated: /Para recomeçar, feche todos os pull requests de especificação da issue(,| e) apague as branches deles/
}
const GONE = /A branch da especificação não existe mais no GitHub: não há o que retomar\./
const RESTART = /Para recomeçar, /
const stopped = (blocks) => ({ kind: blocks ? 'blocked' : 'stopped', reason: 'Parei.', blocks: blocks ? [{ label: BLOCK, reason: 'Motivo.' }] : [], size: 'Size: M' })
const skipped = { AGENT_OUTCOME: 'failure', OPEN_OUTCOME: 'skipped' }
const refusal = { OPEN_OUTCOME: 'failure', FAILURE_REASON: 'O pull request não foi atualizado.' }

const ENDINGS = {
  recusa: () => ({ endEnv: refusal }),
  automação: () => ({ refused: true }),
  parada: (blocked) => ({ result: stopped(blocked) }),
  falha: () => ({ endEnv: skipped }),
  conflito: () => ({ endEnv: { ...skipped, MERGE_FAILURE: 'A branch da especificação não pôde ser juntada com a principal: resolva o conflito à mão.' } }),
  ilegível: () => ({ result: { kind: 'qualquer' } })
}

const PULLS = {
  draft: { count: 1, sentence: /continua aberto, em rascunho\./ },
  ready: { count: 1, sentence: /continua aberto e já não é rascunho\./ },
  closed: { count: 0, sentence: /Não há pull request de especificação aberto para esta issue/ },
  duplicated: { count: 2, sentence: /Há mais de um pull request de especificação aberto para esta issue\./ },
  unknown: { count: null, sentence: /Não foi possível conferir o pull request da especificação/ }
}

const UNKNOWN_KIND = '::error::O resultado do agente não pode ser publicado: o tipo do resultado não é conhecido.'
const RELEASE_REFUSED = `::error::A API do GitHub respondeu 500 ao tirar a etiqueta "${APPROVED}" do número 7.`

function assertStepsEnded(steps, expectedErrors) {
  assert.equal(steps.length, expectedErrors.length)
  steps.forEach(({ status, output }, index) => {
    const expected = expectedErrors[index]
    if (expected) assert.deepEqual({ index, status, output: output.trim() }, { index, status: 1, output: expected })
    else {
      assert.equal(status, 0, `passo ${index}: ${output}`)
      assert.doesNotMatch(output, /::(warning|error)::/, `passo ${index}`)
    }
  })
}

function selectionWouldPick(labels, pulls, gone) {
  const unblocked = [...labels.filter((label) => !BLOCK_LABELS.includes(label) && label !== APPROVED), APPROVED]
  const count = gone ? 0 : (pulls.count ?? 0)
  const specPulls = Array.from({ length: count }, (_, index) => ({ number: index + 1, branch: 'feat/95-algo', issueNumber: 95, approved: true }))
  return isBuildReady({ number: 95, labels: unblocked }, specPulls)
}

describe('fim da retomada em cada combinação', { concurrency: os.availableParallelism() }, () => {
  for (const [ending, scenario] of Object.entries(ENDINGS)) {
    for (const [state, pulls] of Object.entries(PULLS)) {
      for (const gone of [false, true]) {
        for (const blocked of [false, true]) {
          for (const failRelease of [false, true]) {
            const name = `${ending}, pull request ${state}, branch ${gone ? 'apagada' : 'presente'}, ${blocked ? 'com' : 'sem'} bloqueio, retirada ${failRelease ? 'falha' : 'ok'}`
            test(`fim da retomada: ${name}`, async () => {
              const { result, refused, endEnv } = scenario(blocked)
              const env = { SPEC_PULL_STATE: gone ? 'gone' : state, ...(failRelease ? { FAIL_LABEL_DELETE: '1' } : {}) }
              const labels = ['Size: M', ...(blocked && ending !== 'parada' ? [BLOCK] : [])]
              const done = await resumeEndingConcurrently({ result, refused, env, endEnv, labels })
              const releaseFails = failRelease && (ending === 'automação' || !blocked)
              assertStepsEnded(done.steps, [ending === 'ilegível' ? UNKNOWN_KIND : null, releaseFails ? RELEASE_REFUSED : null, null])
              const comments = done.comments.join('\n')
              assert.ok(!done.labels.includes(APPROVED))
              assert.equal(done.pullLabels.includes(APPROVED), done.approval !== 'released')
              const conditional = !gone && done.approval === 'failed' && ending !== 'automação' ? CONDITIONAL_RESUME[state] : undefined
              if (conditional) {
                assert.ok(comments.includes(conditional), comments)
                assert.equal(selectionWouldPick(done.labels, { count: 1 }, false), true)
                assert.doesNotMatch(comments, /ponha a etiqueta|Para recomeçar|Para tentar de novo/)
              }
              if (!selectionWouldPick(done.labels, pulls, gone)) assert.doesNotMatch(conditional ? comments.replace(conditional, '') : comments, PROMISE, comments)
              if (done.approval === 'failed') assert.match(comments, /tire a etiqueta "Spec Aprovada"( (do pull request|dele))? à mão/)
              assert.doesNotMatch(comments, APPROVAL_ON_ISSUE, comments)
              assert.doesNotMatch(comments, /Não há branch com trabalho/)
              if (gone) {
                assert.match(comments, GONE)
                assert.doesNotMatch(comments, /resolva o conflito|continua aberto|quando as etiquetas de bloqueio/)
                if (ending !== 'automação') {
                  assert.match(comments, RESTART)
                  assert.doesNotMatch(comments, /tire a etiqueta "Spec Aprovada", e rode/)
                  assert.equal(/Para recomeçar, [^]*para ele escrever outra especificação\. Se a issue tiver etiquetas de bloqueio, elas também precisam sair\./.test(comments), done.approval === 'kept')
                }
                assert.equal(comments.match(/não existe mais no GitHub/g).length, 1)
                return
              }
              if (!(ending === 'automação' && state === 'unknown')) assert.match(comments, pulls.sentence)
              assert.doesNotMatch(comments, GONE)
              if (['closed', 'duplicated'].includes(state) && ending !== 'automação' && !conditional) {
                const kept = done.approval === 'kept'
                assert.match(comments, /deixe um único pull request de especificação aberto/)
                assert.match(comments, RESTART_PULLS[state])
                assert.equal(/então ponha nele a etiqueta/.test(comments), !kept)
                assert.equal(comments.includes(PRAZO), !kept)
                assert.equal(comments.includes('especificação aberto, com a etiqueta "Spec Aprovada".'), kept)
                assert.doesNotMatch(comments, /(apague a branch|apague as branches deles) e tire a etiqueta/)
                if (done.labels.includes(BLOCK)) assert.match(comments, /etiquetas de bloqueio[^.]*sair/)
              }
              if (state === 'unknown') assert.doesNotMatch(comments, /continua aberto|foi fechado|mais de um pull request de especificação aberto para/)
            })
          }
        }
      }
    }
  }
})
