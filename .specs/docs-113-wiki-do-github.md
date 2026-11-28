# Wiki do GitHub com a documentação detalhada do claude-kit

> Status: implementada (wiki e README aprovados pelo reviewer, sem achado bloqueante em aberto; publicação confirmada pelo usuário; T17 em andamento)
> Tipo: funcionalidade
> Tamanho: grande
> Branch: docs/113-wiki-do-github
> Criada em: 2026-11-28

## Objetivo

O README do claude-kit foi encurtado e hoje serve só a quem instala o pacote e a quem contribui. Os detalhes de funcionamento que saíram dele precisam de um lugar próprio, fácil de achar e de manter. Este trabalho cria a wiki do GitHub do projeto, com uma página inicial e uma página por assunto, com o conteúdo conferido contra o que o projeto faz hoje, e faz o README apontar para ela.

A wiki é um repositório à parte do código. As páginas são escritas e commitadas nele, mas só são publicadas depois da confirmação do usuário. No repositório do código, a única mudança é o README ganhar links para a wiki, com nota de mudança vazia.

## Regras

- RN-01: A wiki tem uma página inicial e uma página por assunto. Fonte: issue #113.
- RN-02: As páginas cobrem pelo menos estes assuntos: o agente de issues e a classificação de tamanho (dependência entre issues, liberação quando um pull request é fechado sem merge, o que fica guardado de cada execução, horários e limites); o registro de instalação e o que acontece quando ele é recriado; o hook de commit que atualiza a cópia do time neste repositório; o fluxo de versão e publicação em detalhe. Fonte: issue #113.
- RN-03: A wiki tem as treze páginas sugeridas no comentário do dono na issue, mais a página inicial e um menu lateral. O hook de commit fica em seção própria dentro da página "Contribuir", e não em página separada. Fonte: issue #113 (corpo e comentário do dono) e decisão do usuário (D-01 e D-08).
- RN-04: O que já está no README não é repetido na wiki: a wiki não copia frases do README, mas pode aprofundar o que ele resume, apontando para ele. Fonte: issue #113 e decisão do usuário (D-03).
- RN-05: O conteúdo da wiki confere com o que o projeto realmente faz hoje, conferido no próprio projeto (catálogo, perfis, modelos de configuração, comando de sincronização, automações e testes), e não só no texto antigo do README. O comentário do dono vale só como roteiro: o texto segue o projeto de hoje (10 stacks, 15 skills, 2 modelos de configuração, pull request do agente de issues aberto com o aplicativo do GitHub, versão atual 1.1.0). Fonte: issue #113, pedido da orchestrator e decisão do usuário (D-02).
- RN-06: Nada sensível aparece na wiki, porque o repositório é público: nenhum valor de segredo ou token, nenhum conteúdo do arquivo de ambiente, nenhum nome de cliente ou de empresa, nenhum dado de negócio. Nomes de segredos e de configurações do repositório podem aparecer; os valores nunca. Fonte: issue #113, padrão de segurança do time e decisão do usuário (D-05).
- RN-07: A publicação das páginas na wiki (envio ao GitHub) só acontece depois de o time mostrar ao usuário a lista de páginas e ele confirmar de forma explícita. Quem envia é o time. Os commits na wiki seguem o padrão do repositório (`Docs :bulb: [#113] ...`). Fonte: pedido da orchestrator e decisão do usuário (D-07).
- RN-08: No repositório do código, a única mudança é o README apontar para a wiki onde fizer sentido, acompanhada de uma nota de mudança vazia, feita na worktree da tarefa. Fonte: issue #113 e pedido da orchestrator.
- RN-09: Todo o texto é em português e nenhum arquivo leva comentários, inclusive comentários escondidos no texto das páginas. Fonte: regras do repositório e pedido da orchestrator.

## Critérios de aceite

- CA-01: QUANDO alguém abre a wiki do projeto ENTÃO o sistema DEVE mostrar a página inicial com um link para cada uma das treze páginas, e o menu lateral com os mesmos links, e cada link DEVE abrir uma página que existe. Cobre RN-01, RN-03.
- CA-02: QUANDO alguém procura como funciona o agente de issues ENTÃO a wiki DEVE explicar: as três etiquetas de tamanho e o que cada uma significa; quem tem as issues tratadas; os horários das execuções automáticas; o limite de issues por varredura e o limite de pull requests do agente abertos; como uma issue espera por outra da qual depende; o que acontece quando o pull request do agente é fechado sem merge e como liberar a issue; o que fica guardado de cada execução e por quanto tempo; como disparar à mão. Cobre RN-02.
- CA-03: QUANDO alguém procura o registro de instalação ENTÃO a wiki DEVE explicar o que o registro guarda, como ele decide o que atualiza, remove ou deixa como está, e o que acontece com arquivos e configurações quando ele é apagado e recriado. Cobre RN-02.
- CA-04: QUANDO alguém procura o hook de commit ENTÃO a wiki DEVE explicar quando ele roda, o que ele regenera, quando ele recusa um commit e o que fazer em cada recusa, e o que fazer se ele não rodou. Cobre RN-02.
- CA-05: QUANDO alguém procura o fluxo de versão e publicação ENTÃO a wiki DEVE explicar, em ordem, do pull request com nota até a versão publicada, incluindo quando a versão não é publicada e o que fazer se a publicação falha. Cobre RN-02.
- CA-06: QUANDO uma página afirma um fato verificável (quantidade de agentes, regras, skills, stacks ou modelos de configuração; nome de opção do comando; horário; limite; tempo de guarda; nome de etiqueta; quem abre o pull request do agente) ENTÃO o fato DEVE ser igual ao que o projeto faz na data da conferência. Cobre RN-05.
- CA-07: QUANDO o texto sugerido no comentário do dono diverge do projeto ENTÃO a página DEVE seguir o projeto (o comentário vale só como roteiro), e a divergência DEVE ser listada no relatório da tarefa. Cobre RN-05.
- CA-08: QUANDO uma frase já está no README ENTÃO ela NÃO DEVE aparecer igual na wiki; um assunto que o README resume pode ser detalhado na wiki sem copiar o resumo, com um link para o README. Cobre RN-04.
- CA-09: QUANDO as páginas são revisadas ENTÃO nenhuma DEVE conter valor de segredo ou token, chave privada, conteúdo do arquivo de ambiente, nome de cliente, de empresa ou dado de negócio; nomes de segredos e de configurações podem aparecer, nunca os valores. Cobre RN-06.
- CA-10: QUANDO as páginas estão prontas e o time ainda não mostrou a lista de páginas ao usuário, ou o usuário ainda não confirmou a publicação ENTÃO nada DEVE ser enviado à wiki do GitHub, e as páginas DEVEM ficar só commitadas na cópia local da wiki. Cobre RN-07.
- CA-11: QUANDO o usuário confirma a publicação ENTÃO as páginas DEVEM ser enviadas e a wiki pública DEVE mostrar a página inicial e todas as páginas do conjunto escolhido. Cobre RN-01, RN-07.
- CA-12: QUANDO alguém lê o README ENTÃO a menção atual de que a documentação está sendo levada para a wiki (com link para a issue) DEVE dar lugar a um link para a wiki, e os demais links para a wiki só DEVEM entrar onde o README já fala do assunto. Nenhum outro texto do README muda. Cobre RN-08.
- CA-13: QUANDO o pull request do README é aberto ENTÃO ele DEVE trazer uma nota de mudança vazia e NÃO DEVE mudar nenhum outro arquivo do repositório além do README, da nota e desta especificação. Cobre RN-08.
- CA-14: QUANDO o pull request do README vai para o merge ENTÃO a wiki já DEVE estar publicada, para nenhum link ficar quebrado. Cobre RN-07, RN-08.
- CA-15: QUANDO alguém lê qualquer página ou a mudança do README ENTÃO o texto DEVE estar em português e NÃO DEVE haver comentários, nem os escondidos no texto da página. Cobre RN-09.
- CA-16: QUANDO a mudança do README é verificada ENTÃO o lint, os testes e a checagem do catálogo DEVEM continuar passando como antes. Cobre RN-08.

## Critérios de sucesso

- A wiki pública mostra a página inicial e as páginas do conjunto escolhido, com os quatro assuntos da issue cobertos.
- Quem lê o README chega à wiki por um link e não encontra nela o que já leu no README.
- Toda contagem, horário, limite e nome de opção da wiki bate com o projeto no dia da publicação.
- Nenhum dado sensível na wiki.
- Os seis critérios da issue #113 marcados.

## Fora do escopo

- Mudar qualquer agente, regra, skill, modelo, perfil, automação ou o comando de sincronização: o trabalho só documenta o que existe.
- Encurtar ou reescrever o README: ele já foi encurtado; aqui só ganha links (RN-08).
- Mudar o arquivo de orientações do repositório, que diz que as automações estão documentadas na issue até a wiki existir: não muda neste trabalho, por decisão do usuário (D-06).
- Na página "Passos do dono", os passos da primeira publicação (1.0.0), que já aconteceu: saem, por decisão do usuário (D-04).
- Automação que mantenha a wiki em dia sozinha ou teste que confira a wiki no CI: não foi pedido.
- Versões em outro idioma.
- Uniformizar a descrição do lint entre duas páginas da wiki: sugestão opcional do reviewer, sem decisão.

## Desenho

### As duas partes

1. Cópia local da wiki (repositório separado, já clonado ao lado das worktrees, branch `master`, hoje só com a página inicial de uma linha). Recebe as páginas, commitadas localmente, sem envio até a confirmação (RN-07).
2. Worktree da tarefa no repositório do código. Recebe só o README com links e a nota vazia (RN-08).

### Contrato entre as partes

O contrato é a lista de páginas com o nome do arquivo de cada uma, que também é o endereço dela na wiki. A página inicial, o menu lateral e os links do README apontam para esses nomes. A T1 cria o esqueleto com esses nomes; depois dela, cada página e o README podem ser escritos em paralelo, porque cada um mexe só no próprio arquivo.

Lista de páginas (decidida pelo usuário em D-01 e D-08):

| Página | Arquivo | Obrigatória pela issue | Fonte da verdade no projeto |
| --- | --- | --- | --- |
| Página inicial | `Home.md` | sim | lista final de páginas |
| Menu lateral | `_Sidebar.md` | não (decisão do usuário, D-08) | lista final de páginas |
| Agente de issues | `Agente-de-issues.md` | sim | `.github/workflows/issue-size-set.yml`, `.github/workflows/issue-claude-agent.yml`, `.github/workflows/claude.yml`, `.github/issue-agent/`, testes `tests/issue-*.test.js` |
| Sincronização segura e registro | `Sincronizacao-segura-e-registro.md` | sim | `bin/ai-sync.js`, script `sync:version` do `package.json`, `.specs/fix-92-lock-recriado-mantem-configuracoes.md`, `tests/ai-sync.test.js`, `tests/version-sync.test.js` |
| Hook de commit e cópia do time (seção de `Contribuir.md`) | `Contribuir.md` | sim | `.githooks/pre-commit`, `.githooks/check-sync.js`, script `prepare` do `package.json`, `tests/self-sync.test.js`, `.specs/fix-60-hook-trava-desatualizado.md`, trecho do hook em `.claude/CLAUDE.md` |
| Versão e publicação | `Versao-e-publicacao.md` | sim | `.github/workflows/version.yml`, `.github/workflows/release.yml`, `scripts/`, `.changeset/config.json`, `tests/release-*.test.js`, `tests/version-*.test.js` |
| Nota de mudança e regra de versão | `Nota-de-mudanca-e-regra-de-versao.md` | não | `.github/workflows/changeset-check.yml`, `.changeset/README.md`, `tests/changeset-check-workflow.test.js` |
| Instalar e atualizar | `Instalar-e-atualizar.md` | não | `bin/ai-sync.js` (opções, argumento de pasta, detecção), `catalog.json` (`stacks`) |
| Perfis | `Perfis.md` | não | `profiles/*.json`, `catalog.json` |
| Configuração base do Claude | `Configuracao-base-do-Claude.md` | não | `templates/settings.base.json`, `templates/settings.hooks.json`, `bin/ai-sync.js`, `tests/settings*.test.js` |
| O time e como ele é montado | `O-time.md` | não | `agents/*.md` (campo `model`), `skills/team-setup/SKILL.md` |
| Subagentes ou time de agentes | `Subagentes-ou-time-de-agentes.md` | não | `bin/ai-sync.js` (`--teams`), `skills/team-setup/SKILL.md`, `tests/teams-flag.test.js` |
| Fluxo, especificação e gate | `Fluxo-especificacao-e-gate.md` | não | `agents/sdd.md`, `agents/executor.md`, `skills/team-setup/SKILL.md`, `rules/git-standard.md` |
| Regras e skills | `Regras-e-skills.md` | não | `catalog.json` (`rules`, `skills`), `rules/`, `skills/`, `stacks/*/` |
| Contribuir | `Contribuir.md` | não | `.claude/CLAUDE.md`, `package.json`, `.github/workflows/ci.yml`, `lint/` |
| Passos do dono do repositório | `Passos-do-dono.md` | não (só os passos que ainda valem, D-04) | `.github/workflows/release.yml`, `.github/workflows/issue-claude-agent.yml`, `.specs/feat-109-publicacao-no-npm.md` |

O hook de commit fica numa seção própria dentro de "Contribuir" (decisão do usuário, D-01), detalhada o bastante para cobrir a RN-02 e o CA-04. Por isso T4 e T14 mexem no mesmo arquivo e não rodam em paralelo entre si.

### Divergências já encontradas entre o comentário do dono e o projeto (evidência, conferida em 2026-11-28; vale o projeto, D-02)

- Stacks: o comentário cita 4 (React, NestJS, Laravel, AdonisJS); o catálogo tem 10 (também TypeScript, tradução, Vitest, Testing Library, Playwright e Redux Toolkit).
- Regras: o comentário cita 9 gerais e 4 de stack; o catálogo tem 9 gerais e 10 de stack.
- Skills: o comentário cita 6 gerais e 2 de stack; o catálogo tem 7 gerais (inclui a de TDD) e 8 de stack.
- Modelos de configuração: o comentário cita 1 e diz que o modelo não define ganchos; o catálogo tem 2 (o base e o de ganchos de proteção).
- Pull request do agente de issues: o comentário diz que ele é aberto com o token padrão do GitHub e não dispara o CI; a automação hoje abre esse pull request com o aplicativo do GitHub (com uma alternativa de token). O pull request de versão continua com o token padrão.
- Passos do dono: descrevem a primeira publicação (1.0.0), que já aconteceu; a versão atual é 1.1.0.
- Os ganchos de proteção já estão descritos no README, então pela RN-04 não entram de novo na wiki.

### Verificações da wiki (não há CI no repositório da wiki)

- Não repete o README: nenhuma linha da página com mais de 40 caracteres é igual a uma linha do README. Comando, rodado na cópia local da wiki: `R=$(mktemp) && awk 'length($0)>40' ../docs-113-wiki-do-github/README.md > "$R" && grep -nFxf "$R" <pagina>.md; rm -f "$R"` não deve listar nada.
- Nada sensível: `grep -nEi 'ghp_|github_pat_|gho_|ghs_|sk-ant-|npm_[A-Za-z0-9]{20,}|BEGIN [A-Z ]*PRIVATE KEY' *.md` não deve listar nada, mais a leitura da página contra a RN-06.
- Sem comentários: `grep -n '<!--' *.md` não deve listar nada.
- Links internos: todo link no formato `[texto](Nome-da-Pagina)` da página inicial, do menu lateral e das páginas aponta para um arquivo `Nome-da-Pagina.md` que existe.
- Fatos conferidos: a tarefa lista no relatório cada contagem, horário, limite e nome conferido e a fonte usada.

## Plano de execução

O projeto não tem typecheck nem formatador; os gates usam o lint, os testes e a checagem do catálogo, os mesmos do CI. Nenhuma tarefa muda fontes do conteúdo sincronizado, então não há ordem fixa de commit entre elas.

- Fase 1 (sequencial): T1.
  - Gate de fase: as verificações de links internos e de comentários na cópia local da wiki.
- Fase 2 (paralelo): T2 [P], T3 [P], T5 [P] e T6 [P] a T15 [P]; junto, T16 [P] no repositório do código. A T4 começa só depois do commit da T14, porque as duas escrevem em `Contribuir.md`.
  - Gate de fase: na cópia local da wiki, todas as verificações da wiki em todas as páginas; na worktree, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Depois, o `reviewer` confere as páginas contra o projeto e contra o README.
- Fase 3 (sequencial): o time mostra ao usuário a lista de páginas; só com a confirmação explícita dele, T17.
  - Gate de fase: a wiki pública mostra a página inicial e todas as páginas, e todos os links abrem.
- Fase 2b (correções da revisão): T18 e T19. Gate de fase: as verificações da wiki nas páginas alteradas e, na worktree, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Fase 4: o pull request do README (T16) só vai para o merge depois da T17 (CA-14).

## Tarefas

As tarefas T1 a T15 e T17 trabalham na cópia local da wiki; a T16, na worktree do código. Commits na wiki seguem o padrão de commits do repositório (`Docs :bulb: [#113] ...`, decisão D-07), um por tarefa, por caminho explícito, sem envio.

### T1 Esqueleto da wiki com a lista de páginas

- O quê: criar a página inicial com uma introdução curta e os links para cada uma das treze páginas, o menu lateral com os mesmos links e um arquivo por página só com o título, fixando os nomes do contrato. Em `Contribuir.md`, já deixa o título da seção do hook de commit.
- Onde: cópia local da wiki, `Home.md`, `_Sidebar.md` e os arquivos da tabela do Desenho.
- Dev: dev-doc.
- Depende de: nada.
- Reaproveita: a tabela de páginas do Desenho; a página inicial que já existe é substituída.
- Atende: RN-01, RN-03, RN-09, CA-01, CA-15.
- Pronto quando: todos os arquivos da lista existem, todo link da página inicial e do menu aponta para um arquivo que existe, sem comentários, commit local feito e nada enviado.
- Teste: nenhum (documentação); vale a verificação de links internos.
- Gate: verificações de links internos e de comentários.
- Modelo: economico.
- Status: feita (commit 1ec8171 na cópia local da wiki, sem envio; verificações da wiki limpas: sem linha repetida do README, sem segredos, sem link quebrado).

### T2 [P] Página do agente de issues

- O quê: escrever a página do agente de issues e da classificação de tamanho, conferida contra as automações e os testes.
- Onde: cópia local da wiki, `Agente-de-issues.md`; fontes na tabela do Desenho.
- Dev: dev-doc.
- Depende de: T1.
- Reaproveita: a seção "Agente de issues" do comentário do dono, corrigida pelas fontes (inclusive quem abre o pull request do agente e se ele dispara o CI).
- Atende: RN-02, RN-04, RN-05, RN-06, RN-09, CA-02, CA-06, CA-07, CA-08, CA-09, CA-15.
- Pronto quando: cobre todos os itens do CA-02; horários (o agendamento está em UTC e a página fala em horário de Brasília, conferir a conversão), limites (10 por varredura, 5 pull requests abertos), regra de dependência, guarda da saída (7 dias) e disparo à mão conferidos e listados no relatório; verificações da wiki sem achados; commit local feito.
- Teste: nenhum (documentação); vale a conferência de fatos.
- Gate: as quatro verificações da wiki na página.
- Modelo: padrao.
- Status: feita (commit 110e806 na cópia local da wiki, sem envio; verificações da wiki limpas: sem linha repetida do README, sem segredos, sem link quebrado).

### T3 [P] Página de sincronização segura e registro

- O quê: escrever a página sobre como a sincronização protege os arquivos do usuário e sobre o registro de instalação, incluindo o que acontece quando ele é apagado e recriado.
- Onde: cópia local da wiki, `Sincronizacao-segura-e-registro.md`; fontes na tabela do Desenho.
- Dev: dev-doc.
- Depende de: T1.
- Reaproveita: a seção "Sincronização segura e registro" do comentário do dono e a especificação do registro recriado.
- Atende: RN-02, RN-04, RN-05, RN-06, RN-09, CA-03, CA-06, CA-07, CA-08, CA-09, CA-15.
- Pronto quando: cobre o CA-03, incluindo arquivos e configurações quando o registro é recriado e o uso disso na geração de versão; não repete o que o README já diz sobre a opção de forçar; verificações sem achados; commit local feito.
- Teste: nenhum (documentação).
- Gate: as quatro verificações da wiki na página.
- Modelo: padrao.
- Status: feita (commit c12c293 na cópia local da wiki, sem envio; verificações da wiki limpas: sem linha repetida do README, sem segredos, sem link quebrado).

### T4 Seção do hook de commit em "Contribuir"

- O quê: escrever, dentro da página "Contribuir", a seção sobre o hook que regenera a cópia do time neste repositório a cada commit.
- Onde: cópia local da wiki, seção do hook em `Contribuir.md`; fontes na tabela do Desenho.
- Dev: dev-doc.
- Depende de: T1 e T14 (commitada; mesmo arquivo).
- Reaproveita: o trecho do hook nas orientações do repositório e os testes de sincronização própria.
- Atende: RN-02, RN-04, RN-05, RN-06, RN-09, CA-04, CA-06, CA-08, CA-09, CA-15.
- Pronto quando: cobre o CA-04 (como é ligado, commit sem caminhos, commit por caminhos e cada caso de recusa com a saída, commit sem o hook e o teste do CI que reprova a cópia desatualizada), conferido contra o hook e os testes; verificações sem achados; commit local feito.
- Teste: nenhum (documentação).
- Gate: as quatro verificações da wiki em `Contribuir.md`.
- Modelo: padrao.
- Status: feita (commit 5aebc91, o mesmo da T14, com o hook em seção própria de Contribuir, na cópia local da wiki, sem envio; verificações da wiki limpas: sem linha repetida do README, sem segredos, sem link quebrado).

### T5 [P] Página de versão e publicação

- O quê: escrever a página do fluxo de versão e publicação em detalhe.
- Onde: cópia local da wiki, `Versao-e-publicacao.md`; fontes na tabela do Desenho.
- Dev: dev-doc.
- Depende de: T1.
- Reaproveita: a seção "Versão e publicação" do comentário do dono.
- Atende: RN-02, RN-04, RN-05, RN-06, RN-09, CA-05, CA-06, CA-07, CA-08, CA-09, CA-15.
- Pronto quando: cobre o CA-05 (pull request de versão, tag, Release, publicação com prova de origem, versão já publicada, versão abaixo da 1.0.0, falha e nova tentativa, fechar e reabrir antes do merge), conferido contra as automações e os scripts; não repete a tabela da regra de versão que está no README; verificações sem achados; commit local feito.
- Teste: nenhum (documentação).
- Gate: as quatro verificações da wiki na página.
- Modelo: padrao.
- Status: feita (commit c722d3a na cópia local da wiki, sem envio; verificações da wiki limpas: sem linha repetida do README, sem segredos, sem link quebrado).

### T6 a T15 [P] Demais páginas

Uma tarefa por página, todas com o mesmo formato:

| Tarefa | Página | Modelo |
| --- | --- | --- |
| T6 | Nota de mudança e regra de versão | economico |
| T7 | Instalar e atualizar | padrao |
| T8 | Perfis | economico |
| T9 | Configuração base do Claude | padrao |
| T10 | O time e como ele é montado | economico |
| T11 | Subagentes ou time de agentes | economico |
| T12 | Fluxo, especificação e gate | padrao |
| T13 | Regras e skills | padrao |
| T14 | Contribuir (sem a seção do hook, que é da T4) | padrao |
| T15 | Passos do dono do repositório, só com os passos que ainda valem: os passos 1, 2, 7 e 8 do comentário do dono e a ligação da publicação confiável (trusted publishing); os da primeira publicação (1.0.0) saem | padrao |

- O quê: escrever a página indicada, a partir da seção correspondente do comentário do dono, conferida contra as fontes da tabela do Desenho.
- Onde: cópia local da wiki, o arquivo da página na tabela do Desenho.
- Dev: dev-doc (mais de um, se o usuário quiser acelerar).
- Depende de: T1.
- Reaproveita: a seção do comentário do dono com o mesmo nome.
- Atende: RN-03, RN-04, RN-05, RN-06, RN-09, CA-06, CA-07, CA-08, CA-09, CA-15.
- Pronto quando: contagens e nomes conferidos contra o catálogo e as fontes (as divergências do Desenho corrigidas pelo projeto, D-02); onde o README resume o assunto, a página aprofunda sem copiar e aponta para ele; o que o README já diz fica de fora (por exemplo, os ganchos de proteção na T9 e a tabela da regra de versão na T6); verificações sem achados; commit local feito.
- Teste: nenhum (documentação).
- Gate: as quatro verificações da wiki na página.
- Status: todas feitas na cópia local da wiki, sem envio; verificações da wiki limpas: sem linha repetida do README, sem segredos, sem link quebrado. T6 da82f2d; T7 d91d611; T8 e39c9cc; T9 5414764; T10 3b1dd98; T11 9a84807; T12 8cf5661; T13 d361308; T14 5aebc91 (junto com a seção do hook da T4); T15 3aea6c2.

### T16 [P] Links do README para a wiki e nota vazia

- O quê: trocar a menção de que a documentação está sendo levada para a wiki por um link para a página inicial da wiki, acrescentar links para as páginas só onde o README já fala do assunto, e criar a nota de mudança vazia.
- Onde: worktree do código, `README.md` e um arquivo novo em `.changeset/` só com os dois `---`.
- Dev: dev-doc.
- Depende de: T1 (nomes das páginas).
- Reaproveita: a última linha do README, que hoje aponta para a issue #113.
- Atende: RN-08, RN-09, CA-12, CA-13, CA-15, CA-16.
- Pronto quando: o README só mudou em links; a nota vazia existe; `git diff --stat main` mostra só o README, a nota e esta especificação; gate passando; commit feito por caminhos explícitos.
- Teste: nenhum novo (documentação); os testes de nota de mudança e de conteúdo já cobrem o formato.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check` (sem typecheck nem formatador no projeto).
- Modelo: economico.
- Status: feita (commit d5628cf na worktree do código, README com links para a wiki e nota de mudança vazia; gate ok: lint, 779 testes, --check).

### T17 Publicar a wiki

- O quê: enviar os commits da cópia local da wiki para a wiki do GitHub e conferir as páginas publicadas.
- Onde: cópia local da wiki, branch `master`.
- Dev: dev-doc (o time faz o envio, decisão D-07).
- Depende de: T1 a T5, as tarefas de T6 a T15 escolhidas, o gate da fase 2, a aprovação do `reviewer`, a lista de páginas mostrada ao usuário e a confirmação explícita dele.
- Reaproveita: nada.
- Atende: RN-07, CA-10, CA-11, CA-14.
- Pronto quando: o envio foi feito só depois de mostrar a lista de páginas e de a confirmação do usuário ser registrada; a wiki pública mostra a página inicial e todas as páginas; todos os links abrem.
- Teste: nenhum; conferência na wiki pública.
- Gate: conferência dos links na wiki publicada.
- Modelo: padrao.
- Status: em-andamento (reviewer aprovou e o usuário confirmou a publicação).

### T18 Correções da revisão na wiki

- O quê: corrigir os achados do reviewer nas páginas da wiki: o trecho dos ganchos, os links em "Contribuir" e o glossário.
- Onde: cópia local da wiki (páginas dos ganchos, `Contribuir.md` e o glossário).
- Dev: dev-doc.
- Depende de: T1 a T15.
- Atende: RN-04, RN-05, CA-01, CA-06, CA-08.
- Pronto quando: os achados do reviewer estão corrigidos e as verificações da wiki seguem limpas.
- Teste: nenhum (documentação).
- Gate: as quatro verificações da wiki nas páginas alteradas.
- Modelo: economico.
- Status: feita (commits da wiki a961682, ganchos; b90f6ce, links em Contribuir; 7c68f34, glossário; sem envio até a T17).

### T19 Correção da revisão no README

- O quê: corrigir o achado do reviewer nos links do README para a wiki.
- Onde: worktree do código, `README.md`.
- Dev: dev-doc.
- Depende de: T16.
- Atende: RN-08, CA-12, CA-16.
- Pronto quando: o achado está corrigido, o README só mudou em links e o gate passa.
- Teste: nenhum (documentação).
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: economico.
- Status: feita (commit 001ddbe).

## Dúvidas

Nenhuma. Decisões do usuário registradas na aprovação:

- D-01: as treze páginas do comentário do dono mais a página inicial, com o hook de commit em seção própria dentro de "Contribuir".
- D-02: o texto segue o que o projeto faz hoje (10 stacks, 15 skills, 2 modelos de configuração, pull request do agente de issues aberto com o aplicativo do GitHub, versão atual 1.1.0). O comentário vale só como roteiro.
- D-03: a wiki aprofunda o que o README resume, sem copiar frases, e aponta para ele.
- D-04: "Passos do dono" fica só com os passos que ainda valem (1, 2, 7, 8 e a ligação da publicação confiável). Os da 1.0.0 saem.
- D-05: nomes de segredos e de configurações podem aparecer, nunca os valores nem o conteúdo do arquivo de ambiente.
- D-06: as orientações do repositório não mudam.
- D-07: o time faz o envio da wiki só depois de mostrar a lista de páginas ao usuário e ele confirmar. Mensagem de commit na wiki: `Docs :bulb: [#113] ...`.
- D-08: a wiki tem menu lateral.
