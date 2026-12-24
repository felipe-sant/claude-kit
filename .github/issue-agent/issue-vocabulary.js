const SIZE_LABELS = ['Size: PP', 'Size: P', 'Size: M', 'Size: G', 'Size: XG']
const SMALL_SIZE_LABELS = ['Size: PP', 'Size: P']
const SPEC_SIZE_LABELS = ['Size: M', 'Size: G']
const BLOCK_LABELS = [
  'aguardando resposta',
  'Bloqueio: mudança que quebra',
  'Bloqueio: segurança ou automação',
  'Bloqueio: apagar arquivo',
  'Bloqueio: não reproduz',
  'Bloqueio: problema que voltou'
]
const SPEC_ONLY_LABEL = 'só especificação'
const SPEC_APPROVED_LABEL = 'especificação aprovada'
const SPEC_LABELS = [SPEC_ONLY_LABEL, SPEC_APPROVED_LABEL]
const REQUIRED_LABELS = [...SIZE_LABELS, ...BLOCK_LABELS, ...SPEC_LABELS]
const CLASSIFICATION_MARK = 'Tamanho definido pelo agente de issues'
const NEW_CLASSIFICATION_MARK = '<!-- jerry-classificacao: nova -->'
const RECOGNIZED_AUTHORS = ['claude[bot]', 'github-actions[bot]', 'jerry-the-helper[bot]']

module.exports = {
  SIZE_LABELS,
  SMALL_SIZE_LABELS,
  SPEC_SIZE_LABELS,
  BLOCK_LABELS,
  SPEC_ONLY_LABEL,
  SPEC_APPROVED_LABEL,
  SPEC_LABELS,
  REQUIRED_LABELS,
  CLASSIFICATION_MARK,
  NEW_CLASSIFICATION_MARK,
  RECOGNIZED_AUTHORS
}
