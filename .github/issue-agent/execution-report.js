const fs = require('node:fs')
const path = require('node:path')

const MASK = '***'
const MIN_SECRET_LENGTH = 8
const SECRET_ENV_NAMES = ['CLAUDE_CODE_OAUTH_TOKEN', 'GITHUB_TOKEN', 'ACTION_TOKEN']
const OUTPUT_NAME = 'claude-execution-output.json'
const DATA_NAME = 'report-data.json'
const AGENT_TOOLS = ['Agent', 'Task']
const REVIEWER_AGENT = 'reviewer'
const QA_AGENT = 'qa'
const FINISHED_STATUS = 'completed'
const HAND_BACK_FRAME = /^\[Subagent hand-back\][\s\S]*?The report follows:/m
const RESULT_TRAILER = /^(?:agentId:|<usage>)[\s\S]*/m
const INTERRUPTION_NOTICE = /agent terminated early due to an api error|stopped at its \d+-turn limit/i
const FAILED_REPORT_PATTERNS = [
  /^async agent launched/i,
  /^the subagent ended without delivering/i,
  /^agent terminated early due to an api error/i,
  /^api error:/i,
  /^\(subagent completed but returned no output\.\)/i,
  /^[^\n]{0,120}?(?<!["'`])stopped at its \d+-turn limit/i
]
const LIMIT_PATTERN = /usage limit|limit reached|rate limit|limite de uso|hit your .*limit|\d+-hour limit|weekly limit/i
const TOKEN_PATTERNS = [
  /gh[pousr]_[A-Za-z0-9]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /sk-ant-[A-Za-z0-9_-]{10,}/g,
  /Bearer\s+[A-Za-z0-9._~+/=-]{20,}/gi,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g
]

function encodeBasicCredential(value) {
  return Buffer.from(`x-access-token:${value}`).toString('base64')
}

function redact(text, secrets) {
  const raw = secrets.filter((value) => typeof value === 'string' && value.length >= MIN_SECRET_LENGTH)
  const values = [...raw, ...raw.map(encodeBasicCredential)]
  const withoutValues = values.reduce((current, value) => current.split(value).join(MASK), text)
  return TOKEN_PATTERNS.reduce((current, pattern) => current.replace(pattern, MASK), withoutValues)
}

function describeDenial(denial) {
  const input = denial.tool_input || {}
  const target = input.command || input.file_path || input.path || ''
  return target ? `${denial.tool_name}: ${target}` : String(denial.tool_name)
}

function deniedCommands(messages) {
  if (!Array.isArray(messages)) return []
  return messages
    .filter((message) => message && message.type === 'result' && Array.isArray(message.permission_denials))
    .flatMap((message) => message.permission_denials)
    .map(describeDenial)
}

function limitWasReached(messages) {
  if (!Array.isArray(messages)) return false
  return messages.some((message) => message && message.type === 'result' && message.is_error === true && LIMIT_PATTERN.test(String(message.result || '')))
}

function mainBlocks(messages, type) {
  return messages
    .filter((message) => message && message.type === type && !message.parent_tool_use_id && Array.isArray(message.message?.content))
    .flatMap((message) => message.message.content.map((block) => ({ block, message })))
    .filter(({ block }) => block)
}

function isAgentCall(block, agentType) {
  return block.type === 'tool_use' && AGENT_TOOLS.includes(block.name) && block.input?.subagent_type === agentType
}

function resultText(content) {
  if (typeof content === 'string') return content
  return Array.isArray(content) ? content.map((part) => part?.text || '').join('\n') : ''
}

function hasReport(text) {
  const frame = HAND_BACK_FRAME.exec(text)
  const notes = frame ? text.slice(0, frame.index) : ''
  const body = frame ? text.slice(frame.index + frame[0].length) : text
  const report = body.replace(RESULT_TRAILER, '').trim()
  return report !== '' && !INTERRUPTION_NOTICE.test(notes) && !FAILED_REPORT_PATTERNS.some((pattern) => pattern.test(report))
}

function hasFinished({ block, message }, askedForBackground) {
  if (block.is_error === true) return false
  const status = message.tool_use_result?.status
  if (status !== FINISHED_STATUS && (status !== undefined || askedForBackground)) return false
  return hasReport(resultText(block.content))
}

function agentWasCalled(messages, agentType) {
  if (!Array.isArray(messages)) return false
  const calls = new Map(mainBlocks(messages, 'assistant').filter(({ block }) => isAgentCall(block, agentType)).map(({ block }) => [block.id, block.input.run_in_background === true]))
  return mainBlocks(messages, 'user').some((entry) => entry.block.type === 'tool_result' && calls.has(entry.block.tool_use_id) && hasFinished(entry, calls.get(entry.block.tool_use_id)))
}

function reviewerWasCalled(messages) {
  return agentWasCalled(messages, REVIEWER_AGENT)
}

function qaWasCalled(messages) {
  return agentWasCalled(messages, QA_AGENT)
}

function buildReportData(messages) {
  return { denied: deniedCommands(messages), limitReached: limitWasReached(messages), reviewed: reviewerWasCalled(messages), validated: qaWasCalled(messages) }
}

function buildValidationSummary(validated) {
  return `## Validação do qa\n\nQA chamado e respondeu: ${validated ? 'sim' : 'não'}.\n`
}

function buildSummary(commands) {
  const lines = ['## Comandos barrados', '']
  if (commands.length === 0) {
    lines.push('Nenhum comando foi barrado nesta execução.')
  } else {
    lines.push(`Comandos barrados nesta execução: ${commands.length}.`, '')
    commands.forEach((command) => lines.push(`- \`${command.replace(/`/g, "'").replace(/\s+/g, ' ')}\``))
  }
  return `${lines.join('\n')}\n`
}

function parseMessages(text) {
  try {
    return JSON.parse(text)
  } catch {
    return []
  }
}

function main() {
  const [sourceFile, outputDir] = process.argv.slice(2)
  const secrets = SECRET_ENV_NAMES.map((name) => process.env[name])
  const raw = fs.existsSync(sourceFile || '') ? fs.readFileSync(sourceFile, 'utf8') : ''
  const redacted = redact(raw, secrets)
  fs.mkdirSync(outputDir, { recursive: true })
  fs.writeFileSync(path.join(outputDir, OUTPUT_NAME), redacted === '' ? '[]' : redacted)
  const messages = parseMessages(redacted)
  const data = buildReportData(messages)
  fs.writeFileSync(path.join(outputDir, DATA_NAME), JSON.stringify(data))
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `reported=${Array.isArray(messages) && messages.length > 0}\nlimit_reached=${data.limitReached}\n`)
  if (process.env.GITHUB_OUTPUT && process.env.REPORT_REVIEWED) fs.appendFileSync(process.env.GITHUB_OUTPUT, `reviewed=${data.reviewed}\n`)
  const summary = `${buildSummary(data.denied)}\n${buildValidationSummary(data.validated)}`
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
  console.log(summary)
}

if (require.main === module) {
  main()
}

module.exports = { redact, deniedCommands, buildSummary, buildReportData, describeDenial, OUTPUT_NAME, DATA_NAME }
