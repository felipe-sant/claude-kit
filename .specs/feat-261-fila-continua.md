# Fazer o agente de issues seguir a fila em vez de parar em uma issue por dia

> Status: implementada
> Aprovação: reviewer e qa aprovaram em d26ae6c, sem achado que bloqueie. Falta a T7, depois da mesclagem.
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/261-fila-continua
> Criada em: 2026-12-24

Issue: #261 de felipe-sant/claude-kit. O que esta especificação não muda continua como na #253 e na #254.

## Objetivo

O Jerry, o agente de issues, hoje trabalha em uma issue por dia, e até uma execução que não produziu nada gasta a vez. Ele passa a seguir a fila sozinho, uma issue de cada vez, até ela acabar ou até haver 3 pull requests dele esperando o dono.

Palavras usadas aqui:

- **Execução automática**: a que começa sem número de issue, pelo horário diário, pelo fim de outra execução, pela classificação, por um pull request fechado ou por uma etiqueta mudada por pessoa (RN-16).
- **Pedido manual**: a execução em que o dono informou o número da issue. Disparo manual sem número é automático.
- **Fase**: mudança pequena (PP e P), especificação (M e G) ou retomada (M aprovada).
- **Dia**: sempre no horário de Brasília.

## Regras

- RN-01: Não há limite de issues por dia. Fonte: usuário.
- RN-02: Ao terminar uma issue, com sucesso ou não, o Jerry pega a próxima livre, sem esperar o horário diário. As exceções são RN-09 e RN-10. Fonte: issue #261.
- RN-03: Com 3 ou mais pull requests do Jerry esperando o dono, ele não começa issue nova, nem código nem especificação. Fonte: usuário.
- RN-04: Quando um pull request do Jerry é mesclado ou fechado, a fila é conferida na hora. Fonte: issue #261.
- RN-05: A M com especificação aprovada passa na frente e é retomada mesmo com 3 pull requests esperando. Fonte: usuário.
- RN-06: O pedido manual não é barrado pelo limite de 3 nem pela espera até o dia seguinte. As recusas que já existem (bloqueio, responsável, dependência aberta, tamanho) continuam. Fonte: usuário; manter as recusas é proposta do dev.
- RN-07: Issue que falhou só volta sozinha no dia seguinte ao fim da tentativa e não impede as outras. Fonte: usuário.
- RN-08: Cada execução automática que começa um trabalho gasta uma dupla de issue e fase, e a mesma dupla não é tentada de novo sozinha no mesmo dia. Vale também para tentativa manual, cancelada ou parada com explicação. Se não der para ler o que já foi tentado, nada começa sozinho. Fonte: issue #261 (sem repetição sem fim); a forma é proposta do dev (D-03).
- RN-09: Quando o limite de uso do Claude é atingido, ou o Jerry falha sem deixar relatório, a execução não chama a próxima. Conflito da especificação com a principal, branch apagada e nome de branch inválido são falhas só daquela issue, e a fila segue. Fonte: proposta do dev (D-04).
- RN-10: Execução cancelada não chama a próxima. Fonte: proposta do dev.
- RN-11: É pull request do Jerry o que está aberto no próprio repositório (nunca em cópia de terceiros), tem branch no formato tipo/número-descrição e traz, em linha própria, "Aberto pelo agente de issues.". O autor não é usado, porque varia. Fonte: proposta do dev.
- RN-12: Todo pull request do Jerry aberto conta como esperando o dono, exceto o que tem a etiqueta "Spec" e cuja issue está com "Spec Aprovada": esse espera o Jerry (M) ou o time (G). A M aprovada que tem etiqueta de bloqueio conta, porque espera o dono. Depois da entrega da M, ele perde "Spec" e volta a contar, mesmo que a issue continue aprovada. Fonte: proposta do dev (D-05).
- RN-13: Quando nada começa, o resumo da execução diz o motivo em linguagem simples. Fonte: issue #261.
- RN-14: Duas execuções nunca trabalham ao mesmo tempo, e nenhuma classificação nem pedido manual em espera se perde por causa da fila. Fonte: issue #261; incluir o pedido manual é proposta do dev.
- RN-15: Cada escolha olha a situação daquele momento e mantém a ordem atual: M aprovada, depois as que não falharam, da mais antiga para a mais nova. Dependência aberta continua impedindo começar, e a retomada continua sem olhar dependência. Fonte: comportamento atual.
- RN-16: Quando uma pessoa põe "Spec Aprovada" em uma issue aberta, ou tira dela uma etiqueta de bloqueio ou "Aguardando Resposta", a fila é conferida na hora. A mesma mudança feita por robô (o Jerry, o aplicativo ou a automação do GitHub) não dispara, para ele não acionar a si mesmo. O disparo é automático, sem número, e segue todas as regras de fila, inclusive RN-08. Fonte: proposta da orchestrator, aprovada pelo usuário.
- RN-17: A execução só chama a próxima depois de ver, no registro de tentativas do GitHub, a dupla de issue e fase que acabou de rodar. São até 3 leituras, com 5 segundos entre elas. Se a dupla não aparecer, a fila para e o resumo diz o motivo. Fonte: pedido da orchestrator durante a implementação, para o usuário conferir no pull request (ele foi informado e não se opôs, mas não confirmou de forma explícita).
- RN-18: O comentário de bloqueio de uma issue que o Jerry pode retomar avisa que, tirado o bloqueio no mesmo dia da tentativa, ela só volta sozinha no dia seguinte, ou antes por pedido manual. Fonte: pedido da orchestrator durante a implementação, para o usuário conferir no pull request (ele foi informado e não se opôs, mas não confirmou de forma explícita); decorre de RN-08 e D-03.
- RN-19: O Jerry usa os nomes que o dono deu às etiquetas no GitHub em 24/12: "Spec Aprovada" (antes, especificação aprovada), "Spec" (antes, só especificação) e "Aguardando Resposta" (antes, aguardando resposta). Bug, enhancement e documentation viraram "Bug", "Feat" e "Doc". Tamanhos e bloqueios não mudaram. Bloqueio marcado em comentário antigo continua reconhecido, sem diferenciar maiúsculas. Fonte: usuário, relatado pelo dev.

## Critérios de aceite

Seguir a fila:

- CA-01: QUANDO já houve trabalho no dia e há issue livre ENTÃO o sistema DEVE começá-la. (RN-01)
- CA-02: QUANDO uma issue termina, com entrega, falha própria ou parada explicada, e há outra livre ENTÃO o sistema DEVE chamar exatamente uma nova execução. (RN-02)
- CA-03: QUANDO um pedido manual que começou uma issue termina ENTÃO a fila DEVE seguir pela mesma regra. (RN-02, D-02)
- CA-04: QUANDO não há issue livre ao terminar ENTÃO o sistema NÃO DEVE chamar outra execução. (RN-02, RN-08)
- CA-05: QUANDO uma issue é classificada no meio da fila ENTÃO ela DEVE entrar na escolha seguinte, pela ordem de idade. (RN-15)

Limite de 3:

- CA-06: QUANDO há 2 pull requests do Jerry esperando ENTÃO ele DEVE poder começar issue nova; com 3 ou mais, NÃO DEVE. (RN-03)
- CA-07: QUANDO há 3 esperando e uma M aprovada pronta ENTÃO ela DEVE ser retomada. (RN-05)
- CA-08: QUANDO o pull request é de uma pessoa, vem de cópia de terceiros ou só cita a frase do Jerry no meio do texto ENTÃO ele NÃO DEVE contar. (RN-11)
- CA-09: QUANDO a especificação espera aprovação ENTÃO seu pull request DEVE contar; aprovada, NÃO DEVE; M aprovada com etiqueta de bloqueio na issue, DEVE; entregue o código da M, DEVE voltar a contar. (RN-12)
- CA-10: QUANDO um pull request do Jerry é mesclado ou fechado por uma pessoa ENTÃO o sistema DEVE conferir a fila sem esperar o horário diário. Com o de uma pessoa ou de cópia de terceiros, NÃO DEVE. (RN-04)

Falhas e fim garantido:

- CA-11: QUANDO uma issue falhou hoje ENTÃO a escolha automática DEVE pular essa issue e pegar a próxima; no dia seguinte, ela DEVE voltar a ser candidata. (RN-07)
- CA-12: QUANDO a tentativa começa antes da meia-noite e termina depois ENTÃO DEVE valer o dia do fim. (RN-07)
- CA-13: QUANDO a execução falha antes de comentar na issue, ou o comentário não é gravado, ENTÃO a dupla DEVE contar como tentada assim mesmo. (RN-08)
- CA-14: QUANDO a retomada falha e a aprovação não pôde ser retirada ENTÃO ela NÃO DEVE ser tentada de novo sozinha no mesmo dia. (RN-08)
- CA-15: QUANDO a especificação foi escrita e aprovada no mesmo dia ENTÃO a retomada DEVE poder acontecer nesse dia, porque é outra fase. (RN-05, RN-08)
- CA-16: QUANDO as tentativas do dia não podem ser lidas ENTÃO a execução automática DEVE parar com erro claro, sem começar nada. (RN-08)
- CA-17: QUANDO o limite de uso foi atingido ou não há relatório da falha ENTÃO o sistema NÃO DEVE chamar a próxima e DEVE dizer o motivo. (RN-09, RN-13)
- CA-18: QUANDO a retomada para por conflito com a principal, branch apagada ou nome de branch inválido ENTÃO a fila DEVE seguir. (RN-09)
- CA-28: QUANDO a dupla que acabou de rodar aparece no registro em até 3 leituras, com 5 segundos entre elas, ENTÃO a fila DEVE seguir; se não aparecer, o sistema NÃO DEVE chamar a próxima e DEVE dizer o motivo no resumo. (RN-17)
- CA-19: QUANDO a execução é cancelada ENTÃO o sistema NÃO DEVE chamar a próxima. (RN-10)

Pedido manual, espera e motivos:

- CA-20: QUANDO o dono informa o número de uma issue que falhou hoje, com 3 pull requests esperando, ENTÃO o sistema DEVE começá-la. (RN-06)
- CA-21: QUANDO há execuções esperando a vez e chega outra ENTÃO nenhuma DEVE ser cancelada por isso, até o teto de 100 do GitHub, e só uma DEVE rodar por vez. (RN-14)
- CA-22: QUANDO nada começa ENTÃO o resumo DEVE dizer qual é o caso: "há 3 pull requests esperando você: #a, #b, #c", as issues que restam já foram tentadas hoje e voltam amanhã, ou não há issue livre. (RN-13)
  - CA-22a: QUANDO há 3 ou mais pull requests esperando e uma M aprovada já foi tentada hoje ENTÃO o motivo DEVE acrescentar "A especificação aprovada da issue N já foi tentada hoje: ela volta amanhã, ou antes por pedido manual."
  - CA-22b: QUANDO um dos pull requests esperando é o de uma M aprovada com bloqueio ENTÃO ele DEVE aparecer com a issue e as etiquetas: "#a (a issue N tem etiqueta de bloqueio: X, Y)".
  - CA-22c: QUANDO as tentativas do dia não podem ser lidas ENTÃO a execução DEVE parar com erro, e o resumo DEVE trazer só a frase simples, sem endereço técnico: "Não deu para ler o que já foi tentado hoje, por isso nada começou. Rode de novo mais tarde, ou peça a issue pelo número."
  - CA-22d: QUANDO não há issue livre nem tentada hoje, e restam issues com bloqueio que o Jerry poderia pegar, ENTÃO o motivo DEVE dizer quais: "Há issues esperando você, com etiqueta de bloqueio: #a, #b."
- CA-23: QUANDO a retomada falha ENTÃO o comentário na issue DEVE dizer que, aprovada de novo, ela volta no dia seguinte ou por pedido manual. (RN-07, D-03)
- CA-29: QUANDO o Jerry para com bloqueio em uma issue que ele pode retomar ENTÃO o comentário DEVE dizer que, tirado o bloqueio no mesmo dia, ela só volta sozinha no dia seguinte (horário de Brasília), ou antes por pedido manual com o número. (RN-18)

Etiquetas mudadas por pessoa:

- CA-24: QUANDO uma pessoa põe "Spec Aprovada" em uma issue aberta ENTÃO o sistema DEVE conferir a fila na hora, sem número de issue. (RN-16)
- CA-25: QUANDO uma pessoa tira de uma issue aberta uma etiqueta de bloqueio ou "Aguardando Resposta" ENTÃO o sistema DEVE conferir a fila na hora, sem número de issue. (RN-16)
- CA-26: QUANDO a mesma mudança é feita por robô, ou a etiqueta posta ou tirada é qualquer outra, ENTÃO o sistema NÃO DEVE disparar. (RN-16)
- CA-27: QUANDO a issue está fechada ENTÃO a mudança de etiqueta NÃO DEVE disparar. (RN-16)

Nomes das etiquetas:

- CA-30: QUANDO o Jerry lê, põe ou cita uma etiqueta ENTÃO ele DEVE usar o nome novo. (RN-19)
- CA-31: QUANDO um comentário antigo registra "aguardando resposta" em minúsculas ENTÃO o sistema DEVE reconhecê-lo como a etiqueta "Aguardando Resposta". (RN-19)

## Critérios de sucesso

- Provado pelos testes: as escolhas, os motivos, quando a próxima é chamada e a configuração das automações.
- Só se prova no GitHub, depois da mesclagem: uma issue emenda na outra, fechar um pull request do Jerry reabre a fila, uma aprovação retoma a M sozinha e uma issue nova aberta durante o trabalho é classificada (T7).

## Fora do escopo

- Trabalhar em mais de uma issue ao mesmo tempo.
- Mudar a classificação, as etapas por tamanho ou os bloqueios.
- Fazer a retomada olhar dependências.

## Desenho

1. **Seleção.** Recebe issues, pull requests abertos e as duplas tentadas hoje. Pedido manual pula as regras de fila. No automático: tira as duplas tentadas; retoma a M aprovada, se houver; com 3 ou mais esperando, para; senão, pega a mais antiga livre.
2. **Registro de tentativas.** O nome do job de anúncio passa a trazer número e fase, como `Anúncio #12 (build)`. A documentação do GitHub permite usar ali o resultado do job anterior. A seleção lê os jobs das execuções criadas nos últimos 2 dias, em todas as tentativas, e usa o fim do job do agente ou, sem ele, o do anúncio; ainda rodando conta como hoje. A própria execução também conta. A marca de falha na issue, com a data de atualização do comentário, é a segunda fonte: basta uma das duas para pular.
3. **Elo.** Um job Encadeamento no fim da execução, que só roda se ela começou uma issue e não foi cancelada. Decide se pode seguir (tabela), espera a dupla que acabou de rodar aparecer no registro de tentativas (até 3 leituras, com 5 segundos entre elas; sem ela, para), faz a seleção de novo e, havendo escolha, dispara uma única execução sem número. Ela escolhe outra vez quando começa. Se o disparo falhar, a fila espera o próximo disparo.
4. **Pull request fechado.** Uma automação à parte, em `pull_request_target` com `closed`, sem baixar código, só com `actions: write` e fora do grupo `issue-agent`. Confere na condição do job que a origem é o próprio repositório e que a descrição traz a frase do Jerry, e dispara o agente. Nenhum texto do pull request entra em comando. A conferência exata de RN-11 fica na seleção.
5. **Espera.** `queue: max` no grupo `issue-agent` das duas automações, mantendo `cancel-in-progress: false` (D-01).
6. **Etiqueta mudada por pessoa.** Na automação do item 4 ou em uma irmã dela, evento `issues` com `labeled` e `unlabeled`, com as mesmas travas: sem baixar código, só com `actions: write` e fora do grupo `issue-agent`. A condição do job confere que a issue está aberta, que quem mudou é uma pessoa e que a etiqueta é uma das de RN-16. Nenhum texto da issue nem nome de etiqueta entra em comando.

| Como o agente terminou | A fila segue? |
| --- | --- |
| Sucesso, com ou sem pull request | sim |
| Conflito com a principal, branch da especificação apagada ou com nome inválido | sim |
| Falha com relatório e sem limite atingido | sim |
| Limite de uso atingido | não |
| Falha sem relatório, inclusive preparo quebrado ou tempo esgotado | não |
| Qualquer fim, sem a dupla no registro do GitHub depois de 3 leituras | não |

Por que termina: cada execução chama no máximo uma, só quando há dupla não tentada, e o número de duplas é finito.

Riscos aceitos:

- Execução criada antes de ontem, por reexecução ou espera longa, não entra no registro de tentativas. A issue pode repetir uma vez por execução dessas.
- Ao mesclar, a issue ligada pode constar como aberta por alguns segundos e segurar quem depende dela. O próximo disparo cobre.
- Pull request mesclado ou fechado pela própria automação do GitHub não gera aviso. O próximo disparo cobre.
- Branch de pessoa com a mesma linha do Jerry conta como dele. É raro e só segura a fila.
- Tirar vários bloqueios de uma vez gera vários disparos. Está bem: eles rodam um de cada vez, e a seleção resolve cada um pela situação do momento.
- RN-09 barra só o elo. Uma classificação, um pull request fechado ou uma etiqueta mudada ainda pode chamar uma tentativa com o limite esgotado, gastando a vez de outra issue naquele dia.
- Falha geral que deixe relatório sem falar em limite, como uma credencial vencida, pode fazer cada issue da fila falhar uma vez no dia.

## Plano de execução

Um só dev (`dev-devops`), com teste primeiro e sem comentários no código. O projeto não tem typecheck nem formatador. Nenhum gate dispara automação no GitHub.

- Fase 1 (paralelo): T1, T4 [P], T5 [P]
- Fase 2 (sequencial): T2 → T3
- Fase 3: T6
- Depois da mesclagem: T7
- Gate de fase (1, 2 e 3): `npm run lint`, `npm test` e o actionlint 1.7.12 baixado como no CI, sem erros.

## Tarefas

### T1: Regras de escolha da fila

- O quê: troca o limite diário por duplas tentadas, limite de 3 e motivos.
- Onde: `.github/issue-agent/select-issues.js`, `.github/issue-agent/issue-vocabulary.js`, `tests/issue-claude-agent-select.test.js`, `tests/issue-agent-select.test.js`.
- Dev: dev-devops. Modelo: padrao.
- Depende de: nada.
- Reaproveita: `automaticChoice`, `specPullsOf`, `brasiliaDayStart`, `fetchAgentRunsSince`, `fetchRunJobs`. `normalizePull` passa a trazer a descrição, e a consulta de comentários, a data de atualização.
- Atende: RN-01, RN-03, RN-05 a RN-08, RN-11 a RN-13, RN-15; CA-01, CA-05 a CA-09, CA-11 a CA-16, CA-20, CA-22.
- Pronto quando: os critérios têm teste, inclusive 2, 3 e 4 pull requests, virada do dia, própria execução e erro de leitura; `ranToday` e `hasAgentWorkToday` saíram. Os testes deles são trocados porque RN-01 revoga a regra que provavam.
- Teste: unitário e integração com API simulada. Falha primeiro: já houve trabalho hoje e há issue livre.
- Gate: `node --test tests/issue-claude-agent-select.test.js tests/issue-agent-select.test.js` e `npm run lint`.
- Status: feita em eaf4c7a. Gate em d3513bf: 1893 testes, lint, conferência do ai-sync e actionlint 1.7.12 (só com a exceção de `queue`) passando.

### T2: Registro no anúncio e elo da fila

- O quê: põe número e fase no nome do anúncio e cria o Encadeamento.
- Onde: `.github/workflows/issue-claude-agent.yml`, `.github/issue-agent/execution-report.js` (saída com o limite atingido), novo `.github/issue-agent/queue-continuation.js` (tabela do desenho), testes do workflow, do relatório e do novo script.
- Dev: dev-devops. Modelo: padrao.
- Depende de: T1.
- Reaproveita: o job Encadeamento da classificação e `merge_failure` do job do agente.
- Atende: RN-02, RN-08 a RN-10, RN-13, RN-17; CA-02 a CA-04, CA-13, CA-17 a CA-19, CA-28.
- Pronto quando: cada linha da tabela tem teste; um teste prova que o nome escrito na automação é o que a seleção lê; só o Encadeamento tem `actions: write`; a descrição do campo do disparo manual não fala mais só em PP ou P.
- Teste: unitário e do texto da automação. Falha primeiro: agente terminou bem e a fila deve seguir.
- Gate: `node --test` nos testes alterados, `npm run lint` e actionlint.
- Status: feita em 76f06aa, 2db73c3 e df7b00f. Gate em d3513bf: 1893 testes, lint, conferência do ai-sync e actionlint 1.7.12 (só com a exceção de `queue`) passando.

### T3: Espera sem perder execução

- O quê: liga `queue: max` nas duas automações e libera só essa mensagem no actionlint.
- Onde: `.github/workflows/issue-claude-agent.yml`, `.github/workflows/issue-size-set.yml`, `.github/workflows/ci.yml`, `tests/ci-actionlint.test.js`, testes das duas automações.
- Dev: dev-devops. Modelo: padrao.
- Depende de: T2.
- Reaproveita: o grupo `issue-agent`.
- Atende: RN-14; CA-21.
- Pronto quando: as duas automações usam a mesma configuração; o teste do actionlint aceita exatamente uma exceção, a da chave `queue`, e reprova qualquer outra. O teste muda por decisão do usuário em D-01.
- Teste: do texto das automações. Falha primeiro: as duas têm `queue: max`.
- Gate: `node --test tests/ci-actionlint.test.js tests/issue-automations.test.js tests/issue-size-set-workflow.test.js tests/issue-claude-agent-workflow.test.js`, `npm run lint` e actionlint com a exceção.
- Status: feita em fc82737. Gate em d3513bf: 1893 testes, lint, conferência do ai-sync e actionlint 1.7.12 (só com a exceção de `queue`) passando.

### T4: Conferir a fila quando um pull request fecha ou uma etiqueta muda [P]

- O quê: cria as automações dos itens 4 e 6 do desenho, em um arquivo ou em dois irmãos.
- Onde: novo `.github/workflows/issue-queue-resume.yml` (e, se forem dois, um irmão) e novo `tests/issue-queue-resume-workflow.test.js`.
- Dev: dev-devops. Modelo: padrao.
- Depende de: nada.
- Reaproveita: o comando de disparo da classificação e a lista de etiquetas de `issue-vocabulary.js`.
- Atende: RN-04, RN-16; CA-10, CA-24 a CA-27.
- Pronto quando: os testes provam eventos, condições, permissão única, ausência de checkout e de grupo `issue-agent`, disparo sem número, e nenhum dado do pull request, da issue ou da etiqueta dentro de comando; um teste prova que as etiquetas de bloqueio da condição são as mesmas do vocabulário.
- Teste: do texto da automação. Falha primeiro: a automação existe e escuta só `closed`, para pull request, e só `labeled` e `unlabeled`, para issue.
- Gate: `node --test tests/issue-queue-resume-workflow.test.js`, `npm run lint` e actionlint.
- Status: feita em 67720a2 e b6785ca. Gate em d3513bf: 1893 testes, lint, conferência do ai-sync e actionlint 1.7.12 (só com a exceção de `queue`) passando.

### T5: Texto da falha na retomada [P]

- O quê: diz que a nova aprovação vale para o dia seguinte ou para o pedido manual.
- Onde: `.github/issue-agent/progress-comment.js` e os testes que conferem o texto.
- Dev: dev-devops. Modelo: economico.
- Depende de: nada.
- Reaproveita: `RETRY_NOTE`.
- Atende: RN-18; CA-23, CA-29.
- Pronto quando: todos os finais que convidam a aprovar de novo trazem o prazo.
- Teste: unitário. Falha primeiro: a mensagem da retomada que falhou.
- Gate: `node --test tests/issue-claude-agent-progress-comment.test.js tests/issue-claude-agent-resume-endings.test.js tests/issue-claude-agent-resume-matrix.test.js` e `npm run lint`.
- Status: feita em 4f19e43 e d3513bf. Gate em d3513bf: 1893 testes, lint, conferência do ai-sync e actionlint 1.7.12 (só com a exceção de `queue`) passando.

### T6: Documentação e nota de mudança

- O quê: troca "uma por dia" pela regra nova, cita a automação de T4 e cria a nota vazia, como na #254.
- Onde: `.claude/CLAUDE.md` e `.changeset/feat-261-fila-continua.md`.
- Dev: dev-devops. Modelo: economico.
- Depende de: T3, T4 e T5.
- Reaproveita: a descrição atual das automações.
- Atende: RN-01 a RN-05, RN-16.
- Pronto quando: nenhum texto do repositório, fora das especificações antigas, fala em uma issue por dia.
- Teste: nenhum.
- Gate: `npm run lint` e `npm test`.
- Status: feita em 810710b, 6e7104e, 6948626 e 7ce24aa. Gate em d3513bf: 1893 testes, lint, conferência do ai-sync e actionlint 1.7.12 (só com a exceção de `queue`) passando. Depois, em 7ce24aa, o dev relatou 1900 testes, 0 falhas e as demais checagens passando.

### T7: Conferência no GitHub depois da mesclagem

- O quê: confere nas execuções reais o que os testes não provam.
- Onde: página de execuções do repositório.
- Dev: dev-devops, com o dono.
- Depende de: mesclagem e T6.
- Reaproveita: o horário diário, sem disparo extra.
- Atende: CA-02, CA-10, CA-21, CA-22, CA-24.
- Pronto quando: há link de uma execução que chamou a próxima, de uma vinda de pull request fechado, de uma aprovação que retomou a M sozinha e de uma que disse por que não começou.
- Teste: nenhum. Gate: conferência manual.
- Status: pendente

### Divergências da implementação

- A frase que identifica o pull request do Jerry passou para o vocabulário comum, o que alterou também `.github/issue-agent/open-pull-request.js` e `tests/issue-automations.test.js`, fora do previsto nas tarefas.
- Nome de branch inválido na retomada também deixa a fila seguir (RN-09).
- O aviso de RN-18 alterou `.github/issue-agent/publish-agent-result.js`, fora do previsto em T5.
- Os testes acrescentados depois da revisão estão em c8c965d.
- Os nomes novos das etiquetas (RN-19, CA-30 e CA-31) entraram em 25d9be5, fora das tarefas previstas. Nos scripts, os nomes ficam só no vocabulário, e um teste confere os que os fluxos escrevem. Gate relatado pelo dev: 1905 testes, lint, conferência do ai-sync e actionlint passando.
- Os modelos de issue e as regras que citam os nomes antigos das etiquetas ficaram fora desta entrega e são tratados na issue #264.

## Dúvidas

Do product-owner: nenhuma.

Do usuário: nenhuma em aberto. Ele respondeu sim ao recomendado em D-01 a D-05 e aprovou o acréscimo de RN-16, conforme relatado pela orchestrator.

- D-01 (respondida: sim): usar `queue: max`? É a opção oficial do GitHub para guardar até 100 execuções em espera; hoje cabe uma, e a nova cancela a anterior. O verificador usado no CI ainda não conhece a opção e a reprova, então é preciso liberar só essa mensagem e ajustar o teste que proíbe exceções. **Recomendado: sim.** Alternativa: o elo não dispara se já houver execução esperando. Ela não cumpre CA-21 por inteiro: dois disparos em segundos ainda se cancelam, e um pedido manual em espera pode se perder.
- D-02 (respondida: sim): depois de um pedido manual, a fila segue? **Recomendado: sim**, porque a issue diz "ao terminar uma issue".
- D-03 (respondida: sim): a espera até o dia seguinte vale também para a issue que parou com uma pergunta já respondida, ou foi aprovada de novo, no mesmo dia? **Recomendado: sim**, porque garante o fim da fila; para não esperar, basta o pedido manual.
- D-04 (respondida: sim): parar a fila no limite de uso ou em falha sem relatório? É uma exceção ao "com sucesso ou não" da issue. **Recomendado: sim**; sem isso, a fila inteira falharia em sequência. O custo é que tempo esgotado também para a fila até o próximo disparo.
- D-05 (respondida: sim): confirma o que conta nos 3 (RN-12)? **Recomendado: sim.** Uma G aprovada não conta enquanto está com o time. Uma M aprovada conta se a issue tiver etiqueta de bloqueio, porque aí quem precisa agir é o dono.

Aviso ao dono: a #261 mexe nas automações, que o Jerry não pode enviar. Convém pôr um responsável nela, para ele não a pegar.
