const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const h = require('./helpers')
const { jobBlock: blockOfJob } = require('./issue-workflow-helpers')

const workflow = fs.readFileSync(path.join(h.repoRoot, '.github', 'workflows', 'release.yml'), 'utf8')
const jobsSection = workflow.slice(workflow.indexOf('\njobs:\n') + '\njobs:\n'.length)
const jobIds = [...jobsSection.matchAll(/^ {2}([\w-]+):$/gm)].map((match) => match[1])

function jobBlock(id) {
  return blockOfJob(workflow, id)
}

function stepBlock(job, marker) {
  const block = jobBlock(job)
  const start = block.indexOf(marker)
  assert.notEqual(start, -1, `passo não encontrado em ${job}: ${marker}`)
  const next = block.indexOf('\n      - ', start + marker.length)
  return block.slice(start, next === -1 ? undefined : next)
}

function mappingOf(job, key) {
  const match = jobBlock(job).match(new RegExp(`^ {4}${key}:\\n((?: {6}.+\\n)+)`, 'm'))
  assert.ok(match, `${key} ausente em ${job}`)
  return match[1].trim().split('\n').map((line) => line.trim())
}

function lineOf(job, key) {
  const match = jobBlock(job).match(new RegExp(`^ {4}${key}: (.+)$`, 'm'))
  return match ? match[1] : undefined
}

function commandsOf(job) {
  return [...jobBlock(job).matchAll(/^ +(?:- )?run: (.+)$/gm)].map((match) => match[1])
}

test('a publicação é disparada só pela entrada na main', () => {
  const triggers = workflow.match(/^on:\n((?: .*\n)+)/m)[1]
  assert.equal(triggers, '  push:\n    branches: [main]\n')
})

test('a concorrência é única e não cancela a execução em andamento', () => {
  assert.match(workflow, /^concurrency:\n {2}group: release\n {2}cancel-in-progress: false$/m)
})

test('a execução tem só as etapas de decisão, checagens e publicação', () => {
  assert.deepEqual(jobIds, ['decide', 'check', 'publish'])
})

test('decisão e checagens só leem o repositório', () => {
  assert.deepEqual(mappingOf('decide', 'permissions'), ['contents: read'])
  assert.deepEqual(mappingOf('check', 'permissions'), ['contents: read'])
})

test('só a publicação escreve conteúdo e pede o token de identidade, e nada mais', () => {
  assert.deepEqual(mappingOf('publish', 'permissions'), ['contents: write', 'id-token: write'])
  assert.equal(workflow.match(/: write$/gm).length, 2)
})

test('não há token do npm, NODE_AUTH_TOKEN nem registry-url', () => {
  assert.doesNotMatch(workflow, /NPM_TOKEN|NODE_AUTH_TOKEN|registry-url|secrets\./)
})

test('as checagens não recebem nenhum token nem variável de ambiente', () => {
  assert.doesNotMatch(jobBlock('check'), /github\.token|GH_TOKEN|GITHUB_TOKEN|^ +env:/m)
})

test('todas as etapas usam o commit que disparou a execução e o Node 22', () => {
  for (const id of ['decide', 'check', 'publish']) {
    assert.match(stepBlock(id, '- uses: actions/checkout@v7'), /^ {10}ref: \$\{\{ github\.sha \}\}$/m, id)
    assert.match(stepBlock(id, '- uses: actions/setup-node@v7'), /^ {10}node-version: 22$/m, id)
  }
})

test('decisão e publicação buscam o histórico e as tags', () => {
  for (const id of ['decide', 'publish']) {
    const checkout = stepBlock(id, '- uses: actions/checkout@v7')
    assert.match(checkout, /^ {10}fetch-depth: 0$/m, id)
    assert.match(checkout, /^ {10}fetch-tags: true$/m, id)
  }
})

test('a decisão roda só o script de release e entrega publish e release', () => {
  assert.deepEqual(commandsOf('decide'), ['node scripts/prepare-release.js'])
  assert.match(stepBlock('decide', '- id: prepare'), /run: node scripts\/prepare-release\.js/)
  assert.deepEqual(mappingOf('decide', 'outputs'), [
    'publish: ${{ steps.prepare.outputs.publish }}',
    'release: ${{ steps.prepare.outputs.release }}',
  ])
})

test('as checagens só rodam quando há versão a lançar', () => {
  assert.equal(lineOf('check', 'needs'), 'decide')
  assert.equal(lineOf('check', 'if'), "needs.decide.outputs.release == 'true'")
})

test('as checagens instalam as dependências e conferem testes, estilo, conteúdo e pacote', () => {
  assert.deepEqual(commandsOf('check'), [
    'npm ci',
    'npm run lint',
    'npm test',
    'node bin/ai-sync.js --check',
    'npm pack --dry-run',
  ])
})

test('nenhuma checagem é pulada nem tem a falha ignorada', () => {
  assert.doesNotMatch(jobBlock('check'), /^ {6}(?:- )? *if:|^ {8}if:/m)
  assert.doesNotMatch(workflow, /continue-on-error/)
})

test('a publicação depende da decisão e das checagens, sem ignorar falha', () => {
  assert.equal(lineOf('publish', 'needs'), '[decide, check]')
  assert.equal(lineOf('publish', 'if'), "needs.decide.outputs.release == 'true'")
  assert.doesNotMatch(workflow, /always\(\)|failure\(\)|cancelled\(\)/)
})

test('a publicação não instala as dependências do projeto nem usa cache', () => {
  assert.doesNotMatch(jobBlock('publish'), /npm ci|^ +cache:/m)
  assert.doesNotMatch(jobBlock('decide'), /npm ci|npm install|^ +cache:/m)
  assert.match(stepBlock('check', '- uses: actions/setup-node@v7'), /^ {10}cache: npm$/m)
})

test('instala o npm 11.5.1 ou mais novo antes de publicar', () => {
  const publish = jobBlock('publish')
  assert.match(publish, /run: npm install -g npm@\^11\.5\.1$/m)
  assert.ok(publish.indexOf('npm install -g npm@^11.5.1') < publish.indexOf('npm publish'))
})

test('a publicação decide de novo antes de agir', () => {
  assert.match(stepBlock('publish', '- id: prepare'), /run: node scripts\/prepare-release\.js/)
  assert.doesNotMatch(jobBlock('publish'), /^ {6,}.*needs\.decide\.outputs/m)
})

test('o job que publica tem só os passos previstos', () => {
  const firstLines = jobBlock('publish')
    .split(/^ {6}- /m)
    .slice(1)
    .map((step) => step.split('\n')[0])
  assert.deepEqual(firstLines, [
    'uses: actions/checkout@v7',
    'uses: actions/setup-node@v7',
    'run: npm install -g npm@^11.5.1',
    'id: prepare',
    "if: steps.prepare.outputs.publish == 'true'",
    "if: steps.prepare.outputs.release == 'true'",
  ])
  assert.deepEqual(commandsOf('publish'), [
    'npm install -g npm@^11.5.1',
    'node scripts/prepare-release.js',
    'npm publish --access public',
    'gh release create "$TAG" --target "$TARGET_SHA" --title "$TAG" --notes-file "$NOTES_FILE"',
  ])
})

test('o job que publica desliga o cache automático do gerenciador de pacotes', () => {
  assert.match(stepBlock('publish', '- uses: actions/setup-node@v7'), /^ {10}package-manager-cache: false$/m)
})

test('publica só quando a saída publish é verdadeira', () => {
  const block = stepBlock('publish', "- if: steps.prepare.outputs.publish == 'true'")
  assert.match(block, /run: npm publish --access public$/m)
})

test('cria a tag e o Release só quando a saída release é verdadeira', () => {
  const block = stepBlock('publish', "- if: steps.prepare.outputs.release == 'true'")
  assert.match(block, /run: gh release create "\$TAG" --target "\$TARGET_SHA" --title "\$TAG" --notes-file "\$NOTES_FILE"$/m)
  assert.match(block, /GH_TOKEN: \$\{\{ github\.token \}\}/)
  assert.match(block, /TAG: \$\{\{ steps\.prepare\.outputs\.tag \}\}/)
  assert.match(block, /NOTES_FILE: \$\{\{ steps\.prepare\.outputs\.notes-file \}\}/)
  assert.match(block, /TARGET_SHA: \$\{\{ github\.sha \}\}/)
})

test('só a etapa de publicação publica e cria o Release', () => {
  for (const id of ['decide', 'check']) assert.doesNotMatch(jobBlock(id), /npm publish|gh release/, id)
  const publish = jobBlock('publish')
  assert.ok(publish.indexOf('npm publish') < publish.indexOf('gh release create'))
})

test('nenhum comando interpola expressão do GitHub diretamente', () => {
  const runLines = workflow.split('\n').filter((line) => /^\s+(- )?run:/.test(line))
  assert.ok(runLines.length > 0)
  for (const line of runLines) assert.doesNotMatch(line, /\$\{\{/, line)
})
