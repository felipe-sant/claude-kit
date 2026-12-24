const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const h = require('./helpers')

after(h.cleanup)

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'progress-comment.js')
const { buildStartMessage, buildEndMessage, readPackageFacts } = require(scriptPath)

const RUN_URL = 'https://github.com/o/r/actions/runs/9'
const base = { runUrl: RUN_URL, pullRequestUrl: '', agentOutcome: 'success', openOutcome: 'success', failureReason: '', denied: [], limitReached: false, agentCommented: false }

test('o começo diz que o agente começou e traz o link da execução', () => {
  const message = buildStartMessage(RUN_URL)
  assert.match(message, /começou a trabalhar/)
  assert.ok(message.includes(RUN_URL))
})

test('com pull request aberto o fim diz isso e traz o link do pull request', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: 'https://github.com/o/r/pull/3' })
  assert.match(message, /abriu o pull request/)
  assert.ok(message.includes('https://github.com/o/r/pull/3'))
})

test('se o agente falhou pelo limite de uso o fim diz isso', () => {
  const message = buildEndMessage({ ...base, agentOutcome: 'failure', limitReached: true })
  assert.match(message, /limite de uso/)
})

test('se o agente falhou sem limite o fim diz que ele falhou e resume os comandos barrados', () => {
  const message = buildEndMessage({ ...base, agentOutcome: 'failure', denied: ['Bash: git fetch'] })
  assert.match(message, /falhou/)
  assert.match(message, /`Bash: git fetch`/)
})

test('se a abertura do pull request falhou o fim traz o motivo', () => {
  const message = buildEndMessage({ ...base, openOutcome: 'failure', failureReason: 'A descrição do pull request está vazia.' })
  assert.match(message, /não foi aberto/)
  assert.ok(message.includes('A descrição do pull request está vazia.'))
})

test('se o agente explicou em comentário o fim aponta para o comentário dele', () => {
  const message = buildEndMessage({ ...base, agentCommented: true })
  assert.match(message, /explicou o motivo em um comentário/)
})

test('se houve comandos barrados e nada foi feito o fim lista até três comandos', () => {
  const message = buildEndMessage({ ...base, denied: ['a', 'b', 'c', 'd'] })
  assert.match(message, /4 comandos foram barrados/)
  assert.ok(message.includes('`a`') && message.includes('`c`'))
  assert.ok(!message.includes('`d`'))
})

test('sem nada de útil o fim diz que o agente terminou sem fazer nada', () => {
  assert.match(buildEndMessage(base), /sem fazer nada/)
})

test('toda mensagem traz o link da execução e nunca a marca de classificação nem a palavra depende', () => {
  const cases = [base, { ...base, pullRequestUrl: 'https://github.com/o/r/pull/3' }, { ...base, agentOutcome: 'failure' }, { ...base, denied: ['x'] }]
  for (const state of cases) {
    const message = buildEndMessage(state)
    assert.ok(message.includes(RUN_URL))
    assert.doesNotMatch(message, /Tamanho definido pelo agente de issues|depende/i)
  }
  assert.doesNotMatch(buildStartMessage(RUN_URL), /Tamanho definido pelo agente de issues|depende/i)
})

test('o comando barrado vai entre crases sem quebrar o texto nem mencionar ninguém', () => {
  const message = buildEndMessage({ ...base, denied: ['Bash: echo `x` @alguem'] })
  assert.ok(message.includes("`Bash: echo 'x' @alguem`"))
})

test('o comando barrado muito longo é cortado em 200 caracteres com reticências', () => {
  const long = `Bash: ${'a'.repeat(500)}`
  const message = buildEndMessage({ ...base, denied: [long] })
  assert.ok(message.includes(`\`${long.slice(0, 200)}…\``))
  assert.ok(!message.includes('a'.repeat(250)))
  assert.ok(message.length < 600)
})

test('o comando barrado curto não ganha reticências', () => {
  assert.ok(buildEndMessage({ ...base, denied: ['Bash: ls'] }).includes('`Bash: ls`'))
})

test('quando o agente comentou na issue o comentário de acompanhamento é apagado', () => {
  const { shouldDeleteProgress } = require(scriptPath)
  assert.equal(shouldDeleteProgress({ ...base, agentCommented: true }), true)
})

test('quando o agente não comentou o comentário de acompanhamento é editado', () => {
  const { shouldDeleteProgress } = require(scriptPath)
  assert.equal(shouldDeleteProgress(base), false)
  assert.equal(shouldDeleteProgress({ ...base, pullRequestUrl: 'https://github.com/o/r/pull/3' }), false)
})

test('com pull request aberto o comentário é editado mesmo que o agente tenha comentado', () => {
  const { shouldDeleteProgress } = require(scriptPath)
  assert.equal(shouldDeleteProgress({ ...base, agentCommented: true, pullRequestUrl: 'https://github.com/o/r/pull/3' }), false)
})

function runEnd({ status, commented }) {
  const fs = require('node:fs')
  const { spawnSync } = require('node:child_process')
  const dir = h.tempDir('acompanhamento')
  const stub = path.join(dir, 'stub-fetch.js')
  const log = path.join(dir, 'calls.json')
  fs.writeFileSync(
    stub,
    [
      "const fs = require('node:fs')",
      'globalThis.fetch = async (url, options) => {',
      "  fs.appendFileSync(process.env.STUB_LOG, JSON.stringify({ url, method: options.method }) + '\\n')",
      '  const code = Number(process.env.STUB_STATUS)',
      '  return { ok: code < 400, status: code, json: async () => ({}) }',
      '}'
    ].join('\n')
  )
  fs.writeFileSync(path.join(dir, 'progress-comment-id'), '777')
  if (commented) fs.writeFileSync(path.join(dir, 'agent-commented'), 'yes\n')
  const result = spawnSync(process.execPath, ['--require', stub, scriptPath, 'end'], {
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      STUB_LOG: log,
      STUB_STATUS: String(status),
      CHECK_DIR: dir,
      REPORT_DIR: dir,
      GITHUB_TOKEN: 'token-de-teste',
      GITHUB_REPOSITORY: 'o/r',
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_RUN_ID: '9',
      PR_ISSUE: '5',
      AGENT_OUTCOME: 'success',
      OPEN_OUTCOME: 'skipped'
    }
  })
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : []
  return { result, calls }
}

test('apagar o acompanhamento chama DELETE no comentário certo e termina sem aviso', () => {
  const { result, calls } = runEnd({ status: 204, commented: true })
  assert.equal(result.status, 0)
  assert.deepEqual(calls, [{ url: 'https://api.github.com/repos/o/r/issues/comments/777', method: 'DELETE' }])
  assert.doesNotMatch(result.stdout, /::warning::/)
})

test('se a remoção falhar só sai um aviso e o passo não falha', () => {
  const { result, calls } = runEnd({ status: 404, commented: true })
  assert.equal(result.status, 0)
  assert.equal(calls.length, 1)
  assert.match(result.stdout, /::warning::.*404/)
})

test('sem comentário do agente o acompanhamento é editado com PATCH e nunca apagado', () => {
  const { result, calls } = runEnd({ status: 200, commented: false })
  assert.equal(result.status, 0)
  assert.deepEqual(calls, [{ url: 'https://api.github.com/repos/o/r/issues/comments/777', method: 'PATCH' }])
})

const FAILURE_MARK = '<!-- issue-agent-falha -->'
const PULL_URL = 'https://github.com/o/r/pull/3'

test('todo desfecho de falha leva a marca de falha no aviso', () => {
  const failures = [
    { ...base, agentOutcome: 'failure' },
    { ...base, agentOutcome: 'failure', denied: ['Bash: git fetch'] },
    { ...base, agentOutcome: 'failure', limitReached: true },
    { ...base, openOutcome: 'failure', failureReason: 'motivo' },
    { ...base, denied: ['x'] },
    base
  ]
  for (const state of failures) assert.ok(buildEndMessage(state).includes(FAILURE_MARK))
})

test('o desfecho sem falha não leva a marca de falha', () => {
  const successes = [{ ...base, pullRequestUrl: PULL_URL }, { ...base, agentCommented: true }]
  for (const state of successes) assert.ok(!buildEndMessage(state).includes(FAILURE_MARK))
})

test('a marca de falha não muda o texto que o leitor vê', () => {
  const visible = buildEndMessage({ ...base, agentOutcome: 'failure', limitReached: true }).replace(FAILURE_MARK, '')
  assert.equal(visible.trim(), `O agente de issues parou porque o limite de uso do Claude foi atingido. Execução: ${RUN_URL}`)
})

const RESOLVED_MARK = '<!-- issue-agent-falha-resolvida -->'
const AUTOMATION = 'github-actions[bot]'

function failureComment(id, extra = {}) {
  return { id, user: { login: AUTOMATION }, body: `O agente de issues falhou durante a execução.\n\n${FAILURE_MARK}`, ...extra }
}

function runEndWithPull({ comments, failListing = false, failEditId = 0, pullRequestUrl = PULL_URL, report = null, riskReasons = '' }) {
  const fs = require('node:fs')
  const { spawnSync } = require('node:child_process')
  const dir = h.tempDir('acompanhamento')
  const stub = path.join(dir, 'stub-fetch.js')
  const log = path.join(dir, 'calls.json')
  fs.writeFileSync(
    stub,
    [
      "const fs = require('node:fs')",
      'globalThis.fetch = async (url, options = {}) => {',
      "  const method = options.method || 'GET'",
      "  fs.appendFileSync(process.env.STUB_LOG, JSON.stringify({ url, method, body: options.body ? JSON.parse(options.body).body : undefined }) + '\\n')",
      "  if (method === 'GET') {",
      "    if (process.env.STUB_FAIL_LISTING === 'yes') return { ok: false, status: 403, json: async () => ({}) }",
      '    const page = Number(new URL(url).searchParams.get("page"))',
      '    const all = JSON.parse(process.env.STUB_COMMENTS)',
      '    return { ok: true, status: 200, json: async () => all.slice((page - 1) * 100, page * 100) }',
      '  }',
      "  if (url.endsWith('/' + process.env.STUB_FAIL_EDIT_ID)) return { ok: false, status: 500, json: async () => ({}) }",
      '  return { ok: true, status: 200, json: async () => ({}) }',
      '}'
    ].join('\n')
  )
  fs.writeFileSync(path.join(dir, 'progress-comment-id'), '777')
  if (report !== null) fs.writeFileSync(path.join(dir, 'report-data.json'), report)
  const result = spawnSync(process.execPath, ['--require', stub, scriptPath, 'end'], {
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      STUB_LOG: log,
      STUB_COMMENTS: JSON.stringify(comments),
      STUB_FAIL_LISTING: failListing ? 'yes' : 'no',
      STUB_FAIL_EDIT_ID: String(failEditId),
      CHECK_DIR: dir,
      REPORT_DIR: dir,
      GITHUB_TOKEN: 'token-de-teste',
      GITHUB_REPOSITORY: 'o/r',
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_RUN_ID: '9',
      PR_ISSUE: '5',
      AGENT_OUTCOME: 'success',
      OPEN_OUTCOME: 'success',
      PULL_REQUEST_URL: pullRequestUrl,
      RISK_REASONS: riskReasons
    }
  })
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : []
  const edits = calls.filter((call) => call.method === 'PATCH' && !call.url.endsWith('/777'))
  return { result, calls, edits }
}

test('com pull request aberto o aviso de falha anterior ganha a linha de resolvido com o link do pull request', () => {
  const { result, edits } = runEndWithPull({ comments: [failureComment(11)] })
  assert.equal(result.status, 0)
  assert.equal(edits.length, 1)
  assert.equal(edits[0].url, 'https://api.github.com/repos/o/r/issues/comments/11')
  assert.ok(edits[0].body.startsWith('O agente de issues falhou durante a execução.'))
  assert.match(edits[0].body, /nova tentativa/)
  assert.ok(edits[0].body.includes(PULL_URL))
  assert.ok(edits[0].body.includes(RESOLVED_MARK))
})

test('o aviso da execução atual é editado e os avisos antigos são resolvidos sem apagar nada', () => {
  const { calls } = runEndWithPull({ comments: [failureComment(11), failureComment(12)] })
  assert.ok(calls.some((call) => call.method === 'PATCH' && call.url.endsWith('/777') && call.body.includes(PULL_URL)))
  assert.ok(!calls.some((call) => call.method === 'DELETE'))
  assert.equal(calls.filter((call) => call.method === 'PATCH').length, 3)
})

test('aviso de falha já resolvido não é editado de novo', () => {
  const resolved = failureComment(11, { body: `falhou\n\n${FAILURE_MARK}\n\n${RESOLVED_MARK}` })
  assert.equal(runEndWithPull({ comments: [resolved] }).edits.length, 0)
})

test('comentário de outra conta com a marca de falha não é editado', () => {
  const other = failureComment(11, { user: { login: 'alguem' } })
  assert.equal(runEndWithPull({ comments: [other] }).edits.length, 0)
})

test('comentário da automação sem a marca de falha não é editado', () => {
  const old = failureComment(11, { body: 'O agente de issues falhou durante a execução.' })
  assert.equal(runEndWithPull({ comments: [old] }).edits.length, 0)
})

test('o aviso de falha antigo do Jerry também é resolvido quando sai um pull request', () => {
  const jerry = failureComment(11, { user: { login: 'jerry-the-helper[bot]' } })
  const { edits } = runEndWithPull({ comments: [jerry] })
  assert.equal(edits.length, 1)
  assert.equal(edits[0].url, 'https://api.github.com/repos/o/r/issues/comments/11')
  assert.ok(edits[0].body.includes(RESOLVED_MARK))
})

test('os avisos de falha das páginas seguintes também são resolvidos', () => {
  const filler = Array.from({ length: 100 }, (_, index) => ({ id: 1000 + index, user: { login: 'alguem' }, body: 'oi' }))
  const { edits } = runEndWithPull({ comments: [...filler, failureComment(11)] })
  assert.equal(edits.length, 1)
})

test('se a listagem dos comentários falhar só sai um aviso e o aviso do pull request é mantido', () => {
  const { result, calls } = runEndWithPull({ comments: [], failListing: true })
  assert.equal(result.status, 0)
  assert.match(result.stdout, /::warning::/)
  assert.ok(calls.some((call) => call.method === 'PATCH' && call.url.endsWith('/777')))
})

test('se a edição de um aviso antigo falhar os demais ainda são editados', () => {
  const { result, edits } = runEndWithPull({ comments: [failureComment(11), failureComment(12)], failEditId: 11 })
  assert.equal(result.status, 0)
  assert.match(result.stdout, /::warning::/)
  assert.ok(edits.some((call) => call.url.endsWith('/12')))
})

test('sem pull request aberto nenhum comentário é listado', () => {
  const { calls } = runEndWithPull({ comments: [failureComment(11)], pullRequestUrl: '' })
  assert.ok(!calls.some((call) => call.method === 'GET'))
})

const PULL = 'https://github.com/o/r/pull/3'

test('pull request sem revisão confirmada é avisado no fim, sem ser tratado como falha', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: PULL, reviewed: false })
  assert.ok(message.includes(PULL))
  assert.match(message, /sem revisão/)
  assert.ok(!message.includes(FAILURE_MARK))
})

test('com revisão confirmada o fim não fala em revisão', () => {
  assert.doesNotMatch(buildEndMessage({ ...base, pullRequestUrl: PULL, reviewed: true }), /revisão/)
})

test('sem pull request o fim não fala em revisão', () => {
  assert.doesNotMatch(buildEndMessage({ ...base, reviewed: false }), /revisão/)
})

test('o dado de revisão é lido do relatório e só o verdadeiro exato conta', () => {
  const fs = require('node:fs')
  const { readReportData } = require(scriptPath)
  const dir = h.tempDir('relatorio')
  for (const [content, expected] of [['{"reviewed":true}', true], ['{"reviewed":"true"}', false], ['{}', false], ['lixo', false]]) {
    fs.writeFileSync(path.join(dir, 'report-data.json'), content)
    assert.equal(readReportData(dir).reviewed, expected, content)
  }
  h.cleanup()
})

const endBody = (report) => runEndWithPull({ comments: [], report }).calls.find((call) => call.method === 'PATCH' && call.url.endsWith('/777')).body

test('o passo do fim avisa sem revisão a partir do relatório do pacote', () => {
  assert.match(endBody(null), /sem revisão/)
  assert.match(endBody('{"reviewed":false}'), /sem revisão/)
  assert.doesNotMatch(endBody('{"reviewed":true}'), /sem revisão/)
})

test('pull request de mudança de risco avisa no fim que saiu como rascunho e por quê, sem ser falha', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: PULL, reviewed: true, riskReasons: 'mexe no sincronizador' })
  assert.match(message, /rascunho/)
  assert.match(message, /mexe no sincronizador/)
  assert.ok(!message.includes(FAILURE_MARK))
})

test('sem mudança de risco o fim não fala em rascunho', () => {
  assert.doesNotMatch(buildEndMessage({ ...base, pullRequestUrl: PULL, reviewed: true, riskReasons: '' }), /rascunho/)
})

test('com risco e sem revisão o fim traz os dois avisos', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: PULL, reviewed: false, riskReasons: 'apaga um arquivo' })
  assert.match(message, /rascunho/)
  assert.match(message, /sem revisão/)
})

test('o passo do fim recebe o motivo do risco da abertura do pull request', () => {
  const { calls } = runEndWithPull({ comments: [], riskReasons: 'mexe no sincronizador' })
  assert.match(calls.find((call) => call.method === 'PATCH' && call.url.endsWith('/777')).body, /rascunho.*mexe no sincronizador/)
})

test('o fim de um pull request de especificação diz que ele aguarda a aprovação do dono, sem aviso de revisão', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: 'https://github.com/o/r/pull/3', stage: 'spec' })
  assert.match(message, /pull request de especificação/)
  assert.match(message, /aguarda a aprovação do dono/)
  assert.match(message, /ponha a etiqueta "Spec Aprovada" nesse pull request\./)
  assert.doesNotMatch(message, /sem revisão|rascunho/)
})

test('a especificação aberta sem a etiqueta avisa o dono no comentário', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: PULL, stage: 'spec', openOutcome: 'failure', failureReason: 'A etiqueta não entrou. Ponha-a à mão.' })
  assert.ok(message.includes(PULL))
  assert.ok(message.includes('Ponha-a à mão.'))
})

test('na fase build, com o código enviado, o fim diz que o pull request recebeu o código', () => {
  const message = buildEndMessage({ ...base, stage: 'build', pullRequestUrl: 'https://github.com/o/r/pull/9', reviewed: true, validated: true, notes: '' })
  assert.match(message, /enviou o código da mudança para o pull request: https:\/\/github\.com\/o\/r\/pull\/9/)
  assert.doesNotMatch(message, /<!-- issue-agent-falha -->/)
})

test('na fase build, os avisos do que falhou depois do envio vão ao fim, sem dizer que a entrega caiu', () => {
  const message = buildEndMessage({ ...base, stage: 'build', pullRequestUrl: 'https://github.com/o/r/pull/9', reviewed: true, validated: true, notes: 'Falta marcar o pull request como pronto para revisão.' })
  assert.match(message, /Falta marcar o pull request como pronto para revisão\./)
  assert.doesNotMatch(message, /<!-- issue-agent-falha -->/)
})

test('na fase build sem validação do qa, o fim avisa que o pull request está sem validação', () => {
  const message = buildEndMessage({ ...base, stage: 'build', pullRequestUrl: 'https://github.com/o/r/pull/9', reviewed: true, validated: false, notes: '' })
  assert.match(message, /sem validação/)
})

test('falha do agente mostra o motivo que a junção deixou', () => {
  const message = buildEndMessage({ ...base, agentOutcome: 'failure', failureReason: 'A branch da especificação não pôde ser juntada com a principal.' })
  assert.match(message, /juntada com a principal/)
  assert.match(message, /<!-- issue-agent-falha -->/)
})

test('quando a aprovação foi retirada, o fim diz como tentar de novo', () => {
  const message = buildEndMessage({ ...base, agentOutcome: 'failure', approval: 'released' })
  assert.match(message, /A aprovação foi retirada do pull request\. Para tentar de novo, ponha a etiqueta "Spec Aprovada" outra vez no pull request da especificação\. Aprovada de novo, a retomada acontece sozinha só no dia seguinte \(horário de Brasília\), ou antes por pedido manual com o número da issue\./)
})

test('quando a aprovação ficou no pull request, o fim diz por que e pede conferência', () => {
  const message = buildEndMessage({ ...base, agentOutcome: 'failure', approval: 'kept' })
  assert.match(message, /A aprovação ficou no pull request porque a issue tem bloqueio ou não é mais M/)
})

test('quando a aprovação não pôde ser retirada, o fim pede que o dono a tire à mão', () => {
  const message = buildEndMessage({ ...base, agentOutcome: 'failure', approval: 'failed' })
  assert.match(message, /Não foi possível retirar a aprovação do pull request: tire a etiqueta "Spec Aprovada" dele à mão\./)
})

test('sem retirada da aprovação o fim não fala dela', () => {
  assert.doesNotMatch(buildEndMessage({ ...base, agentOutcome: 'failure', approval: 'absent' }), /aprovação/)
  assert.doesNotMatch(buildEndMessage({ ...base, agentOutcome: 'failure' }), /aprovação/)
})

const DELIVERED = { ...base, pullRequestUrl: PULL, stage: 'build', reviewed: true, validated: true }

test('com o código já entregue, o fim nunca manda pôr a aprovação de novo', () => {
  const released = buildEndMessage({ ...DELIVERED, approval: 'released' })
  assert.match(released, /não a ponha de novo/)
  assert.doesNotMatch(released, /outra vez/)
  const failed = buildEndMessage({ ...DELIVERED, approval: 'failed' })
  assert.match(failed, /tire a etiqueta "Spec Aprovada" do pull request à mão: a mudança já foi entregue/)
})


test('comando barrado que não é texto é ignorado e o acompanhamento é atualizado', () => {
  const fs = require('node:fs')
  const { readReportData } = require(scriptPath)
  const dir = h.tempDir('relatorio')
  fs.writeFileSync(path.join(dir, 'report-data.json'), JSON.stringify({ denied: [1, null, { a: 1 }, ['x'], 'Bash: git push'], limitReached: false }))
  const data = readReportData(dir)
  assert.deepEqual(data.denied, ['Bash: git push'])
  const message = buildEndMessage({ ...base, agentOutcome: 'success', ...data })
  assert.match(message, /1 comando foi barrado: `Bash: git push`/)
  fs.writeFileSync(path.join(dir, 'report-data.json'), '{"denied":[1]}')
  assert.match(buildEndMessage({ ...base, ...readReportData(dir) }), /terminou sem fazer nada/)
  h.cleanup()
})

test('o aviso diz que a revisão automática não foi confirmada', () => {
  const message = buildEndMessage({ ...base, pullRequestUrl: PULL, reviewed: false })
  assert.match(message, /A revisão automática não foi confirmada/)
  assert.doesNotMatch(message, /revisor foi chamado/)
})

const unreadable = { present: true, hasDecision: false }

test('resultado de parada inválido não diz que o agente terminou sem fazer nada', () => {
  const message = buildEndMessage({ ...base, stopResult: unreadable })
  assert.doesNotMatch(message, /sem fazer nada/)
  assert.match(message, /não pôde ser lido ou publicado/)
  assert.match(message, /Não há branch com trabalho/)
  assert.match(message, /Não há decisão legível/)
  assert.match(message, /pacote-do-agente.*7 dias/)
  assert.match(message, /issue-agent-falha/)
})

test('resultado de parada inválido diz quando há branch e decisão legível', () => {
  const message = buildEndMessage({ ...base, stopResult: { present: true, hasDecision: true }, savedWork: true })
  assert.match(message, /Há uma branch com trabalho/)
  assert.match(message, /Há uma decisão legível/)
})

test('pull request recusado com trabalho guardado diz onde ele está, por quanto tempo e como recuperar', () => {
  const state = { ...base, openOutcome: 'failure', failureReason: 'O GitHub recusou.' }
  const message = buildEndMessage({ ...state, savedWork: true })
  assert.match(message, /pacote-do-agente.*7 dias/)
  assert.match(message, /work\.bundle/)
  assert.match(message, /git fetch/)
  assert.doesNotMatch(buildEndMessage(state), /work\.bundle/)
})

test('pull request que já estava aberto e não é rascunho não é chamado de rascunho', () => {
  const state = { ...base, pullRequestUrl: 'https://github.com/o/r/pull/3', riskReasons: 'mexe no sincronizador' }
  const ready = buildEndMessage({ ...state, pullRequestDraft: false })
  assert.doesNotMatch(ready, /saiu como rascunho/)
  assert.match(ready, /mudança de risco.*mexe no sincronizador/)
  assert.match(buildEndMessage(state), /saiu como rascunho/)
})

test('lê do pacote o que há guardado e se a decisão do resultado é legível', () => {
  const dir = h.tempDir('fatos')
  assert.deepEqual(readPackageFacts(dir), { savedWork: false, stopResult: { present: false, hasDecision: false } })
  h.write(path.join(dir, 'work.bundle'), 'x')
  h.write(path.join(dir, 'agent-result.json'), '{ quebrado')
  assert.deepEqual(readPackageFacts(dir), { savedWork: true, stopResult: { present: true, hasDecision: false } })
  h.write(path.join(dir, 'agent-result.json'), JSON.stringify({ decision: { understood: 'a', found: 'b', question: 'c', options: [{ name: 'd', advantages: 'e', risks: 'f' }], recommendation: 'g', answer: 'h' } }))
  assert.equal(readPackageFacts(dir).stopResult.hasDecision, true)
})

const notDelivered = (stage) => buildEndMessage({ ...base, stage, pullRequestUrl: '', agentOutcome: 'success', openOutcome: 'failure', savedWork: true, approval: stage === 'build' ? 'released' : '', specPullState: stage === 'build' ? 'draft' : '', failureReason: 'A branch mudou enquanto o agente trabalhava.' })

test('na retomada recusada, o comentário diz que o pull request da especificação continua aberto, que o código não foi publicado e o que fazer', () => {
  const message = notDelivered('build')
  assert.doesNotMatch(message, /pull request não foi aberto/)
  assert.match(message, /o código não foi publicado: A branch mudou enquanto o agente trabalhava\./)
  assert.match(message, /O pull request da especificação continua aberto, em rascunho\./)
  assert.match(message, /artefato pacote-do-agente desta execução por 7 dias/)
  assert.match(message, /ponha a etiqueta "Spec Aprovada" outra vez/)
})

test('fora da retomada, a recusa continua dizendo que o pull request não foi aberto', () => {
  for (const stage of ['small', 'spec']) {
    const message = notDelivered(stage)
    assert.match(message, /o pull request não foi aberto: A branch mudou/, stage)
    assert.doesNotMatch(message, /continua aberto/, stage)
  }
})

test('na retomada sem revisão confirmada, o aviso diz que a revisão automática não foi confirmada', () => {
  const message = buildEndMessage({ ...DELIVERED, reviewed: false })
  assert.match(message, /sem revisão: a revisão automática não foi confirmada/)
  assert.doesNotMatch(message, /revisor foi chamado/)
})

const BLOCKS_MAY_LEAVE = 'Se a issue tiver etiquetas de bloqueio, elas também precisam sair.'
const failedResume = (cause, approval) => buildEndMessage({ ...base, stage: 'build', agentOutcome: 'failure', specPullState: cause, cause, approval })

test('com a branch apagada e a aprovação no pull request, o aviso de bloqueio é condicional', () => {
  const message = failedResume('gone', 'kept')
  assert.ok(message.includes(`para ele escrever outra especificação. ${BLOCKS_MAY_LEAVE}`), message)
  assert.doesNotMatch(message, /As etiquetas de bloqueio da issue também precisam sair/)
})

test('com a branch apagada e a aprovação retirada, o comentário não fala de bloqueio', () => {
  assert.doesNotMatch(failedResume('gone', 'released'), /etiquetas de bloqueio/)
})

const CHECK = 'confira que há um único pull request de especificação aberto e que a branch existe'

test('com a conferência falha e a aprovação no pull request, o comentário fala do bloqueio depois do que conferir', () => {
  const message = failedResume('unknown', 'kept')
  assert.ok(message.includes(`Antes de tentar de novo, ${CHECK}. ${BLOCKS_MAY_LEAVE}`), message)
})

for (const approval of ['released', 'absent']) {
  test(`com a conferência falha e a aprovação ${approval}, o comentário fala do bloqueio antes do prazo`, () => {
    const message = failedResume('unknown', approval)
    assert.ok(message.includes(`e só então ponha nele a etiqueta "Spec Aprovada". ${BLOCKS_MAY_LEAVE} Aprovada de novo, a retomada`), message)
  })
}
