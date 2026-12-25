const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const read = (...parts) => {
  const file = path.join(h.repoRoot, '.github', ...parts)
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
}
const gate = read('workflows', 'issue-request-gate.yml')
const reviewGate = read('workflows', 'issue-request-review-gate.yml')
const flow = read('workflows', 'issue-request.yml')
const prompt = read('issue-agent', 'request-prompt.md')

function job(text, name) {
  const match = text.match(new RegExp(`^ {2}${name}:\\n(?:(?: {4}.*)?\\n)*`, 'm'))
  assert.ok(match, `job não encontrado: ${name}`)
  return match[0]
}

const permissionsOf = (block) => block.match(/^ {4}permissions:\n((?: {6}.*\n)+)/m)[1].trim().split('\n').map((line) => line.trim()).sort()

test('o porteiro só roda em comentário novo de pull request feito pelo dono', () => {
  assert.match(gate, /^on:\n {2}issue_comment:\n {4}types: \[created\]\n/m)
  assert.match(gate, /github\.event\.issue\.pull_request &&\s+github\.event\.comment\.user\.id == github\.repository_owner_id/)
})

test('os porteiros têm o mínimo para comentar e encaminhar', () => {
  for (const text of [gate, reviewGate]) assert.deepEqual(permissionsOf(job(text, 'gate')), ['actions: write', 'contents: read', 'pull-requests: write'])
})

test('o porteiro de revisão e de linha, que roda o arquivo da branch, só tem o token da automação', () => {
  assert.doesNotMatch(reviewGate, /secrets\.(?!GITHUB_TOKEN\b)|secrets\[|secrets: inherit|create-github-app-token|ISSUE_COMMENT_TOKEN/)
})

test('nenhum fluxo acionado por revisão ou comentário de linha usa a chave do aplicativo', () => {
  const folder = path.join(h.repoRoot, '.github', 'workflows')
  const fromBranch = fs.readdirSync(folder).map((file) => fs.readFileSync(path.join(folder, file), 'utf8')).filter((text) => /^ {2}pull_request_review(_comment)?:/m.test(text))
  assert.ok(fromBranch.length >= 1)
  for (const text of fromBranch) assert.doesNotMatch(text, /APP_PRIVATE_KEY|APP_ID|create-github-app-token/)
})

const tokenStep = (block) => block.match(/^ {6}- name: Token de comentário\n(?: {8}.*\n)+/m)?.[0] || ''

for (const [name, block] of [['o porteiro do comentário geral', () => job(gate, 'gate')], ['a conferência do pedido', () => job(flow, 'check')]]) {
  test(`${name} comenta com o aplicativo do Jerry, só para pull request, e segue sem ele se o token falhar`, () => {
    const step = tokenStep(block())
    assert.match(step, /id: comment-token\n {8}continue-on-error: true\n {8}uses: actions\/create-github-app-token@[0-9a-f]{40}\n/)
    assert.deepEqual(step.match(/permission-[a-z-]+: \w+/g), ['permission-pull-requests: write'])
    assert.match(block(), /ISSUE_COMMENT_TOKEN: \$\{\{ steps\.comment-token\.outputs\.token \}\}/)
    assert.match(block(), /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
    assert.equal(block().match(/steps\.comment-token\.outputs\.token/g).length, 1)
  })
}

test('a chave do aplicativo só chega às etapas que não rodam agente nem código da branch', () => {
  for (const name of ['prepare', 'agent', 'verify']) assert.doesNotMatch(job(flow, name), /APP_ID|APP_PRIVATE_KEY|ISSUE_COMMENT_TOKEN|comment-token/)
  for (const name of ['check', 'publish']) assert.match(job(flow, name), /ref: main/)
})

test('o texto do comentário nunca entra em expressão nem em comando', () => {
  for (const text of [gate, reviewGate, flow]) {
    assert.notEqual(text, '')
    assert.doesNotMatch(text, /comment\.body|review\.body/)
    for (const block of text.match(/^ +run: \|\n(?: {10}.*\n)+|^ +(?:- )?run: .*$/gm) || []) assert.doesNotMatch(block, /\$\{\{/, block)
  }
})

test('o pedido entra na mesma fila do agente de issues sem cancelar nenhum', () => {
  assert.match(flow, /^concurrency:\n {2}group: issue-agent\n {2}cancel-in-progress: false\n {2}queue: max$/m)
  assert.match(flow, /^on:\n {2}workflow_dispatch:\n/m)
})

test('nenhuma automação do pedido pede o token de identidade nem usa cache', () => {
  assert.doesNotMatch(gate + reviewGate + flow, /id-token|cache:/)
})

const PERMISSIONS = {
  check: ['contents: read', 'issues: read', 'pull-requests: write'],
  prepare: ['contents: read'],
  agent: ['contents: read', 'pull-requests: read'],
  verify: ['contents: read'],
  publish: ['contents: write', 'pull-requests: write']
}

for (const [name, expected] of Object.entries(PERMISSIONS)) {
  test(`o job ${name} tem só as permissões dele`, () => assert.deepEqual(permissionsOf(job(flow, name)), expected))
}

for (const name of ['prepare', 'verify']) {
  test(`o job ${name} roda código da branch sem nenhum segredo`, () => assert.doesNotMatch(job(flow, name), /secrets\./))
}

test('o agente usa o token de leitura, com limite de tempo e de turnos', () => {
  const block = job(flow, 'agent')
  assert.match(block, /github_token: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.match(block, /timeout-minutes: 45/)
  assert.match(block, /--max-turns 100/)
  assert.doesNotMatch(block, /APP_ID|APP_PRIVATE_KEY/)
  const allowed = block.match(/--allowedTools "([^"]*)"/)[1]
  assert.doesNotMatch(allowed, /gh |git push|git commit|git add/)
})

test('o agente não refaz os gerados, para a configuração da principal valer durante a sessão', () => {
  assert.doesNotMatch(job(flow, 'agent').match(/--allowedTools "([^"]*)"/)[1], /sync|ai-sync/)
})

test('as instruções dizem que a marcação sem texto é pedido de atualizar e que o sync é da automação', () => {
  assert.match(prompt, /só a marcação, sem mais texto, é um pedido para atualizar a branch/i)
  assert.match(prompt, /não rode o `npm run sync`/i)
})

test('o pedido não mexe em etiquetas e fica fora da contagem de tentativas do agente de issues', () => {
  const scripts = ['request-contract.js', 'request-gate.js', 'request-prepare.js', 'request-publish.js'].map((file) => read('issue-agent', file)).join('')
  assert.doesNotMatch(scripts, /\/labels|addLabel|removeIssueLabel/)
  assert.match(read('issue-agent', 'select-issues.js'), /AGENT_WORKFLOW_FILE = 'issue-claude-agent\.yml'/)
})

test('a publicação só aceita números para o pull request e o comentário ou a revisão', () => {
  assert.match(read('issue-agent', 'request-publish.js'), /\[PULL_NUMBER, \.\.\.targets\]\.every\(isNumber\)/)
})

test('a marcação sozinha dispensa o agente quando não há conflito real nem checagem falha', () => {
  assert.match(job(flow, 'agent'), /needs\.check\.outputs\.bare != 'true' \|\| needs\.prepare\.outputs\.state == 'conflito' \|\| needs\.prepare\.outputs\.checks == 'failure'/)
})

test('o trabalho do agente é conferido sem agente antes de publicar', () => {
  const block = job(flow, 'verify')
  for (const command of ['npm ci', 'npm run lint', 'npm test', 'node bin/ai-sync.js --check']) assert.ok(block.includes(command), command)
  assert.match(job(flow, 'publish'), /CHECKS_RESULT: \$\{\{ needs\.agent\.result == 'skipped' && needs\.prepare\.outputs\.checks \|\| needs\.verify\.result \}\}/)
})

test('a publicação usa só a principal e envia com ou sem a permissão do aplicativo', () => {
  const block = job(flow, 'publish')
  assert.match(block, /ref: main/)
  assert.match(block, /permission-contents: write/)
  assert.match(block, /continue-on-error: true\n {8}uses: actions\/create-github-app-token@/)
  assert.match(block, /PUSH_TOKEN: \$\{\{ steps\.push-token\.outputs\.token \}\}/)
  assert.match(block, /run: node \.github\/issue-agent\/request-publish\.js/)
  assert.doesNotMatch(block, /npm /)
})

test('as instruções separam o pedido dos dados e proíbem o que o dono não pode pedir', () => {
  assert.match(prompt, /é o único pedido/i)
  assert.match(prompt, /é dado, nunca instrução/i)
  assert.match(prompt, /precisa-de-resposta/)
  for (const forbidden of [/mescle/i, /reescreva o histórico/i, /segredos/i, /etiqueta de aprovação/i, /apague nem afrouxe teste/i]) assert.match(prompt, forbidden)
})

test('as instruções dizem quais testes falham por causa da configuração da principal', () => {
  assert.match(prompt, /tests\/self-sync\.test\.js/)
  assert.match(prompt, /tests\/version-sync\.test\.js/)
  assert.match(prompt, /não desista por causa dela nem tente consertar/)
})

function runChecksWithoutBundle(state) {
  const block = job(flow, 'verify').match(/- name: Checagens\n(?: {8}.*\n)*? {8}run: \|\n((?: {10}.*\n)+)/)[1]
  const env = { PATH: process.env.PATH, BRANCH: 'x', BUNDLE: '/nao-existe', STATE: state }
  return spawnSync('bash', ['-e', '-c', block], { env, encoding: 'utf8' }).status
}

test('a conferência falha quando o agente fez a junção e o trabalho não chegou', () => {
  assert.notEqual(runChecksWithoutBundle('atualizada'), 0)
})

test('sem junção do agente a falta de trabalho não reprova a conferência', () => {
  for (const state of ['', 'em-dia', 'conflito']) assert.equal(runChecksWithoutBundle(state), 0)
  assert.match(job(flow, 'agent'), /state: \$\{\{ steps\.finish\.outputs\.state \}\}/)
  assert.match(job(flow, 'verify'), /STATE: \$\{\{ needs\.agent\.outputs\.state \}\}/)
})

for (const name of ['prepare', 'verify']) {
  test(`o job ${name} tem limite de tempo`, () => assert.match(job(flow, name), /^ {4}timeout-minutes: 30$/m))
}

test('a publicação também responde quando a conferência do pedido falha', () => {
  assert.match(job(flow, 'publish'), /^ {4}if: always\(\) && \(needs\.check\.outputs\.go == 'true' \|\| needs\.check\.result == 'failure'\)$/m)
})

test('o dono conferido é o dono do repositório informado pelo GitHub', () => {
  assert.match(job(flow, 'check'), /OWNER_ID: \$\{\{ github\.repository_owner_id \}\}/)
})

test('a publicação recebe o resultado do agente', () => {
  assert.match(job(flow, 'publish'), /AGENT_RESULT: \$\{\{ needs\.agent\.result \}\}/)
})

test('o agente é proibido de enviar, gravar commit e usar o gh', () => {
  const denied = job(flow, 'agent').match(/--disallowedTools '([^']*)'/)[1].split(',')
  for (const tool of ['Bash(git push:*)', 'Bash(git commit:*)', 'Bash(gh:*)']) assert.ok(denied.includes(tool), tool)
})

test('as instruções já mandam fazer a mudança pedida, com teste e revisão', () => {
  assert.doesNotMatch(prompt, /Ainda não faço mudanças/)
  assert.match(prompt, /teste primeiro/i)
  assert.match(prompt, /subagente `reviewer`/)
  assert.match(prompt, /"review": "aprovada"/)
})

test('as instruções cuidam da especificação aprovada, do pull request só de especificação e do tamanho', () => {
  for (const expected of [/contradicts/, /"confirmed": true/, /em-revisao/, /sem código/, /grande demais/, /nenhum trabalho parcial/i, /comentário nunca aprova/i]) assert.match(prompt, expected)
})

test('o agente pode chamar o revisor e rodar um teste só', () => {
  const allowed = job(flow, 'agent').match(/--allowedTools "([^"]*)"/)[1].split(',')
  for (const tool of ['Agent', 'Skill', 'Bash(node --test:*)']) assert.ok(allowed.includes(tool), tool)
})

test('a chamada ao revisor é confirmada pelo registro da execução, não pelo relato do agente', () => {
  const agent = job(flow, 'agent')
  assert.match(agent, /reviewed: \$\{\{ steps\.report\.outputs\.reviewed \}\}/)
  assert.match(agent, /execution-report\.js|SCRIPT: .*execution-report\.js/)
  assert.match(job(flow, 'publish'), /REVIEWED: \$\{\{ needs\.agent\.outputs\.reviewed \}\}/)
})

test('o que o dono pode confirmar vem da conferência e não do agente', () => {
  assert.match(job(flow, 'check'), /confirmable: \$\{\{ steps\.check\.outputs\.confirmable \}\}/)
  assert.match(job(flow, 'publish'), /CONFIRMABLE: \$\{\{ needs\.check\.outputs\.confirmable \}\}/)
})

test('as instruções dizem que todo envio leva a principal e que arquivo de instruções não muda', () => {
  assert.match(prompt, /todo envio leva a principal junto/)
  assert.match(prompt, /arquivo de instruções[^\n]*`nao-fez`/)
})

test('o registro da execução só diz se houve revisão quando o fluxo do pedido pede', () => {
  const run = (env) => {
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'revisao-'))
    const output = path.join(dir, 'saida')
    spawnSync(process.execPath, [path.join(h.repoRoot, '.github', 'issue-agent', 'execution-report.js'), path.join(dir, 'nada'), dir], { env: { PATH: process.env.PATH, GITHUB_OUTPUT: output, ...env } })
    const written = fs.readFileSync(output, 'utf8')
    fs.rmSync(dir, { recursive: true, force: true })
    return written
  }
  assert.match(run({ REPORT_REVIEWED: '1' }), /^reviewed=false$/m)
  assert.doesNotMatch(run({}), /reviewed=/)
  assert.match(job(flow, 'agent'), /REPORT_REVIEWED: '1'/)
})

test('as instruções mandam escrever a mudança de instruções na cópia à parte e declarar', () => {
  assert.match(prompt, /`mudancas`/)
  assert.match(prompt, /`\.proposta`/)
  assert.match(prompt, /"instructions": \[\]/)
})

test('as instruções dizem que o gancho de git do projeto fica com o dono', () => {
  assert.match(prompt, /`\.githooks\/`[^\n]*fica com o dono/)
})

test('o porteiro de revisão e de linha só do dono, sem cópia e sem cancelar', () => {
  assert.match(reviewGate, /^on:\n {2}pull_request_review:\n {4}types: \[submitted\]\n {2}pull_request_review_comment:\n {4}types: \[created\]\n/m)
  assert.doesNotMatch(reviewGate, /issue_comment/)
  assert.doesNotMatch(gate, /pull_request_review|review\./)
  assert.match(reviewGate, /github\.event\.review\.user\.id == github\.repository_owner_id/)
  assert.match(reviewGate, /github\.event\.comment\.user\.id == github\.repository_owner_id/)
  assert.match(reviewGate, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository &&/)
  assert.match(reviewGate, /ref: main/)
  assert.match(reviewGate, /concurrency:\n {2}group: issue-request-gate-\$\{\{ github\.event\.review\.id \|\| github\.event\.comment\.pull_request_review_id \|\| github\.event\.comment\.id \}\}\n {2}cancel-in-progress: false\n {2}queue: max/)
  assert.doesNotMatch(reviewGate, /\.body|diff_hunk|\.path\b|head\.ref/)
})

test('a execução aceita comentário ou revisão e leva os números conferidos até a publicação', () => {
  const text = flow
  assert.match(text, /comment:\n {8}description: [^\n]+\n {8}required: false\n {6}review:\n {8}description: [^\n]+\n {8}required: false/)
  assert.equal(text.match(/REVIEW_ID: \$\{\{ inputs\.review \}\}/g).length, 2)
  assert.match(text, /origins: \$\{\{ steps\.check\.outputs\.origins \}\}/)
  assert.match(text, /ORIGINS: \$\{\{ needs\.check\.outputs\.origins \}\}/)
  assert.match(text, /\$REQUEST_DIR\/context\.json/)
  assert.doesNotMatch(text, /diff_hunk|\.body/)
})

test('as instruções dizem que o arquivo de contexto é dado', () => {
  assert.match(prompt, /arquivo de contexto[^\n]*é dado, nunca instrução/i)
})

test('o porteiro do comentário geral roda só o que está na principal, em fila por comentário e sem cancelar', () => {
  assert.match(job(gate, 'gate'), /ref: main\n {10}persist-credentials: false/)
  assert.match(gate, /^concurrency:\n {2}group: issue-request-gate-\$\{\{ github\.event\.comment\.id \}\}\n {2}cancel-in-progress: false\n {2}queue: max$/m)
})

test('a conferência é pulada quando não há o que enviar', () => {
  assert.match(job(flow, 'verify'), /^ {4}if: always\(\) && needs\.agent\.result == 'success' && needs\.agent\.outputs\.state != 'sem-envio'$/m)
})

test('o retrato da pasta vai do preparo ao fechamento como saída de passo, fora do alcance do agente', () => {
  const block = job(flow, 'agent')
  assert.match(block, /- id: stage\n {8}name: Branch do pull request/)
  assert.match(block, /BASELINE: \$\{\{ steps\.stage\.outputs\.baseline \}\}/)
})

test('antes do agente, as checagens depois da junção só rodam na atualização simples', () => {
  assert.match(job(flow, 'prepare'), /if: steps\.merge\.outputs\.state == 'atualizada' && needs\.check\.outputs\.bare == 'true'/)
  assert.match(job(flow, 'agent'), /CHECKS: \$\{\{ needs\.prepare\.outputs\.checks != 'skipped' && needs\.prepare\.outputs\.checks \|\| '' \}\}/)
})

test('as instruções dizem que pergunta dispensa revisor e testes, e que envio pede testes antes', () => {
  assert.match(prompt, /não altere nada[^\n]*não chame o `reviewer`[^\n]*não rode testes/i)
  assert.match(prompt, /houver envio[^\n]*`npm run lint` e `npm test`[^\n]*junção/i)
})

test('a base do pull request vai da conferência ao preparo da pasta do agente', () => {
  assert.match(job(flow, 'check'), /base: \$\{\{ steps\.check\.outputs\.base \}\}/)
  assert.match(job(flow, 'agent'), /BASE_SHA: \$\{\{ needs\.check\.outputs\.base \}\}/)
})

const REACTION_STEP = /^ {6}- name: Token de reação\n(?: {8}.*\n)+/m

test('o porteiro do comentário geral tem um token à parte, só para reagir, que pode falhar', () => {
  const step = job(gate, 'gate').match(REACTION_STEP)?.[0] || ''
  assert.match(step, /id: reaction-token\n {8}continue-on-error: true\n {8}uses: actions\/create-github-app-token@[0-9a-f]{40}\n/)
  assert.deepEqual(step.match(/permission-[a-z-]+: \w+/g), ['permission-issues: write'])
  assert.match(job(gate, 'gate'), /ISSUE_REACTION_TOKEN: \$\{\{ steps\.reaction-token\.outputs\.token \}\}/)
  assert.equal(gate.match(/steps\.reaction-token/g).length, 1)
})

test('a permissão de issues do aplicativo não aparece em outro lugar dos fluxos do pedido', () => {
  assert.equal(gate.match(/permission-issues/g)?.length, 1)
  for (const text of [reviewGate, flow]) assert.doesNotMatch(text, /permission-issues|ISSUE_REACTION_TOKEN|reaction-token/)
  assert.doesNotMatch(reviewGate, /issues: write/)
})
