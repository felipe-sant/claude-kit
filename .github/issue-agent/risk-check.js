const RISK_FOLDERS = [
  { prefix: '.github/', reason: 'mexe nas automações do repositório' },
  { prefix: '.githooks/', reason: 'mexe nos ganchos de commit' },
  { prefix: 'bin/', reason: 'mexe no sincronizador' },
  { prefix: 'hooks/', reason: 'mexe nos ganchos do Claude' },
  { prefix: 'templates/', reason: 'mexe nos modelos de configuração' },
  { prefix: 'scripts/', reason: 'mexe nos scripts de versão e publicação' }
]
const RISK_FILES = [
  { name: 'package.json', reason: 'mexe nas dependências' },
  { name: 'package-lock.json', reason: 'mexe nas dependências' },
  { name: '.changeset/config.json', reason: 'mexe na configuração das versões' },
  { name: '.claude/settings.json', reason: 'mexe na configuração do Claude' }
]
const DELETED_REASON = 'apaga um arquivo'
const RENAMED_REASON = 'renomeia um arquivo'
const MAJOR_REASON = 'a nota de mudança é major'
const INVALID_NOTE_REASON = 'a nota de mudança está fora do formato'
const MAJOR_LINE_PATTERN = /:\s*["']?major["']?[ \t]*(?:#.*)?\r?$/m
const NOTE_HEADER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---/
const NOTE_TYPE_PATTERN = /^\s*["']?[^"':\n]+["']?\s*:\s*(patch|minor|major)\s*$/m

function areaReason(path) {
  const folder = RISK_FOLDERS.find((entry) => path.startsWith(entry.prefix))
  if (folder) return folder.reason
  const file = RISK_FILES.find((entry) => entry.name === path)
  return file ? file.reason : ''
}

function fileReasons(file) {
  const paths = [file.filename, file.previousFilename].filter(Boolean)
  const reasons = paths.map(areaReason).filter(Boolean)
  if (file.status === 'removed') reasons.push(DELETED_REASON)
  if (file.status === 'renamed') reasons.push(RENAMED_REASON)
  return reasons
}

function riskReasons(files, noteType, { invalidNote = false, generatedCopies = new Set() } = {}) {
  const reasons = new Set(files.filter((file) => !generatedCopies.has(file.filename)).flatMap(fileReasons))
  if (noteType === 'major') reasons.add(MAJOR_REASON)
  if (invalidNote) reasons.add(INVALID_NOTE_REASON)
  return [...reasons]
}

function noteTypeOf(content) {
  const header = NOTE_HEADER_PATTERN.exec(content)
  if (header && MAJOR_LINE_PATTERN.test(header[1])) return 'major'
  const match = header ? NOTE_TYPE_PATTERN.exec(header[1]) : null
  return match ? match[1] : ''
}

module.exports = { riskReasons, noteTypeOf }
