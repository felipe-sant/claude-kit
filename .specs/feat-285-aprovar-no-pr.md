# Aprovar a especificação pela etiqueta no pull request, e não na issue

> Status: implementada
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/285-aprovar-no-pr
> Criada em: 2026-12-24

Issue: #285. Parte das regras da retomada da #254 e da fila da #261, que só mudam onde está dito aqui.

## Objetivo

O dono lê a especificação no pull request, mas para aprovar precisa procurar a issue e pôr a etiqueta lá. A etiqueta "Spec Aprovada" passa a valer no próprio pull request da especificação, e só nele.

"Retomada" é quando o Jerry, o agente de issues, volta a uma issue M aprovada para fazer o código.

## Regras

- RN-01: A aprovação é a etiqueta "Spec Aprovada" em um pull request aberto do Jerry: branch deste repositório com o número da issue no nome e a linha "Aberto pelo agente de issues.". Fonte: issue #285.
- RN-02: O Jerry só retoma a M quando há um único pull request de especificação aberto para ela (etiqueta "Spec") e ele está aprovado. A prioridade na fila não muda. Fonte: issue #285 e #254.
- RN-03: Na G, a aprovação continua valendo depois que o pull request perde "Spec" ao sair do rascunho. Ele segue fora do limite de 3 enquanto estiver aprovado. Fonte: issue #285 e #274.
- RN-04: Só vale a etiqueta posta por pessoa. O GitHub já exige permissão de triagem ou maior para pôr etiqueta. Posta por robô, não acorda a fila nem conta quando a fila é lida. Fonte: issue #285; conferir também na leitura é proposta (D-02).
- RN-05: A etiqueta em pull request que não é do Jerry, ou que não tem "Spec", não acorda a fila. Fonte: issue #285.
- RN-06: Tamanho e bloqueios continuam na issue, com as mesmas regras. Tirar um bloqueio da issue continua acordando a fila. Fonte: issue #285.
- RN-07: Quando hoje o Jerry retira a aprovação da issue, passa a retirá-la do pull request que retomou, mesmo que ele tenha sido fechado no meio. Os casos em que ela fica não mudam. Fonte: issue #285; o pull request fechado é proposta (D-04).
- RN-08: Aprovação em pull request fechado não vale. Fonte: proposta (D-04). Duas consequências:
  - a M ou a G recusada (pull request fechado e branch apagada) volta à fila sem precisar tirar etiqueta da issue;
  - o pull request reaberto ainda com a etiqueta volta aprovado. Reabrir não acorda a fila: ele entra na próxima conferência.
- RN-09: A etiqueta "Spec Aprovada" na issue deixa de ter efeito quando esta mudança entrar. Fonte: proposta (D-05).
- RN-10: Mudar a especificação depois de aprovada não retira a aprovação. O aviso atual continua: ele compara com a versão publicada, não com a do momento da aprovação. Fonte: comportamento atual (D-03).

## O que o dono faz em cada parada

| Situação | A aprovação | Para seguir |
| --- | --- | --- |
| Falha técnica ou publicação recusada | sai do pull request | pôr a etiqueta de novo no pull request |
| Bloqueio na issue | fica no pull request | tirar o bloqueio da issue |
| A issue deixou de ser M | fica no pull request | segue com o time |
| Recusa por mexer nas automações do GitHub | sai do pull request | o time faz a mudança; não aprovar de novo |
| Pull request fechado | não vale; se o Jerry estava trabalhando, também sai, salvo bloqueio ou troca de tamanho | reabrir e conferir se a etiqueta está lá; ou apagar a branch, para o Jerry escrever outra |
| Mais de um pull request de especificação | só sai do que foi retomado | deixar um só aberto, com a etiqueta |
| Branch apagada | sai, salvo bloqueio ou troca de tamanho | fechar o pull request, se ainda aberto, e rodar o Jerry de novo; aprovar o novo |

O prazo não muda: aprovada de novo no mesmo dia, a retomada sozinha só acontece no dia seguinte, ou antes por pedido manual.

## Textos: como é e como fica

"Atual" é o texto da principal em 24/12. Só muda o trecho citado. Os acréscimos da #260 sobre bloqueio ficam como ela os deixar.

**Descrição do pull request e comentário de abertura**

| Atual | Proposto |
| --- | --- |
| Para **aprovar**, ponha a etiqueta "Spec Aprovada" na issue. | Para **aprovar**, ponha a etiqueta "Spec Aprovada" neste pull request. |
| No primeiro envio de código com a etiqueta "Spec Aprovada" na issue, o pull request sai do rascunho | No primeiro envio de código com a etiqueta "Spec Aprovada" neste pull request, ele sai do rascunho |
| para aprovar, ponha a etiqueta "Spec Aprovada" na issue. | para aprovar, ponha a etiqueta "Spec Aprovada" nesse pull request. |

**Comentários da retomada**

| Atual | Proposto |
| --- | --- |
| A aprovação foi retirada da issue (em todas as frases) | A aprovação foi retirada do pull request |
| Não foi possível retirar a aprovação da issue: tire a etiqueta "Spec Aprovada" à mão. | Não foi possível retirar a aprovação do pull request: tire a etiqueta "Spec Aprovada" dele à mão. |
| tire a etiqueta "Spec Aprovada" da issue à mão: a mudança já foi entregue. | tire a etiqueta "Spec Aprovada" do pull request à mão: a mudança já foi entregue. |
| A issue já está sem a etiqueta "Spec Aprovada". | O pull request já está sem a etiqueta "Spec Aprovada". |
| Para tentar de novo, ponha a etiqueta "Spec Aprovada" outra vez. | Para tentar de novo, ponha a etiqueta "Spec Aprovada" outra vez no pull request da especificação. |
| e então ponha a etiqueta "Spec Aprovada" na issue. | e então ponha nele a etiqueta "Spec Aprovada". |
| e só então ponha a etiqueta "Spec Aprovada". | e só então ponha nele a etiqueta "Spec Aprovada". |
| A aprovação continua na issue. | A aprovação continua no pull request. |
| Para continuar, deixe um único pull request de especificação aberto. (aprovação mantida) | Para continuar, deixe um único pull request de especificação aberto, com a etiqueta "Spec Aprovada". |
| feche o pull request, apague a branch e tire a etiqueta "Spec Aprovada". | feche o pull request e apague a branch. |
| feche todos os pull requests de especificação da issue, apague as branches deles e tire a etiqueta "Spec Aprovada". | feche todos os pull requests de especificação da issue e apague as branches deles. |
| se ainda estiver aberto, tire a etiqueta "Spec Aprovada", e rode o agente | se ainda estiver aberto, e rode o agente |
| A aprovação continua na issue: não foi possível retirá-la. Com um único pull request de especificação aberto, o Jerry retoma | A aprovação continua no pull request: não foi possível retirá-la. Com um único pull request de especificação aberto, e com a etiqueta, o Jerry retoma |
| com um único aberto e a branch presente, o Jerry retoma | com um único aberto, com a etiqueta e a branch presente, o Jerry retoma |
| Para não retomar, tire a etiqueta "Spec Aprovada" da issue à mão. | Para não retomar, tire a etiqueta "Spec Aprovada" do pull request à mão. |
| A aprovação continua na issue, mas o agente de issues não retoma a mudança porque ela deixou de ser M: ela segue com o time. | A aprovação continua no pull request, mas o agente de issues não retoma a mudança porque a issue deixou de ser M: ela segue com o time. |
| A aprovação continua na issue: quando as etiquetas de bloqueio saírem, | A aprovação continua no pull request: quando as etiquetas de bloqueio saírem da issue, |
| A aprovação ficou na issue porque ela tem bloqueio ou não é mais M | A aprovação ficou no pull request porque a issue tem bloqueio ou não é mais M |
| Ela ficou na issue e o time precisa / Enquanto ela estiver na issue | Ela ficou no pull request e o time precisa / Enquanto ela estiver no pull request |
| Confira se a etiqueta "Spec Aprovada" continua na issue. | Confira se a etiqueta "Spec Aprovada" continua no pull request. |

**Recusas**

| Atual | Proposto |
| --- | --- |
| A issue perdeu a etiqueta "Spec Aprovada": o pull request não foi atualizado. | O pull request perdeu a etiqueta "Spec Aprovada": ele não foi atualizado. |
| A issue N tem pull request de especificação aberto e está sem a etiqueta "Spec Aprovada". Se o código ainda não foi enviado a ele, aprove com a etiqueta; | A issue N tem pull request de especificação aberto, sem a etiqueta "Spec Aprovada" posta por uma pessoa. Se o código ainda não foi enviado a ele, aprove com a etiqueta no pull request; |

**Guia do repositório (`.claude/CLAUDE.md`)**: editado à mão, com a autorização do usuário (D-07).

- Atual 1: `quando uma pessoa põe "Spec Aprovada" ou tira um bloqueio`
- Proposto 1: `quando uma pessoa põe "Spec Aprovada" no pull request da especificação (com conflito, fica para o horário diário) ou tira um bloqueio da issue`
- Atual 2: `e o dono aprova com a etiqueta "Spec Aprovada"`
- Proposto 2: `e o dono aprova com a etiqueta "Spec Aprovada" nesse pull request`

O README e o guia de contribuição não citam a etiqueta.

## Critérios de aceite

- CA-01: QUANDO uma pessoa põe "Spec Aprovada" em um pull request de especificação do Jerry, aberto e sem conflito, ENTÃO o sistema DEVE conferir a fila na hora. (RN-01)
- CA-02: QUANDO a etiqueta é posta por robô, em pull request fechado, de cópia de outra pessoa, sem a linha do Jerry ou sem "Spec", ou a etiqueta é outra, ENTÃO o sistema NÃO DEVE conferir a fila. (RN-04, RN-05)
- CA-03: QUANDO qualquer etiqueta é posta em um pull request do Jerry ENTÃO a conferência feita no fechamento de pull request NÃO DEVE disparar. (RN-05)
- CA-04: QUANDO a M tem um único pull request de especificação aberto e aprovado ENTÃO o Jerry DEVE retomá-la antes das outras, no mesmo pull request. (RN-02)
- CA-05: QUANDO a etiqueta está só na issue ENTÃO o sistema NÃO DEVE tratá-la como aprovada nem conferir a fila. (RN-09)
- CA-06: QUANDO quem pôs a etiqueta por último foi um robô ENTÃO a leitura da fila e a saída do rascunho NÃO DEVEM contá-la. QUANDO não dá para ler quem pôs, a execução DEVE parar com erro, sem começar nada. (RN-04)
- CA-07: QUANDO há dois pull requests de especificação e só um está aprovado ENTÃO o Jerry NÃO DEVE retomar, e o pedido manual DEVE dizer que há mais de um. (RN-02)
- CA-08: QUANDO a G está aprovada ENTÃO o pull request dela NÃO DEVE contar no limite de 3, com ou sem "Spec". A M aprovada com bloqueio DEVE contar, como hoje. (RN-03, RN-06)
- CA-09: QUANDO chega o primeiro código em uma G aprovada no pull request ENTÃO ele DEVE sair do rascunho como hoje; sem a aprovação, NÃO DEVE. (RN-03)
- CA-10: QUANDO a retomada termina em um caso que hoje retira a aprovação ENTÃO o sistema DEVE tirá-la do pull request retomado, aberto ou fechado, e NÃO DEVE mexer em outro nem na issue. (RN-07)
- CA-11: QUANDO a issue tem bloqueio ou deixou de ser M ENTÃO a aprovação DEVE ficar no pull request, salvo a recusa por mexer nas automações, como hoje. (RN-07)
- CA-12: QUANDO a etiqueta sai do pull request durante o trabalho ENTÃO a publicação DEVE ser recusada com o texto proposto. (RN-01)
- CA-13: QUANDO o pull request aprovado é fechado e a branch apagada ENTÃO a issue DEVE voltar à fila, se nada mais a impedir. QUANDO é reaberto com a etiqueta, DEVE valer como aprovado. (RN-08)
- CA-14: QUANDO o Jerry comenta, recusa ou descreve a aprovação ENTÃO DEVE usar os textos propostos, e nenhum texto DEVE mandar pôr ou tirar "Spec Aprovada" na issue. (RN-07, RN-09)
- CA-15: QUANDO a especificação muda depois de aprovada ENTÃO a aprovação DEVE continuar, com o aviso atual na entrega. (RN-10)

## Critérios de sucesso

- Antes do merge: checagens verdes, com o GitHub simulado.
- **Só se prova no GitHub, e o pull request deve dizer isso**: a etiqueta posta em um pull request real acordar a fila, inclusive em um aberto antes desta mudança; a leitura de quem pôs a etiqueta com as permissões que os trabalhos já têm; e a retirada em pull request já fechado.

## Fora do escopo

- Mudar regra de bloqueio, tamanho, prazo ou nova tentativa.
- Sair do rascunho no momento da aprovação da G: continua no envio seguinte.
- Conferir a fila ao reabrir pull request.
- Ler comentário do pull request: é a #284.
- Atualizar a documentação da issue #113: é passo do dono no GitHub.

## Desenho

**Gatilho.** A recomendação é o evento `pull_request`, já usado no fechamento, com `labeled` a mais. A proposta inicial era `pull_request_target`, que roda mesmo com conflito, mas ele não funciona aqui hoje:

- As três execuções desta automação com esse evento falharam ao iniciar em 24/12, e a #268 o trocou por `pull_request`, que depois funcionou.
- A documentação do GitHub ("Securely using pull_request_target") diz que a política padrão bloqueia esse evento em repositório público. Voltar a ele exige o dono mudar a política (D-01).
- A mesma página diz qual versão do arquivo roda: em `pull_request`, a do commit de merge do pull request; em `pull_request_target`, a da branch padrão. O trabalho não baixa código e só chama o agente na principal.
- Custo aceito: com conflito, `pull_request` não roda. A aprovação não se perde e entra no horário diário, em outra conferência da fila ou por pedido manual.

**Onde cada leitura passa a ser feita.**

| Ponto | Hoje lê na issue | Passa a ler | Chamadas a mais |
| --- | --- | --- | --- |
| Gatilho da fila | evento de etiqueta da issue | evento de etiqueta do pull request | 0 |
| Seleção: retomada, recusas, limite de 3, aviso de bloqueio e fila vazia | etiquetas da issue | etiquetas dos pull requests abertos, já buscados | 0 |
| Seleção: quem pôs a etiqueta (D-02) | não lê | eventos do pull request | 1 por pull request aberto do Jerry com a etiqueta, em cada leitura da fila (mais, se passar de 100 eventos) |
| Publicação da retomada | etiquetas da issue | pull request já buscado; tamanho e bloqueio seguem na issue | 0 |
| Retirada | 1 leitura e 1 remoção na issue | tamanho e bloqueio na issue, etiqueta e remoção no pull request | 1 |
| Saída do rascunho da G | etiquetas da issue | pull request já buscado; tamanho segue na issue | 0, mais 1 de quem pôs (D-02) |
| Comentários e descrição | não leem | não leem | 0 |

**Leitura única.** A etiqueta posta por robô é descartada ao ler os pull requests, antes da escolha. Daí em diante, "aprovada" quer dizer: algum pull request aberto do Jerry para a issue tem a etiqueta. A retomada exige também "Spec" e um só pull request de especificação. O descarte não alcança automação que use o acesso de uma pessoa: para o GitHub, quem pôs foi a pessoa.

**Transição.** Situação em 24/12, 22:16 UTC: #239 e #242 estão abertas com a etiqueta na issue, mas os pull requests delas (276 e 271) já receberam o código, saíram do rascunho e estão sem "Spec". Nenhuma das duas espera retomada. Passos do dono, com a lista reconferida no merge:

1. Listar as issues abertas com "Spec Aprovada".
2. Se o pull request ainda tem "Spec", ou se é de uma G em desenvolvimento, pôr a etiqueta nele depois do merge.
3. Tirar a etiqueta da issue, em todos os casos. Ela não tem mais efeito, é só limpeza.
4. Nos pull requests de especificação já abertos, a descrição ainda diz "na issue": corrigir à mão a linha "Para aprovar".

O pull request desta tarefa traz esses passos e a lista do dia.

| Opção | A favor | Contra |
| --- | --- | --- |
| Reaprovar à mão (recomendada) | nada fica no código; hoje não há aprovação pendente | depende de o dono seguir os passos |
| Aviso automático na issue | cobre o esquecimento e o hábito antigo | mais uma automação para manter e retirar depois |

**Outras tarefas.**

- #260: aprovada e em andamento. Muda os mesmos comentários e testes. Esta tarefa parte da principal já com ela.
- #284: ainda sem especificação na pasta dela em 24/12. Pela issue, as duas se encontram nos eventos de pull request, na descrição (que hoje diz que comentário não é lido) e no ajuste de especificação já aprovada (D-06). Quem entrar depois junta os textos.

## Plano de execução

Um só desenvolvedor (dev-devops), um commit por tarefa, depois de a #260 entrar na principal.

`Fase 1: T1 [P] T2 [P]` → `Fase 2: T3 [P] T4 [P]` → `Fase 3: T5, T6`

- As `[P]` não dividem arquivos. Entre a T1 e a T5 a branch fica em estado misto: só vai para a principal inteira.
- Gate de cada tarefa: `node scripts/test-failures.js <testes da tarefa>` e `npm run lint`. O projeto não tem typecheck nem formatador.
- Gate de fase (1, 2 e 3): `npm test`, `npm run lint` e `node bin/ai-sync.js --check`, uma vez ao fim da fase e antes do reviewer.

## Tarefas

### T1 [P]: A seleção lê a aprovação no pull request

- O quê: ler a aprovação dos pull requests abertos, descartar a posta por robô e ajustar as duas recusas da seleção.
- Onde: `.github/issue-agent/select-issues.js`, `tests/issue-claude-agent-select.test.js`, `tests/issue-agent-select.test.js`; `tests/issue-claude-agent-queue.test.js`, se o GitHub simulado precisar.
- Depende de: nada.
- Reaproveita: `fetchOpenPulls`, `normalizePull`, `isJerryPull`, `fetchAllPages`.
- Atenção: `specPullsOf` descarta as etiquetas e exige "Spec"; `isWaitingOwner`, `blockedNote` e `isBlockedCandidate` precisam enxergar também a G sem "Spec". `emptyReason` hoje não recebe os pull requests. Em `/issues/N/events`, vale o último `labeled` da etiqueta, com `actor.type`. Exportar a conferência de autoria para a T4.
- Atende: RN-01 a RN-04, RN-06, RN-08, RN-09; CA-04 a CA-08, CA-13.
- Pronto quando: os critérios passam, a tabela `SPEC_WAITING` continua com os mesmos resultados lendo do pull request, e o número de chamadas é conferido em teste; gate verde.
- Teste: unitário e integração com API simulada. Falham primeiro: M aprovada só no pull request é retomada; aprovada só na issue, não.
- Modelo: padrao
- Status: feita (commit 97e9f96; vermelho antes: 17 testes, ex.: "a etiqueta de aprovação só na issue não aprova nada e a M segue esperando o dono"; testes reforçados depois, provados por mutação, em 81fe283 e d347a18; gate final em d347a18: npm test com 2433 passando, lint ok, --check ok; a conferir na validação real: ler quem pôs a etiqueta com as permissões atuais; limite aceito: o autor do pull request não é conferido, então quem tem escrita no repositório pode forjar a branch e a linha do Jerry; aprovada pelo reviewer em 3bf6def).

### T2 [P]: A etiqueta no pull request acorda a fila

- O quê: acrescentar `labeled` a `pull_request` com um trabalho próprio, e deixar `issues` só com `unlabeled`.
- Onde: `.github/workflows/issue-queue-resume.yml`, `tests/issue-queue-resume-workflow.test.js`, `tests/issue-labels.test.js`, se preciso.
- Depende de: nada.
- Reaproveita: as condições de `pull-request-closed` e o avaliador `runs` do teste.
- Atenção: `pull-request-closed` não confere a ação. Sem `github.event.action == 'closed'`, ele dispararia com qualquer etiqueta. Manter `permissions: {}` no topo, só `actions: write` no trabalho, sem checkout e sem dado do evento nos passos. O teste que proíbe `pull_request_target` continua.
- Atende: RN-01, RN-04 a RN-06, RN-09; CA-01 a CA-03, CA-05.
- Pronto quando: cada condição tem um caso que falha sem ela; actionlint verde no CI; gate verde.
- Teste: unitário. Falham primeiro: etiqueta no pull request dispara; etiqueta na issue não; outra etiqueta não aciona o trabalho de fechamento.
- Modelo: padrao
- Status: feita (commit 8ca2564; vermelho antes: 8 testes, ex.: "a aprovação posta na issue não confere a fila"; gate final em d347a18: npm test com 2433 passando, lint ok, --check ok; actionlint ok após o último merge da principal (93e567c), sem mudança no workflow depois; a conferir na validação real: a etiqueta em um pull request real acordar a fila, inclusive em um já aberto; aprovada pelo reviewer em 3bf6def).

### T3 [P]: Publicação e retirada no pull request

- O quê: conferir a aprovação no pull request ao publicar e retirá-la dele.
- Onde: `.github/issue-agent/open-pull-request.js` (`buildRefusal`, `publishBuild`), `.github/issue-agent/release-approval.js`, `tests/issue-claude-agent-open-pull-request.test.js`, `tests/issue-claude-agent-release-approval.test.js`, `tests/resume-ending-helpers.js`, `tests/issue-claude-agent-resume-endings.test.js`, `tests/issue-claude-agent-resume-matrix.test.js`.
- Depende de: T1.
- Reaproveita: `removeIssueLabel`, que já serve a pull request, e `SPEC_PULL`, que o trabalho de publicação já define no ambiente.
- Atenção: o GitHub simulado dos finais guarda uma lista só de etiquetas; separar issue e pull request, para provar que a issue não é tocada. Número de pull request ausente ou inválido é erro, com o resultado `failed`. Nesta tarefa, os testes de texto só mudam no que a recusa mudou.
- Atende: RN-01, RN-07, RN-10; CA-10 a CA-12, CA-15.
- Pronto quando: o teste lê de volta as etiquetas dos dois lados; os 240 casos da matriz continuam com o mesmo resultado de aprovação; gate verde.
- Teste: unitário e integração. Falham primeiro: retirada no pull request com a issue intacta; publicação recusada quando só a issue tem a etiqueta.
- Modelo: padrao
- Status: feita (commit d44fec5; vermelho antes: 156 testes, ex.: a publicação recusava com "A issue perdeu a etiqueta"; testes reforçados depois, provados por mutação, em 81fe283 e d347a18; gate final em d347a18: npm test com 2433 passando, lint ok, --check ok; a conferir na validação real: retirar a etiqueta de um pull request fechado; aprovada pelo reviewer em 3bf6def).

### T4 [P]: Saída do rascunho da G

- O quê: ler a aprovação no pull request já buscado, com a conferência de quem a pôs.
- Onde: `.github/issue-agent/release-spec-draft.js`, `tests/issue-agent-release-spec-draft.test.js`.
- Depende de: T1.
- Reaproveita: a conferência de autoria da T1.
- Atende: RN-03, RN-04; CA-06, CA-09.
- Pronto quando: os casos atuais passam com a etiqueta no pull request, e com ela só na issue nada muda nele; gate verde.
- Teste: unitário. Falha primeiro: G aprovada só no pull request sai do rascunho.
- Modelo: padrao
- Status: feita (commit e718096; vermelho antes: 15 testes, ex.: "a G aprovada com código troca o texto, tira a etiqueta e só então sai do rascunho"; testes reforçados depois, provados por mutação, em 81fe283; gate final em d347a18: npm test com 2433 passando, lint ok, --check ok; aprovada pelo reviewer em 3bf6def).

### T5: Textos

- O quê: aplicar as tabelas de textos e ajustar a instrução da retomada, que passa a dizer que a aprovação veio "pela etiqueta "Spec Aprovada" no pull request da especificação".
- Onde: `.github/issue-agent/progress-comment.js`, `.github/issue-agent/open-pull-request.js` (`SPEC_APPROVAL`, `SPEC_TEAM_CONTINUES`), `.github/issue-agent/flow-build.md`, `tests/issue-claude-agent-progress-comment.test.js`, `tests/issue-claude-agent-open-pull-request.test.js`, `tests/issue-claude-agent-resume-endings.test.js`, `tests/issue-claude-agent-resume-matrix.test.js`, `tests/issue-claude-agent-prompt.test.js`.
- Depende de: T3 e a #260 na principal.
- Atende: CA-14.
- Pronto quando: os textos saem como propostos, e a matriz falha se algum final mandar pôr ou tirar a etiqueta "na issue" ou "da issue"; gate verde.
- Teste: unitário e matriz. Falha primeiro: a conferência nova da matriz.
- Modelo: padrao
- Status: feita (commit e41a3e3; vermelho antes: 270 testes, ex.: "quando a aprovação foi retirada, o fim diz como tentar de novo"; gate final em d347a18: npm test com 2433 passando, lint ok, --check ok; aprovada pelo reviewer em 3bf6def).

### T6: Guia do repositório e nota de mudança

- O quê: aplicar os dois trechos do guia, autorizados na D-07, e criar a nota vazia, como na #267 e na #274, porque nada disso vai no pacote.
- Onde: `.claude/CLAUDE.md`, `.changeset/feat-285-aprovar-no-pr.md`.
- Depende de: T5.
- Atende: critério de documentação da issue #285.
- Pronto quando: só os dois trechos mudam no guia; `npx changeset status --since=origin/main` termina sem erro; gate de fase verde.
- Teste: nenhum.
- Modelo: economico
- Status: feita (commits ba5904c, nota de mudança vazia, e 3bf6def, trechos do guia aplicados pela orchestrator; sem teste, como previsto; gate final em d347a18: npm test com 2433 passando, lint ok, --check ok, changeset status sem erro; aprovada pelo reviewer em 3bf6def).

## Dúvidas

Para o product-owner: nenhuma.

Do usuário: nenhuma em aberto. Ele aprovou a especificação em 24/12/2026 e aceitou as sete recomendações, conforme relatado pela orchestrator.

- D-01: qual gatilho usar? **Recomendado: `pull_request`**, que já funciona aqui. A alternativa roda mesmo com conflito, mas exige você liberar um evento que o GitHub bloqueia por segurança em repositório público. **Resposta: `pull_request`.**
- D-02: a etiqueta posta por robô deve ser ignorada também quando a fila é lida? Hoje o robô só não acorda a fila, mas a etiqueta dele valeria na conferência seguinte. **Recomendado: sim**, porque a issue diz que não conta. Custa uma chamada por pull request aprovado. Sem isso, saem o CA-06 e a parte de autoria da T1 e da T4. **Resposta: sim, ignorar também na leitura da fila.**
- D-03: a especificação mudada depois de aprovada deve perder a aprovação? **Recomendado: não**, manter o aviso de hoje. Retirar a cada envio atrapalharia o seu próprio ajuste e o trabalho do time na G. **Resposta: não perde a aprovação; fica o aviso de hoje.**
- D-04: a aprovação deve sair também do pull request fechado quando o Jerry para, e valer de novo se um pull request for reaberto com ela? **Recomendado: sim para as duas.** A primeira evita que uma tentativa que falhou volte aprovada; a segunda respeita quem reabriu. **Resposta: sim para as duas.**
- D-05: na transição, reaprovar à mão ou criar um aviso automático? **Recomendado: à mão.** Em 24/12 não havia aprovação pendente. **Resposta: à mão.**
- D-06: na #284, se você pedir ao Jerry um ajuste em uma especificação já aprovada, a aprovação sai? **Recomendado: sim**, porque o texto novo é dele e você ainda não o leu. Se aceito, a regra entra na especificação da #284, não aqui. **Resposta: sim; a regra entra na especificação da #284.**
- D-07: autoriza os dois trechos propostos para o `.claude/CLAUDE.md`? **Recomendado: sim.** Sem eles, o guia continua sem dizer onde pôr a etiqueta. **Resposta: sim, os dois trechos estão autorizados.**
