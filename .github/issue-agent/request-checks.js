const path = require('node:path')

const RUN_TESTS_GLOB = 'tests/**/*.test.js'

const isRunTest = (file) => path.matchesGlob(file, RUN_TESTS_GLOB)

module.exports = { RUN_TESTS_GLOB, isRunTest }
