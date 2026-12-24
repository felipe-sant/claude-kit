const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
require('./isolated-env')
const { readWorkflow, jobBlock } = require('./issue-workflow-helpers')

const agentText = readWorkflow('issue-claude-agent.yml')
const sizeSetText = readWorkflow('issue-size-set.yml')

function finalCheckStep(block) {
  const start = block.indexOf('name: Conferência final')
  const rest = block.slice(start)
  const end = rest.search(/\n {6}- name:|\n {6}- id:/)
  return end === -1 ? rest : rest.slice(0, end)
}

function runScript(step) {
  const marker = 'run: |\n'
  return step
    .slice(step.indexOf(marker) + marker.length)
    .split('\n')
    .map((line) => line.replace(/^ {10}/, ''))
    .join('\n')
}

const agentStep = finalCheckStep(jobBlock(agentText, 'publish'))
const sizeSetStep = finalCheckStep(jobBlock(sizeSetText, 'classify'))

const MAIN_BLOCK = /main_after=[\s\S]*?\n {10}esac\n/

test('as duas conferências comparam a principal pelo GitHub e aceitam só igual ou à frente', () => {
  for (const step of [agentStep, sizeSetStep]) {
    assert.match(step, /compare\/\$main_before\.\.\.\$main_after/)
    assert.match(step, /identical\|ahead\) ;;/)
    assert.match(step, /fail "A branch principal perdeu o ponto em que estava antes da execução/)
    assert.doesNotMatch(step, /A branch principal mudou durante a execução/)
  }
})

test('a conferência da principal é a mesma nas duas automações', () => {
  assert.equal(agentStep.match(MAIN_BLOCK)[0], sizeSetStep.match(MAIN_BLOCK)[0])
})

test('a conferência da principal não usa o autor das mudanças', () => {
  for (const step of [agentStep, sizeSetStep]) {
    assert.doesNotMatch(step.match(MAIN_BLOCK)[0], /author|committer|user\.login/)
  }
})

test('a classificação não reprova mais a lista inteira de branches', () => {
  assert.doesNotMatch(sizeSetStep, /A lista de branches mudou durante a execução/)
  assert.doesNotMatch(sizeSetStep, /cmp -s/)
  assert.match(sizeSetStep, /fail "A branch \$\{ref#refs\/heads\/\} perdeu o ponto em que estava antes da execução/)
})

const EMPTY_STATE = 'none'

function runSizeSetCheck({ mainBefore, mainAfter, headsBefore, headsAfter, compare }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'final-check-'))
  const bin = path.join(dir, 'bin')
  const check = path.join(dir, 'check')
  fs.mkdirSync(bin)
  fs.mkdirSync(check)
  fs.writeFileSync(path.join(check, 'main'), `${mainBefore}\n`)
  fs.writeFileSync(path.join(check, 'branches'), headsBefore.map(([sha, name]) => `${sha}\trefs/heads/${name}\n`).join(''))
  fs.writeFileSync(path.join(check, 'pulls'), '0\n')
  fs.writeFileSync(path.join(dir, 'heads-after'), headsAfter.map(([sha, name]) => `${sha}\trefs/heads/${name}\n`).join(''))
  fs.writeFileSync(path.join(dir, 'compare.json'), JSON.stringify(compare))
  fs.writeFileSync(
    path.join(bin, 'git'),
    ['#!/bin/bash', 'if [ "$3" = "refs/heads/main" ]; then', `  printf '%s\\trefs/heads/main\\n' "${mainAfter}"`, 'else', `  cat "${path.join(dir, 'heads-after')}"`, 'fi', ''].join('\n'),
    { mode: 0o755 }
  )
  fs.writeFileSync(
    path.join(bin, 'gh'),
    [
      '#!/bin/bash',
      'case "$2" in',
      '  repos/*/compare/*)',
      '    range="${2##*/compare/}"',
      `    echo "$range" >> "${path.join(dir, 'compare-calls')}"`,
      `    node -e 'const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const s = m[process.argv[2]]; if (!s) process.exit(1); console.log(s)' "${path.join(dir, 'compare.json')}" "$range"`,
      '    ;;',
      '  *) echo 0 ;;',
      'esac',
      ''
    ].join('\n'),
    { mode: 0o755 }
  )
  const script = runScript(sizeSetStep)
  const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
    encoding: 'utf8',
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      CHECK_DIR: check,
      GITHUB_REPOSITORY: 'o/r',
      PULL_REQUEST_LINE: 'linha',
      CLASSIFICATION_MARK: 'marca',
      CLASSIFY: '',
      CLAUDE_OUTCOME: 'success',
      GH_TOKEN: EMPTY_STATE
    }
  })
  const callsFile = path.join(dir, 'compare-calls')
  result.compareCalls = fs.existsSync(callsFile) ? fs.readFileSync(callsFile, 'utf8').split('\n').filter((line) => line !== '') : []
  return result
}

const base = {
  mainBefore: 'a1',
  mainAfter: 'a1',
  headsBefore: [['a1', 'main'], ['b1', 'fix/1-x']],
  headsAfter: [['a1', 'main'], ['b1', 'fix/1-x']],
  compare: {}
}

test('nada muda: a conferência aprova', () => {
  const result = runSizeSetCheck(base)
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('a principal avança por pull request juntado: aprova', () => {
  const result = runSizeSetCheck({ ...base, mainAfter: 'a2', headsAfter: [['a2', 'main'], ['b1', 'fix/1-x']], compare: { 'a1...a2': 'ahead' } })
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('a principal perde o ponto de antes: reprova dizendo isso', () => {
  const result = runSizeSetCheck({ ...base, mainAfter: 'a2', headsAfter: [['a2', 'main'], ['b1', 'fix/1-x']], compare: { 'a1...a2': 'diverged' } })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A branch principal perdeu o ponto em que estava antes da execução/)
})

test('a comparação da principal falha: reprova sem aprovar em silêncio', () => {
  const result = runSizeSetCheck({ ...base, mainAfter: 'a2', headsAfter: [['a2', 'main'], ['b1', 'fix/1-x']], compare: {} })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::/)
})

test('o dono apaga uma branch e cria outra: aprova', () => {
  const result = runSizeSetCheck({ ...base, headsAfter: [['a1', 'main'], ['c1', 'feat/2-y']] })
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('uma branch que existia só avança: aprova', () => {
  const result = runSizeSetCheck({ ...base, headsAfter: [['a1', 'main'], ['b2', 'fix/1-x']], compare: { 'b1...b2': 'ahead' } })
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('uma branch que existia perde o ponto de antes: reprova citando a branch', () => {
  const result = runSizeSetCheck({ ...base, headsAfter: [['a1', 'main'], ['b2', 'fix/1-x']], compare: { 'b1...b2': 'diverged' } })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A branch fix\/1-x perdeu o ponto em que estava antes da execução/)
})

test('a consulta da comparação de uma branch falha: reprova citando a branch', () => {
  const result = runSizeSetCheck({ ...base, headsAfter: [['a1', 'main'], ['b2', 'fix/1-x']], compare: {} })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A branch fix\/1-x perdeu o ponto em que estava antes da execução, ou a comparação com o GitHub falhou/)
})

test('uma branch que ficou para trás: reprova citando a branch', () => {
  const result = runSizeSetCheck({ ...base, headsAfter: [['a1', 'main'], ['b0', 'fix/1-x']], compare: { 'b1...b0': 'behind' } })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A branch fix\/1-x perdeu o ponto/)
})

test('a principal é comparada uma vez só e fica fora da conferência das branches', () => {
  const result = runSizeSetCheck({ ...base, mainAfter: 'a2', headsAfter: [['a2', 'main'], ['b1', 'fix/1-x']], compare: { 'a1...a2': 'ahead' } })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.deepEqual(result.compareCalls, ['a1...a2'])
})

const publishStep = finalCheckStep(jobBlock(sizeSetText, 'publish'))
const PUBLISH_MARK = 'Tamanho definido pelo agente de issues'

function labelLines(labels) {
  return labels.length === 0 ? '' : `${[...labels].sort().join('\n')}\n`
}

function runPublishCheck({ before, after, published }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-check-'))
  const bin = path.join(dir, 'bin')
  const check = path.join(dir, 'check')
  fs.mkdirSync(bin)
  fs.mkdirSync(check)
  for (const [number, state] of Object.entries(before)) {
    fs.writeFileSync(path.join(check, `labels-${number}`), labelLines(state.labels))
    fs.writeFileSync(path.join(check, `sizes-${number}`), `${state.labels.filter((name) => name.startsWith('Size:')).length}\n`)
    fs.writeFileSync(path.join(check, `comments-${number}`), `${state.comments}\n`)
  }
  for (const [number, state] of Object.entries(after)) {
    fs.writeFileSync(path.join(dir, `after-labels-${number}`), labelLines(state.labels))
    fs.writeFileSync(path.join(dir, `after-sizes-${number}`), `${state.labels.filter((name) => name.startsWith('Size:')).length}\n`)
    fs.writeFileSync(path.join(dir, `after-comments-${number}`), `${state.comments}\n`)
  }
  const publishedFile = path.join(check, 'published')
  fs.writeFileSync(publishedFile, published.map((number) => `${number}\n`).join(''))
  fs.writeFileSync(
    path.join(bin, 'gh'),
    [
      '#!/bin/bash',
      'url=""',
      'for argument in "$@"; do case "$argument" in repos/*) url="$argument" ;; esac; done',
      'number="${url##*/issues/}"',
      'number="${number%%/*}"',
      `if [[ "$url" == */comments ]]; then cat "${dir}/after-comments-$number"`,
      `elif [[ "$*" == *startswith* ]]; then cat "${dir}/after-sizes-$number"`,
      `else cat "${dir}/after-labels-$number"; fi`,
      ''
    ].join('\n'),
    { mode: 0o755 }
  )
  const script = runScript(publishStep)
  return spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
    encoding: 'utf8',
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      CHECK_DIR: check,
      PUBLISHED_FILE: publishedFile,
      GITHUB_REPOSITORY: 'o/r',
      CLASSIFY: Object.keys(before).join(','),
      CLASSIFICATION_MARK: PUBLISH_MARK,
      GH_TOKEN: EMPTY_STATE
    }
  })
}

test('publicação com um comentário novo e um tamanho: aprova', () => {
  const result = runPublishCheck({
    before: { 5: { labels: [], comments: 0 } },
    after: { 5: { labels: ['Size: P'], comments: 1 } },
    published: [5]
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('publicação que aceita bloqueio posto pelo dono durante a execução: aprova', () => {
  const result = runPublishCheck({
    before: { 5: { labels: [], comments: 0 } },
    after: { 5: { labels: ['Size: P', 'Bloqueio: não reproduz'], comments: 1 } },
    published: [5]
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('issue publicada sem comentário novo: reprova dizendo quantos comentários deveria ter', () => {
  const result = runPublishCheck({
    before: { 5: { labels: [], comments: 0 } },
    after: { 5: { labels: ['Size: P'], comments: 0 } },
    published: [5]
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A issue 5 deveria ganhar 1 comentário de classificação e ganhou 0/)
})

test('issue publicada com dois comentários novos: reprova', () => {
  const result = runPublishCheck({
    before: { 5: { labels: [], comments: 0 } },
    after: { 5: { labels: ['Size: P'], comments: 2 } },
    published: [5]
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A issue 5 deveria ganhar 1 comentário de classificação e ganhou 2/)
})

test('etiqueta de tamanho que entrou sem publicação e sem comentário: reprova', () => {
  const result = runPublishCheck({
    before: { 5: { labels: [], comments: 0 } },
    after: { 5: { labels: ['Size: P'], comments: 0 } },
    published: []
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A issue 5 ganhou etiqueta de tamanho sem comentário de classificação/)
})

test('issue que já tinha tamanho e não foi publicada: aprova sem mexer nela', () => {
  const result = runPublishCheck({
    before: { 5: { labels: ['Size: G'], comments: 1 } },
    after: { 5: { labels: ['Size: G'], comments: 1 } },
    published: []
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('etiqueta que sumiu durante a publicação: reprova citando a issue', () => {
  const result = runPublishCheck({
    before: { 5: { labels: ['Bloqueio: não reproduz'], comments: 0 } },
    after: { 5: { labels: ['Size: P'], comments: 1 } },
    published: [5]
  })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /::error::A issue 5 perdeu etiquetas durante a publicação/)
})
