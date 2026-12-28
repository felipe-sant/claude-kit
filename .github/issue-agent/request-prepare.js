const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { GENERATED_PATHS } = require('../../.githooks/check-sync')
const { BUNDLE_FILE } = require('./open-pull-request')
const { pullRequestChanges, conflictSides } = require('./request-pull')
const { parseResult } = require('./request-contract')
const { isUnder, isConfigName, protectedRoots, isEditableInstruction, SYMLINK_MODE } = require('./request-instructions')

const EXECUTABLE_MODE = '100755'
const AUTHOR = ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', '-c', 'core.hooksPath=/dev/null']
const MARKER_PATTERN = /^(<{7}|>{7})( |$)/m
const STATE_FILE = 'state.json'
const RESULT_FILE = 'result.json'
const PULL_FILE = 'pull-request.json'
const SIDES_FILE = 'lados.json'
const PROPOSALS_FOLDER = 'mudancas'
const PROPOSAL_SUFFIX = '.proposta'
const SIDE_ACTIONS = ['branch', 'principal', 'apagar']
const SIDE_STAGES = { branch: '2', principal: '3' }

function run(dir, args, { allowFailure = false } = {}) {
  const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8', maxBuffer: 1024 * 1024 * 64 })
  if (result.status !== 0 && !allowFailure) throw new Error(`O git falhou em ${args[0]}: ${result.stderr.trim()}`)
  return result
}

const lines = (dir, args) => run(dir, args).stdout.split('\0').filter(Boolean)

const splitEntry = (entry) => {
  const tab = entry.indexOf('\t')
  return [entry.slice(0, tab), entry.slice(tab + 1)]
}

const conflicted = (dir) => lines(dir, ['diff', '--name-only', '-z', '--diff-filter=U'])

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

function writeFile(file, content, mode) {
  fs.rmSync(file, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(file), { recursive: true })
  if (mode === SYMLINK_MODE) return fs.symlinkSync(content.toString('utf8'), file)
  fs.writeFileSync(file, content)
  if (mode === EXECUTABLE_MODE) fs.chmodSync(file, 0o755)
}

const blob = (dir, object) => {
  const result = spawnSync('git', ['cat-file', 'blob', object], { cwd: dir, maxBuffer: 1024 * 1024 * 64 })
  if (result.status !== 0) throw new Error(`O git não leu ${object}.`)
  return result.stdout
}

const ancestorsOf = (file) => file.split('/').slice(0, -1).map((part, index, parts) => parts.slice(0, index + 1).join('/'))

function clearBlockedParents(dir, file) {
  const blocked = ancestorsOf(file).find((parent) => {
    const status = fs.lstatSync(path.join(dir, parent), { throwIfNoEntry: false })
    return status && !status.isDirectory()
  })
  if (blocked) fs.rmSync(path.join(dir, blocked), { force: true })
}

function mainConfig(dir, main) {
  const entries = new Map(lines(dir, ['ls-tree', '-r', '-z', main]).map((line) => {
    const [meta, file] = splitEntry(line)
    const [mode, type, object] = meta.split(' ')
    return [file, { mode, type, object }]
  }))
  const roots = protectedRoots(entries, (file) => blob(dir, entries.get(file).object))
  const isProtected = (file) => isConfigName(file) || isUnder(file, roots)
  const files = [...entries.keys()].filter((file) => isProtected(file) && entries.get(file).type === 'blob')
  const isEditable = (file) => !isGenerated(file) && isEditableInstruction(file, roots)
  return { entries, files, isProtected, isEditable }
}

function removeProtected(dir, isProtected) {
  for (const file of lines(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).filter(isProtected)) {
    if (!ancestorsOf(file).some((parent) => fs.lstatSync(path.join(dir, parent), { throwIfNoEntry: false })?.isSymbolicLink())) fs.rmSync(path.join(dir, file), { recursive: true, force: true })
  }
}

function useMainConfig(dir, { entries, files, isProtected }) {
  removeProtected(dir, isProtected)
  for (const file of files) {
    clearBlockedParents(dir, file)
    writeFile(path.join(dir, file), blob(dir, entries.get(file).object), entries.get(file).mode)
  }
}

function stageForAgent(options) {
  const { dir, main, aside } = options
  writeFile(path.join(aside, PULL_FILE), pullRequestChanges({ ...options, isGenerated }))
  const behind = !isUpToDate(options)
  const files = behind ? startMerge(options) : []
  const disputed = files.filter((file) => !isGenerated(file))
  if (disputed.length > 0) writeFile(path.join(aside, SIDES_FILE), conflictSides(options, disputed))
  if (!behind) run(dir, ['checkout', '-q', '-B', options.branch, options.head])
  const config = mainConfig(dir, main)
  const held = files.filter((file) => config.isProtected(file) && !isGenerated(file) && fs.existsSync(path.join(dir, file)))
  for (const file of held) writeFile(path.join(aside, file), fs.readFileSync(path.join(dir, file)))
  offerProposals(options, config, files)
  useMainConfig(dir, config)
  for (const file of files.filter((name) => isGenerated(name) && existsIn(dir, main, name))) writeFile(path.join(dir, file), blob(dir, `${main}:${file}`))
  writeFile(path.join(aside, STATE_FILE), JSON.stringify({ files, held }))
  return { files, aside: held }
}

const isPlainPath = (file) => typeof file === 'string' && !path.posix.isAbsolute(file) && path.posix.normalize(file) === file && !file.split('/').includes('..')

const statusAt = (dir, file) => fs.lstatSync(path.join(dir, file), { throwIfNoEntry: false })

const isReachedDirectly = (dir, file) => ancestorsOf(file).every((parent) => statusAt(dir, parent)?.isDirectory() !== false)

const isWritable = (dir, file) => isReachedDirectly(dir, file) && statusAt(dir, file)?.isFile() !== false

const proposalOf = (file) => `${PROPOSALS_FOLDER}/${file}${PROPOSAL_SUFFIX}`

const isProposed = (aside, file) => isReachedDirectly(aside, proposalOf(file)) && statusAt(aside, proposalOf(file))?.isFile() === true

function offerProposals({ dir, aside }, config, conflictFiles) {
  const present = lines(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
  for (const file of new Set(present.filter((name) => config.isEditable(name) && !conflictFiles.includes(name)))) {
    if (isWritable(dir, file) && statusAt(dir, file)) writeFile(path.join(aside, proposalOf(file)), fs.readFileSync(path.join(dir, file)))
  }
}

function proposalsIn(aside, folder = PROPOSALS_FOLDER) {
  if (!statusAt(aside, folder)?.isDirectory()) return []
  return fs.readdirSync(path.join(aside, folder), { withFileTypes: true }).flatMap((entry) => {
    const inside = `${folder}/${entry.name}`
    if (entry.isDirectory()) return proposalsIn(aside, inside)
    return entry.isFile() && inside.endsWith(PROPOSAL_SUFFIX) ? [inside.slice(PROPOSALS_FOLDER.length + 1, -PROPOSAL_SUFFIX.length)] : []
  })
}

const differsFromBranch = (dir, aside, file) => !contentAt(dir, file)?.equals(fs.readFileSync(path.join(aside, proposalOf(file))))

function applyProposals({ dir, aside }, config, conflictFiles, declared) {
  const applied = []
  const rejected = []
  for (const file of declared.filter((name) => !conflictFiles.includes(name) || isGenerated(name))) {
    const accepted = isPlainPath(file) && config.isEditable(file) && isWritable(dir, file) && isProposed(aside, file)
    if (!accepted) rejected.push(file)
    else if (differsFromBranch(dir, aside, file)) {
      writeFile(path.join(dir, file), fs.readFileSync(path.join(aside, proposalOf(file))))
      applied.push(file)
    }
  }
  const undeclared = proposalsIn(aside).filter((file) => !declared.includes(file) && differsFromBranch(dir, aside, file))
  return { applied, rejected, undeclared }
}

function contentAt(dir, file) {
  const status = fs.lstatSync(path.join(dir, file), { throwIfNoEntry: false })
  if (status?.isSymbolicLink()) return Buffer.from(fs.readlinkSync(path.join(dir, file)))
  return status?.isFile() ? fs.readFileSync(path.join(dir, file)) : null
}

function discardedEdits(dir, { entries, files, isProtected }) {
  const changed = files.filter((file) => !contentAt(dir, file)?.equals(blob(dir, entries.get(file).object)))
  const added = lines(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']).filter((file) => isProtected(file) && !entries.has(file) && contentAt(dir, file))
  return [...new Set([...changed, ...added])]
}

const isCopied = (aside, file) => fs.lstatSync(path.join(aside, file), { throwIfNoEntry: false })?.isFile() === true

function restoreConfig({ dir, main, aside }, conflictFiles) {
  const config = mainConfig(dir, main)
  const held = conflictFiles.filter((file) => config.isProtected(file) && !isGenerated(file) && isCopied(aside, file))
  removeProtected(dir, config.isProtected)
  const parents = new Set(config.files.flatMap(ancestorsOf))
  const committed = lines(dir, ['ls-files', '-z', '-s']).map(splitEntry).filter(([meta]) => meta.endsWith(' 0')).map(([, file]) => file)
  for (const file of committed.filter((name) => !held.includes(name) && (config.isProtected(name) || parents.has(name)))) {
    clearBlockedParents(dir, file)
    fs.rmSync(path.join(dir, file), { recursive: true, force: true })
    run(dir, ['checkout-index', '-f', '--', file])
  }
  for (const file of held) {
    clearBlockedParents(dir, file)
    writeFile(path.join(dir, file), fs.readFileSync(path.join(aside, file)))
  }
  return config
}

function conflictsOf(dir, head, main) {
  const merged = run(dir, ['merge-tree', '--write-tree', '-z', head, main], { allowFailure: true })
  if ((merged.status !== 0 && merged.status !== 1) || !merged.stdout) throw new Error(`O git falhou em merge-tree: ${merged.stderr.trim()}`)
  const [tree, ...entries] = merged.stdout.split('\0')
  const stages = new Map()
  for (const entry of entries.slice(0, entries.indexOf(''))) {
    const [meta, file] = splitEntry(entry)
    stages.set(file, [...(stages.get(file) || []), meta.split(' ')[2]])
  }
  return { tree, stages, files: [...stages.keys()] }
}

function declaredInstructions(out) {
  try {
    const { instructions } = JSON.parse(fs.readFileSync(path.join(out, RESULT_FILE), 'utf8'))
    return Array.isArray(instructions) ? [...new Set(instructions.filter((file) => typeof file === 'string'))] : []
  } catch {
    return []
  }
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

const isRenamedAway = (dir, revision, stages, action) => stages.includes(SIDE_STAGES[action]) && !existsIn(dir, revision.name, revision.file)

function resolveConflict({ dir, head, main }, { tree, stages }, file, action) {
  if (action === 'juntei') return isJoined(dir, tree, file) ? { file, action } : null
  if (!SIDE_ACTIONS.includes(action)) return null
  const revision = { branch: head, principal: main }[action]
  if (isRenamedAway(dir, { name: revision, file }, stages.get(file), action)) return { file, renamed: true }
  const kept = takeSide(dir, revision, file)
  return { file, action: kept ? action : 'apagar' }
}

const kindOf = (status) => {
  if (!status) return 'ausente'
  if (status.isSymbolicLink()) return 'atalho'
  return status.mode & 0o111 ? 'executavel' : 'arquivo'
}

function snapshotOf({ dir, aside }) {
  const inFolder = new Set(lines(dir, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']))
  const entries = [...[...inFolder].map((file) => [dir, file]), ...proposalsIn(aside).map((file) => [aside, proposalOf(file)])]
  const digest = crypto.createHash('sha256')
  for (const [root, file] of entries.sort(([, first], [, second]) => first.localeCompare(second))) {
    const content = contentAt(root, file) || Buffer.alloc(0)
    digest.update(JSON.stringify([file, kindOf(statusAt(root, file)), content.length]))
    digest.update(content)
  }
  return digest.digest('hex')
}

function asksOnlyAnAnswer(out) {
  try {
    return parseResult(fs.readFileSync(path.join(out, RESULT_FILE), 'utf8'))?.update === false
  } catch {
    return false
  }
}

const isLeftAsStaged = (options) => Boolean(options.baseline) && snapshotOf(options) === options.baseline

function finishAgent(options) {
  const { dir, head, main, out } = options
  const conflicts = conflictsOf(dir, head, main)
  const { files } = conflicts
  if (files.length === 0 && asksOnlyAnAnswer(out || '') && isLeftAsStaged(options)) return { state: 'sem-envio', files: [], regenerated: false }
  const edited = discardedEdits(dir, mainConfig(dir, main))
  const config = restoreConfig(options, files)
  const { isProtected } = config
  const merging = fs.existsSync(path.join(dir, '.git', 'MERGE_HEAD'))
  const declared = declaredActions(out || '')
  const sources = files.filter((file) => !isGenerated(file))
  const outcomes = sources.map((file) => resolveConflict(options, conflicts, file, declared.get(file)))
  const unresolved = sources.filter((file, index) => !outcomes[index] || outcomes[index].renamed)
  const renamed = sources.filter((file, index) => outcomes[index]?.renamed)
  const failed = unresolved.length > 0 || (files.length > 0 && !merging)
  const proposals = failed ? { applied: [], rejected: [], undeclared: [] } : applyProposals(options, config, files, declaredInstructions(out || ''))
  const discarded = [...new Set([...edited, ...proposals.undeclared])]
  const noted = { ...(discarded.length > 0 ? { discarded } : {}), ...(proposals.rejected.length > 0 ? { rejected: proposals.rejected } : {}) }
  if (failed) {
    abortMerge(dir)
    return { state: 'conflito', files: unresolved, ...(renamed.length > 0 ? { renamed } : {}), regenerated: false, ...noted }
  }
  if (files.length > 0) run(dir, ['--literal-pathspecs', 'add', '-A', '--', ...files])
  run(dir, ['add', '-u'])
  const created = lines(dir, ['ls-files', '-z', '--others', '--exclude-standard']).filter((file) => !isProtected(file))
  if (created.length > 0) run(dir, ['add', '--', ...created])
  if (proposals.applied.length > 0) run(dir, ['--literal-pathspecs', 'add', '-f', '--', ...proposals.applied])
  const regenerated = regenerate(options, files.filter(isGenerated))
  if (!merging && run(dir, ['diff', '--cached', '--quiet'], { allowFailure: true }).status === 0) return { state: 'em-dia', files: [], regenerated: false, ...noted }
  if (merging) commitMerge(dir)
  else run(dir, [...AUTHOR, 'commit', '-q', '--no-verify', '-m', 'Fix :bug: Faz o trabalho pedido no pull request'])
  return { state: 'atualizada', files, resolved: outcomes, regenerated, ...noted }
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
  const { BRANCH, HEAD_SHA, MAIN_SHA, BASE_SHA, ASIDE_DIR, OUT_DIR, BASELINE, GITHUB_OUTPUT } = process.env
  const options = { dir: process.cwd(), branch: BRANCH, head: HEAD_SHA, main: MAIN_SHA, base: BASE_SHA, aside: ASIDE_DIR, out: OUT_DIR, baseline: BASELINE }
  if (mode === 'stage') {
    console.log(JSON.stringify(stageForAgent(options)))
    if (GITHUB_OUTPUT) fs.appendFileSync(GITHUB_OUTPUT, `baseline=${snapshotOf(options)}\n`)
    return
  }
  if (mode === 'resume') return resumeSpecBranch(process.cwd())
  const result = mode === 'finish' ? finishAgent(options) : mergeMain(options)
  writeFile(path.join(OUT_DIR, STATE_FILE), JSON.stringify(result))
  bundleWork(options, OUT_DIR)
  if (GITHUB_OUTPUT) fs.appendFileSync(GITHUB_OUTPUT, `state=${result.state}\n`)
}

if (require.main === module) {
  try {
    cli(process.argv[2])
  } catch (error) {
    console.log(`::error::${error.message}`)
    process.exit(1)
  }
}

module.exports = { mergeMain, stageForAgent, snapshotOf, finishAgent, bundleWork, conflictsOf, isGenerated, mainConfig }
