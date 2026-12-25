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
const NUMBER_PATTERN = /^[1-9][0-9]*$/

function approvalDecision(issueLabels, pullLabels, refused = false) {
  if (!pullLabels.includes(SPEC_APPROVED_LABEL)) return ABSENT
  if (refused) return RELEASED
  const blocked = BLOCK_LABELS.some((label) => issueLabels.includes(label))
  return issueLabels.includes(BUILD_SIZE_LABEL) && !blocked ? RELEASED : KEPT
}

async function labelsOfNumber(token, repository, number) {
  const item = await request(token, `${API_URL}/repos/${repository}/issues/${number}`)
  return item.labels.map((label) => label.name)
}

async function settleApproval(token, repository, issueNumber, pullNumber, refused = false) {
  const issueLabels = await labelsOfNumber(token, repository, issueNumber)
  const decision = approvalDecision(issueLabels, await labelsOfNumber(token, repository, pullNumber), refused)
  if (decision !== RELEASED) return decision
  await removeIssueLabel(token, repository, pullNumber, SPEC_APPROVED_LABEL)
  return RELEASED
}

function wasRefused() {
  return Boolean(process.env.CHECK_DIR) && fs.existsSync(path.join(process.env.CHECK_DIR, WORKFLOW_REFUSED_FILE))
}

function specPullFromEnv() {
  const value = process.env.SPEC_PULL || ''
  if (!NUMBER_PATTERN.test(value)) throw new Error('Informe o número do pull request da especificação.')
  return Number(value)
}

function recordApproval(value) {
  if (!process.env.GITHUB_OUTPUT) return
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `approval=${value}\n`)
}

async function main() {
  const [issueArgument] = process.argv.slice(2)
  if (!NUMBER_PATTERN.test(issueArgument || '')) throw new Error('Informe o número da issue.')
  try {
    const outcome = await settleApproval(process.env.GITHUB_TOKEN, process.env.GITHUB_REPOSITORY, Number(issueArgument), specPullFromEnv(), wasRefused())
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
