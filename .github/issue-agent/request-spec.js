const SPEC_ID_SOURCE = '(?:RN|CA)-?\\d+[a-z]?'
const SPEC_ID = new RegExp(`^${SPEC_ID_SOURCE}$`)
const DEFINITION = new RegExp(`^(\\s*)(?:(?:[-*+>]|\\d+[.)]|#{1,6}|\\|)\\s*)*[*_\`~]*(${SPEC_ID_SOURCE})(?![\\w-])`)
const SECTION = /^## /
const FREE_SECTION = /^## (Tarefas|Plano)/
const RULES_SECTION = /^## (Regras|Critérios)/
const HEADING = /^#{1,6} /
const NEW_ITEM = /^\s*(?:[-*+]|\d+[.)]|\|)\s/
const FENCE = /^\s*(```|~~~)/
const UNREAD = '?'

const indentOf = (line) => line.length - line.trimStart().length

function continues(line, block, afterBlank) {
  if (HEADING.test(line)) return false
  if (indentOf(line) > block.indent) return true
  if (block.isHeading) return !NEW_ITEM.test(line)
  return !afterBlank && !NEW_ITEM.test(line)
}

function readRules(text) {
  const rules = new Map()
  const add = (id, line) => rules.set(id, `${rules.get(id) || ''}${line.trimEnd()}\n`)
  let section = ''
  let block = null
  let fenced = false
  let afterBlank = false
  for (const line of (text || '').split('\n')) {
    if (FENCE.test(line)) fenced = !fenced
    if (!fenced && SECTION.test(line)) [section, block] = [line, null]
    if (FREE_SECTION.test(section)) continue
    if (line.trim() === '') {
      afterBlank = true
      continue
    }
    const definition = DEFINITION.exec(line)
    if (definition) block = { id: definition[2], indent: definition[1].length, isHeading: HEADING.test(line) }
    else if (block && !continues(line, block, afterBlank)) block = null
    afterBlank = false
    if (block) add(block.id, line)
    else if (RULES_SECTION.test(section) && !HEADING.test(line)) add(UNREAD, line)
  }
  return rules
}

module.exports = { readRules, SPEC_ID, SPEC_ID_SOURCE, UNREAD }
