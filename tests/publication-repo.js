const path = require('node:path')
const { spawnSync } = require('node:child_process')
const h = require('./helpers')

const IDENTITY = { GIT_AUTHOR_NAME: 'Agente', GIT_AUTHOR_EMAIL: 'agente@exemplo.test', GIT_COMMITTER_NAME: 'Agente', GIT_COMMITTER_EMAIL: 'agente@exemplo.test' }

function git(cwd, ...args) {
  const result = spawnSync('git', ['-c', 'safe.bareRepository=all', ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...IDENTITY, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' } })
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`)
  return result.stdout.trim()
}

function commitFile(cwd, file, content, message) {
  h.write(path.join(cwd, file), content)
  git(cwd, 'add', file)
  git(cwd, 'commit', '-q', '-m', message)
  return git(cwd, 'rev-parse', 'HEAD')
}

function makeRemote() {
  const root = h.tempDir('publicacao')
  const remote = path.join(root, 'remote.git')
  const seed = path.join(root, 'seed')
  git(root, 'init', '-q', '--bare', '-b', 'main', remote)
  git(root, 'clone', '-q', remote, seed)
  git(seed, 'checkout', '-q', '-b', 'main')
  commitFile(seed, 'README.md', 'base\n', 'base')
  git(seed, 'push', '-q', 'origin', 'main')
  const clone = (name) => {
    const dir = path.join(root, name)
    git(root, 'clone', '-q', remote, dir)
    return dir
  }
  return { root, remote, seed, clone }
}

function remoteBranches(remote) {
  return git(remote, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split('\n').filter(Boolean)
}

module.exports = { git, commitFile, makeRemote, remoteBranches }
