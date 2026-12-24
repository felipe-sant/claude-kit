# Publicar o trabalho do agente de issues em uma etapa separada

> Status: implementada
> Revisão: aprovada pelo reviewer na segunda rodada (25e51ed), sem achado que bloqueia em aberto, e aprovada pelo qa. O reviewer rodou o `actionlint` 1.7.12, limpo, e o `npm test`, com 1062 testes sem falhas. A execução real no GitHub Actions não foi verificada.
> O usuário aprovou antecipadamente, sem ter lido o texto (relatado na mensagem que pediu esta especificação). As correções da revisão (T6 a T12) também foram aprovadas antecipadamente, conforme a mensagem que as pediu.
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
- RN-11: Sem descrição gravada pelo agente, nada é enviado, e o motivo aparece na issue como hoje, salvo na desistência da RN-12. Fonte: decisão do team-lead.

Regras vindas da revisão, pedidas pelo team-lead:

- RN-12: Quando o agente comentou na issue e não gravou a descrição, é uma desistência reconhecida: nada é enviado e a execução termina com sucesso. Sem comentário, continua terminando com falha. Fonte: revisão (ver D-02).
- RN-13: O nome da branch é validado por inteiro antes de publicar: tipo, número da issue e, no resto, só letras (inclusive acentuadas), números, ponto, sublinhado, hífen e barra. Quem recusa é a etapa de publicação; a etapa do agente continua listando a branch. Fonte: revisão.
- RN-14: Quando o envio é recusado ou o pacote falta ou não pode ser lido, a issue recebe uma frase simples com o próximo passo. O detalhe técnico fica só no registro da execução. Fonte: revisão.

## Critérios de aceite

Publicação:

- CA-01: QUANDO o agente termina com sucesso, com uma branch nova da issue e uma descrição válida ENTÃO o sistema DEVE enviar a branch e abrir o pull request na etapa de publicação. Cobre RN-01, RN-07.
- CA-02: QUANDO a etapa de publicação começa ENTÃO o sistema DEVE partir de uma cópia limpa da branch principal e usar do agente só o pacote. Cobre RN-02, RN-03.
- CA-03: QUANDO o pull request é aberto ENTÃO o sistema DEVE manter o título com tipo, ícone, número e título da issue, as três seções da descrição na mesma ordem, o vínculo com a issue ao fim de "O que muda" e a linha "Aberto pelo agente de issues." no fim. Cobre RN-04.
- CA-04: QUANDO a branch é enviada ENTÃO o sistema DEVE manter os mesmos commits que o agente registrou. Cobre RN-03, RN-04.
- CA-05: QUANDO a branch principal avança enquanto o agente trabalha ENTÃO o sistema DEVE publicar o pacote normalmente. Cobre RN-02.
- CA-06: QUANDO já existe pull request aberto da mesma branch ENTÃO o sistema DEVE aproveitá-lo e apontar o link dele na issue, sem abrir outro. Cobre RN-05.

Casos em que o pull request não é aberto:

- CA-07: QUANDO há branch nova, o agente não gravou a descrição e não comentou na issue ENTÃO o sistema NÃO DEVE enviar nada, DEVE mostrar o motivo na issue e DEVE terminar com falha. Cobre RN-11, RN-12.
- CA-07a: QUANDO o agente comentou na issue nesta execução e não gravou a descrição ENTÃO o sistema NÃO DEVE enviar nada, DEVE terminar a publicação com sucesso e DEVE deixar na issue só o comentário do agente. Vale também quando ele trocou o tamanho da issue e deixou uma branch. Cobre RN-12.
- CA-07b: QUANDO o agente trocou o tamanho da issue, mas não comentou ENTÃO o sistema DEVE terminar com falha, com ou sem branch nova. Cobre RN-12.
- CA-07c: QUANDO o agente comentou na issue e também gravou a descrição ENTÃO o sistema DEVE seguir a publicação normal, com todas as conferências. Cobre RN-12.
- CA-08: QUANDO ocorre um dos casos abaixo e não se trata da desistência de CA-07a ENTÃO o sistema NÃO DEVE abrir pull request, DEVE mostrar o motivo na issue e, ao fim da execução, NÃO DEVE restar branch nova sem pull request. Cobre RN-05.
  - há mais de uma branch nova da issue;
  - a issue deixou de ser pequena;
  - a descrição está vazia, sem uma das seções, com as seções fora de ordem ou com vínculo que fecha issue;
  - a branch não tem nenhuma mudança além da principal;
  - a branch não traz a nota de mudança.
- CA-09: QUANDO não há branch nova da issue ENTÃO o sistema DEVE terminar sem abrir pull request, com o mesmo aviso de hoje na issue. Cobre RN-05.
- CA-10: QUANDO o pacote falta ou não pode ser lido, ou o envio da branch é recusado ENTÃO o sistema NÃO DEVE abrir pull request, DEVE mostrar na issue uma frase simples com o próximo passo e DEVE deixar o detalhe técnico só no registro da execução. Cobre RN-05, RN-14.
- CA-10a: QUANDO a branch é enviada, mas o GitHub recusa a criação do pull request ENTÃO o sistema DEVE mostrar o motivo na issue, terminar com falha e apagar a branch enviada, como hoje. Cobre RN-05, RN-08.
- CA-11: QUANDO a branch do pacote não segue o padrão de nome da issue, ou já existia antes da execução ENTÃO o sistema NÃO DEVE enviá-la, e o motivo mostrado NÃO DEVE repetir o nome recebido. Cobre RN-05, RN-07, RN-13.
- CA-11a: QUANDO o nome da branch segue o padrão e tem letra acentuada ENTÃO o sistema DEVE publicá-la, reconhecer o pull request já aberto dela e, se ela sobrar sem pull request, apagá-la. Cobre RN-13.
- CA-11b: QUANDO a nota de mudança tem acento no nome, ou a branch também renomeia arquivos ENTÃO o sistema DEVE reconhecer a nota. Cobre RN-05.
- CA-11c: QUANDO a branch já existe no GitHub com commits diferentes ENTÃO o sistema NÃO DEVE sobrescrevê-la. Cobre RN-07.
- CA-11d: QUANDO a etapa do agente não consegue reunir os commits ENTÃO o sistema DEVE tratar o pacote como ausente ou ilegível (CA-10), e não mostrar outro motivo. Cobre RN-03, RN-14.

Nos casos acima, quando o próprio agente também comentou na issue, fica só o comentário dele, como hoje. Com esse comentário, a execução termina com sucesso na desistência (CA-07a) e quando não há branch nova (CA-09); nos outros casos termina com falha.

Acompanhamento e conferência:

- CA-12: QUANDO o agente falha ou é cancelado ENTÃO o sistema NÃO DEVE publicar nada e DEVE, mesmo assim, fazer a conferência final, a limpeza e o fim do acompanhamento. Cobre RN-08.
- CA-13: QUANDO a execução termina ENTÃO o sistema DEVE atualizar o mesmo comentário de acompanhamento criado no começo, com os mesmos textos de hoje, incluindo o aviso de limite de uso e os comandos barrados. Cobre RN-06, RN-08.
- CA-13a: QUANDO a lista de comandos barrados traz algo que não é texto ENTÃO o sistema DEVE ignorar esse item e atualizar o acompanhamento com os demais. Cobre RN-08.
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
- Fase 2, correções da revisão (sequencial): T6 → T7 → T8 → T9 → T10 → T11 → T12
- Gate de fase, uma vez ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. O projeto não tem typecheck, build nem formatador. O `actionlint` roda no CI do pull request; rode-o antes, se estiver instalado.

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
- Status: feita (9371775). Falhou antes: "com uma branch nova da issue o pacote traz a branch e a descrição", por módulo inexistente. Gate final da fase, em d21d66c, relatado pelo dev: lint ok, `npm test` com 1044 testes sem falhas, `ai-sync --check` ok e `actionlint` limpo. Gate por tarefa não relatado. Sem typecheck no projeto.

### T2: Validar o pacote, enviar a branch e abrir o pull request

- O quê: fazer o script de abertura ler o pacote, validar tudo, enviar a branch e só então abrir o pull request.
- Onde: `.github/issue-agent/open-pull-request.js` e `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T1
- Reaproveita: `validateDescription`, `buildTitle`, `buildBody`, `checkSize`, `checkChangesetNote`, `createPullRequest` e `recordOutputs`, sem mudar o resultado deles.
- Como encaixa:
  - a ordem é: quantidade e nome da branch, tamanho da issue, descrição, commits além da principal, nota de mudança, envio e abertura (a T9 põe a desistência antes do tamanho);
  - commits e nota de mudança passam a ser lidos do pacote, no repositório local, porque a branch ainda não está no GitHub; a comparação parte do ancestral comum com a principal;
  - o envio é sem forçar, só da branch validada, com os argumentos passados em lista e sem shell;
  - a branch é enviada com o `GITHUB_TOKEN` da etapa, e a criação do pull request continua com `PR_OPEN_TOKEN`; as credenciais entram só por variável de ambiente e não aparecem em mensagem;
  - toda recusa ou falha grava `failure_reason`, como hoje.
- Atende: RN-04, RN-05, RN-07, RN-11, CA-01, CA-03 a CA-11
- Pronto quando: em cada recusa de CA-07, CA-08 e CA-11 o repositório de destino do teste continua sem a branch; no caminho feliz a branch chega com os mesmos commits; pacote ausente ou ilegível e envio recusado dão motivo claro; funciona com a principal à frente do ponto de onde o agente partiu; os nomes das branches são conferidos com o que o pacote realmente traz, e não só com a lista; o pacote é importado para referências separadas, sem trocar os arquivos da cópia limpa, e entra só como conteúdo, sem executar nada dele.
- Teste: integração, com repositório de destino local e API simulada. Falha primeiro: "sem descrição gravada, a branch não é enviada". Testes que mudam por RN-07: os do "fluxo principal" e os dois do "token do dono", que hoje supõem a branch já enviada.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (8949349). 18 falhas antes, como "sem descrição gravada, a branch não é enviada". Gate final da fase, em d21d66c, relatado pelo dev: lint ok, `npm test` com 1044 testes sem falhas, `ai-sync --check` ok e `actionlint` limpo. Gate por tarefa não relatado. Sem typecheck no projeto.

### T3: Separar as etapas na automação

- O quê: criar a etapa de publicação e mover para ela tudo o que vem depois do relatório da execução.
- Onde: `.github/workflows/issue-claude-agent.yml`, `tests/issue-claude-agent-workflow.test.js`, `tests/issue-final-check-refs.test.js` e `tests/issue-automations.test.js`.
- Dev: Dev Ops
- Depende de: T2
- Reaproveita: os passos atuais, com os mesmos nomes e a mesma lógica, e `progress-comment.js` sem alteração nesta tarefa (a T11 o altera).
- Contrato entre as etapas:
  - `agent` mantém a foto de antes, o início do acompanhamento, o agente, o aviso de falha e o relatório; depois monta o pacote e o guarda como artefato próprio, separado de `saida-do-agente`, com retenção curta;
  - `agent` expõe como saídas os fatos de antes, gravados por passos anteriores ao agente (`main`, `labels`, `marks`, `agent-comments`, `agent-pulls`, `branches` e `progress-comment-id`), e o resultado do passo do agente;
  - `publish` depende de `select` e `agent`, roda sempre que há `pr_issue`, inclusive com falha ou cancelamento do agente, e parte de checkout de `main` com histórico completo e sem guardar credencial;
  - `publish` recebe as mesmas variáveis do trabalho atual (`PR_ISSUE`, `CLASSIFICATION_MARK` e `PULL_REQUEST_LINE`);
  - a lista `branches` tem várias linhas ou nenhuma, e a saída precisa preservar os dois casos;
  - `publish` recria a pasta de conferência a partir das saídas, recebidas por variável de ambiente, e baixa o pacote sem falhar quando ele não existe;
  - em `publish` ficam, nesta ordem: token do aplicativo, abertura, registro do comentário, conferência final, limpeza e fim do acompanhamento; os dois primeiros só rodam com sucesso do agente, os demais sempre. A T9 muda essa ordem: o registro do comentário passa para antes da abertura.
- Permissões: `publish` com `contents: write`, `issues: write` e `pull-requests: write`; `agent` com `contents: read`, `issues: write`, `pull-requests: read` e `id-token: write`. O token do aplicativo mantém as permissões atuais.
- Atende: RN-01, RN-02, RN-03, RN-06, RN-08, RN-09, RN-10, CA-01, CA-02, CA-10, CA-12 a CA-15, CA-17
- Pronto quando: os testes provam a dependência, a condição, as permissões exatas e a ordem dos passos; a chave do aplicativo só aparece em `publish`; cada fato de antes vem de passo anterior ao agente; resultado do agente vazio conta como falha; nenhum valor recebido é interpolado em comando; a conferência da principal segue igual à da automação de tamanho.
- Teste: unitário sobre o texto da automação. Falha primeiro: "a etapa de publicação depende do agente e roda mesmo quando ele falha". Testes que mudam por RN-01, RN-08 e RN-09: permissões exatas; os que procuram na etapa do agente os passos movidos; a quantidade de definições da pasta do contexto; a chamada do script de abertura, se os argumentos mudarem; e a leitura da conferência final em `issue-final-check-refs.test.js`.
- Gate: `node --test tests/issue-claude-agent-workflow.test.js tests/issue-final-check-refs.test.js tests/issue-automations.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (137d6fa). Falhou antes: "a etapa de publicação depende do agente e roda mesmo quando ele falha", porque a etapa não existia. Gate final da fase, em d21d66c, relatado pelo dev: lint ok, `npm test` com 1044 testes sem falhas, `ai-sync --check` ok e `actionlint` limpo. Gate por tarefa não relatado. Sem typecheck no projeto.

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
- Status: feita (d101fad). Falharam antes: "o agente não tem permissão de enviar branch" e 3 testes das instruções. Gate final da fase, em d21d66c, relatado pelo dev: lint ok, `npm test` com 1044 testes sem falhas, `ai-sync --check` ok e `actionlint` limpo. Gate por tarefa não relatado. Sem typecheck no projeto.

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
- Status: feita (d21d66c). Só texto, sem teste próprio. Gate final da fase, em d21d66c, relatado pelo dev: lint ok, `npm test` com 1044 testes sem falhas, `ai-sync --check` ok e `actionlint` limpo. Gate por tarefa não relatado. Sem typecheck no projeto.

### T6: Validar o nome da branch por inteiro

- O quê: a publicação confere o nome completo da branch e o usa codificado nos endereços.
- Onde: `.github/issue-agent/open-pull-request.js`, `.github/workflows/issue-claude-agent.yml` (passo "Limpeza"), `tests/issue-claude-agent-open-pull-request.test.js`, `tests/issue-claude-agent-workflow.test.js` e `tests/issue-claude-agent-package-work.test.js`.
- Dev: Dev Ops
- Depende de: T5
- Reaproveita: `COMMIT_TYPES` e `choosePackageBranch`. `newIssueBranches` também é usado pelo empacotador e continua como está; a validação completa entra só na publicação.
- Atende: RN-13, CA-06, CA-11, CA-11a
- Pronto quando: nome com caractere fora da lista da RN-13 é recusado antes de qualquer envio, sem aparecer no motivo; o empacotador ainda lista essa branch; nome com acento é publicado; a branch vai codificada na busca de pull request aberto e na exclusão da Limpeza, em que a barra continua separando as partes do nome.
- Teste: integração na publicação e no empacotador, unitário na automação. Falha primeiro: "nome com caractere fora do permitido é recusado sem ser repetido no motivo". Muda porque a regra mudou (RN-13): o teste da limpeza que fixa o comando exato de exclusão.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-workflow.test.js tests/issue-claude-agent-package-work.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (0d6205a). Falhou antes: "nome com caractere fora do permitido é recusado sem ser repetido no motivo". Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

### T7: Cobrir com teste o que já funciona

- O quê: acrescentar os testes que faltam, sem mudar o código.
- Onde: `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T6
- Reaproveita: `buildPackage`, `publish` (que já aceita `createStatus`) e o repositório de destino local.
- Atende: CA-01, CA-10a, CA-11c
- Pronto quando: há teste de que o envio não é forçado (destino com commits diferentes continua intacto), de que o envio usa a credencial da etapa e de que a recusa da criação do pull request termina com falha e com o motivo gravado; cada um falha na prova por mutação, e nada da prova fica no código.
- Teste: integração. Como o comportamento já existe, a prova é por mutação: forçar o envio, retirar a credencial e engolir o erro da criação.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (64d405f). Prova por mutação: forçar o envio, retirar a credencial e engolir o erro da criação derrubam cada um o seu teste. Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

### T8: Reconhecer nota de mudança com acento no nome

- O quê: ler a lista de arquivos da branch com a saída do git separada por nulo.
- Onde: `.github/issue-agent/open-pull-request.js` (`branchFiles`) e `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T7
- Reaproveita: `DIFF_STATUSES` e `checkChangesetNote`, sem mudar o resultado deles.
- Atende: CA-08, CA-11b
- Pronto quando: nota com acento é reconhecida; na renomeação, que traz dois nomes, vale o novo e os arquivos seguintes são lidos certo; nota só renomeada ou modificada continua sem contar.
- Teste: integração. Falha primeiro: "nota de mudança com acento no nome é reconhecida". Incluir um caso com renomeação e nota na mesma branch.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (594deb4). Falhou antes: "nota de mudança com acento no nome é reconhecida". Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

### T9: Reconhecer a desistência do agente

- O quê: terminar a publicação com sucesso, sem enviar nada, quando o agente comentou e não gravou a descrição.
- Onde: `.github/issue-agent/open-pull-request.js`, `.github/workflows/issue-claude-agent.yml` (ordem dos passos de `publish`), `tests/issue-claude-agent-open-pull-request.test.js` e `tests/issue-claude-agent-workflow.test.js`.
- Dev: Dev Ops
- Depende de: T8
- Reaproveita: o passo "Registro do comentário do agente" e o arquivo `agent-commented` que ele grava na pasta de conferência (`AGENT_COMMENTED_FILE`).
- Atende: RN-11, RN-12, CA-07, CA-07a, CA-07b, CA-07c
- Pronto quando: o registro do comentário roda antes da abertura, que lê o resultado dele; a desistência é decidida logo depois de ler a lista de branches do pacote e antes das conferências de nome, quantidade e tamanho; ela não grava motivo de falha nem link; pacote ausente ou ilegível não conta como desistência; se o registro falhar, a abertura ainda roda e vale o caso sem comentário; a conferência final não muda.
- Teste: integração na publicação e unitário na automação. Falha primeiro: "com comentário do agente e sem descrição, nada é enviado e a publicação termina bem". Cobrir também sem comentário, com troca de tamanho nos dois casos e com comentário mais descrição. Mudam porque a regra mudou (RN-12): os testes que fixam o registro depois da abertura e a ordem dos passos da publicação.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-workflow.test.js tests/issue-final-check-refs.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (5e2f5c1). Falhou antes: "com comentário do agente e sem descrição, nada é enviado e a publicação termina bem". Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

### T10: Dar mensagem simples quando o envio ou o pacote falha

- O quê: separar a frase que vai para a issue do detalhe técnico.
- Onde: `.github/issue-agent/open-pull-request.js` e `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T9
- Reaproveita: `Refusal` e `recordOutputs`.
- Atende: RN-14, CA-10
- Pronto quando: `failure_reason` traz só a frase simples com o próximo passo (rodar o agente de novo nesta issue e, se repetir, abrir o registro da execução); a resposta do git aparece só no registro da execução, sem credencial; os outros motivos não mudam.
- Teste: integração. Falha primeiro: "envio recusado grava uma frase simples, sem a resposta do git". Mudam porque a regra mudou (RN-14): os testes de envio recusado, de pacote ausente e de pacote de commits ilegível, se o texto que conferem mudar.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (bbeaa4c). Falhou antes: "envio recusado grava uma frase simples, sem a resposta do git". Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

### T11: Ignorar comando barrado que não é texto

- O quê: descartar esses itens ao ler os dados do relatório no fim do acompanhamento.
- Onde: `.github/issue-agent/progress-comment.js` (`readReportData`) e `tests/issue-claude-agent-progress-comment.test.js`.
- Dev: Dev Ops
- Depende de: T10
- Reaproveita: a leitura tolerante que já existe na função.
- Atende: CA-13, CA-13a
- Pronto quando: com itens de texto e de outros tipos, o comentário é atualizado e lista e conta só os de texto; só com itens de outros tipos, vale o texto de quando não há comando barrado.
- Teste: unitário. Falha primeiro: "comando barrado que não é texto é ignorado e o acompanhamento é atualizado".
- Gate: `node --test tests/issue-claude-agent-progress-comment.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: economico
- Status: feita (b94abbe). Falhou antes: "comando barrado que não é texto é ignorado e o acompanhamento é atualizado". Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

### T12: Gravar a lista de branches por último no pacote

- O quê: mudar a ordem de gravação: descrição e relatório, depois o pacote de commits e, por fim, a lista de branches.
- Onde: `.github/issue-agent/package-work.js` e `tests/issue-claude-agent-package-work.test.js`.
- Dev: Dev Ops
- Depende de: T11
- Reaproveita: as gravações atuais, sem mudar o contrato do pacote.
- Atende: RN-03, CA-10, CA-11d, CA-13
- Pronto quando: se reunir os commits falhar, o relatório já está no pacote e a lista de branches não está, e por isso a publicação o trata como ausente ou ilegível; no caminho normal o pacote sai igual.
- Teste: integração. Falha primeiro: "se o pacote de commits falha, o relatório fica e a lista de branches não é gravada".
- Gate: `node --test tests/issue-claude-agent-package-work.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: economico
- Status: feita (18acfa7). Falhou antes: "se o pacote de commits falha, o relatório fica e a lista de branches não é gravada". Gate final da fase, em 18acfa7, relatado pelo dev: lint ok, `npm test` com 1062 testes sem falhas e `ai-sync --check` ok; o `actionlint` não rodou, por não estar instalado. Gate por tarefa não relatado. Sem typecheck no projeto.

## Dúvidas

Nenhuma impede o começo. Cada uma traz o que as tarefas adotam até haver resposta.

Do product-owner:

- Nenhuma.

Só o usuário responde:

- D-01: Só a falta de descrição tem regra explícita de "nada é enviado". As outras recusas de CA-08 também devem acontecer antes do envio? As tarefas adotam que sim. Para quem acompanha a issue o resultado é o mesmo: sem pull request, com o motivo e sem branch sobrando.
- D-02 (decidida na revisão, a pedido do team-lead): Se o agente comentar na issue e não gravar a descrição, o que acontece? A publicação não envia nada e termina com sucesso. Porquê: ele parou e explicou, quem acompanha a issue já tem o motivo, e uma falha seria um alarme falso. Sem comentário, continua falhando, inclusive quando ele só trocou o tamanho da issue, o que a conferência final já reprova. Porquê: ninguém saberia pela issue por que o trabalho parou, e a falha é o que chama a atenção. Substitui a decisão anterior, em que os dois casos falhavam.
- D-03: A documentação do agente de issues também está na issue #113. Quem a atualiza depois do merge? Não faz parte das tarefas.
