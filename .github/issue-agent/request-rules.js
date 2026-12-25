const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { conflictsOf, isGenerated, mainConfig } = require('./request-prepare')
const { GRANTS_OR_RUNS, SYMLINK_MODE } = require('./request-instructions')

const WORKFLOW_FOLDER = '.github/workflows/'
const SPEC_FILE = /^\.specs\/.+\.md$/
const TEST_FILE = /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$/
const SWITCHED_OFF = /\b(test|it|describe|suite)\s*\.\s*(skip|only|todo)\b|\b(skip|only|todo)\s*:\s*true\b/g
const OWN_AUTOMATION = /^(\.github\/issue-agent\/|scripts\/)/
const GIT_HOOKS_FOLDER = '.githooks/'
const INSTALL_RECORD = '.claude/claude-kit.lock.json'
const RECORD_ONLY = /^(\.specs|\.changeset)\//
const SPEC_STATUS = /^> Status: *(\S+)/m
const SPEC_RULE = /^- \*\*((?:RN|CA)-\d+)\*\*.*$/gm
const OPEN_STATUS = 'em-revisao'
const TEST_DECLARATION = /(?<![\w.])(test|it)\s*(\.\s*(skip|only|todo)\s*)?\(\s*['"`]/g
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

const switchedOff = (text) => countOf(text, SWITCHED_OFF)

function losesTests({ tip }, changes, baseOf) {
  let balance = 0
  for (const { before, file } of changes) {
    if (TEST_FILE.test(before)) balance -= countOf(textAt(baseOf(before), before), TEST_DECLARATION)
    if (TEST_FILE.test(file)) balance += countOf(textAt(tip, file), TEST_DECLARATION)
  }
  return balance < 0
}

function scriptsOf(text) {
  try {
    return JSON.stringify(JSON.parse(text).scripts || {})
  } catch {
    return text
  }
}

function changesChecks({ tip }, changes, baseOf) {
  return changes.some(({ before, file }) => [before, file].some((name) => path.posix.basename(name) === 'package.json') && scriptsOf(textAt(baseOf(before), before)) !== scriptsOf(textAt(tip, file)))
}

function loosensTests({ tip }, changes, baseOf) {
  return changes.some(({ status, before, file }) => {
    if (!TEST_FILE.test(before)) return false
    if (status === 'D' || !TEST_FILE.test(file)) return true
    return switchedOff(textAt(tip, file)) > switchedOff(textAt(baseOf(before), before))
  }) || changes.some(({ status, file }) => status === 'A' && TEST_FILE.test(file) && switchedOff(textAt(tip, file)) > 0)
}

function rulesOf(text) {
  const rules = new Map()
  for (const [line, id] of (text || '').matchAll(SPEC_RULE)) rules.set(id, `${rules.get(id) || ''}${line.trimEnd()}\n`)
  return rules
}

const statusOf = (text) => SPEC_STATUS.exec(text || '')?.[1] || ''

function specChanges({ tip, approvedSpec }, changes, baseOf) {
  const report = { statusChanged: false, ids: new Set() }
  for (const { before, file } of changes.filter((change) => SPEC_FILE.test(change.before) || SPEC_FILE.test(change.file))) {
    const old = textAt(baseOf(before), before)
    const next = textAt(tip, file)
    if (old === null) {
      report.statusChanged = report.statusChanged || ![OPEN_STATUS, ''].includes(statusOf(next))
      continue
    }
    if (next !== null && statusOf(next) !== statusOf(old)) report.statusChanged = true
    if (before !== approvedSpec && [OPEN_STATUS, ''].includes(statusOf(old))) continue
    const [was, is] = [rulesOf(old), rulesOf(next)]
    for (const id of new Set([...was.keys(), ...is.keys()])) if (was.get(id) !== is.get(id)) report.ids.add(id)
  }
  return { statusChanged: report.statusChanged, ids: [...report.ids] }
}

const isLink = (revision, file) => git('ls-tree', revision, '--', `:(literal)${file}`).stdout.startsWith(`${SYMLINK_MODE} `)

const isOneSideOf = ({ head, main, tip }, file) => [head, main].map((revision) => objectAt(revision, file)).includes(objectAt(tip, file))

function touchesOwnerConfig(work, changes, config, conflicted) {
  return changes.some(({ before, file }) => [before, file].some((name) => {
    if (name.startsWith(GIT_HOOKS_FOLDER)) return !conflicted.has(name) || !isOneSideOf(work, name)
    if (conflicted.has(name)) return false
    if (GRANTS_OR_RUNS.test(name)) return true
    if (isGenerated(name) || !config.isProtected(name)) return false
    return !config.isEditable(name) || isLink(work.tip, name)
  }))
}

function inspectWork(work) {
  const { head, main, tip } = work
  const pure = conflictsOf(process.cwd(), head, main)
  const conflicted = new Set(pure.files)
  const changes = changesBetween(pure.tree, tip)
  const baseOf = (file) => (conflicted.has(file) ? head : pure.tree)
  const config = mainConfig(process.cwd(), main)
  const own = changes.filter(({ file }) => !isGenerated(file) && !conflicted.has(file))
  return {
    workflow: workflowProblem(work, changes, conflicted),
    loosened: loosensTests(work, own, baseOf) || losesTests(work, own, baseOf),
    checksChanged: changesChecks(work, own, baseOf),
    spec: specChanges(work, changes, baseOf),
    files: own.map(({ file }) => file),
    codeChanged: own.some(({ file }) => !RECORD_ONLY.test(file)),
    ownerOnly: touchesOwnerConfig(work, changes, config, conflicted),
    ownAutomation: changes.some(({ file }) => file !== INSTALL_RECORD && (OWN_AUTOMATION.test(file) || config.isProtected(file)))
  }
}

function refusalOf({ spec, loosened, checksChanged, codeChanged, ownerOnly }, { agent, confirmable }) {
  if (ownerOnly) return 'configuracao-do-dono'
  if (loosened) return 'teste-afrouxado'
  if (checksChanged) return 'checagens-alteradas'
  if (spec.statusChanged) return 'status-alterado'
  const confirmed = agent.result.confirmed === true ? confirmable.split(',') : []
  if (spec.ids.some((id) => !confirmed.includes(id))) return 'spec-aprovada'
  if (!codeChanged) return ''
  if (!agent.reviewed) return 'sem-revisao'
  return agent.result.review === APPROVED_REVIEW ? '' : 'revisao-bloqueio'
}

module.exports = { inspectWork, refusalOf }
