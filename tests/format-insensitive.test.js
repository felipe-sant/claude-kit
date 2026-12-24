const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const h = require('./helpers')

afterEach(h.cleanup)

const AGENT = 'agents/dev.md'
const DEST = '.claude/agents/dev.md'
const LOCK = '.claude/claude-kit.lock.json'

const original = [
  '# Titulo',
  '',
  '- item um',
  '- item dois',
  '',
  '| Nome | Valor |',
  '| --- | --- |',
  '| a | b |',
  '',
  'Texto com **negrito** e *enfase* e snake_case_word.',
  ''
].join('\n')

const makeCore = (content = original, extraItems = []) =>
  h.makeCore({ items: [{ group: 'agents', name: 'dev', files: content }, ...extraItems] })

const installed = (core) => {
  const target = h.makeTarget()
  assert.equal(h.run(core, target).status, 0)
  return target
}

const reformat = (target, content) => h.write(path.join(target, DEST), content)

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex')

const assertUntouched = (target, content) => {
  const result = h.run(h.lastCore, target)
  assert.equal(result.status, 0, result.output)
  assert.doesNotMatch(result.output, /você editou/)
  assert.doesNotMatch(result.output, /já existe um arquivo seu/)
  assert.equal(h.read(target, DEST), content)
  return result
}

const coreOf = (content) => {
  const core = makeCore(content)
  h.lastCore = core
  return core
}

const formattingCases = {
  'espaços e recuo': original.replace('- item um', '-   item um  ').replace('# Titulo', '#  Titulo\t'),
  'linhas em branco e fim de arquivo': `\n\n${original.replace('- item um\n- item dois', '- item um\n\n\n- item dois')}\n\n\n`,
  'fim de linha do Windows e marca de início': `﻿${original.replace(/\n/g, '\r\n')}`,
  'alinhamento de tabela': original.replace('| Nome | Valor |\n| --- | --- |\n| a | b |', '|Nome  |Valor |\n|------|:-----|\n|a     |b     |').replace(':-----', '-----'),
  'marcador de lista': original.replace('- item um\n- item dois', '* item um\n+ item dois'),
  'estilo de ênfase e de negrito': original.replace('**negrito**', '__negrito__').replace('*enfase*', '_enfase_')
}

for (const [name, content] of Object.entries(formattingCases)) {
  test(`arquivo reformatado só em ${name} fica como está, sem aviso, com o kit sem mudança`, () => {
    const core = coreOf(original)
    const target = installed(core)
    reformat(target, content)

    const result = assertUntouched(target, content)

    assert.match(result.output, /em dia/i)
  })
}

test('arquivo reformatado é atualizado quando o kit tem versão nova', () => {
  const core = coreOf(original)
  const target = installed(core)
  reformat(target, formattingCases['marcador de lista'])
  h.setContent(core, AGENT, `${original}Linha nova\n`)

  const result = h.run(core, target)

  assert.equal(result.status, 0, result.output)
  assert.doesNotMatch(result.output, /você editou/)
  assert.match(result.output, /Atualizados/)
  assert.equal(h.read(target, DEST), `${original}Linha nova\n`)
})

test('palavra mudada junto com reformatação continua sendo edição', () => {
  const core = coreOf(original)
  const target = installed(core)
  const edited = formattingCases['marcador de lista'].replace('item um', 'item uno')
  reformat(target, edited)
  h.setContent(core, AGENT, `${original}Linha nova\n`)

  const result = h.run(core, target)

  assert.match(result.output, /você editou este arquivo; não mexi nele\. Há uma versão nova/)
  assert.equal(h.read(target, DEST), edited)
})

const editCases = {
  'juntar duas palavras': original.replace('item um', 'itemum'),
  'acrescentar ponto e vírgula': original.replace('item dois', 'item dois;'),
  'mudar a numeração de uma lista': original.replace('- item um\n- item dois', '1. item um\n1. item dois'),
  'trocar um sublinhado dentro de uma palavra': original.replace('snake_case_word', 'snake*case*word')
}

test('trocar aspas duplas por simples conta como edição e o arquivo é preservado', () => {
  const withQuotes = `${original}Use "x" aqui.\n`
  const core = coreOf(withQuotes)
  const target = installed(core)
  const swapped = withQuotes.replace('"x"', "'x'")
  reformat(target, swapped)

  const result = h.run(core, target)

  assert.match(result.output, /você editou este arquivo/)
  assert.equal(h.read(target, DEST), swapped)
})

for (const [name, content] of Object.entries(editCases)) {
  test(`${name} conta como edição e o arquivo é preservado`, () => {
    const core = coreOf(original)
    const target = installed(core)
    reformat(target, content)

    const result = h.run(core, target)

    assert.match(result.output, /você editou este arquivo/)
    assert.equal(h.read(target, DEST), content)
  })
}

test('arquivo só reformatado que saiu do catálogo é removido', () => {
  const core = coreOf(original)
  const target = installed(core)
  reformat(target, formattingCases['marcador de lista'])
  h.removeItem(core, 'agents', 'dev')

  const result = h.run(core, target)

  assert.match(result.output, /Removidos/)
  assert.ok(!h.exists(target, DEST))
})

test('arquivo editado de verdade que saiu do catálogo é mantido com aviso', () => {
  const core = coreOf(original)
  const target = installed(core)
  reformat(target, `${original}palavra a mais\n`)
  h.removeItem(core, 'agents', 'dev')

  const result = h.run(core, target)

  assert.match(result.output, /saiu do claude-kit, mas você editou este arquivo/)
  assert.ok(h.exists(target, DEST))
})

test('sem registro, arquivo igual ao do kit ignorando a formatação passa a ser acompanhado sem ser reescrito', () => {
  const core = coreOf(original)
  const reformatted = formattingCases['marcador de lista']
  const target = h.makeTarget({ [DEST]: reformatted })

  const result = h.run(core, target)

  assert.match(result.output, /Já em dia/)
  assert.doesNotMatch(result.output, /já existe um arquivo seu/)
  assert.equal(h.read(target, DEST), reformatted)
  assert.ok(DEST in JSON.parse(h.read(target, LOCK)).files)
})

test('sem registro, arquivo que difere além da formatação fica intocado, fora do registro', () => {
  const core = coreOf(original)
  const different = `${original}palavra a mais\n`
  const target = h.makeTarget({ [DEST]: different })

  const result = h.run(core, target)

  assert.match(result.output, /já existe um arquivo seu com esse nome/)
  assert.equal(h.read(target, DEST), different)
  assert.ok(!h.exists(target, LOCK) || !(DEST in JSON.parse(h.read(target, LOCK)).files))
})

test('o registro guarda a marca do conteúdo sem formatação depois do hash exato', () => {
  const core = coreOf(original)
  const target = installed(core)

  const entry = JSON.parse(h.read(target, LOCK)).files[DEST]

  assert.deepEqual(Object.keys(entry), ['hash', 'normalizedHash', 'version'])
  assert.equal(entry.hash, sha(original))
  assert.match(entry.normalizedHash, /^[0-9a-f]{64}$/)
  assert.notEqual(entry.normalizedHash, entry.hash)
})

const oldLock = (target, content) => {
  const lock = JSON.parse(h.read(target, LOCK))
  lock.files[DEST] = { hash: sha(content), version: '1.0.0' }
  h.write(path.join(target, LOCK), `${JSON.stringify(lock, null, 2)}\n`)
}

test('registro antigo, kit sem mudança e arquivo reformatado: sem aviso e a marca é completada', () => {
  const core = coreOf(original)
  const target = installed(core)
  oldLock(target, original)
  const reformatted = formattingCases['marcador de lista']
  reformat(target, reformatted)

  assertUntouched(target, reformatted)

  const entry = JSON.parse(h.read(target, LOCK)).files[DEST]
  assert.deepEqual(Object.keys(entry), ['hash', 'normalizedHash', 'version'])
})

test('registro antigo, kit mudou e arquivo diferente do gravado: preservado com aviso', () => {
  const core = coreOf(original)
  const target = installed(core)
  oldLock(target, original)
  const reformatted = formattingCases['marcador de lista']
  reformat(target, reformatted)
  h.setContent(core, AGENT, `${original}Linha nova\n`)

  const result = h.run(core, target)

  assert.match(result.output, /você editou este arquivo; não mexi nele\. Há uma versão nova/)
  assert.equal(h.read(target, DEST), reformatted)
})

test('registro antigo, arquivo que saiu do catálogo e kit mudou: mantido com aviso', () => {
  const core = coreOf(original)
  const target = installed(core)
  oldLock(target, `${original}versao anterior\n`)
  const reformatted = formattingCases['marcador de lista']
  reformat(target, reformatted)
  h.removeItem(core, 'agents', 'dev')

  const result = h.run(core, target)

  assert.match(result.output, /você editou este arquivo/)
  assert.ok(h.exists(target, DEST))
})

test('formatador sobre todos os arquivos e o registro: duas sincronizações sem aviso e sem alterar nada', () => {
  const core = h.makeCore({
    items: [
      { group: 'agents', name: 'dev', files: original },
      { group: 'rules', name: 'regra', files: '# Regra\n\n- a\n- b\n' }
    ]
  })
  const target = installed(core)
  reformat(target, formattingCases['marcador de lista'])
  h.write(path.join(target, '.claude/rules/regra.md'), '# Regra\n\n\n* a\n* b\n\n')
  const lockPath = path.join(target, LOCK)
  fs.writeFileSync(lockPath, JSON.stringify(JSON.parse(fs.readFileSync(lockPath, 'utf8')), null, 4))

  const first = h.run(core, target)
  const before = h.snapshot(target)
  const second = h.run(core, target)

  assert.doesNotMatch(first.output + second.output, /você editou|já existe um arquivo seu/)
  assert.match(second.output, /em dia/i)
  assert.equal(h.snapshot(target), before)
})

test('registro só reformatado é regravado quando algo muda na sincronização', () => {
  const core = coreOf(original)
  const target = installed(core)
  const lockPath = path.join(target, LOCK)
  fs.writeFileSync(lockPath, JSON.stringify(JSON.parse(fs.readFileSync(lockPath, 'utf8')), null, 4))
  h.write(path.join(core, 'agents/novo.md'), 'novo\n')
  const catalogPath = path.join(core, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  catalog.agents.novo = { path: 'agents/novo.md', applies: ['all'], description: 'novo' }
  fs.writeFileSync(catalogPath, JSON.stringify(catalog))

  h.run(core, target)

  const files = JSON.parse(h.read(target, LOCK)).files
  assert.ok('.claude/agents/novo.md' in files)
  assert.ok(h.read(target, LOCK).includes('\n  "files"'))
})

test('com --force, arquivo editado de verdade é sobrescrito', () => {
  const core = coreOf(original)
  const target = installed(core)
  reformat(target, `${original}palavra a mais\n`)

  const result = h.run(core, target, '--force')

  assert.match(result.output, /Sobrescritos/)
  assert.equal(h.read(target, DEST), original)
})

test('com --force, arquivo só reformatado com o kit sem mudança fica como está', () => {
  const core = coreOf(original)
  const target = installed(core)
  const reformatted = formattingCases['marcador de lista']
  reformat(target, reformatted)

  const result = h.run(core, target, '--force')

  assert.doesNotMatch(result.output, /Sobrescritos/)
  assert.equal(h.read(target, DEST), reformatted)
})

test('com --force, arquivo só reformatado com versão nova é atualizado e não sobrescrito', () => {
  const core = coreOf(original)
  const target = installed(core)
  reformat(target, formattingCases['marcador de lista'])
  h.setContent(core, AGENT, `${original}Linha nova\n`)

  const result = h.run(core, target, '--force')

  assert.match(result.output, /Atualizados/)
  assert.doesNotMatch(result.output, /Sobrescritos/)
  assert.equal(h.read(target, DEST), `${original}Linha nova\n`)
})

const hookScript = 'const a = "x"\nif (a) {\n  run(a)\n}\n'

const HOOK_DEST = '.claude/hooks/gancho.cjs'

const hookCore = () => {
  const core = h.makeCore()
  h.write(path.join(core, 'hooks/gancho.cjs'), hookScript)
  const catalogPath = path.join(core, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  catalog.hooks = { gancho: { path: 'hooks/gancho.cjs', applies: ['all'], description: 'gancho' } }
  fs.writeFileSync(catalogPath, JSON.stringify(catalog))
  return core
}

test('script de gancho reformatado só em espaços e linhas não conta como edição', () => {
  const core = hookCore()
  const target = installed(core)
  h.write(path.join(target, HOOK_DEST), 'const a = "x"\n\n\nif (a) {\n      run(a)\n}\n\n')

  const result = h.run(core, target)

  assert.doesNotMatch(result.output, /você editou/)
})

test('script com aspas trocadas ou ponto e vírgula conta como edição', () => {
  const core = hookCore()
  const target = installed(core)
  h.write(path.join(target, HOOK_DEST), hookScript.replace('"x"', "'x'"))
  assert.match(h.run(core, target).output, /você editou/)

  h.write(path.join(target, HOOK_DEST), hookScript.replace('run(a)', 'run(a);'))
  assert.match(h.run(core, target).output, /você editou/)
})

test('configurações do Claude reformatadas continuam sem aviso e sem regravar', () => {
  const core = makeCore(original, [{ group: 'settings', name: 'base', files: { permissions: { allow: ['Bash(ls)'] } } }])
  const target = installed(core)
  const settingsPath = path.join(target, '.claude/settings.json')
  assert.ok(fs.existsSync(settingsPath))
  fs.writeFileSync(settingsPath, JSON.stringify(JSON.parse(fs.readFileSync(settingsPath, 'utf8')), null, 4))
  const before = h.snapshot(target)

  const result = h.run(core, target)

  assert.doesNotMatch(result.output, /você editou/)
  assert.equal(h.snapshot(target), before)
})
