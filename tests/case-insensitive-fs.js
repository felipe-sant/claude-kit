const fs = require('node:fs')
const path = require('node:path')

const readdir = fs.readdirSync

function namesIn(dir) {
  try {
    return readdir(dir)
  } catch {
    return []
  }
}

function storedPath(file) {
  if (typeof file !== 'string') return file
  const absolute = path.resolve(file)
  let current = path.parse(absolute).root
  for (const segment of absolute.slice(current.length).split(path.sep)) {
    const names = namesIn(current)
    const found = names.includes(segment) ? segment : names.find((name) => name.toLowerCase() === segment.toLowerCase())
    current = path.join(current, found || segment)
  }
  return current
}

for (const name of ['existsSync', 'statSync', 'lstatSync', 'readFileSync', 'writeFileSync', 'mkdirSync', 'rmSync', 'rmdirSync', 'realpathSync', 'readdirSync']) {
  const original = fs[name]
  fs[name] = (file, ...rest) => original(storedPath(file), ...rest)
}

const copyFile = fs.copyFileSync
fs.copyFileSync = (from, to, ...rest) => copyFile(storedPath(from), storedPath(to), ...rest)
