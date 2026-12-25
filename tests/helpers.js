require('./isolated-env')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')

const repoRoot = path.resolve(__dirname, '..')
const created = []

function tempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`))
  created.push(dir)
  return dir
}

function cleanup() {
  for (const dir of created.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
    fs.rmSync(`${dir}-worktrees`, { recursive: true, force: true })
  }
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function itemPathFor(item) {
  const { group, name, path: sourcePath, files } = item
  if (sourcePath) return sourcePath
  if (group === 'skills') return `skills/${name}`
  if (group === 'settings') return `templates/settings.${name}.json`
  if (group === 'github') return typeof files === 'string' ? `github/${name}.md` : `github/${name}`
  return `${group}/${name}.md`
}

function writeItemSource(core, item, itemPath) {
  const { group, path: sourcePath, files } = item
  if (sourcePath) return
  if (group === 'skills' || (group === 'github' && typeof files !== 'string')) {
    for (const [rel, content] of Object.entries(files)) write(path.join(core, itemPath, rel), content)
  } else if (group === 'settings') {
    write(path.join(core, itemPath), JSON.stringify(files, null, 2))
  } else {
    write(path.join(core, itemPath), files)
  }
}

function makeCore({ items = [], stacks = {}, types, profiles = {}, version = '1.0.0' } = {}) {
  const core = tempDir('core')
  fs.mkdirSync(path.join(core, 'bin'))
  fs.copyFileSync(path.join(repoRoot, 'bin', 'ai-sync.js'), path.join(core, 'bin', 'ai-sync.js'))
  write(path.join(core, 'package.json'), JSON.stringify({ name: 'fixture', version }))

  const catalog = { stacks, ...(types ? { types } : {}), agents: {}, rules: {}, skills: {}, settings: {}, github: {} }
  for (const item of items) {
    const { group, name, applies = ['all'], target, alternatives } = item
    const itemPath = itemPathFor(item)
    catalog[group][name] = {
      path: itemPath,
      applies,
      description: `${name} de teste`,
      ...(target === undefined ? {} : { target }),
      ...(alternatives === undefined ? {} : { alternatives })
    }
    writeItemSource(core, item, itemPath)
  }
  write(path.join(core, 'catalog.json'), JSON.stringify(catalog, null, 2))

  fs.mkdirSync(path.join(core, 'profiles'))
  for (const [name, content] of Object.entries(profiles)) {
    write(path.join(core, 'profiles', `${name}.json`), JSON.stringify(content))
  }
  return core
}

function setContent(core, relative, content) {
  write(path.join(core, relative), content)
}

function removeItem(core, group, name) {
  const file = path.join(core, 'catalog.json')
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'))
  delete catalog[group][name]
  fs.writeFileSync(file, JSON.stringify(catalog, null, 2))
}

function makeTarget(files = {}) {
  const target = tempDir('target')
  for (const [rel, content] of Object.entries(files)) write(path.join(target, rel), content)
  return target
}

let emptyPersonalConfig

function personalConfigDir() {
  if (!emptyPersonalConfig) {
    emptyPersonalConfig = fs.mkdtempSync(path.join(os.tmpdir(), 'config-'))
    process.on('exit', () => fs.rmSync(emptyPersonalConfig, { recursive: true, force: true }))
  }
  return emptyPersonalConfig
}

function run(core, target, ...args) {
  const result = spawnSync('node', [path.join(core, 'bin', 'ai-sync.js'), ...(target ? [target] : []), ...args], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_CONFIG_DIR: personalConfigDir() }
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, output: result.stdout + result.stderr }
}

function read(target, rel) {
  return fs.readFileSync(path.join(target, rel), 'utf8')
}

function exists(target, rel) {
  return fs.existsSync(path.join(target, rel))
}

function snapshot(dir) {
  const hash = crypto.createHash('sha256')
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else hash.update(path.relative(dir, full)).update(fs.readFileSync(full))
    }
  }
  walk(dir)
  return hash.digest('hex')
}

function conversationGraphql(sent, edits = {}) {
  if (sent.query.includes('reviewThreads')) return { data: { repository: { pullRequest: { reviewThreads: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } } } }
  if (sent.query.includes('nodes(ids')) return { data: { nodes: sent.variables.ids.map((id) => edits[id] || { lastEditedAt: null }) } }
  return null
}

module.exports = {
  isRunList: (where) => /\/actions\/workflows\/[^/]+\/runs/.test(where),
  busyQueue: () => ({ workflow_runs: [{ status: 'in_progress', conclusion: null, display_title: 'outro pedido' }] }),
  conversationGraphql, repoRoot, tempDir, cleanup, write, makeCore, setContent, removeItem, makeTarget, run, read, exists, snapshot }
