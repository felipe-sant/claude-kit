const { test, after } = require('node:test')
const assert = require('node:assert/strict')
require('./isolated-env')
const { readWorkflow, jobBlock, topLevel, REQUIRED_DISALLOWED } = require('./issue-workflow-helpers')
const path = require('node:path')
const h = require('./helpers')

after(h.cleanup)
const { SIZE_LABELS, BLOCK_LABELS } = require(path.join(h.repoRoot, '.github', 'issue-agent', 'issue-vocabulary.js'))

const text = readWorkflow('issue-claude-agent.yml')
const job = (name) => jobBlock(text, name)
const allowedOf = (block) => block.slice(block.indexOf('--allowedTools'), block.indexOf('--disallowedTools'))
const disallowedOf = (block) => block.slice(block.indexOf('--disallowedTools'))

test('o número da issue digitado só entra por env e nunca em um comando', () => {
  const matches = text.match(/\$\{\{ inputs\.issue \}\}/g) || []
  assert.equal(matches.length, 1)
  assert.match(job('select'), /env:\n(?:\s+.*\n)*?\s+REQUESTED_ISSUE: \$\{\{ inputs\.issue \}\}/)
  const runLines = text.split('\n').filter((line) => /^\s+(- )?run:/.test(line))
  for (const line of runLines) assert.doesNotMatch(line, /inputs\./)
})

test('a automação se chama Issue Claude Agent', () => {
  assert.match(text, /^name: Issue Claude Agent$/m)
})

test('dispara na mão com o campo issue opcional em texto e na varredura das 02:47', () => {
  const top = topLevel(text)
  assert.match(top, /workflow_dispatch:\n\s+inputs:\n\s+issue:\n\s+description: "Número da issue \(vazio: a próxima livre da fila\)"\n\s+required: false\n\s+type: string/)
  assert.match(top, /schedule:\n\s+- cron: "47 5 \* \* \*"/)
  assert.doesNotMatch(top, /^\s+issues:/m)
  assert.doesNotMatch(text, /workflow_call/)
})

test('a concorrência é serial, no grupo issue-agent', () => {
  assert.match(topLevel(text), /concurrency:\n\s+group: issue-agent\n\s+cancel-in-progress: false\n\s+queue: max\n/)
})

test('o topo não dá nenhuma permissão e as permissões dos trabalhos são exatas', () => {
  assert.match(topLevel(text), /^permissions: \{\}$/m)
  assert.match(job('select'), /permissions:\n\s+contents: read\n\s+issues: read\n\s+pull-requests: read\n\s+actions: read\n/)
  assert.doesNotMatch(job('select'), /write/)
  assert.match(job('agent'), /permissions:\n\s+contents: read\n\s+issues: read\n\s+pull-requests: read\n\s+id-token: write\n/)
  assert.match(job('publish'), /permissions:\n\s+contents: write\n\s+issues: write\n\s+pull-requests: write\n/)
})

test('a seleção roda no modo agent e expõe pr_issue e reason, sem a ação do Claude', () => {
  const block = job('select')
  assert.match(block, /run: node \.github\/issue-agent\/select-issues\.js agent/)
  for (const output of ['pr_issue', 'reason']) {
    assert.match(block, new RegExp(`${output}: \\$\\{\\{ steps\\.select\\.outputs\\.${output} \\}\\}`))
  }
  assert.doesNotMatch(block, /CLAUDE_CODE_OAUTH_TOKEN|claude-code-action/)
})

test('o agente só roda quando há issue para tratar', () => {
  const block = job('agent')
  assert.match(block, /needs: \[select, announce\]/)
  assert.match(block, /if: needs\.select\.outputs\.pr_issue != ''/)
})

test('a ação do Claude é fixada por SHA, com o segredo certo e sem github_token', () => {
  const block = job('agent')
  assert.match(block, /uses: anthropics\/claude-code-action@[0-9a-f]{40}\n/)
  assert.match(block, /claude_code_oauth_token: \$\{\{ secrets\.CLAUDE_CODE_OAUTH_TOKEN \}\}/)
  assert.match(block, /^\s+display_report: true$/m)
  assert.doesNotMatch(text, /^\s+github_token:/m)
  assert.doesNotMatch(text, /show_full_output: true/)
  assert.doesNotMatch(text, /@main/)
})

test('o checkout baixa o histórico inteiro e não guarda credenciais', () => {
  assert.match(job('agent'), /uses: actions\/checkout@v7\n\s+with:\n\s+fetch-depth: 0\n\s+persist-credentials: false/)
  assert.match(job('select'), /uses: actions\/checkout@v7\n\s+with:\n\s+persist-credentials: false/)
})

test('o contexto filtrado só da pr_issue e a foto de antes vêm antes da ação', () => {
  const block = job('agent')
  assert.ok(block.indexOf('issue-context.js') < block.indexOf('claude-code-action'))
  assert.ok(block.indexOf('issue-check') < block.indexOf('claude-code-action'))
  assert.doesNotMatch(block, /--add-dir [^\n]*issue-check/)
  assert.match(block, /--add-dir \$\{\{ runner\.temp \}\}\/issue-agent/)
  assert.doesNotMatch(text, /CLASSIFY|classify/)
})

test('o prompt usa o agent-prompt, a pr_issue e o link da execução', () => {
  const block = job('agent')
  const step = block.slice(block.indexOf('id: prompt'), block.indexOf('id: claude'))
  assert.match(step, /agent-prompt\.md/)
  assert.match(step, /\$GITHUB_SERVER_URL\/\$GITHUB_REPOSITORY\/actions\/runs\/\$GITHUB_RUN_ID/)
  assert.match(step, /Link da execução: %s/)
})

const FAILURE_MESSAGE = 'O agente falhou antes de concluir: confira o limite de uso do Claude e o log do passo do agente.'

test('um passo avisa a causa provável quando a etapa do agente falha ou é cancelada', () => {
  const block = job('agent')
  const step = stepOf(block, 'Aviso de falha do agente')
  assert.ok(block.indexOf('id: claude') < block.indexOf('name: Aviso de falha do agente'))
  assert.ok(block.indexOf('name: Aviso de falha do agente') < block.indexOf('name: Relatório da execução'))
  assert.match(step, /if: always\(\) && \(steps\.claude\.outcome == 'failure' \|\| steps\.claude\.outcome == 'cancelled'\)/)
  assert.doesNotMatch(step, /success|skipped/)
})

test('o aviso de falha vai como anotação de erro e no resumo, sem ler o texto do erro', () => {
  const step = stepOf(job('agent'), 'Aviso de falha do agente')
  assert.ok(step.includes(`echo "::error::${FAILURE_MESSAGE}"`))
  assert.ok(step.includes(`echo "${FAILURE_MESSAGE}" >> "$GITHUB_STEP_SUMMARY"`))
  assert.doesNotMatch(step, /execution_file|conclusion|\.outputs\./)
})

test('a classificação de tamanho não mostra o aviso de falha do agente', () => {
  const sizeSet = readWorkflow('issue-size-set.yml')
  assert.ok(!sizeSet.includes('limite de uso do Claude'))
  assert.ok(!sizeSet.includes('Aviso de falha do agente'))
})

test('o git é limitado aos subcomandos necessários e o checkout só cria branch', () => {
  const allowed = allowedOf(job('agent'))
  assert.ok(!allowed.includes('Bash(git:*)'))
  for (const subcommand of ['add', 'commit', 'switch', 'status', 'diff', 'log', 'branch', 'show', 'rev-parse']) {
    assert.ok(allowed.includes(`Bash(git ${subcommand}:*)`), `faltou permitir: git ${subcommand}`)
  }
  assert.ok(allowed.includes('Bash(git checkout -b:*)'))
  assert.ok(!allowed.includes('Bash(git checkout:*)'))
})

test('as ferramentas liberadas cobrem leitura, edição, subagentes, skills, npm e consulta de pull request', () => {
  const allowed = allowedOf(job('agent'))
  for (const tool of ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Agent', 'Skill']) {
    assert.match(allowed, new RegExp(`[",]${tool}[",]`), `faltou liberar: ${tool}`)
  }
  for (const rule of ['Bash(npm ci)', 'Bash(npm run lint)', 'Bash(npm test)', 'Bash(npm run sync)', 'Bash(node bin/ai-sync.js:*)', 'Bash(gh pr list:*)']) {
    assert.ok(allowed.includes(rule), `faltou liberar: ${rule}`)
  }
  assert.ok(!allowed.includes('gh pr create'), 'o agente não pode abrir pull request')
})

test('o agente roda um arquivo de teste só pelo script de falhas, sem liberar node nem npm com opções livres', () => {
  const allowed = allowedOf(job('agent'))
  const rules = allowed.match(/Bash\([^)]*\)/g)
  assert.deepEqual(rules.filter((rule) => rule.includes('test-failures')), ['Bash(node scripts/test-failures.js:*)'])
  for (const open of ['Bash(node:*)', 'Bash(node *)', 'Bash(node scripts/:*)', 'Bash(node --test:*)', 'Bash(npm:*)', 'Bash(npm test:*)', 'Bash(npm run:*)']) {
    assert.ok(!rules.includes(open), `não pode liberar: ${open}`)
  }
  assert.ok(!rules.some((rule) => rule.includes('--test')))
})

test('o agente ganha só a chamada exata do script que grava o guia do Claude', () => {
  const allowed = allowedOf(job('agent'))
  assert.ok(allowed.includes('Bash(node .github/issue-agent/apply-claude-guide.js)'))
  assert.ok(!allowed.includes('Bash(node .github/issue-agent/apply-claude-guide.js:*)'))
  assert.ok(!allowed.includes('Bash(node:*)'))
  assert.doesNotMatch(allowed, /(?:Edit|Write)\(/)
  assert.doesNotMatch(allowed, /\.claude\/(?!CLAUDE\.md)/)
})

test('a montagem das instruções escolhe o arquivo da fase por lista fechada e para com erro fora dela', () => {
  const step = job('agent').slice(job('agent').indexOf('id: prompt'), job('agent').indexOf('name: Troca para a branch da especificação'))
  assert.match(step, /case "\$STAGE" in\n\s+small\|spec\|build\) ;;\n\s+\*\) echo "::error::[^"\n]*"; exit 1 ;;\n\s+esac/)
  assert.match(step, /cat "\.github\/issue-agent\/flow-\$STAGE\.md"/)
  assert.doesNotMatch(step.slice(step.indexOf('run: |')), /\$\{\{/)
})

test('a fase, a branch e o pull request da especificação entram por variável de ambiente e vão para as instruções', () => {
  const step = job('agent').slice(job('agent').indexOf('id: prompt'), job('agent').indexOf('id: claude'))
  assert.match(step, /STAGE: \$\{\{ needs\.select\.outputs\.stage \}\}/)
  assert.match(step, /SPEC_BRANCH: \$\{\{ needs\.select\.outputs\.spec_branch \}\}/)
  assert.match(step, /SPEC_PULL: \$\{\{ needs\.select\.outputs\.spec_pull \}\}/)
  assert.match(step, /- Fase: %s/)
  assert.match(step, /- Branch da especificação: %s/)
  assert.match(step, /- Pull request de especificação: %s/)
})

test('a montagem das instruções informa o arquivo do novo guia do Claude', () => {
  assert.match(job('agent'), /Arquivo do novo guia do Claude: %s/)
  assert.match(job('agent'), /\$CONTEXT_DIR\/claude-guide\.md/)
})

test('a edição de issue não é liberada ao agente: quem põe e tira etiqueta é a publicação', () => {
  const block = job('agent')
  const allowed = allowedOf(block)
  assert.doesNotMatch(allowed, /gh issue edit/)
  assert.doesNotMatch(allowed, /gh issue comment/)
  assert.ok(!allowed.includes('Bash(gh issue edit * --add-label *)'))
  assert.ok(!allowed.includes('Bash(gh issue edit * --remove-label *)'))
})

test('as proibições obrigatórias estão entre aspas simples, em dontAsk e com 300 turnos', () => {
  const block = job('agent')
  const disallowed = disallowedOf(block)
  for (const rule of REQUIRED_DISALLOWED) assert.ok(disallowed.includes(rule), `faltou proibir: ${rule}`)
  assert.match(block, /--disallowedTools '[^'\n]*Bash\(\*\$\*\)[^'\n]*'/)
  assert.match(block, /^\s+--permission-mode dontAsk$/m)
  assert.equal(block.match(/--permission-mode/g).length, 1)
  assert.match(block, /--max-turns 300/)
})

test('a conferência final roda sempre, exige um dos cinco tamanhos e bloqueio sem pull request', () => {
  const block = job('publish')
  const step = block.slice(block.indexOf('name: Conferência final'))
  assert.match(step, /if: always\(\)/)
  assert.match(step, /::error::/)
  assert.match(step, /refs\/heads\/main/)
  for (const size of ['Size: PP', 'Size: P', 'Size: M', 'Size: G', 'Size: XG']) assert.ok(step.includes(`"${size}"`), `faltou ${size}`)
  assert.match(step, /blocks_now/)
  assert.match(step, /agent-commented/)
  assert.match(step, /CLASSIFICATION_MARK/)
  assert.match(step, /PULL_REQUEST_LINE/)
  assert.match(block, /CLASSIFICATION_MARK: Tamanho definido pelo agente de issues/)
  assert.match(block, /PULL_REQUEST_LINE: Aberto pelo agente de issues\./)
  assert.match(step, /labels-/)
})

test('o runner só é usado dentro dos passos e a pasta do contexto vem de runner.temp', () => {
  for (const name of ['select', 'agent', 'publish']) {
    const block = job(name)
    assert.doesNotMatch(block.slice(0, block.indexOf('    steps:')), /runner\./)
  }
  const definitions = job('agent').match(/CONTEXT_DIR: \$\{\{ runner\.temp \}\}\/issue-agent/g) || []
  assert.equal(definitions.length, 3)
})

test('o arquivo não tem comentários, interpolação de texto livre nem crase dentro de aspas simples', () => {
  assert.doesNotMatch(text, /^\s*#/m)
  assert.doesNotMatch(text, /github\.event\.(issue|comment)/)
  const shellLines = text.split('\n').filter((line) => !line.trim().startsWith('--disallowedTools'))
  assert.doesNotMatch(shellLines.join('\n'), /'[^'\n]*`[^'\n]*'/)
})

test('só o bot do GitHub Actions é autorizado na ação, para o encadeamento e o agendamento', () => {
  const block = job('agent')
  assert.match(block, /^\s+allowed_bots: github-actions$/m)
  assert.equal((text.match(/allowed_bots:/g) || []).length, 1)
  assert.doesNotMatch(text, /allowed_bots: .*\*/)
})

const stepOf = (block, name) => {
  const start = block.indexOf(`- name: ${name}`)
  assert.notEqual(start, -1, `passo ${name} não encontrado`)
  const next = block.indexOf('\n      - ', start + 1)
  return block.slice(start, next === -1 ? undefined : next)
}

test('o passo de abertura do pull request roda depois da ação, só com sucesso, e chama o script com argumentos entre aspas', () => {
  const block = job('publish')
  const step = stepOf(block, 'Abertura do pull request')
  assert.ok(block.indexOf('name: Abertura do pull request') < block.indexOf('name: Conferência final'))
  assert.match(step, /if: needs\.agent\.outputs\.outcome == 'success'/)
  assert.doesNotMatch(step, /always\(\)/)
  assert.match(step, /run: node \.github\/issue-agent\/open-pull-request\.js "\$PACKAGE_DIR" "\$PR_ISSUE"/)
  assert.match(step, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.match(step, /PR_OPEN_TOKEN: \$\{\{ steps\.app-token\.outputs\.token \|\| secrets\.PR_OPEN_TOKEN \}\}/)
  assert.match(step, /PACKAGE_DIR: \$\{\{ runner\.temp \}\}\/issue-publish/)
  assert.match(step, /CHECK_DIR: \$\{\{ runner\.temp \}\}\/issue-check/)
  assert.doesNotMatch(step, /steps\.prompt|outputs\.text/)
})

test('o token do aplicativo é gerado depois da ação e antes da abertura, só com sucesso e sem derrubar a execução', () => {
  const block = job('publish')
  const step = stepOf(block, 'Token do aplicativo')
  assert.ok(block.indexOf('name: Token do aplicativo') < block.indexOf('name: Abertura do pull request'))
  assert.match(step, /id: app-token/)
  assert.match(step, /if: needs\.agent\.outputs\.outcome == 'success'/)
  assert.match(step, /continue-on-error: true/)
})

test('o token do aplicativo usa a ação oficial fixada por commit e só as permissões de pull request e conteúdo', () => {
  const step = stepOf(job('publish'), 'Token do aplicativo')
  assert.match(step, /uses: actions\/create-github-app-token@[0-9a-f]{40}$/m)
  assert.match(step, /app-id: \$\{\{ secrets\.APP_ID \}\}/)
  assert.match(step, /private-key: \$\{\{ secrets\.APP_PRIVATE_KEY \}\}/)
  assert.match(step, /permission-pull-requests: write/)
  assert.match(step, /permission-contents: read/)
  assert.deepEqual(step.match(/permission-[a-z-]+/g).sort(), ['permission-contents', 'permission-pull-requests'])
})

test('o segredo do aplicativo não aparece fora dos passos que geram o token', () => {
  const block = job('publish')
  const outside = block.replace(stepOf(block, 'Token do aplicativo'), '').replace(stepOf(block, 'Token de issues'), '').replace(stepOf(block, 'Token de envio'), '')
  assert.doesNotMatch(outside, /APP_PRIVATE_KEY|secrets\.APP_ID/)
  for (const name of ['select', 'agent']) assert.doesNotMatch(job(name), /APP_PRIVATE_KEY|secrets\.APP_ID|PR_OPEN_TOKEN/)
  assert.doesNotMatch(job('announce').replace(stepOf(job('announce'), 'Token de issues'), ''), /APP_PRIVATE_KEY|secrets\.APP_ID/)
})

test('o agente nunca recebe a leitura de arquivo para publicar e o passo de abertura não interpola texto', () => {
  const step = stepOf(job('publish'), 'Abertura do pull request')
  assert.doesNotMatch(step, /\$\{\{ (?!secrets\.GITHUB_TOKEN|steps\.app-token\.outputs\.token \|\| secrets\.PR_OPEN_TOKEN|steps\.push-token\.outputs\.token|runner\.temp)/)
})

test('a foto de antes grava as branches da issue', () => {
  const step = stepOf(job('agent'), 'Foto de antes')
  assert.match(step, /branches-\$PR_ISSUE/)
})

test('as instruções recebem o caminho do arquivo da descrição do pull request', () => {
  const block = job('agent')
  const step = block.slice(block.indexOf('id: prompt'), block.indexOf('id: claude'))
  assert.match(step, /- Arquivo da descrição do pull request: %s/)
  assert.match(step, /\$CONTEXT_DIR\/pull-request-body\.md/)
})

test('os nomes de tamanho e de bloqueio da conferência final são os do vocabulário', () => {
  const step = stepOf(job('publish'), 'Conferência final')
  const sizesInStep = [...new Set([...step.matchAll(/"(Size: [A-Z]+)"/g)].map((match) => match[1]))].sort()
  assert.deepEqual(sizesInStep, [...SIZE_LABELS].sort())
  assert.ok(step.includes('"Aguardando Resposta"'))
  assert.ok(step.includes('startswith("Bloqueio: ")'))
  assert.equal(BLOCK_LABELS.filter((label) => label.startsWith('Bloqueio: ')).length, 5)
})

test('a conferência final reprova branch do agente sem pull request e execução sem rastro', () => {
  const step = stepOf(job('publish'), 'Conferência final')
  assert.match(step, /branches-\$PR_ISSUE/)
  assert.match(step, /agent-commented/)
  assert.match(step, /pulls\?state=open/)
  assert.match(step, /fail "[^"]*sem pull request aberto/)
  assert.match(step, /fail "[^"]*sem pull request e sem comentário/)
  assert.match(step, /AGENT_OUTCOME: \$\{\{ needs\.agent\.outputs\.outcome \}\}/)
})

test('a limpeza roda sempre depois da conferência e só apaga branch nova da issue sem pull request aberto', () => {
  const block = job('publish')
  const step = stepOf(block, 'Limpeza')
  assert.ok(block.indexOf('name: Conferência final') < block.indexOf('name: Limpeza'))
  assert.match(step, /if: always\(\) && needs\.agent\.outputs\.main != ''/)
  assert.match(step, /branches-\$PR_ISSUE/)
  assert.match(step, /pulls\?state=open/)
  assert.match(step, /gh api -X DELETE "repos\/\$GITHUB_REPOSITORY\/git\/refs\/heads\/\$encoded"/)
})

test('a foto das branches grava a saída da API antes de filtrar, para a falha da API derrubar o passo', () => {
  const step = stepOf(job('agent'), 'Foto de antes')
  assert.doesNotMatch(step, /branches' \| grep/)
  assert.match(step, /--jq '\.\[\]\.name' > "\$CHECK_DIR\/all-branches"/)
  assert.match(step, /grep -E "\^\[a-z\]\+\/\$PR_ISSUE-" "\$CHECK_DIR\/all-branches" > "\$CHECK_DIR\/branches-\$PR_ISSUE" \|\| true/)
})

test('nenhuma chamada gh api é encadeada com pipe, para a falha da API derrubar o passo', () => {
  const piped = job('agent')
    .split('\n')
    .filter((line) => /gh api/.test(line) && /--jq ('[^']*'|"(?:[^"\\]|\\.)*")\s*\|/.test(line))
  assert.deepEqual(piped, [])
})

test('o trabalho do agente não declara limite de pull requests abertos', () => {
  assert.doesNotMatch(job('agent'), /MAX_AGENT_PULLS/)
})
test('a foto de antes grava a contagem de pull requests do agente abertos', () => {
  const step = stepOf(job('agent'), 'Foto de antes')
  assert.match(step, /pulls\?state=open/)
  assert.match(step, /> "\$CHECK_DIR\/agent-pulls"/)
})

test('a conferência final limita a um pull request novo por execução e não a um total', () => {
  const step = stepOf(job('publish'), 'Conferência final')
  assert.doesNotMatch(step, /MAX_AGENT_PULLS/)
  assert.match(step, /agent_pulls_before=\$\(cat "\$CHECK_DIR\/agent-pulls"\)/)
  assert.match(step, /"\$open_agent_pulls" -le \$\(\(agent_pulls_before \+ 1\)\)/)
  assert.doesNotMatch(step, /"\$open_agent_pulls" -le 1 /)
})

test('no tamanho M a conferência exige nenhum pull request desta issue, não zero no total', () => {
  const step = stepOf(job('publish'), 'Conferência final')
  assert.doesNotMatch(step, /"\$open_agent_pulls" -eq 0/)
  assert.match(step, /"Size: M"\|"Size: G"\|"Size: XG"\)/)
  assert.match(step, /else \[ "\$pulls_for_issue" -eq 0 \]/)
  assert.ok(step.indexOf('pulls_for_issue=0') < step.indexOf('case "$size_labels"'))
})

test('o relatório da execução roda sempre depois da ação, antes da abertura do pull request, e redige a saída com os segredos da execução', () => {
  const block = job('agent')
  const step = stepOf(block, 'Relatório da execução')
  assert.ok(block.indexOf('id: claude') < block.indexOf('name: Relatório da execução'))
  assert.ok(block.indexOf('name: Relatório da execução') < block.indexOf('name: Pacote do trabalho'))
  assert.match(step, /if: always\(\) && steps\.claude\.outputs\.execution_file != ''/)
  assert.match(step, /node "\$AUTOMATION_DIR\/execution-report\.js" "\$EXECUTION_FILE" "\$REPORT_DIR"/)
  assert.match(step, /EXECUTION_FILE: \$\{\{ steps\.claude\.outputs\.execution_file \}\}/)
  assert.match(step, /REPORT_DIR: \$\{\{ runner\.temp \}\}\/execution-report/)
  assert.match(step, /CLAUDE_CODE_OAUTH_TOKEN: \$\{\{ secrets\.CLAUDE_CODE_OAUTH_TOKEN \}\}/)
  assert.match(step, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.match(step, /ACTION_TOKEN: \$\{\{ steps\.claude\.outputs\.github_token \}\}/)
})

test('só a saída redigida é publicada como artefato, por 7 dias, e a saída completa nunca vai para o log', () => {
  const block = job('agent')
  const step = stepOf(block, 'Saída da execução')
  assert.ok(block.indexOf('name: Relatório da execução') < block.indexOf('name: Saída da execução'))
  assert.match(step, /if: always\(\) && steps\.claude\.outputs\.execution_file != ''/)
  assert.match(step, /uses: actions\/upload-artifact@v4/)
  assert.match(step, /path: \$\{\{ runner\.temp \}\}\/execution-report\/claude-execution-output\.json/)
  assert.match(step, /retention-days: 7/)
  assert.doesNotMatch(step, /path:.*steps\.claude\.outputs\.execution_file/)
  assert.doesNotMatch(text, /show_full_output/)
})

test('o acompanhamento começa no anúncio, antes do agente, pelo token de issues e pelo token do workflow', () => {
  const block = job('announce')
  const step = stepOf(block, 'Início do acompanhamento')
  assert.match(block, /needs: select/)
  assert.doesNotMatch(job('agent'), /Início do acompanhamento/)
  assert.match(step, /node \.github\/issue-agent\/progress-comment\.js start$/m)
  assert.match(step, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.match(step, /ISSUE_COMMENT_TOKEN: \$\{\{ steps\.issues-token\.outputs\.token \}\}/)
  assert.match(step, /CHECK_DIR: \$\{\{ runner\.temp \}\}\/issue-check/)
})

test('o anúncio gera o token de issues em passo próprio, tolerante a falha, só com permissão de issues', () => {
  const block = job('announce')
  const step = stepOf(block, 'Token de issues')
  assert.match(block, /permissions:\n\s+contents: read\n\s+issues: write\n/)
  assert.match(step, /uses: actions\/create-github-app-token@[0-9a-f]{40}$/m)
  assert.match(step, /continue-on-error: true/)
  assert.deepEqual(step.match(/permission-[a-z-]+/g), ['permission-issues'])
  assert.ok(block.indexOf('id: issues-token') < block.indexOf('id: progress'))
})

test('a chave do aplicativo fica só no anúncio e na publicação, nunca no agente', () => {
  assert.doesNotMatch(job('agent'), /APP_PRIVATE_KEY|secrets\.APP_ID|ISSUE_COMMENT_TOKEN/)
  assert.match(job('announce'), /private-key: \$\{\{ secrets\.APP_PRIVATE_KEY \}\}/)
})

test('o agente roda mesmo que o anúncio falhe, só não quando cancelado', () => {
  const block = job('agent')
  assert.match(block, /if: needs\.select\.outputs\.pr_issue != '' && !cancelled\(\)/)
})

test('o token de issues da publicação roda sempre, tolerante a falha, só com permissão de issues', () => {
  const block = job('publish')
  const step = stepOf(block, 'Token de issues')
  assert.match(step, /if: always\(\)/)
  assert.match(step, /continue-on-error: true/)
  assert.deepEqual(step.match(/permission-[a-z-]+/g), ['permission-issues'])
  assert.match(stepOf(block, 'Fim do acompanhamento'), /ISSUE_COMMENT_TOKEN: \$\{\{ steps\.issues-token\.outputs\.token \}\}/)
})

test('o acompanhamento termina no último passo, sempre, atualizando o mesmo comentário com o resultado da execução', () => {
  const block = job('publish')
  const step = stepOf(block, 'Fim do acompanhamento')
  assert.ok(block.indexOf('name: Limpeza') < block.indexOf('name: Fim do acompanhamento'))
  assert.match(step, /if: always\(\)/)
  assert.match(step, /run: node \.github\/issue-agent\/progress-comment\.js end/)
  assert.match(step, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.match(step, /AGENT_OUTCOME: \$\{\{ needs\.agent\.outputs\.outcome \}\}/)
  assert.match(step, /OPEN_OUTCOME: \$\{\{ steps\.open\.outcome \}\}/)
  assert.match(step, /PULL_REQUEST_URL: \$\{\{ steps\.open\.outputs\.pull_request_url \}\}/)
  assert.match(step, /FAILURE_REASON: \$\{\{ steps\.open\.outputs\.failure_reason \}\}/)
  assert.match(step, /REPORT_DIR: \$\{\{ runner\.temp \}\}\/issue-publish/)
  assert.match(step, /CHECK_DIR: \$\{\{ runner\.temp \}\}\/issue-check/)
})

test('o passo de abertura do pull request tem o id open e a conferência registra se o agente comentou, sem comentar na issue', () => {
  const block = job('publish')
  assert.match(stepOf(block, 'Abertura do pull request'), /id: open\n/)
  const check = stepOf(block, 'Conferência final')
  assert.doesNotMatch(check, /gh issue comment/)
  assert.match(check, /agent-commented/)
})

test('o resultado do agente é publicado por passo próprio, sempre, antes da conferência final', () => {
  const block = job('publish')
  const step = stepOf(block, 'Resultado do agente')
  assert.ok(block.indexOf('name: Abertura do pull request') < block.indexOf('name: Resultado do agente'))
  assert.ok(block.indexOf('name: Resultado do agente') < block.indexOf('name: Conferência final'))
  assert.match(step, /if: always\(\)/)
  assert.match(step, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/)
  assert.match(step, /ISSUE_COMMENT_TOKEN: \$\{\{ steps\.issues-token\.outputs\.token \}\}/)
  assert.match(step, /CHECK_DIR: \$\{\{ runner\.temp \}\}\/issue-check/)
  assert.match(step, /publish-agent-result\.js "\$PACKAGE_DIR\/agent-result\.json" "\$PR_ISSUE"/)
  assert.doesNotMatch(step, /APP_PRIVATE_KEY|APP_ID/)
})

const agentHeader = () => job('agent').slice(0, job('agent').indexOf('    steps:'))

test('a etapa de publicação depende do agente e roda mesmo quando ele falha', () => {
  const block = job('publish')
  assert.match(block, /^\s+needs: \[select, announce, agent\]$/m)
  assert.match(block, /^\s+if: always\(\) && needs\.select\.outputs\.pr_issue != ''$/m)
})

test('a publicação tem as permissões de escrita e o agente só as de acompanhar e ler', () => {
  assert.match(job('publish'), /permissions:\n\s+contents: write\n\s+issues: write\n\s+pull-requests: write\n\s+env:/)
  assert.match(job('agent'), /permissions:\n\s+contents: read\n\s+issues: read\n\s+pull-requests: read\n\s+id-token: write\n/)
})

test('a publicação parte de uma cópia limpa da principal, sem guardar credencial', () => {
  const block = job('publish')
  assert.match(block, /uses: actions\/checkout@v7\n\s+with:\n\s+ref: main\n\s+fetch-depth: 0\n\s+persist-credentials: false/)
  assert.doesNotMatch(block, /npm |claude-code-action/)
})

test('os fatos de antes saem de passos anteriores ao agente', () => {
  const header = agentHeader()
  for (const output of ['main', 'labels', 'marks', 'agent_pulls', 'branches']) {
    assert.ok(header.includes(`${output}: \${{ steps.before.outputs.${output} }}`), output)
  }
  assert.ok(header.includes('outcome: ${{ steps.claude.outcome }}'))
  assert.ok(job('announce').includes('progress_comment_id: ${{ steps.progress.outputs.comment_id }}'))
  const block = job('agent')
  assert.ok(block.indexOf('id: before') !== -1 && block.indexOf('id: before') < block.indexOf('id: claude'), 'id: before')
})

test('o agente empacota o trabalho depois de rodar e o guarda por sete dias', () => {
  const block = job('agent')
  const pack = stepOf(block, 'Pacote do trabalho')
  const upload = stepOf(block, 'Envio do pacote')
  assert.ok(block.indexOf('id: claude') < block.indexOf('name: Pacote do trabalho'))
  assert.match(pack, /if: always\(\) && steps\.claude\.outcome != 'skipped'/)
  assert.match(pack, /run: node "\$AUTOMATION_DIR\/package-work\.js" "\$PACKAGE_DIR" "\$PR_ISSUE" "\$CONTEXT_DIR" "\$REPORT_DIR"/)
  assert.match(upload, /uses: actions\/upload-artifact@v4/)
  assert.match(upload, /name: pacote-do-agente/)
  assert.match(upload, /retention-days: 7/)
})

test('o fim do acompanhamento recebe o motivo do rascunho da abertura do pull request', () => {
  const step = stepOf(job('publish'), 'Fim do acompanhamento')
  assert.match(step, /RISK_REASONS: \$\{\{ steps\.open\.outputs\.risk_reasons \}\}/)
})

test('a publicação recebe a fase da seleção no ambiente do trabalho, e a conferência aceita só a especificação de M ou G com um pull request', () => {
  const publish = job('publish')
  assert.match(publish, /STAGE: \$\{\{ needs\.select\.outputs\.stage \}\}/)
  const check = stepOf(publish, 'Conferência final')
  assert.match(check, /\{ \[ "\$STAGE" = "spec" \] \|\| \[ "\$STAGE" = "build" \]; \} && \[ "\$pulls_for_issue" -eq 1 \]/)
})

test('a publicação baixa o pacote sem falhar quando ele não existe', () => {
  const step = stepOf(job('publish'), 'Pacote do agente')
  assert.match(step, /uses: actions\/download-artifact@v4/)
  assert.match(step, /continue-on-error: true/)
  assert.match(step, /name: pacote-do-agente/)
})

test('os fatos de antes chegam por variável de ambiente e só viram arquivos quando existem', () => {
  const step = stepOf(job('publish'), 'Fatos de antes')
  assert.match(step, /if: needs\.agent\.outputs\.main != ''/)
  assert.match(step, /BEFORE_BRANCHES: \$\{\{ needs\.agent\.outputs\.branches \}\}/)
  assert.doesNotMatch(step.slice(step.indexOf('run:')), /\$\{\{/)
})

test('sem os fatos de antes a limpeza não apaga branch nenhuma', () => {
  assert.match(stepOf(job('publish'), 'Limpeza'), /if: always\(\) && needs\.agent\.outputs\.main != ''/)
})

test('os passos da publicação seguem a ordem', () => {
  const block = job('publish')
  const names = ['Fatos de antes', 'Pacote do agente', 'Token do aplicativo', 'Abertura do pull request', 'Resultado do agente', 'Conferência final', 'Limpeza', 'Fim do acompanhamento']
  const positions = names.map((name) => block.indexOf(`- name: ${name}`))
  assert.ok(positions.every((position, index) => position > (positions[index - 1] ?? -1)), String(positions))
})

test('o agente não tem permissão de enviar branch', () => {
  assert.doesNotMatch(allowedOf(job('agent')), /git push/)
})

test('o passo do agente desliga as tarefas em segundo plano, para esperar o revisor', () => {
  const block = job('agent')
  const step = block.slice(block.indexOf('id: claude'), block.indexOf('name: Aviso de falha do agente'))
  assert.match(step, /env:\n\s+CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1"/)
})

test('os comentários de classificação são contados por marca, seja quem for o autor', () => {
  const counts = text.split('\n').filter((line) => line.includes('> "$CHECK_DIR/marks-pages"'))
  assert.equal(counts.length, 2)
  for (const line of counts) assert.doesNotMatch(line, /user\.login/)
})

test('a seleção expõe a fase e a branch e o pull request da especificação aprovada', () => {
  const block = job('select')
  for (const output of ['stage', 'spec_branch', 'spec_pull']) {
    assert.match(block, new RegExp(`${output}: \\$\\{\\{ steps\\.select\\.outputs\\.${output} \\}\\}`))
  }
})

test('nenhum trabalho além do Encadeamento tem permissão de escrever nas ações', () => {
  for (const name of ['select', 'announce', 'agent', 'publish']) assert.doesNotMatch(job(name), /actions: write/, name)
  assert.equal(text.match(/actions: write/g).length, 1)
})

test('o token de envio é pedido só na retomada, só com conteúdo, e não derruba a publicação', () => {
  const step = stepOf(job('publish'), 'Token de envio')
  assert.match(step, /if: needs\.agent\.outputs\.outcome == 'success' && needs\.select\.outputs\.stage == 'build'/)
  assert.match(step, /continue-on-error: true/)
  assert.match(step, /permission-contents: write/)
  assert.doesNotMatch(step, /permission-pull-requests|permission-issues/)
  assert.match(stepOf(job('publish'), 'Abertura do pull request'), /PUSH_TOKEN: \$\{\{ steps\.push-token\.outputs\.token \}\}/)
  assert.doesNotMatch(job('agent'), /PUSH_TOKEN|push-token/)
})

test('o trabalho do agente tem tempo máximo', () => {
  assert.match(job('agent'), /^ {4}timeout-minutes: 120$/m)
})

test('a automação do agente é copiada da principal antes de a branch da especificação ser trocada', () => {
  const block = job('agent')
  const copy = stepOf(block, 'Cópia da automação')
  assert.match(copy, /cp -R \.github\/issue-agent\/\. "\$AUTOMATION_DIR"/)
  assert.ok(block.indexOf('name: Cópia da automação') < block.indexOf('name: Troca para a branch da especificação'))
  assert.match(stepOf(block, 'Relatório da execução'), /node "\$AUTOMATION_DIR\/execution-report\.js"/)
})

test('na M aprovada a branch da especificação é trocada e juntada com a principal, depois das instruções e antes do agente', () => {
  const block = job('agent')
  const step = stepOf(block, 'Troca para a branch da especificação')
  assert.match(step, /if: needs\.select\.outputs\.stage == 'build'/)
  assert.match(step, /specBranchProblem/)
  assert.match(step, /git checkout -q -B "\$SPEC_BRANCH" "origin\/\$SPEC_BRANCH"/)
  assert.match(step, /git -c user\.name=.+ -c user\.email=.+ merge -q --no-edit origin\/main/)
  assert.match(step, /merge --abort/)
  assert.match(step, /merge_failure=/)
  assert.match(step, /merged-head/)
  assert.doesNotMatch(step, /\$\{\{ (?:needs|steps)\.[^}]*\}\}\s*$/m)
  assert.ok(block.indexOf('id: prompt') < block.indexOf('name: Troca para a branch da especificação'))
  assert.ok(block.indexOf('name: Troca para a branch da especificação') < block.indexOf('id: claude'))
})

test('o resultado da junção chega à publicação e ao comentário do fim', () => {
  assert.match(job('agent'), /merge_failure: \$\{\{ steps\.merge\.outputs\.merge_failure \}\}/)
  assert.match(stepOf(job('publish'), 'Fim do acompanhamento'), /MERGE_FAILURE: \$\{\{ needs\.agent\.outputs\.merge_failure \}\}/)
})

test('a publicação recebe a branch e o pull request da especificação no ambiente', () => {
  const block = job('publish')
  assert.match(block, /SPEC_BRANCH: \$\{\{ needs\.select\.outputs\.spec_branch \}\}/)
  assert.match(block, /SPEC_PULL: \$\{\{ needs\.select\.outputs\.spec_pull \}\}/)
})

test('a abertura do pull request tem id e o fim recebe as notas do que falhou depois do envio', () => {
  const block = job('publish')
  assert.match(stepOf(block, 'Abertura do pull request'), /id: open/)
  assert.match(stepOf(block, 'Fim do acompanhamento'), /DELIVERY_NOTES: \$\{\{ steps\.open\.outputs\.notes \}\}/)
  assert.match(stepOf(block, 'Fim do acompanhamento'), /APPROVAL_RELEASE: \$\{\{ steps\.release\.outputs\.approval \}\}/)
})

test('na M aprovada a conferência conta o pull request de especificação aberto como o da entrega', () => {
  const check = stepOf(job('publish'), 'Conferência final')
  assert.match(check, /if \[ "\$STAGE" = "build" \] && \[ "\$DELIVERED" = "yes" \]; then pulls_for_issue=1; fi/)
})

test('a retirada da aprovação roda só na fase build, quando nada foi entregue nem bloqueado, depois da limpeza', () => {
  const block = job('publish')
  const step = stepOf(block, 'Retirada da aprovação')
  assert.match(step, /id: release/)
  assert.match(step, /if: always\(\) && needs\.select\.outputs\.stage == 'build' && \(steps\.open\.outputs\.delivered != 'yes' \|\| steps\.open\.outputs\.release_approval == 'yes'\)/)
  assert.match(step, /run: node \.github\/issue-agent\/release-approval\.js "\$PR_ISSUE"/)
  assert.match(step, /CHECK_DIR: \$\{\{ runner\.temp \}\}\/issue-check/)
  assert.ok(block.indexOf('name: Limpeza') < block.indexOf('name: Retirada da aprovação'))
  assert.ok(block.indexOf('name: Retirada da aprovação') < block.indexOf('name: Fim do acompanhamento'))
})


test('a limpeza apaga a branch com o nome codificado e a barra preservada', () => {
  const fs = require('node:fs')
  const { spawnSync } = require('node:child_process')
  const step = stepOf(job('publish'), 'Limpeza')
  const script = step
    .slice(step.indexOf('run: |\n') + 'run: |\n'.length)
    .split('\n')
    .map((line) => line.slice(10))
    .join('\n')
  const dir = h.tempDir('limpeza')
  const log = path.join(dir, 'apagadas')
  const gh = [
    '#!/bin/sh',
    'case "$*" in',
    `  *"-X DELETE"*) echo "$4" >> "${log}" ;;`,
    '  *pulls*) echo fix/95-aberta ;;',
    "  *) printf 'main\\nfix/95-aberta\\nfix/95-a#b\\nfix/95-correção\\n' ;;",
    'esac'
  ].join('\n')
  fs.writeFileSync(path.join(dir, 'gh'), gh, { mode: 0o755 })
  fs.writeFileSync(path.join(dir, 'branches-95'), 'main\n')
  const result = spawnSync('bash', ['-eo', 'pipefail', '-c', script], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, CHECK_DIR: dir, PR_ISSUE: '95', GITHUB_REPOSITORY: 'dono/repo' }
  })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['repos/dono/repo/git/refs/heads/fix/95-a%23b', 'repos/dono/repo/git/refs/heads/fix/95-corre%C3%A7%C3%A3o'])
})

test('as instruções recebem o caminho do arquivo do aviso de bloqueio em aberto, o mesmo que a publicação lê', () => {
  const block = job('agent')
  const step = block.slice(block.indexOf('id: prompt'), block.indexOf('id: claude'))
  const { REVIEW_BLOCKED_FILE } = require('../.github/issue-agent/open-pull-request')
  assert.match(step, /- Arquivo do aviso de bloqueio em aberto: %s/)
  assert.ok(step.includes(`"$CONTEXT_DIR/${REVIEW_BLOCKED_FILE}"`))
})

test('o fim do acompanhamento sabe se o pull request já aberto é rascunho', () => {
  assert.match(stepOf(job('publish'), 'Fim do acompanhamento'), /PULL_REQUEST_DRAFT: \$\{\{ steps\.open\.outputs\.pull_request_draft \}\}/)
})

test('todo trabalho com a chave do aplicativo parte da principal', () => {
  for (const file of ['issue-claude-agent.yml', 'issue-size-set.yml']) {
    const workflow = readWorkflow(file)
    const names = [...workflow.slice(workflow.indexOf('\njobs:')).matchAll(/^ {2}([a-z-]+):$/gm)].map((match) => match[1])
    const keyed = names.filter((name) => jobBlock(workflow, name).includes('APP_PRIVATE_KEY'))
    assert.notDeepEqual(keyed, [], file)
    for (const name of keyed) assert.match(jobBlock(workflow, name), /uses: actions\/checkout@v7\n {8}with:\n {10}ref: main\n/, `${file} ${name}`)
  }
})
