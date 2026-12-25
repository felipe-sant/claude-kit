const { spawnSync } = require('node:child_process')

const ITEM_LIMIT = 8000
const TOTAL_LIMIT = 60000
const CUT_MARK = ' [cortado]'
const BASE_UNUSABLE = 'Não deu para comparar com a base deste pull request: a lista é contra a principal e pode trazer mudanças de outro pull request.'
const CHANGES = { A: 'criado', D: 'apagado', M: 'alterado', R: 'renomeado', T: 'alterado' }
const SAFE_DIFF = ['--literal-pathspecs', '-c', 'core.quotepath=false', 'diff', '--no-ext-diff', '--no-textconv', '-M']

function git(dir, args) {
  const result = spawnSync('git', [...SAFE_DIFF, ...args], { cwd: dir, encoding: 'utf8', maxBuffer: 1024 * 1024 * 64 })
  if (result.status !== 0) throw new Error(`O git não leu a diferença do pull request: ${result.stderr.trim()}`)
  return result.stdout
}

function changedFiles(dir, range) {
  const fields = git(dir, ['--name-status', '-z', range]).split('\0').filter(Boolean)
  const entries = []
  for (let index = 0; index < fields.length; ) {
    const status = fields[index++][0]
    const before = status === 'R' ? fields[index++] : undefined
    entries.push({ arquivo: fields[index++], mudanca: CHANGES[status], ...(before ? { antes: before } : {}) })
  }
  return entries
}

const serialized = (pull) => JSON.stringify(pull, null, 2)

function withinNames(entries, notice) {
  const keeping = (count, reserved = 0) => ({ ...notice, arquivosDeFora: entries.length - count, diferencasCortadas: reserved, diferencasDeFora: reserved, arquivos: entries.slice(0, count) })
  let first = 0
  let last = entries.length
  while (first < last) {
    const middle = Math.ceil((first + last) / 2)
    if (serialized(keeping(middle, entries.length)).length > TOTAL_LIMIT) last = middle - 1
    else first = middle
  }
  return keeping(first)
}

function addDiff(pull, entry, diff) {
  const isCut = diff.length > ITEM_LIMIT
  entry.diferenca = isCut ? `${diff.slice(0, ITEM_LIMIT)}${CUT_MARK}` : diff
  pull.diferencasCortadas += isCut ? 1 : 0
  if (serialized(pull).length <= TOTAL_LIMIT) return
  delete entry.diferenca
  pull.diferencasCortadas -= isCut ? 1 : 0
  pull.diferencasDeFora += 1
}

const succeeds = (dir, args) => spawnSync('git', args, { cwd: dir }).status === 0

function mergeBases(dir, first, second) {
  const result = spawnSync('git', ['merge-base', '--all', first, second], { cwd: dir, encoding: 'utf8' })
  return result.status === 0 ? result.stdout.split('\n').filter(Boolean) : []
}

function isComparable(dir, { base, head, main }) {
  const hasOneOrigin = mergeBases(dir, base, head).length === 1
  return hasOneOrigin && mergeBases(dir, main, head).every((shared) => succeeds(dir, ['merge-base', '--is-ancestor', shared, base]))
}

function pullRequestChanges({ dir, head, main, base, isGenerated }) {
  const isBaseUsable = Boolean(base) && isComparable(dir, { base, head, main })
  const range = `${isBaseUsable ? base : main}...${head}`
  const entries = changedFiles(dir, range).map((entry) => (isGenerated(entry.arquivo) ? { ...entry, gerado: true } : entry))
  const pull = withinNames(entries, base && !isBaseUsable ? { aviso: BASE_UNUSABLE } : {})
  for (const entry of pull.arquivos.filter((listed) => !listed.gerado)) addDiff(pull, entry, git(dir, [range, '--', ...[entry.antes, entry.arquivo].filter(Boolean)]))
  return serialized(pull)
}

const SEVERAL_ORIGINS = 'Há mais de uma origem comum entre a branch e a principal: a divisão por lado pode trazer mais do que cada um mudou.'

function conflictSides({ dir, head, main }, files) {
  const origins = mergeBases(dir, main, head)
  const sides = { ...(origins.length > 1 ? { aviso: SEVERAL_ORIGINS } : {}), diferencasDeFora: 0, arquivos: files.map((arquivo) => ({ arquivo })) }
  for (const entry of sides.arquivos) {
    for (const [side, tip] of [['branch', head], ['principal', main]]) {
      const diff = git(dir, [origins[0], tip, '--', entry.arquivo])
      entry[side] = diff.length > ITEM_LIMIT ? `${diff.slice(0, ITEM_LIMIT)}${CUT_MARK}` : diff
      if (serialized(sides).length <= TOTAL_LIMIT) continue
      delete entry[side]
      sides.diferencasDeFora += 1
    }
  }
  return serialized(sides)
}

module.exports = { pullRequestChanges, conflictSides, ITEM_LIMIT, TOTAL_LIMIT }
