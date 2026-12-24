const fs = require('node:fs')
const path = require('node:path')
const util = require('node:util')
const { run } = require('node:test')

const MAX_FAILURES = 15
const OUTPUT_BUDGET = 8000
const NAME_LIMIT = 200
const MESSAGE_LIMIT = 500
const VALUE_LIMIT = 200
const STDERR_LIMIT = 4000
const NO_TESTS = 'O arquivo não rodou nenhum teste até o fim: está vazio, só tem testes pulados ou encerrou o processo antes da hora.'

function cut(text, limit) {
  return text.length > limit ? `${text.slice(0, limit)} (cortado)` : text
}

function indented(text) {
  return text.trim().replace(/\n/g, '\n      ')
}

function isInside(directory, file) {
  return file.startsWith(directory + path.sep)
}

function refusalFor(root, testsDir, argument) {
  if (argument.startsWith('-')) return 'opções não são aceitas'
  const file = path.resolve(root, argument)
  if (!fs.existsSync(file)) return 'o arquivo não existe'
  const real = fs.realpathSync(file)
  if (!isInside(testsDir, real)) return 'o arquivo fica fora de tests/'
  if (!real.endsWith('.test.js') || !fs.statSync(real).isFile()) return 'só arquivos .test.js são aceitos'
  return null
}

function allTestFiles(testsDir) {
  if (!fs.existsSync(testsDir)) return []
  return fs.readdirSync(testsDir, { recursive: true })
    .filter((name) => name.endsWith('.test.js'))
    .map((name) => path.join(testsDir, name))
    .filter((file) => !fs.existsSync(file) || !fs.statSync(file).isDirectory())
    .sort()
}

function shownPath(root, file) {
  return path.relative(root, file).split(path.sep).join('/')
}

function errorDetails(error) {
  const cause = error.cause instanceof Object ? error.cause : null
  const message = cause ? cause.message : String(error.cause ?? error.message)
  const details = { message }
  if (cause && ('expected' in cause || 'actual' in cause)) {
    details.expected = util.inspect(cause.expected, { depth: 4, breakLength: 100 })
    details.actual = util.inspect(cause.actual, { depth: 4, breakLength: 100 })
  }
  return details
}

function usefulStderr(text) {
  return text.split('\n').filter((line) => line.trim() && !line.includes('(node:') && !line.includes('at node:')).join('\n')
}

async function execute(files) {
  const totals = { passed: 0, failed: 0, skipped: 0 }
  const failures = []
  const completed = new Set()
  const stderr = new Map()
  const brokenFiles = new Set()
  let runnerSucceeded = true
  for await (const { type, data } of run({ files, concurrency: true })) {
    const isWholeFile = data.name === data.file
    if (type === 'test:stderr' || (type === 'test:diagnostic' && data.message.startsWith('Error:'))) {
      const collected = stderr.get(data.file) ?? ''
      if (collected.length < STDERR_LIMIT) stderr.set(data.file, `${collected}${data.message}\n`)
    } else if (type === 'test:summary') {
      if (!data.file) runnerSucceeded = data.success !== false
      else if (data.counts.tests > data.counts.skipped) completed.add(data.file)
    } else if (type === 'test:pass' && !isWholeFile && data.details.type !== 'suite') {
      if (data.skip !== undefined) totals.skipped += 1
      else totals.passed += 1
    } else if (type === 'test:fail' && data.todo === undefined && data.details.error.failureType !== 'subtestsFailed') {
      if (isWholeFile) brokenFiles.add(data.file)
      failures.push({ name: isWholeFile ? 'arquivo inteiro' : data.name, file: data.file, line: isWholeFile ? null : data.line, wholeFile: isWholeFile, ...errorDetails(data.details.error) })
    }
  }
  for (const failure of failures) {
    const output = failure.wholeFile ? usefulStderr(stderr.get(failure.file) ?? '') : ''
    if (output) failure.message = output
  }
  for (const file of files) {
    if (!completed.has(file) && !brokenFiles.has(file)) failures.push({ name: 'arquivo inteiro', file, line: null, message: NO_TESTS })
  }
  if (!runnerSucceeded && failures.length === 0) failures.push({ name: 'execução', file: null, line: null, message: 'O executor de testes acusou falha sem dizer qual teste.' })
  totals.failed = failures.length
  return { totals, failures }
}

function describeFailure(root, failure, index) {
  const lines = [`${index + 1}. ${cut(failure.name, NAME_LIMIT)}`]
  if (failure.file) lines.push(`   Arquivo: ${shownPath(root, failure.file)}${failure.line ? `:${failure.line}` : ''}`)
  lines.push(`   Mensagem: ${indented(cut(failure.message, MESSAGE_LIMIT))}`)
  if (failure.expected !== undefined) {
    lines.push(`   Esperado: ${indented(cut(failure.expected, VALUE_LIMIT))}`)
    lines.push(`   Obtido: ${indented(cut(failure.actual, VALUE_LIMIT))}`)
  }
  return lines.join('\n')
}

function report(root, fileCount, { totals, failures }) {
  const blocks = [`Testes: ${totals.passed} passaram, ${totals.failed} falharam, ${totals.skipped} pulados, em ${fileCount} arquivos.`]
  let size = blocks[0].length
  for (const [index, failure] of failures.slice(0, MAX_FAILURES).entries()) {
    const block = describeFailure(root, failure, index)
    size += block.length
    if (size > OUTPUT_BUDGET) break
    blocks.push(block)
  }
  const hidden = failures.length - (blocks.length - 1)
  if (hidden > 0) blocks.push(`Mais ${hidden} falhas não mostradas. Rode um arquivo por vez para vê-las.`)
  return blocks.join('\n\n')
}

async function main(args) {
  const root = fs.realpathSync(path.join(__dirname, '..'))
  const testsDir = path.join(root, 'tests')
  const requested = args.length > 0 ? args : allTestFiles(testsDir)
  if (requested.length === 0) {
    console.error('Nenhum arquivo de teste em tests/.')
    return 1
  }
  const brokenLink = args.length === 0 && requested.find((file) => !fs.existsSync(file))
  if (brokenLink) {
    console.error(`Link quebrado: ${shownPath(root, brokenLink)}. Apague o link ou aponte para um arquivo que existe.`)
    return 1
  }
  for (const argument of requested) {
    const refusal = refusalFor(root, testsDir, argument)
    if (refusal) {
      console.error(`Argumento recusado: ${cut(argument, NAME_LIMIT)} (${refusal}). Uso: node scripts/test-failures.js [tests/arquivo.test.js ...]`)
      return 2
    }
  }
  const files = [...new Set(requested.map((argument) => fs.realpathSync(path.resolve(root, argument))))]
  process.chdir(root)
  const result = await execute(files)
  console.log(report(root, files.length, result))
  return result.totals.failed > 0 ? 1 : 0
}

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code
})
