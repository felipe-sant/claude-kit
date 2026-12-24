const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { newIssueBranches, readExistingBranches, specBranchFromEnv, DESCRIPTION_FILE, REVIEW_BLOCKED_FILE, BRANCHES_FILE, BUNDLE_FILE } = require('./open-pull-request')
const { DATA_NAME } = require('./execution-report')
const { AGENT_RESULT_FILE } = require('./publish-agent-result')

const BASE_REF = 'origin/main'
const BUILD_STAGE = 'build'
const MERGED_HEAD_FILE = 'merged-head'

function git(...args) {
  const result = spawnSync('git', args, { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`O git falhou em ${args[0]}: ${result.stderr.trim()}`)
  return result.stdout.trim()
}

function copyRegularFile(source, target) {
  if (!fs.existsSync(source) || !fs.lstatSync(source).isFile()) return
  fs.copyFileSync(source, target)
}

function copySignal(source, target) {
  if (fs.existsSync(source)) fs.writeFileSync(target, '')
}

function readMergedHead() {
  const file = path.join(process.env.CHECK_DIR || '', MERGED_HEAD_FILE)
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : ''
}

function branchesToPackage(issueNumber) {
  if (process.env.STAGE === BUILD_STAGE) return [specBranchFromEnv(issueNumber)]
  const local = git('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean)
  return newIssueBranches(local, readExistingBranches(issueNumber), issueNumber)
}

function hasNewWork(branch) {
  if (process.env.STAGE !== BUILD_STAGE) return Number(git('rev-list', '--count', `${BASE_REF}..refs/heads/${branch}`)) > 0
  if (readMergedHead() === git('rev-parse', `refs/heads/${branch}`)) return false
  return Number(git('rev-list', '--count', `refs/heads/${branch}`, '--not', BASE_REF, `origin/${branch}`)) > 0
}

function exclusionsFor(branch) {
  return process.env.STAGE === BUILD_STAGE ? [`^${BASE_REF}`, `^origin/${branch}`] : [`^${BASE_REF}`]
}

function packageWork(outDir, issueNumber, contextDir, reportDir) {
  const branches = branchesToPackage(issueNumber)
  fs.mkdirSync(outDir, { recursive: true })
  copyRegularFile(path.join(contextDir, DESCRIPTION_FILE), path.join(outDir, DESCRIPTION_FILE))
  copySignal(path.join(contextDir, REVIEW_BLOCKED_FILE), path.join(outDir, REVIEW_BLOCKED_FILE))
  copyRegularFile(path.join(reportDir, DATA_NAME), path.join(outDir, DATA_NAME))
  copyRegularFile(path.join(contextDir, AGENT_RESULT_FILE), path.join(outDir, AGENT_RESULT_FILE))
  const withCommits = branches.filter(hasNewWork)
  if (withCommits.length > 0) {
    const [firstBranch] = withCommits
    git('bundle', 'create', path.resolve(outDir, BUNDLE_FILE), ...withCommits, ...exclusionsFor(firstBranch))
  }
  fs.writeFileSync(path.join(outDir, BRANCHES_FILE), JSON.stringify(branches))
}

if (require.main === module) {
  const [outDir, issueArgument, contextDir, reportDir] = process.argv.slice(2)
  try {
    packageWork(outDir, Number(issueArgument), contextDir, reportDir)
  } catch (error) {
    console.log(`::error::${error.message}`)
    process.exit(1)
  }
}

module.exports = { packageWork }
