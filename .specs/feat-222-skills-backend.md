# Skills de backend: domínio com banco, migração, logs e erros, containers e auditoria de segurança

> Status: em-revisao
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
- RN-06: A auditoria é somente leitura, vale só para sistemas do próprio projeto e só relata achado verificado, com caminho concreto de exploração. Fonte: comentário do dono.
- RN-07: As skills servem às três tecnologias: ferramenta aparece só como exemplo, sem nome de projeto ou empresa, caminho de projeto nem comentário em exemplo. Fonte: usuário (sem nomes e sem comentários); decisão desta especificação (o restante).
- RN-08: Agentes, regras e skills existentes não mudam. Fonte: usuário (agentes, regras e revisão); restrição proposta por esta especificação, ainda não confirmada (demais skills). A `nestjs-module` depende da D-6.

| Skill (nome proposto) | O que cobre | Regras em que se apoia |
| --- | --- | --- |
| `schema-migration` | Identificar a etapa da mudança; gerar e conferir a migração; provar em banco descartável; aplicar; conferir no banco que o objeto existe e está válido; dizer a ordem de publicação e como desfazer. Ambiente real só com pedido explícito. | `schema-migration-standard`, `database-access-standard`, `git-standard` (portas e containers do banco descartável) |
| `container-setup` | Imagem da aplicação, etapa de migração e ambiente local com banco que sobe com um comando; prova real de saúde, usuário sem privilégios, desligamento e tamanho; remover só o que criou. | `container-standard`, `git-standard` (portas, Compose e limpeza) |
| `database-domain` | Nesta ordem: contrato, testes de contrato, acesso falso, acesso real, regra de negócio, módulo com rotas, testes de acesso e documentação. Remete à `schema-migration` quando o esquema muda. | `database-access-standard`, `query-standard`, `concurrency-standard`, `api-standard`, `api-contract-standard`, `testing-standard` |
| `log-error-review` | Lista curta do que nunca pode aparecer em log e em resposta de erro; testes que enviam valores marcados (senha, token, documento, endereço do banco) e provam que eles não aparecem na saída. | `observability-standard`, `api-standard`, `database-access-standard`, `security-standard` |
| `backend-security-audit` | Acesso por rota e por dono, entrada e injeção, segredos (sem exibir o valor), envio de arquivo, chamadas a endereços informados pelo usuário e dependências com falhas conhecidas. | `security-standard`, `http-security-standard`, `query-standard`, `testing-standard` |

## Decisões desta especificação

- **Local**: na pasta de skills gerais, registradas só para as três tecnologias, como já é feito com as regras de backend. O sincronizador aceita a lista e entrega a skill uma única vez.
- **Perfis**: não mudam. As regras de banco também não estão neles, e quem escolhe um perfil à mão, mesmo o `backend`, não recebe nem elas nem estas skills (ver D-7).
- **`nestjs-module`**: continua sendo o caminho para módulo sem banco. A `database-domain` cobre o domínio com banco e, em NestJS, remete a ela na etapa do módulo, se instalada.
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
- CA-08: QUANDO a `log-error-review` é seguida ENTÃO ela DEVE listar o que nunca pode aparecer e dizer como provar cada item por teste, em sucesso, erro do cliente e erro inesperado (RN-01).
- CA-09: QUANDO a `container-setup` é seguida ENTÃO ela DEVE exigir a prova com o container rodando, e DEVE mandar relatar como não verificado o que não puder ser rodado (RN-01).
- CA-10: QUANDO a `backend-security-audit` encontra uma suspeita ENTÃO ela DEVE tentar refutá-la antes de relatar, e cada achado DEVE trazer local, quem explora, passos, impacto, evidência e correção sugerida; suspeita não confirmada NÃO DEVE aparecer como achado (RN-06).
- CA-11: QUANDO a auditoria é pedida para um sistema de terceiros, ou exigiria alterar arquivos ou dados ENTÃO a skill DEVE mandar parar e avisar (RN-06).
- CA-12: QUANDO se lê uma skill nova ENTÃO ela NÃO DEVE ter nome de projeto ou empresa, caminho de projeto nem comentário em exemplo (RN-07).
- CA-13: QUANDO a tarefa termina ENTÃO agentes, regras, perfis e skills existentes DEVEM estar iguais, salvo o que a D-6 e a D-7 autorizarem, e o README e a nota de mudança (minor) DEVEM citar as cinco skills; o README DEVE citar também a regra de containers, que já existe no kit e falta nele (RN-08; pedido da orchestrator).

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
- Dev: a definir na D-5 (o Dev Doc escreve o texto das skills; falta decidir quem altera os testes e o catálogo).
- Reaproveita: o formato de `stacks/playwright/skills/playwright-e2e/SKILL.md` e os testes dela; o `applies` de `container-standard`; `conventionSentence` de `tests/standards.test.js`.
- Teste: unitário. Primeiro falham a instalação por stack e o teste de conteúdo com o nome novo; depois a skill é escrita.
- Gate: `node --test tests/standards.test.js tests/backend-skills.test.js`, `npm run lint` e `node bin/ai-sync.js --check` sem aviso.
- Modelo: padrao.

### T1: Skill de migração e testes comuns

- O quê: criar `schema-migration` e o arquivo de testes com as checagens que valem para todas (instalação, ausência em frontend e perfis, tamanho, citações existentes, texto neutro).
- Depende de: respostas da D-1 e da D-5
- Atende: RN-01 a RN-05, RN-07; CA-01 a CA-05, CA-07, CA-12
- Pronto quando: a skill é instalada só nas três stacks, cobre a sua linha da tabela e o gate passa.
- Status: pendente

### T2: Skill de containers

- O quê: criar `container-setup`.
- Depende de: T1 (commit)
- Atende: RN-01 a RN-04, RN-07; CA-01 a CA-05, CA-09, CA-12
- Pronto quando: a skill cobre a sua linha da tabela e o gate passa.
- Status: pendente

### T3: Skill de domínio com banco

- O quê: criar `database-domain`, com a remissão à `nestjs-module` e à `schema-migration`.
- Depende de: T2 (commit), pull request #238 mesclado e resposta da D-6
- Atende: RN-01 a RN-04, RN-07; CA-01 a CA-06, CA-12
- Pronto quando: as etapas estão na ordem da tabela e o gate passa.
- Status: pendente

### T4: Skill de revisão de logs e erros

- O quê: criar `log-error-review`.
- Depende de: T3 (commit) e resposta da D-2
- Atende: RN-01 a RN-04, RN-07; CA-01 a CA-05, CA-08, CA-12
- Pronto quando: cada item da lista tem como provar por teste e o gate passa.
- Status: pendente

### T5: Skill de auditoria de segurança

- O quê: criar `backend-security-audit`.
- Depende de: T4 (commit) e resposta da D-3
- Atende: RN-01 a RN-04, RN-06, RN-07; CA-01 a CA-03, CA-05, CA-10 a CA-12
- Pronto quando: as seis áreas, a verificação e o formato do achado estão na skill e o gate passa.
- Status: pendente

### T6: README e guia do repositório [P]

- O quê: citar as cinco skills e onde são instaladas, em parágrafo próprio; citar a `container-standard` no parágrafo das regras de backend, ajustando a contagem de "quatro regras"; e corrigir no guia a descrição da pasta de skills, que hoje diz valer para qualquer projeto.
- Onde: `README.md` e a linha `skills/` de `.claude/CLAUDE.md` (escrito à mão; o #233 também o altera).
- Dev: Dev Doc
- Depende de: T5
- Reaproveita: o parágrafo das regras de banco. Não mexer nas frases dos perfis nem em "nove regras gerais", conferidas por `tests/team.test.js`.
- Atende: CA-13
- Pronto quando: os cinco nomes e a `container-standard` aparecem no README, a contagem bate com as regras citadas e o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: pendente

### T7: Nota de mudança [P]

- O quê: criar a nota minor, em português simples, citando as cinco skills.
- Onde: `.changeset/feat-222-skills-backend.md`.
- Dev: Dev Doc
- Depende de: T5
- Reaproveita: o formato de `.changeset/feat-218-padroes-de-banco-e-concorrencia.md`.
- Atende: CA-13
- Pronto quando: a nota existe com tipo minor e o gate passa.
- Teste: nenhum.
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: pendente

## Dúvidas

Do product-owner: nenhuma.

Do usuário:

- D-5: Quem altera os testes e o catálogo nas T1 a T5? O Dev Doc só mexe em documentação e não altera código. Opções: outro dev escreve essa parte, ou o usuário autoriza o Dev Doc nesta tarefa. Bloqueia a T1.
- D-1: Os cinco nomes propostos estão bons? Trocar um nome depois de publicado exige versão major. Bloqueia a T1.
- D-2: Ao achar um vazamento, a `log-error-review` só escreve o teste que o prova e relata, ou também corrige? Proposta: escreve o teste e relata; corrige só se for pedido.
- D-3: A auditoria pode confirmar um achado fazendo requisições a uma cópia local e descartável do projeto, com dados de teste, ou só lendo o código e rodando os testes que já existem? Proposta: pode usar a cópia local, sem alterar arquivos do projeto e nunca em ambiente real.
- D-4: Tudo bem a fase 2 esperar a mesclagem do #238? Proposta: sim, porque três das skills citam regras que só existem nele.
- D-6: A descrição da `nestjs-module` a aciona em qualquer recurso novo na API, então ela pode ser usada no lugar da `database-domain`. Opções: pôr nela uma ressalva curta (domínio com banco usa a `database-domain`), o que abre exceção à RN-08, ou deixar a distinção só na descrição da `database-domain`. Bloqueia a T3.
- D-7: Quem usa um perfil escolhido à mão, como o `backend`, não recebe as regras de backend nem estas skills, mesmo em projeto NestJS. Conferido por um dev: só chegam as nove regras gerais. Mantemos assim, como decidido para as regras de banco, ou os perfis mudam (nesta tarefa ou em outra)? Se mudarem aqui, a CA-02 e a CA-13 mudam junto.
