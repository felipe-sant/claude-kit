# Skills de backend: domínio com banco, migração, logs e erros, containers e auditoria de segurança

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/222-skills-backend
> Criada em: 2026-12-23

## Objetivo

Tarefas comuns de backend têm passos fixos e armadilhas conhecidas, mas o kit só ensina a criar um módulo simples de NestJS. Esta tarefa cria cinco skills para que o agente siga sempre o mesmo caminho. As regras do kit dizem o que é obrigatório; as skills dizem em que ordem fazer e como provar.

## Regras

- RN-01: São cinco skills novas, e cada uma cobre os pontos da tabela abaixo. Fonte: issue #222 e comentário do dono.
- RN-02: As skills são instaladas só em projetos NestJS, Laravel e AdonisJS. Fonte: usuário.
- RN-03: Cada skill diz quando usar, o que entrega e o passo a passo, com teste primeiro onde houver código. Fonte: issue #222.
- RN-04: As skills citam as regras do kit pelo nome e não copiam o texto delas. Fonte: usuário.
- RN-05: A skill de migração segue o padrão de mudança de esquema em etapas. Fonte: comentário do dono e issue #224.
- RN-06: A auditoria é somente leitura para os arquivos do projeto, vale só para sistemas do próprio projeto e só relata achado verificado, com caminho concreto de exploração. Pode confirmar achados numa cópia local e descartável, nunca em ambiente real. Fonte: comentário do dono; usuário.
- RN-07: As skills servem às três tecnologias: ferramenta aparece só como exemplo, sem nome de projeto ou empresa, caminho de projeto nem comentário em exemplo. Fonte: usuário (sem nomes e sem comentários); decisão desta especificação (o restante).
- RN-08: Agentes, regras e skills existentes não mudam, com uma exceção: a `nestjs-module` ganha uma linha apontando para a `database-domain`. Fonte: usuário.

| Skill (nome proposto) | O que cobre | Regras em que se apoia |
| --- | --- | --- |
| `schema-migration` | Identificar a etapa da mudança; gerar e conferir a migração; provar em banco descartável; aplicar; conferir no banco que o objeto existe e está válido; dizer a ordem de publicação e como desfazer. Ambiente real só com pedido explícito. | `schema-migration-standard`, `database-access-standard`, `git-standard` (portas e containers do banco descartável) |
| `container-setup` | Imagem da aplicação, etapa de migração e ambiente local com banco que sobe com um comando; prova real de saúde, usuário sem privilégios, desligamento e tamanho; remover só o que criou. | `container-standard`, `git-standard` (portas, Compose e limpeza) |
| `database-domain` | Nesta ordem: contrato, testes de contrato, acesso falso, acesso real, regra de negócio, módulo com rotas, testes de acesso e documentação. Remete à `schema-migration` quando o esquema muda. | `database-access-standard`, `query-standard`, `concurrency-standard`, `api-standard`, `api-contract-standard`, `testing-standard` |
| `log-error-review` | Lista curta do que nunca pode aparecer em log e em resposta de erro; testes que enviam valores marcados (senha, token, documento, endereço do banco) e provam que eles não aparecem na saída. | `observability-standard`, `api-standard`, `database-access-standard`, `security-standard` |
| `backend-security-audit` | Acesso por rota e por dono, entrada e injeção, segredos (sem exibir o valor), envio de arquivo, chamadas a endereços informados pelo usuário e dependências com falhas conhecidas. | `security-standard`, `http-security-standard`, `query-standard`, `testing-standard` |

## Decisões desta especificação

- **Local**: na pasta de skills gerais, registradas só para as três tecnologias, como já é feito com as regras de backend. O sincronizador aceita a lista e entrega a skill uma única vez.
- **Perfis**: não mudam. As regras de banco também não estão neles, e quem escolhe um perfil à mão, mesmo o `backend`, não recebe nem elas nem estas skills (D-7).
- **`nestjs-module`**: ganha uma linha que aponta para a `database-domain` e continua sendo o caminho para módulo sem banco. A `database-domain` cobre o domínio com banco e, em NestJS, remete a ela na etapa do módulo, se instalada.
- **`code-review` e `non-functional-check`**: a primeira revisa uma mudança e a segunda confere os requisitos do projeto. A `backend-security-audit` examina o sistema ou uma área dele, a pedido, e a descrição deixa isso claro. Nada do #233 é alterado nem copiado.
- **Tamanho**: até 60 linhas por skill. Hoje não há limite geral nos testes, só para a skill de Playwright; adotamos o mesmo teto.

## Critérios de aceite

- CA-01: QUANDO um projeto NestJS, Laravel ou AdonisJS é sincronizado ENTÃO o sistema DEVE instalar as cinco skills, uma única vez mesmo com duas dessas tecnologias juntas (RN-01, RN-02).
- CA-02: QUANDO o projeto é só de frontend, não tem tecnologia reconhecida ou usa qualquer perfil escolhido à mão ENTÃO o sistema NÃO DEVE instalar nenhuma das cinco (RN-02).
- CA-03: QUANDO alguém lê uma skill nova ENTÃO ela DEVE trazer quando usar, o que entrega, passos numerados e o aviso de que a convenção do projeto vence, em até 60 linhas (RN-03).
- CA-04: QUANDO uma skill leva a escrever código ENTÃO ela DEVE mandar escrever o teste e vê-lo falhar antes de implementar (RN-03).
- CA-05: QUANDO uma skill cita uma regra ou outra skill do kit ENTÃO ela DEVE existir no catálogo, e cada skill DEVE citar as regras da tabela (RN-04).
- CA-06: QUANDO a `database-domain` é seguida ENTÃO ela DEVE levar pelas etapas da tabela, na ordem, com a mesma bateria de testes rodando contra o acesso falso e o real (RN-01).
- CA-07: QUANDO a `schema-migration` é seguida ENTÃO ela DEVE exigir a etapa, a conferência no banco e como desfazer (ou que não dá), e NÃO DEVE aplicar em ambiente real sem pedido explícito (RN-05).
- CA-08: QUANDO a `log-error-review` é seguida ENTÃO ela DEVE escrever o teste e relatar, corrigindo só se quem chamou pedir, e DEVE listar o que nunca pode aparecer e dizer como provar cada item por teste, em sucesso, erro do cliente e erro inesperado (RN-01).
- CA-09: QUANDO a `container-setup` é seguida ENTÃO ela DEVE exigir a prova com o container rodando, e DEVE mandar relatar como não verificado o que não puder ser rodado (RN-01).
- CA-10: QUANDO a `backend-security-audit` encontra uma suspeita ENTÃO ela DEVE tentar refutá-la antes de relatar, e cada achado DEVE trazer local, quem explora, passos, impacto, evidência e correção sugerida; suspeita não confirmada NÃO DEVE aparecer como achado (RN-06).
- CA-11: QUANDO a auditoria é pedida para um sistema de terceiros, para um ambiente real, ou exigiria alterar arquivos do projeto ENTÃO a skill DEVE mandar parar e avisar. Criar dados de teste e fazer requisições numa cópia local e descartável do projeto é permitido para confirmar um achado (RN-06).
- CA-12: QUANDO se lê uma skill nova ENTÃO ela NÃO DEVE ter nome de projeto ou empresa, caminho de projeto nem comentário em exemplo (RN-07).
- CA-13: QUANDO a tarefa termina ENTÃO agentes, regras, perfis e skills existentes DEVEM estar iguais, salvo a linha nova na `nestjs-module`, e o README e a nota de mudança (minor) DEVEM citar as cinco skills; o README DEVE citar também a regra de containers, que já existe no kit e falta nele (RN-08; pedido da orchestrator).

## Critérios de sucesso

As cinco skills chegam só aos projetos de backend, passam em todas as checagens do kit e atendem à issue #222, que o pull request fecha.

## Fora do escopo

- Fazer os agentes citarem as skills: fica para a #223.
- Mudar regras ou o fluxo de revisão (#228, pull request #233).
- Atualizar a wiki, que fica em outro repositório.

## Plano de execução

- Fase 1 (sequencial): T1 → T2. Usa só regras que já estão na main.
- Fase 2 (sequencial): T3 → T4 → T5. Começa depois de o pull request #238 (regras de API, contrato, logs e segurança HTTP) ser mesclado e a main ser trazida para a branch.
- Fase 3 (paralelo): T6 [P], T7 [P].
- T1 a T5 mexem no catálogo e no mesmo arquivo de testes: a próxima só começa depois do commit da anterior.
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint`, `npm test`, `node bin/ai-sync.js --check` sem aviso e `npm run sync` seguido de `git status --short` sem mudança. O projeto não tem typecheck, build nem formatador.

## Tarefas

Comum a T1 até T5:

- Onde: `skills/<nome>/SKILL.md`, `catalog.json`, `tests/standards.test.js` (`stackSkills` das três stacks e a lista do teste "React e NestJS") e `tests/backend-skills.test.js` (criado na T1).
- Registro: `applies` com `["nestjs", "laravel", "adonisjs"]` nas cinco.
- Limites já cobrados: `name` igual ao nome da pasta e `description` em uma linha, com até 1024 caracteres (`lint/content.js`); "Use quando" ou "Use para" na `description` e `Entrega:` no corpo (`tests/standards.test.js`).
- Dev: Dev Doc 2, inclusive testes e catálogo (autorizado pelo usuário).
- Reaproveita: o formato de `stacks/playwright/skills/playwright-e2e/SKILL.md` e os testes dela; o `applies` de `container-standard`; `conventionSentence` de `tests/standards.test.js`.
- Teste: unitário. Primeiro falham a instalação por stack e o teste de conteúdo com o nome novo; depois a skill é escrita.
- Gate: `node --test tests/standards.test.js tests/backend-skills.test.js`, `npm run lint` e `node bin/ai-sync.js --check` sem aviso.
- Modelo: padrao.

### T1: Skill de migração e testes comuns

- O quê: criar `schema-migration` e o arquivo de testes com as checagens que valem para todas (instalação, ausência em frontend e perfis, tamanho, citações existentes, texto neutro).
- Depende de: nada
- Atende: RN-01 a RN-05, RN-07; CA-01 a CA-05, CA-07, CA-12
- Pronto quando: a skill é instalada só nas três stacks, cobre a sua linha da tabela e o gate passa.
- Status: feita (commit 5abb64e; vermelho antes: 14 falhas de 99, entre elas instalação por stack e conteúdo da skill; depois, npm test com 982 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; ajustes da revisão em 8f8016b e ce26f97; aprovada pelo reviewer, sem achado em aberto)

### T2: Skill de containers

- O quê: criar `container-setup`.
- Depende de: T1 (commit)
- Atende: RN-01 a RN-04, RN-07; CA-01 a CA-05, CA-09, CA-12
- Pronto quando: a skill cobre a sua linha da tabela e o gate passa.
- Status: feita (commit 71c8ed5; vermelho antes: 14 falhas de 104, entre elas instalação por stack e conteúdo da skill; depois, npm test com 982 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; ajuste da revisão em fa656b5; aprovada pelo reviewer, sem achado em aberto)

### T3: Skill de domínio com banco

- O quê: criar `database-domain`, com a remissão à `nestjs-module` e à `schema-migration`, e acrescentar à `nestjs-module` uma linha que aponta para ela.
- Onde (além do comum): `stacks/nestjs/skills/nestjs-module/SKILL.md`.
- Depende de: T2 (commit) e pull request #238 mesclado
- Atende: RN-01 a RN-04, RN-07; CA-01 a CA-06, CA-12
- Pronto quando: as etapas estão na ordem da tabela, a `nestjs-module` aponta para a skill nova e o gate passa.
- Status: feita (commit 508683f; vermelho antes: 16 falhas de 111; ao fim da entrega, npm test com 999 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; aprovada pelo reviewer, sem achado em aberto)

### T4: Skill de revisão de logs e erros

- O quê: criar `log-error-review`.
- Depende de: T3 (commit)
- Atende: RN-01 a RN-04, RN-07; CA-01 a CA-05, CA-08, CA-12
- Pronto quando: cada item da lista tem como provar por teste e o gate passa.
- Status: feita (commit ae7ec4c; vermelho antes: 14 falhas de 116; ao fim da entrega, npm test com 999 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; aprovada pelo reviewer, sem achado em aberto)

### T5: Skill de auditoria de segurança

- O quê: criar `backend-security-audit`.
- Depende de: T4 (commit)
- Atende: RN-01 a RN-04, RN-06, RN-07; CA-01 a CA-03, CA-05, CA-10 a CA-12
- Pronto quando: as seis áreas, a verificação e o formato do achado estão na skill e o gate passa.
- Status: feita (commit d7a887f; vermelho antes: 14 falhas de 121; ao fim da entrega, npm test com 999 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; aprovada pelo reviewer, sem achado em aberto)

### T6: README e guia do repositório [P]

- O quê: citar as cinco skills e onde são instaladas, em parágrafo próprio; citar a `container-standard` no parágrafo das regras de backend, ajustando a contagem de "quatro regras"; e corrigir no guia a descrição da pasta de skills, que hoje diz valer para qualquer projeto.
- Onde: `README.md` e a linha `skills/` de `.claude/CLAUDE.md` (escrito à mão; o #233 também o altera).
- Dev: Dev Doc 2
- Depende de: T5
- Reaproveita: o parágrafo das regras de banco. Não mexer nas frases dos perfis nem em "nove regras gerais", conferidas por `tests/team.test.js`.
- Atende: CA-13
- Pronto quando: os cinco nomes e a `container-standard` aparecem no README, a contagem bate com as regras citadas e o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit c474638; ao fim da entrega, npm test com 999 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; aprovada pelo reviewer, sem achado em aberto)

### T7: Nota de mudança [P]

- O quê: criar a nota minor, em português simples, citando as cinco skills.
- Onde: `.changeset/feat-222-skills-backend.md`.
- Dev: Dev Doc 2
- Depende de: T5
- Reaproveita: o formato de `.changeset/feat-218-padroes-de-banco-e-concorrencia.md`.
- Atende: CA-13
- Pronto quando: a nota existe com tipo minor e o gate passa.
- Teste: nenhum.
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit 27cb5e4; ao fim da entrega, npm test com 999 passando e 0 falhando, lint ok, check sem aviso e sync sem mudança; projeto sem typecheck; aprovada pelo reviewer, sem achado em aberto)

## Dúvidas

Nenhuma em aberto. Respondidas pelo usuário:

- D-1: os cinco nomes ficam como estão.
- D-2: a `log-error-review` escreve o teste e relata; corrige só se quem chamou pedir.
- D-3: a auditoria pode confirmar achados numa cópia local e descartável, com dados de teste, sem alterar arquivos do projeto e nunca em ambiente real.
- D-4: a fase 2 espera a mesclagem do #238.
- D-5: o Dev Doc 2 faz tudo, inclusive os testes e o catálogo.
- D-6: a `nestjs-module` ganha uma linha que aponta para a `database-domain`.
- D-7: os perfis escolhidos à mão continuam sem as skills de backend.
