const ALLOWED_VARIABLES = new Set([
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ',
  'TMPDIR', 'TMP', 'TEMP',
  'SystemRoot', 'ComSpec', 'PATHEXT', 'USERPROFILE',
  'NODE_TEST_CONTEXT', 'NODE_V8_COVERAGE', 'NODE_COMPILE_CACHE', 'NODE_DISABLE_COMPILE_CACHE'
])

for (const name of Object.keys(process.env)) {
  if (!ALLOWED_VARIABLES.has(name)) delete process.env[name]
}
