const { test, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const h = require('./helpers')

afterEach(h.cleanup)

const TYPES = {
  app: { description: 'Aplicação.', default: true },
  package: { description: 'Pacote publicado.', detect: { publishable: true } },
  service: { description: 'Serviço.' }
}

function checkCore({ types = TYPES, stacks = {}, items = [] } = {}) {
  return h.makeCore({ types, stacks, items })
}

const check = (core) => h.run(core, null, '--check')

test('a checagem do catálogo aceita um item com applies de tipo', () => {
  const core = checkCore({
    items: [
      { group: 'agents', name: 'publisher', applies: ['package'], files: 'a\n' },
      { group: 'rules', name: 'package-standard', applies: ['package'], files: '# P\n' },
      { group: 'skills', name: 'release', applies: ['package', 'service'], files: { 'SKILL.md': 's\n' } }
    ]
  })

  const result = check(core)

  assert.equal(result.status, 0, result.output)
})

test('a checagem do catálogo sem a lista de tipos continua passando', () => {
  const result = check(checkCore({ types: null }))

  assert.equal(result.status, 0, result.output)
})

const INVALID_CATALOGS = [
  ['sem tipo padrão', { types: { app: { description: 'A.' } } }, /exatamente um tipo padrão/],
  ['com dois tipos padrão', { types: { app: { description: 'A.', default: true }, service: { description: 'S.', default: true } } }, /exatamente um tipo padrão/],
  ['com tipo sem descrição', { types: { app: { default: true } } }, /types\/app: falta "description"/],
  ['com detect de chave desconhecida', { types: { app: { description: 'A.', default: true, detect: { private: true } } } }, /types\/app: chave desconhecida em "detect": private/],
  ['com tipo de mesmo nome de uma stack', { stacks: { app: { description: 'Stack.' } } }, /types\/app: já existe uma stack com esse nome/],
  ['com applies que não é stack nem tipo', { items: [{ group: 'rules', name: 'r', applies: ['library'], files: '# R\n' }] }, /rules\/r: "library" não está em "stacks" nem em "types"/],
  ['com modelo de configuração ligado a um tipo', { items: [{ group: 'settings', name: 's', applies: ['package'], files: {} }] }, /settings\/s: só agentes, regras e skills podem ser ligados a um tipo \("package"\)/],
  ['com arquivo do GitHub ligado a um tipo', { items: [{ group: 'github', name: 'g', applies: ['package'], target: '.github/g.md', files: 'g\n' }] }, /github\/g: só agentes, regras e skills podem ser ligados a um tipo \("package"\)/]
]

for (const [situation, overrides, message] of INVALID_CATALOGS) {
  test(`a checagem do catálogo falha ${situation}`, () => {
    const result = check(checkCore(overrides))

    assert.equal(result.status, 1, result.output)
    assert.match(result.output, message)
  })
}

test('a checagem do catálogo falha com gancho ligado a um tipo', () => {
  const core = checkCore()
  h.setContent(core, 'hooks/g.cjs', 'x\n')
  const catalog = JSON.parse(h.read(core, 'catalog.json'))
  catalog.hooks = { g: { path: 'hooks/g.cjs', applies: ['package'], description: 'g' } }
  h.setContent(core, 'catalog.json', JSON.stringify(catalog))

  const result = check(core)

  assert.equal(result.status, 1, result.output)
  assert.match(result.output, /hooks\/g: só agentes, regras e skills podem ser ligados a um tipo/)
})
