const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { GENERATED_PATHS } = require('../../.githooks/check-sync')
const { BUNDLE_FILE } = require('./open-pull-request')

const CONFIG_PATHS = ['.claude', 'CLAUDE.md', '.mcp.json']
const AUTHOR = ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', '-c', 'core.hooksPath=/dev/null']
const MARKER_PATTERN = /^(<{7}|>{7})( |$)/m
const STATE_FILE = 'state.json'
const RESULT_FILE = 'result.json'
const SIDE_ACTIONS = ['branch', 'principal', 'apagar']

function run(dir, args, { allowFailure = false } = {}) {
  const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8', maxBuffer: 1024 * 1024 * 64 })
  if (result.status !== 0 && !allowFailure) throw new Error(`O git falhou em ${args[0]}: ${result.stderr.trim()}`)
  return result
}

const lines = (dir, args) => run(dir, args).stdout.split('\0').filter(Boolean)

const conflicted = (dir) => lines(dir, ['diff', '--name-only', '-z', '--diff-filter=U'])

const isUnder = (file, roots) => roots.some((root) => file === root || file.startsWith(`${root}/`))

const isGenerated = (file) => isUnder(file, GENERATED_PATHS)

const existsIn = (dir, revision, file) => run(dir, ['cat-file', '-e', `${revision}:${file}`], { allowFailure: true }).status === 0

function syncProject(dir) {
  const result = spawnSync('npm', ['run', 'sync'], { cwd: dir, encoding: 'utf8' })
  if (result.status !== 0) throw new Error('Não foi possível refazer os arquivos gerados.')
}

function startMerge({ dir, branch, head, main }) {
  run(dir, ['checkout', '-q', '-B', branch, head])
  run(dir, [...AUTHOR, 'merge', '--no-commit', '--no-ff', main], { allowFailure: true })
  return conflicted(dir)
}

const isUpToDate = ({ dir, head, main }) => run(dir, ['merge-base', '--is-ancestor', main, head], { allowFailure: true }).status === 0

function regenerate({ dir, main, sync = syncProject }, files) {
  if (files.length > 0) run(dir, ['checkout', main, '--', ...GENERATED_PATHS.filter((file) => existsIn(dir, main, file))])
  sync(dir)
  const present = GENERATED_PATHS.filter((file) => fs.existsSync(path.join(dir, file)))
  const changed = run(dir, ['diff', '--quiet', '--', ...present], { allowFailure: true }).status !== 0
  run(dir, ['add', '-A', '--', ...present])
  return changed || files.length > 0
}

function commitMerge(dir) {
  run(dir, [...AUTHOR, 'commit', '-q', '--no-verify', '--no-edit'])
}

function abortMerge(dir) {
  run(dir, ['merge', '--abort'], { allowFailure: true })
  run(dir, ['reset', '-q', '--hard'])
}

function mergeMain(options) {
  const { dir } = options
  if (isUpToDate(options)) {
    run(dir, ['checkout', '-q', '-B', options.branch, options.head])
    return { state: 'em-dia', files: [], regenerated: false }
  }
  const files = startMerge(options)
  const onlyGenerated = files.every(isGenerated)
  if (!onlyGenerated) {
    abortMerge(dir)
    return { state: 'conflito', files, regenerated: false }
  }
  let regenerated
  try {
    regenerated = regenerate(options, files)
  } catch (error) {
    console.log(error.message)
    abortMerge(dir)
    return { state: 'conflito', files, regenerated: false }
  }
  commitMerge(dir)
  return { state: 'atualizada', files, regenerated }
}

function filesUnder(dir, roots) {
  return roots.flatMap((root) => {
    const full = path.join(dir, root)
    if (!fs.existsSync(full)) return []
    if (!fs.lstatSync(full).isDirectory()) return [root]
    return filesUnder(dir, fs.readdirSync(full).map((name) => `${root}/${name}`))
  })
}

function writeFile(file, content) {
  fs.rmSync(file, { force: true })
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

const blob = (dir, object) => run(dir, ['cat-file', 'blob', object]).stdout

function useMainConfig(dir, main) {
  for (const file of filesUnder(dir, CONFIG_PATHS)) fs.rmSync(path.join(dir, file), { force: true })
  for (const file of lines(dir, ['ls-tree', '-r', '-z', '--name-only', main, '--', ...CONFIG_PATHS])) writeFile(path.join(dir, file), blob(dir, `${main}:${file}`))
}

function stageForAgent(options) {
  const { dir, main, aside } = options
  const files = isUpToDate(options) ? [] : startMerge(options)
  if (isUpToDate(options)) run(dir, ['checkout', '-q', '-B', options.branch, options.head])
  const held = files.filter((file) => isUnder(file, CONFIG_PATHS) && !isGenerated(file) && fs.existsSync(path.join(dir, file)))
  for (const file of held) writeFile(path.join(aside, file), fs.readFileSync(path.join(dir, file)))
  useMainConfig(dir, main)
  for (const file of files.filter((name) => isGenerated(name) && existsIn(dir, main, name))) writeFile(path.join(dir, file), blob(dir, `${main}:${file}`))
  writeFile(path.join(aside, STATE_FILE), JSON.stringify({ files, held }))
  return { files, aside: held }
}

function restoreConfig(dir, aside, held) {
  for (const file of filesUnder(dir, CONFIG_PATHS)) fs.rmSync(path.join(dir, file), { force: true })
  for (const file of lines(dir, ['ls-files', '-z', '--', ...CONFIG_PATHS])) {
    if (!held.includes(file) && existsIn(dir, '', file)) writeFile(path.join(dir, file), blob(dir, `:${file}`))
  }
  for (const file of held) writeFile(path.join(dir, file), fs.readFileSync(path.join(aside, file)))
}

function conflictsOf(dir, head, main) {
  const [tree, ...entries] = run(dir, ['merge-tree', '--write-tree', '-z', head, main], { allowFailure: true }).stdout.split('\0')
  const unmerged = entries.slice(0, entries.indexOf('')).map((entry) => entry.slice(entry.indexOf('\t') + 1))
  return { tree, files: [...new Set(unmerged)] }
}

function declaredActions(out) {
  try {
    const { conflicts } = JSON.parse(fs.readFileSync(path.join(out, RESULT_FILE), 'utf8'))
    return new Map(conflicts.map((conflict) => [conflict.file, conflict.action]))
  } catch {
    return new Map()
  }
}

function takeSide(dir, revision, file) {
  if (revision && existsIn(dir, revision, file)) {
    run(dir, ['--literal-pathspecs', 'checkout', '-q', revision, '--', file])
    return true
  }
  fs.rmSync(path.join(dir, file), { force: true })
  return false
}

function isJoined(dir, tree, file) {
  const full = path.join(dir, file)
  if (!fs.existsSync(full) || !fs.lstatSync(full).isFile()) return false
  if (MARKER_PATTERN.test(fs.readFileSync(full, 'utf8'))) return false
  const leftByGit = run(dir, ['rev-parse', '--verify', '-q', `${tree}:${file}`], { allowFailure: true }).stdout.trim()
  return run(dir, ['hash-object', '--', file]).stdout.trim() !== leftByGit
}

function resolveConflict({ dir, head, main }, tree, file, action) {
  if (action === 'juntei') return isJoined(dir, tree, file) ? { file, action } : null
  if (!SIDE_ACTIONS.includes(action)) return null
  const revision = { branch: head, principal: main }[action]
  const kept = takeSide(dir, revision, file)
  return { file, action: kept ? action : 'apagar' }
}

function finishAgent(options) {
  const { dir, head, main, aside, out } = options
  const { held } = JSON.parse(fs.readFileSync(path.join(aside, STATE_FILE), 'utf8'))
  const { tree, files } = conflictsOf(dir, head, main)
  restoreConfig(dir, aside, held)
  const merging = fs.existsSync(path.join(dir, '.git', 'MERGE_HEAD'))
  const declared = declaredActions(out || '')
  const sources = files.filter((file) => !isGenerated(file))
  const resolved = sources.map((file) => resolveConflict(options, tree, file, declared.get(file)))
  const unresolved = sources.filter((file, index) => !resolved[index])
  if (unresolved.length > 0 || (files.length > 0 && !merging)) {
    abortMerge(dir)
    return { state: 'conflito', files: unresolved, regenerated: false }
  }
  if (files.length > 0) run(dir, ['--literal-pathspecs', 'add', '-A', '--', ...files])
  run(dir, ['add', '-u'])
  const created = lines(dir, ['ls-files', '-z', '--others', '--exclude-standard']).filter((file) => !isUnder(file, CONFIG_PATHS))
  if (created.length > 0) run(dir, ['add', '--', ...created])
  const regenerated = regenerate(options, files.filter(isGenerated))
  if (!merging && run(dir, ['diff', '--cached', '--quiet'], { allowFailure: true }).status === 0) return { state: 'em-dia', files: [], regenerated: false }
  if (merging) commitMerge(dir)
  else run(dir, [...AUTHOR, 'commit', '-q', '--no-verify', '-m', 'Fix :bug: Corrige as checagens depois da junção'])
  return { state: 'atualizada', files, resolved, regenerated }
}

function bundleWork({ dir, branch, head, main }, outDir) {
  if (run(dir, ['rev-parse', branch]).stdout.trim() === head) return
  fs.mkdirSync(outDir, { recursive: true })
  run(dir, ['bundle', 'create', path.resolve(outDir, BUNDLE_FILE), branch, `^${head}`, `^${main}`])
}

function resumeSpecBranch(dir) {
  const head = run(dir, ['rev-parse', 'HEAD']).stdout.trim()
  const branch = run(dir, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim()
  if (mergeMain({ dir, branch, head, main: 'origin/main' }).state === 'conflito') process.exit(1)
}

function cli(mode) {
  const { BRANCH, HEAD_SHA, MAIN_SHA, ASIDE_DIR, OUT_DIR } = process.env
  const options = { dir: process.cwd(), branch: BRANCH, head: HEAD_SHA, main: MAIN_SHA, aside: ASIDE_DIR, out: OUT_DIR }
  if (mode === 'stage') return console.log(JSON.stringify(stageForAgent(options)))
  if (mode === 'resume') return resumeSpecBranch(process.cwd())
  const result = mode === 'finish' ? finishAgent(options) : mergeMain(options)
  writeFile(path.join(OUT_DIR, STATE_FILE), JSON.stringify(result))
  bundleWork(options, OUT_DIR)
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `state=${result.state}\n`)
}

if (require.main === module) {
  try {
    cli(process.argv[2])
  } catch (error) {
    console.log(`::error::${error.message}`)
    process.exit(1)
  }
}

module.exports = { mergeMain, stageForAgent, finishAgent, bundleWork }
