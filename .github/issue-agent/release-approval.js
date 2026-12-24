const fs = require('node:fs')
const path = require('node:path')
const { request } = require('./select-issues')
const { removeIssueLabel } = require('./update-spec-pull-request')
const { SPEC_APPROVED_LABEL, BLOCK_LABELS, WORKFLOW_REFUSED_FILE } = require('./issue-vocabulary')

const API_URL = 'https://api.github.com'
const BUILD_SIZE_LABEL = 'Size: M'
const ABSENT = 'absent'
const KEPT = 'kept'
const RELEASED = 'released'
const FAILED = 'failed'

function approvalDecision(labels, refused = false) {
  if (!labels.includes(SPEC_APPROVED_LABEL)) return ABSENT
  if (refused) return RELEASED
  const blocked = BLOCK_LABELS.some((label) => labels.includes(label))
  return labels.includes(BUILD_SIZE_LABEL) && !blocked ? RELEASED : KEPT
}

async function settleApproval(token, repository, issueNumber, refused = false) {
  const issue = await request(token, `${API_URL}/repos/${repository}/issues/${issueNumber}`)
  const decision = approvalDecision(issue.labels.map((label) => label.name), refused)
  if (decision !== RELEASED) return decision
  await removeIssueLabel(token, repository, issueNumber, SPEC_APPROVED_LABEL)
  return RELEASED
}

function wasRefused() {
  return Boolean(process.env.CHECK_DIR) && fs.existsSync(path.join(process.env.CHECK_DIR, WORKFLOW_REFUSED_FILE))
}

function recordApproval(value) {
  if (!process.env.GITHUB_OUTPUT) return
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `approval=${value}\n`)
}

async function main() {
  const [issueArgument] = process.argv.slice(2)
  if (!/^[1-9][0-9]*$/.test(issueArgument || '')) throw new Error('Informe o número da issue.')
  try {
    const outcome = await settleApproval(process.env.GITHUB_TOKEN, process.env.GITHUB_REPOSITORY, Number(issueArgument), wasRefused())
    recordApproval(outcome)
    console.log(`Aprovação da issue ${issueArgument}: ${outcome}.`)
  } catch (error) {
    recordApproval(FAILED)
    throw error
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.log(`::error::${error.message}`)
    process.exit(1)
  })
}

module.exports = { settleApproval, approvalDecision, ABSENT, KEPT, RELEASED, FAILED }
