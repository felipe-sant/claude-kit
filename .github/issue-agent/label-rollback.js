const { fetchWithRetry } = require('./fetch-with-retry')

async function removeLabel(token, issueUrl, label) {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }
  try {
    const response = await fetchWithRetry(`${issueUrl}/labels/${encodeURIComponent(label)}`, { method: 'DELETE', headers })
    return response.ok
  } catch {
    return false
  }
}

async function removeLabels(token, issueUrl, labels) {
  const leftover = []
  for (const label of labels) {
    if (!(await removeLabel(token, issueUrl, label))) leftover.push(label)
  }
  return leftover
}

module.exports = { removeLabels }
