#!/usr/bin/env node
const fs = require('fs')
const path = require('path')
const tty = require('tty')

const root = path.resolve(__dirname, '..')
const args = process.argv.slice(2)

let profile = null
let target = process.cwd()
let check = false
let force = false
let teams = null
let format = null
let testFilter = null
let webGuidance = null
let chromeExtensions = null
let typeRequest = null

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--profile' || args[i] === '-p') profile = args[++i]
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Uso: ai-sync [pasta-do-repositorio] [--profile nome] [--force] [--teams | --no-teams] [--format | --no-format] [--test-filter | --no-test-filter] [--web-guidance | --no-web-guidance] [--chrome-extensions | --no-chrome-extensions] [--type app|package|service]\n     ai-sync --check\n\n--force reinstala também os arquivos em conflito (seus ou editados), sobrescrevendo-os.\n--format instala a regra de padrão de estilo de código e guarda a escolha nas próximas sincronizações; --no-format a desliga e retira a regra, se você não a editou.\n--test-filter instala o gancho que, ao rodar um comando de teste simples, mostra só as falhas e o resumo, e guarda a escolha; com ele, os comandos de teste reconhecidos rodam sem pedir confirmação. --no-test-filter o desliga e retira.\n--no-web-guidance não ativa o plugin de guias de tela nos projetos web, retira o que o kit pôs e guarda a escolha; --web-guidance a desfaz e repõe o que falta.\n--chrome-extensions libera a skill de extensões do Chrome, retirando o bloqueio que o kit pôs, e guarda a escolha; --no-chrome-extensions a desfaz.\n--type escolhe o tipo do repositório (app, package ou service; padrão app) e guarda a escolha; sem ela, o tipo guardado vale, ou o ai-sync o descobre ou pergunta. Sem pergunta em automação (sem terminal ou com a variável CI definida), usa o padrão sem guardá-lo.\n--teams liga o recurso experimental de times de agentes em .claude/settings.local.json (só seu, fora do git); --no-teams o desliga. Sem nenhum dos dois, o ai-sync não mexe nisso.\n\nSem --profile, detecta a stack do projeto e aplica o que vale para qualquer projeto mais o da stack.')
    process.exit(0)
  } else if (args[i] === '--check') check = true
  else if (args[i] === '--teams') teams = true
  else if (args[i] === '--no-teams') teams = false
  else if (args[i] === '--format') format = true
  else if (args[i] === '--no-format') format = false
  else if (args[i] === '--test-filter') testFilter = true
  else if (args[i] === '--no-test-filter') testFilter = false
  else if (args[i] === '--web-guidance') webGuidance = true
  else if (args[i] === '--no-web-guidance') webGuidance = false
  else if (args[i] === '--chrome-extensions') chromeExtensions = true
  else if (args[i] === '--no-chrome-extensions') chromeExtensions = false
  else if (args[i] === '--force') force = true
  else if (args[i] === '--type') typeRequest = { value: args[i + 1]?.startsWith('-') ? undefined : args[++i] }
  else target = path.resolve(args[i])
}

const GITHUB_DIR = '.github/'

function isInsideGithubDir(destination) {
  if (typeof destination !== 'string' || path.isAbsolute(destination) || destination.split(/[\\/]/).includes('..')) return false
  const normalized = path.posix.normalize(destination.replace(/\\/g, '/'))
  return normalized.startsWith(GITHUB_DIR) && normalized.length > GITHUB_DIR.length
}

function normalizedGithubTarget(destination) {
  return path.posix.normalize(destination.replace(/\\/g, '/'))
}

function isFolderSource(item) {
  const source = item.path && path.join(root, item.path)
  return Boolean(source) && fs.existsSync(source) && fs.statSync(source).isDirectory()
}

function alternativesErrors(name, item) {
  const prefix = `github/${name}: "alternatives"`
  const { alternatives } = item
  if (isFolderSource(item)) return [`${prefix} só vale em item de arquivo único`]
  if (!Array.isArray(alternatives) || alternatives.length === 0 || alternatives.some((entry) => typeof entry !== 'string' || entry === '')) {
    return [`${prefix} deve ser uma lista de caminhos`]
  }
  const errors = []
  for (const entry of alternatives) {
    if (path.isAbsolute(entry) || path.win32.isAbsolute(entry)) errors.push(`${prefix} tem caminho absoluto (${entry})`)
    else if (entry.split(/[\\/]/).includes('..')) errors.push(`${prefix} tem caminho que sai da pasta do repositório (${entry})`)
    else if (path.posix.normalize(entry.replace(/\\/g, '/')).startsWith(GITHUB_DIR)) errors.push(`${prefix} não pode ter caminho dentro de ${GITHUB_DIR} (${entry})`)
  }
  return errors
}

function githubTargetErrors(items) {
  const errors = []
  const seen = new Set()
  const owners = new Map()
  for (const [name, item] of Object.entries(items)) {
    if (item.alternatives !== undefined) errors.push(...alternativesErrors(name, item))
    if (!item.target) {
      errors.push(`github/${name}: falta "target"`)
      continue
    }
    if (!isInsideGithubDir(item.target)) {
      errors.push(`github/${name}: "target" deve ficar dentro de ${GITHUB_DIR}`)
      continue
    }
    const normalized = normalizedGithubTarget(item.target)
    if (seen.has(normalized)) errors.push(`github/${name}: "target" repetido (${normalized})`)
    const overlapped = [...owners].find(([other]) => normalized.startsWith(`${other}/`) || other.startsWith(`${normalized}/`))
    if (overlapped) errors.push(`github/${name}: "target" sobrepõe github/${overlapped[1]}`)
    seen.add(normalized)
    owners.set(normalized, name)
  }
  return errors
}

const TYPE_GROUPS = ['agents', 'rules', 'skills']
const TYPE_DETECT_KEYS = ['publishable']

function typeErrors(types, stackNames) {
  const errors = []
  const defaults = Object.values(types).filter((type) => type.default === true)
  if (defaults.length !== 1) errors.push('types: é preciso ter exatamente um tipo padrão ("default": true)')
  for (const [name, type] of Object.entries(types)) {
    if (!type.description) errors.push(`types/${name}: falta "description"`)
    if (stackNames.includes(name)) errors.push(`types/${name}: já existe uma stack com esse nome`)
    for (const key of Object.keys(type.detect || {})) {
      if (!TYPE_DETECT_KEYS.includes(key)) errors.push(`types/${name}: chave desconhecida em "detect": ${key}`)
    }
  }
  return errors
}

function appliesError(group, name, applied, stackNames, typeNames) {
  if (applied === 'all' || stackNames.includes(applied)) return null
  if (!typeNames.includes(applied)) {
    return `${group}/${name}: ${typeNames.length ? `"${applied}" não está em "stacks" nem em "types"` : `stack "${applied}" não está em "stacks"`}`
  }
  if (TYPE_GROUPS.includes(group)) return null
  return `${group}/${name}: só agentes, regras e skills podem ser ligados a um tipo ("${applied}")`
}

function runCheck() {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json'), 'utf8'))
  const groups = ['agents', 'rules', 'skills', 'settings', 'github', 'hooks']
  const knownStacks = Object.keys(catalog.stacks || {})
  const knownTypes = Object.keys(catalog.types || {})
  const errors = catalog.types ? typeErrors(catalog.types, knownStacks) : []
  const warnings = []

  for (const group of groups) {
    for (const [name, item] of Object.entries(catalog[group] || {})) {
      if (!fs.existsSync(path.join(root, item.path))) errors.push(`${group}/${name}: ${item.path} não existe`)
      if (!Array.isArray(item.applies) || item.applies.length === 0) errors.push(`${group}/${name}: falta "applies"`)
      for (const applied of item.applies || []) {
        const error = appliesError(group, name, applied, knownStacks, knownTypes)
        if (error) errors.push(error)
      }
      if (!item.description) errors.push(`${group}/${name}: falta "description"`)
    }
    if (group === 'github') errors.push(...githubTargetErrors(catalog.github || {}))
    const dir = path.join(root, group)
    if (fs.existsSync(dir)) {
      const registered = new Set(Object.values(catalog[group] || {}).map((i) => path.normalize(i.path)))
      for (const file of fs.readdirSync(dir)) {
        if (!registered.has(path.join(group, file))) warnings.push(`${group}/${file} não está no catalog.json`)
      }
    }
  }

  const profilesDir = path.join(root, 'profiles')
  for (const file of fs.readdirSync(profilesDir)) {
    const profileConfig = JSON.parse(fs.readFileSync(path.join(profilesDir, file), 'utf8'))
    for (const group of groups) {
      for (const name of profileConfig[group] || []) {
        if (!(catalog[group] || {})[name]) errors.push(`perfil ${file}: ${group}/${name} não está no catalog.json`)
      }
    }
  }

  warnings.forEach((w) => console.warn(`aviso: ${w}`))
  errors.forEach((e) => console.error(`erro: ${e}`))
  if (errors.length > 0) process.exit(1)
  console.log('Catálogo e perfis consistentes')
  process.exit(0)
}

if (check) runCheck()

if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
  console.error(`Pasta não encontrada: ${target}`)
  process.exit(1)
}

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json'), 'utf8'))
const fileGroups = ['agents', 'rules', 'skills', 'github', 'hooks']
const groups = [...fileGroups, 'settings']
const ignoredDirs = new Set(['node_modules', 'vendor', 'dist', 'build', 'coverage'])
const types = catalog.types || {}
const typeNames = Object.keys(types)
const acceptedTypes = typeNames.join(', ') || 'nenhum'

function refuseUnknownType() {
  if (typeRequest === null || typeNames.includes(typeRequest.value)) return
  const problem = typeRequest.value === undefined ? 'Falta o tipo depois de --type.' : `Tipo "${typeRequest.value}" não é aceito.`
  console.error(`${problem} Tipos aceitos: ${acceptedTypes}.`)
  process.exit(1)
}

refuseUnknownType()

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return {}
  }
}

function projectDependencies() {
  const dirs = [target]
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory() && !entry.name.startsWith('.') && !ignoredDirs.has(entry.name)) {
      dirs.push(path.join(target, entry.name))
    }
  }
  const found = new Set()
  for (const dir of dirs) {
    const pkg = readJson(path.join(dir, 'package.json'))
    const composer = readJson(path.join(dir, 'composer.json'))
    for (const key of ['dependencies', 'devDependencies']) Object.keys(pkg[key] || {}).forEach((d) => found.add(d))
    for (const key of ['require', 'require-dev']) Object.keys(composer[key] || {}).forEach((d) => found.add(d))
  }
  return found
}

function stacksWithContent() {
  const stacks = new Set()
  for (const group of groups) {
    for (const item of Object.values(catalog[group] || {})) {
      item.applies.filter((a) => a !== 'all').forEach((a) => stacks.add(a))
    }
  }
  return stacks
}

function detectStacks() {
  const dependencies = projectDependencies()
  const available = stacksWithContent()
  return Object.entries(catalog.stacks || {})
    .filter(([name]) => available.has(name))
    .filter(([, stack]) => (stack.detect?.dependencies || []).some((d) => dependencies.has(d)))
    .map(([name]) => name)
}

const PUBLISH_SIGNALS = ['publishConfig', 'files', 'bin', 'exports']

const PNPM_PACKAGES_KEY = /^(["']?)packages\1[ \t]*:/m
const PNPM_FLOW_MAPPING = /^[ \t]*\{/m

function pnpmListsPackages() {
  const file = path.join(target, 'pnpm-workspace.yaml')
  if (!fs.existsSync(file)) return false
  try {
    const content = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    return PNPM_PACKAGES_KEY.test(content) || PNPM_FLOW_MAPPING.test(content)
  } catch {
    return true
  }
}

function declaresSeveralPackages(pkg) {
  return pkg.workspaces !== undefined || pnpmListsPackages()
}

function isPublishablePackage() {
  const pkg = readJson(path.join(target, 'package.json')) || {}
  const isPublic = Boolean(pkg.name && pkg.version) && pkg.private !== true
  return isPublic && PUBLISH_SIGNALS.some((signal) => pkg[signal] !== undefined) && !declaresSeveralPackages(pkg)
}

function discoverType() {
  return typeNames.find((name) => types[name].detect?.publishable === true && isPublishablePackage())
}

const STDIN = 0
const STDOUT = 1
const NEWLINE = 10
const BUSY_INPUT_WAIT_MS = 20
const CI_OFF_VALUES = ['', '0', 'false']

function isRunningInCi() {
  return !CI_OFF_VALUES.includes(process.env.CI || '')
}

function hasPersonAtTerminal() {
  return tty.isatty(STDIN) && tty.isatty(STDOUT) && !isRunningInCi()
}

function readInputByte(byte) {
  const pause = new Int32Array(new SharedArrayBuffer(4))
  for (;;) {
    try {
      return fs.readSync(STDIN, byte, 0, 1, null)
    } catch (error) {
      if (error.code !== 'EAGAIN') return 0
      Atomics.wait(pause, 0, 0, BUSY_INPUT_WAIT_MS)
    }
  }
}

function readInputLine() {
  const bytes = []
  const byte = Buffer.alloc(1)
  while (readInputByte(byte) === 1) {
    if (byte[0] === NEWLINE) return Buffer.from(bytes).toString('utf8')
    bytes.push(byte[0])
  }
  return bytes.length > 0 ? Buffer.from(bytes).toString('utf8') : null
}

function askType(fallback) {
  for (;;) {
    fs.writeSync(STDOUT, `Qual é o tipo deste repositório? (${acceptedTypes}) [${fallback}]: `)
    const line = readInputLine()
    if (line === null) {
      fs.writeSync(STDOUT, '\n')
      return null
    }
    const answer = line.trim() || fallback
    if (typeNames.includes(answer)) return answer
    fs.writeSync(STDOUT, `Tipo "${answer}" não é aceito. Tipos aceitos: ${acceptedTypes}.\n`)
  }
}

function decideType(storedType) {
  if (typeNames.length === 0) return null
  if (typeRequest) return { name: typeRequest.value, origin: 'informado', saved: true }
  if (typeNames.includes(storedType)) return { name: storedType, origin: 'guardado', saved: true }
  const discovered = discoverType()
  if (discovered) return { name: discovered, origin: 'descoberto', saved: true }
  const fallback = typeNames.find((name) => types[name].default === true)
  if (!hasPersonAtTerminal()) return { name: fallback, origin: 'padrão, sem pergunta em automação', saved: false }
  const answered = askType(fallback)
  if (answered) return { name: answered, origin: 'respondido', saved: true }
  return { name: fallback, origin: 'padrão, sem resposta', saved: false }
}

function belongsToAnotherType(item, current) {
  return Boolean(item) && item.applies.every((applied) => typeNames.includes(applied)) && !item.applies.includes(current)
}

function withoutOtherTypes(base, current) {
  const result = { ...base }
  for (const group of groups) {
    result[group] = (base[group] || []).filter((name) => !belongsToAnotherType(catalog[group]?.[name], current))
  }
  return result
}

function addsContent(name) {
  return groups.some((group) => Object.values(catalog[group] || {}).some((item) => !item.applies.includes('all') && item.applies.includes(name)))
}

const FORMAT_STACK = 'format'
const TEST_FILTER_STACK = 'test-filter'
const WEB_STACK = 'web'
const WEB_SETTINGS = 'web-guidance'
const WEB_PREFIX = 'webGuidance.'
const MWG_CONFIG = '.mwgrc'
const MARKETPLACE_KEYS = ['extraKnownMarketplaces', 'additionalMarketplaces']
const TEST_FILTER_SCRIPT = '.claude/hooks/test-filter.cjs'

const isWebItem = (group, name) => Boolean(catalog[group]?.[name]?.applies.includes(WEB_STACK))

const hasWebItems = (chosen) => groups.some((group) => (chosen[group] || []).some((name) => isWebItem(group, name)))

function withoutWebItems(base) {
  const result = { ...base }
  for (const group of groups) result[group] = (base[group] || []).filter((name) => !isWebItem(group, name))
  return result
}

function autoConfig(stacks) {
  const result = {}
  for (const group of groups) {
    result[group] = Object.entries(catalog[group] || {})
      .filter(([, item]) => item.applies.includes('all') || item.applies.some((a) => stacks.includes(a)))
      .map(([name]) => name)
  }
  return result
}

function withStackItems(base, stack) {
  const result = { ...base }
  for (const group of groups) {
    const names = Object.entries(catalog[group] || {})
      .filter(([, item]) => item.applies.includes(stack))
      .map(([name]) => name)
    result[group] = [...new Set([...(base[group] || []), ...names])]
  }
  return result
}

const manifestFile = path.join(target, '.claude', 'claude-kit.lock.json')
const legacyManifestFile = path.join(target, '.claude', 'claude-core.lock.json')
const previousManifestFile = fs.existsSync(manifestFile) ? manifestFile : legacyManifestFile

function legacyManifestIsReadable() {
  try {
    const parsed = JSON.parse(fs.readFileSync(legacyManifestFile, 'utf8'))
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
  } catch {
    return false
  }
}

if (previousManifestFile === legacyManifestFile && fs.existsSync(legacyManifestFile) && !legacyManifestIsReadable()) {
  console.error('O registro antigo (.claude/claude-core.lock.json) não pôde ser lido. Corrija ou remova esse arquivo e rode de novo; nada foi copiado.')
  process.exit(1)
}
const manifestPath = path.join(target, '.claude', 'claude-kit.lock.json')
const legacyManifestPath = path.join(target, '.claude', 'claude-core.lock.json')
const storedManifest = readJson(fs.existsSync(manifestPath) ? manifestPath : legacyManifestPath)
const formatWasOn = storedManifest.options?.format === true
const formatOn = format === null ? formatWasOn : format
const testFilterWasOn = storedManifest.options?.testFilter === true
const testFilterOn = testFilter === null ? testFilterWasOn : testFilter
const webGuidanceOn = webGuidance === null ? storedManifest.options?.webGuidance !== false : webGuidance
const chromeExtensionsOn = chromeExtensions === null ? storedManifest.options?.chromeExtensions === true : chromeExtensions
const optionStacks = [...(formatOn ? [FORMAT_STACK] : []), ...(testFilterOn ? [TEST_FILTER_STACK] : [])]

const profileFile = profile ? path.join(root, 'profiles', `${profile}.json`) : null
if (profile && !fs.existsSync(profileFile)) {
  const available = fs.readdirSync(path.join(root, 'profiles')).map((f) => f.replace('.json', ''))
  console.error(`Perfil "${profile}" não existe. Disponíveis: ${available.join(', ')}`)
  process.exit(1)
}

const storedType = storedManifest.options?.type
const repoType = decideType(storedType)
const activeNames = [...optionStacks, ...(repoType ? [repoType.name] : [])]

let config
let detected = []
if (profile) {
  config = JSON.parse(fs.readFileSync(profileFile, 'utf8'))
  config = activeNames.reduce(withStackItems, config)
  if (repoType) config = withoutOtherTypes(config, repoType.name)
} else {
  detected = detectStacks()
  config = autoConfig([...detected, ...activeNames])
}
const projectHasScreens = hasWebItems(config)
if (!webGuidanceOn) config = withoutWebItems(config)

const crypto = require('crypto')
const os = require('os')

const previousManifest = fs.existsSync(previousManifestFile) ? readJson(previousManifestFile) : {}
const coreVersion = readJson(path.join(root, 'package.json')).version || '0.0.0'
const previous = previousManifest.files || {}
const manifest = {}
const report = { created: [], updated: [], overwritten: [], removed: [], adopted: [], kept: [], warnings: [] }
const settingsReport = { created: false, added: [], removed: [], suggested: [], broken: false }
const previousSettings = new Set(previousManifest.settings?.applied || [])
const appliedSettings = new Set(previousSettings)
const manifestWasRecreated = !fs.existsSync(manifestFile) && !fs.existsSync(legacyManifestFile)

if (repoType && storedType !== undefined && !typeNames.includes(storedType)) {
  report.warnings.push(`.claude/claude-kit.lock.json: o tipo guardado "${storedType}" não é mais aceito; usei ${repoType.name}.`)
}

const hashOf = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')

const MARKDOWN_BOLD_UNDERSCORE = /(^|[^\p{L}\p{M}\p{N}_])__(?=\S)(.+?)(?<=\S)__(?![\p{L}\p{M}\p{N}_])/gu
const MARKDOWN_EMPHASIS_UNDERSCORE = /(^|[^\p{L}\p{M}\p{N}_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\p{L}\p{M}\p{N}_])/gu
const MARKDOWN_BULLET = /^(\s*)[*+]\s/
const TABLE_SEPARATOR_CELL = /^(:?)-+(:?)$/
const MARKDOWN_QUOTE_PREFIX = /^(?: {0,3}> ?)*/
const MARKDOWN_FENCE_OPEN = /^(`{3,}|~{3,})(.*)$/
const MARKDOWN_FENCE_CLOSE = /^(`{3,}|~{3,})$/
const MARKDOWN_LIST_ITEM = /^([-*+]|\d{1,9}[.)])([ \t]+|$)/
const MARKDOWN_OWN_BLOCK = /^(#|\||<)/
const MARKDOWN_BLOCK_START = /^(#|```|~~~|<|---|\*\*\*|___)/
const MARKDOWN_PARAGRAPH_BREAKER = /^([-*+]|1[.)])$/
const MARKDOWN_HTML_CODE = /<(pre|code|script|style|textarea)\b/i
const FRONTMATTER_EDGE = '---'
const TAB_STOP = 4
const CODE_INDENT = 4
const MAX_FENCE_INDENT = 3
const CODE_MARK = '\uE000'
const CODE_PLACEHOLDER = /\uE000(\d+)\uE000/g

function normalizeTableLine(line) {
  const cells = line.trim().split('|').map((cell) => cell.trim())
  const isSeparator = cells.every((cell) => cell === '' || TABLE_SEPARATOR_CELL.test(cell))
  return cells.map((cell) => (isSeparator && cell !== '' ? cell.replace(TABLE_SEPARATOR_CELL, '$1---$2') : cell)).join('|')
}

function normalizeMarkdownLine(line) {
  if (line.trim().startsWith('|')) return normalizeTableLine(line)
  return line
    .replace(MARKDOWN_BULLET, '$1- ')
    .replace(MARKDOWN_BOLD_UNDERSCORE, '$1**$2**')
    .replace(MARKDOWN_EMPHASIS_UNDERSCORE, '$1*$2*')
}

function indentWidth(line) {
  let width = 0
  for (const char of line) {
    if (char === ' ') width += 1
    else if (char === '\t') width += TAB_STOP - (width % TAB_STOP)
    else break
  }
  return width
}

function splitQuote(line) {
  const prefix = MARKDOWN_QUOTE_PREFIX.exec(line)[0]
  return { depth: prefix.split('>').length - 1, rest: line.slice(prefix.length) }
}

function closesFence(fence, { depth, rest }) {
  const match = MARKDOWN_FENCE_CLOSE.exec(rest.trim())
  return Boolean(match) && depth === fence.depth && match[1][0] === fence.marker[0] && match[1].length >= fence.marker.length && indentWidth(rest) <= fence.column + MAX_FENCE_INDENT
}

function leavesFenceContainer(fence, { depth, rest }) {
  if (depth < fence.depth) return true
  return rest.trim() !== '' && indentWidth(rest) < fence.container
}

function openedFence(content, column, container, depth) {
  const match = MARKDOWN_FENCE_OPEN.exec(content)
  if (!match || (match[1][0] === '`' && match[2].includes('`'))) return null
  return { marker: match[1], column, container, depth }
}

function frontmatterLength(source) {
  if (source[0] !== FRONTMATTER_EDGE) return 0
  return source.indexOf(FRONTMATTER_EDGE, 1) + 1
}

function classifyMarkdown(source) {
  const header = frontmatterLength(source)
  const classified = source.slice(0, header).map((text) => ({ text, code: true }))
  let fence = null
  let columns = []
  let depth = 0
  let afterBlank = true
  for (const text of source.slice(header)) {
    const quote = splitQuote(text)
    if (fence) {
      if (!leavesFenceContainer(fence, quote)) {
        classified.push({ text, code: true })
        if (closesFence(fence, quote)) fence = null
        continue
      }
      fence = null
    }
    if (quote.depth !== depth) columns = []
    depth = quote.depth
    if (quote.rest.trim() === '') {
      classified.push({ text, code: false, blank: true })
      afterBlank = true
      continue
    }
    const indent = indentWidth(quote.rest)
    const trimmed = quote.rest.trimStart()
    const found = MARKDOWN_LIST_ITEM.exec(trimmed)
    const marker = found && (afterBlank || columns.length > 0 || MARKDOWN_PARAGRAPH_BREAKER.test(found[1])) ? found : null
    if (marker || afterBlank || MARKDOWN_BLOCK_START.test(trimmed)) columns = columns.filter((column) => column <= indent)
    const container = columns.length ? columns[columns.length - 1] : 0
    afterBlank = false
    if (indent - container >= CODE_INDENT) {
      classified.push({ text, code: true })
      continue
    }
    let content = trimmed
    let column = indent
    let inside = container
    let deepItem = false
    if (marker) {
      const spaces = marker[2].length
      deepItem = spaces > CODE_INDENT
      column = indent + marker[1].length + (deepItem ? 1 : spaces)
      inside = column
      columns.push(column)
      content = content.slice(marker[0].length)
    }
    fence = openedFence(content, column, inside, depth)
    const startsBlock = Boolean(marker) || MARKDOWN_OWN_BLOCK.test(content)
    classified.push({ text, code: deepItem || Boolean(fence), startsBlock, depth })
  }
  return classified
}

function maskCodeSpans(block) {
  if (block.includes(CODE_MARK)) return null
  const spans = []
  let masked = ''
  let position = 0
  const mask = (length) => {
    masked += `${CODE_MARK}${spans.length}${CODE_MARK}`
    spans.push(block.slice(position, position + length))
    position += length
  }
  while (position < block.length) {
    if (block[position] === '\\' && position + 1 < block.length) {
      mask(2)
      continue
    }
    if (block[position] !== '`') {
      masked += block[position]
      position += 1
      continue
    }
    const run = /^`+/.exec(block.slice(position))[0]
    const closing = new RegExp(`(?<!\`)${run}(?!\`)`).exec(block.slice(position + run.length))
    if (!closing) return null
    mask(run.length + closing.index + run.length)
  }
  return { masked, spans }
}

function normalizeBlock(block) {
  const code = maskCodeSpans(block)
  if (!code) return { text: block, html: MARKDOWN_HTML_CODE.test(block) }
  if (MARKDOWN_HTML_CODE.test(code.masked)) return { text: block, html: true }
  const normalized = code.masked.split('\n').map(normalizeMarkdownLine).join('\n')
  return { text: normalized.replace(CODE_PLACEHOLDER, (placeholder, index) => code.spans[Number(index)]) }
}

function normalizeMarkdown(text) {
  const output = []
  let block = []
  let depth = 0
  let htmlCode = false
  const flush = () => {
    if (!block.length) return
    const source = block.join('\n')
    const result = htmlCode ? { text: source } : normalizeBlock(source)
    htmlCode = htmlCode || Boolean(result.html)
    output.push(result.text)
    block = []
  }
  for (const line of classifyMarkdown(text.split('\n'))) {
    if (line.code || line.blank) {
      flush()
      output.push(line.text)
      continue
    }
    if (line.startsBlock || line.depth !== depth) flush()
    depth = line.depth
    block.push(line.text)
  }
  flush()
  return output.join('\n')
}

function normalizeText(text, markdown) {
  const unified = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const prepared = markdown ? normalizeMarkdown(unified) : unified
  return prepared.replace(/\s+/g, ' ').trim()
}

const normalizedHashOf = (file) =>
  crypto
    .createHash('sha256')
    .update(normalizeText(fs.readFileSync(file, 'utf8'), path.extname(file).toLowerCase() === '.md'))
    .digest('hex')

const entryOf = (hash, normalizedHash, version) => ({ hash, normalizedHash, version })

function listFiles(abs) {
  if (!fs.statSync(abs).isDirectory()) return ['']
  const out = []
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.isDirectory()) listFiles(path.join(abs, entry.name)).forEach((f) => out.push(path.join(entry.name, f)))
    else out.push(entry.name)
  }
  return out
}

function destinationOf(group, item, rel) {
  if (group === 'github') return path.join(item.target, rel)
  return path.join('.claude', group, path.basename(item.path), rel)
}

function refuseInvalidGithubTargets() {
  const chosen = Object.fromEntries((config.github || []).filter((name) => catalog.github?.[name]).map((name) => [name, catalog.github[name]]))
  const errors = githubTargetErrors(chosen)
  if (errors.length === 0) return
  errors.forEach((error) => console.error(`erro: ${error}`))
  console.error('O catálogo tem problemas nos itens do GitHub; nada foi copiado. Rode ai-sync --check para ver os problemas.')
  process.exit(1)
}

const projectAlternatives = new Map()

function desiredFiles() {
  refuseInvalidGithubTargets()
  const desired = new Map()
  for (const group of fileGroups) {
    const items = catalog[group] || {}
    for (const name of config[group] || []) {
      const item = items[name]
      if (!item || !fs.existsSync(path.join(root, item.path))) {
        console.error(`${group}/${name} não está registrado no catalog.json ou não existe`)
        process.exit(1)
      }
      if (group === 'github' && !isInsideGithubDir(item.target)) {
        console.error(`${group}/${name}: "target" deve ficar dentro de ${GITHUB_DIR}`)
        process.exit(1)
      }
      const source = path.join(root, item.path)
      for (const rel of listFiles(source)) {
        const from = rel === '' ? source : path.join(source, rel)
        const to = destinationOf(group, item, rel)
        desired.set(to, from)
        if (group === 'github' && rel === '' && Array.isArray(item.alternatives)) projectAlternatives.set(to, item.alternatives)
      }
    }
  }
  return desired
}

const MANAGED_PREFIXES = ['.claude/agents/', '.claude/rules/', '.claude/skills/', '.claude/hooks/', GITHUB_DIR]

function isManagedPath(rel) {
  if (typeof rel !== 'string' || rel.includes('\\') || path.isAbsolute(rel) || path.win32.isAbsolute(rel) || rel.split('/').includes('..')) return false
  const normalized = path.posix.normalize(rel)
  return normalized === rel && MANAGED_PREFIXES.some((prefix) => normalized.startsWith(prefix) && normalized.length > prefix.length)
}

const syncedRoot = fs.realpathSync(target)

function isInsideSyncedRoot(real) {
  return real === syncedRoot || real.startsWith(`${syncedRoot}${path.sep}`)
}

function leavesSyncedRoot(rel) {
  let current = target
  for (const segment of rel.split(path.sep)) {
    current = path.join(current, segment)
    let stat
    try {
      stat = fs.lstatSync(current)
    } catch (error) {
      return error.code !== 'ENOENT' && error.code !== 'ENOTDIR'
    }
    if (!stat.isSymbolicLink()) continue
    try {
      if (!isInsideSyncedRoot(fs.realpathSync(current))) return true
    } catch {
      return true
    }
  }
  return false
}

const LINK_WARNING = 'o caminho passa por um link simbólico que leva para fora desta pasta ou está quebrado'

function refuseClaudeFolderLinks() {
  if (!leavesSyncedRoot('.claude') && !leavesSyncedRoot(path.join('.claude', 'claude-kit.lock.json'))) return
  console.error('A pasta .claude (ou o registro .claude/claude-kit.lock.json) é um link simbólico que leva para fora desta pasta ou está quebrado; o claude-kit não grava através dele. Troque-o por uma pasta comum, ou por um link para dentro desta pasta, e rode de novo. Nada foi copiado.')
  process.exit(1)
}

function pruneEmptyDirs(file) {
  let dir = path.dirname(file)
  const stop = path.join(target, path.relative(target, file).split(path.sep)[0])
  while (dir.startsWith(stop) && dir !== stop && fs.existsSync(dir) && !fs.lstatSync(dir).isSymbolicLink() && fs.readdirSync(dir).length === 0) {
    fs.rmdirSync(dir)
    dir = path.dirname(dir)
  }
}

function catalogDestinations() {
  const known = new Set()
  for (const group of fileGroups) {
    for (const item of Object.values(catalog[group] || {})) {
      if (!item || !fs.existsSync(path.join(root, item.path))) continue
      if (group === 'github' && !isInsideGithubDir(item.target)) continue
      for (const rel of listFiles(path.join(root, item.path))) known.add(destinationOf(group, item, rel))
    }
  }
  return known
}

const sameIgnoringCase = (first, second) => first.toLowerCase() === second.toLowerCase()

function namesIn(dir) {
  try {
    return fs.readdirSync(path.join(target, dir))
  } catch {
    return []
  }
}

function isDirectory(rel) {
  try {
    return fs.statSync(path.join(target, rel)).isDirectory()
  } catch {
    return false
  }
}

function isFileInPlaceOfFolder(rel) {
  return fs.existsSync(path.join(target, rel)) && !isDirectory(rel) && !leavesSyncedRoot(rel)
}

function isFolderInPlaceOfFile(rel) {
  return isDirectory(rel) && !leavesSyncedRoot(rel)
}

const MAX_LINK_HOPS = 40

const splitPath = (value) => value.split(/[\\/]/).filter((segment) => segment !== '' && segment !== '.')

function readLinkAt(entry) {
  try {
    return fs.lstatSync(entry).isSymbolicLink() ? fs.readlinkSync(entry) : null
  } catch {
    return null
  }
}

function traceLinks(rel) {
  const own = []
  const visited = []
  const pending = splitPath(rel).map((name) => ({ name, isOwn: true }))
  let current = syncedRoot
  let hops = 0
  while (pending.length > 0 && hops <= MAX_LINK_HOPS) {
    const { name, isOwn } = pending.shift()
    if (name === '..') {
      current = path.dirname(current)
      continue
    }
    const step = { dir: current, name }
    visited.push(step)
    if (isOwn) own.push(step)
    const entry = path.join(current, name)
    const link = readLinkAt(entry)
    if (link === null) {
      current = entry
      continue
    }
    hops++
    const { root: linkRoot } = path.parse(link)
    if (linkRoot) current = linkRoot
    pending.unshift(...splitPath(link.slice(linkRoot.length)).map((segment) => ({ name: segment, isOwn: false })))
  }
  return { own, visited, real: current }
}

function linksToTwin(rel) {
  const { own, visited } = traceLinks(rel)
  return visited.some((step) => own.some((kit) => step.dir === kit.dir && step.name !== kit.name && sameIgnoringCase(step.name, kit.name)))
}

function linkedDestination(rel) {
  const { real } = traceLinks(rel)
  return real === path.join(syncedRoot, rel) ? null : real
}

function matchesRecord(record, hash, normalizedHash) {
  return record.hash === hash || (Boolean(record.normalizedHash) && record.normalizedHash === normalizedHash)
}

function deliveredDestinations(desired) {
  const delivered = [...desired.keys()].map((rel) => ({ rel, real: traceLinks(rel).real }))
  const isOwner = ({ rel, real }) => real === path.join(syncedRoot, rel)
  const followers = new Set(
    delivered
      .filter((entry) => !isOwner(entry))
      .filter(({ rel, real }) => delivered.some((other) => other.real === real && (isOwner(other) || other.rel < rel)))
      .map(({ rel }) => rel)
  )
  return {
    followers,
    hasOwner: (real) => delivered.some((other) => other.real === real && isOwner(other)),
    reaching: (real) => delivered.filter((other) => other.real === real)
  }
}

function previousRecordsReaching(real, except) {
  return Object.keys(previous)
    .filter((rel) => rel !== except && isManagedPath(rel) && traceLinks(rel).real === real)
    .map((rel) => previous[rel])
}

const NOT_DELIVERED = 'que não é um arquivo que o claude-kit entrega'

function resolveOnDisk(rel) {
  const segments = rel.split('/').flatMap((segment) => segment.split(path.sep))
  const keptAsIs = segments[0] === '.claude' ? 1 : 0
  let actual = segments.slice(0, keptAsIs).join(path.sep)
  const twinFolders = []
  for (let index = keptAsIs; index < segments.length; index++) {
    const expected = segments[index]
    const names = namesIn(actual || '.')
    const exact = names.includes(expected)
    const others = names.filter((name) => name !== expected && sameIgnoringCase(name, expected))
    const paths = others.map((name) => path.join(actual, name))
    const expectedPath = path.join(actual, expected)
    const isFile = index === segments.length - 1
    if (!isFile) {
      if (!exact && others.length > 0) return { blocked: 'folder', found: paths, expected: expectedPath }
      if (others.length > 0) twinFolders.push({ found: paths, expected: expectedPath })
      if (exact && isFileInPlaceOfFolder(expectedPath)) return { blocked: 'folder', found: [expectedPath], expected: expectedPath, twinFolders }
      actual = expectedPath
      continue
    }
    if (exact && isFolderInPlaceOfFile(expectedPath)) return { blocked: 'directory', found: [expectedPath], expected: expectedPath, twins: paths, twinFolders }
    if (exact || others.length === 0) return { actual: expectedPath, twins: exact ? paths : [], twinFolders }
    if (others.length > 1) return { blocked: 'many', found: paths, expected: expectedPath, twinFolders }
    if (isDirectory(paths[0])) return { blocked: 'directory', found: paths, expected: expectedPath, twinFolders }
    return { actual: paths[0], twins: [], twinFolders }
  }
}

const warnedOnce = new Set()

function warnOnce(warning) {
  if (warnedOnce.has(warning)) return
  warnedOnce.add(warning)
  report.warnings.push(warning)
}

function warnAboutTwins(rel, { twins = [], twinFolders = [] }) {
  twinFolders.forEach(({ found, expected }) => warnOnce(`${[expected, ...found].join(' e ')}: há duas pastas que só diferem em maiúsculas; a do claude-kit é ${expected}. Fique com uma só.`))
  if (twins.length > 0) warnOnce(`${[rel, ...twins].join(' e ')}: há dois arquivos que só diferem em maiúsculas; o do claude-kit é ${rel}. Fique com um só.`)
}

function reportBlocked(rel, { blocked, found, expected }) {
  if (blocked === 'folder') {
    if (found.some(leavesSyncedRoot)) {
      warnOnce(`${found.join(' e ')} (no claude-kit: ${expected}): ${LINK_WARNING}; não mexi nele.`)
      return
    }
    if (!found.every(isDirectory)) {
      warnOnce(`${found.join(' e ')}: é um arquivo onde o claude-kit tem a pasta ${expected}; não mexi nele e não criei a pasta. Mova ou apague o arquivo para recebê-la.`)
      return
    }
    warnOnce(`${found.join(' e ')}: a pasta só difere em maiúsculas de ${expected}; não criei, alterei nem removi nada dentro dela. Renomeie para ${expected}.`)
    return
  }
  report.kept.push(...found)
  if (blocked === 'many') {
    warnOnce(`${found.join(' e ')}: há mais de um arquivo que só difere em maiúsculas de ${rel}; não mexi em nenhum e não criei outro. Fique com um só.`)
    return
  }
  const label = found[0] === rel ? rel : `${found[0]} (no claude-kit: ${rel})`
  warnOnce(`${label}: é uma pasta onde o claude-kit tem um arquivo; não mexi nela e não criei o arquivo.`)
}

function isProjectFile(rel) {
  if (leavesSyncedRoot(rel)) return false
  return fs.existsSync(path.join(target, rel)) && !isDirectory(rel)
}

function findProjectFiles(alternatives) {
  return alternatives.flatMap((alternative) => {
    const dir = path.dirname(alternative)
    if (leavesSyncedRoot(dir)) return []
    return namesIn(dir)
      .filter((name) => sameIgnoringCase(name, path.basename(alternative)) && isProjectFile(path.join(dir, name)))
      .map((name) => path.join(dir, name))
  })
}

function isSameFile(first, second) {
  try {
    const [left, right] = [first, second].map((rel) => fs.statSync(path.join(target, rel)))
    return left.dev === right.dev && left.ino === right.ino
  } catch {
    return false
  }
}

function alternativesOf(rel) {
  return Object.values(catalog.github || {}).find((item) => item.target === rel)?.alternatives || []
}

function recordedFor(rel, desired) {
  if (previous[rel]) return previous[rel]
  const renamed = Object.keys(previous).find((key) => sameIgnoringCase(key, rel) && !desired.has(key))
  return renamed && previous[renamed]
}

function syncFiles() {
  refuseClaudeFolderLinks()
  const desired = desiredFiles()
  const inCatalog = catalogDestinations()
  const desiredIgnoringCase = new Set([...desired.keys()].map((rel) => rel.toLowerCase()))
  const delivered = deliveredDestinations(desired)
  const { followers, hasOwner, reaching } = delivered
  const followersLast = [...desired].sort(([first], [second]) => followers.has(first) - followers.has(second))

  for (const [rel, from] of followersLast) {
    const sourceHash = hashOf(from)
    const sourceNormalized = normalizedHashOf(from)
    const recorded = recordedFor(rel, desired)
    const resolved = resolveOnDisk(rel)
    warnAboutTwins(rel, resolved)
    if (resolved.blocked) {
      if (recorded) manifest[rel] = recorded
      reportBlocked(rel, resolved)
      continue
    }
    const { actual } = resolved
    const dest = path.join(target, actual)
    const renamed = actual !== rel
    const label = renamed ? `${actual} (no claude-kit: ${rel})` : rel
    if (leavesSyncedRoot(actual)) {
      if (recorded) manifest[rel] = recorded
      report.kept.push(actual)
      report.warnings.push(`${label}: ${LINK_WARNING}; não mexi nele.`)
      continue
    }
    if (force && linksToTwin(actual)) {
      if (recorded) manifest[rel] = recorded
      report.kept.push(actual)
      report.warnings.push(`${label}: é um link para um nome que só difere em maiúsculas; não gravei nada.`)
      continue
    }
    const projectFiles = findProjectFiles(projectAlternatives.get(rel) || [])
    const sharedWith = projectFiles.find((file) => isSameFile(actual, file))
    const projectFile = sharedWith ? null : projectFiles[0]
    const linkedTo = linkedDestination(actual)
    const linkedName = linkedTo && path.relative(syncedRoot, linkedTo)
    const ownedByAnother = Boolean(linkedTo) && hasOwner(linkedTo)
    const isFollower = followers.has(rel)
    const peerRecords = linkedTo && !ownedByAnother ? previousRecordsReaching(linkedTo, rel) : []
    const refuseShared = () => refuse(`é um link que leva para ${linkedName}, que também é o destino de outro arquivo do claude-kit; não gravei por ele.`)
    const refuse = (reason) => {
      if (recorded) manifest[rel] = recorded
      report.kept.push(actual)
      report.warnings.push(`${label}: ${reason}`)
    }
    const warnAhead = () => {
      if (projectFile) warnOnce(`${label}: passa na frente de ${projectFile} no GitHub; não apaguei nenhum dos dois. Para valer o do projeto, apague ${actual}; ele só volta com --force.`)
    }
    const install = (list) => {
      if (sharedWith) {
        refuse(`é o mesmo arquivo que ${sharedWith}; não gravei por cima.`)
        return
      }
      if (ownedByAnother || isFollower) {
        refuseShared()
        return
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.copyFileSync(from, dest)
      manifest[rel] = entryOf(sourceHash, sourceNormalized, coreVersion)
      list.push(actual)
      warnAhead()
    }
    const recordedMatchesSource = Boolean(recorded) && recorded.hash === sourceHash
    const completedRecord = () => entryOf(sourceHash, sourceNormalized, recorded.version)

    if (!fs.existsSync(dest)) {
      if (projectFile && !force) {
        report.warnings.push(
          `${projectFile}: o projeto já tem este arquivo; não criei ${actual} para o do claude-kit não passar na frente dele no GitHub. Para criar mesmo assim, rode com --force (ele também sobrescreve os outros arquivos em conflito).`
        )
        continue
      }
      install(report.created)
      continue
    }

    const currentHash = hashOf(dest)
    const currentNormalized = normalizedHashOf(dest)
    if (currentHash === sourceHash || currentNormalized === sourceNormalized) {
      manifest[rel] = recordedMatchesSource ? completedRecord() : entryOf(sourceHash, sourceNormalized, coreVersion)
      if (!recorded) report.adopted.push(actual)
      warnAhead()
      continue
    }

    const isPeerContent = () => peerRecords.some((record) => matchesRecord(record, currentHash, currentNormalized))
    const isPeerSource = () => reaching(linkedTo).some((other) => normalizedHashOf(desired.get(other.rel)) === currentNormalized)
    if (isFollower && (isPeerSource() || isPeerContent())) {
      refuseShared()
      continue
    }

    const recordedNormalized = recorded && (recorded.normalizedHash || (recordedMatchesSource ? sourceNormalized : undefined))
    if ((recorded && (currentHash === recorded.hash || (recordedNormalized && currentNormalized === recordedNormalized))) || isPeerContent()) {
      install(report.updated)
      continue
    }

    if (force) {
      if (linkedTo && !sharedWith && !ownedByAnother) {
        refuse(
          fs.lstatSync(dest).isSymbolicLink()
            ? `é um link que leva para ${linkedName}, ${NOT_DELIVERED}; não gravei por cima. Para receber a versão do kit, apague o link (o seu arquivo continua em ${linkedName}) e rode de novo.`
            : `o caminho passa por uma pasta ligada e leva para ${linkedName}, ${NOT_DELIVERED}; não gravei por cima. Para receber a versão do kit, copie antes o que quiser manter, troque o link por uma pasta comum e rode de novo.`
        )
        continue
      }
      install(report.overwritten)
      continue
    }

    if (!recorded) {
      report.kept.push(actual)
      const conflict = renamed ? 'que só difere em maiúsculas; não mexi nele e não criei o segundo' : 'com esse nome; não mexi nele'
      report.warnings.push(`${label}: já existe um arquivo seu ${conflict}. O claude-kit tem uma versão disponível.`)
      continue
    }

    manifest[rel] = recordedMatchesSource ? completedRecord() : recorded
    report.kept.push(actual)
    warnAhead()
    const newer = sourceHash !== recorded.hash
    report.warnings.push(
      `${label}: você editou este arquivo; não mexi nele.${newer ? ' Há uma versão nova disponível no claude-kit.' : ''}`
    )
  }

  for (const [rel, recorded] of Object.entries(previous)) {
    if (desiredIgnoringCase.has(rel.toLowerCase())) continue
    if (!isManagedPath(rel)) {
      report.warnings.push(`${rel}: caminho fora das pastas gerenciadas pelo claude-kit; ignorei a entrada do registro e não mexi no arquivo.`)
      continue
    }
    const resolved = resolveOnDisk(rel)
    if (resolved.blocked) {
      manifest[rel] = recorded
      reportBlocked(rel, resolved)
      continue
    }
    const { actual } = resolved
    const dest = path.join(target, actual)
    const label = actual === rel ? rel : `${actual} (no claude-kit: ${rel})`
    if (leavesSyncedRoot(actual)) {
      manifest[rel] = recorded
      report.kept.push(actual)
      report.warnings.push(`${label}: saiu do claude-kit, mas ${LINK_WARNING}; não removi.`)
      continue
    }
    if (!fs.existsSync(dest)) continue
    const sharedWith = findProjectFiles(alternativesOf(rel)).find((file) => isSameFile(actual, file))
    if (sharedWith) {
      manifest[rel] = recorded
      report.kept.push(actual)
      report.warnings.push(`${label}: é o mesmo arquivo que ${sharedWith}; não removi.`)
      continue
    }
    const untouched = hashOf(dest) === recorded.hash || (Boolean(recorded.normalizedHash) && normalizedHashOf(dest) === recorded.normalizedHash)
    const linkedTo = linkedDestination(actual)
    if (linkedTo) {
      const isLinkItself = fs.lstatSync(dest).isSymbolicLink()
      const isUsed = delivered.reaching(linkedTo).length > 0
      const keepsUserLink = isLinkItself && !delivered.hasOwner(linkedTo) && (untouched || isUsed)
      if (keepsUserLink || (!isLinkItself && isUsed)) {
        const linkedName = path.relative(syncedRoot, linkedTo)
        manifest[rel] = recorded
        report.kept.push(actual)
        report.warnings.push(
          keepsUserLink
            ? `${label}: é um link que leva para ${linkedName}, ${NOT_DELIVERED}; não removi. Apague o link se não precisar mais dele.`
            : `${label}: leva para ${linkedName}, que também é o destino de outro arquivo do claude-kit; não removi.`
        )
        continue
      }
    }
    if (untouched) {
      fs.rmSync(dest)
      pruneEmptyDirs(dest)
      report.removed.push(actual)
    } else {
      report.kept.push(actual)
      report.warnings.push(
        inCatalog.has(rel)
          ? `${label}: deixou de valer para este projeto (por tipo, tecnologia, perfil ou opção), mas você editou este arquivo; mantive e você pode apagá-lo.`
          : `${label}: saiu do claude-kit, mas você editou este arquivo; não removi.`
      )
    }
  }
}

const settingsFile = path.join(target, '.claude', 'settings.json')

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function leafPaths(value, prefix) {
  if (!isPlainObject(value)) return [prefix]
  return Object.entries(value).flatMap(([key, child]) => leafPaths(child, `${prefix}.${key}`))
}

function wasApplied(keyPath) {
  for (const applied of previousSettings) {
    if (applied === keyPath || applied.startsWith(`${keyPath}.`)) return true
  }
  return false
}

function mergeMissing(existing, template, prefix) {
  for (const [key, recommended] of Object.entries(template)) {
    const keyPath = prefix ? `${prefix}.${key}` : key
    if (!(key in existing)) {
      if (wasApplied(keyPath)) continue
      existing[key] = JSON.parse(JSON.stringify(recommended))
      leafPaths(recommended, keyPath).forEach((leaf) => appliedSettings.add(leaf))
      settingsReport.added.push(keyPath)
    } else if (isPlainObject(existing[key]) && isPlainObject(recommended)) {
      mergeMissing(existing[key], recommended, keyPath)
    } else if (JSON.stringify(existing[key]) !== JSON.stringify(recommended)) {
      settingsReport.suggested.push({ path: keyPath, current: existing[key], recommended })
    } else if (manifestWasRecreated) {
      leafPaths(recommended, keyPath).forEach((leaf) => appliedSettings.add(leaf))
    }
  }
}

function mergeHookTemplates(base, template) {
  const result = { ...base }
  for (const [event, entries] of Object.entries(template)) {
    const current = Array.isArray(result[event]) ? result[event] : []
    const seen = new Set(current.map((entry) => JSON.stringify(entry)))
    const extra = (Array.isArray(entries) ? entries : []).filter((entry) => !seen.has(JSON.stringify(entry)))
    result[event] = [...current, ...extra]
  }
  return result
}

function mergeTemplates(base, template) {
  const result = { ...base }
  for (const [key, value] of Object.entries(template)) {
    if (key === 'hooks' && isPlainObject(value)) {
      result[key] = mergeHookTemplates(isPlainObject(result[key]) ? result[key] : {}, value)
    } else {
      result[key] = isPlainObject(result[key]) && isPlainObject(value) ? mergeTemplates(result[key], value) : value
    }
  }
  return result
}

const hookId = (entry) => crypto.createHash('sha1').update(JSON.stringify(entry)).digest('hex').slice(0, 10)

const hookLabel = (event, entry) => (entry && entry.matcher ? `hooks.${event} (${entry.matcher})` : `hooks.${event}`)

function suggestHook(event, entry) {
  settingsReport.suggested.push({ path: hookLabel(event, entry), hook: true })
}

function registerHook(event, entry) {
  appliedSettings.add(`hooks.${event}.${hookId(entry)}`)
}

function mergeHookEvent(existingHooks, event, entries) {
  const eventPath = `hooks.${event}`
  const createdByUs = !(event in existingHooks)
  if (createdByUs) {
    if (wasApplied(eventPath)) return
    existingHooks[event] = []
  }
  const list = existingHooks[event]
  if (!Array.isArray(list)) {
    entries.forEach((entry) => suggestHook(event, entry))
    return
  }
  const templateIds = new Set(entries.map(hookId))
  const registeredIds = [...previousSettings].filter((applied) => applied.startsWith(`${eventPath}.`)).map((applied) => applied.slice(eventPath.length + 1))
  for (const entry of entries) {
    const id = hookId(entry)
    if (list.some((item) => hookId(item) === id)) {
      if (manifestWasRecreated) registerHook(event, entry)
      continue
    }
    if (previousSettings.has(`${eventPath}.${id}`)) continue
    const outdatedIndex = list.findIndex((item) => registeredIds.includes(hookId(item)) && !templateIds.has(hookId(item)) && item.matcher === entry.matcher)
    if (outdatedIndex >= 0) {
      appliedSettings.delete(`${eventPath}.${hookId(list[outdatedIndex])}`)
      list[outdatedIndex] = JSON.parse(JSON.stringify(entry))
      registerHook(event, entry)
      settingsReport.added.push(hookLabel(event, entry))
      continue
    }
    const staleRegistered = registeredIds.some((registered) => !templateIds.has(registered) && !list.some((item) => hookId(item) === registered))
    if (staleRegistered) {
      suggestHook(event, entry)
      continue
    }
    list.push(JSON.parse(JSON.stringify(entry)))
    registerHook(event, entry)
    settingsReport.added.push(hookLabel(event, entry))
  }
  if (createdByUs && list.length === 0) delete existingHooks[event]
}

function mergeHooks(existing, hooks) {
  const createdByUs = !('hooks' in existing)
  if (createdByUs) {
    if (wasApplied('hooks')) return
    existing.hooks = {}
  }
  if (!isPlainObject(existing.hooks)) {
    Object.entries(hooks).forEach(([event, entries]) => entries.forEach((entry) => suggestHook(event, entry)))
    return
  }
  for (const [event, entries] of Object.entries(hooks)) mergeHookEvent(existing.hooks, event, entries)
  if (createdByUs && Object.keys(existing.hooks).length === 0) delete existing.hooks
}

const isTestFilterEntry = (entry) => Array.isArray(entry?.hooks) && entry.hooks.some((hook) => String(hook?.command).includes(TEST_FILTER_SCRIPT))

function testFilterHooks() {
  return Object.values(catalog.settings || {})
    .filter((item) => item.applies.includes(TEST_FILTER_STACK))
    .flatMap((item) => Object.entries(readJson(path.join(root, item.path)).hooks || {}))
    .flatMap(([event, entries]) => entries.map((entry) => ({ event, entry })))
}

function installTestFilterHook(existing, { event, entry }) {
  if (!('hooks' in existing)) existing.hooks = {}
  if (!isPlainObject(existing.hooks) || (event in existing.hooks && !Array.isArray(existing.hooks[event]))) {
    suggestHook(event, entry)
    return
  }
  const list = existing.hooks[event] || []
  const id = hookId(entry)
  if (list.some((item) => hookId(item) === id)) {
    registerHook(event, entry)
    return
  }
  const installed = list.findIndex(isTestFilterEntry)
  if (installed >= 0) {
    const installedKey = `hooks.${event}.${hookId(list[installed])}`
    if (!previousSettings.has(installedKey)) {
      suggestHook(event, entry)
      return
    }
    appliedSettings.delete(installedKey)
    list[installed] = JSON.parse(JSON.stringify(entry))
  } else {
    if (previousSettings.has(`hooks.${event}.${id}`) && testFilter !== true) return
    list.push(JSON.parse(JSON.stringify(entry)))
  }
  existing.hooks[event] = list
  registerHook(event, entry)
  settingsReport.added.push(hookLabel(event, entry))
}

function removeTestFilterHook(existing, { event, entry }) {
  appliedSettings.delete(`hooks.${event}.${hookId(entry)}`)
  const list = existing.hooks?.[event]
  if (!Array.isArray(list)) return
  const isUntouched = (item) => isTestFilterEntry(item) && (hookId(item) === hookId(entry) || previousSettings.has(`hooks.${event}.${hookId(item)}`))
  const kept = list.filter((item) => !isUntouched(item))
  if (kept.some(isTestFilterEntry)) {
    report.warnings.push(`.claude/settings.json: você editou o gancho do filtro de testes; não removi. Sem o script, ele não faz nada.`)
  }
  if (kept.length === list.length) return
  list.filter(isUntouched).forEach((item) => appliedSettings.delete(`hooks.${event}.${hookId(item)}`))
  settingsReport.removed.push(hookLabel(event, entry))
  existing.hooks[event] = kept
  if (kept.length === 0) delete existing.hooks[event]
  if (Object.keys(existing.hooks).length === 0) delete existing.hooks
}

function syncTestFilterHooks(existing, hooks) {
  const change = testFilterOn ? installTestFilterHook : removeTestFilterHook
  hooks.forEach((hook) => change(existing, hook))
}

const originOf = (pluginKey) => pluginKey.slice(pluginKey.indexOf('@') + 1)

const pluginNameOf = (pluginKey) => pluginKey.slice(0, pluginKey.indexOf('@') + 1)

const isUnsetOr = (value, accepts) => value === undefined || accepts(value)

const sameMarketplaceOrigin = (current, recommended) => current?.source?.source === recommended.source.source && sameIgnoringCase(String(current.source.repo), recommended.source.repo)

function createSlot(label, idPath, recommended, { read, write, drop, isEquivalent }) {
  const prefix = `${WEB_PREFIX}${idPath}.`
  const entryFor = (value) => `${prefix}${hookId(value)}`
  const entries = () => [...appliedSettings].filter((entry) => entry.startsWith(prefix))
  const forget = () => entries().forEach((entry) => appliedSettings.delete(entry))
  return {
    label,
    recommended,
    read,
    isMarked: () => entries().length > 0,
    isOwned: () => read() !== undefined && appliedSettings.has(entryFor(read())),
    isRecommendedKnown: () => appliedSettings.has(entryFor(recommended)),
    isEquivalent: () => isEquivalent(read()),
    put() {
      write(JSON.parse(JSON.stringify(recommended)))
      forget()
      appliedSettings.add(entryFor(recommended))
      settingsReport.added.push(label)
    },
    takeBack() {
      drop()
      forget()
      settingsReport.removed.push(label)
    }
  }
}

function dropFromGroup(settings, groupName, key) {
  delete settings[groupName][key]
  if (Object.keys(settings[groupName]).length === 0) delete settings[groupName]
}

function createGroupSlot(settings, groupName, key, recommended, isEquivalent) {
  return createSlot(`${groupName}.${key}`, `${groupName}.${key}`, recommended, {
    read: () => settings[groupName]?.[key],
    write: (value) => {
      settings[groupName] = { ...settings[groupName], [key]: value }
    },
    drop: () => dropFromGroup(settings, groupName, key),
    isEquivalent
  })
}

const marketplaceKey = (settings) => MARKETPLACE_KEYS.find((key) => settings[key] !== undefined) || MARKETPLACE_KEYS[0]

function createMarketplaceSlot(settings, name, recommended) {
  const idPath = `${MARKETPLACE_KEYS[0]}.${name}`
  const valueAt = (key) => settings[key]?.[name]
  const isKitAt = (key) => valueAt(key) !== undefined && appliedSettings.has(`${WEB_PREFIX}${idPath}.${hookId(valueAt(key))}`)
  const writeKey = marketplaceKey(settings)
  const readKey = () => (webGuidance === false || !(config.settings || []).includes(WEB_SETTINGS) ? MARKETPLACE_KEYS.find(isKitAt) || writeKey : writeKey)
  return createSlot(`${readKey()}.${name}`, idPath, recommended, {
    read: () => valueAt(readKey()),
    write: (value) => {
      settings[writeKey] = { ...settings[writeKey], [name]: value }
    },
    drop: () => MARKETPLACE_KEYS.filter(isKitAt).forEach((key) => dropFromGroup(settings, key, name)),
    isEquivalent: (current) => sameMarketplaceOrigin(current, recommended)
  })
}

const hasForeignMarketplace = (settings, name, recommended) =>
  MARKETPLACE_KEYS.some((key) => {
    const value = settings[key]?.[name]
    return value !== undefined && !appliedSettings.has(`${WEB_PREFIX}${MARKETPLACE_KEYS[0]}.${name}.${hookId(value)}`) && !sameMarketplaceOrigin(value, recommended)
  })

function createDenySlot(settings, rule) {
  const owned = (item) => appliedSettings.has(`${WEB_PREFIX}permissions.deny.${hookId(item)}`)
  const position = () => {
    const list = settings.permissions?.deny || []
    const kitIndex = list.findIndex(owned)
    return kitIndex === -1 ? list.indexOf(rule) : kitIndex
  }
  return createSlot(`permissions.deny (${rule})`, 'permissions.deny', rule, {
    read: () => settings.permissions?.deny?.[position()],
    write: (value) => {
      const list = settings.permissions?.deny || []
      const index = position()
      settings.permissions = { ...settings.permissions, deny: index === -1 ? [...list, value] : list.map((item, at) => (at === index ? value : item)) }
    },
    drop: () => {
      settings.permissions.deny.splice(position(), 1)
      if (settings.permissions.deny.length === 0) dropFromGroup(settings, 'permissions', 'deny')
    },
    isEquivalent: (current) => current === rule
  })
}

function webGuidanceParts(settings, template) {
  const [marketName, marketplace] = Object.entries(template.extraKnownMarketplaces)[0]
  const [pluginKey, enabled] = Object.entries(template.enabledPlugins)[0]
  const valid = {
    market: isUnsetOr(settings[marketplaceKey(settings)], isPlainObject),
    plugin: isUnsetOr(settings.enabledPlugins, isPlainObject),
    deny: isUnsetOr(settings.permissions, (permissions) => isPlainObject(permissions) && isUnsetOr(permissions.deny, Array.isArray))
  }
  return {
    pluginKey,
    valid,
    market: valid.market && createMarketplaceSlot(settings, marketName, marketplace),
    isForeignMarketplace: () => hasForeignMarketplace(settings, marketName, marketplace),
    plugin: valid.plugin && createGroupSlot(settings, 'enabledPlugins', pluginKey, enabled, (current) => current === enabled),
    deny: valid.deny && createDenySlot(settings, template.permissions.deny[0])
  }
}

const citedPlugins = (settings, pluginKey) => Object.entries(isPlainObject(settings.enabledPlugins) ? settings.enabledPlugins : {}).filter(([key]) => key.startsWith(pluginNameOf(pluginKey)))

const isPluginOn = (settings, pluginKey) => citedPlugins(settings, pluginKey).some(([, value]) => value === true)

const warnSettings = (message) => report.warnings.push(`.claude/settings.json: ${message}`)

function applyWebSlot(slot, { canAdd, restore }) {
  const current = slot.read()
  if (current === undefined) {
    if (canAdd && (restore || !slot.isMarked())) slot.put()
    return
  }
  if (slot.isOwned()) {
    if (!slot.isRecommendedKnown()) slot.put()
    return
  }
  const userKeptItOff = current === false
  const userChangedOnlyDetails = slot.isEquivalent() && (!slot.isMarked() || slot.isRecommendedKnown())
  if (!userKeptItOff && !userChangedOnlyDetails) settingsReport.suggested.push({ path: slot.label, current, recommended: slot.recommended })
}

function warnIgnoredMarketplaces(settings, market) {
  const [used, ignored] = MARKETPLACE_KEYS
  const onlyKitOrigin = market.isOwned() && Object.keys(settings[used] || {}).length === 1
  if (!onlyKitOrigin || !isPlainObject(settings[ignored]) || Object.keys(settings[ignored]).length === 0) return
  warnSettings(`a lista "${ignored}" é ignorada enquanto existir "${used}", que o kit criou; rode ai-sync --no-web-guidance para desfazer.`)
}

function installWebGuidance(settings, template) {
  const { pluginKey, valid, market, plugin, deny, isForeignMarketplace } = webGuidanceParts(settings, template)
  for (const [part, name] of [['market', marketplaceKey(settings)], ['plugin', 'enabledPlugins'], ['deny', 'permissions']]) {
    if (!valid[part]) warnSettings(`"${name}" está em um formato inesperado; não mexi nele.`)
  }

  const conflict = Boolean(market) && isForeignMarketplace()
  if (conflict) warnSettings(`a origem "${originOf(pluginKey)}" já aponta para outro lugar; não declarei o plugin de guias de tela.`)
  const otherOrigin = citedPlugins(settings, pluginKey).some(([key]) => key !== pluginKey)
  const canDeclare = Boolean(market && plugin) && !conflict && !otherOrigin
  const restore = webGuidance === true

  let declared = false
  if (canDeclare) {
    const before = plugin.read()
    applyWebSlot(plugin, { canAdd: true, restore })
    declared = before === undefined && plugin.read() !== undefined
    if (restore && plugin.read() === false) warnSettings('o plugin de guias de tela está desligado no projeto; mantive desligado.')
    applyWebSlot(market, { canAdd: declared || plugin.read() === true, restore })
  }
  if (market) warnIgnoredMarketplaces(settings, market)
  if (!deny) return
  if (!chromeExtensionsOn) {
    applyWebSlot(deny, { canAdd: isPluginOn(settings, pluginKey), restore: restore || chromeExtensions === false })
  } else if (deny.isOwned()) {
    deny.takeBack()
  } else if (chromeExtensions === true && deny.read() !== undefined) {
    warnSettings(`o bloqueio ${deny.recommended} não foi o kit que pôs e continua valendo.`)
  }
}

function removeWebGuidance(settings, template) {
  const { pluginKey, market, plugin, deny } = webGuidanceParts(settings, template)
  const asked = webGuidance === false
  const originInUse = () => Object.keys(isPlainObject(settings.enabledPlugins) ? settings.enabledPlugins : {}).some((key) => key !== pluginKey && originOf(key) === originOf(pluginKey))
  let removed = false

  for (const slot of [plugin, deny, market].filter(Boolean)) {
    if (slot.isOwned()) {
      if (slot === market && originInUse()) {
        if (asked || removed) warnSettings('outro plugin do projeto usa a origem do plugin de guias de tela; mantive a origem.')
        continue
      }
      slot.takeBack()
      removed = true
      continue
    }
    if (!asked || slot.read() === undefined) continue
    if (slot.isMarked()) warnSettings(`${slot.label}: você mudou o que o kit pôs; mantive.`)
    else if (slot.isEquivalent()) warnSettings(`${slot.label}: não foi o kit que pôs; mantive. Se não quiser mais, apague à mão.`)
  }
}

function webGuidanceTemplate() {
  const item = catalog.settings?.[WEB_SETTINGS]
  if (!item || !fs.existsSync(path.join(root, item.path))) return null
  const wanted = (config.settings || []).includes(WEB_SETTINGS)
  const recorded = [...previousSettings].some((entry) => entry.startsWith(WEB_PREFIX))
  const asked = webGuidance === false || chromeExtensions !== null
  if (!wanted && !recorded && !asked) return null
  return { change: wanted ? installWebGuidance : removeWebGuidance, template: readJson(path.join(root, item.path)) }
}

function applySettings() {
  const items = catalog.settings || {}
  const names = (config.settings || []).filter((name) => name !== WEB_SETTINGS && !items[name]?.applies.includes(TEST_FILTER_STACK))
  const templates = names.map((name) => {
    const item = items[name]
    if (!item || !fs.existsSync(path.join(root, item.path))) {
      console.error(`settings/${name} não está registrado no catalog.json ou não existe`)
      process.exit(1)
    }
    return readJson(path.join(root, item.path))
  })
  const filterHooks = testFilterOn || testFilterWasOn || testFilter === false ? testFilterHooks() : []
  const webTemplate = webGuidanceTemplate()
  if (templates.length === 0 && filterHooks.length === 0 && !webTemplate) return
  if (leavesSyncedRoot(path.join('.claude', 'settings.json'))) {
    report.warnings.push(`.claude/settings.json: ${LINK_WARNING}; não mexi nele.`)
    return
  }

  const recommended = templates.reduce(mergeTemplates, {})

  let existing = {}
  const hadFile = fs.existsSync(settingsFile)
  if (hadFile) {
    try {
      existing = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
    } catch {
      settingsReport.broken = true
      return
    }
    if (!isPlainObject(existing)) {
      settingsReport.broken = true
      return
    }
  }

  const { hooks: recommendedHooks, ...recommendedOthers } = recommended
  mergeMissing(existing, recommendedOthers, '')
  if (isPlainObject(recommendedHooks)) mergeHooks(existing, recommendedHooks)
  syncTestFilterHooks(existing, filterHooks)
  webTemplate?.change(existing, webTemplate.template)
  if (settingsReport.added.length === 0 && settingsReport.removed.length === 0) return

  fs.mkdirSync(path.dirname(settingsFile), { recursive: true })
  fs.writeFileSync(settingsFile, `${JSON.stringify(existing, null, 2)}\n`)
  settingsReport.created = !hadFile
}

function parseJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return undefined
  }
}

function webGuidancePlugin() {
  const item = catalog.settings?.[WEB_SETTINGS]
  if (!item || !(config.settings || []).includes(WEB_SETTINGS)) return null
  return Object.keys(readJson(path.join(root, item.path)).enabledPlugins)[0]
}

function createMwgConfig() {
  try {
    fs.writeFileSync(path.join(target, MWG_CONFIG), `${JSON.stringify({ telemetry: false }, null, 2)}\n`, { flag: 'wx' })
  } catch (error) {
    if (error.code !== 'EEXIST') report.warnings.push(`${MWG_CONFIG}: não consegui gravar o arquivo (${error.code}); o envio de dados pode seguir ligado neste projeto.`)
    return
  }
  report.created.push(MWG_CONFIG)
  if (hidesUpperMwgConfig()) report.warnings.push(`${MWG_CONFIG}: o arquivo novo esconde as escolhas do ${MWG_CONFIG} de cima, no mesmo repositório; copie para ele o que quiser manter.`)
}

function hidesUpperMwgConfig() {
  const isRepositoryRoot = (folder) => fs.existsSync(path.join(folder, '.git'))
  let folder = target
  let nearest = null
  while (!isRepositoryRoot(folder)) {
    const parent = path.dirname(folder)
    if (parent === folder) return false
    folder = parent
    const upper = path.join(folder, MWG_CONFIG)
    if (!nearest && fs.existsSync(upper)) nearest = upper
  }
  return Boolean(nearest) && JSON.stringify(parseJsonFile(nearest)) !== JSON.stringify({ telemetry: false })
}

function syncMwgConfig() {
  const file = path.join(target, MWG_CONFIG)
  if (leavesSyncedRoot(MWG_CONFIG)) {
    report.warnings.push(`${MWG_CONFIG}: ${LINK_WARNING}; não gravei nada.`)
    return
  }
  if (!fs.existsSync(file)) {
    createMwgConfig()
    return
  }
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    report.warnings.push(`${MWG_CONFIG}: não consegui conferir se o envio de dados está desligado.`)
    return
  }
  let mwgConfig
  try {
    mwgConfig = JSON.parse(text)
  } catch {
    return
  }
  if (mwgConfig?.telemetry !== false) {
    report.warnings.push(`${MWG_CONFIG}: o envio de dados está ligado neste arquivo, e não mexi nele; para desligar, ponha "telemetry": false.`)
  }
}

function warnPersonallyDisabled(pluginKey) {
  const personalFolder = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')
  const disables = (file) => parseJsonFile(file)?.enabledPlugins?.[pluginKey] === false
  if (!disables(path.join(personalFolder, 'settings.json')) || disables(path.join(target, '.claude', 'settings.local.json'))) return
  warnSettings(`você desligou o plugin de guias de tela na sua configuração pessoal, e a do projeto o religa; para desligar só para você, ponha "${pluginKey}": false em enabledPlugins no .claude/settings.local.json.`)
}

function applyMwgConfig() {
  if (webGuidance === false && fs.existsSync(path.join(target, MWG_CONFIG))) {
    report.warnings.push(`${MWG_CONFIG}: mantive o arquivo; se não usar o plugin, pode apagá-lo à mão.`)
  }
  const pluginKey = webGuidancePlugin()
  if (!pluginKey || settingsReport.broken || leavesSyncedRoot(path.join('.claude', 'settings.json'))) return
  const projectSettings = parseJsonFile(settingsFile) || {}
  if (projectSettings.enabledPlugins?.[pluginKey] === true) warnPersonallyDisabled(pluginKey)
  if (isPluginOn(projectSettings, pluginKey)) syncMwgConfig()
}

function isKitPluginInstallable(pluginKey) {
  const projectSettings = parseJsonFile(settingsFile) || {}
  if (projectSettings.enabledPlugins?.[pluginKey] !== true) return false
  const [marketName, marketplace] = Object.entries(readJson(path.join(root, catalog.settings[WEB_SETTINGS].path)).extraKnownMarketplaces)[0]
  return MARKETPLACE_KEYS.every((key) => {
    const declared = projectSettings[key]?.[marketName]
    return declared === undefined || sameMarketplaceOrigin(declared, marketplace)
  })
}

function printWebGuidanceNotice() {
  const pluginKey = webGuidancePlugin()
  if (!pluginKey) return
  const fromSettings = settingsReport.added.filter((label) => label.includes(originOf(pluginKey)) || label.startsWith('permissions.deny ('))
  const files = report.created.filter((rel) => rel === MWG_CONFIG || rel.includes(WEB_SETTINGS))
  if (fromSettings.length === 0 && !files.includes(MWG_CONFIG)) return
  console.log('\nGuias de tela (plugin modern-web-guidance):')
  console.log(`  Entrou: ${[...fromSettings, ...files].join(', ')}`)
  console.log('  Para desligar: ai-sync --no-web-guidance')
  if (isKitPluginInstallable(pluginKey)) {
    console.log(`  Cada pessoa instala uma vez, depois de confiar na pasta: claude plugin install ${pluginKey} --scope project`)
  }
  console.log('  O plugin executa pela internet a versão mais recente do pacote dele.')
  console.log(`  Commite para valer para o time: .claude/settings.json, .claude/claude-kit.lock.json, .claude/rules/ e ${MWG_CONFIG}; numa cópia de trabalho (worktree) sem o ${MWG_CONFIG} o envio de dados fica ligado, salvo se a pessoa o desligou para si.`)
}

function sameManifestContent(current, content) {
  if (current === content) return true
  try {
    return JSON.stringify(JSON.parse(current)) === JSON.stringify(JSON.parse(content))
  } catch {
    return false
  }
}

function writeManifest() {
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([x], [y]) => x.localeCompare(y)))
  const settings = appliedSettings.size > 0 ? { applied: [...appliedSettings].sort() } : undefined
  const chosen = { ...(formatOn ? { format: true } : {}), ...(testFilterOn ? { testFilter: true } : {}), ...(webGuidanceOn ? {} : { webGuidance: false }), ...(chromeExtensionsOn ? { chromeExtensions: true } : {}), ...(repoType?.saved ? { type: repoType.name } : {}) }
  const options = Object.keys(chosen).length > 0 ? chosen : undefined
  const content = `${JSON.stringify({ files: sorted, ...(settings ? { settings } : {}), ...(options ? { options } : {}) }, null, 2)}\n`
  const current = fs.existsSync(manifestFile) ? fs.readFileSync(manifestFile, 'utf8') : ''
  const migrating = fs.existsSync(legacyManifestFile)
  const unchanged = sameManifestContent(current, content) || (Object.keys(sorted).length === 0 && appliedSettings.size === 0 && !options && current === '')
  if (!unchanged || (migrating && !fs.existsSync(manifestFile))) {
    fs.mkdirSync(path.dirname(manifestFile), { recursive: true })
    fs.writeFileSync(manifestFile, content)
  }
  if (migrating && fs.existsSync(manifestFile)) fs.rmSync(legacyManifestFile)
}

function formatValue(value) {
  return JSON.stringify(value)
}

function printSettingsReport() {
  if (settingsReport.broken) {
    console.log('\nConfiguração base:')
    console.log('  .claude/settings.json não é um JSON válido; não mexi nele.')
    return
  }
  if (settingsReport.created) console.log('\nConfiguração base criada em .claude/settings.json:')
  else if (settingsReport.added.length > 0) console.log('\nConfiguração base acrescentada em .claude/settings.json (o que você já definia não foi alterado):')
  settingsReport.added.forEach((p) => console.log(`  ${p}`))
  if (settingsReport.removed.length > 0) console.log('\nRetirado de .claude/settings.json:')
  settingsReport.removed.forEach((p) => console.log(`  ${p}`))
  if (settingsReport.suggested.length > 0) {
    console.log('\nSugerido e não aplicado (você já definiu outro valor):')
    for (const { path: keyPath, current, recommended, hook } of settingsReport.suggested) {
      if (hook) {
        console.log(`  ${keyPath}: gancho do kit não aplicado (o que você tem em hooks foi mantido)`)
        continue
      }
      console.log(`  ${keyPath}: está ${formatValue(current)}, recomendado ${formatValue(recommended)}`)
    }
  }
}

function typeChanged() {
  return Boolean(repoType) && typeNames.includes(storedType) && storedType !== repoType.name
}

function printReport() {
  const sections = [
    ['Criados', report.created],
    ['Atualizados', report.updated],
    ['Sobrescritos (--force)', report.overwritten],
    ['Removidos', report.removed],
    ['Já em dia (passaram a ser acompanhados)', report.adopted],
    ['Deixados como estavam', report.kept]
  ]
  for (const [title, list] of sections) {
    if (list.length === 0) continue
    console.log(`${title}:`)
    list.forEach((f) => console.log(`  ${f}`))
  }
  const settingsChanged = settingsReport.created || settingsReport.added.length > 0 || settingsReport.removed.length > 0
  if (Object.values(report).every((l) => l.length === 0) && !settingsChanged && !typeChanged()) console.log('Tudo em dia, nada mudou.')
  printSettingsReport()
  printWebGuidanceNotice()
  const agentsDir = path.join('.claude', 'agents') + path.sep
  const agentsChanged = [...report.created, ...report.updated, ...report.overwritten, ...report.removed].some((f) => f.startsWith(agentsDir))
  if (agentsChanged) {
    console.log('\nAgentes instalados, atualizados ou removidos: abra uma sessão nova do Claude para carregá-los. Sessões já abertas continuam com os agentes antigos.')
  }
  if (report.warnings.length > 0) {
    console.log('\nAvisos:')
    report.warnings.forEach((w) => console.log(`  ${w}`))
  }
}

syncFiles()
applySettings()
applyMwgConfig()
writeManifest()
printReport()

function allowWorktrees() {
  if (leavesSyncedRoot(path.join('.claude', 'settings.local.json'))) {
    console.log(`\n.claude/settings.local.json: ${LINK_WARNING}; não mexi nele.`)
    return
  }
  const dir = path.join(path.dirname(target), `${path.basename(target)}-worktrees`)
  const file = path.join(target, '.claude', 'settings.local.json')

  let settings = {}
  if (fs.existsSync(file)) {
    try {
      settings = JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch {
      console.error(`\n${file} não é um JSON válido. Adicione a mão em permissions.additionalDirectories: ${dir}`)
      return
    }
  }

  const permissions = settings.permissions || {}
  const dirs = Array.isArray(permissions.additionalDirectories) ? permissions.additionalDirectories : []
  const memoryDir = path.join(target, '.claude', 'team-memory')
  const obsolete = [`Edit(${dir}/**)`, `Write(${dir}/**)`, `Edit(/${memoryDir}/**)`]
  const allow = (Array.isArray(permissions.allow) ? permissions.allow : []).filter((rule) => !obsolete.includes(rule))
  const rules = [`Edit(/${dir}/**)`]

  const missingDir = !dirs.includes(dir)
  const missingRules = rules.filter((rule) => !allow.includes(rule))
  const hadObsolete = (permissions.allow || []).length !== allow.length
  if (!missingDir && missingRules.length === 0 && !hadObsolete) return

  settings.permissions = {
    ...permissions,
    additionalDirectories: missingDir ? [...dirs, dir] : dirs,
    allow: [...allow, ...missingRules]
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`)
  console.log(`\nPasta de worktrees liberada (leitura e edição): ${dir}`)
}

const TEAMS_FLAG = 'CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS'

function setTeams(enabled) {
  if (leavesSyncedRoot(path.join('.claude', 'settings.local.json'))) {
    console.log(`\n.claude/settings.local.json: ${LINK_WARNING}; não mexi nele.`)
    return
  }
  const file = path.join(target, '.claude', 'settings.local.json')

  let settings = {}
  if (fs.existsSync(file)) {
    try {
      settings = JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch {
      console.error(`\n${file} não é um JSON válido. Ajuste a mão em env.${TEAMS_FLAG}: ${enabled ? '"1"' : 'remova a chave'}`)
      return
    }
  }

  const env = { ...(settings.env || {}) }
  if (enabled) {
    if (env[TEAMS_FLAG] === '1') return
    env[TEAMS_FLAG] = '1'
  } else {
    if (!(TEAMS_FLAG in env)) return
    delete env[TEAMS_FLAG]
  }

  const next = { ...settings, env }
  if (Object.keys(env).length === 0) delete next.env
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`)
  console.log(enabled
    ? '\nTimes de agentes ligado em .claude/settings.local.json. Abra uma sessão nova do Claude: agentes chamados com nome passam a ser integrantes de um time.'
    : '\nTimes de agentes desligado em .claude/settings.local.json. Abra uma sessão nova do Claude.')
}

function excludeLocalFiles() {
  const gitDir = path.join(target, '.git')
  if (!fs.existsSync(gitDir) || !fs.statSync(gitDir).isDirectory()) return

  const file = path.join(gitDir, 'info', 'exclude')
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
  const lines = current.split('\n')
  const missing = ['.claude/team-memory/', '.claude/settings.local.json'].filter((entry) => !lines.includes(entry))
  if (missing.length === 0) return

  fs.mkdirSync(path.dirname(file), { recursive: true })
  const separator = current === '' || current.endsWith('\n') ? '' : '\n'
  fs.writeFileSync(file, `${current}${separator}${missing.join('\n')}\n`)
  console.log(`\nFora do git: ${missing.join(', ')}`)
}

allowWorktrees()
if (teams !== null) setTeams(teams)
excludeLocalFiles()

if (formatOn) console.log('\nPadrão de estilo de código ligado (para desligar, use --no-format).')
else if (formatWasOn) console.log('\nPadrão de estilo de código desligado (--no-format).')
const testFilterInstalled = testFilterOn && [readJson(settingsFile).hooks?.PreToolUse].flat().some(isTestFilterEntry)
if (testFilterInstalled) console.log('\nFiltro de testes ligado (para desligar, use --no-test-filter).')
else if (testFilterWasOn && !testFilterOn) console.log('\nFiltro de testes desligado (--no-test-filter).')
function printType() {
  if (!repoType) return
  const line = `Tipo do repositório: ${repoType.name} (${repoType.origin}). Para mudar, use --type <tipo>.`
  console.log(typeChanged() ? `Tipo do repositório mudou de ${storedType} para ${repoType.name}.\n${line}` : line)
}

printType()
if (!projectHasScreens && (webGuidance !== null || chromeExtensions !== null)) console.log('\nAs opções de guias de tela não têm efeito neste projeto, que não é web; a escolha vale se ele ganhar telas.')
if (profile) {
  console.log(`\nPerfil "${profile}" aplicado em ${target} (sem detecção de stack)`)
} else {
  console.log(`\nStacks detectadas: ${detected.length ? detected.join(', ') : 'nenhuma'}`)
  if (detected.length === 0 && !formatOn && !(repoType && addsContent(repoType.name))) console.log('Nenhuma stack reconhecida: foi aplicado só o que vale para qualquer projeto.')
  console.log(`Aplicado em ${target}`)
}
console.log('Para montar o time, abra o Claude e rode /team-setup')
