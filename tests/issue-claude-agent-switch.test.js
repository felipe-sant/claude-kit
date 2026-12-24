const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')
const repo = require('./publication-repo')
const { readWorkflow, jobBlock } = require('./issue-workflow-helpers')

after(h.cleanup)

const SPEC_BRANCH = 'feat/95-algo'
const CLEAN_ENV = { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' }

function switchScript() {
  const block = jobBlock(readWorkflow('issue-claude-agent.yml'), 'agent')
  const start = block.indexOf('- name: Troca para a branch da especificação')
  const runAt = block.indexOf('run: |', start)
  const next = block.indexOf('\n      - ', runAt)
  return block
    .slice(runAt + 'run: |'.length, next === -1 ? undefined : next)
    .split('\n')
    .map((line) => line.replace(/^ {10}/, ''))
    .join('\n')
}

function scenario({ conflict = false, generated = false, specBranch = SPEC_BRANCH, remoteBranch = SPEC_BRANCH } = {}) {
  const { root, remote, seed, clone } = repo.makeRemote()
  const lock = '.claude/claude-kit.lock.json'
  if (generated) {
    const regenerate = `node -e "require('fs').writeFileSync('${lock}', require('fs').readdirSync('.').filter((name) => name.endsWith('.txt')).join(' '))"`
    repo.commitFile(seed, 'package.json', JSON.stringify({ name: 'x', version: '1.0.0', scripts: { sync: regenerate } }), 'Build :rocket: sync')
    repo.commitFile(seed, lock, 'base\n', 'Chore :see_no_evil: gerado')
    repo.git(seed, 'push', '-q', 'origin', 'main')
  }
  repo.git(seed, 'switch', '-q', '-c', remoteBranch)
  if (generated) repo.commitFile(seed, lock, 'branch\n', 'Chore :see_no_evil: gerado da branch')
  repo.commitFile(seed, 'codigo.txt', 'da branch\n', 'Feat :sparkles: [#95] Código da branch')
  repo.git(seed, 'push', '-q', 'origin', remoteBranch)
  repo.git(seed, 'switch', '-q', 'main')
  repo.commitFile(seed, conflict ? 'codigo.txt' : 'outro.txt', conflict ? 'da principal\n' : 'outro\n', 'Docs :bulb: principal avançou')
  if (generated) repo.commitFile(seed, lock, 'principal\n', 'Chore :see_no_evil: gerado da principal')
  repo.git(seed, 'push', '-q', 'origin', 'main')
  const workspace = clone('runner')
  const checkDir = path.join(root, 'conferencia')
  const output = path.join(root, 'saida')
  fs.mkdirSync(checkDir)
  fs.writeFileSync(output, '')
  const result = spawnSync('bash', ['-e', '-c', switchScript()], {
    cwd: workspace,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...CLEAN_ENV, AUTOMATION_DIR: path.join(h.repoRoot, '.github', 'issue-agent'), PR_ISSUE: '95', SPEC_BRANCH: specBranch, CHECK_DIR: checkDir, GITHUB_OUTPUT: output }
  })
  return { root, remote, workspace, checkDir, result, output: () => fs.readFileSync(output, 'utf8') }
}

test('a M aprovada troca para a branch da especificação e junta a principal com o commit de junção', () => {
  const context = scenario()
  assert.equal(context.result.status, 0, context.result.stdout + context.result.stderr)
  assert.equal(repo.git(context.workspace, 'rev-parse', '--abbrev-ref', 'HEAD'), SPEC_BRANCH)
  assert.ok(fs.existsSync(path.join(context.workspace, 'outro.txt')))
  const head = repo.git(context.workspace, 'rev-parse', 'HEAD')
  assert.equal(fs.readFileSync(path.join(context.checkDir, 'merged-head'), 'utf8').trim(), head)
})

test('se a junção com a principal dá conflito, a execução para com o motivo e não deixa a junção pela metade', () => {
  const context = scenario({ conflict: true })
  assert.notEqual(context.result.status, 0)
  assert.match(context.output(), /merge_failure=A branch da especificação não pôde ser juntada com a principal/)
  assert.equal(repo.git(context.workspace, 'status', '--porcelain'), '')
  assert.equal(fs.existsSync(path.join(context.checkDir, 'merged-head')), false)
})

test('conflito só em arquivo gerado é refeito e a retomada segue', () => {
  const context = scenario({ generated: true })
  assert.equal(context.result.status, 0, context.result.stdout + context.result.stderr)
  assert.equal(fs.readFileSync(path.join(context.workspace, '.claude', 'claude-kit.lock.json'), 'utf8'), 'codigo.txt outro.txt')
  assert.equal(repo.git(context.workspace, 'status', '--porcelain'), '')
  const head = repo.git(context.workspace, 'rev-parse', 'HEAD')
  assert.equal(fs.readFileSync(path.join(context.checkDir, 'merged-head'), 'utf8').trim(), head)
})

test('o conflito que sobra indica como chamar o Jerry, sem marcar ninguém, e a cópia da automação leva o que o preparo usa', () => {
  const context = scenario({ conflict: true })
  assert.match(context.output(), /marque o Jerry e peça para atualizar a branch, ou resolva o conflito à mão/)
  assert.doesNotMatch(context.output(), /@/)
  assert.match(jobBlock(readWorkflow('issue-claude-agent.yml'), 'agent'), /cp -R \.githooks "\$AUTOMATION_DIR\/\.\.\/\.\.\/"/)
})

test('um nome de branch fora do padrão da issue para antes de qualquer comando e não executa nada', () => {
  const context = scenario({ specBranch: 'feat/95-x;touch pwned' })
  assert.notEqual(context.result.status, 0)
  assert.match(context.result.stdout + context.result.stderr, /não segue o padrão da issue 95/)
  assert.equal(fs.existsSync(path.join(context.workspace, 'pwned')), false)
  assert.equal(fs.existsSync(path.join(context.checkDir, 'merged-head')), false)
})

test('a troca para a branch da especificação aceita nome com acento', () => {
  const branch = 'feat/95-ação-rápida'
  const context = scenario({ specBranch: branch, remoteBranch: branch })
  assert.equal(context.result.status, 0, context.result.stdout + context.result.stderr)
  assert.equal(repo.git(context.workspace, 'rev-parse', '--abbrev-ref', 'HEAD'), branch)
})

test('a recusa do nome da branch deixa o motivo gravado para o comentário da issue', () => {
  for (const specBranch of ['feat/95-a$b', 'feat/96-outra-issue', 'wip/95-algo']) {
    const context = scenario({ specBranch })
    assert.equal(context.result.status, 1, specBranch)
    assert.match(context.output(), /^merge_failure=A branch da especificação não segue o padrão da issue 95/m, specBranch)
  }
})

test('com a branch da especificação apagada, a execução para e diz que não há o que retomar', () => {
  const context = scenario({ specBranch: 'feat/95-sumiu' })
  assert.notEqual(context.result.status, 0)
  assert.match(context.output(), /merge_failure=A branch feat\/95-sumiu não existe mais no GitHub: não há o que retomar/)
  assert.match(context.output(), /resume_end=gone/)
})

test('a publicação recebe o estado do pull request e o motivo do fim da retomada', () => {
  const workflow = readWorkflow('issue-claude-agent.yml')
  const publish = jobBlock(workflow, 'publish')
  const stepBlock = (name) => publish.slice(publish.indexOf(`- name: ${name}`)).split('\n      - ')[0]
  const check = stepBlock('Estado do pull request da especificação')
  assert.ok(check.includes('id: spec-state'))
  assert.ok(check.includes("if: always() && needs.select.outputs.stage == 'build' && steps.open.outcome == 'skipped'"))
  assert.ok(check.includes('GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}'))
  assert.doesNotMatch(check, /PUSH_TOKEN|PR_OPEN_TOKEN|APP_PRIVATE_KEY/)
  assert.ok(check.includes('run: node .github/issue-agent/open-pull-request.js --spec-pull-state "$PR_ISSUE"'))
  assert.ok(stepBlock('Fim do acompanhamento').includes('SPEC_PULL_STATE: ${{ steps.open.outputs.spec_pull_state || steps.spec-state.outputs.spec_pull_state }}'))
  assert.ok(stepBlock('Resultado do agente').includes('SPEC_PULL_STATE: ${{ steps.open.outputs.spec_pull_state || steps.spec-state.outputs.spec_pull_state }}'))
  assert.ok(stepBlock('Resultado do agente').includes('RESUME_END: ${{ needs.agent.outputs.resume_end }}'))
  assert.ok(publish.indexOf('- name: Estado do pull request da especificação') < publish.indexOf('- name: Resultado do agente'))
  assert.ok(stepBlock('Fim do acompanhamento').includes('RESUME_END: ${{ steps.open.outputs.resume_end || needs.agent.outputs.resume_end }}'))
  assert.ok(jobBlock(workflow, 'agent').includes('resume_end: ${{ steps.merge.outputs.resume_end }}'))
})
