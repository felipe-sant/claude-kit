# Textos imprecisos e testes que faltam na retomada do agente de issues

> Status: resolvida
> Tipo: bug
> Tamanho: media
> Branch: fix/260-textos-da-retomada
> Criada em: 2026-12-24

Issue: #260. "Retomada" é quando o agente (Jerry) volta a uma issue M já aprovada para fazer o código.

## Comportamento observado

Em quatro casos raros, o comentário que o agente deixa na issue orienta de forma incompleta ou mostra um endereço técnico. Além disso, quatro comportamentos certos não têm teste que os proteja.

## Comportamento esperado

O comentário só orienta o que resolve, como nos textos abaixo, e cada um dos quatro comportamentos tem um teste que falha se alguém o estragar.

## Impacto

Baixo. Afeta o dono, que lê o comentário. Nenhum caso publicou algo por engano nem perdeu trabalho.

## Textos: como é e como fica

Só muda o trecho em **negrito**. O resto do comentário continua igual.

### Texto 1: o trabalho do agente se perdeu ou o envio foi recusado, na retomada

O começo manda rodar de novo, o que não basta: é preciso acertar o pull request ou pôr a aprovação de volta. O resto do comentário já diz isso.

- Hoje: "O agente terminou, mas o código não foi publicado: O pacote do agente não chegou ou não pode ser lido. **Próximo passo: rode o agente de issues de novo nesta issue e, se repetir, abra o registro da execução.** Não há pull request de especificação aberto para esta issue: (...) Para continuar, deixe um único pull request de especificação aberto e então ponha a etiqueta "Spec Aprovada" na issue. (...)"
- Proposto: "O agente terminou, mas o código não foi publicado: O pacote do agente não chegou ou não pode ser lido. **Se repetir, abra o registro da execução.** Não há pull request de especificação aberto para esta issue: (...) Para continuar, deixe um único pull request de especificação aberto e então ponha a etiqueta "Spec Aprovada" na issue. (...)"

O mesmo no envio recusado:

- Hoje: "O envio da branch X foi recusado. **Próximo passo: rode o agente de issues de novo nesta issue e, se repetir, abra o registro da execução.**"
- Proposto: "O envio da branch X foi recusado. **Se repetir, abra o registro da execução.**"

Fora da retomada (PP, P e especificação), os dois textos ficam como estão: ali, rodar de novo é o caminho certo.

### Texto 2: a branch foi apagada e a aprovação continua na issue

O aviso fala de bloqueio mesmo quando a aprovação só ficou porque a issue mudou de tamanho.

- Hoje: "(...) A aprovação continua na issue. Para recomeçar, feche o pull request de especificação, se ainda estiver aberto, tire a etiqueta "Spec Aprovada", e rode o agente de issues nesta issue de novo, para ele escrever outra especificação. **As etiquetas de bloqueio da issue também precisam sair.**"
- Proposto: "(...) para ele escrever outra especificação. **Se a issue tiver etiquetas de bloqueio, elas também precisam sair.**"

### Texto 3: o GitHub não respondeu na conferência

O comentário não fala do bloqueio que a issue pode ter ganhado durante o trabalho.

Quando a aprovação continua na issue:

- Hoje: "Não foi possível conferir o pull request da especificação. A aprovação continua na issue. Antes de tentar de novo, confira que há um único pull request de especificação aberto e que a branch existe."
- Proposto: "(...) Antes de tentar de novo, confira que há um único pull request de especificação aberto e que a branch existe. **Se a issue tiver etiquetas de bloqueio, elas também precisam sair.**"

Quando a aprovação já não está na issue:

- Hoje: "(...) Para tentar de novo, confira que há um único pull request de especificação aberto e que a branch existe, e só então ponha a etiqueta "Spec Aprovada". Aprovada de novo, a retomada acontece sozinha só no dia seguinte (...)"
- Proposto: "(...) e só então ponha a etiqueta "Spec Aprovada". **Se a issue tiver etiquetas de bloqueio, elas também precisam sair.** Aprovada de novo, a retomada acontece sozinha só no dia seguinte (...)"

### Texto 4: o GitHub não respondeu e a publicação foi recusada, em todas as fases

- Hoje: "Não foi possível falar com a API do GitHub **em https://api.github.com/repos/dono/repo/issues/95**." Proposto: "Não foi possível falar com a API do GitHub."
- Hoje: "A API do GitHub respondeu 500 **em https://api.github.com/repos/dono/repo/issues/95**." Proposto: "A API do GitHub respondeu 500."

A mensagem da API e a dica de permissão, quando existem, continuam no comentário. O endereço fica só no registro da execução.

## Regras

- RN-01: As regras da retomada definidas na #254 não mudam. Só mudam os textos acima. Fonte: issue #260.
- RN-02: Na retomada, o motivo da falha não manda rodar o agente de novo. O caminho vem do resto do comentário. Fonte: issue #260.
- RN-03: O comentário só afirma que há bloqueio quando isso é certo. Sem certeza, usa "Se a issue tiver etiquetas de bloqueio". Fonte: issue #260 e D-01.
- RN-04: O comentário não mostra endereço técnico. O registro da execução continua mostrando. Fonte: issue #260.

## Critérios de aceite

- CA-01: QUANDO o trabalho do agente se perde ou o envio é recusado na retomada ENTÃO o comentário DEVE trazer o Texto 1 proposto e manter igual o resto. Cobre RN-02.
- CA-02: QUANDO o mesmo acontece fora da retomada ENTÃO o comentário DEVE continuar como hoje, com "Próximo passo". Cobre RN-01.
- CA-03: QUANDO a branch foi apagada e a aprovação continua na issue, com ou sem bloqueio, ENTÃO o comentário DEVE trazer o Texto 2 proposto. Cobre RN-03 e mantém o CA-69 da #254.
- CA-04: QUANDO a conferência falha e a aprovação continua, foi retirada ou já não estava na issue ENTÃO o comentário DEVE trazer o Texto 3 proposto. Cobre RN-03.
- CA-05: QUANDO o GitHub não responde ou responde com erro e a publicação é recusada, em qualquer fase, ENTÃO o comentário NÃO DEVE mostrar o endereço e DEVE manter o código do erro, a mensagem da API e a dica de permissão, quando houver. Cobre RN-04.
- CA-06: QUANDO qualquer etapa do agente falha ao falar com o GitHub ENTÃO o registro da execução DEVE mostrar o endereço nos casos em que hoje mostra. Cobre RN-04.
- CA-07: QUANDO o pacote traz a branch errada e o pull request está fechado ou duplicado, ou a branch foi apagada, ENTÃO o motivo DEVE ser o do pacote, e o estado do pull request DEVE ser informado mesmo assim. Já é assim, falta o teste. Cobre RN-01.
- CA-08: QUANDO o pull request da especificação só aparece depois da primeira página da lista ENTÃO a retomada DEVE encontrá-lo, e um segundo em outra página DEVE contar como duplicado. Já é assim, falta o teste. Cobre RN-01.
- CA-09: QUANDO o pull request aberto não é o que foi retomado ENTÃO o motivo DEVE ser "O pull request de especificação desta issue não é mais o que foi retomado: o pull request não foi atualizado." Já é assim, falta o teste. Cobre RN-01.
- CA-10: QUANDO um passo termina com erro inesperado no teste que cruza os finais da retomada ENTÃO esse teste DEVE falhar, também se o erro só aparecer como aviso. Os erros simulados de propósito continuam aceitos. Cobre RN-01.

## Fora do escopo

- Mudar qualquer regra da retomada.
- Observação, sem alterar: no Texto 2, "para ele escrever outra especificação" não considera que uma issue que virou PP ou P não teria especificação.

## Plano de execução

Um só desenvolvedor (dev-devops), um commit por tarefa.

`Fase 1 (paralelo possível): T1 [P] T2 [P]` → `Fase 2 (sequencial): T3, T4, T5`

- T3 e T4 não rodam juntas: a prova por mutação estraga de propósito um código que os testes da outra usam.
- Gate de cada tarefa: `node scripts/test-failures.js <arquivos de teste da tarefa>` e `npm run lint`. O projeto não tem typecheck nem formatador.
- Gate de fase (1 e 2): `npm test` e `npm run lint`, uma vez ao fim da fase e antes do reviewer.
- Prova por mutação: ver o teste cair com o defeito e desfazer só a própria edição, conferindo com `git diff`.

## Tarefas

### T1 [P]: Textos 1 e 4

- O quê: tirar "Próximo passo: rode..." só na retomada e tirar o endereço do motivo que vai ao comentário.
- Onde: `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/select-issues.js`, `tests/issue-claude-agent-open-pull-request.test.js`.
- Depende de: nada.
- Reaproveita: `NEXT_STEP`, `UNREADABLE_PACKAGE`, `pushBranch`, `reportFailure` e, nos testes, `reportOf`.
- Atenção: `request` é usada também pela seleção, pela fila e pela retirada da aprovação, que só registram a mensagem do erro. Sugestão: manter a mensagem completa e levar o texto sem endereço em um campo próprio, usado só ao gravar `failure_reason`. `createPullRequest` monta os próprios textos e também entra.
- Atende: RN-02, RN-04, CA-01, CA-02, CA-05, CA-06.
- Pronto quando: os textos saem como propostos; os testes atuais de "Próximo passo" fora da retomada passam sem alteração; gate verde.
- Teste: unitário. Falham primeiro: pacote ilegível e envio recusado em `build`; falha de rede e resposta 500 sem endereço em `failure_reason` e com endereço no registro.
- Modelo: padrao
- Status: feita. Commit 7613285. Gate: 425 testes verdes em 5 arquivos e lint verde. Falharam primeiro 11 testes, como "na retomada, o envio recusado não manda rodar o agente de novo", que saía com "Próximo passo". Prova por mutação no teste da fase de especificação: falhou com o defeito.

### T2 [P]: Textos 2 e 3

- O quê: usar a frase condicional sobre bloqueio nos dois casos.
- Onde: `.github/issue-agent/progress-comment.js` (`restartWay`, `unknownWay`, `reopenWay`), `tests/issue-claude-agent-progress-comment.test.js`, `tests/issue-claude-agent-resume-matrix.test.js`.
- Depende de: nada.
- Reaproveita: a frase que já existe em `reopenWay`, extraída para um nome único.
- Atenção: o teste da matriz exige hoje a frase antiga do Texto 2, e só com bloqueio. Essa conferência muda de propósito (D-01): passa a exigir a frase nova sempre que a aprovação continua.
- Atende: RN-03, CA-03, CA-04.
- Pronto quando: os textos saem como propostos, na posição indicada; o caso do pull request fechado ou duplicado não muda; gate verde.
- Teste: unitário e matriz. Falham primeiro: branch apagada com tamanho trocado e sem bloqueio; conferência que falhou com a aprovação `kept`, `released` e `absent`.
- Modelo: padrao
- Status: feita. Commit d9f6aba. Falharam primeiro os 4 testes novos do comentário de andamento e 50 casos da matriz. Gate: 336 testes verdes em 3 arquivos e lint verde.

### T3: Testes da publicação na retomada

- O quê: cobrir a ordem das recusas, a leitura além da primeira página e o motivo exato.
- Onde: `tests/issue-claude-agent-open-pull-request.test.js`.
- Depende de: T1.
- Reaproveita: `continuationPackage`, `publish`, `specPullRequest`, `outputValue`.
- Atenção: a resposta simulada de `publish` é a mesma em toda página, e uma página cheia (100) repetiria sem fim. O teste de CA-08 precisa responder conforme o `page` do endereço.
- Atende: CA-07, CA-08, CA-09.
- Pronto quando: cada teste cai com o seu defeito e volta a passar sem ele. CA-07: inverter a recusa do pacote com a do pull request. CA-08: ler só a primeira página. CA-09: trocar o motivo pelo de "não tem um único pull request". Gate verde.
- Teste: integração. Já nascem passando, por isso a prova é por mutação.
- Modelo: padrao
- Status: feita. Commit 2f0d8d5. Os testes nasceram passando; na prova por mutação, os defeitos derrubaram 3, 2 e 2 testes. Gate: 205 testes verdes em 1 arquivo e lint verde.

### T4: A matriz percebe erro inesperado

- O quê: conferir como cada passo terminou, contra o que o cenário espera.
- Onde: `tests/resume-ending-helpers.js`, `tests/issue-claude-agent-resume-matrix.test.js`.
- Depende de: T2, T3.
- Reaproveita: `resumeSteps`, usado pelas duas formas de rodar.
- Medido hoje nos 240 casos: a publicação da parada sai com 1 em 40 (só no resultado ilegível, "o tipo do resultado não é conhecido"); a retirada da aprovação sai com 1 em 70 (só com a falha simulada, "respondeu 500 ao tirar a etiqueta"); o passo do comentário sai com 0 e sem escrever nada em todos. Os demais saem com 0.
- Atenção: conferir também a mensagem do erro esperado, senão um erro novo se esconde em um passo que já falharia. No passo do comentário, qualquer `::warning::` conta como erro, porque ele engole a falha. O ajudante serve a outros dois arquivos de teste, com outras falhas simuladas: ele devolve o resultado dos passos e a conferência fica na matriz.
- Atende: CA-10.
- Pronto quando: a matriz cai com um erro lançado em cada um dos três passos, um por vez, inclusive depois de o comentário já ter sido gravado, e com uma mensagem diferente em um passo que já deveria falhar; gate verde com a matriz, `tests/issue-claude-agent-resume-endings.test.js` e `tests/issue-claude-agent-open-pull-request.test.js`.
- Teste: a própria matriz, com prova por mutação.
- Modelo: padrao
- Status: feita. Commit cb5dc3e. Na prova por mutação, a matriz falhou com um erro em cada um dos três passos e com a mensagem trocada; com o erro lançado depois de o comentário já gravado, caíram 240 casos. Gate: 475 testes verdes em 3 arquivos e lint verde.

### T5: Nota de mudança

- O quê: criar a nota vazia, porque nada disso vai no pacote publicado (como na #267).
- Onde: `.changeset/fix-260-textos-da-retomada.md`.
- Depende de: T4.
- Atende: regra do projeto de uma nota por pull request.
- Pronto quando: `npx changeset status --since=origin/main` termina sem erro; gate de fase verde.
- Teste: nenhum.
- Modelo: economico
- Status: feita. Commit 60266de. Nota vazia criada. `npx changeset status --since=origin/main` terminou sem erro após o merge 8fd93f9. Gate de fase: 2278 testes verdes e lint verde.

Revisão: aprovada pelo reviewer em 2026-12-24, sem achado que bloqueia. Código conferido em f83c244, com 22 de 22 mutações percebidas pelos testes e 2278 testes verdes.

## Dúvidas

Para o product-owner: nenhuma.

Para o usuário: nenhuma em aberto. Ele aprovou a especificação em 2026-12-24, com todas as recomendações:

- D-01: nos Textos 2 e 3, usar a frase condicional ou ler as etiquetas da issue para só falar de bloqueio quando ele existe? Recomendado: a condicional. Ela não precisa de dado novo e já é usada no caso do pull request fechado. Resposta: usar a frase condicional.
- D-02: quando o próprio agente para por um bloqueio, o comentário já lista as etiquetas que precisam sair, e a frase condicional vem depois, repetindo o aviso. Aceitar a repetição? Recomendado: sim, é inofensiva e mantém um texto só. Resposta: aceitar a repetição.
- D-03: no Texto 3, se a automação tentou retirar a aprovação e não conseguiu, o comentário usa outro texto, que também não fala de bloqueio. A issue não cita esse caso. Recomendado: deixar como está. Resposta: não mexer.
