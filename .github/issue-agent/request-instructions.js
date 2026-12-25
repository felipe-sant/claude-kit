const path = require('node:path')

const CONFIG_FOLDER = '.claude'
const INSTRUCTION_FILES = ['CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md']
const SETTINGS_FILES = ['.mcp.json']
const SYMLINK_MODE = '120000'
const CODE_PATTERN = /^[ \t]*(`{3,}|~{3,})[\s\S]*?(?:^[ \t]*\1[`~]*|(?![\s\S]))|`[^`\n]*`/gm
const IMPORT_PATTERN = /(?<![\w`])@((?:\\ |[^\s`])+)/g
const TRAILING_PUNCTUATION = /[.,;:!?)\]]+$/

const isUnder = (file, roots) => roots.some((root) => file === root || file.startsWith(`${root}/`))

const isConfigName = (file) => file.split('/').includes(CONFIG_FOLDER) || [...INSTRUCTION_FILES, ...SETTINGS_FILES].includes(path.posix.basename(file))

const isInstructionRoot = (file) => INSTRUCTION_FILES.includes(path.posix.basename(file)) || `/${file}`.includes(`/${CONFIG_FOLDER}/rules/`)

function resolved(from, reference) {
  if (/^[~/]/.test(reference)) return ''
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), reference.replace(/#.*$/, '').replace(/\\ /g, ' '))).replace(/\/$/, '')
  return target === '.' || target === '..' || target.startsWith('../') ? '' : target
}

function importsOf(file, text) {
  const references = [...text.replace(CODE_PATTERN, ' ').matchAll(IMPORT_PATTERN)].map((match) => match[1])
  return references.flatMap((reference) => [reference, reference.replace(TRAILING_PUNCTUATION, '')]).map((reference) => resolved(file, reference))
}

function protectedRoots(entries, contentOf) {
  const roots = new Set()
  const imported = new Set()
  const queue = [...entries.keys()].filter(isConfigName)
  const visit = (target, isImport) => {
    if (!target) return
    const isNew = !roots.has(target) || (isImport && !imported.has(target))
    roots.add(target)
    if (isImport) imported.add(target)
    if (isNew) queue.push(...[...entries.keys()].filter((file) => isUnder(file, [target])))
  }
  const seen = new Set()
  while (queue.length > 0) {
    const file = queue.shift()
    const follows = isInstructionRoot(file) || isUnder(file, [...imported])
    const key = `${file}:${follows}`
    if (seen.has(key)) continue
    seen.add(key)
    if (entries.get(file).mode === SYMLINK_MODE) visit(resolved(file, contentOf(file).toString('utf8')), follows)
    else if (follows) for (const target of importsOf(file, contentOf(file).toString('utf8'))) visit(target, true)
  }
  return [...roots]
}

const GRANTS_OR_RUNS = /(^|\/)\.claude\/(settings[^/]*\.json$|hooks\/)|(^|\/)\.mcp\.json$/

function isEditableInstruction(file, roots) {
  if (!file.endsWith('.md') || GRANTS_OR_RUNS.test(file)) return false
  if (INSTRUCTION_FILES.includes(path.posix.basename(file)) || `/${file}`.includes(`/${CONFIG_FOLDER}/rules/`)) return true
  return !file.split('/').includes(CONFIG_FOLDER) && isUnder(file, roots)
}

module.exports = { isUnder, isConfigName, protectedRoots, isEditableInstruction, SYMLINK_MODE, GRANTS_OR_RUNS }
