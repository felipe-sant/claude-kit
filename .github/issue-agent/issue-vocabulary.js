const SIZE_LABELS = ['Size: PP', 'Size: P', 'Size: M', 'Size: G', 'Size: XG']
const SMALL_SIZE_LABELS = ['Size: PP', 'Size: P']
const BLOCK_LABELS = [
  'aguardando resposta',
  'Bloqueio: mudança que quebra',
  'Bloqueio: segurança ou automação',
  'Bloqueio: apagar arquivo',
  'Bloqueio: não reproduz',
  'Bloqueio: problema que voltou'
]
const REQUIRED_LABELS = [...SIZE_LABELS, ...BLOCK_LABELS]
const CLASSIFICATION_MARK = 'Tamanho definido pelo agente de issues'
const RECOGNIZED_AUTHORS = ['claude[bot]', 'github-actions[bot]', 'jerry-the-helper[bot]']
const FAILURE_MARK = '<!-- issue-agent-falha -->'
const RESOLVED_MARK = '<!-- issue-agent-falha-resolvida -->'
const WORKFLOW_REFUSED_FILE = 'workflow-refused'
const PACKAGE_RECOVERY = 'O trabalho está guardado no artefato pacote-do-agente desta execução por 7 dias. Para recuperar, baixe o artefato na página da execução e traga a branch do arquivo work.bundle com git fetch.'

module.exports = { SIZE_LABELS, SMALL_SIZE_LABELS, BLOCK_LABELS, REQUIRED_LABELS, CLASSIFICATION_MARK, RECOGNIZED_AUTHORS, FAILURE_MARK, RESOLVED_MARK, WORKFLOW_REFUSED_FILE, PACKAGE_RECOVERY }
