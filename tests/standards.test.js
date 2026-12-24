const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const script = path.join(h.repoRoot, 'bin', 'ai-sync.js')
const catalog = JSON.parse(fs.readFileSync(path.join(h.repoRoot, 'catalog.json'), 'utf8'))
const general = ['code-standard', 'testing-standard', 'security-standard', 'review-standard', 'commit-standard', 'git-standard', 'feedback-standard', 'pull-request-standard', 'issue-standard']
const backendRules = ['api-standard', 'api-contract-standard', 'observability-standard', 'http-security-standard']
const stackRules = {
  react: ['react-standard', 'style-standard', 'react-organization-standard', 'frontend-testing-standard', 'accessibility-standard'],
  nestjs: ['nestjs-standard', 'database-access-standard', 'concurrency-standard', 'query-standard', 'schema-migration-standard', 'container-standard', ...backendRules],
  laravel: ['laravel-standard', 'database-access-standard', 'concurrency-standard', 'query-standard', 'schema-migration-standard', 'container-standard', ...backendRules],
  adonisjs: ['adonisjs-standard', 'database-access-standard', 'concurrency-standard', 'query-standard', 'schema-migration-standard', 'container-standard', ...backendRules],
  typescript: ['typescript-standard'],
  'redux-toolkit': []
}

function sync(target, ...args) {
  const result = spawnSync('node', [script, target, ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

function rulesOf(target) {
  const dir = path.join(target, '.claude', 'rules')
  return fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => f.replace('.md', '')).sort() : []
}

const projects = {
  react: { 'package.json': JSON.stringify({ dependencies: { react: '18' } }) },
  nestjs: { 'package.json': JSON.stringify({ dependencies: { '@nestjs/core': '10' } }) },
  laravel: { 'composer.json': JSON.stringify({ require: { 'laravel/framework': '11' } }) },
  adonisjs: { 'package.json': JSON.stringify({ dependencies: { '@adonisjs/core': '6' } }) },
  typescript: { 'package.json': JSON.stringify({ devDependencies: { typescript: '5' } }) },
  'redux-toolkit': { 'package.json': JSON.stringify({ dependencies: { '@reduxjs/toolkit': '2' } }) }
}

for (const [stack, files] of Object.entries(projects)) {
  test(`projeto ${stack} recebe os padrões gerais e só os de ${stack}`, () => {
    const target = h.makeTarget(files)
    const output = sync(target)

    assert.match(output, new RegExp(`Stacks detectadas: ${stack}$`, 'm'))
    assert.deepEqual(rulesOf(target), [...general, ...stackRules[stack]].sort())
  })
}

test('projeto com React e NestJS recebe os padrões das duas stacks e de mais nenhuma', () => {
  const target = h.makeTarget({
    'web/package.json': projects.react['package.json'],
    'api/package.json': projects.nestjs['package.json']
  })
  sync(target)

  assert.deepEqual(rulesOf(target), [...general, ...stackRules.react, ...stackRules.nestjs].sort())
  assert.equal(rulesOf(target).filter((name) => backendRules.includes(name)).length, backendRules.length)
})

for (const dependency of ['i18next', 'react-i18next', 'next-intl', 'vue-i18n']) {
  test(`projeto com ${dependency} recebe o padrão de tradução`, () => {
    const target = h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { [dependency]: '1' } }) })
    const output = sync(target)

    assert.match(output, /Stacks detectadas: i18n$/m)
    assert.deepEqual(rulesOf(target), [...general, 'i18n-standard'].sort())
  })
}

test('projeto Laravel com pacote de idiomas recebe o padrão de tradução e o do Laravel', () => {
  const target = h.makeTarget({ 'composer.json': JSON.stringify({ require: { 'laravel/framework': '11', 'laravel-lang/lang': '15' } }) })
  sync(target)

  assert.deepEqual(rulesOf(target), [...general, 'laravel-standard', 'database-access-standard', 'concurrency-standard', 'query-standard', 'schema-migration-standard', 'container-standard', ...backendRules, 'i18n-standard'].sort())
})

test('projeto com NestJS e Laravel recebe a regra de containers uma única vez', () => {
  const target = h.makeTarget({
    'api/package.json': projects.nestjs['package.json'],
    'admin/composer.json': projects.laravel['composer.json']
  })
  sync(target)

  const expected = [...new Set([...general, ...stackRules.nestjs, ...stackRules.laravel])].sort()
  assert.deepEqual(rulesOf(target), expected)
  assert.equal(rulesOf(target).filter((rule) => rule === 'container-standard').length, 1)
})

test('projeto React sem stack de backend não recebe a regra de containers', () => {
  const target = h.makeTarget(projects.react)
  sync(target)

  assert.ok(!rulesOf(target).includes('container-standard'))
})

test('projeto sem biblioteca de tradução não recebe o padrão de tradução', () => {
  const target = h.makeTarget(projects.react)
  sync(target)

  assert.ok(!rulesOf(target).includes('i18n-standard'))
})

test('projeto com React e TypeScript recebe os padrões das duas stacks', () => {
  const target = h.makeTarget({
    'package.json': JSON.stringify({ dependencies: { react: '18' }, devDependencies: { typescript: '5' } })
  })
  const output = sync(target)

  assert.match(output, /Stacks detectadas: .*typescript/)
  assert.deepEqual(rulesOf(target), [...general, ...stackRules.react, ...stackRules.typescript].sort())
})

test('projeto sem stack conhecida recebe só os padrões gerais', () => {
  const target = h.makeTarget()
  sync(target)

  assert.deepEqual(rulesOf(target), [...general].sort())
})

test('padrão editado no projeto não é apagado nem sobrescrito pela próxima sincronização', () => {
  const target = h.makeTarget(projects.react)
  sync(target)
  const file = path.join(target, '.claude', 'rules', 'react-standard.md')
  const edited = `${fs.readFileSync(file, 'utf8')}- Regra do meu projeto.\n`
  fs.writeFileSync(file, edited)
  const output = sync(target)

  assert.equal(fs.readFileSync(file, 'utf8'), edited)
  assert.match(output, /react-standard\.md: você editou este arquivo/)
})

test('projeto só React recebe nenhuma regra de backend', () => {
  const target = h.makeTarget(projects.react)
  sync(target)

  for (const name of backendRules) assert.ok(!rulesOf(target).includes(name), name)
})

test('projeto sem stack reconhecida e todos os perfis manuais não recebem regras de backend', () => {
  const profileArgs = fs.readdirSync(path.join(h.repoRoot, 'profiles')).map((file) => ['--profile', file.replace('.json', '')])
  for (const args of [[], ...profileArgs]) {
    const target = h.makeTarget()
    sync(target, ...args)

    for (const name of backendRules) assert.ok(!rulesOf(target).includes(name), `${args.join(' ')} ${name}`)
  }
})

const backendRuleContent = {
  'api-standard': [/Configuração/, /Validação de entrada/, /Formato de erro/, /Prefixo e versão/, /Documentação interativa/, /Escolha do projeto/, /Obrigatório/, /nunca o valor recebido/, /pilha/, /404/],
  'api-contract-standard': [/Recursos e respostas/, /Listagem/, /tamanho máximo/, /idempot/, /ordem de publicação/, /Identificador inválido/, /nunca erro do servidor/],
  'observability-standard': [/JSON/, /sem a parte da consulta/, /Nunca vai para o log/, /antes do CORS/, /nível de aviso/, /Desligamento ordenado/, /Como testar/, /\bSIGTERM\b/],
  'http-security-standard': [/Cabeçalhos de segurança/, /inclusive resposta de erro/, /CORS/, /Curinga/, /Como testar/, /nenhuma origem é liberada/]
}

for (const [name, patterns] of Object.entries(backendRuleContent)) {
  test(`${name} traz os pontos obrigatórios e diz que vale para código de servidor`, () => {
    const text = fs.readFileSync(path.join(h.repoRoot, 'rules', `${name}.md`), 'utf8')
    const body = text.split('\n---\n')[1].trim().split('\n')

    assert.match(body[2], /vale para o código de servidor/)
    for (const pattern of patterns) assert.match(text, pattern)
  })
}

test('as regras de backend não têm bloco de código nem caminho de arquivo', () => {
  for (const name of backendRules) {
    const text = fs.readFileSync(path.join(h.repoRoot, 'rules', `${name}.md`), 'utf8')

    assert.doesNotMatch(text, /```/, name)
    assert.doesNotMatch(text, /(^|[\s`(])(\/home\/|\/Users\/|[A-Za-z]:\\|src\/|\.\.\/)/, name)
  }
})

test('cada padrão de stack se limita aos arquivos da stack e todo padrão é curto', () => {
  for (const [name, item] of Object.entries(catalog.rules)) {
    const text = fs.readFileSync(path.join(h.repoRoot, item.path), 'utf8')
    const lines = text.split('\n').length
    assert.ok(lines <= 60, `${name} tem ${lines} linhas`)
    if (name === 'web-guidance-standard') {
      assert.doesNotMatch(text, /^---/, `${name} não deve declarar paths`)
    } else if (!item.applies.includes('all')) {
      assert.match(text, /^---\npaths:\n/, `${name} deve declarar paths`)
    }
  }
})

const generalSkills = ['bug-investigation', 'code-review', 'commit-message', 'create-pull-request', 'documentation', 'non-functional-check', 'tdd', 'team-setup']
const reduxSkills = ['redux-slice', 'rtk-query-endpoint']
const conventionSentence = 'Se o projeto já tem uma convenção própria, ela vence esta skill.'
const backendSkills = ['schema-migration', 'container-setup', 'database-domain', 'log-error-review', 'backend-security-audit']
const stackSkills = { react: ['react-component', 'react-page', 'accessibility-audit', 'exploratory-qa'], nestjs: ['nestjs-module', ...backendSkills], laravel: backendSkills, adonisjs: backendSkills, 'redux-toolkit': reduxSkills }

function skillsOf(target) {
  const dir = path.join(target, '.claude', 'skills')
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []
}

for (const [stack, files] of Object.entries(projects)) {
  test(`projeto ${stack} recebe as skills gerais e só as da própria stack`, () => {
    const target = h.makeTarget(files)
    sync(target)
    const expected = stackSkills[stack] ? [...generalSkills, ...stackSkills[stack]] : generalSkills

    assert.deepEqual(skillsOf(target), [...expected].sort())
    for (const skill of expected) assert.ok(h.exists(target, `.claude/skills/${skill}/SKILL.md`))
  })
}

test('projeto com React e NestJS recebe as skills das duas stacks', () => {
  const target = h.makeTarget({
    'web/package.json': projects.react['package.json'],
    'api/package.json': projects.nestjs['package.json']
  })
  sync(target)

  assert.deepEqual(skillsOf(target), [...generalSkills, 'react-component', 'react-page', 'accessibility-audit', 'exploratory-qa', 'nestjs-module', ...backendSkills].sort())
})

test('projeto com Redux Toolkit só em dependências de desenvolvimento recebe as skills de Redux', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ devDependencies: { '@reduxjs/toolkit': '2' } }) })
  const output = sync(target)

  assert.match(output, /Stacks detectadas: redux-toolkit$/m)
  assert.deepEqual(skillsOf(target), [...generalSkills, ...reduxSkills].sort())
})

test('projeto com React e Redux Toolkit recebe as skills das duas stacks e de mais nenhuma', () => {
  const target = h.makeTarget({
    'package.json': JSON.stringify({ dependencies: { react: '18', '@reduxjs/toolkit': '2' } })
  })
  sync(target)

  assert.deepEqual(skillsOf(target), [...generalSkills, ...stackSkills.react, ...reduxSkills].sort())
})

test('projeto só com o pacote redux, sem o Toolkit, não recebe as skills de Redux', () => {
  const target = h.makeTarget({ 'package.json': JSON.stringify({ dependencies: { redux: '5' } }) })
  sync(target)

  assert.deepEqual(skillsOf(target), [...generalSkills].sort())
})

test('toda skill de Redux Toolkit diz que a convenção do projeto vence', () => {
  const reduxCatalogSkills = Object.entries(catalog.skills).filter(([, item]) => item.applies.includes('redux-toolkit'))

  assert.deepEqual(reduxCatalogSkills.map(([name]) => name).sort(), [...reduxSkills].sort())
  for (const [name, item] of reduxCatalogSkills) {
    const text = fs.readFileSync(path.join(h.repoRoot, item.path, 'SKILL.md'), 'utf8')
    assert.ok(text.includes(conventionSentence), `${name} deve dizer que a convenção do projeto vence`)
  }
})

test('as skills de Redux Toolkit dizem que os hooks valem só com React', () => {
  for (const name of reduxSkills) {
    const text = fs.readFileSync(path.join(h.repoRoot, catalog.skills[name].path, 'SKILL.md'), 'utf8')
    assert.match(text, /Os hooks valem só em projetos com React/, `${name} deve limitar os hooks ao React`)
  }
})

test('a skill de endpoint sugere o MSW e remete ao roteiro de dependência nova', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, catalog.skills['rtk-query-endpoint'].path, 'SKILL.md'), 'utf8')

  assert.match(text, /MSW/)
  assert.match(text, /Dependência nova/)
})

test('skill editada no projeto não é sobrescrita e uma skill do usuário nunca é tocada', () => {
  const target = h.makeTarget({
    ...projects.react,
    '.claude/skills/minha-skill/SKILL.md': '---\nname: minha-skill\ndescription: x\n---\n'
  })
  sync(target)
  const file = path.join(target, '.claude', 'skills', 'code-review', 'SKILL.md')
  const edited = `${fs.readFileSync(file, 'utf8')}\nMinha regra.\n`
  fs.writeFileSync(file, edited)
  const output = sync(target)

  assert.equal(fs.readFileSync(file, 'utf8'), edited)
  assert.match(output, /code-review\/SKILL\.md: você editou este arquivo/)
  assert.ok(h.exists(target, '.claude/skills/minha-skill/SKILL.md'))
})

test('cada skill do catálogo diz quando usar e o que entrega', () => {
  for (const [name, item] of Object.entries(catalog.skills)) {
    const text = fs.readFileSync(path.join(h.repoRoot, item.path, 'SKILL.md'), 'utf8')
    assert.match(text, /description: .*(Use quando|Use para)/, `${name} deve dizer quando usar`)
    assert.match(text, /Entrega:/, `${name} deve dizer o que entrega`)
  }
})

test('a skill de TDD vale para todos, está em todos os perfis e cobre os pontos da issue', () => {
  assert.deepEqual(catalog.skills.tdd.applies, ['all'])
  for (const file of fs.readdirSync(path.join(h.repoRoot, 'profiles'))) {
    const profile = JSON.parse(fs.readFileSync(path.join(h.repoRoot, 'profiles', file), 'utf8'))
    assert.ok(profile.skills.includes('tdd'), `${file} deve trazer a skill tdd`)
  }
  const text = fs.readFileSync(path.join(h.repoRoot, catalog.skills.tdd.path, 'SKILL.md'), 'utf8')
  for (const point of [/pelo motivo certo/, /código mínimo/, /tabela de adequação/, /defeito/, /bug/, /nunca altere nem apague um teste/i]) {
    assert.match(text, point)
  }
  assert.doesNotMatch(text, /(npm|npx|jest|vitest|pytest|phpunit) /i)
})

const technologyStacks = {
  vitest: ['vitest'],
  'testing-library': [
    '@testing-library/dom',
    '@testing-library/react',
    '@testing-library/vue',
    '@testing-library/angular',
    '@testing-library/svelte',
    '@testing-library/preact',
    '@testing-library/react-native'
  ],
  playwright: ['@playwright/test', 'playwright'],
  'redux-toolkit': ['@reduxjs/toolkit']
}

for (const [stack, dependencies] of Object.entries(technologyStacks)) {
  test(`o catálogo registra a stack ${stack} com os pacotes de detecção`, () => {
    assert.ok(catalog.stacks[stack].description)
    assert.deepEqual(catalog.stacks[stack].detect.dependencies, dependencies)
  })
}

const testingSkill = 'unit-component-testing'

function packageJson(dependencies) {
  return { 'package.json': JSON.stringify({ devDependencies: dependencies }) }
}

test('a skill de testes é aplicada às stacks vitest e testing-library e a nenhuma outra', () => {
  assert.ok(catalog.skills[testingSkill].description)
  assert.deepEqual(catalog.skills[testingSkill].applies, ['vitest', 'testing-library'])
})

test('projeto só com Vitest recebe a stack e a skill de testes', () => {
  const target = h.makeTarget(packageJson({ vitest: '2' }))
  const output = sync(target)

  assert.match(output, /Stacks detectadas: vitest$/m)
  assert.deepEqual(rulesOf(target), [...general].sort())
  assert.deepEqual(skillsOf(target), [...generalSkills, testingSkill].sort())
})

for (const dependency of technologyStacks['testing-library']) {
  test(`projeto com ${dependency} e sem Vitest recebe a stack testing-library e a skill de testes`, () => {
    const target = h.makeTarget(packageJson({ [dependency]: '1' }))
    const output = sync(target)

    assert.match(output, /Stacks detectadas: testing-library$/m)
    assert.deepEqual(skillsOf(target), [...generalSkills, testingSkill].sort())
  })
}

for (const dependency of ['@testing-library/user-event', '@testing-library/jest-dom', '@testing-library/react-hooks']) {
  test(`projeto só com ${dependency} não recebe a skill de testes`, () => {
    const target = h.makeTarget(packageJson({ [dependency]: '1' }))
    const output = sync(target)

    assert.match(output, /Stacks detectadas: nenhuma$/m)
    assert.deepEqual(skillsOf(target), [...generalSkills].sort())
  })
}

test('projeto só com user-event e jest-dom juntos não recebe a skill de testes', () => {
  const target = h.makeTarget(packageJson({ '@testing-library/user-event': '14', '@testing-library/jest-dom': '6' }))
  const output = sync(target)

  assert.match(output, /Stacks detectadas: nenhuma$/m)
  assert.deepEqual(skillsOf(target), [...generalSkills].sort())
})

test('projeto com Vitest e Testing Library recebe as duas stacks e a skill de testes uma única vez', () => {
  const target = h.makeTarget(packageJson({ vitest: '2', '@testing-library/react': '16' }))
  const output = sync(target)

  assert.match(output, /Stacks detectadas: vitest, testing-library$/m)
  assert.deepEqual(skillsOf(target), [...generalSkills, testingSkill].sort())
})

test('projeto sem Vitest nem Testing Library não recebe a skill de testes', () => {
  const target = h.makeTarget(packageJson({ jest: '29' }))
  const output = sync(target)

  assert.doesNotMatch(output, /Stacks detectadas: .*(vitest|testing-library)/)
  assert.deepEqual(skillsOf(target), [...generalSkills].sort())
})

test('projeto React com Vitest e Testing Library recebe as skills de React e a de testes', () => {
  const target = h.makeTarget({
    'package.json': JSON.stringify({
      dependencies: { react: '18' },
      devDependencies: { vitest: '2', '@testing-library/react': '16' }
    })
  })
  sync(target)

  assert.deepEqual(skillsOf(target), [...generalSkills, ...stackSkills.react, testingSkill].sort())
})

test('skill de testes editada no projeto não é sobrescrita', () => {
  const target = h.makeTarget(packageJson({ vitest: '2' }))
  sync(target)
  const file = path.join(target, '.claude', 'skills', testingSkill, 'SKILL.md')
  const edited = `${fs.readFileSync(file, 'utf8')}\nMinha regra.\n`
  fs.writeFileSync(file, edited)
  const output = sync(target)

  assert.equal(fs.readFileSync(file, 'utf8'), edited)
  assert.match(output, new RegExp(`${testingSkill}/SKILL\\.md: você editou este arquivo`))
})

const playwrightSkill = 'playwright-e2e'
const playwrightProjects = {
  'pacote de teste em dependências de desenvolvimento': { devDependencies: { '@playwright/test': '1' } },
  'pacote da ferramenta nas dependências normais': { dependencies: { playwright: '1' } }
}

for (const [label, manifest] of Object.entries(playwrightProjects)) {
  test(`projeto com ${label} recebe a skill de Playwright e nenhuma outra de stack`, () => {
    const target = h.makeTarget({ 'package.json': JSON.stringify(manifest) })
    const output = sync(target)

    assert.match(output, /Stacks detectadas: playwright$/m)
    assert.deepEqual(skillsOf(target), [...generalSkills, playwrightSkill].sort())
    assert.ok(h.exists(target, `.claude/skills/${playwrightSkill}/SKILL.md`))
  })
}

test('projeto React com Playwright recebe as skills de React e a de Playwright', () => {
  const target = h.makeTarget({
    'package.json': JSON.stringify({ dependencies: { react: '18' }, devDependencies: { '@playwright/test': '1' } })
  })
  sync(target)

  assert.deepEqual(skillsOf(target), [...generalSkills, ...stackSkills.react, playwrightSkill].sort())
})

test('projeto sem Playwright não recebe a skill de Playwright', () => {
  for (const files of Object.values(projects)) {
    const target = h.makeTarget(files)
    sync(target)
    assert.ok(!skillsOf(target).includes(playwrightSkill))
  }
})

test('a skill de Playwright está no catálogo só para a stack playwright', () => {
  assert.deepEqual(catalog.skills[playwrightSkill].applies, ['playwright'])
  assert.ok(catalog.skills[playwrightSkill].description)
})

test('a skill de Playwright cobre os assuntos pedidos, sem caminho de projeto', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, catalog.skills[playwrightSkill].path, 'SKILL.md'), 'utf8')
  const lines = text.split('\n').length

  assert.match(text, /^name: playwright-e2e$/m)
  for (const subject of [/tempo fixo/, /getByRole/, /acessibilidade/, /tamanho/, /tema/, /instabilidade|instável/, /teste de componente/, /Dependência nova/, /Para conferência manual/]) {
    assert.match(text, subject)
  }
  assert.doesNotMatch(text, /\bsrc\/|\bapp\/|\btests?\/|\.spec\.|\.test\./)
  assert.ok(lines >= 19 && lines <= 60, `tem ${lines} linhas`)
})

test('a skill react-page traz os passos, a lista de conferência e nenhum caminho, número de issue ou comentário', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, 'stacks/react/skills/react-page/SKILL.md'), 'utf8')

  assert.match(text, /^name: react-page$/m)
  assert.match(text, /^description: .*Use quando/m)
  assert.match(text, /^Entrega:/m)
  for (const subject of [/convenção do projeto vence/, /carregando, erro e vazio/, /veja-o falhar/, /hook próprio/, /todos os idiomas/, /por último/, /não se aplica/, /Lista de conferência/, /renomear ou remover/, /plataforma web/]) {
    assert.match(text, subject)
  }
  assert.doesNotMatch(text, /\bsrc\/|\bapp\/|\btests?\/|\.spec\.|\.test\.|#\d+/)
  assert.doesNotMatch(text, /\/\/|\/\*/)
})

const WEB_GUIDANCE_RULE = 'web-guidance-standard'
const webProjects = {
  'react-dom': { 'package.json': JSON.stringify({ dependencies: { react: '18', 'react-dom': '18' } }) },
  next: { 'package.json': JSON.stringify({ dependencies: { next: '14' } }) }
}

for (const [dependency, files] of Object.entries(webProjects)) {
  test(`projeto com ${dependency} recebe o padrão dos guias de tela`, () => {
    const target = h.makeTarget(files)
    const output = sync(target)

    assert.match(output, /Stacks detectadas: .*web/)
    assert.ok(rulesOf(target).includes(WEB_GUIDANCE_RULE))
  })
}

test('projeto só com react, como um aplicativo React Native, ou sem telas não recebe o padrão dos guias de tela', () => {
  for (const files of [projects.react, projects.nestjs, {}]) {
    const target = h.makeTarget(files)
    sync(target)

    assert.ok(!rulesOf(target).includes(WEB_GUIDANCE_RULE))
  }
})

const webGuidancePoints = {
  'o projeto vence o guia': [/componentes, biblioteca de componentes, variáveis de design e regras do projeto vencem o guia/i],
  'só consulta o que o projeto não resolve': [/só (quando|para) .*não resolve/i, /foco/, /fechamento/, /animação/, /desempenho da interação/, /suporte dos navegadores/, /texto ou estilo simples/],
  'troca por elemento nativo é proposta': [/elemento nativo/, /proposta/],
  'dependência segue o roteiro': [/Dependência nova/],
  'política de navegadores': [/política de navegadores/, /amplamente disponíve/, /alternativa descrita no guia/],
  'sem plugin segue como hoje': [/sem o plugin, sem internet ou com o uso recusado/i, /sem cobrar/],
  'não libera nem muda o plugin': [/liberação permanente/, /`search`/, /`retrieve`/, /`list`/, /`install`/, /`update`/, /`uninstall`/, /`set-allow-/, /`legacy-scan`/, /avise o usuário/i],
  'vence o obrigatório do plugin': [/obrigatório/, /primeiro/]
}

test('o padrão dos guias de tela traz cada orientação', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, catalog.rules[WEB_GUIDANCE_RULE].path), 'utf8')

  for (const [point, patterns] of Object.entries(webGuidancePoints)) {
    for (const pattern of patterns) assert.match(text, pattern, point)
  }
})

test('o padrão dos guias de tela não se limita a arquivos e não tem caminho nem bloco de código', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, catalog.rules[WEB_GUIDANCE_RULE].path), 'utf8')

  assert.doesNotMatch(text, /^---/)
  assert.doesNotMatch(text, /```/)
  assert.doesNotMatch(text, /(^|[\s`(])(\/home\/|\/Users\/|[A-Za-z]:\\|src\/|\.\.\/)/)
})

const profileRules = [...stackRules.react, WEB_GUIDANCE_RULE]
const reactSkills = ['react-component', 'react-page', 'accessibility-audit', 'exploratory-qa']

function skillsOf(target) {
  const dir = path.join(target, '.claude', 'skills')
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []
}

for (const profile of ['frontend', 'default']) {
  test(`o perfil ${profile} instala as regras e skills de React e nenhuma de outra tecnologia`, () => {
    const target = h.makeTarget()
    sync(target, '--profile', profile)

    assert.deepEqual(rulesOf(target), [...general, ...profileRules].sort())
    for (const skill of reactSkills) assert.ok(skillsOf(target).includes(skill), skill)
    for (const skill of ['playwright-e2e', 'unit-component-testing', 'redux-slice', 'rtk-query-endpoint', 'nestjs-module']) {
      assert.ok(!skillsOf(target).includes(skill), skill)
    }
  })
}

for (const profile of ['backend', 'tooling']) {
  test(`o perfil ${profile} não instala regras nem skills de React`, () => {
    const target = h.makeTarget()
    sync(target, '--profile', profile)

    assert.deepEqual(rulesOf(target), [...general].sort())
    for (const skill of reactSkills) assert.ok(!skillsOf(target).includes(skill), skill)
  })
}

test('o perfil frontend mantém a regra de React que o usuário já tinha e avisa', () => {
  const target = h.makeTarget({ '.claude/rules/react-standard.md': 'minha regra\n' })
  const output = sync(target, '--profile', 'frontend')

  assert.equal(h.read(target, '.claude/rules/react-standard.md'), 'minha regra\n')
  assert.match(output, /react-standard\.md/)
})

test('trocar o perfil frontend pelo backend remove o conteúdo de React sem alterações e mantém o editado', () => {
  const target = h.makeTarget()
  sync(target, '--profile', 'frontend')
  fs.writeFileSync(path.join(target, '.claude/rules/style-standard.md'), 'editada\n')
  sync(target, '--profile', 'backend')

  assert.deepEqual(rulesOf(target), [...general, 'style-standard'].sort())
  assert.equal(h.read(target, '.claude/rules/style-standard.md'), 'editada\n')
  for (const skill of reactSkills) assert.ok(!skillsOf(target).includes(skill), skill)
})

const FORMAT_RULE = 'format-standard'

test('projeto sem stack com --format recebe o padrão de estilo de código', () => {
  const target = h.makeTarget()
  sync(target, '--format')

  assert.deepEqual(rulesOf(target), [...general, FORMAT_RULE].sort())
})

test('projeto sem --format não recebe o padrão de estilo de código', () => {
  const target = h.makeTarget()
  sync(target)

  assert.ok(!rulesOf(target).includes(FORMAT_RULE))
})

test('projeto React com --format recebe os padrões de React e o de estilo de código', () => {
  const target = h.makeTarget(projects.react)
  const output = sync(target, '--format')

  assert.deepEqual(rulesOf(target), [...general, ...stackRules.react, FORMAT_RULE].sort())
  assert.match(output, /Stacks detectadas: react$/m)
})

for (const profile of ['default', 'frontend', 'backend', 'tooling']) {
  test(`o perfil ${profile} só recebe o padrão de estilo de código com --format`, () => {
    const without = h.makeTarget()
    sync(without, '--profile', profile)
    const withFormat = h.makeTarget()
    sync(withFormat, '--profile', profile, '--format')

    assert.ok(!rulesOf(without).includes(FORMAT_RULE))
    assert.ok(rulesOf(withFormat).includes(FORMAT_RULE))
  })
}

test('a stack format não tem detecção e a descrição cita --format', () => {
  assert.equal(catalog.stacks.format.detect, undefined)
  assert.match(catalog.stacks.format.description, /--format/)
  assert.deepEqual(catalog.rules[FORMAT_RULE].applies, ['format'])
})

const formatRuleText = () => fs.readFileSync(path.join(h.repoRoot, catalog.rules[FORMAT_RULE].path), 'utf8')

test('a regra de estilo de código traz o padrão pedido', () => {
  const required = [
    'inglês', 'export default', 'um único símbolo exportado por arquivo', 'import type', '@/', 'import * as',
    'Sem ponto e vírgula', 'aspas duplas', '4 espaços', '2 no `package.json`', '100 caracteres',
    'noUnusedLocals', 'noUnusedParameters', 'noImplicitReturns', 'noFallthroughCasesInSwitch',
    'noImplicitOverride', 'noUncheckedIndexedAccess', 'await', 'Prettier', 'oxlint',
    'valem só os itens gerais', 'Código novo', 'comentários'
  ]
  const text = formatRuleText()

  for (const item of required) assert.ok(text.includes(item), item)
})

test('a regra de estilo de código vale só para JavaScript, TypeScript e o package.json', () => {
  const header = formatRuleText().match(/^---\n([\s\S]*?)\n---\n/)[1]
  const paths = [...header.matchAll(/^\s+- "(.+)"$/gm)].map((match) => match[1])

  assert.deepEqual(paths, ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx', '**/*.mjs', '**/*.cjs', '**/package.json'])
})

test('a regra de estilo de código diz quem vence em cada conflito e o que vale para código novo e antigo', () => {
  const text = formatRuleText()
  const lines = text.split('\n')

  assert.ok(text.includes('vence a configuração de estilo do projeto nos itens que cobre'))
  assert.ok(text.includes('segue o estilo do arquivo'))
  assert.ok(text.includes('arquivo antigo não é reformatado'))
  assert.ok(lines.some((line) => /convenção da stack/.test(line) && /\bvence\b/.test(line) && /framework/.test(line)))
})

const CONTAINER_RULE_PATH = 'rules/container-standard.md'

const containerRuleText = () => fs.readFileSync(path.join(h.repoRoot, CONTAINER_RULE_PATH), 'utf8')

test('a regra de containers traz o padrão pedido', () => {
  const required = [
    'várias etapas', 'versão fixada', 'sem privilégios', 'tamanho', 'antes e depois',
    '--ignore-scripts', '--omit=dev', '--omit=optional', 'overrides', 'audit',
    'service_completed_successfully', 'service_healthy', '127.0.0.1', 'curl', 'PID 1', 'if: always()',
    'docker', 'docker-compose', 'labels: []', 'commit-message.prefix', 'update-types',
    'alertas', 'volume nomeado', 'segura para URL', 'pelo nome'
  ]
  const text = containerRuleText()

  for (const item of required) assert.ok(text.includes(item), item)
})

test('a regra de containers lista os arquivos a que se aplica, tem até 60 linhas e não traz blocos de código', () => {
  const text = containerRuleText()
  const header = text.match(/^---\n([\s\S]*?)\n---\n/)[1]

  assert.match(header, /Dockerfile/)
  assert.match(header, /compose/)
  assert.match(header, /dependabot\.yml/)
  assert.match(header, /workflows/)
  assert.ok(text.split('\n').length <= 60)
  assert.doesNotMatch(text, /```/)
})

for (const skill of ['react-component', 'react-page']) {
  test(`a skill ${skill} aponta para o padrão dos guias de tela, se instalado, sem repetir o plugin`, () => {
    const text = fs.readFileSync(path.join(h.repoRoot, `stacks/react/skills/${skill}/SKILL.md`), 'utf8')

    assert.match(text, /`web-guidance-standard`, se estiver instalada/)
    assert.doesNotMatch(text, /modern-web-guidance|Modern Web Guidance|npx/i)
  })
}
