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

const lines = (...parts) => `${parts.join('\n')}\n`

const assertEditPreserved = (installedContent, editedContent) => {
  assert.notEqual(editedContent, installedContent)
  const core = coreOf(installedContent)
  const target = installed(core)
  reformat(target, editedContent)
  h.setContent(core, AGENT, `${installedContent}\nLinha nova\n`)

  const result = h.run(core, target)

  assert.equal(result.status, 0, result.output)
  assert.match(result.output, /você editou este arquivo/)
  assert.equal(h.read(target, DEST), editedContent)
}

const swapped = (content, from, to) => {
  assert.ok(content.includes(from), from)
  return content.replace(from, () => to)
}

const signInCode = {
  'marcador em bloco de diff': [lines('Exemplo:', '', '```diff', '+ porta: 80', '```'), '+ porta: 80', '- porta: 80'],
  'negrito em bloco de crases': [lines('```', 'ls __tests__', '```'), '__tests__', '**tests**'],
  'ênfase em bloco de til': [lines('~~~sh', 'rm _cache_ .', '~~~'), '_cache_', '*cache*'],
  'bloco com quatro crases que contém três': [lines('````md', '```', '+ a', '```', '+ b', '````'), '+ b', '- b'],
  'bloco de til que contém crases': [lines('~~~~', '```', '* a', '~~~~'), '* a', '- a'],
  'bloco dentro de lista': [lines('- passo:', '', '  ```diff', '  + porta: 80', '  ```'), '+ porta', '- porta'],
  'bloco aberto na linha do marcador': [lines('- ```', '  + a', '  ```'), '+ a', '- a'],
  'bloco dentro de citação': [lines('> ```', '> + a', '> ```'), '+ a', '- a'],
  'bloco sem fechamento': [lines('Texto', '', '```', '+ a', '', '+ b'), '+ b', '- b'],
  'bloco sem fechamento dentro de lista seguido de outro bloco': [lines('- ```', '  a', 'fim do item', '', '```', '+ b', '```'), '+ b', '- b'],
  'linha com três crases no meio do texto antes de um bloco': [lines('``` a ``` b', '', '```', '+ c', '```'), '+ c', '- c'],
  'bloco por recuo': [lines('Texto', '', '    + porta: 80'), '+ porta', '- porta'],
  'bloco por recuo depois de um título que encerra a lista': [lines('- a', '  - b', '# Título', '    + d'), '+ d', '- d'],
  'bloco por recuo depois de um bloco que encerra a lista': [lines('- a', '  - b', '```', 'x', '```', '    + d'), '+ d', '- d'],
  'bloco por recuo depois de número que não começa lista': [lines('Texto', '2. não é lista', '', '     + d'), '+ d', '- d'],
  'bloco por tabulação': [lines('Texto', '', '\t_cache_'), '_cache_', '*cache*'],
  'bloco por recuo dentro de lista': [lines('- item', '', '      + porta: 80'), '+ porta', '- porta'],
  'bloco por recuo depois de uma lista encerrada': [lines('- a', '  - b', '    - c', '', 'Texto', '', '    + d'), '+ d', '- d'],
  'crases no meio da linha com negrito': [lines('Rode `ls __tests__` antes.'), '__tests__', '**tests**'],
  'crases no meio da linha com ênfase': [lines('Rode `rm _cache_ .` depois.'), '_cache_', '*cache*'],
  'crases duplas com crase dentro': [lines('Use `` a ` _b_ `` aqui.'), '_b_', '*b*'],
  'crases que seguem na linha de baixo': [lines('Rode `rm', '_cache_ .` depois.'), '_cache_', '*cache*'],
  'crases depois de crase com barra de escape': [lines('O sinal \\` abre `_a_` aqui.'), '_a_', '*a*'],
  'crase solta antes de outro item com código': [lines('- o sinal ` sozinho', '- rode `__x__`'), '__x__', '**x**'],
  'crase sem par': [lines('Texto ` com _a_ solto.'), '_a_', '*a*'],
  'crases em célula de tabela': [lines('| a | b |', '| --- | --- |', '| `x | y` | c |'), '`x | y`', '`x|y`'],
  'separador de tabela entre crases': [lines('| a |', '| --- |', '| `-----` |'), '`-----`', '`---`'],
  'cabeçalho do arquivo': [lines('---', 'paths:', '  - "a"', '---', '', 'Texto'), '  - "a"', '  * "a"'],
  'bloco de código em HTML sem linha que abra outro bloco': [lines('<pre>', 'rm _cache_ .', '</pre>'), '_cache_', '*cache*'],
  'bloco de código em HTML no meio do parágrafo': [lines('Veja <code>rm _cache_ .</code> aqui.'), '_cache_', '*cache*'],
  'sublinhado com barra de escape': [lines('Use \\_a\\_ aqui.'), '\\_a\\_', '\\*a\\*'],
  'bloco de código em HTML': [lines('<pre>', '+ a', '</pre>'), '+ a', '- a']
}

for (const [name, [content, from, to]] of Object.entries(signInCode)) {
  test(`sinal trocado em código conta como edição: ${name}`, () => {
    assertEditPreserved(content, swapped(content, from, to))
  })
}

test('sinais fora do código continuam sendo formatação em arquivo que tem código', () => {
  const content = lines('---', 'name: x', '---', '', '# T', '', '- rode `ls __tests__` com *calma*', '    - item aninhado com `a`', '', '    Parágrafo do item com __força__.', '', '```diff', '+ a', '```', '', '- depois do **bloco**', '', '| `x` | b |', '| --- | --- |', '', 'Texto ``a ` b`` e _fim_.')
  const reformatted = [['- rode', '* rode'], ['*calma*', '_calma_'], ['- item aninhado', '+ item aninhado'], ['__força__', '**força**'], ['- depois do **bloco**', '* depois do __bloco__'], ['| `x` | b |\n| --- | --- |', '|`x`|b|\n|-|-------|'], ['_fim_', '*fim*']].reduce((text, [from, to]) => swapped(text, from, to), content)
  const core = coreOf(content)
  const target = installed(core)
  reformat(target, reformatted)

  assertUntouched(target, reformatted)
})

const signInAccentedWord = {
  'letra com acento antes do sublinhado': ['Use maçã_verde_ aqui.', 'maçã_verde_', 'maçã*verde*'],
  'letra com acento depois do sublinhado': ['Use _verde_água aqui.', '_verde_água', '*verde*água'],
  'letra com acento depois do negrito': ['Use __verde__água aqui.', '__verde__água', '**verde**água'],
  'letra com acento decomposto antes do sublinhado': ['Use mac\u0327a\u0303_verde_ aqui.', '_verde_', '*verde*'],
  'letra de outro alfabeto antes do sublinhado': ['Use слово_тут_ aqui.', '_тут_', '*тут*']
}

for (const [name, [text, from, to]] of Object.entries(signInAccentedWord)) {
  test(`sublinhado dentro de palavra conta como edição: ${name}`, () => {
    const content = lines('# T', '', text)

    assertEditPreserved(content, swapped(content, from, to))
  })
}

test('registro só reformatado não é regravado quando nada muda', () => {
  const core = coreOf(original)
  const target = installed(core)
  const lockPath = path.join(target, LOCK)
  const reformatted = JSON.stringify(JSON.parse(fs.readFileSync(lockPath, 'utf8')), null, 4)
  fs.writeFileSync(lockPath, reformatted)

  const result = h.run(core, target)

  assert.equal(result.status, 0, result.output)
  assert.equal(h.read(target, LOCK), reformatted)
})

const markdownOnlySwaps = {
  'marcador no começo da linha': ['  * 2', '  - 2'],
  'ênfase com sublinhado': [' _x_ ', ' *x* ']
}

for (const [name, [from, to]] of Object.entries(markdownOnlySwaps)) {
  test(`regra de markdown não vale para o script de gancho: ${name}`, () => {
    const script = 'const a = 1\n  * 2\nconst b = a + _x_ + 1\n'
    const core = hookCore()
    h.write(path.join(core, 'hooks/gancho.cjs'), script)
    const target = installed(core)
    const edited = swapped(script, from, to)
    h.write(path.join(target, HOOK_DEST), edited)

    const result = h.run(core, target)

    assert.match(result.output, /você editou/)
    assert.equal(h.read(target, HOOK_DEST), edited)
  })
}

const aligned = lines('| Nome | Valor |', '| :--- | ---: |', '| a | b |')

for (const [name, from, to] of [['à esquerda', ':---', '---'], ['à direita', '---:', '---']]) {
  test(`dois pontos ${name} na linha separadora da tabela contam como edição`, () => {
    assertEditPreserved(aligned, swapped(aligned, from, to))
  })
}

test('letra trocada de minúscula para maiúscula conta como edição', () => {
  assertEditPreserved(original, swapped(original, 'item um', 'Item um'))
})

test('registro antigo, kit sem mudança e arquivo editado: preservado com aviso', () => {
  const core = coreOf(original)
  const target = installed(core)
  oldLock(target, original)
  const edited = swapped(original, 'item um', 'item uno')
  reformat(target, edited)

  const result = h.run(core, target)

  assert.match(result.output, /você editou este arquivo/)
  assert.equal(h.read(target, DEST), edited)
  assert.match(h.run(core, target).output, /você editou este arquivo/)
  assert.equal(h.read(target, DEST), edited)
})
