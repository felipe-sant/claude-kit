const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { newIssueBranches, readExistingBranches, DESCRIPTION_FILE, REVIEW_BLOCKED_FILE, BRANCHES_FILE, BUNDLE_FILE } = require('./open-pull-request')
const { DATA_NAME } = require('./execution-report')
const { AGENT_RESULT_FILE } = require('./publish-agent-result')

const BASE_REF = 'origin/main'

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

function packageWork(outDir, issueNumber, contextDir, reportDir) {
  const local = git('for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean)
  const branches = newIssueBranches(local, readExistingBranches(issueNumber), issueNumber)
  fs.mkdirSync(outDir, { recursive: true })
  copyRegularFile(path.join(contextDir, DESCRIPTION_FILE), path.join(outDir, DESCRIPTION_FILE))
  copySignal(path.join(contextDir, REVIEW_BLOCKED_FILE), path.join(outDir, REVIEW_BLOCKED_FILE))
  copyRegularFile(path.join(reportDir, DATA_NAME), path.join(outDir, DATA_NAME))
  copyRegularFile(path.join(contextDir, AGENT_RESULT_FILE), path.join(outDir, AGENT_RESULT_FILE))
  const withCommits = branches.filter((branch) => Number(git('rev-list', '--count', `${BASE_REF}..refs/heads/${branch}`)) > 0)
  if (withCommits.length > 0) git('bundle', 'create', path.resolve(outDir, BUNDLE_FILE), ...withCommits, `^${BASE_REF}`)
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
