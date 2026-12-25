const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

function probe(check) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'probe-'))
  try {
    return check(dir)
  } catch {
    return false
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

const caseSensitive = probe((dir) => {
  fs.writeFileSync(path.join(dir, 'a'), '')
  return !fs.existsSync(path.join(dir, 'A'))
})

const symlinks = probe((dir) => {
  fs.symlinkSync(dir, path.join(dir, 'link'))
  return true
})

const twoNames = { skip: caseSensitive ? false : 'o sistema não diferencia maiúsculas' }
const links = { skip: symlinks ? false : 'o sistema não permite criar link simbólico' }

const LOCK = '.claude/claude-kit.lock.json'
const TEMPLATE = '.github/pull_request_template.md'
const UPPER = '.github/PULL_REQUEST_TEMPLATE.md'
const KIT = 'modelo do kit\n'
const MINE = 'meu modelo\n'

const items = [
  { group: 'github', name: 'modelo', target: TEMPLATE, files: KIT },
  { group: 'github', name: 'contributing', target: '.github/CONTRIBUTING.md', files: 'contribuir\n' },
  { group: 'github', name: 'issues', target: '.github/ISSUE_TEMPLATE', files: { 'bug.md': 'bug\n', 'feature.md': 'feature\n' } },
  { group: 'agents', name: 'qa', files: 'agente qa\n' },
  { group: 'rules', name: 'regra', files: 'regra do kit\n' },
  { group: 'skills', name: 'montar', files: { 'SKILL.md': 'skill\n' } }
]

function makeKit() {
  const core = h.makeCore({ items })
  const file = path.join(core, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'))
  catalog.hooks = { guarda: { path: 'hooks/guarda.cjs', applies: ['all'], description: 'guarda de teste' } }
  fs.writeFileSync(file, JSON.stringify(catalog))
  h.write(path.join(core, 'hooks/guarda.cjs'), 'module.exports = 1\n')
  return core
}

function sync(core, target, ...args) {
  const result = h.run(core, target, ...args)
  assert.equal(result.status, 0, result.output)
  return result
}

function insensitiveSync(core, target, ...args) {
  const preload = path.join(__dirname, 'case-insensitive-fs.js')
  const result = spawnSync('node', ['--require', preload, path.join(core, 'bin', 'ai-sync.js'), target, ...args], { encoding: 'utf8' })
  const output = result.stdout + result.stderr
  assert.equal(result.status, 0, output)
  return { output }
}

const namesIn = (target, rel) => fs.readdirSync(path.join(target, rel)).sort()
const recorded = (target) => JSON.parse(h.read(target, LOCK)).files
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const mentions = (output, ...parts) => assert.match(output, new RegExp(parts.map(escaped).join('.*')))
const linesWith = (output, text) => output.split('\n').filter((line) => line.includes(text))
const sections = (output, title) => {
  const lines = output.split('\n')
  const start = lines.indexOf(`${title}:`)
  if (start < 0) return []
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => !line.startsWith('  '))
  return rest.slice(0, end < 0 ? rest.length : end).map((line) => line.trim())
}

const variantCases = [
  ['modelo de pull request', TEMPLATE, UPPER],
  ['contribuição', '.github/CONTRIBUTING.md', '.github/contributing.md'],
  ['modelo de issue', '.github/ISSUE_TEMPLATE/bug.md', '.github/ISSUE_TEMPLATE/Bug.md'],
  ['agente', '.claude/agents/qa.md', '.claude/agents/QA.md'],
  ['regra', '.claude/rules/regra.md', '.claude/rules/Regra.md'],
  ['skill', '.claude/skills/montar/SKILL.md', '.claude/skills/montar/skill.md'],
  ['gancho', '.claude/hooks/guarda.cjs', '.claude/hooks/Guarda.cjs']
]

for (const [label, canonical, variant] of variantCases) {
  test(`não cria o segundo arquivo quando existe um seu só com outra caixa: ${label}`, () => {
    const core = makeKit()
    const target = h.makeTarget({ [variant]: MINE })
    for (const result of [sync(core, target), sync(core, target)]) {
      mentions(result.output, variant, canonical, 'não mexi nele')
      assert.deepEqual(namesIn(target, path.dirname(variant)).filter((name) => name.toLowerCase() === path.basename(variant).toLowerCase()), [path.basename(variant)])
      assert.equal(h.read(target, variant), MINE)
      assert.equal(recorded(target)[canonical], undefined)
      assert.equal(recorded(target)[variant], undefined)
    }
  })
}

test('passa a acompanhar a variante igual ao arquivo do kit, sem removê-la depois', () => {
  const core = makeKit()
  const target = h.makeTarget({ [UPPER]: KIT })
  const first = sync(core, target)
  assert.deepEqual(sections(first.output, 'Já em dia (passaram a ser acompanhados)'), [UPPER])
  assert.ok(recorded(target)[TEMPLATE])
  assert.match(sync(core, target).output, /Tudo em dia/)
  assert.equal(h.read(target, UPPER), KIT)
})

function renamedInstall(core) {
  const target = h.makeTarget()
  sync(core, target)
  fs.renameSync(path.join(target, TEMPLATE), path.join(target, UPPER))
  return target
}

test('atualiza no próprio nome o arquivo do kit que só teve a caixa trocada', () => {
  const core = makeKit()
  const target = renamedInstall(core)
  h.setContent(core, 'github/modelo.md', 'modelo novo\n')
  const result = sync(core, target)
  assert.deepEqual(sections(result.output, 'Atualizados'), [UPPER])
  assert.deepEqual(namesIn(target, '.github').filter((name) => name.toLowerCase() === 'pull_request_template.md'), ['PULL_REQUEST_TEMPLATE.md'])
  assert.equal(h.read(target, UPPER), 'modelo novo\n')
  assert.ok(recorded(target)[TEMPLATE])
})

test('preserva a variante que difere do instalado, mantendo o registro', () => {
  const core = makeKit()
  const target = renamedInstall(core)
  h.write(path.join(target, UPPER), MINE)
  const before = recorded(target)[TEMPLATE]
  const result = sync(core, target)
  mentions(result.output, UPPER, TEMPLATE, 'você editou')
  assert.equal(h.read(target, UPPER), MINE)
  assert.equal(h.exists(target, TEMPLATE) && caseSensitive, false)
  assert.deepEqual(recorded(target)[TEMPLATE], before)
})

test('com --force, troca o conteúdo da variante e mantém o nome dela', () => {
  const core = makeKit()
  const target = h.makeTarget({ [UPPER]: MINE })
  const result = sync(core, target, '--force')
  assert.deepEqual(sections(result.output, 'Sobrescritos (--force)'), [UPPER])
  assert.deepEqual(namesIn(target, '.github').filter((name) => name.toLowerCase() === 'pull_request_template.md'), ['PULL_REQUEST_TEMPLATE.md'])
  assert.equal(h.read(target, UPPER), KIT)
  assert.match(sync(core, target).output, /Tudo em dia/)
})

const SECOND = '.github/Pull_Request_Template.md'

for (const args of [[], ['--force']]) {
  const suffix = args.length ? ' com --force' : ''

  test(`com duas variantes e sem o nome do kit, não altera nem cria nenhuma${suffix}`, twoNames, () => {
    const core = makeKit()
    const target = h.makeTarget({ [UPPER]: MINE, [SECOND]: 'outro\n' })
    const result = sync(core, target, ...args)
    const [warning] = linesWith(result.output, 'mais de um arquivo')
    assert.ok(warning.includes(UPPER) && warning.includes(SECOND) && warning.includes(TEMPLATE), warning)
    assert.equal(h.exists(target, TEMPLATE), false)
    assert.equal(h.read(target, UPPER), MINE)
    assert.equal(h.read(target, SECOND), 'outro\n')
    assert.equal(recorded(target)[TEMPLATE], undefined)
  })

  test(`com o nome do kit e uma variante, avisa que há dois e não toca na variante${suffix}`, twoNames, () => {
    const core = makeKit()
    const target = h.makeTarget()
    sync(core, target)
    h.write(path.join(target, UPPER), MINE)
    h.setContent(core, 'github/modelo.md', 'modelo novo\n')
    for (const result of [sync(core, target, ...args), sync(core, target, ...args)]) {
      const [warning] = linesWith(result.output, 'há dois')
      assert.ok(warning.includes(UPPER) && warning.includes(TEMPLATE), result.output)
      assert.equal(h.read(target, UPPER), MINE)
      assert.equal(h.read(target, TEMPLATE), 'modelo novo\n')
    }
  })

  test(`não cria pasta paralela nem grava dentro de pasta com outra caixa${suffix}`, () => {
    const folders = {
      '.GitHub': '.github',
      '.github/issue_template': '.github/ISSUE_TEMPLATE',
      '.claude/Agents': '.claude/agents',
      '.claude/skills/Montar': '.claude/skills/montar'
    }
    for (const [variant, canonical] of Object.entries(folders)) {
      const core = makeKit()
      const target = h.makeTarget({ [`${variant}/meu.md`]: MINE })
      const result = sync(core, target, ...args)
      const warnings = linesWith(result.output, 'a pasta só difere em maiúsculas')
      assert.equal(warnings.length, 1, result.output)
      mentions(warnings[0], variant, canonical, 'Renomeie')
      assert.deepEqual(namesIn(target, variant), ['meu.md'])
      assert.equal(namesIn(target, path.dirname(variant)).includes(path.basename(canonical)), false)
      assert.equal(Object.keys(recorded(target)).some((rel) => rel.startsWith(`${canonical}/`)), false)
    }
  })
}

test('mantém o registro e não remove nada quando a pasta instalada foi renomeada só na caixa', () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  fs.renameSync(path.join(target, '.claude/agents'), path.join(target, '.claude/Agents'))
  const before = recorded(target)['.claude/agents/qa.md']
  sync(core, target, '--force')
  h.removeItem(core, 'agents', 'qa')
  const result = sync(core, target, '--force')
  assert.equal(linesWith(result.output, 'a pasta só difere em maiúsculas').length, 1, result.output)
  assert.equal(h.read(target, '.claude/Agents/qa.md'), 'agente qa\n')
  assert.deepEqual(recorded(target)['.claude/agents/qa.md'], before)
})

test('com a pasta do kit e outra só com a caixa diferente, segue na do kit e avisa uma vez', twoNames, () => {
  const core = makeKit()
  const target = h.makeTarget({ '.claude/agents/meu.md': MINE, '.claude/Agents/meu.md': MINE })
  const result = sync(core, target)
  assert.equal(linesWith(result.output, 'há duas pastas').length, 1, result.output)
  assert.equal(h.read(target, '.claude/agents/qa.md'), 'agente qa\n')
  assert.deepEqual(namesIn(target, '.claude/Agents'), ['meu.md'])
})

for (const [label, destination] of [['para fora', 'fora'], ['quebrado', 'quebrado']]) {
  for (const args of [[], ['--force']]) {
    test(`não grava através de variante que é link ${label}${args.length ? ' com --force' : ''}`, links, () => {
      const core = makeKit()
      const outside = h.tempDir('fora')
      if (destination === 'fora') h.write(path.join(outside, 'alvo.md'), MINE)
      const target = h.makeTarget({ '.github/meu.md': MINE })
      fs.symlinkSync(path.join(outside, 'alvo.md'), path.join(target, UPPER))
      const result = sync(core, target, ...args)
      mentions(result.output, UPPER, TEMPLATE, 'link simbólico')
      assert.equal(fs.lstatSync(path.join(target, UPPER)).isSymbolicLink(), true)
      assert.equal(namesIn(target, '.github').includes('pull_request_template.md'), false)
      assert.equal(fs.existsSync(path.join(outside, 'alvo.md')), destination === 'fora')
      if (destination === 'fora') assert.equal(h.read(outside, 'alvo.md'), MINE)
    })
  }
}

test('trata variante que é link para dentro como o próprio arquivo', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'docs/meu.md': MINE, '.github/meu.md': MINE })
  fs.symlinkSync(path.join(target, 'docs/meu.md'), path.join(target, UPPER))
  mentions(sync(core, target).output, UPPER, TEMPLATE, 'não mexi nele')
  assert.equal(h.read(target, 'docs/meu.md'), MINE)
  mentions(sync(core, target, '--force').output, UPPER, 'não é um arquivo que o claude-kit entrega')
  assert.equal(h.read(target, 'docs/meu.md'), MINE)
  assert.equal(namesIn(target, '.github').includes('pull_request_template.md'), false)
})

test('remove a variante registrada e intacta quando o item sai do catálogo', () => {
  const core = makeKit()
  const target = renamedInstall(core)
  h.removeItem(core, 'github', 'modelo')
  const result = sync(core, target)
  assert.deepEqual(sections(result.output, 'Removidos'), [UPPER])
  assert.equal(h.exists(target, UPPER), false)
  assert.equal(recorded(target)[TEMPLATE], undefined)
})

test('mantém a variante editada quando o item sai do catálogo', () => {
  const core = makeKit()
  const target = renamedInstall(core)
  h.write(path.join(target, UPPER), MINE)
  h.removeItem(core, 'github', 'modelo')
  mentions(sync(core, target).output, UPPER, TEMPLATE, 'você editou')
  assert.equal(h.read(target, UPPER), MINE)
})

test('havendo os dois nomes, remove só o do kit', twoNames, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  h.write(path.join(target, UPPER), KIT)
  h.removeItem(core, 'github', 'modelo')
  sync(core, target)
  assert.equal(h.exists(target, TEMPLATE), false)
  assert.equal(h.read(target, UPPER), KIT)
})

function renameRuleInKit(core) {
  const file = path.join(core, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'))
  catalog.rules.regra.path = 'rules/Regra.md'
  fs.writeFileSync(file, JSON.stringify(catalog))
  fs.renameSync(path.join(core, 'rules/regra.md'), path.join(core, 'rules/Regra.md'))
}

for (const [label, run] of [['', sync], [' em sistema que não diferencia', insensitiveSync]]) {
  test(`mantém o arquivo quando o kit muda só a caixa do nome de um item${label}`, () => {
    const core = makeKit()
    const target = h.makeTarget()
    run(core, target)
    renameRuleInKit(core)
    h.setContent(core, 'rules/Regra.md', 'regra nova\n')
    const result = run(core, target)
    assert.deepEqual(sections(result.output, 'Removidos'), [])
    assert.deepEqual(namesIn(target, '.claude/rules'), ['regra.md'])
    assert.equal(h.read(target, '.claude/rules/regra.md'), 'regra nova\n')
    assert.ok(recorded(target)['.claude/rules/Regra.md'])
    assert.equal(recorded(target)['.claude/rules/regra.md'], undefined)
  })
}

test('avisa e segue quando há uma pasta com nome variante no lugar do arquivo', () => {
  const core = makeKit()
  const target = h.makeTarget({ [`${UPPER}/meu.md`]: MINE })
  const result = sync(core, target, '--force')
  mentions(result.output, UPPER, TEMPLATE, 'é uma pasta')
  assert.deepEqual(namesIn(target, UPPER), ['meu.md'])
  assert.equal(namesIn(target, '.github').includes('pull_request_template.md'), false)
  assert.equal(h.read(target, '.claude/agents/qa.md'), 'agente qa\n')
})

test('avisa e segue quando há um arquivo com nome variante no lugar da pasta', () => {
  const core = makeKit()
  const target = h.makeTarget({ '.github/issue_template': MINE })
  const result = sync(core, target, '--force')
  mentions(result.output, '.github/issue_template', '.github/ISSUE_TEMPLATE')
  assert.equal(h.read(target, '.github/issue_template'), MINE)
  assert.equal(h.exists(target, '.github/ISSUE_TEMPLATE/bug.md') && caseSensitive, false)
  assert.equal(h.read(target, TEMPLATE), KIT)
})

for (const args of [[], ['--force']]) {
  test(`mantém um arquivo só entre um sistema que não diferencia e o Linux${args.length ? ' com --force' : ''}`, () => {
    const core = makeKit()
    const target = h.makeTarget({ [UPPER]: MINE })
    for (const result of [insensitiveSync(core, target, ...args), sync(core, target, ...args)]) {
      if (!args.length) mentions(result.output, UPPER, TEMPLATE, 'não mexi nele')
      assert.deepEqual(namesIn(target, '.github').filter((name) => name.toLowerCase() === 'pull_request_template.md'), ['PULL_REQUEST_TEMPLATE.md'])
      assert.equal(h.read(target, UPPER), args.length ? KIT : MINE)
    }
  })
}

for (const [label, run] of [['', sync], [' em sistema que não diferencia', insensitiveSync]]) {
  test(`não remove o arquivo quando o kit muda só a caixa do nome sem mudar o conteúdo${label}`, () => {
    const core = makeKit()
    const target = h.makeTarget()
    run(core, target)
    renameRuleInKit(core)
    const result = run(core, target)
    assert.deepEqual(sections(result.output, 'Removidos'), [])
    assert.doesNotMatch(result.output, /você editou/)
    assert.equal(h.read(target, '.claude/rules/regra.md'), 'regra do kit\n')
    assert.ok(recorded(target)['.claude/rules/Regra.md'])
  })
}

test('passa a acompanhar a variante que só difere do kit na formatação, sem reescrevê-la', () => {
  const core = makeKit()
  const formatted = '\r\nmodelo do kit\r\n\r\n'
  const target = h.makeTarget({ [UPPER]: formatted })
  assert.deepEqual(sections(sync(core, target, '--force').output, 'Já em dia (passaram a ser acompanhados)'), [UPPER])
  assert.equal(h.read(target, UPPER), formatted)
})

test('atualiza o arquivo do kit que teve a caixa trocada e foi só reformatado', () => {
  const core = makeKit()
  const target = renamedInstall(core)
  h.write(path.join(target, UPPER), 'modelo do kit\r\n\r\n')
  h.setContent(core, 'github/modelo.md', 'modelo novo\n')
  assert.deepEqual(sections(sync(core, target).output, 'Atualizados'), [UPPER])
  assert.equal(h.read(target, UPPER), 'modelo novo\n')
})

test('não pede para renomear um arquivo que está no lugar da pasta', () => {
  const core = makeKit()
  const target = h.makeTarget({ '.github/issue_template': MINE })
  const [warning] = linesWith(sync(core, target).output, '.github/issue_template')
  mentions(warning, '.github/issue_template', 'é um arquivo', '.github/ISSUE_TEMPLATE', 'Mova ou apague')
  assert.doesNotMatch(warning, /Renomeie/)
})

for (const args of [[], ['--force']]) {
  const suffix = args.length ? ' com --force' : ''

  test(`avisa e segue quando há uma pasta com o nome exato no lugar do arquivo${suffix}`, () => {
    const core = makeKit()
    const target = h.makeTarget({ [`${TEMPLATE}/meu.md`]: MINE })
    const result = sync(core, target, ...args)
    mentions(result.output, TEMPLATE, 'é uma pasta')
    assert.deepEqual(namesIn(target, TEMPLATE), ['meu.md'])
    assert.equal(h.read(target, `${TEMPLATE}/meu.md`), MINE)
    assert.equal(h.read(target, '.claude/agents/qa.md'), 'agente qa\n')
    assert.equal(recorded(target)[TEMPLATE], undefined)
  })

  test(`avisa e segue quando há um arquivo com o nome exato no lugar da pasta${suffix}`, () => {
    const core = makeKit()
    const target = h.makeTarget({ '.github/ISSUE_TEMPLATE': MINE })
    const result = sync(core, target, ...args)
    assert.equal(linesWith(result.output, 'é um arquivo').length, 1, result.output)
    mentions(result.output, '.github/ISSUE_TEMPLATE', 'é um arquivo', 'Mova ou apague')
    assert.equal(h.read(target, '.github/ISSUE_TEMPLATE'), MINE)
    assert.equal(h.read(target, TEMPLATE), KIT)
    assert.equal(recorded(target)['.github/ISSUE_TEMPLATE/bug.md'], undefined)
  })

  test(`mantém o registro quando o arquivo instalado virou uma pasta${suffix}`, () => {
    const core = makeKit()
    const target = h.makeTarget()
    sync(core, target)
    const before = recorded(target)[TEMPLATE]
    fs.rmSync(path.join(target, TEMPLATE))
    h.write(path.join(target, TEMPLATE, 'meu.md'), MINE)
    mentions(sync(core, target, ...args).output, TEMPLATE, 'é uma pasta')
    assert.deepEqual(recorded(target)[TEMPLATE], before)
    h.removeItem(core, 'github', 'modelo')
    mentions(sync(core, target, ...args).output, TEMPLATE, 'é uma pasta')
    assert.equal(h.read(target, `${TEMPLATE}/meu.md`), MINE)
    assert.deepEqual(recorded(target)[TEMPLATE], before)
  })

  test(`mantém o registro quando a pasta instalada virou um arquivo${suffix}`, () => {
    const core = makeKit()
    const target = h.makeTarget()
    sync(core, target)
    const rel = '.github/ISSUE_TEMPLATE/bug.md'
    const before = recorded(target)[rel]
    fs.rmSync(path.join(target, '.github/ISSUE_TEMPLATE'), { recursive: true })
    h.write(path.join(target, '.github/ISSUE_TEMPLATE'), MINE)
    mentions(sync(core, target, ...args).output, '.github/ISSUE_TEMPLATE', 'é um arquivo')
    assert.deepEqual(recorded(target)[rel], before)
    h.removeItem(core, 'github', 'issues')
    mentions(sync(core, target, ...args).output, '.github/ISSUE_TEMPLATE', 'é um arquivo')
    assert.equal(h.read(target, '.github/ISSUE_TEMPLATE'), MINE)
    assert.deepEqual(recorded(target)[rel], before)
  })
}

const linkAndTwo = { skip: symlinks && caseSensitive ? false : 'o sistema não permite link simbólico ou não diferencia maiúsculas' }

test('com --force, não grava através do nome exato que é link para a variante', linkAndTwo, () => {
  const core = makeKit()
  const target = h.makeTarget({ [UPPER]: MINE })
  fs.symlinkSync('PULL_REQUEST_TEMPLATE.md', path.join(target, TEMPLATE))
  const result = sync(core, target, '--force')
  mentions(result.output, TEMPLATE, 'link para um nome que só difere em maiúsculas')
  assert.deepEqual(sections(result.output, 'Sobrescritos (--force)'), [])
  assert.equal(h.read(target, UPPER), MINE)
  assert.equal(fs.lstatSync(path.join(target, TEMPLATE)).isSymbolicLink(), true)
  assert.equal(recorded(target)[TEMPLATE], undefined)
})

for (const files of [{ '.claude/Agents/qa.md': MINE }, { '.claude/Agents/meu.md': MINE }]) {
  const [existing] = Object.keys(files)

  test(`com --force, não grava dentro da pasta variante ligada à pasta do kit: ${path.basename(existing)}`, linkAndTwo, () => {
    const core = makeKit()
    const target = h.makeTarget(files)
    fs.symlinkSync('Agents', path.join(target, '.claude/agents'))
    const result = sync(core, target, '--force')
    mentions(result.output, '.claude/agents/qa.md', 'link para um nome que só difere em maiúsculas')
    assert.deepEqual(namesIn(target, '.claude/Agents'), [path.basename(existing)])
    assert.equal(h.read(target, existing), MINE)
    assert.equal(recorded(target)['.claude/agents/qa.md'], undefined)
  })
}

for (const [label, prepare] of [['quebrado', () => {}], ['para fora', (outside) => h.write(path.join(outside, 'pasta/meu.md'), MINE)]]) {
  for (const args of [[], ['--force']]) {
    test(`avisa o link quando a pasta variante é um link ${label}${args.length ? ' com --force' : ''}`, links, () => {
      const core = makeKit()
      const outside = h.tempDir('fora')
      prepare(outside)
      const target = h.makeTarget({ '.claude/meu.md': MINE })
      fs.symlinkSync(path.join(outside, 'pasta'), path.join(target, '.claude/Agents'))
      const result = sync(core, target, ...args)
      const [warning] = linesWith(result.output, '.claude/Agents')
      mentions(warning, '.claude/Agents', 'link simbólico')
      assert.doesNotMatch(warning, /Renomeie|Mova ou apague/)
      assert.equal(linesWith(result.output, '.claude/Agents').length, 1, result.output)
      assert.equal(fs.lstatSync(path.join(target, '.claude/Agents')).isSymbolicLink(), true)
      assert.equal(namesIn(target, '.claude').includes('agents'), false)
      if (fs.existsSync(path.join(outside, 'pasta'))) assert.deepEqual(namesIn(outside, 'pasta'), ['meu.md'])
    })
  }
}

test('não remove a variante que é link para fora quando o item sai do catálogo', links, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  const before = recorded(target)[TEMPLATE]
  const outside = h.tempDir('fora')
  h.write(path.join(outside, 'alvo.md'), KIT)
  fs.rmSync(path.join(target, TEMPLATE))
  fs.symlinkSync(path.join(outside, 'alvo.md'), path.join(target, UPPER))
  h.removeItem(core, 'github', 'modelo')
  const result = sync(core, target)
  mentions(result.output, UPPER, TEMPLATE, 'link simbólico')
  assert.equal(fs.lstatSync(path.join(target, UPPER)).isSymbolicLink(), true)
  assert.equal(h.read(outside, 'alvo.md'), KIT)
  assert.deepEqual(recorded(target)[TEMPLATE], before)
})

test('com --force, não grava pelo nome exato que é link para fora das pastas do kit', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'docs/meu.md': MINE, '.github/meu.md': MINE })
  fs.symlinkSync(path.join(target, 'docs/meu.md'), path.join(target, TEMPLATE))
  mentions(sync(core, target, '--force').output, TEMPLATE, 'docs/meu.md', 'não é um arquivo que o claude-kit entrega')
  assert.equal(h.read(target, 'docs/meu.md'), MINE)
})

const link = (target, rel, to) => fs.symlinkSync(to, path.join(target, rel))

function writeAll(target, files) {
  for (const [rel, content] of Object.entries(files)) h.write(path.join(target, rel), content)
}

const chains = [
  ['arquivo com a variante também ligada', TEMPLATE, 'github/modelo', 'docs/meu.md', (target) => {
    writeAll(target, { 'docs/meu.md': MINE, '.github/outro.md': MINE })
    link(target, UPPER, '../docs/meu.md')
    link(target, TEMPLATE, 'PULL_REQUEST_TEMPLATE.md')
  }],
  ['arquivo dentro de .github ligado a outra pasta', TEMPLATE, 'github/modelo', 'gh/PULL_REQUEST_TEMPLATE.md', (target) => {
    writeAll(target, { 'gh/PULL_REQUEST_TEMPLATE.md': MINE })
    link(target, '.github', 'gh')
    link(target, 'gh/pull_request_template.md', 'PULL_REQUEST_TEMPLATE.md')
  }],
  ['pasta com a variante também ligada', '.claude/agents/qa.md', 'agents/qa', 'docs/qa.md', (target) => {
    writeAll(target, { 'docs/qa.md': MINE, '.claude/meu.md': MINE })
    link(target, '.claude/Agents', '../docs')
    link(target, '.claude/agents', 'Agents')
  }],
  ['pasta dentro de .claude ligado a outra pasta', '.claude/agents/qa.md', 'agents/qa', 'cl/Agents/qa.md', (target) => {
    writeAll(target, { 'cl/Agents/qa.md': MINE })
    link(target, '.claude', 'cl')
    link(target, 'cl/agents', 'Agents')
  }],
  ['link que passa por um segundo link até a variante', TEMPLATE, 'github/modelo', '.github/PULL_REQUEST_TEMPLATE.md', (target) => {
    writeAll(target, { [UPPER]: MINE })
    link(target, '.github/atalho.md', 'PULL_REQUEST_TEMPLATE.md')
    link(target, TEMPLATE, 'atalho.md')
  }],
  ['link que entra na pasta variante', '.claude/agents/qa.md', 'agents/qa', '.claude/Agents/qa.md', (target) => {
    writeAll(target, { '.claude/Agents/qa.md': MINE, '.claude/agents/meu.md': MINE })
    link(target, '.claude/agents/qa.md', '../Agents/qa.md')
  }]
]

for (const [label, rel, item, userFile, prepare] of chains) {
  test(`com --force, não grava em arquivo da variante: ${label}`, linkAndTwo, () => {
    const core = makeKit()
    const target = h.makeTarget()
    prepare(target)
    const result = sync(core, target, '--force')
    mentions(result.output, rel, 'link para um nome que só difere em maiúsculas')
    assert.equal(h.read(target, userFile), MINE)
    assert.equal(recorded(target)[rel], undefined)
    const [group, name] = item.split('/')
    h.removeItem(core, group, name)
    sync(core, target, '--force')
    assert.equal(h.read(target, userFile), MINE)
  })
}

test('mantém o registro no conflito de link para a variante', linkAndTwo, () => {
  const core = makeKit()
  const target = h.makeTarget()
  sync(core, target)
  const before = recorded(target)[TEMPLATE]
  fs.rmSync(path.join(target, TEMPLATE))
  writeAll(target, { [UPPER]: MINE })
  link(target, TEMPLATE, 'PULL_REQUEST_TEMPLATE.md')
  h.setContent(core, 'github/modelo.md', 'modelo novo\n')
  mentions(sync(core, target, '--force').output, TEMPLATE, 'link para um nome')
  assert.deepEqual(recorded(target)[TEMPLATE], before)
  assert.equal(h.read(target, UPPER), MINE)
})

test('sem --force, o link para a variante continua com o aviso de arquivo seu', linkAndTwo, () => {
  const core = makeKit()
  const target = h.makeTarget({ [UPPER]: MINE })
  link(target, TEMPLATE, 'PULL_REQUEST_TEMPLATE.md')
  const result = sync(core, target)
  mentions(result.output, TEMPLATE, 'já existe um arquivo seu com esse nome')
  assert.doesNotMatch(result.output, /link para um nome/)
  assert.equal(h.read(target, UPPER), MINE)
})

test('com --force, um link circular não trava a sincronização', linkAndTwo, () => {
  const core = makeKit()
  const target = h.makeTarget({ '.github/meu.md': MINE })
  link(target, TEMPLATE, 'PULL_REQUEST_TEMPLATE.md')
  link(target, UPPER, 'pull_request_template.md')
  const result = sync(core, target, '--force')
  mentions(result.output, TEMPLATE, 'link simbólico')
  assert.equal(h.read(target, '.claude/agents/qa.md'), 'agente qa\n')
})

test('com --force, não sobrescreve por uma pasta ligada a outra do projeto sem variante', links, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'gh/pull_request_template.md': MINE })
  link(target, '.github', 'gh')
  mentions(sync(core, target, '--force').output, TEMPLATE, 'gh/pull_request_template.md', 'não é um arquivo que o claude-kit entrega')
  assert.equal(h.read(target, 'gh/pull_request_template.md'), MINE)
})

test('com --force, links que trocam de caixa fora do caminho do kit não contam como variante', linkAndTwo, () => {
  const core = makeKit()
  const target = h.makeTarget({ 'docs/A.md': MINE, '.github/meu.md': MINE })
  link(target, 'docs/a.md', 'A.md')
  link(target, TEMPLATE, '../docs/a.md')
  const result = sync(core, target, '--force')
  assert.doesNotMatch(result.output, /link para um nome que só difere em maiúsculas/)
  mentions(result.output, TEMPLATE, 'não é um arquivo que o claude-kit entrega')
  assert.equal(h.read(target, 'docs/A.md'), MINE)
})
