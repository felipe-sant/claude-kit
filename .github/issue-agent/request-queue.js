const { request } = require('./select-issues')

const REQUEST_WORKFLOW = 'issue-request.yml'
const QUEUE_WORKFLOWS = [REQUEST_WORKFLOW, 'issue-claude-agent.yml', 'issue-size-set.yml']
const RECENT_RUNS = 30
const FINISHED = 'completed'
const DELIVERED = 'success'
const DISPATCH_EVENT = 'workflow_dispatch'
const DISPATCH_BRANCH = 'main'

async function recentRuns(token, repositoryUrl, workflow) {
  const { workflow_runs: runs } = await request(token, `${repositoryUrl}/actions/workflows/${workflow}/runs?per_page=${RECENT_RUNS}`)
  return runs.map((run) => ({ ...run, workflow }))
}

async function queueRuns(token, repositoryUrl) {
  try {
    return (await Promise.all(QUEUE_WORKFLOWS.map((workflow) => recentRuns(token, repositoryUrl, workflow)))).flat()
  } catch (error) {
    console.log(error.message)
    return null
  }
}

const isBusy = (runs) => runs.some((run) => run.status !== FINISHED)

const requestTitle = (number, key) => `Pedido do PR ${number} (${key})`

const isForwarded = (runs, title) => Boolean(runs) && runs.some((run) => run.workflow === REQUEST_WORKFLOW && run.event === DISPATCH_EVENT && run.head_branch === DISPATCH_BRANCH && run.display_title === title && (run.status !== FINISHED || run.conclusion === DELIVERED))

module.exports = { queueRuns, isBusy, isForwarded, requestTitle, REQUEST_WORKFLOW, QUEUE_WORKFLOWS }
