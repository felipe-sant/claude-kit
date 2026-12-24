# Pull request da issue G sai do rascunho quando o desenvolvimento começa

> Status: implementada (nova aprovação dispensada pela orchestrator: a tarefa foi pedida pelo usuário)
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/274-g-sai-do-rascunho
> Criada em: 2026-12-24

Issue: #274.

## Objetivo

Nas issues G, o agente entrega só a especificação, em um pull request em rascunho. Quando chega o primeiro código, esse pull request passa a sair do rascunho sozinho, já sem os sinais de "só especificação". Hoje o dono precisa lembrar de fazer tudo isso à mão.

## Regras

Fonte: a issue #274 (RN-01 a RN-06), as decisões recebidas do dev-devops (RN-07 a RN-11 e RN-13) e a decisão do usuário em 2026-12-24, recebida pelo dev-devops (RN-12).

- **RN-01**: só vale para issue G com a etiqueta "Spec Aprovada". As duas etiquetas são lidas na issue, cujo número vem do nome da branch.
- **RN-02**: conta como código qualquer arquivo além da especificação da própria issue e das notas de mudança.
- **RN-03**: ao sair do rascunho, saem também a etiqueta "Spec", o bloco do aviso que começa em "Só especificação" (o texto antigo e o novo) e o "(só especificação)" do título.
- **RN-04**: ficam o resto da descrição, a marca oculta, a ligação com a issue como estiver e a linha "Aberto pelo agente de issues.". Nenhuma ligação é acrescentada.
- **RN-05**: a M não é tocada, mesmo quando o envio do código dela aciona a automação.
- **RN-06**: só vale para pull request de branch do próprio repositório, com a etiqueta "Spec".
- **RN-07**: a automação age quando chega um envio ao pull request. Se "Spec Aprovada" for posta depois do código, a saída acontece no próximo envio.
- **RN-08**: a etiqueta "Spec" marca o que ainda falta fazer. Sem ela, a automação não age, e por isso a volta ao rascunho feita pelo dono é respeitada.
- **RN-09**: a ordem é título e descrição, depois a etiqueta, depois o rascunho. Se a saída do rascunho falhar, a etiqueta volta e a execução termina com erro, para tentar de novo no próximo envio.
- **RN-10**: a automação nunca executa conteúdo do pull request e não pede permissão nova.
- **RN-11**: o aviso da G passa a dizer que a saída é automática. O alerta de que mesclar só a especificação fecha a issue continua no aviso e sai junto com ele.
- **RN-12**: a G em desenvolvimento não conta no limite de 3 pull requests. O pull request do agente cuja issue tem a G como única etiqueta de tamanho e está com "Spec Aprovada" não conta como esperando o dono, com ou sem a etiqueta "Spec", em rascunho ou não. Continuam contando: a especificação de G ainda não aprovada, o pull request de código de PP, P e M, a M aprovada com bloqueio, e o pull request cuja issue não foi encontrada ou tem mais de um tamanho. A retomada da M não muda.
- **RN-13**: a nota de mudança desta tarefa é vazia.

## Critérios de aceite

Os da issue:

- **CA-01** (RN-01, RN-02): QUANDO o pull request de uma issue G aprovada recebe a primeira alteração além da especificação e da nota de mudança ENTÃO o sistema DEVE tirá-lo do rascunho.
- **CA-02** (RN-03, RN-04): QUANDO ele sai do rascunho ENTÃO o sistema DEVE tirar na mesma hora a etiqueta "Spec", o aviso do topo e o "(só especificação)" do título, mantendo o resto da descrição e a ligação com a issue.
- **CA-03** (RN-02): QUANDO o ajuste é só na especificação ENTÃO o sistema DEVE manter o rascunho.
- **CA-04** (RN-01): QUANDO a issue ainda não tem "Spec Aprovada" ENTÃO o sistema DEVE manter o rascunho.
- **CA-05** (RN-08): QUANDO o dono põe o pull request de volta em rascunho ENTÃO o sistema NÃO DEVE tirá-lo outra vez.
- **CA-06** (RN-05): QUANDO a issue é M ENTÃO o sistema DEVE continuar como hoje: quem tira do rascunho é o próprio agente, ao entregar o código.
- **CA-07** (RN-06): QUANDO o pull request vem de uma cópia do repositório ENTÃO o sistema NÃO DEVE acionar nada.

Casos de borda e erros, vindos das regras decididas:

- **CA-08** (RN-02): QUANDO o envio traz só notas de mudança, ou a especificação e notas, ENTÃO o sistema DEVE manter o rascunho. A especificação de outra issue conta como código.
- **CA-09** (RN-07): QUANDO a aprovação vem depois do código ENTÃO o sistema DEVE tirar do rascunho no próximo envio.
- **CA-10** (RN-03, RN-04): QUANDO o pull request tem o aviso antigo ou a ligação antiga ("Issue: #N") ENTÃO o sistema DEVE tirar o aviso e manter a ligação como está.
- **CA-11** (RN-09): QUANDO a troca do título e da descrição ou a retirada da etiqueta falha ENTÃO o sistema DEVE terminar com erro, manter a etiqueta "Spec" e o rascunho, e tentar de novo no próximo envio.
- **CA-12** (RN-09): QUANDO a saída do rascunho falha ENTÃO o sistema DEVE repor a etiqueta "Spec" e terminar com erro.
- **CA-13** (RN-12): QUANDO a issue do pull request do agente tem a G como única etiqueta de tamanho e está com "Spec Aprovada" ENTÃO o sistema NÃO DEVE contá-lo no limite de 3, com ou sem a etiqueta "Spec", em rascunho ou não. QUANDO é um dos outros casos da RN-12 ENTÃO o sistema DEVE continuar contando.
- **CA-14** (RN-11): QUANDO o agente abre o pull request de uma G ENTÃO o aviso DEVE dizer que a saída do rascunho é automática e manter o alerta sobre mesclar só a especificação. O aviso da M não muda.
- **CA-15** (RN-10): QUANDO a automação roda ENTÃO o sistema DEVE usar só o conteúdo da branch principal e receber do pull request apenas o número.

## Critérios de sucesso

- O dono não precisa mais tirar à mão o rascunho, a etiqueta, o aviso nem o final do título de uma G.
- No GitHub, depois da mesclagem, a primeira G que receber código sai do rascunho. Os testes não provam isso.

## Fora do escopo

- Agir no momento em que a etiqueta "Spec Aprovada" é posta: a oferecer à orchestrator.
- Pull request com conflito: o GitHub não aciona a automação nesse caso. Limite aceito, que só se prova no GitHub.
- Mudar o número do limite de 3 ou o que conta nele além da G aprovada (RN-12), a retomada da M ou o tratamento da XG.

## Plano de execução

Fase 1 (sequencial): T1 → T2 → T3. Não há `[P]`: a T2 usa o script da T1, e a T1 e a T3 podem tocar os mesmos arquivos.

**Gate de fase**: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. O projeto não tem typecheck nem formatador.

## Tarefas

### T1 Script que tira a G do rascunho
- **O quê**: confere as condições e faz a limpeza e a saída do rascunho, só pela API, recebendo só o número do pull request, por variável de ambiente.
- **Onde**: `.github/issue-agent/release-spec-draft.js`, `tests/issue-agent-release-spec-draft.test.js`, `.github/issue-agent/select-issues.js` e `tests/issue-claude-agent-select.test.js` (G aprovada fora do limite de 3) e, se for preciso compartilhar constantes, `.github/issue-agent/issue-vocabulary.js` e `open-pull-request.js`
- **Dev**: dev-devops
- **Depende de**: nada
- **Reaproveita**: `updatePullRequest`, `removeIssueLabel` e `markReadyForReview` de `update-spec-pull-request.js`; `fetch-with-retry.js`; as etiquetas de `issue-vocabulary.js`; `SPEC_TITLE_SUFFIX`, `SPEC_GROUP_SIZE_LABEL` e `NOTE_FILE_PATTERN` de `open-pull-request.js`
- **Detalhes**: a especificação da issue é `.specs/<branch com / trocada por ->.md`. A lista de arquivos do pull request é paginada. `GITHUB_TOKEN` para leitura e etiqueta; token do app para título, descrição e saída do rascunho.
- **Atende**: RN-01 a RN-06, RN-08, RN-09, RN-12, CA-01 a CA-13
- **Pronto quando**: cada critério tem teste, inclusive a ordem das chamadas e as falhas parciais, e o gate passa.
- **Teste**: unitário, falha primeiro o da G aprovada com código. No limite de 3, falha primeiro o da G aprovada que não conta.
- **Gate**: `node --test tests/issue-agent-release-spec-draft.test.js tests/issue-claude-agent-select.test.js` e `npm run lint`
- **Modelo**: padrao
- **Status**: feita (c3e009d e acd7c86; gate de fase, relatado pelo dev: 1970 testes, 0 falhas, também sobre o resultado mesclado com a main; lint, checagem do catálogo e actionlint 1.7.12 sem erro)

### T2 Automação que chama o script
- **O quê**: aciona o script a cada envio a um pull request da própria branch do repositório com a etiqueta "Spec".
- **Onde**: `.github/workflows/issue-spec-draft-release.yml`, `tests/issue-spec-draft-release-workflow.test.js`
- **Dev**: dev-devops
- **Depende de**: T1
- **Reaproveita**: o passo "Token do aplicativo" de `issue-claude-agent.yml`, com `pull-requests: write` e `contents: read`, e a condição de mesmo repositório de `issue-queue-resume.yml`
- **Detalhes**: `pull_request` com `synchronize`, nunca `pull_request_target`; checkout com `ref: main`. A documentação oficial não diz a permissão da mutação que tira do rascunho; a prova é o PR #262, em que o app a fez com esse mesmo token.
- **Atende**: RN-06, RN-07, RN-10, CA-07, CA-09, CA-15
- **Pronto quando**: os testes conferem gatilho, condições, permissões, `ref: main` e que só o número do pull request chega ao script, e o gate passa.
- **Teste**: unitário sobre o arquivo da automação, falha primeiro o do gatilho.
- **Gate**: `node --test tests/issue-spec-draft-release-workflow.test.js tests/workflow-actions-version.test.js tests/ci-actionlint.test.js` e `npm run lint`
- **Modelo**: padrao
- **Status**: feita (d53c020 e acd7c86; mesmo gate de fase da T1)

### T3 Aviso da G, documentação e nota de mudança
- **O quê**: o aviso da G diz que a saída é automática, a linha das automações descreve o novo comportamento e a nota de mudança vazia é criada.
- **Onde**: `.github/issue-agent/open-pull-request.js` (`SPEC_TEAM_CONTINUES`), `tests/issue-claude-agent-open-pull-request.test.js`, `.claude/CLAUDE.md`, `.changeset/feat-274-g-sai-do-rascunho.md`
- **Dev**: dev-devops
- **Depende de**: T1, T2
- **Reaproveita**: `specNotice` e o formato de nota vazia
- **Atende**: RN-11, RN-13, CA-14
- **Pronto quando**: o aviso da G não pede mais a limpeza à mão, o da M está igual e o gate passa.
- **Teste**: unitário, falha primeiro o que exige a saída automática no aviso da G.
- **Gate**: `node --test tests/issue-claude-agent-open-pull-request.test.js` e `npm run lint`
- **Modelo**: padrao
- **Status**: feita (56d7226; mesmo gate de fase da T1)

## Revisão e ajustes posteriores

**Vereditos** (relatados pela orchestrator): o reviewer e o qa aprovaram o commit 0aa7a55. O reviewer aprovou também os ajustes abaixo, feitos depois (0aa7a55..0dc9ed6), com gate próprio sobre 0dc9ed6: 2077 testes, 0 falhas. Esses ajustes foram conferidos só pelo reviewer, não pelo qa. Não há achado em aberto.

- **84ac1b6** (T1): testes de nota de mudança renomeada para código, de descrição vazia e de token do aplicativo ausente. Cobrem comportamento que já existia, por isso a prova é por mutação: cada um caiu (1 falha em 27) sob a mutação correspondente, que foi olhar só o nome anterior do arquivo, remover o padrão da descrição vazia e remover a conferência do token.
- **9578e2d** (T1): issue com mais de uma etiqueta de tamanho não é tratada como G. Vermelho: "pull request de issue com mais de uma etiqueta de tamanho: nada muda", `AssertionError` deep-equal (esperava nenhuma escrita; houve `PATCH`, `DELETE` e `POST /graphql`).
- **c8264fe** (T3): o aviso da G diz também que código enviado antes da aprovação libera o pull request no envio seguinte. Vermelho: "o topo da especificação de uma G também explica como o time continua e o que tirar ao fim", a entrada não casou com `/enviado antes da aprovação, o pull request sai do rascunho no envio seguinte/`.
- **cf0db34**: mescla da `origin/main` (com #267 e #190), sem conflito.
- **b1a3d89** (T1, RN-12): a G aprovada deixa de contar no limite de 3. Vermelho (3 falhas em 145, `AssertionError` de igualdade estrita): "a G aprovada em desenvolvimento não ocupa vaga no limite de três, mesmo sem a etiqueta de especificação", "limite de três: G aprovada em desenvolvimento não conta" e "limite de três: especificação aprovada de issue com mais de um tamanho conta".

**Gate completo sobre cf0db34**: `npm test` com 2070 testes, 0 falhas; lint, `node bin/ai-sync.js --check` e actionlint 1.7.12 sem erro.

**Gate completo sobre 0dc9ed6** (inclui b1a3d89): `npm test` com 2077 testes, 0 falhas; lint, `node bin/ai-sync.js --check` e actionlint 1.7.12 sem erro.

## Dúvidas

Do product-owner: nenhuma.

Do usuário: nenhuma pendente.

Decidida pelo usuário em 2026-12-24:

- A G em desenvolvimento ocupa uma vaga no limite de 3? **Não ocupa** (RN-12).

Decidida pela orchestrator:

- Se alguém tirar o pull request do rascunho à mão e deixar a etiqueta "Spec", o próximo envio com código limpa a etiqueta, o aviso e o título, sem mexer no rascunho. **Decidido como implementado.**
