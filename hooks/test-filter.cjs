const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync, spawn } = require('node:child_process')
const { stripVTControlCharacters } = require('node:util')

const SAFE_WORD = /^[A-Za-z0-9_./:@=,+-]+$/
const SAFE_COMMAND = /^[A-Za-z0-9_./:@=,+-]+( +[A-Za-z0-9_./:@=,+-]+)*$/
const PACKAGE_MANAGERS = ['npm', 'pnpm', 'yarn']
const PACKAGE_TEST_SCRIPT = /^test(:[A-Za-z0-9_-]+)*$/
const RUNNERS = [
  'npm t',
  'npx vitest',
  'npx jest',
  'npx playwright test',
  'pnpm exec vitest',
  'pnpm exec jest',
  'pnpm exec playwright test',
  'vitest',
  'jest',
  'playwright test',
  'node --test',
  'node ace test',
  'php artisan test',
  'vendor/bin/phpunit',
  'vendor/bin/pest'
].map((runner) => runner.split(' '))
const SAFE_OPTION = /^(--|--run|--coverage|--silent|--bail|--passWithNoTests|--reporter=(default|dot|verbose|spec|tap|list|line))$/
const RELATIVE_ARGUMENT = /^[A-Za-z0-9_.@][A-Za-z0-9_./@:+,-]*$/
const TEST_FILE = /(\.(test|spec)\.[cm]?[jt]sx?|Test\.php)$/
const PARENT_FOLDER = /(^|\/)\.\.(\/|$)/
const INTERACTIVE_SCRIPT = /:(watch|ui|debug|dev)(:|$)/
const PASSING_LINE = [/^\s*[✓✔√]\s/, /^\s*PASS\s+\S/, /^\s*# Subtest: /]
const TAP_PASS = /^\s*ok \d+\b/
const TAP_KEPT_DIRECTIVE = /# (SKIP|TODO)/i
const SUMMARY_LINE = /^\s*(Test Files |Tests[ :]|Test Suites:|Snapshots:|Time:|Duration |OK \(|# (tests|pass|fail|skipped|todo) |ℹ (tests|pass|fail|skipped|todo) |\d+ (passed|failed|flaky|skipped)\b)/
const GREEN_TAIL = 20
const FORBIDDEN_FOLDER = /(^|\/)(node_modules|\.claude)(\/|$)/i
const FORWARDED_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP']
const NOT_A_TEST_COMMAND = 2
const COMMAND_NOT_FOUND = 127
const SIGNAL_EXIT_BASE = 128
const GIT_TIMEOUT_MS = 5000
const EVERY_COMMAND = ['*', 'Bash']
const BASH_RULE = /^Bash\((.*)\)$/
const OPEN_ENDING = /(:\*| \*)$/

function packageTestLength(words) {
  if (!PACKAGE_MANAGERS.includes(words[0])) return 0
  const position = words[1] === 'run' ? 2 : 1
  const script = words[position] || ''
  return PACKAGE_TEST_SCRIPT.test(script) && !INTERACTIVE_SCRIPT.test(script) ? position + 1 : 0
}

function commandLength(words) {
  const runner = RUNNERS.find((parts) => parts.every((part, index) => words[index] === part))
  return runner ? runner.length : packageTestLength(words)
}

function isSafeArgument(word, previous) {
  if (SAFE_OPTION.test(word) || (word === 'run' && previous === 'vitest')) return true
  return RELATIVE_ARGUMENT.test(word) && TEST_FILE.test(word) && !PARENT_FOLDER.test(word) && !FORBIDDEN_FOLDER.test(word)
}

function isTestCommand(words) {
  if (!words.every((word) => SAFE_WORD.test(word))) return false
  const length = commandLength(words)
  return length > 0 && words.every((word, index) => index < length || isSafeArgument(word, words[index - 1]))
}

const quote = (value) => (SAFE_WORD.test(value) ? value : `'${value}'`)

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function ruleMatches(rule, command) {
  if (EVERY_COMMAND.includes(rule)) return true
  const pattern = BASH_RULE.exec(rule)?.[1]
  if (pattern === undefined) return false
  const body = pattern.replace(OPEN_ENDING, '')
  const ending = body === pattern ? '' : '( .*)?'
  return new RegExp(`^${body.split('*').map(literal).join('.*')}${ending}$`).test(command)
}

function restrictingRules(file, required) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT' && !required) return []
    throw error
  }
  const settings = JSON.parse(text)
  const permissions = isPlainObject(settings) ? (settings.permissions ?? {}) : null
  if (!isPlainObject(permissions)) throw new Error(file)
  const rules = [permissions.deny ?? [], permissions.ask ?? []]
  if (!rules.every((list) => Array.isArray(list) && list.every((rule) => typeof rule === 'string'))) throw new Error(file)
  return rules.flat()
}

function mainCheckoutLocalSettings(projectRoot) {
  const options = { cwd: projectRoot, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'ignore'] }
  const commonDir = path.resolve(projectRoot, execFileSync('git', ['rev-parse', '--git-common-dir'], options).trim())
  return path.basename(commonDir) === '.git' ? [path.join(path.dirname(commonDir), '.claude', 'settings.local.json')] : []
}

function isRestrictedByUser(command) {
  const projectFolder = path.resolve(__dirname, '..')
  const userFolder = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')
  const rules = [
    ...restrictingRules(path.join(userFolder, 'settings.json'), false),
    ...restrictingRules(path.join(projectFolder, 'settings.json'), true),
    ...restrictingRules(path.join(projectFolder, 'settings.local.json'), false),
    ...mainCheckoutLocalSettings(path.dirname(projectFolder)).flatMap((file) => restrictingRules(file, false))
  ]
  return rules.some((rule) => ruleMatches(rule, command))
}

function rewrittenInput(payload) {
  const input = payload?.tool_input
  const command = input?.command
  if (typeof command !== 'string' || input.run_in_background || !SAFE_COMMAND.test(command)) return null
  const words = command.split(/ +/)
  if (__filename.includes("'") || !isTestCommand(words) || isRestrictedByUser(words.join(' '))) return null
  return { ...input, command: `node ${quote(__filename)} ${command}` }
}

function answerHook() {
  let updatedInput
  try {
    updatedInput = rewrittenInput(JSON.parse(fs.readFileSync(0, 'utf8')))
  } catch {
    return
  }
  if (!updatedInput) return
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', updatedInput } }))
}

function withoutPassingLines(lines) {
  const kept = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (TAP_PASS.test(line) && !TAP_KEPT_DIRECTIVE.test(line)) {
      if (lines[index + 1]?.trim() === '---') {
        while (index + 1 < lines.length && lines[index + 1].trim() !== '...') index++
        index++
      }
      continue
    }
    if (!PASSING_LINE.some((pattern) => pattern.test(line))) kept.push(line)
  }
  return kept
}

function filtered(output, passed) {
  const lines = withoutPassingLines(stripVTControlCharacters(output).trimEnd().split(/\r?\n/))
  if (!passed || lines.length <= GREEN_TAIL) return lines.join('\n')
  const summary = lines.slice(0, -GREEN_TAIL).filter((line) => SUMMARY_LINE.test(line))
  const omitted = lines.length - GREEN_TAIL - summary.length
  return [`[filtro de testes: ${omitted} linhas omitidas de uma execução sem falhas]`, ...summary, ...lines.slice(-GREEN_TAIL)].join('\n')
}

function openLog() {
  try {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'test-filter-'))
    const file = path.join(folder, 'output.log')
    return { folder, file, descriptor: fs.openSync(file, 'w') }
  } catch {
    return null
  }
}

function runFiltered([program, ...args]) {
  const log = openLog()
  let finished = false

  const finish = (status) => {
    if (finished) return
    finished = true
    process.exitCode = status
    if (!log) return
    const output = filtered(fs.readFileSync(log.file, 'utf8'), status === 0)
    fs.closeSync(log.descriptor)
    fs.rmSync(log.folder, { recursive: true, force: true })
    if (output) process.stdout.write(`${output}\n`)
  }

  const child = spawn(program, args, { stdio: log ? ['inherit', log.descriptor, log.descriptor] : 'inherit' })
  FORWARDED_SIGNALS.forEach((signal) => process.on(signal, () => child.kill(signal)))
  child.on('error', (error) => {
    process.stderr.write(`Não foi possível rodar ${program}: ${error.message}\n`)
    finish(COMMAND_NOT_FOUND)
  })
  child.on('exit', (code, signal) => finish(code ?? SIGNAL_EXIT_BASE + os.constants.signals[signal]))
}

function main(words) {
  if (words[0] === '--hook') return answerHook()
  if (!isTestCommand(words)) {
    process.stderr.write('Este script só roda comandos de teste conhecidos.\n')
    process.exitCode = NOT_A_TEST_COMMAND
    return
  }
  runFiltered(words)
}

main(process.argv.slice(2))
