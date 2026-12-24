# Entregas do agente de issues que se perdem e fila que não volta

> Status: resolvida (reviewer e qa aprovaram em dfc2065, sem achado que bloqueie; CA-07 e CA-13 ainda se confirmam no GitHub, depois da mesclagem)
> Tipo: bug
> Tamanho: media
> Branch: fix/267-entregas-do-jerry
> Criada em: 2026-12-24

Issues: #267, #268, #263 e #269.

## Comportamento observado

- Trabalho pronto do agente de issues se perde porque um nome de arquivo cai em uma regra de recusa, ou porque a descrição traz o vínculo que fecha a issue.
- A fila não é conferida quando o dono mescla ou fecha um pull request do agente: a automação falha ao iniciar.
- Dentro da execução do agente, 86 testes falham com o código certo.
- Os testes deixam pastas temporárias para trás.
- O pull request de especificação não nasce ligado à issue. Quando o dono liga à mão, a issue passa a contar como já tendo pull request e a M aprovada deixa de ser retomada.

## Comportamento esperado

O agente sabe o que evitar, a entrega com o vínculo da própria issue é publicada, a fila volta na hora e os testes dão o mesmo resultado em qualquer ambiente, sem deixar sobras. O pull request de especificação já nasce ligado à issue, e a retomada funciona com essa ligação.

## Impacto

O dono não recebe trabalho pronto, a fila só volta no horário diário e uma falha real pode se esconder entre as 86 falsas.

## Como reproduzir

1. Peça ao agente uma issue em que ele crie um arquivo com "environ" no nome: adicionar e commitar é negado.
2. Entregue uma descrição com o vínculo da própria issue: a publicação recusa.
3. Mescle um pull request do agente: a conferência da fila falha ao iniciar.
4. Rode os testes com as informações da execução do agente no ambiente, ou com uma pasta temporária vazia, e veja as falhas e as sobras.

## Evidência

Medido nesta branch em 2026-12-24, antes de qualquer correção:

- Ambiente comum: 1905 testes, 0 falhas. Com `STAGE=build`, `GITHUB_REPOSITORY`, `GITHUB_OUTPUT`, `CI` e `GITHUB_ACTIONS` definidas: 86 falhas.
- Sobras em uma pasta temporária vazia: `apply-guide` 12, `final-check` 10, `publish-check` 7, `runner-temp` 1, `fatos` 1 e `registro` 1. A `retomada` não sobrou nesta medição.
- Sobra também `node-compile-cache`, que não vem dos testes: o próprio `npm` a cria (basta `npm --version`). Com `NODE_DISABLE_COMPILE_CACHE=1` ela não aparece.

- Estado real da #190 em 2026-12-24: o pull request de especificação #266 está ligado à issue à mão, com `Issue: #190` no corpo.

## Causa suspeita

Hipóteses: as das issues. O agente não é avisado das recusas; o aviso do vínculo só existe no fluxo das issues pequenas; o GitHub bloqueia por padrão o evento usado pela fila; os testes herdam o ambiente de quem os roda.

## Regras

Fonte de todas: usuário, conforme a orchestrator.

- **RN-01**: a regra que recusa comandos com "environ" não muda.
- **RN-02**: as instruções comuns avisam para não usar "environ" em nome de arquivo ou de branch.
- **RN-03**: as instruções comuns avisam das outras recusas que pegam texto comum: `$` e crase em qualquer comando, inclusive na mensagem de commit; `--file`, `--template`, `--body-file` e ` -F`; e caminho com `/proc/`.
- **RN-04**: o aviso de não escrever o vínculo que fecha a issue fica em um lugar só, nas instruções comuns, vale para as três fases (especificação, código e issues pequenas) e vence o padrão de pull request.
- **RN-05**: a publicação retira a linha que é só o vínculo da própria issue. Vale também com o nome deste repositório, com o endereço completo, como item de lista, em negrito, com ponto final e na forma `GH-N`, sempre que a linha for só isso. Vínculo com outra issue (inclusive `Closes GH-240`), com outro repositório ou no meio de uma frase é recusado. Nenhuma outra forma entra.
- **RN-06**: a fila passa a usar o evento permitido pelo GitHub, com as mesmas condições e permissões. O evento de etiquetas não muda.
- **RN-07**: os testes ignoram o ambiente de quem os roda, por lista do que é permitido, em todos os arquivos de teste.
- **RN-08**: os testes apagam as pastas temporárias que criam.
- **RN-09**: nenhum arquivo novo tem "environ" no nome.
- **RN-10** (issue #269): o pull request de especificação, nas M e G, nasce ligado à issue: a publicação põe `Closes #N` no corpo, no lugar de `Issue: #N`. Substitui a RN-09 da especificação da #254 só na parte "não fecha a issue" (e o CA-07 dela, que a cobre). O resto daquela regra continua: o agente não pega a issue de novo enquanto ela espera a aprovação.
- **RN-11** (issue #269): os pull requests de especificação antigos, com `Issue: #N`, continuam reconhecidos.
- **RN-12** (issue #269): a M aprovada é retomada no mesmo pull request, com a ligação automática ou feita à mão.
- **RN-13** (issue #269): o limite de 3 pull requests em espera e a escolha da próxima issue não mudam. Fechar a especificação sem mesclar devolve a issue à fila, como hoje. O comentário com o endereço continua.
- **RN-14** (issue #269): o aviso do topo diz que mesclar só a especificação fecha a issue e que o pull request só deve ser mesclado depois do código. Ele mostra só o texto do tamanho da issue: na M, o agente retoma; na G, o time segue.

## Critérios de aceite

- **CA-01** (RN-01, RN-02, RN-03): QUANDO o agente recebe as instruções, em qualquer fase, ENTÃO o sistema DEVE avisar de cada item da RN-02 e da RN-03, e as regras de recusa DEVEM continuar iguais.
- **CA-02** (RN-04): QUANDO o agente recebe as instruções, em qualquer fase, ENTÃO o sistema DEVE trazer o aviso do vínculo uma única vez e dizer que ele vence o padrão de pull request.
- **CA-03** (RN-05): QUANDO a descrição tem uma linha que é só o vínculo da própria issue ENTÃO o sistema DEVE retirar a linha e publicar, sem repetir o vínculo e mantendo o resto do texto.
- **CA-04** (RN-05): QUANDO a descrição tem vínculo com outra issue, mesmo junto do vínculo da própria, ENTÃO o sistema DEVE recusar. Vale para `Closes GH-240` e para outro repositório, mesmo com o mesmo número.
- **CA-05** (RN-05): QUANDO o vínculo, mesmo o da própria issue, está no meio de uma frase ENTÃO o sistema DEVE recusar como hoje.
- **CA-06** (RN-05): QUANDO a descrição não tem vínculo ENTÃO o sistema DEVE publicar exatamente como hoje.
- **CA-07** (RN-06): QUANDO uma pessoa mescla ou fecha um pull request do agente, sem conflito, ENTÃO o sistema DEVE conferir a fila na hora.
- **CA-08** (RN-06): QUANDO a etiqueta de uma issue muda ENTÃO o sistema DEVE agir como hoje, e as condições e permissões das duas conferências DEVEM ser as mesmas.
- **CA-09** (RN-07): QUANDO a suíte roda com `STAGE`, `GITHUB_REPOSITORY`, `GITHUB_OUTPUT`, `CI` e `GITHUB_ACTIONS` definidas ENTÃO o sistema DEVE ter zero falhas.
- **CA-10** (RN-07): QUANDO aparece no ambiente uma variável que não está na lista ENTÃO os testes DEVEM ignorá-la, sem que ninguém precise atualizar a lista.
- **CA-11** (RN-08): QUANDO a suíte termina, tendo começado com a pasta temporária vazia, ENTÃO a pasta DEVE estar vazia, e os testes DEVEM ter usado essa pasta, e não outra, sem contar a `node-compile-cache`, que é do `npm`.
- **CA-12** (RN-05): QUANDO a linha é só o vínculo da própria issue em qualquer das formas da RN-05 ENTÃO o sistema DEVE retirá-la e publicar.
- **CA-13** (RN-10, RN-13): QUANDO o agente abre o pull request de especificação de uma M ou G ENTÃO ele DEVE aparecer ligado à issue, com um único vínculo no corpo, e o comentário com o endereço DEVE continuar.
- **CA-14** (RN-11, RN-12): QUANDO a M é aprovada e o seu pull request de especificação está ligado à issue, de forma automática ou à mão, novo ou antigo, ENTÃO o sistema DEVE retomá-la nele, na fila e por pedido manual.
- **CA-15** (RN-13): QUANDO a issue espera a aprovação, ou tem outro pull request ligado além do de especificação, ENTÃO o sistema NÃO DEVE pegá-la, como hoje.
- **CA-16** (RN-13): QUANDO o dono fecha a especificação sem mesclar e apaga a branch ENTÃO a issue DEVE voltar à fila, e a contagem do limite de 3 DEVE ser a de hoje.
- **CA-17** (RN-14): QUANDO o pull request de especificação é aberto ENTÃO o aviso do topo DEVE dizer que mesclar só a especificação fecha a issue e que se mescla só depois do código, com o texto da M só na M e o da G só na G.
- **CA-18** (RN-03): QUANDO o agente recebe as instruções ENTÃO elas DEVEM citar `--body-file` pelo nome entre as opções recusadas e NÃO DEVEM mandar usá-la.

### A confirmar no GitHub, depois da mesclagem

- **CA-07**: a fila acordar na hora em uma mesclagem real.
- **CA-13**: um rascunho real de especificação aparecer ligado à issue.

## Fora do escopo

- Mudar as regras de recusa ou a configuração do repositório no GitHub.
- Mudar o padrão de pull request ou qualquer conteúdo do pacote: por isso a nota de mudança é vazia.
- Acordar a fila na hora quando um pull request com conflito é fechado sem mesclar: limite aceito, o horário diário cobre.
- Rodar outros arquivos de teste dentro da suíte.

## Limites aceitos

Sem código para tratar:

- Um vínculo quebrado em linhas dentro de uma frase perde a linha do meio.
- "Observações" que só tinha o vínculo sai vazia.
- Se a marca oculta da descrição do pull request de especificação for apagada, a M aprovada não é retomada.

## Plano de execução

- Fase 1 (paralelo): T1 [P], T2 [P], T3 [P]
- Fase 2 (sequencial): T4 → T5, porque mexem nos mesmos arquivos de teste.
- Fase 3 (sequencial): T6 → T7, porque as duas podem mexer nas instruções do agente e no teste delas.

Gate de fase, ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Ao fim da fase 2, também as duas provas (T4 e T5), repetidas ao fim da fase 3. O projeto não tem typecheck, build nem formatador.

## Tarefas

Dev de todas: dev-devops. Sem comentários no código.

### T1 [P] Avisos nas instruções comuns
- **O quê**: põe nas instruções comuns os avisos da RN-02, da RN-03 e da RN-04, tira o aviso do vínculo do fluxo das pequenas (mantendo ali o da linha fixa do agente) e cria a nota de mudança vazia da branch.
- **Onde**: `.github/issue-agent/agent-prompt.md`, `.github/issue-agent/flow-small.md`, `tests/issue-claude-agent-prompt.test.js`, `.changeset/fix-267-entregas-do-jerry.md`
- **Depende de**: nada
- **Reaproveita**: a frase sobre crase e cifrão em "Regras de todas as fases"
- **Atende**: RN-01 a RN-04, CA-01, CA-02
- **Pronto quando**: os avisos valem para as três fases, o do vínculo aparece uma vez só e as regras de recusa não mudaram.
- **Teste**: unitário, falha primeiro o que exige os avisos no texto comum. O teste que hoje exige o aviso do vínculo no fluxo das pequenas muda porque a regra mudou.
- **Gate**: `node --test tests/issue-claude-agent-prompt.test.js` e `npm run lint`
- **Modelo**: economico
- **Status**: feita (d5519bc). A citação do nome `--body-file` ficou para a T7

### T2 [P] Publicação retira o vínculo da própria issue
- **O quê**: retira a linha que é só o vínculo da própria issue antes de validar, e valida o texto que sobra.
- **Onde**: `.github/issue-agent/open-pull-request.js`, `tests/issue-claude-agent-open-pull-request.test.js`
- **Depende de**: nada
- **Reaproveita**: `CLOSING_PATTERN`, `validateDescription` e `buildBody`
- **Atende**: RN-05, CA-03 a CA-06
- **Pronto quando**: os quatro critérios têm teste, e o corpo publicado tem um só vínculo nas fases que o levam e nenhum na de especificação.
- **Teste**: unitário, falha primeiro o da descrição com a linha da própria issue. Os testes de recusa atuais continuam passando.
- **Gate**: `node --test tests/issue-claude-agent-open-pull-request.test.js` e `npm run lint`
- **Modelo**: padrao
- **Status**: feita (a24482f), só com a forma simples do vínculo. As outras formas ficaram para a T6

### T3 [P] Evento permitido na fila
- **O quê**: troca `pull_request_target` por `pull_request`, sem mudar mais nada.
- **Onde**: `.github/workflows/issue-queue-resume.yml`, `tests/issue-queue-resume-workflow.test.js`
- **Depende de**: nada
- **Reaproveita**: os testes atuais de condições e permissões
- **Atende**: RN-06, CA-07, CA-08
- **Pronto quando**: a diferença no workflow é só a linha do evento. O CA-07 só se confirma na primeira mesclagem real: diga isso no pull request.
- **Teste**: unitário, falha primeiro o do evento, que hoje exige `pull_request_target` e muda porque a regra mudou; passa a recusar esse evento.
- **Gate**: `node --test tests/issue-queue-resume-workflow.test.js tests/ci-actionlint.test.js` e `npm run lint`
- **Modelo**: economico
- **Status**: feita (d2efc46). Falta confirmar na primeira mesclagem real

### T4 Testes ignoram o ambiente de quem os roda
- **O quê**: limpa o ambiente por lista do que é permitido, antes de qualquer teste, em todos os arquivos de teste.
- **Onde**: `tests/` (`tests/helpers.js` e os arquivos que não o carregam: `issue-final-check-refs`, `issue-size-set-workflow` e `team`)
- **Depende de**: T1, T2, T3
- **Reaproveita**: `tests/helpers.js`
- **Atende**: RN-07, RN-09, CA-09, CA-10
- **Pronto quando**: a prova dá zero falhas; a lista mantém `TMPDIR` (senão a prova da T5 não vale); um teste acusa arquivo de teste que não aplique a limpeza; nenhum arquivo novo tem "environ" no nome.
- **Teste**: unitário, falha primeiro o de uma variável inventada que não pode chegar aos testes. Não roda outros arquivos de teste.
- **Gate**: `npm run lint` e a prova `STAGE=build GITHUB_REPOSITORY=a/b GITHUB_OUTPUT=<arquivo temporário> CI=true GITHUB_ACTIONS=true npm test`
- **Modelo**: padrao
- **Status**: feita (3af0542 e 6571ae8). O segundo commit faz o teste exigir o isolamento no começo da linha. Prova com as cinco variáveis: 1918 testes, 0 falhas

### T5 Testes limpam as pastas que criam
- **O quê**: apaga as pastas temporárias ao fim dos testes, inclusive quando um teste falha.
- **Onde**: `tests/issue-claude-agent-apply-claude-guide.test.js`, `tests/issue-final-check-refs.test.js`, `tests/issue-claude-agent-progress-comment.test.js`, `tests/issue-size-set-publish.test.js` e outros que a prova mostrar (confira `retomada`, em `tests/resume-ending-helpers.js`)
- **Depende de**: T4
- **Reaproveita**: `tempDir` e `cleanup` de `tests/helpers.js`
- **Atende**: RN-08, CA-11
- **Pronto quando**: a prova termina com a pasta vazia, salvo a `node-compile-cache`, que é do `npm` e se desconsidera.
- **Teste**: nenhum novo; a prova falha antes e passa depois.
- **Gate**: `npm run lint` e a prova `TMPDIR=<pasta vazia> npm test`, listando a pasta antes e depois
- **Modelo**: economico
- **Status**: feita (906b20f e 691e155). O segundo commit faz as pastas serem apagadas também quando o teste falha. Prova com falhas forçadas: sobra zero. Prova final: só a `node-compile-cache`, do `npm`

### T6 Especificação ligada à issue e outras formas do vínculo
- **O quê**: põe `Closes #N` no pull request de especificação, faz a escolha e a retomada conviverem com essa ligação, ajusta o aviso do topo e aceita as formas da RN-05. Tudo em um commit só.
- **Onde**: `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/select-issues.js`, `tests/issue-claude-agent-open-pull-request.test.js`, `tests/issue-claude-agent-select.test.js` e, se citarem a ligação, as instruções do agente
- **Depende de**: T2 (e T5, pela ordem das fases)
- **Reaproveita**: `stripOwnClosing`, `buildSpecBody`, `specPullsOf` e `specPullsFor`. Hoje `linkedPullRequests` maior que zero tira a issue da escolha e do pedido manual: descontar só o pull request de especificação da própria issue.
- **Atende**: RN-05, RN-10 a RN-14, CA-04, CA-05, CA-12 a CA-17
- **Pronto quando**: cada critério tem teste, inclusive um no estado real da #190 (ligação à mão e corpo com `Issue: #N`), com M aprovada.
- **Teste**: unitário, falha primeiro o da M aprovada com o pull request de especificação ligado. Mudam porque a regra mudou: o que exige `Issue: #95` sem `Closes`, o que recusa `Closes #95.` e `- Closes #95`, e o que aceita `resolves GH-3` (hoje `GH-N` de outra issue passa).
- **Gate**: `node --test tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-select.test.js` e `npm run lint`
- **Modelo**: padrao
- **Status**: feita (279b6fc e 5d1a59c)

### T7 Aviso cita a opção pelo nome
- **O quê**: o aviso das recusas cita `--body-file` no lugar de "a opção de corpo por arquivo do `gh`".
- **Onde**: `.github/issue-agent/agent-prompt.md`, `tests/issue-claude-agent-prompt.test.js`
- **Depende de**: T1, T6
- **Reaproveita**: a lista de avisos do teste
- **Atende**: RN-03, CA-18
- **Pronto quando**: o nome aparece no aviso e o teste proíbe o uso da opção, não a citação.
- **Teste**: unitário, falha primeiro o que exige o nome no aviso. O que hoje proíbe a citação muda porque a regra mudou.
- **Gate**: `node --test tests/issue-claude-agent-prompt.test.js` e `npm run lint`
- **Modelo**: economico
- **Status**: feita (e084015). Gate de fase ao fim: 1938 testes, 0 falhas com as cinco variáveis e pasta temporária vazia; lint e check do catálogo passaram; `actionlint` não está instalado na máquina

## Dúvidas

Nenhuma. Respondidas pelo usuário, conforme a orchestrator: a `node-compile-cache` é do `npm` e se desconsidera; as outras formas do vínculo estão na RN-05.
