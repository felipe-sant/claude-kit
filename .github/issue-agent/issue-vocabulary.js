const SIZE_LABELS = ['Size: PP', 'Size: P', 'Size: M', 'Size: G', 'Size: XG']
const SMALL_SIZE_LABELS = ['Size: PP', 'Size: P']
const SPEC_SIZE_LABELS = ['Size: M', 'Size: G']
const WAITING_LABEL = 'Aguardando Resposta'
const BLOCK_LABELS = [
  WAITING_LABEL,
  'Bloqueio: mudança que quebra',
  'Bloqueio: segurança ou automação',
  'Bloqueio: apagar arquivo',
  'Bloqueio: não reproduz',
  'Bloqueio: problema que voltou'
]
const SPEC_ONLY_LABEL = 'Spec'
const SPEC_APPROVED_LABEL = 'Spec Aprovada'
const SPEC_COMMIT_PATTERN = /<!-- jerry-spec-commit: ([0-9a-f]{40}) -->/
const SPEC_LABELS = [SPEC_ONLY_LABEL, SPEC_APPROVED_LABEL]
const REQUIRED_LABELS = [...SIZE_LABELS, ...BLOCK_LABELS, ...SPEC_LABELS]
const CLASSIFICATION_MARK = 'Tamanho definido pelo agente de issues'
const NEW_CLASSIFICATION_MARK = '<!-- jerry-classificacao: nova -->'
const RECOGNIZED_AUTHORS = ['claude[bot]', 'github-actions[bot]', 'jerry-the-helper[bot]']
const FAILURE_MARK = '<!-- issue-agent-falha -->'
const RESOLVED_MARK = '<!-- issue-agent-falha-resolvida -->'
const PULL_REQUEST_LINE = 'Aberto pelo agente de issues.'
const ANNOUNCE_JOB_PATTERN = /^Anúncio #([1-9][0-9]*) \((spec|build|small)\)$/
const WORKFLOW_REFUSED_FILE = 'workflow-refused'
const AGENT_COMMENT_FILE = 'agent-comment.json'
const SPEC_PULL_SENTENCES = {
  draft: 'O pull request da especificação continua aberto, em rascunho.',
  ready: 'O pull request da especificação continua aberto e já não é rascunho.',
  closed: `Não há pull request de especificação aberto para esta issue: ele foi fechado ou perdeu a etiqueta "${SPEC_ONLY_LABEL}".`,
  duplicated: 'Há mais de um pull request de especificação aberto para esta issue.',
  gone: 'A branch da especificação não existe mais no GitHub: não há o que retomar.',
  unknown: 'Não foi possível conferir o pull request da especificação.'
}
const DEAD_END_STATES = ['closed', 'duplicated', 'gone', 'unknown']
const resumeStateOf = (env) => (env.RESUME_END === 'gone' ? 'gone' : env.SPEC_PULL_STATE || '')
const PACKAGE_RECOVERY = 'O trabalho está guardado no artefato pacote-do-agente desta execução por 7 dias. Para recuperar, baixe o artefato na página da execução e traga a branch do arquivo work.bundle com git fetch.'

module.exports = {
  SIZE_LABELS,
  SMALL_SIZE_LABELS,
  SPEC_SIZE_LABELS,
  WAITING_LABEL,
  BLOCK_LABELS,
  SPEC_ONLY_LABEL,
  SPEC_APPROVED_LABEL, SPEC_COMMIT_PATTERN,
  SPEC_LABELS,
  REQUIRED_LABELS,
  CLASSIFICATION_MARK,
  NEW_CLASSIFICATION_MARK,
  RECOGNIZED_AUTHORS,
  PULL_REQUEST_LINE,
  ANNOUNCE_JOB_PATTERN,
  FAILURE_MARK,
  RESOLVED_MARK,
  WORKFLOW_REFUSED_FILE,
  AGENT_COMMENT_FILE,
  SPEC_PULL_SENTENCES,
  resumeStateOf,
  DEAD_END_STATES,
  PACKAGE_RECOVERY
}
