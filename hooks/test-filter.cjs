const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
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
const INTERACTIVE_ARGUMENT = /^(-w|-h|--help|--watch.*|--ui.*|--debug.*|--inspect.*|--headed|watch|dev)$/
const INTERACTIVE_SCRIPT = /:(watch|ui|debug|dev)(:|$)/
const PASSING_LINE = [/^\s*[✓✔√]\s/, /^\s*PASS\s+\S/, /^\s*# Subtest: /]
const TAP_PASS = /^\s*ok \d+\b/
const TAP_KEPT_DIRECTIVE = /# (SKIP|TODO)/i
const GREEN_TAIL = 20
const FORWARDED_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP']
const NOT_A_TEST_COMMAND = 2
const COMMAND_NOT_FOUND = 127
const SIGNAL_EXIT_BASE = 128

function startsWithPackageTest(words) {
  if (!PACKAGE_MANAGERS.includes(words[0])) return false
  const script = words[1] === 'run' ? words[2] : words[1]
  return PACKAGE_TEST_SCRIPT.test(script || '') && !INTERACTIVE_SCRIPT.test(script)
}

function isTestCommand(words) {
  if (!words.every((word) => SAFE_WORD.test(word))) return false
  if (words.some((word) => INTERACTIVE_ARGUMENT.test(word))) return false
  return startsWithPackageTest(words) || RUNNERS.some((runner) => runner.every((part, index) => words[index] === part))
}

const quote = (value) => (SAFE_WORD.test(value) ? value : `'${value}'`)

function rewrittenInput(payload) {
  const input = payload?.tool_input
  const command = input?.command
  if (typeof command !== 'string' || input.run_in_background || !SAFE_COMMAND.test(command)) return null
  if (__filename.includes("'") || !isTestCommand(command.split(/ +/))) return null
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
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput } }))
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
  const omitted = lines.length - GREEN_TAIL
  return [`[filtro de testes: ${omitted} linhas omitidas de uma execução sem falhas]`, ...lines.slice(-GREEN_TAIL)].join('\n')
}

function runFiltered([program, ...args]) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'test-filter-'))
  const log = path.join(folder, 'output.log')
  const descriptor = fs.openSync(log, 'w')
  let finished = false

  const finish = (status) => {
    if (finished) return
    finished = true
    const output = filtered(fs.readFileSync(log, 'utf8'), status === 0)
    fs.closeSync(descriptor)
    fs.rmSync(folder, { recursive: true, force: true })
    if (output) process.stdout.write(`${output}\n`)
    process.exitCode = status
  }

  const child = spawn(program, args, { stdio: ['inherit', descriptor, descriptor] })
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
