const { setTimeout: sleep } = require('node:timers/promises')
const { runSelection, fetchRunPairs, readingAttempts, reportFailure, pairKey, writeOutputs, writeSummary, readMergedSpecFiles } = require('./select-issues')

const LIMIT_REASON = 'A fila não segue agora: o limite de uso do Claude foi atingido.'
const NO_REPORT_REASON = 'A fila não segue agora: o agente falhou sem deixar relatório.'
const NOT_RECORDED_REASON = 'A fila não segue agora: a tentativa desta execução não apareceu no registro do GitHub, e seguir poderia repetir a mesma issue.'
const RECORD_READS = 3
const RECORD_WAIT_MS = 5000

function stopReason({ agentOutcome, mergeFailure, reported, limitReached }) {
  if (agentOutcome === 'success' || mergeFailure) return ''
  if (limitReached === 'true') return LIMIT_REASON
  return agentOutcome === 'failure' && reported === 'true' ? '' : NO_REPORT_REASON
}

async function wasRecorded({ token, repository, runId, pair, wait }) {
  for (let read = 1; ; read += 1) {
    if ((await readingAttempts(fetchRunPairs(token, repository, runId))).includes(pair)) return true
    if (read === RECORD_READS) return false
    await wait(RECORD_WAIT_MS)
  }
}

async function continueQueue({ token, repository, runId, issueNumber, stage, now = new Date(), specFiles = [], wait = sleep, ...facts }) {
  const stopped = stopReason(facts)
  if (stopped) return { prIssue: '', reason: stopped }
  const pair = pairKey(issueNumber, stage)
  if (!(await wasRecorded({ token, repository, runId, pair, wait }))) return { prIssue: '', reason: NOT_RECORDED_REASON }
  const selection = await runSelection({ mode: 'agent', token, repository, now, specFiles, knownTried: [pair] })
  return { prIssue: selection.outputs.pr_issue, reason: selection.reason }
}

async function main() {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY, GITHUB_RUN_ID, PR_ISSUE, STAGE, AGENT_OUTCOME, MERGE_FAILURE, REPORTED, LIMIT_REACHED } = process.env
  if (!GITHUB_TOKEN) throw new Error('Falta a variável GITHUB_TOKEN.')
  if (!GITHUB_REPOSITORY) throw new Error('Falta a variável GITHUB_REPOSITORY.')
  const { prIssue, reason } = await continueQueue({
    token: GITHUB_TOKEN,
    repository: GITHUB_REPOSITORY,
    runId: GITHUB_RUN_ID,
    issueNumber: PR_ISSUE,
    stage: STAGE,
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
    reportFailure(error)
    process.exitCode = 1
  })
}

module.exports = { stopReason, continueQueue }
