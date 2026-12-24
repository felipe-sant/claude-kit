const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

afterEach(h.cleanup)

const script = path.join(h.repoRoot, 'bin', 'ai-sync.js')
const catalog = JSON.parse(fs.readFileSync(path.join(h.repoRoot, 'catalog.json'), 'utf8'))
const backendStacks = ['nestjs', 'laravel', 'adonisjs']
const conventionSentence = 'Se o projeto já tem uma convenção própria, ela vence esta skill.'
const skills = {
  'schema-migration': {
    cites: ['schema-migration-standard', 'database-access-standard', 'git-standard'],
    says: [/etapa/, /banco descartável/, /existe e está válido/, /ordem de publicação/, /desfazer/, /não dá/, /sem pedido explícito/]
  },
  'container-setup': {
    cites: ['container-standard', 'git-standard'],
    says: [/etapa de migração/, /um comando/, /saúde/, /sem privilégios/, /desligamento/, /tamanho/, /com o container rodando/, /não verificado/, /só o que você criou/]
  },
  'database-domain': {
    cites: ['database-access-standard', 'query-standard', 'concurrency-standard', 'api-standard', 'api-contract-standard', 'testing-standard'],
    says: [/contrato abstrato/, /mesma bateria/, /falsa e contra a real/, /sem login/, /outro dono/, /skill `schema-migration`/, /skill `nestjs-module`/]
  },
  'log-error-review': {
    cites: ['observability-standard', 'api-standard', 'database-access-standard', 'security-standard'],
    says: [/## O que nunca pode aparecer/, /senha/i, /token/i, /documento/i, /endereço do banco/, /pilha/, /sucesso/, /erro do cliente/, /erro inesperado/, /valores marcados/, /só se quem chamou pedir/]
  },
  'backend-security-audit': {
    cites: ['security-standard', 'http-security-standard', 'query-standard', 'testing-standard'],
    says: [/Acesso por rota e por dono/, /injeção/i, /Segredos/, /sem exibir o valor/, /Envio de arquivo/, /endereços informados pelo usuário/, /falhas conhecidas/, /refutar/, /somente leitura/i, /cópia local e descartável/, /dados de teste/, /ambiente real/, /terceiros/, /pare e avise/, /Quem explora/, /Passos/, /Impacto/, /Evidência/, /Correção sugerida/]
  }
}
const names = Object.keys(skills)

const projects = {
  nestjs: { 'package.json': JSON.stringify({ dependencies: { '@nestjs/core': '10' } }) },
  laravel: { 'composer.json': JSON.stringify({ require: { 'laravel/framework': '11' } }) },
  adonisjs: { 'package.json': JSON.stringify({ dependencies: { '@adonisjs/core': '6' } }) }
}

function installedSkills(files, ...args) {
  const target = h.makeTarget(files)
  const result = spawnSync('node', [script, target, ...args], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  const dir = path.join(target, '.claude', 'skills')
  return fs.existsSync(dir) ? fs.readdirSync(dir) : []
}

function skillText(name) {
  return fs.readFileSync(path.join(h.repoRoot, 'skills', name, 'SKILL.md'), 'utf8')
}

test('o catálogo registra como skills de backend exatamente as esperadas, nas três stacks', () => {
  const registered = Object.entries(catalog.skills).filter(([, item]) => item.applies.some((stack) => backendStacks.includes(stack)) && item.path.startsWith('skills/'))

  assert.deepEqual(registered.map(([name]) => name).sort(), [...names].sort())
  for (const [name, item] of registered) {
    assert.equal(item.path, `skills/${name}`)
    assert.deepEqual(item.applies, backendStacks, name)
  }
})

for (const [stack, files] of Object.entries(projects)) {
  test(`projeto ${stack} recebe as skills de backend`, () => {
    const installed = installedSkills(files)

    for (const name of names) assert.ok(installed.includes(name), name)
  })
}

test('projeto com NestJS e Laravel recebe cada skill de backend uma única vez', () => {
  const installed = installedSkills({ 'api/package.json': projects.nestjs['package.json'], 'site/composer.json': projects.laravel['composer.json'] })

  for (const name of names) assert.equal(installed.filter((skill) => skill === name).length, 1, name)
})

test('projeto só React, sem stack reconhecida ou com perfil escolhido à mão não recebe skill de backend', () => {
  const react = { 'package.json': JSON.stringify({ dependencies: { react: '18' } }) }
  const profiles = fs.readdirSync(path.join(h.repoRoot, 'profiles')).map((file) => [projects.nestjs, ['--profile', file.replace('.json', '')]])

  for (const [files, args] of [[react, []], [{}, []], ...profiles]) {
    const installed = installedSkills(files, ...args)

    for (const name of names) assert.ok(!installed.includes(name), `${args.join(' ')} ${name}`)
  }
})

for (const [name, expected] of Object.entries(skills)) {
  test(`${name} diz quando usar, o que entrega, os passos e que a convenção do projeto vence, em até 60 linhas`, () => {
    const text = skillText(name)

    assert.match(text, /^description: .*(Use quando|Use para)/m)
    assert.match(text, /^Entrega:/m)
    assert.match(text, /^1\. /m)
    assert.ok(text.includes(conventionSentence))
    assert.ok(text.trimEnd().split('\n').length <= 60, `${text.trimEnd().split('\n').length} linhas`)
  })

  test(`${name} manda escrever o teste e vê-lo falhar antes de implementar`, () => {
    assert.match(skillText(name), /primeiro[^\n]*veja-[oa] falhar/i)
  })

  test(`${name} cita as regras em que se apoia e nada que o kit não tenha`, () => {
    const text = skillText(name)
    const rules = [...text.matchAll(/`(?:\.claude\/rules\/)?([a-z0-9-]+-standard)(?:\.md)?`/g)].map((match) => match[1])

    for (const rule of expected.cites) assert.ok(rules.includes(rule), `deve citar ${rule}`)
    for (const rule of rules) {
      const applies = catalog.rules[rule]?.applies ?? []
      assert.ok(applies.includes('all') || backendStacks.every((stack) => applies.includes(stack)), rule)
    }
    for (const [, skill] of text.matchAll(/skill `([a-z0-9-]+)`/g)) assert.ok(catalog.skills[skill], skill)
  })

  test(`${name} traz os pontos que precisa cobrir`, () => {
    const text = skillText(name)

    for (const pattern of expected.says) assert.match(text, pattern)
  })

  test(`${name} não traz caminho de projeto nem comentário em exemplo`, () => {
    const text = skillText(name)
    const examples = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((match) => match[1]).join('\n')

    assert.doesNotMatch(text, /(^|[\s`(])(\/home\/|\/Users\/|[A-Za-z]:\\|src\/|app\/|\.\.\/)/)
    assert.doesNotMatch(examples, /(^|\s)(\/\/|\/\*|#|--\s|<!--)/)
  })
}

test('database-domain segue a ordem do contrato até a documentação', () => {
  const titles = [...skillText('database-domain').matchAll(/^\d+\. \*\*([^*]+)\*\*/gm)].map((match) => match[1])
  const order = [/Contrato/, /Testes de contrato/, /Acesso falso/, /Acesso real/, /Regra de negócio/, /Módulo e rotas/, /Testes de acesso/, /Documentação/]
  const positions = order.map((pattern) => titles.findIndex((title) => pattern.test(title)))

  assert.ok(positions.every((position) => position >= 0), titles.join(' | '))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
})

test('nestjs-module aponta o domínio com banco para a database-domain', () => {
  const text = fs.readFileSync(path.join(h.repoRoot, catalog.skills['nestjs-module'].path, 'SKILL.md'), 'utf8')

  assert.match(text, /banco[^\n]*skill `database-domain`/)
})
