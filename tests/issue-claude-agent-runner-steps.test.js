const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')
const repo = require('./publication-repo')
const { readWorkflow, jobBlock } = require('./issue-workflow-helpers')

after(h.cleanup)

const agentJob = jobBlock(readWorkflow('issue-claude-agent.yml'), 'agent')

function stepBlock(name) {
  const lines = agentJob.split('\n')
  const start = lines.findIndex((line) => line.trim() === `- name: ${name}`)
  const end = lines.findIndex((line, index) => index > start && /^ {6}- /.test(line))
  return lines.slice(start, end)
}

function scriptOf(name) {
  const block = stepBlock(name)
  const run = block.findIndex((line) => line.trim() === 'run: |')
  return block.slice(run + 1).map((line) => line.slice(10)).join('\n')
}

function automationDirOf(name, runnerTemp) {
  const declared = stepBlock(name).join('\n').match(/AUTOMATION_DIR: \$\{\{ runner\.temp \}\}(\S+)/)[1]
  return `${runnerTemp}${declared}`
}

function runStep(name, cwd, env) {
  return spawnSync('bash', ['-eo', 'pipefail', '-c', scriptOf(name)], { cwd, env: { ...process.env, ...env }, encoding: 'utf8' })
}

function copiedAutomation() {
  const runnerTemp = h.tempDir('runner')
  const result = runStep('Cópia da automação', h.repoRoot, { AUTOMATION_DIR: automationDirOf('Cópia da automação', runnerTemp) })
  assert.equal(result.status, 0, result.stderr)
  return runnerTemp
}

test('os passos que rodam a partir da cópia da automação conseguem carregar os scripts', () => {
  const runnerTemp = copiedAutomation()
  for (const [step, script] of [['Troca para a branch da especificação', 'open-pull-request.js'], ['Relatório da execução', 'execution-report.js'], ['Pacote do trabalho', 'package-work.js']]) {
    const file = path.join(automationDirOf(step, runnerTemp), script)
    assert.ok(fs.existsSync(file), file)
    const loaded = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(file)})`], { cwd: runnerTemp, encoding: 'utf8' })
    assert.equal(loaded.status, 0, loaded.stderr)
  }
})

function packagingRun(stage) {
  const runnerTemp = copiedAutomation()
  const { seed, clone } = repo.makeRemote()
  repo.git(seed, 'switch', '-q', '-c', 'feat/95-algo')
  repo.commitFile(seed, 'especificacao.md', 'texto\n', 'Docs :bulb: [#95] Especificação')
  if (stage === 'build') repo.git(seed, 'push', '-q', 'origin', 'feat/95-algo')
  const workspace = clone('agente')
  if (stage === 'build') repo.git(workspace, 'switch', '-q', 'feat/95-algo')
  else repo.git(workspace, 'switch', '-q', '-c', 'feat/95-algo', 'origin/main')
  repo.commitFile(workspace, 'codigo.txt', 'código\n', 'Feat :sparkles: [#95] Código')
  const directories = { CHECK_DIR: path.join(runnerTemp, 'conferencia'), CONTEXT_DIR: path.join(runnerTemp, 'contexto'), REPORT_DIR: path.join(runnerTemp, 'relatorio'), PACKAGE_DIR: path.join(runnerTemp, 'pacote') }
  h.write(path.join(directories.CHECK_DIR, 'branches-95'), stage === 'build' ? 'feat/95-algo\n' : '')
  h.write(path.join(directories.CONTEXT_DIR, 'pull-request-body.md'), 'descrição\n')
  h.write(path.join(directories.REPORT_DIR, 'report-data.json'), '{}')
  const command = stepBlock('Pacote do trabalho').find((line) => line.trim().startsWith('run: ')).trim().slice('run: '.length)
  const result = spawnSync('bash', ['-eo', 'pipefail', '-c', command], {
    cwd: workspace,
    encoding: 'utf8',
    env: { ...process.env, ...directories, AUTOMATION_DIR: automationDirOf('Pacote do trabalho', runnerTemp), PR_ISSUE: '95', STAGE: stage, SPEC_BRANCH: stage === 'build' ? 'feat/95-algo' : '' }
  })
  return { result, packageDir: directories.PACKAGE_DIR }
}

test('o empacotador roda a partir da pasta copiada, como no workflow, e monta o pacote', () => {
  for (const stage of ['small', 'build']) {
    const { result, packageDir } = packagingRun(stage)
    assert.equal(result.status, 0, `${stage}: ${result.stdout}${result.stderr}`)
    assert.deepEqual(fs.readdirSync(packageDir).sort(), ['branches.json', 'pull-request-body.md', 'report-data.json', 'work.bundle'], stage)
  }
})
