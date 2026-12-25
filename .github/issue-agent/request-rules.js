const { spawnSync } = require('node:child_process')
const { conflictsOf, isGenerated, mainConfig } = require('./request-prepare')
const { GRANTS_OR_RUNS, SYMLINK_MODE } = require('./request-instructions')
const { readRules, UNREAD } = require('./request-spec')
const { isRunTest, isCheckConfig, isManifest, entriesOf } = require('./request-checks')

const WORKFLOW_FOLDER = '.github/workflows/'
const SPEC_FILE = /^\.specs\/.+\.md$/
const TEST_FILE = /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$/
const SWITCHED_OFF = /\.\s*(skip|only|todo|runOnly)\s*\(|\b(skip|only|todo)\b\s*:(?!\s*(false|undefined|null)\b)|[{,]\s*(skip|only|todo)\s*[,}]/
const COMMENT_LINE = /^\s*\/\//
const OWN_AUTOMATION = /^(\.github\/issue-agent\/|scripts\/)/
const GIT_HOOKS_FOLDER = '.githooks/'
const INSTALL_RECORD = '.claude/claude-kit.lock.json'
const RECORD_ONLY = /^(\.specs|\.changeset)\//
const SPEC_STATUS = /^> Status: *(\S+)/m
const OPEN_STATUS = 'em-revisao'
const TEST_DECLARATION = /(?<![\w.])(test|it)\s*(\.\s*(skip|only|todo)\s*)?\(\s*['"`]/g
const TEST_NAME = /(?<![\w.])(?:test|it)\s*(?:\.\s*\w+\s*)?\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g
const APPROVED_REVIEW = 'aprovada'

const git = (...args) => spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1024 * 1024 * 64 })

function output(...args) {
  const result = git(...args)
  if (result.status !== 0) throw new Error(`O git falhou em ${args[0]}: ${result.stderr.trim()}`)
  return result.stdout
}

const textAt = (revision, file) => {
  const shown = git('cat-file', 'blob', `${revision}:${file}`)
  return shown.status === 0 ? shown.stdout : null
}

const objectAt = (revision, file) => git('rev-parse', '--verify', '-q', `${revision}:${file}`).stdout.trim()

function changesBetween(from, to) {
  const fields = output('diff', '--name-status', '-M', '-z', from, to).split('\0').filter(Boolean)
  const changes = []
  while (fields.length > 0) {
    const status = fields.shift()[0]
    const before = fields.shift()
    changes.push({ status, before, file: status === 'R' || status === 'C' ? fields.shift() : before })
  }
  return changes
}

function workflowProblem({ head, main, tip }, changes, conflicted) {
  const touched = changes.flatMap((change) => [change.before, change.file]).filter((file) => file.startsWith(WORKFLOW_FOLDER))
  for (const file of new Set(touched)) {
    const [sent, ofBranch, ofMain] = [tip, head, main].map((revision) => objectAt(revision, file))
    if (conflicted.has(file) && (sent === ofBranch || sent === ofMain)) continue
    return sent === ofBranch && sent !== ofMain ? 'workflow-desfeito' : 'workflow'
  }
  return ''
}

const countOf = (text, pattern) => (text || '').match(pattern)?.length || 0

function liveLines(text) {
  let open = false
  return (text || '').split('\n').filter((line) => {
    const starts = line.trimStart().startsWith('/*')
    const hidden = open || starts || COMMENT_LINE.test(line)
    if (open || starts) open = !line.includes('*/')
    return !hidden
  })
}

const liveText = (text) => liveLines(text).join('\n')

const switchedOff = (text) => liveLines(text).filter((line) => SWITCHED_OFF.test(line)).map((line) => line.trim())

const namesIn = (text) => new Set([...liveText(text).matchAll(TEST_NAME)].map((match) => match[2]))

function namesOfBothSides({ head, main }, file) {
  const root = output('merge-base', head, main).trim()
  const [before, ofBranch, ofMain] = [root, head, main].map((revision) => namesIn(textAt(revision, file)))
  const removed = (side) => [...before].filter((name) => !side.has(name))
  const gone = new Set([...removed(ofBranch), ...removed(ofMain)])
  return [...new Set([...ofBranch, ...ofMain])].filter((name) => !gone.has(name))
}

function missingNames(work, file, sentFile, bases) {
  const known = bases.length > 1 ? namesOfBothSides(work, file) : [...namesIn(textAt(bases[0], file))]
  const sent = namesIn(textAt(work.tip, sentFile))
  return known.filter((name) => !sent.has(name))
}

const droppedTests = (work, changes, basesOf) => changes.filter(({ before }) => isRunTest(before)).flatMap(({ before, file }) => missingNames(work, before, file, basesOf(before)).map((name) => ({ name, file: before })))

function losesTests(work, changes, basesOf) {
  let balance = 0
  for (const { before, file } of changes) {
    if (basesOf(before).length > 1) continue
    if (isRunTest(before)) balance -= countOf(liveText(textAt(basesOf(before)[0], before)), TEST_DECLARATION)
    if (isRunTest(file)) balance += countOf(liveText(textAt(work.tip, file)), TEST_DECLARATION)
  }
  return balance < 0
}

function manifestOf(text) {
  try {
    return JSON.parse(text || '{}')
  } catch {
    return null
  }
}

function changesManifestEntries(sent, bases) {
  if (sent === null || bases.includes(null)) return true
  const [after, ...before] = [sent, ...bases].map(entriesOf)
  const names = new Set([after, ...before].flatMap((entries) => [...entries.keys()]))
  return [...names].some((name) => !before.some((base) => base.get(name) === after.get(name)))
}

function changesChecks({ tip }, changes, basesOf) {
  return changes.some(({ before, file }) => [before, file].some((name) => {
    if (isCheckConfig(name)) return true
    return isManifest(name) && changesManifestEntries(manifestOf(textAt(tip, file)), basesOf(before).map((revision) => manifestOf(textAt(revision, before))))
  }))
}

function loosensTests({ tip }, changes, basesOf) {
  return changes.some(({ status, before, file }) => {
    if (!TEST_FILE.test(before) && !TEST_FILE.test(file)) return false
    if (TEST_FILE.test(before) && (status === 'D' || !TEST_FILE.test(file))) return true
    if (isRunTest(before) && !isRunTest(file)) return true
    const known = new Set(status === 'A' ? [] : basesOf(before).flatMap((revision) => switchedOff(textAt(revision, before))))
    return switchedOff(textAt(tip, file)).some((line) => !known.has(line))
  })
}

const statusOf = (text) => SPEC_STATUS.exec(text || '')?.[1] || ''

const specText = (tip, file) => (SPEC_FILE.test(file) ? textAt(tip, file) : null)

function specChanges({ tip, approvedSpec }, changes, basesOf) {
  const report = { statusChanged: false, ids: new Set() }
  for (const { before, file } of changes.filter((change) => SPEC_FILE.test(change.before) || SPEC_FILE.test(change.file))) {
    const olds = SPEC_FILE.test(before) ? basesOf(before).map((revision) => textAt(revision, before)).filter((text) => text !== null) : []
    const next = specText(tip, file)
    if (olds.length === 0) {
      report.statusChanged = report.statusChanged || ![OPEN_STATUS, ''].includes(statusOf(next))
      continue
    }
    if (next !== null && !olds.map(statusOf).includes(statusOf(next))) report.statusChanged = true
    if (before !== approvedSpec && olds.every((old) => statusOf(old) === OPEN_STATUS)) continue
    const was = olds.map(readRules)
    const is = readRules(next)
    for (const id of new Set([...was, is].flatMap((rules) => [...rules.keys()]))) if (!was.some((rules) => rules.get(id) === is.get(id))) report.ids.add(id)
  }
  return { statusChanged: report.statusChanged, ids: [...report.ids] }
}

const isLink = (revision, file) => git('ls-tree', revision, '--', `:(literal)${file}`).stdout.startsWith(`${SYMLINK_MODE} `)

const isOneSideOf = ({ head, main, tip }, file) => [head, main].map((revision) => objectAt(revision, file)).includes(objectAt(tip, file))

function touchesOwnerConfig(work, changes, config) {
  return changes.some(({ before, file }) => [before, file].some((name) => {
    if (name.startsWith(GIT_HOOKS_FOLDER) || GRANTS_OR_RUNS.test(name)) return true
    if (isGenerated(name) || !config.isProtected(name)) return false
    return !config.isEditable(name) || isLink(work.tip, name)
  }))
}

const lostInJunction = (work, changes, basesOf) => droppedTests(work, changes.filter(({ before }) => basesOf(before).length > 1), basesOf)

function inspectWork(work) {
  const { head, main, tip } = work
  const pure = conflictsOf(process.cwd(), head, main)
  const conflicted = new Set(pure.files)
  const changes = changesBetween(pure.tree, tip)
  const basesOf = (file) => (conflicted.has(file) ? [head, main] : [pure.tree])
  const written = changes.filter(({ file }) => !conflicted.has(file) || !isOneSideOf(work, file))
  const own = written.filter(({ file }) => !isGenerated(file))
  const config = mainConfig(process.cwd(), main)
  const lostTests = lostInJunction(work, own, basesOf)
  return {
    workflow: workflowProblem(work, changes, conflicted),
    loosened: loosensTests(work, own, basesOf) || losesTests(work, own, basesOf) || lostTests.length > 0,
    lostTests,
    checksChanged: changesChecks(work, own, basesOf),
    spec: specChanges(work, written, basesOf),
    files: own.map(({ file }) => file),
    droppedTests: droppedTests(work, changes, basesOf),
    codeChanged: own.some(({ file }) => !RECORD_ONLY.test(file)),
    ownerOnly: touchesOwnerConfig(work, written, config),
    ownAutomation: changes.some(({ file }) => file !== INSTALL_RECORD && (OWN_AUTOMATION.test(file) || config.isProtected(file)))
  }
}

function refusalOf({ spec, loosened, checksChanged, codeChanged, ownerOnly }, { agent, confirmable }) {
  if (ownerOnly) return 'configuracao-do-dono'
  if (loosened) return 'teste-afrouxado'
  if (checksChanged) return 'checagens-alteradas'
  if (spec.statusChanged) return 'status-alterado'
  if (spec.ids.includes(UNREAD)) return 'spec-ilegivel'
  const confirmed = agent.result.confirmed === true ? confirmable.split(',') : []
  if (spec.ids.some((id) => !confirmed.includes(id))) return 'spec-aprovada'
  if (!codeChanged) return ''
  if (!agent.reviewed) return 'sem-revisao'
  return agent.result.review === APPROVED_REVIEW ? '' : 'revisao-bloqueio'
}

module.exports = { inspectWork, refusalOf }
