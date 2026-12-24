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

module.exports = { SIZE_LABELS, SMALL_SIZE_LABELS, BLOCK_LABELS, REQUIRED_LABELS, CLASSIFICATION_MARK, RECOGNIZED_AUTHORS }
