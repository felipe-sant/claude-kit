const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')
const PACKAGE_RULES = require('./package-rule-names')

afterEach(h.cleanup)

const catalog = JSON.parse(fs.readFileSync(path.join(h.repoRoot, 'catalog.json'), 'utf8'))
const profiles = fs.readdirSync(path.join(h.repoRoot, 'profiles')).map((file) => file.replace('.json', ''))
const OPENING = 'Esta regra vale para repositórios do tipo pacote publicado.'

const CONTRACT = {
  'package-content-standard': {
    paths: ['package.json', '.npmignore', 'composer.json', '.gitattributes'],
    points: {
      'ignorados em subpasta': /`\.npmignore` ou um `\.gitignore` em subpasta retira, sem avisar/,
      'padrão do Composer que funciona': /`\/\* export-ignore`.*`-export-ignore`.*Não use `\* export-ignore`: as pastas reincluídas saem vazias/,
      'código copiado de terceiro': /Código copiado de terceiro vai com a licença dele.*`package-third-party-standard`/,
      'lista de inclusão': /lista de inclusão, nunca de exclusão/,
      'configuração interna fora': /Nenhuma configuração interna de desenvolvimento vai no pacote/,
      'conferência antes de publicar': /Antes de publicar, confira a lista do que vai no pacote/,
      'como conferir no npm': /`npm pack --dry-run`/
    }
  },
  'package-dependency-standard': {
    paths: ['package.json', 'composer.json'],
    headline: ['a regra de dependências exige dependência de pares com faixa de versões', /faixa de versões aceitas/],
    points: {
      'pares no Composer': /declare a biblioteca em `require`, com a faixa/,
      'menor e maior versão são recomendação': /Recomendado, não obrigatório: rode os testes com a menor e a maior versão/,
      'ferramenta de desenvolvimento fora das dependências do consumidor': /nunca é dependência que o consumidor instala/,
      'dependência de pares': /entra como dependência de pares/,
      'faixa de versões': /Toda dependência de pares declara a faixa de versões aceitas/,
      'tipos usados pelos arquivos publicados': /arquivos de tipos publicados usam os tipos de outro pacote/
    }
  },
  'package-publish-guard-standard': {
    paths: ['package.json', 'composer.json'],
    headline: ['a regra de proteção diz que o tipo é informado à mão enquanto a marca estiver ligada', /Com a marca ligada.*informe o tipo à mão/],
    points: {
      'marca que recusa a publicação': /`"private": true` no `package\.json`: o npm recusa publicar/,
      'Composer sem marca': /No Composer não há marca que recuse a publicação/,
      'quem tira a marca': /só sai por decisão explícita do dono do pacote/,
      'tipo informado à mão': /informe o tipo à mão, com `--type package`/
    }
  },
  'package-versioning-standard': {
    paths: ['package.json', 'composer.json', 'CHANGELOG.md', '.changeset/**'],
    headline: ['a regra de versionamento diz quando subir cada número da versão', /quando subir cada número da versão/],
    points: {
      'versão do Composer': /A versão vem da etiqueta do git/,
      'quebra: restringir o que se importa': /Passar a restringir o que pode ser importado/,
      'quebra: versão aceita ou formato': /Deixar de aceitar uma versão de dependência de pares/,
      'quebra: opção, comando ou arquivo': /Mudar o nome, o formato ou o valor padrão de opção, comando ou arquivo/,
      'quebra: algo exportado': /Remover ou renomear algo exportado, ou mudar assinatura/,
      'automação é recomendação': /Recomendado, não obrigatório: a automação recusa/,
      'zerar os números da direita': /Ao subir um número, zere os que ficam à direita/,
      'convenção antes da 1.0.0': /Antes da 1\.0\.0.*é convenção deste padrão.*todo o resto, inclusive novidade e marcar como obsoleto, sobe a CORREÇÃO/,
      'mudança que quebra': /Remover ou renomear algo exportado/,
      'número maior': /Mudança que quebra quem usa sobe o número MAIOR/,
      'número menor': /Novidade compatível sobe o número MENOR/,
      'número de correção': /Correção compatível sobe o número de CORREÇÃO/,
      'histórico de mudanças': /Toda versão publicada tem uma entrada no histórico de mudanças/,
      'ferramenta de notas do projeto vence': /ferramenta de notas de versão, ela vence a escrita à mão/
    }
  },
  'package-public-api-standard': {
    paths: ['package.json', '**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts', '**/*.js', '**/*.jsx', '**/*.mjs', '**/*.cjs', '**/*.vue', '**/*.php'],
    headline: ['a regra de interface pública exige o aviso de obsoleto antes de remover', /Antes de remover algo, marque-o como obsoleto/],
    points: {
      'interface no Composer': /no Composer, a documentação lista as classes e funções públicas/,
      'conferir o versionamento ao mudar o exportado': /Ao mudar o que é exportado, abra e siga o `package-versioning-standard`/,
      'exportação declarada': /declara explicitamente o que exporta/,
      'o resto é interno': /O que não está declarado é interno/,
      'mudar sem quebrar': /Mude sem quebrar quando der/,
      'obsoleto antes de remover': /Antes de remover algo, marque-o como obsoleto e avise quem usa/,
      'prazo do aviso': /pelo menos uma versão de novidade compatível antes da versão que remove/
    }
  },
  'package-types-standard': {
    paths: ['package.json', 'tsconfig*.json', '**/*.ts', '**/*.d.ts'],
    headline: ['a regra de tipos exige tipos gerados do código', /gerados do próprio código/],
    points: {
      'exceção de tipos à mão só em JavaScript': /Exceção: pacote escrito só em JavaScript pode ter os arquivos de tipos escritos à mão, desde que um teste confira que eles batem com o código/,
      'o que o teste dos tipos à mão confere': /cada ponto de entrada exporta exatamente os valores que os tipos declaram \(o que só existe como tipo, como uma interface, fica de fora\), e que um exemplo de uso passa na checagem de tipos e, ao ser executado, dá o resultado esperado/,
      'tipos do mesmo formato': /cada um aponta para os tipos do mesmo formato/,
      'arquivo apontado existe no pacote': /Todo arquivo apontado, de código e de tipos, existe no pacote publicado/,
      'tipos no Composer': /No Composer, os tipos são os do próprio código/,
      'tipos gerados do código': /são gerados do próprio código, no build, e nunca escritos à mão/,
      'formato declarado': /O pacote declara o formato do código publicado/,
      'tipos por ponto de entrada': /Cada ponto de entrada diz onde estão os seus tipos/,
      'pacote sem código tipado': /declara o formato e dispensa os arquivos de tipos/
    }
  },
  'package-third-party-standard': {
    paths: ['**/*.woff', '**/*.woff2', '**/*.ttf', '**/*.otf', '**/*.svg', '**/*.png', '**/*.jpg', '**/*.jpeg', '**/*.gif', '**/*.webp', '**/*.mp3', '**/*.wav', '**/*.ogg', '**/*.m4a', '**/*.flac', '**/LICENSE*', '**/NOTICE*'],
    headline: ['a regra de arquivos de terceiros proíbe arquivo sem licença conhecida', /Arquivo sem licença conhecida/],
    points: {
      'licença junto': /vai com a licença dele junto/,
      'compatível com a do pacote': /A licença precisa ser compatível com a do pacote/,
      'sem licença não entra': /Arquivo sem licença conhecida, ou com licença incompatível, não entra no pacote/
    }
  },
  'package-release-standard': {
    paths: ['package.json', 'composer.json', '.npmrc', '.github/workflows/**'],
    headline: ['a regra de publicação proíbe segredo de publicação no código e no pacote', /Nenhum segredo de publicação fica no código, no repositório ou no pacote/],
    points: {
      'publicação no Composer': /Publicar é criar a etiqueta de versão/,
      'quem publica': /Quem publica é a automação de publicação do repositório/,
      'de onde sai': /sai da branch principal ou de uma etiqueta de versão/,
      'verificação antes': /os testes, o lint e a conferência do conteúdo/,
      'sem segredo': /Nenhum segredo de publicação fica no código, no repositório ou no pacote/
    }
  }
}

const rulePath = (name) => `.claude/rules/${name}.md`
const ruleText = (name) => fs.readFileSync(path.join(h.repoRoot, catalog.rules[name].path), 'utf8')
const lock = (target) => JSON.parse(h.read(target, '.claude/claude-kit.lock.json'))

function sync(target, ...args) {
  const result = h.run(h.repoRoot, target, ...args)
  assert.equal(result.status, 0, result.output)
  return result
}

const installedPackageRules = (target) => {
  const dir = path.join(target, '.claude', 'rules')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((file) => file.startsWith('package-')).map((file) => file.replace('.md', '')).sort()
}

const everyRule = [...PACKAGE_RULES].sort()

test('com o tipo pacote publicado o projeto recebe a regra de conteúdo publicado', () => {
  const target = h.makeTarget()

  sync(target, '--type', 'package')

  assert.ok(h.exists(target, rulePath('package-content-standard')))
})

test('com o tipo pacote publicado informado o projeto recebe cada regra de pacote uma vez', () => {
  const target = h.makeTarget()

  const result = sync(target, '--type', 'package')

  assert.deepEqual(installedPackageRules(target), everyRule)
  for (const name of PACKAGE_RULES) {
    assert.equal(result.output.split(`  ${rulePath(name)}\n`).length, 2, result.output)
    assert.equal(h.read(target, rulePath(name)), ruleText(name), name)
  }
})

test('pacote publicável descoberto recebe as regras de pacote', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ name: 'lib', version: '1.0.0', files: ['index.js'] }) })

  sync(target)

  assert.deepEqual(installedPackageRules(target), everyRule)
})

const WITHOUT_PACKAGE_RULES = {
  'tipo aplicação': [{}, ['--type', 'app']],
  'tipo serviço': [{}, ['--type', 'service']],
  'sem tipo e sem terminal': [{}, []],
  'com React e TypeScript': [{ 'package.json': JSON.stringify({ dependencies: { react: '18' }, devDependencies: { typescript: '5' } }) }, []],
  'com NestJS': [{ 'package.json': JSON.stringify({ dependencies: { '@nestjs/core': '10' } }) }, []],
  'com AdonisJS': [{ 'package.json': JSON.stringify({ dependencies: { '@adonisjs/core': '6' } }) }, []],
  'com Laravel': [{ 'composer.json': JSON.stringify({ require: { 'laravel/framework': '11' } }) }, []]
}

for (const [situation, [files, args]] of Object.entries(WITHOUT_PACKAGE_RULES)) {
  test(`projeto ${situation} não recebe regra de pacote publicado`, () => {
    const target = h.makeTarget(files)

    sync(target, ...args)

    assert.deepEqual(installedPackageRules(target), [])
  })
}

for (const profile of profiles) {
  test(`com o perfil ${profile} só o tipo pacote publicado recebe as regras de pacote`, () => {
    const published = h.makeTarget()
    sync(published, '--profile', profile, '--type', 'package')

    assert.deepEqual(installedPackageRules(published), everyRule)
    for (const type of ['app', 'service']) {
      const target = h.makeTarget()
      sync(target, '--profile', profile, '--type', type)
      assert.deepEqual(installedPackageRules(target), [], type)
    }
  })
}

test('trocar para aplicação retira as regras de pacote não editadas', () => {
  const target = h.makeTarget()
  sync(target, '--type', 'package')

  sync(target, '--type', 'app')

  assert.deepEqual(installedPackageRules(target), [])
})

test('trocar para aplicação mantém a regra de pacote editada e avisa', () => {
  const [edited] = PACKAGE_RULES
  const target = h.makeTarget()
  sync(target, '--type', 'package')
  h.write(path.join(target, rulePath(edited)), '# Minha versão\n')

  const result = sync(target, '--type', 'app')

  assert.deepEqual(installedPackageRules(target), [edited])
  assert.equal(h.read(target, rulePath(edited)), '# Minha versão\n')
  assert.ok(result.output.split('\n').some((line) => line.includes(`${rulePath(edited)}: `) && line.includes('você editou este arquivo')), result.output)
})

test('arquivo do usuário com o nome de uma regra de pacote só muda com --force', () => {
  const files = Object.fromEntries(PACKAGE_RULES.map((name) => [rulePath(name), '# Do usuário\n']))
  const target = h.makeTarget(files)

  sync(target, '--type', 'package')

  for (const name of PACKAGE_RULES) assert.equal(h.read(target, rulePath(name)), '# Do usuário\n', name)

  sync(target, '--force')

  for (const name of PACKAGE_RULES) assert.equal(h.read(target, rulePath(name)), ruleText(name), name)
})

test('a configuração gerada do próprio kit traz as regras de pacote', () => {
  for (const name of PACKAGE_RULES) {
    assert.ok(lock(h.repoRoot).files[rulePath(name)], name)
    assert.equal(h.read(h.repoRoot, rulePath(name)), ruleText(name), name)
  }
})

test('o contrato cobre exatamente as regras de pacote do catálogo', () => {
  const inCatalog = Object.keys(catalog.rules).filter((name) => name.startsWith('package-'))

  assert.deepEqual(inCatalog.sort(), everyRule)
  assert.deepEqual(Object.keys(CONTRACT).sort(), everyRule)
})

for (const [name, { paths, points, headline }] of Object.entries(CONTRACT)) {
  const bodyLines = () => ruleText(name).split('\n---\n')[1].replace(OPENING, '').split('\n')

  test(`${name} é curta, vale só para pacote publicado e não traz código nem caminho de pasta`, () => {
    const text = ruleText(name)
    const [header, body] = text.split('\n---\n')
    const lines = body.trim().split('\n')

    assert.deepEqual(catalog.rules[name].applies, ['package'])
    assert.equal(catalog.rules[name].path, `rules/${name}.md`)
    assert.deepEqual([...header.matchAll(/^ {2}- "(.+)"$/gm)].map((match) => match[1]), paths)
    assert.match(lines[0], /^# /)
    assert.ok(lines[2].startsWith(OPENING), lines[2])
    assert.ok(text.split('\n').length <= 60, `${text.split('\n').length} linhas`)
    assert.doesNotMatch(text, /```/)
    assert.doesNotMatch(text, /(^|[\s`(])(\/home\/|\/Users\/|[A-Za-z]:\\|src\/|\.\.\/)/)
  })

  if (headline) {
    test(headline[0], () => assert.match(bodyLines().join('\n'), headline[1]))
  }

  test(`${name} diz que a convenção do projeto não dispensa o obrigatório`, () => {
    assert.equal(bodyLines().filter((line) => /^Os itens obrigatórios valem mesmo quando o projeto tem outra convenção/.test(line)).length, 1)
  })

  test(`${name} separa o que é obrigatório do que é escolha do projeto`, () => {
    assert.match(ruleText(name), /^\*\*Obrigatório/m)
    assert.match(ruleText(name), /^\*\*Escolha do projeto\*\*$/m)
  })

  for (const [point, pattern] of Object.entries(points)) {
    test(`${name} traz o ponto obrigatório: ${point}`, () => {
      assert.equal(bodyLines().filter((line) => pattern.test(line)).length, 1, `${pattern}`)
    })
  }
}

const RECOGNITION = /Em pacote publicado \(alguma regra `package-\*-standard` instalada em `\.claude\/rules\/`\)/
const REVIEW_TEXTS = { 'a skill de revisão': 'skills/code-review/SKILL.md', 'o revisor': 'agents/reviewer.md' }
const DOCUMENTATION_SKILL = 'skills/documentation/SKILL.md'
const REVIEW_THEMES = ['conteúdo publicado', 'dependências', 'proteção contra publicação acidental', 'versionamento', 'interface pública', 'tipos e formato de entrega', 'arquivos de terceiros', 'publicação']
const BLOCKING = [
  'mudança que quebra quem usa sem subir o número certo da versão (com ferramenta de notas, sem a nota do tipo certo) ou sem aviso de obsoleto',
  'ferramenta de desenvolvimento como dependência do consumidor',
  'arquivo de terceiro sem licença',
  'configuração interna ou segredo indo para o pacote',
  'segredo de publicação no repositório'
]
const DOCUMENTED = ['como instalar', 'o que é exportado', 'as dependências de pares e as versões aceitas', 'o formato entregue', 'o histórico de mudanças', 'os avisos do que vai sair']

function packageStep(file) {
  const lines = fs.readFileSync(path.join(h.repoRoot, file), 'utf8').split('\n').filter((line) => RECOGNITION.test(line))
  assert.equal(lines.length, 1, `${file} deve ter um passo de pacote publicado`)
  return lines[0]
}

for (const [who, file] of Object.entries(REVIEW_TEXTS)) {
  test(`${who} confere as regras de pacote só quando estão instaladas`, () => {
    const step = packageStep(file)

    assert.ok(step.includes(`confira a mudança contra as regras de pacote instaladas: ${REVIEW_THEMES.slice(0, -1).join(', ')} e ${REVIEW_THEMES.at(-1)}.`), step)
    assert.match(step, /Sem essas regras, não as exija nem bloqueie por elas\./)
  })

  test(`${who} diz o que bloqueia nas regras de pacote`, () => {
    const step = packageStep(file)
    const blocking = step.slice(step.indexOf('Bloqueiam:'), step.indexOf('o resto segue a gravidade do achado'))

    for (const item of BLOCKING) assert.ok(blocking.includes(item), item)
  })
}

test('a skill de documentação pede os itens do pacote só quando as regras estão instaladas', () => {
  const step = packageStep(DOCUMENTATION_SKILL)

  for (const item of DOCUMENTED) assert.ok(step.includes(item), item)
  assert.match(step, /Sem essas regras, o passo não vale\./)
})

test('o README diz como desligar as regras de pacote e o que acontece com a editada', () => {
  const lines = fs.readFileSync(path.join(h.repoRoot, 'README.md'), 'utf8').split('\n')

  assert.equal(lines.filter((line) => /Para desligar as regras de pacote, rode com `--type app`.*regra que você editou é mantida e continua sendo cobrada até ser apagada/.test(line)).length, 1)
})
