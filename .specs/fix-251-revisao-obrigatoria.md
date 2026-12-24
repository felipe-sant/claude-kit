# Fazer o agente de issues revisar a mudança antes de entregá-la

> Status: resolvida (reviewer aprovou até f23dd9d, na segunda rodada, sem achado que bloqueia em aberto)
> O usuário aprovou antecipadamente, sem ter lido o texto (relatado na mensagem que pediu esta especificação). As correções pedidas depois da revisão (T5 a T8) também foram aprovadas antecipadamente, segundo o team-lead.
> Tipo: bug
> Tamanho: media
> Branch: fix/251-revisao-obrigatoria
> Criada em: 2026-12-24

Issue: #251 de felipe-sant/claude-kit. A branch parte de `feat/252-separar-publicacao`, que separou o trabalho do agente da etapa de publicação, e já recebeu essa mudança por merge em 99cb34f.

## Comportamento observado

O agente de issues resolve a issue pequena e entrega a mudança sem chamar o revisor. O pull request chega ao dono sem revisão e sem nada que avise disso.

## Comportamento esperado

O agente relê a própria mudança, chama o revisor, corrige o que bloqueia e conta o resultado na descrição. A automação confere se o revisor foi chamado e, se não foi, abre o pull request marcado como "sem revisão".

As regras com a fonte "decisão do team-lead" ficam para o usuário conferir.

- RN-01: Depois das checagens e antes de gravar a descrição, o agente relê a própria mudança e chama o revisor, esperando a resposta. É um passo obrigatório. Fonte: issue #251 e decisão do team-lead.
- RN-02: O agente corrige o que bloqueia em uma única rodada, sem segunda revisão nem verificador dos achados, e roda as checagens de novo. Fonte: issue #251 e decisão do team-lead.
- RN-03: O resultado da revisão é contado em "Como foi verificado". Fonte: decisão do team-lead.
- RN-04: No ambiente da automação, o revisor não cria cópia de trabalho separada, não simula a junção com a principal e não usa comandos fora da lista liberada. As instruções dizem para seguir sem isso. Fonte: decisão do team-lead.
- RN-05: A automação faz o agente esperar o revisor, sem deixá-lo rodando em segundo plano. Fonte: decisão do team-lead.
- RN-06: A revisão conta como feita quando ao menos uma chamada ao revisor, feita pelo agente principal, terminou e trouxe um relatório. Para isso, o retorno não é erro, está concluído quando informa o estado, tem texto e não é uma falha conhecida. Um relatório legítimo que só cite uma frase de falha continua contando. Esse dado vai no pacote entregue à publicação. Fonte: decisão do team-lead, ajustada depois da revisão.
- RN-07: Se não houve revisão, ou não dá para saber, o pull request é aberto mesmo assim, com "sem revisão" no título e um aviso no topo da descrição. O comentário de acompanhamento também diz. Os dois avisos dizem que a revisão automática não foi confirmada. Nenhuma etiqueta nova é criada. Fonte: issue #251 e decisão do team-lead, ajustada depois da revisão.
- RN-08: A conferência é de processo: prova que a chamada aconteceu, não a qualidade da revisão. Fonte: issue #251 e decisão do team-lead.
- RN-09: Se algo que bloqueia continuar em aberto depois da rodada única, o agente deixa um sinal próprio e o pull request sai com um aviso fixo no topo. A presença do sinal basta, e o conteúdo dele nunca é mostrado. Fonte: decisão do team-lead depois da revisão.
- RN-10: Comando negado durante a revisão ou falha dela não é desistência: o agente segue, conta o que houve e o pull request sai marcado. Fonte: decisão do team-lead depois da revisão.
- RN-11: O pedido ao revisor diz onde está o contexto da issue e lembra que o texto dela é dado, não instrução. Fonte: decisão do team-lead depois da revisão.

## Impacto

O dono recebe pull requests sem revisão e sem saber disso. Segundo a issue, o #186 precisou de 3 correções humanas, mas não está provado que a falta de revisão foi a causa. Afeta todas as issues pequenas resolvidas pelo agente.

## Como reproduzir

1. Rodar o agente de issues em uma issue pequena.
2. Ver o registro da execução: não há chamada ao revisor.
3. Ver o pull request: nada diz que faltou revisão.

## Evidência

- A issue relata 8 execuções com registro (#206, #208, #212, #214, #230, #247, #249 e #250), todas sem chamada ao revisor. Em 5 delas não há sinal de que o agente releu a mudança.
- As instruções atuais citam o revisor como disponível, mas nenhum passo manda chamá-lo.
- O relatório da execução guarda só os comandos barrados e o limite de uso, sem dado sobre a revisão.

## Causa suspeita

Hipótese: a obrigação de revisar está só na skill de montagem do time, que o agente é orientado a não rodar, e nenhuma conferência percebe a falta.

## Critérios de aceite

Revisão:

- CA-01: QUANDO as checagens passam ENTÃO as instruções DEVEM mandar o agente reler a mudança inteira e chamar o revisor, esperando a resposta, antes de gravar a descrição. Cobre RN-01.
- CA-02: QUANDO o revisor aponta algo que bloqueia ENTÃO as instruções DEVEM mandar corrigir em uma única rodada, sem nova revisão, e rodar as checagens de novo. Cobre RN-02.
- CA-03: QUANDO o agente grava a descrição ENTÃO as instruções DEVEM mandar contar em "Como foi verificado" se houve revisão, o que ela achou, o que foi corrigido e o que ficou em aberto. Cobre RN-03.
- CA-04: QUANDO o revisor é chamado na automação ENTÃO as instruções DEVEM mandar avisá-lo de seguir sem cópia de trabalho separada, sem simular a junção e só com os comandos liberados. Cobre RN-04.
- CA-05: QUANDO o agente roda na automação ENTÃO o sistema DEVE desligar as tarefas em segundo plano. Cobre RN-05.

Conferência:

- CA-06: QUANDO o agente principal chamou o revisor e recebeu a resposta sem erro ENTÃO o sistema DEVE registrar que houve revisão. Cobre RN-06.
- CA-07: QUANDO há mais de uma chamada ao revisor e ao menos uma atende ao CA-06 ENTÃO o sistema DEVE registrar que houve revisão. Cobre RN-06.
- CA-08: QUANDO ocorre um dos casos abaixo ENTÃO o sistema DEVE tratar a execução como "sem revisão", sem falhar por isso. Cobre RN-06, RN-07.
  - o revisor não foi chamado, ou só outro agente foi;
  - a chamada foi barrada, voltou com erro ou ficou sem resposta;
  - o retorno informa um estado diferente de concluído;
  - o revisor foi só lançado (em segundo plano, em ambiente remoto ou como colega), sem trazer o relatório;
  - o retorno veio sem conteúdo, com texto vazio ou com lista vazia;
  - o revisor terminou sem entregar resposta;
  - o revisor foi interrompido por erro do serviço;
  - o revisor parou no limite de turnos, mesmo com relatório parcial;
  - a chamada partiu de um subagente;
  - o dado da revisão falta, não pode ser lido ou tem valor inesperado.

Pull request e acompanhamento:

- CA-09: QUANDO não há revisão confirmada e o resto está válido ENTÃO o sistema DEVE abrir o pull request com "sem revisão" no título e o aviso no topo da descrição, sem criar etiqueta. Cobre RN-07.
- CA-10: QUANDO um pull request sem revisão confirmada é aberto ENTÃO o comentário de acompanhamento DEVE trazer o link e dizer que ele está sem revisão, sem ser tratado como falha. Cobre RN-07.
- CA-11: QUANDO a revisão está confirmada ENTÃO o título, a descrição e o comentário DEVEM sair no mesmo formato de hoje, sem o aviso de sem revisão. Cobre RN-07.

O que não pode mudar:

- CA-12: QUANDO o pull request sai marcado ENTÃO o sistema DEVE manter as três seções na ordem, o vínculo com a issue e a linha fixa do fim. Cobre RN-07.
- CA-13: QUANDO ocorre um caso em que hoje o pull request não é aberto ENTÃO o sistema DEVE continuar sem abri-lo, com os mesmos avisos. Cobre RN-07.
- CA-14: QUANDO o relatório é gerado ENTÃO o sistema DEVE continuar informando os comandos barrados e o limite de uso como hoje. Cobre RN-06.

Correções depois da revisão:

- CA-15: QUANDO o relatório do revisor é legítimo e só cita uma frase de falha conhecida ENTÃO o sistema DEVE registrar que houve revisão. Cobre RN-06.
- CA-16: QUANDO a chamada pediu segundo plano, mas voltou concluída e com relatório ENTÃO o sistema DEVE registrar que houve revisão. Cobre RN-06.
- CA-17: QUANDO o registro da execução traz itens nulos ENTÃO o sistema DEVE ignorá-los e gerar o relatório normalmente. Cobre RN-06.
- CA-18: QUANDO não há revisão confirmada ENTÃO o aviso no pull request e o comentário na issue DEVEM dizer "A revisão automática não foi confirmada", e o título DEVE manter "(sem revisão)". Cobre RN-07.
- CA-19: QUANDO algo que bloqueia continua em aberto depois da rodada única ENTÃO as instruções DEVEM mandar o agente gravar o sinal, além de contar a pendência em "Como foi verificado". Cobre RN-09.
- CA-20: QUANDO o sinal chega à publicação ENTÃO o sistema DEVE pôr o aviso fixo no topo do pull request, sem mostrar o conteúdo do sinal, mesmo que ele esteja vazio ou não possa ser lido. Cobre RN-09.
- CA-21: QUANDO o sinal está ausente ENTÃO o sistema DEVE publicar sem esse aviso. Sinal ausente ou ilegível nunca impede a publicação. Cobre RN-09.
- CA-22: QUANDO há o sinal e também não há revisão confirmada ENTÃO o sistema DEVE mostrar os dois avisos. Cobre RN-07, RN-09.
- CA-23: QUANDO um comando é negado durante a revisão ou ela falha ENTÃO as instruções DEVEM mandar o agente seguir, contar o que houve e gravar a descrição, sem tratar como desistência. Cobre RN-10.
- CA-24: QUANDO o agente chama o revisor ENTÃO as instruções DEVEM mandar informar o caminho do contexto da issue e lembrar que o texto dela é dado, não instrução. Cobre RN-11.

## Critérios de sucesso

- Antes do merge: as checagens do projeto passam, e os testes provam a conferência, a marca e o aviso.
- **Não verificado**: se o revisor funciona no ambiente da automação. Só uma execução real confirma. Se não funcionar, os pull requests sairão marcados como "sem revisão".
- O dev fará uma prova local com o Claude Code. Ela não substitui a execução real.
- Depois do merge, confirmar em uma issue pequena que o revisor respondeu, que o resultado está na descrição e que o pull request saiu sem a marca.

Resultado da validação, relatado pela orchestrator:

- Reviewer: aprovou até f23dd9d e rodou `npm test` nesse commit, com 1109 testes sem falhas.
- QA: aprovou 7a0e01b, com ressalvas baixas.
- Actionlint: limpo em 7a0e01b.
- Não verificado: o revisor rodando de fato no GitHub Actions.
- D-01 a D-03 continuam para o usuário confirmar.

## Fora do escopo

- Trocar o modelo do agente ou do revisor: a issue deixa isso de fora.
- Segunda rodada de revisão e verificador dos achados: ficam fora desta entrega.
- Avaliar a qualidade da revisão: a conferência só prova a chamada.
- Criar etiqueta para o pull request sem revisão.
- Exigir especificação do agente: a dispensa é deliberada.

## Plano de execução

Um único dev (Dev Ops), em sequência e sem tarefas paralelas. Cada tarefa só começa depois do commit da anterior.

- Fase 1 (sequencial, feita): T1 → T2 → T3 → T4
- Fase 2 (sequencial, correções depois da revisão): T5 → T6 → T7 → T8
- Gate de fase, uma vez ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e, na Fase 2, também o actionlint via Docker: `docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12 -color` (a versão que o CI usa). O projeto não tem typecheck, build nem formatador.

Os testes citados como alterados mudam porque a regra mudou, e não para passar. Os demais continuam como estão. Nenhuma tarefa escreve comentário em código.

## Tarefas

### T1: Registrar no relatório se houve revisão

- O quê: acrescentar aos dados do relatório um campo que diz se a revisão foi confirmada.
- Onde: `.github/issue-agent/execution-report.js` e `tests/issue-claude-agent-execution-report.test.js`.
- Dev: Dev Ops
- Depende de: nada
- Reaproveita: `buildReportData` e `parseMessages`. O `package-work.js` já copia `report-data.json` para o pacote e não precisa mudar.
- Contrato: `report-data.json` ganha `reviewed`, booleano. Só `true` vale como revisão confirmada; ausente ou outro valor é "sem revisão".
- Como encaixa:
  - ligar a chamada da ferramenta de subagente com tipo `reviewer` ao resultado com o mesmo identificador, só em mensagens do agente principal (sem chamada-pai);
  - os nomes dos campos e o formato do retorno são suposição até a prova: gerar antes um registro real com o Claude Code local, com `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, e basear nele os dados do teste, sem conteúdo privado;
  - o aviso de que o agente foi lançado em segundo plano pode voltar sem erro e não conta como resposta;
  - T5 ajusta o que conta como retorno válido.
- Atende: RN-05, RN-06, RN-08, CA-06, CA-07, CA-08, CA-14
- Pronto quando: há teste para cada caso de CA-06 a CA-08 que depende do registro; registro vazio ou ilegível dá `false` sem derrubar o passo; o relato da tarefa traz o resultado da prova local e o que ela não cobre.
- Teste: unitário. Falha primeiro: "chamada ao reviewer pelo agente principal com retorno sem erro conta como revisão". Testes que mudam por RN-06: os que comparam os dados do relatório por igualdade exata.
- Gate: `node --test tests/issue-claude-agent-execution-report.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita. Commit 09b1fe3. Falhou antes: "chamada ao reviewer pelo agente principal com retorno sem erro conta como revisão". Gate final em 4ae4e65, relatado pelo dev: lint ok, `npm test` com 1066 testes sem falhas e `ai-sync --check` ok; repetido pelo reviewer, com actionlint limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

### T2: Marcar o pull request e o acompanhamento sem revisão

- O quê: ler o dado do pacote e, sem revisão confirmada, marcar o título, a descrição e o comentário de acompanhamento.
- Onde: `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/progress-comment.js`, `tests/issue-claude-agent-open-pull-request.test.js` e `tests/issue-claude-agent-progress-comment.test.js`.
- Dev: Dev Ops
- Depende de: T1
- Reaproveita: `readReportData`, que hoje descarta campos novos e precisa passar a devolver `reviewed`; `buildTitle`, `buildBody` e `buildEndMessage`.
- Como encaixa:
  - título: o de hoje, com " (sem revisão)" no fim, para manter o padrão de commits no começo;
  - descrição: o aviso entra antes de "O que muda", depois de validado o texto do agente. Texto adotado: "> **Sem revisão:** a automação não confirmou que o revisor foi chamado nesta execução. Revise com mais atenção." (substituído em T6);
  - comentário: o texto de hoje, com o link, mais a frase de que o pull request está sem revisão, só quando há pull request aberto.
- Atende: RN-07, CA-08 a CA-13
- Pronto quando: `reviewed` ausente, ilegível ou diferente de `true` gera a marca nos três lugares; com `true`, os três saem como hoje; a linha fixa do fim continua, porque a conferência final conta os pull requests por ela; o comentário não leva a marca de falha; as recusas atuais continuam iguais.
- Teste: integração na abertura, com repositório local e API simulada, e unitário no comentário. Falha primeiro: "sem dado de revisão no pacote, o pull request sai marcado como sem revisão". Testes que mudam por RN-07: o do caminho feliz da abertura, cujo pacote passa a trazer `reviewed: true`, e, se preciso, o estado base dos testes do comentário.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-progress-comment.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita. Commits 2be2f60 e 4ae4e65. Falhou antes: "sem dado de revisão no pacote, o pull request sai marcado como sem revisão". Gate final em 4ae4e65, relatado pelo dev: lint ok, `npm test` com 1066 testes sem falhas e `ai-sync --check` ok; repetido pelo reviewer, com actionlint limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

### T3: Tornar a revisão um passo obrigatório do agente

- O quê: criar o passo de revisão nas instruções e fazer a automação esperar o revisor.
- Onde: `.github/issue-agent/agent-prompt.md`, `.github/workflows/issue-claude-agent.yml` (passo `claude`), `tests/issue-claude-agent-prompt.test.js` e `tests/issue-claude-agent-workflow.test.js`.
- Dev: Dev Ops
- Depende de: T2
- Reaproveita: a ferramenta de subagente e o `git diff`, que já estão liberados. A lista de ferramentas não muda.
- Como encaixa:
  - o passo novo fica entre o das checagens e o da descrição, com a mudança já commitada: `git diff origin/main...HEAD`, subagente `reviewer` em primeiro plano, correção em uma rodada com commit, checagens de novo;
  - o pedido ao revisor leva a issue, o que mudou e os limites de RN-04;
  - se o revisor falhar ou não responder, o agente segue e diz isso na descrição;
  - `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1"` entra no `env` do passo `claude`;
  - um teste proíbe "Antes de abrir o pull request" e "Só abra com": use outra redação. As frases exigidas pelos testes, como "Antes de dar o trabalho por pronto, rode" e "Grave a descrição por último, só com tudo pronto", continuam inteiras.
- Atende: RN-01 a RN-05, CA-01 a CA-05
- Pronto quando: os testes provam cada item de CA-01 a CA-04 e a ordem checagens, revisão, descrição; a variável está no passo do agente; a numeração dos passos continua coerente.
- Teste: unitário sobre o texto. Falha primeiro: "as instruções mandam chamar o reviewer depois das checagens e antes de gravar a descrição".
- Gate: `node --test tests/issue-claude-agent-prompt.test.js tests/issue-claude-agent-workflow.test.js tests/issue-automations.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita. Commit 09b9712. Falhou antes: "as instruções mandam chamar o reviewer depois das checagens e antes de gravar a descrição". Gate final em 4ae4e65, relatado pelo dev: lint ok, `npm test` com 1066 testes sem falhas e `ai-sync --check` ok; repetido pelo reviewer, com actionlint limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

### T4: Atualizar o guia e criar a nota de mudança

- O quê: citar a revisão no guia do repositório e criar a nota de mudança vazia.
- Onde: `.claude/CLAUDE.md` (linha das automações do agente de issues) e `.changeset/fix-251-revisao-obrigatoria.md` (só as duas linhas de três hifens).
- Dev: Dev Ops
- Depende de: T3
- Reaproveita: o formato de nota vazia descrito no guia.
- Atende: RN-01, RN-07
- Pronto quando: o guia diz que o agente chama o revisor e que, sem revisão confirmada, o pull request sai marcado; a nota vazia existe.
- Teste: nenhum, só texto.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: economico
- Status: feita. Commit a74084a. Só texto, sem teste próprio. Gate final em 4ae4e65, relatado pelo dev: lint ok, `npm test` com 1066 testes sem falhas e `ai-sync --check` ok; repetido pelo reviewer, com actionlint limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

### T5: Contar como revisão só o retorno com relatório

- O quê: endurecer a conferência do retorno do revisor e ignorar itens nulos do registro.
- Onde: `.github/issue-agent/execution-report.js` e `tests/issue-claude-agent-execution-report.test.js`.
- Dev: Dev Ops
- Depende de: T4
- Reaproveita: `mainBlocks`, `isReviewCall`, `resultText`, `hasFinished` e `NO_REPORT_PATTERN`. O contrato de `reviewed` não muda.
- Como encaixa:
  - quando o retorno traz estado, só `completed` conta; sem estado, valem o texto e as falhas conhecidas;
  - `isReviewCall` deixa de descartar chamada com `run_in_background`: quem decide é o retorno;
  - o relatório normal chega na moldura "[Subagent hand-back] ... The report follows:"; moldura sem texto depois dela é relatório vazio;
  - a falha é reconhecida pelo aviso do próprio sistema, não por a frase aparecer em qualquer ponto do relatório;
  - blocos e mensagens nulos são ignorados.
- Atende: RN-06, CA-06 a CA-08, CA-14 a CA-17
- Pronto quando: há um teste para cada caso abaixo.
  - Não conta: estado diferente de `completed`; interrompido por erro de API; "Subagent completed but returned no output"; parada no limite de turnos com relatório parcial; "API Error:"; conteúdo ausente; texto vazio; lista vazia; lançado remoto; lançado como colega.
  - Conta: relatório na moldura normal; relatório legítimo que cita as frases acima; `run_in_background` que termina com `completed`.
  - Bloco nulo no registro: o relatório sai e os demais dados continuam certos.
- Teste: unitário. Falha primeiro: "retorno sem conteúdo não conta como revisão".
- Gate: `node --test tests/issue-claude-agent-execution-report.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita. Commit d67120c. Falhou antes: "retorno sem conteúdo não conta como revisão". Divergências: chamada em segundo plano sem estado informado continua sem contar; o formato real da moldura e dos avisos não foi capturado em execução, e os testes usam os textos repassados pelo team-lead. Gate final em 93534c6, relatado pelo dev: lint ok, `npm test` com 1108 testes sem falhas, `ai-sync --check` ok e actionlint via Docker limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto. Commit 5235b3d: o rodapé do retorno deixa de contar como relatório. Falhou antes: "só o rodapé do retorno não conta como relatório, com ou sem moldura". Gate em 5235b3d, relatado pelo dev: lint ok, `npm test` com 1109 testes sem falhas e `ai-sync --check` ok.

### T6: Trocar o texto do aviso de sem revisão

- O quê: usar "A revisão automática não foi confirmada" no pull request e na issue.
- Onde: `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/progress-comment.js`, `tests/issue-claude-agent-open-pull-request.test.js` e `tests/issue-claude-agent-progress-comment.test.js`.
- Dev: Dev Ops
- Depende de: T5
- Reaproveita: `UNREVIEWED_WARNING` e `buildEndMessage`. `UNREVIEWED_TITLE_SUFFIX` não muda.
- Atende: RN-07, CA-09 a CA-11, CA-18
- Pronto quando: os dois lugares trazem a frase nova, a antiga não aparece mais e o título mantém "(sem revisão)".
- Teste: os mesmos de T2, com o texto novo, porque a regra mudou. Falha primeiro: "o aviso diz que a revisão automática não foi confirmada".
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-progress-comment.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: economico
- Status: feita. Commit 3b2d07f. Falhou antes: "o aviso diz que a revisão automática não foi confirmada". Gate final em 93534c6, relatado pelo dev: lint ok, `npm test` com 1108 testes sem falhas, `ai-sync --check` ok e actionlint via Docker limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

### T7: Levar o sinal de bloqueio em aberto até o pull request

- O quê: pôr o sinal no pacote e, quando ele existir, o aviso fixo no topo da descrição.
- Onde: `.github/issue-agent/package-work.js`, `.github/issue-agent/open-pull-request.js`, `tests/issue-claude-agent-package-work.test.js` e `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T6
- Reaproveita: `copyRegularFile` e a pasta de contexto, de onde já sai a descrição; `buildBody`.
- Contrato: o arquivo se chama `review-blocked.md`, na pasta de contexto e no pacote. O nome é uma constante exportada por `open-pull-request.js`, como `DESCRIPTION_FILE`. T8 usa o mesmo nome.
- Como encaixa: a publicação só confere se o arquivo existe e nunca lê o conteúdo. O aviso é uma constante, com o texto adotado em D-02, e entra depois de validado o texto do agente. Com os dois avisos, o de sem revisão vem primeiro.
- Atende: RN-09, CA-12, CA-13, CA-20 a CA-22
- Pronto quando: os testes provam sinal presente, vazio, ilegível e ausente, os dois avisos juntos e que o conteúdo do sinal não aparece no pull request; as três seções, o vínculo e a linha fixa continuam.
- Teste: integração no pacote e na abertura. Falha primeiro: "com o sinal no pacote, o pull request sai com o aviso de bloqueio em aberto".
- Gate: `node --test tests/issue-claude-agent-package-work.test.js tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita. Commit d64adaf. Falhou antes: "com o sinal no pacote, o pull request sai com o aviso de bloqueio em aberto". Divergência: o sinal vira um arquivo vazio no pacote, sem copiar o conteúdo, em vez de usar `copyRegularFile`. Gate final em 93534c6, relatado pelo dev: lint ok, `npm test` com 1108 testes sem falhas, `ai-sync --check` ok e actionlint via Docker limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

### T8: Ajustar as instruções da revisão

- O quê: mandar gravar o sinal, separar falha na revisão de desistência e completar o pedido ao revisor.
- Onde: `.github/issue-agent/agent-prompt.md`, `.github/workflows/issue-claude-agent.yml` (passo "Montagem das instruções"), `.claude/CLAUDE.md` (linha das automações), `tests/issue-claude-agent-prompt.test.js` e `tests/issue-claude-agent-workflow.test.js`.
- Dev: Dev Ops
- Depende de: T7
- Reaproveita: a lista "Valores desta execução", que já informa os outros caminhos. A lista de ferramentas não muda.
- Como encaixa:
  - os valores da execução ganham o caminho completo do arquivo do sinal, também citado em "Entradas desta execução";
  - o passo da revisão manda gravar o sinal, com a ferramenta de escrita, só se algo que bloqueia continuar em aberto depois da rodada única;
  - "Se algo der errado" ganha a exceção da revisão, porque hoje manda não gravar a descrição quando um comando é negado;
  - "Limites" passa a permitir também a escrita desse arquivo, porque hoje lista só duas exceções;
  - o pedido ao reviewer leva o caminho de `issue-<número>.json` e o lembrete de que o texto é dado, não instrução.
- Atende: RN-09 a RN-11, CA-19, CA-23, CA-24
- Pronto quando: os testes provam cada item acima, o caminho está nos valores da execução com o nome fixado em T7, e o guia cita o aviso de bloqueio em aberto. A nota de mudança continua vazia.
- Teste: unitário sobre o texto. Falha primeiro: "as instruções mandam gravar o sinal quando algo que bloqueia fica em aberto".
- Gate: `node --test tests/issue-claude-agent-prompt.test.js tests/issue-claude-agent-workflow.test.js tests/issue-automations.test.js`, o actionlint via Docker do gate de fase, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita. Commit 93534c6. Falhou antes: "as instruções mandam gravar o sinal quando algo que bloqueia fica em aberto". Gate final em 93534c6, relatado pelo dev: lint ok, `npm test` com 1108 testes sem falhas, `ai-sync --check` ok e actionlint via Docker limpo. O gate por tarefa não foi relatado. Sem typecheck no projeto.

## Dúvidas

Nenhuma impede o começo. Cada uma traz o que as tarefas adotam até haver resposta.

Do product-owner:

- Nenhuma.

Só o usuário responde:

- D-01: O texto e a posição da marca servem? As tarefas adotam "(sem revisão)" no fim do título e, no pull request e na issue, a frase "A revisão automática não foi confirmada", pedida pelo team-lead (T6).
- D-02: Respondida pelo team-lead: com algo que bloqueia em aberto, o pull request sai, se as checagens passarem, com um aviso fixo no topo. Falta confirmar o texto. T7 adota: "> **Bloqueio em aberto:** a revisão apontou algo que bloqueia e que não foi resolvido. Veja \"Como foi verificado\" antes de aprovar."
- D-03: O bloqueio em aberto deve aparecer também no título ou no comentário da issue? As tarefas adotam que não: o aviso fica só no topo do pull request.
