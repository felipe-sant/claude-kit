# Publicar o trabalho do agente de issues em uma etapa separada

> Status: aprovada
> O usuário aprovou antecipadamente, sem ter lido o texto (relatado na mensagem que pediu esta especificação).
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/252-separar-publicacao
> Criada em: 2026-12-24

Issue: #252 de felipe-sant/claude-kit.

## Objetivo

Separar duas responsabilidades do agente de issues: fazer o trabalho e publicá-lo. O agente passa a só preparar a mudança e entregá-la em um pacote. Uma etapa própria, que começa depois dele, recebe o pacote, envia a branch, abre o pull request e cuida do acompanhamento na issue. Cada parte fica mais simples de entender, testar e evoluir, e as próximas melhorias ganham um lugar único para publicar.

Palavras usadas aqui:

- **Etapa do agente**: onde o agente faz a mudança.
- **Etapa de publicação**: a etapa nova, que publica o resultado.
- **Pacote**: o que a etapa do agente entrega: a branch nova, a descrição do pull request e os dados do relatório da execução.
- **Fatos de antes**: a situação registrada antes de o agente começar, usada na conferência final (ponto da branch principal, branches e etiquetas da issue, contagens e o comentário de acompanhamento).

## Regras

As regras com a fonte "decisão do team-lead" não estão na issue e ficam para o usuário conferir.

- RN-01: O pull request é aberto por uma etapa separada, depois que o agente termina. Fonte: issue #252.
- RN-02: A etapa de publicação parte de uma cópia limpa da branch principal, sem reaproveitar a área de trabalho do agente. Fonte: issue #252.
- RN-03: Do agente, a etapa de publicação recebe só o conteúdo a publicar, que é o pacote. Fonte: issue #252; o conteúdo do pacote é decisão do team-lead.
- RN-04: Para quem revisa, o pull request continua igual: mesmo formato de título e de descrição e vínculo com a issue. Fonte: issue #252.
- RN-05: Os casos em que hoje o pull request não é aberto continuam valendo, com o aviso na issue. Fonte: issue #252.
- RN-06: A etapa de publicação permite que os comentários passem a sair por ela no futuro. Nesta entrega eles continuam como estão. Fonte: issue #252 e decisão do team-lead.
- RN-07: O envio da branch também é da etapa de publicação. O agente só registra a mudança localmente, deixa de ter permissão de enviar branch, e as instruções dele dizem para não enviar, porque a automação envia. Fonte: decisão do team-lead.
- RN-08: O registro do comentário do agente, a conferência final, a limpeza e o fim do acompanhamento acontecem na etapa de publicação. Fonte: decisão do team-lead.
- RN-09: A chave do aplicativo que abre o pull request fica só na etapa de publicação. Fonte: decisão do team-lead.
- RN-10: Os fatos de antes são gravados antes de o agente começar e passados à etapa de publicação separados do pacote. Fonte: decisão do team-lead.
- RN-11: Sem descrição gravada pelo agente, nada é enviado, e o motivo aparece na issue como hoje. Fonte: decisão do team-lead.

## Critérios de aceite

Publicação:

- CA-01: QUANDO o agente termina com sucesso, com uma branch nova da issue e uma descrição válida ENTÃO o sistema DEVE enviar a branch e abrir o pull request na etapa de publicação. Cobre RN-01, RN-07.
- CA-02: QUANDO a etapa de publicação começa ENTÃO o sistema DEVE partir de uma cópia limpa da branch principal e usar do agente só o pacote. Cobre RN-02, RN-03.
- CA-03: QUANDO o pull request é aberto ENTÃO o sistema DEVE manter o título com tipo, ícone, número e título da issue, as três seções da descrição na mesma ordem, o vínculo com a issue ao fim de "O que muda" e a linha "Aberto pelo agente de issues." no fim. Cobre RN-04.
- CA-04: QUANDO a branch é enviada ENTÃO o sistema DEVE manter os mesmos commits que o agente registrou. Cobre RN-03, RN-04.
- CA-05: QUANDO a branch principal avança enquanto o agente trabalha ENTÃO o sistema DEVE publicar o pacote normalmente. Cobre RN-02.
- CA-06: QUANDO já existe pull request aberto da mesma branch ENTÃO o sistema DEVE aproveitá-lo e apontar o link dele na issue, sem abrir outro. Cobre RN-05.

Casos em que o pull request não é aberto:

- CA-07: QUANDO há branch nova e o agente não gravou a descrição ENTÃO o sistema NÃO DEVE enviar nada e DEVE mostrar o motivo na issue. Cobre RN-11.
- CA-08: QUANDO ocorre um dos casos abaixo ENTÃO o sistema NÃO DEVE abrir pull request, DEVE mostrar o motivo na issue e, ao fim da execução, NÃO DEVE restar branch nova sem pull request. Cobre RN-05.
  - há mais de uma branch nova da issue;
  - a issue deixou de ser pequena;
  - a descrição está vazia, sem uma das seções, com as seções fora de ordem ou com vínculo que fecha issue;
  - a branch não tem nenhuma mudança além da principal;
  - a branch não traz a nota de mudança.
- CA-09: QUANDO não há branch nova da issue ENTÃO o sistema DEVE terminar sem abrir pull request, com o mesmo aviso de hoje na issue. Cobre RN-05.
- CA-10: QUANDO o pacote falta ou não pode ser lido, ou o envio da branch é recusado ENTÃO o sistema NÃO DEVE abrir pull request e DEVE mostrar o motivo na issue. Cobre RN-05.
- CA-10a: QUANDO a branch é enviada, mas o GitHub recusa a criação do pull request ENTÃO o sistema DEVE mostrar o motivo na issue e apagar a branch enviada, como hoje. Cobre RN-05, RN-08.
- CA-11: QUANDO a branch do pacote não segue o padrão de nome da issue, ou já existia antes da execução ENTÃO o sistema NÃO DEVE enviá-la. Cobre RN-05, RN-07.

Nos casos acima, quando o próprio agente também comentou na issue, vale o comportamento de hoje: fica só o comentário dele (ver D-02).

Acompanhamento e conferência:

- CA-12: QUANDO o agente falha ou é cancelado ENTÃO o sistema NÃO DEVE publicar nada e DEVE, mesmo assim, fazer a conferência final, a limpeza e o fim do acompanhamento. Cobre RN-08.
- CA-13: QUANDO a execução termina ENTÃO o sistema DEVE atualizar o mesmo comentário de acompanhamento criado no começo, com os mesmos textos de hoje, incluindo o aviso de limite de uso e os comandos barrados. Cobre RN-06, RN-08.
- CA-14: QUANDO a conferência final roda ENTÃO o sistema DEVE fazer as mesmas checagens de hoje, comparando com os fatos de antes. Cobre RN-08, RN-10.
- CA-15: QUANDO não há issue pequena para tratar ENTÃO o sistema NÃO DEVE rodar nem a etapa do agente nem a de publicação. Cobre RN-01.

Responsabilidades:

- CA-16: QUANDO o agente trabalha ENTÃO o sistema NÃO DEVE lhe dar permissão de enviar branch, e as instruções dele DEVEM dizer que a automação envia. Cobre RN-07.
- CA-17: QUANDO a execução roda ENTÃO o sistema DEVE usar a chave do aplicativo só na etapa de publicação. Cobre RN-09.

## Critérios de sucesso

- Verificável antes do merge: as checagens do projeto passam, e a montagem, a leitura, a validação e o envio do pacote são provados por testes com repositórios locais temporários.
- **Não verificado**: o funcionamento no GitHub Actions. Nada pode ser testado de ponta a ponta antes do merge. Ficam sem prova a passagem do pacote e dos fatos de antes entre as etapas, os valores recebidos quando o agente falha ou é cancelado, as permissões de cada etapa, o envio real da branch, a abertura do pull request e o disparo das checagens nele.
- Depois do merge, confirmar em uma execução real com uma issue pequena que o pull request sai igual aos anteriores e que o comentário de acompanhamento é atualizado. O pull request desta tarefa deve dizer isso em "Como foi verificado".

## Fora do escopo

- Mudar quem publica os comentários, ou o texto deles: a issue deixa isso para depois.
- Mudar a escolha da issue, a classificação de tamanho ou o limite de pull requests abertos: a issue não pede.
- Mudar o formato do pull request: ele deve continuar igual.

## Plano de execução

Um único dev (Dev Ops), em sequência e sem tarefas paralelas. Cada tarefa só começa depois do commit da anterior.

- Fase 1 (sequencial): T1 → T2 → T3 → T4 → T5
- Gate de fase, uma vez ao fim e antes do reviewer: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. O projeto não tem typecheck, build nem formatador. O `actionlint` roda no CI do pull request; rode-o antes, se estiver instalado.

Entre T2 e T4 a suíte passa em cada commit, mas a automação só fica coerente com as três juntas. Como ela só vale a partir da principal, isso não afeta execuções reais.

Os testes citados como alterados mudam porque a regra mudou, e não para passar. Os demais continuam como estão.

## Tarefas

### T1: Montar o pacote do agente

- O quê: criar o script que reúne em uma pasta o conteúdo a publicar.
- Onde: `.github/issue-agent/package-work.js` (novo) e `tests/issue-claude-agent-package-work.test.js` (novo).
- Dev: Dev Ops
- Depende de: nada
- Reaproveita: o padrão de nome e `findIssueBranch` de `open-pull-request.js`; `DATA_NAME` de `execution-report.js`.
- Contrato do pacote (pasta única):
  - `branches.json`: lista dos nomes das branches locais novas da issue, vazia quando não há nenhuma;
  - `work.bundle`: `git bundle` dessas branches a partir de `origin/main`, ausente quando não há commit novo;
  - `pull-request-body.md`: a descrição, ausente quando o agente não a gravou;
  - `report-data.json`: os dados do relatório, ausente quando não houve relatório.
- Atende: RN-03, RN-07, CA-04, CA-08, CA-09
- Pronto quando: com uma, nenhuma e duas branches da issue o pacote sai conforme o contrato; branch sem commit novo aparece na lista e não derruba o script (o git recusa pacote vazio); branch de outra issue, a principal e as que já existiam ficam fora; descrição ausente não é erro.
- Teste: integração, com repositório git temporário. Falha primeiro: "com uma branch nova da issue o pacote traz a branch e a descrição".
- Gate: `node --test tests/issue-claude-agent-package-work.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: pendente

### T2: Validar o pacote, enviar a branch e abrir o pull request

- O quê: fazer o script de abertura ler o pacote, validar tudo, enviar a branch e só então abrir o pull request.
- Onde: `.github/issue-agent/open-pull-request.js` e `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T1
- Reaproveita: `validateDescription`, `buildTitle`, `buildBody`, `checkSize`, `checkChangesetNote`, `createPullRequest` e `recordOutputs`, sem mudar o resultado deles.
- Como encaixa:
  - a ordem é: quantidade e nome da branch, tamanho da issue, descrição, commits além da principal, nota de mudança, envio e abertura;
  - commits e nota de mudança passam a ser lidos do pacote, no repositório local, porque a branch ainda não está no GitHub; a comparação parte do ancestral comum com a principal;
  - o envio é sem forçar, só da branch validada, com os argumentos passados em lista e sem shell;
  - a branch é enviada com o `GITHUB_TOKEN` da etapa, e a criação do pull request continua com `PR_OPEN_TOKEN`; as credenciais entram só por variável de ambiente e não aparecem em mensagem;
  - toda recusa ou falha grava `failure_reason`, como hoje.
- Atende: RN-04, RN-05, RN-07, RN-11, CA-01, CA-03 a CA-11
- Pronto quando: em cada recusa de CA-07, CA-08 e CA-11 o repositório de destino do teste continua sem a branch; no caminho feliz a branch chega com os mesmos commits; pacote ausente ou ilegível e envio recusado dão motivo claro; funciona com a principal à frente do ponto de onde o agente partiu; os nomes das branches são conferidos com o que o pacote realmente traz, e não só com a lista; o pacote é importado para referências separadas, sem trocar os arquivos da cópia limpa, e entra só como conteúdo, sem executar nada dele.
- Teste: integração, com repositório de destino local e API simulada. Falha primeiro: "sem descrição gravada, a branch não é enviada". Testes que mudam por RN-07: os do "fluxo principal" e os dois do "token do dono", que hoje supõem a branch já enviada.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: pendente

### T3: Separar as etapas na automação

- O quê: criar a etapa de publicação e mover para ela tudo o que vem depois do relatório da execução.
- Onde: `.github/workflows/issue-claude-agent.yml`, `tests/issue-claude-agent-workflow.test.js`, `tests/issue-final-check-refs.test.js` e `tests/issue-automations.test.js`.
- Dev: Dev Ops
- Depende de: T2
- Reaproveita: os passos atuais, com os mesmos nomes e a mesma lógica, e `progress-comment.js` sem alteração.
- Contrato entre as etapas:
  - `agent` mantém a foto de antes, o início do acompanhamento, o agente, o aviso de falha e o relatório; depois monta o pacote e o guarda como artefato próprio, separado de `saida-do-agente`, com retenção curta;
  - `agent` expõe como saídas os fatos de antes, gravados por passos anteriores ao agente (`main`, `labels`, `marks`, `agent-comments`, `agent-pulls`, `branches` e `progress-comment-id`), e o resultado do passo do agente;
  - `publish` depende de `select` e `agent`, roda sempre que há `pr_issue`, inclusive com falha ou cancelamento do agente, e parte de checkout de `main` com histórico completo e sem guardar credencial;
  - `publish` recebe as mesmas variáveis do trabalho atual (`PR_ISSUE`, `CLASSIFICATION_MARK` e `PULL_REQUEST_LINE`);
  - a lista `branches` tem várias linhas ou nenhuma, e a saída precisa preservar os dois casos;
  - `publish` recria a pasta de conferência a partir das saídas, recebidas por variável de ambiente, e baixa o pacote sem falhar quando ele não existe;
  - em `publish` ficam, nesta ordem: token do aplicativo, abertura, registro do comentário, conferência final, limpeza e fim do acompanhamento; os dois primeiros só rodam com sucesso do agente, os demais sempre.
- Permissões: `publish` com `contents: write`, `issues: write` e `pull-requests: write`; `agent` com `contents: read`, `issues: write`, `pull-requests: read` e `id-token: write`. O token do aplicativo mantém as permissões atuais.
- Atende: RN-01, RN-02, RN-03, RN-06, RN-08, RN-09, RN-10, CA-01, CA-02, CA-10, CA-12 a CA-15, CA-17
- Pronto quando: os testes provam a dependência, a condição, as permissões exatas e a ordem dos passos; a chave do aplicativo só aparece em `publish`; cada fato de antes vem de passo anterior ao agente; resultado do agente vazio conta como falha; nenhum valor recebido é interpolado em comando; a conferência da principal segue igual à da automação de tamanho.
- Teste: unitário sobre o texto da automação. Falha primeiro: "a etapa de publicação depende do agente e roda mesmo quando ele falha". Testes que mudam por RN-01, RN-08 e RN-09: permissões exatas; os que procuram na etapa do agente os passos movidos; a quantidade de definições da pasta do contexto; a chamada do script de abertura, se os argumentos mudarem; e a leitura da conferência final em `issue-final-check-refs.test.js`.
- Gate: `node --test tests/issue-claude-agent-workflow.test.js tests/issue-final-check-refs.test.js tests/issue-automations.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: pendente

### T4: Tirar do agente o envio da branch

- O quê: retirar a permissão de envio e mudar as instruções para "não envie, a automação envia".
- Onde: `.github/workflows/issue-claude-agent.yml` (ferramentas liberadas), `.github/issue-agent/agent-prompt.md`, `tests/issue-claude-agent-workflow.test.js` e `tests/issue-claude-agent-prompt.test.js`.
- Dev: Dev Ops
- Depende de: T3
- Reaproveita: a estrutura atual das instruções. A frase "nunca envie nada para a branch principal" continua, porque um teste a exige. A lista de proibições fica como está, porque é igual nas duas automações.
- Atende: RN-07, RN-11, CA-16
- Pronto quando: `git push` não está entre as ferramentas liberadas; as instruções mandam commitar, rodar as três checagens e gravar a descrição por último, só com tudo pronto; nenhum trecho manda enviar a branch, incluindo as seções "Se algo der errado", "Se a issue P for maior do que parecia" e "Limites".
- Teste: unitário. Falha primeiro: "o agente não tem permissão de enviar branch". Testes que mudam por RN-07: a lista de subcomandos do git e o que exige a frase "Antes de enviar a branch, rode".
- Gate: `node --test tests/issue-claude-agent-workflow.test.js tests/issue-claude-agent-prompt.test.js tests/issue-automations.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: pendente

### T5: Atualizar o guia do repositório e criar a nota de mudança

- O quê: descrever a etapa de publicação no guia e criar a nota de mudança vazia, porque a mudança é só de CI e automação.
- Onde: `.claude/CLAUDE.md` (linha das automações do agente de issues, único arquivo da pasta editado à mão) e `.changeset/feat-252-separar-publicacao.md` (só as duas linhas de três hifens).
- Dev: Dev Ops
- Depende de: T4
- Reaproveita: o formato de nota vazia descrito no guia.
- Atende: RN-01, RN-07
- Pronto quando: o guia diz que o agente prepara a mudança e uma etapa separada envia a branch e abre o pull request; a nota vazia existe.
- Teste: nenhum, só texto.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: economico
- Status: pendente

## Dúvidas

Nenhuma impede o começo. Cada uma traz o que as tarefas adotam até haver resposta.

Do product-owner:

- Nenhuma.

Só o usuário responde:

- D-01: Só a falta de descrição tem regra explícita de "nada é enviado". As outras recusas de CA-08 também devem acontecer antes do envio? As tarefas adotam que sim. Para quem acompanha a issue o resultado é o mesmo: sem pull request, com o motivo e sem branch sobrando.
- D-02: Se o agente desistir, explicar o motivo em um comentário e deixar uma branch local sem descrição, o que deve acontecer? Hoje a branch não chega a ser enviada, a execução pode terminar bem e fica só o comentário do agente. Com a RN-11, a etapa de publicação recusa a branch e a execução passa a terminar com falha. Na issue continua só o comentário do agente, porque o acompanhamento é apagado quando ele já comentou, e o motivo da recusa aparece só no registro da execução. As tarefas adotam esse resultado.
- D-03: A documentação do agente de issues também está na issue #113. Quem a atualiza depois do merge? Não faz parte das tarefas.
