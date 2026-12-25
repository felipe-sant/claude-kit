const path = require('node:path')

const RUN_TESTS_GLOB = 'tests/**/*.test.js'

const CHECK_CONFIG = /(^|\/)(\.npmrc|\.oxlintrc[^/]*|oxlint\.config\.[cm]?[jt]s|package-lock\.json|npm-shrinkwrap\.json|\.gitignore|\.eslintignore)$|^lint\/|^\.github\/actionlint\.ya?ml$|(^|\/)\.gitattributes$|^\.changeset\/config\.json$/
const MANIFEST_NAME = 'package.json'
const MANIFEST_SECTIONS = ['scripts', 'dependencies', 'devDependencies', 'optionalDependencies', 'overrides', 'engines']
const MANIFEST_VALUES = ['type']

const isRunTest = (file) => path.matchesGlob(file, RUN_TESTS_GLOB)

const isCheckConfig = (file) => CHECK_CONFIG.test(file)

const isManifest = (file) => path.posix.basename(file) === MANIFEST_NAME

const entriesOf = (manifest) => new Map([
  ...MANIFEST_SECTIONS.flatMap((section) => Object.entries(manifest[section] || {}).map(([name, value]) => [`${section}.${name}`, JSON.stringify(value)])),
  ...MANIFEST_VALUES.map((name) => [name, JSON.stringify(manifest[name])])
])

module.exports = { RUN_TESTS_GLOB, isRunTest, isCheckConfig, isManifest, entriesOf }
