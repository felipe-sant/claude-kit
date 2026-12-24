const { request, fetchAllPages, normalizePull, specPullsOf, confirmApproval, sizeOf } = require('./select-issues')
const { updatePullRequest, removeIssueLabel, markReadyForReview } = require('./update-spec-pull-request')
const { SPEC_ONLY_LABEL } = require('./issue-vocabulary')
const { specFileOf, NOTE_FILE_PATTERN, SPEC_TITLE_SUFFIX, SPEC_NOTICE_OPENING, SPEC_GROUP_SIZE_LABEL } = require('./open-pull-request')

const API_URL = 'https://api.github.com'

function parsePullNumber(value) {
  if (!/^[1-9][0-9]*$/.test(value || '')) throw new Error('Informe o número do pull request, só com dígitos.')
  return Number(value)
}

function removeSpecNotice(body) {
  const opening = SPEC_NOTICE_OPENING.replace(/[*]/g, '\\*')
  return body.replace(new RegExp(`^${opening}[^\\n]*(?:\\n>[^\\n]*)*(?:\\r?\\n){0,2}`, 'm'), '')
}

function isDevelopment(file, specFile) {
  return [file.filename, file.previous_filename]
    .filter(Boolean)
    .some((name) => name !== specFile && !NOTE_FILE_PATTERN.test(name))
}

async function addLabel(token, repository, number, label) {
  await request(token, `${API_URL}/repos/${repository}/issues/${number}/labels`, { method: 'POST', body: JSON.stringify({ labels: [label] }) })
}

async function markReadyOrRestoreLabel({ repository, number, token, appToken, nodeId }) {
  try {
    await markReadyForReview(appToken, nodeId)
  } catch (error) {
    try {
      await addLabel(token, repository, number, SPEC_ONLY_LABEL)
    } catch {
      throw new Error(`${error.message} A etiqueta não voltou: ponha a etiqueta "${SPEC_ONLY_LABEL}" à mão no pull request ${number}.`)
    }
    throw error
  }
}

async function releaseSpecDraft({ repository, number, token, appToken }) {
  const pull = await request(token, `${API_URL}/repos/${repository}/pulls/${number}`)
  const normalized = normalizePull(pull, repository)
  const [specPull] = specPullsOf([normalized])
  if (pull.state !== 'open' || !specPull) return 'O pull request não é um pull request de especificação aberto neste repositório.'
  const issue = await request(token, `${API_URL}/repos/${repository}/issues/${specPull.issueNumber}`)
  const labels = issue.labels.map((label) => label.name)
  const notApproved = `A issue ${specPull.issueNumber} não é uma G com a especificação aprovada.`
  if (sizeOf({ labels }) !== SPEC_GROUP_SIZE_LABEL) return notApproved
  const [confirmed] = specPullsOf([await confirmApproval(token, repository, normalized)])
  if (!confirmed.approved) return notApproved
  const files = await fetchAllPages(token, `${API_URL}/repos/${repository}/pulls/${number}/files`)
  if (!files.some((file) => isDevelopment(file, specFileOf(specPull.branch)))) return 'O pull request ainda é só a especificação.'
  await updatePullRequest(appToken, repository, number, { title: pull.title.replace(SPEC_TITLE_SUFFIX, ''), body: removeSpecNotice(pull.body || '') })
  await removeIssueLabel(token, repository, number, SPEC_ONLY_LABEL)
  if (pull.draft) await markReadyOrRestoreLabel({ repository, number, token, appToken, nodeId: pull.node_id })
  return `O pull request ${number} deixou de ser só a especificação.`
}

async function main() {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN, APP_TOKEN, PULL_NUMBER } = process.env
  if (!APP_TOKEN) throw new Error('O token do aplicativo não foi gerado.')
  console.log(await releaseSpecDraft({ repository: GITHUB_REPOSITORY, number: parsePullNumber(PULL_NUMBER), token: GITHUB_TOKEN, appToken: APP_TOKEN }))
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

module.exports = { releaseSpecDraft, parsePullNumber }
