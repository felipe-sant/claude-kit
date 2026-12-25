const { request } = require('./select-issues')
const { createCommentReaction } = require('./issue-comment')

const EYES = 'eyes'
const REVIEW_REACTION = 'mutation($subject: ID!) { addReaction(input: { subjectId: $subject, content: EYES }) { reaction { content } } }'

async function quietly(react) {
  try {
    const answer = await react()
    if (answer?.errors) throw new Error(answer.errors.map((error) => error.message).join('; '))
  } catch (error) {
    console.log(`Não consegui reagir: ${error.message}`)
  }
}

const reactToComment = (commentId) => quietly(() => createCommentReaction(commentId, EYES))

const reactToLine = ({ token, repositoryUrl }, commentId) => quietly(() => request(token, `${repositoryUrl}/pulls/comments/${commentId}/reactions`, { method: 'POST', body: JSON.stringify({ content: EYES }) }))

const reactToReview = ({ token, apiUrl }, nodeId) => quietly(() => request(token, `${apiUrl}/graphql`, { method: 'POST', body: JSON.stringify({ query: REVIEW_REACTION, variables: { subject: nodeId } }) }))

module.exports = { reactToComment, reactToLine, reactToReview }
