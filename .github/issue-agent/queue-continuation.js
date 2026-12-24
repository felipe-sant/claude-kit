const { runSelection, writeOutputs, writeSummary, readMergedSpecFiles } = require('./select-issues')

const LIMIT_REASON = 'A fila não segue agora: o limite de uso do Claude foi atingido.'
const NO_REPORT_REASON = 'A fila não segue agora: o agente falhou sem deixar relatório.'

function stopReason({ agentOutcome, mergeFailure, reported, limitReached }) {
  if (agentOutcome === 'success' || mergeFailure) return ''
  if (limitReached === 'true') return LIMIT_REASON
  return agentOutcome === 'failure' && reported === 'true' ? '' : NO_REPORT_REASON
}

async function continueQueue({ token, repository, now = new Date(), specFiles = [], ...facts }) {
  const stopped = stopReason(facts)
  if (stopped) return { prIssue: '', reason: stopped }
  const selection = await runSelection({ mode: 'agent', token, repository, now, specFiles })
  return { prIssue: selection.outputs.pr_issue, reason: selection.reason }
}

async function main() {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY, AGENT_OUTCOME, MERGE_FAILURE, REPORTED, LIMIT_REACHED } = process.env
  if (!GITHUB_TOKEN) throw new Error('Falta a variável GITHUB_TOKEN.')
  if (!GITHUB_REPOSITORY) throw new Error('Falta a variável GITHUB_REPOSITORY.')
  const { prIssue, reason } = await continueQueue({
    token: GITHUB_TOKEN,
    repository: GITHUB_REPOSITORY,
    specFiles: readMergedSpecFiles(),
    agentOutcome: AGENT_OUTCOME,
    mergeFailure: MERGE_FAILURE,
    reported: REPORTED,
    limitReached: LIMIT_REACHED
  })
  console.log(reason)
  if (GITHUB_OUTPUT) writeOutputs(GITHUB_OUTPUT, { pr_issue: prIssue })
  if (GITHUB_STEP_SUMMARY) writeSummary(GITHUB_STEP_SUMMARY, reason)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

module.exports = { stopReason, continueQueue }
