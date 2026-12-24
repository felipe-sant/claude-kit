const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const scriptPath = path.join(h.repoRoot, '.github', 'issue-agent', 'execution-report.js')
const { redact, deniedCommands, buildSummary } = require(scriptPath)

test('troca o valor exato de cada segredo por asteriscos', () => {
  const text = 'saida com tokenSecretoLongo123 no meio e outra vez tokenSecretoLongo123'
  assert.equal(redact(text, ['tokenSecretoLongo123']), 'saida com *** no meio e outra vez ***')
})

test('ignora segredo vazio ou curto demais para não apagar texto comum', () => {
  assert.equal(redact('abc abc', ['', undefined, 'abc']), 'abc abc')
})

test('troca tokens conhecidos do GitHub e da Anthropic mesmo sem o valor exato', () => {
  const text = [
    'ghs_abcdefghijklmnopqrstuvwxyz0123456789',
    'ghp_abcdefghijklmnopqrstuvwxyz0123456789',
    'github_pat_abcdefghijklmnopqrstuvwxyz0123456789',
    'sk-ant-oat01-abcdefghijklmnopqrstuvwxyz0123456789',
    'Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123456789'
  ].join('\n')
  const result = redact(text, [])
  assert.doesNotMatch(result, /ghs_|ghp_|github_pat_|sk-ant-|abcdefghijklmnopqrstuvwxyz/)
})

test('lista os comandos barrados do resultado da execução', () => {
  const messages = [
    { type: 'assistant' },
    {
      type: 'result',
      permission_denials: [
        { tool_name: 'Bash', tool_input: { command: 'git fetch origin' } },
        { tool_name: 'Read', tool_input: { file_path: '/etc/passwd' } },
        { tool_name: 'Agent', tool_input: {} }
      ]
    }
  ]
  assert.deepEqual(deniedCommands(messages), [
    'Bash: git fetch origin',
    'Read: /etc/passwd',
    'Agent'
  ])
})

test('sem resultado ou sem barrados a lista é vazia', () => {
  assert.deepEqual(deniedCommands([{ type: 'assistant' }]), [])
  assert.deepEqual(deniedCommands([{ type: 'result' }]), [])
  assert.deepEqual(deniedCommands('não é lista'), [])
})

test('o resumo mostra a quantidade e cada comando barrado sem deixar crase quebrar o texto', () => {
  const summary = buildSummary(['Bash: echo `x`', 'Agent'])
  assert.match(summary, /^## Comandos barrados$/m)
  assert.match(summary, /2/)
  assert.match(summary, /^- `Bash: echo 'x'`$/m)
  assert.match(summary, /^- `Agent`$/m)
})

test('o resumo diz quando nenhum comando foi barrado', () => {
  assert.match(buildSummary([]), /Nenhum comando foi barrado/)
})

test('troca também o cabeçalho basic que carrega x-access-token e o segredo em base64', () => {
  const secret = 'valorDoSegredoQualquer99'
  const encoded = Buffer.from(`x-access-token:${secret}`).toString('base64')
  const text = `Authorization: basic ${encoded}`
  const result = redact(text, [secret])
  assert.doesNotMatch(result, new RegExp(encoded.replace(/[+/=]/g, '\\$&')))
})

function runScript(sourceFile, env = {}) {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'report-'))
  const summaryFile = path.join(outputDir, 'summary.md')
  const result = spawnSync(process.execPath, [scriptPath, sourceFile, path.join(outputDir, 'saida')], {
    env: { ...process.env, GITHUB_STEP_SUMMARY: summaryFile, ...env },
    encoding: 'utf8'
  })
  const published = path.join(outputDir, 'saida', 'claude-execution-output.json')
  return { result, published, summaryFile, outputDir }
}

test('sem arquivo de entrada publica uma lista vazia e diz que nada foi barrado', () => {
  const { result, published, summaryFile, outputDir } = runScript(path.join(os.tmpdir(), 'nao-existe.json'))
  assert.equal(result.status, 0)
  assert.equal(fs.readFileSync(published, 'utf8'), '[]')
  assert.match(fs.readFileSync(summaryFile, 'utf8'), /Nenhum comando foi barrado/)
  fs.rmSync(outputDir, { recursive: true })
})

test('com JSON inválido publica o texto filtrado e não derruba o passo', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-'))
  const source = path.join(dir, 'entrada.json')
  fs.writeFileSync(source, 'quebrado com segredoDeTesteLongo1')
  const { result, published, outputDir } = runScript(source, { GITHUB_TOKEN: 'segredoDeTesteLongo1' })
  assert.equal(result.status, 0)
  assert.equal(fs.readFileSync(published, 'utf8'), 'quebrado com ***')
  fs.rmSync(outputDir, { recursive: true })
  fs.rmSync(dir, { recursive: true })
})

test('grava só a versão filtrada e o resumo sem o segredo', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-'))
  const source = path.join(dir, 'entrada.json')
  const messages = [{ type: 'result', permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'echo segredoDeTesteLongo1' } }] }]
  fs.writeFileSync(source, JSON.stringify(messages))
  const { result, published, summaryFile, outputDir } = runScript(source, { CLAUDE_CODE_OAUTH_TOKEN: 'segredoDeTesteLongo1' })
  assert.equal(result.status, 0)
  assert.doesNotMatch(fs.readFileSync(published, 'utf8'), /segredoDeTesteLongo1/)
  assert.doesNotMatch(fs.readFileSync(summaryFile, 'utf8'), /segredoDeTesteLongo1/)
  assert.match(fs.readFileSync(summaryFile, 'utf8'), /echo \*\*\*/)
  assert.deepEqual(fs.readdirSync(path.join(outputDir, 'saida')).sort(), ['claude-execution-output.json', 'report-data.json'])
  fs.rmSync(outputDir, { recursive: true })
  fs.rmSync(dir, { recursive: true })
})

test('os dados do relatório trazem os comandos barrados e se o limite de uso foi atingido', () => {
  const { buildReportData } = require(scriptPath)
  const limit = [{ type: 'result', is_error: true, result: 'Claude AI usage limit reached|1700000000' }]
  assert.deepEqual(buildReportData(limit), { denied: [], limitReached: true, reviewed: false, validated: false })
  const denied = [{ type: 'result', is_error: false, result: 'ok', permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'ls' } }] }]
  assert.deepEqual(buildReportData(denied), { denied: ['Bash: ls'], limitReached: false, reviewed: false, validated: false })
  assert.deepEqual(buildReportData([]), { denied: [], limitReached: false, reviewed: false, validated: false })
})

test('a execução grava o arquivo de dados do relatório ao lado da saída filtrada', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-'))
  const source = path.join(dir, 'entrada.json')
  fs.writeFileSync(source, JSON.stringify([{ type: 'result', is_error: false, permission_denials: [{ tool_name: 'Agent', tool_input: {} }] }]))
  const { result, outputDir } = runScript(source)
  assert.equal(result.status, 0)
  const data = JSON.parse(fs.readFileSync(path.join(outputDir, 'saida', 'report-data.json'), 'utf8'))
  assert.deepEqual(data, { denied: ['Agent'], limitReached: false, reviewed: false, validated: false })
  fs.rmSync(outputDir, { recursive: true })
  fs.rmSync(dir, { recursive: true })
})

test('reconhece as mensagens reais de limite de uso do Claude', () => {
  const { buildReportData } = require(scriptPath)
  const messages = [
    "You've hit your 5-hour limit · resets 9:10pm (America/Sao_Paulo)",
    "You've hit your weekly limit · resets Mon 9:00am",
    'Claude AI usage limit reached|1700000000',
    'You have reached your 3-hour limit'
  ]
  for (const result of messages) {
    assert.equal(buildReportData([{ type: 'result', is_error: true, result }]).limitReached, true, result)
  }
  assert.equal(buildReportData([{ type: 'result', is_error: true, result: 'Erro qualquer de rede' }]).limitReached, false)
})

const reviewCall = ({ id = 't1', type = 'reviewer', name = 'Agent', parent = null, background } = {}) => ({
  type: 'assistant',
  parent_tool_use_id: parent,
  message: { content: [{ type: 'tool_use', id, name, input: { subagent_type: type, prompt: 'revise', ...(background === undefined ? {} : { run_in_background: background }) } }] }
})

const reviewReturn = ({ id = 't1', isError, status = 'completed', text = 'sem achados' } = {}) => ({
  type: 'user',
  parent_tool_use_id: null,
  message: { content: [{ type: 'tool_result', tool_use_id: id, ...(isError === undefined ? {} : { is_error: isError }), content: [{ type: 'text', text }] }] },
  ...(status === null ? {} : { tool_use_result: { status } })
})

const reviewed = (messages) => require(scriptPath).buildReportData(messages).reviewed

test('chamada ao reviewer pelo agente principal com retorno sem erro conta como revisão', () => {
  assert.equal(reviewed([reviewCall(), reviewReturn()]), true)
  assert.equal(reviewed([reviewCall({ name: 'Task' }), reviewReturn({ status: null })]), true)
})

test('com várias chamadas basta uma com retorno sem erro', () => {
  assert.equal(reviewed([reviewCall({ id: 'a' }), reviewReturn({ id: 'a', isError: true }), reviewCall({ id: 'b' }), reviewReturn({ id: 'b' })]), true)
})

test('sem chamada ao reviewer não conta como revisão', () => {
  assert.equal(reviewed([]), false)
  assert.equal(reviewed([reviewCall({ type: 'sdd' }), reviewReturn()]), false)
})

test('chamada com erro, barrada ou sem resposta não conta como revisão', () => {
  assert.equal(reviewed([reviewCall(), reviewReturn({ isError: true })]), false)
  assert.equal(reviewed([reviewCall()]), false)
  assert.equal(reviewed([reviewCall(), reviewReturn({ id: 'outro' })]), false)
})

test('reviewer posto em segundo plano não conta como revisão', () => {
  assert.equal(reviewed([reviewCall(), reviewReturn({ status: 'async_launched' })]), false)
  assert.equal(reviewed([reviewCall({ background: true }), reviewReturn({ status: null })]), false)
  assert.equal(reviewed([reviewCall(), reviewReturn({ status: null, text: 'Async agent launched successfully.' })]), false)
})

test('chamada feita por um subagente não conta como revisão', () => {
  assert.equal(reviewed([reviewCall({ parent: 'pai' }), reviewReturn()]), false)
})

test('registro que não é uma lista não conta como revisão nem derruba o relatório', () => {
  assert.equal(reviewed({ type: 'x' }), false)
  assert.equal(reviewed([null, { type: 'assistant' }, { type: 'user', message: { content: 'texto' } }]), false)
})

test('reviewer que terminou sem entregar o relatório não conta como revisão', () => {
  assert.equal(reviewed([reviewCall(), reviewReturn({ text: '  The subagent ended without delivering a report through SubagentHandback.' })]), false)
})

test('relatório do reviewer que apenas cita o aviso de segundo plano conta como revisão', () => {
  assert.equal(reviewed([reviewCall(), reviewReturn({ text: 'O código trata o aviso Async agent launched successfully.' })]), true)
})

const qaCall = (options = {}) => reviewCall({ ...options, type: 'qa' })

test('o relatório diz se o qa foi chamado e respondeu, pelo mesmo critério do revisor', () => {
  const { buildReportData } = require(scriptPath)
  assert.equal(buildReportData([qaCall(), reviewReturn()]).validated, true)
  assert.equal(buildReportData([reviewCall(), reviewReturn()]).validated, false)
  assert.equal(buildReportData([qaCall(), reviewReturn({ isError: true })]).validated, false)
  assert.equal(buildReportData([qaCall({ parent: 'pai' }), reviewReturn()]).validated, false)
  assert.equal(buildReportData([qaCall({ background: true }), reviewReturn({ status: null })]).validated, false)
})

test('o resumo da execução diz se o qa foi chamado e respondeu', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-'))
  const source = path.join(dir, 'entrada.json')
  fs.writeFileSync(source, JSON.stringify([qaCall(), reviewReturn()]))
  const { result, summaryFile, outputDir } = runScript(source)
  assert.equal(result.status, 0)
  assert.match(fs.readFileSync(summaryFile, 'utf8'), /QA chamado e respondeu: sim/)
  fs.rmSync(outputDir, { recursive: true })
  fs.rmSync(dir, { recursive: true })
})

test('o resumo diz não quando o qa não foi chamado', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-'))
  const source = path.join(dir, 'entrada.json')
  fs.writeFileSync(source, JSON.stringify([]))
  const { result, summaryFile, outputDir } = runScript(source)
  assert.equal(result.status, 0)
  assert.match(fs.readFileSync(summaryFile, 'utf8'), /QA chamado e respondeu: não/)
  fs.rmSync(outputDir, { recursive: true })
  fs.rmSync(dir, { recursive: true })
})


const HAND_BACK = '[Subagent hand-back] The text below is the final report of a subagent this session delegated to. The harness indents every line of the report. The report follows:'
const framed = (report, notes = '') => `${notes}${HAND_BACK}\n${report.split('\n').map((line) => `  ${line}`).join('\n')}`
const API_ERROR = 'Agent terminated early due to an API error: overloaded. Everything below is PARTIAL output recovered from the agent before it was cut off. The agent did NOT finish its task'
const TURN_LIMIT = 'Agent "revisão" stopped at its 1-turn limit before finishing. The text below is PARTIAL output; treat it as incomplete.'
const NO_OUTPUT = '(Subagent completed but returned no output.)'
const withContent = (content) => ({ type: 'user', parent_tool_use_id: null, message: { content: [{ type: 'tool_result', tool_use_id: 't1', ...(content === undefined ? {} : { content }) }] }, tool_use_result: { status: 'completed' } })
const countsAs = (result) => reviewed([reviewCall(), result])

test('retorno sem conteúdo não conta como revisão', () => {
  assert.equal(countsAs(withContent(undefined)), false)
})

test('retorno com texto vazio não conta como revisão', () => {
  assert.equal(countsAs(reviewReturn({ text: '  \n ' })), false)
})

test('retorno com lista vazia não conta como revisão', () => {
  assert.equal(countsAs(withContent([])), false)
})

test('moldura sem relatório depois dela não conta como revisão', () => {
  assert.equal(countsAs(reviewReturn({ text: `${HAND_BACK}\n` })), false)
})

test('estado informado e diferente de concluído não conta como revisão', () => {
  for (const status of ['remote_launched', 'teammate_spawned', 'async_launched', 'qualquer']) {
    assert.equal(countsAs(reviewReturn({ status })), false, status)
  }
})

test('revisor interrompido por erro de API não conta como revisão', () => {
  assert.equal(countsAs(reviewReturn({ text: `${API_ERROR}\n\nachado parcial` })), false)
  assert.equal(countsAs(reviewReturn({ text: framed('achado parcial', `${API_ERROR}\n\n`) })), false)
})

test('revisor que terminou sem saída não conta como revisão, com ou sem moldura', () => {
  assert.equal(countsAs(reviewReturn({ text: NO_OUTPUT })), false)
  assert.equal(countsAs(reviewReturn({ text: `${HAND_BACK}\n  ${NO_OUTPUT}\nagentId: abc` })), false)
})

test('revisor parado no limite de turnos não conta, mesmo com relatório parcial', () => {
  assert.equal(countsAs(reviewReturn({ text: `${TURN_LIMIT}\n\nachado parcial` })), false)
  assert.equal(countsAs(reviewReturn({ text: framed('achado parcial', `${TURN_LIMIT}\n\n`) })), false)
})

test('retorno que é um erro de API não conta como revisão', () => {
  assert.equal(countsAs(reviewReturn({ text: 'API Error: 529 overloaded' })), false)
})

test('relatório na moldura normal conta como revisão', () => {
  assert.equal(countsAs(reviewReturn({ text: framed('sem achados que bloqueiam') })), true)
})

test('relatório legítimo que só cita frases de falha conta como revisão', () => {
  const quoted = `O código recusa "${NO_OUTPUT}", "API Error:" e o aviso de parada.\nAgent terminated early due to an API error é tratado.\nstopped at its 1-turn limit before finishing também.`
  assert.equal(countsAs(reviewReturn({ text: framed(quoted) })), true)
  assert.equal(countsAs(reviewReturn({ text: 'Achado: o texto "stopped at its 1-turn limit" é tratado, assim como API Error: e Agent terminated early due to an API error.' })), true)
})

test('chamada em segundo plano que voltou concluída e com relatório conta como revisão', () => {
  assert.equal(reviewed([reviewCall({ background: true }), reviewReturn()]), true)
})

test('itens nulos no registro são ignorados e os demais dados continuam certos', () => {
  const messages = [
    null,
    { type: 'assistant', message: { content: [null] } },
    { type: 'user', message: { content: [null] } },
    reviewCall(),
    reviewReturn(),
    { type: 'result', is_error: false, permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'ls' } }] }
  ]
  assert.deepEqual(require(scriptPath).buildReportData(messages), { denied: ['Bash: ls'], limitReached: false, reviewed: true, validated: false })
})

test('só o rodapé do retorno não conta como relatório, com ou sem moldura', () => {
  const trailer = 'agentId: abc (use SendMessage to continue this agent)\n<usage>subagent_tokens: 10</usage>'
  assert.equal(countsAs(reviewReturn({ text: `${HAND_BACK}\n\n${trailer}` })), false)
  assert.equal(countsAs(reviewReturn({ text: trailer })), false)
  assert.equal(countsAs(reviewReturn({ text: '<usage>subagent_tokens: 10</usage>' })), false)
  assert.equal(countsAs(reviewReturn({ text: framed('sem achados', '') + `\n${trailer}` })), true)
  assert.equal(countsAs(reviewReturn({ text: framed('o campo agentId: abc e a marca <usage> são lidos') })), true)
})

const trailerOnly = 'agentId: abc (use SendMessage to continue this agent)\n<usage>subagent_tokens: 10</usage>'
const sharedCases = [
  ['retorno sem conteúdo', {}, withContent(undefined), false],
  ['lista vazia', {}, withContent([]), false],
  ['texto vazio', {}, reviewReturn({ text: '  \n ' }), false],
  ['chamada com erro', {}, reviewReturn({ isError: true }), false],
  ['segundo plano sem estado', { background: true }, reviewReturn({ status: null }), false],
  ['segundo plano que voltou concluído', { background: true }, reviewReturn(), true],
  ['estado de lançamento remoto', {}, reviewReturn({ status: 'remote_launched' }), false],
  ['estado de colega criado', {}, reviewReturn({ status: 'teammate_spawned' }), false],
  ['aviso de agente lançado', {}, reviewReturn({ status: null, text: 'Async agent launched successfully.' }), false],
  ['fim sem relatório', {}, reviewReturn({ text: 'The subagent ended without delivering a report through SubagentHandback.' }), false],
  ['erro de API antes do fim', {}, reviewReturn({ text: framed('achado parcial', `${API_ERROR}\n\n`) }), false],
  ['erro de API como retorno', {}, reviewReturn({ text: 'API Error: 529 overloaded' }), false],
  ['sem saída na moldura', {}, reviewReturn({ text: `${HAND_BACK}\n  ${NO_OUTPUT}\nagentId: abc` }), false],
  ['limite de turnos', {}, reviewReturn({ text: framed('achado parcial', `${TURN_LIMIT}\n\n`) }), false],
  ['moldura sem relatório', {}, reviewReturn({ text: `${HAND_BACK}\n` }), false],
  ['só o rodapé', {}, reviewReturn({ text: `${HAND_BACK}\n\n${trailerOnly}` }), false],
  ['relatório na moldura', {}, reviewReturn({ text: framed('sem achados') }), true],
  ['relatório que cita avisos de falha', {}, reviewReturn({ text: framed('O código trata API Error: e Async agent launched.\nAgent terminated early due to an API error também.') }), true]
]

for (const [agent, field] of [['reviewer', 'reviewed'], ['qa', 'validated']]) {
  test(`o ${agent} só conta quando terminou e entregou o relatório`, () => {
    const { buildReportData } = require(scriptPath)
    for (const [name, call, result, expected] of sharedCases) {
      assert.equal(buildReportData([reviewCall({ type: agent, ...call }), result])[field], expected, name)
    }
  })
}
