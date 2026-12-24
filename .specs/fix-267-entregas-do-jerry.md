# Entregas do agente de issues que se perdem e fila que não volta

> Status: aprovada (escopo aprovado pelo usuário, conforme a orchestrator)
> Tipo: bug
> Tamanho: media
> Branch: fix/267-entregas-do-jerry
> Criada em: 2026-12-24

Issues: #267, #268 e #263.

## Comportamento observado

- Trabalho pronto do agente de issues se perde porque um nome de arquivo cai em uma regra de recusa, ou porque a descrição traz o vínculo que fecha a issue.
- A fila não é conferida quando o dono mescla ou fecha um pull request do agente: a automação falha ao iniciar.
- Dentro da execução do agente, 86 testes falham com o código certo.
- Os testes deixam pastas temporárias para trás.

## Comportamento esperado

O agente sabe o que evitar, a entrega com o vínculo da própria issue é publicada, a fila volta na hora e os testes dão o mesmo resultado em qualquer ambiente, sem deixar sobras.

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

## Causa suspeita

Hipóteses: as das issues. O agente não é avisado das recusas; o aviso do vínculo só existe no fluxo das issues pequenas; o GitHub bloqueia por padrão o evento usado pela fila; os testes herdam o ambiente de quem os roda.

## Regras

Fonte de todas: usuário, conforme a orchestrator.

- **RN-01**: a regra que recusa comandos com "environ" não muda.
- **RN-02**: as instruções comuns avisam para não usar "environ" em nome de arquivo ou de branch.
- **RN-03**: as instruções comuns avisam das outras recusas que pegam texto comum: `$` e crase em qualquer comando, inclusive na mensagem de commit; `--file`, `--template`, `--body-file` e ` -F`; e caminho com `/proc/`.
- **RN-04**: o aviso de não escrever o vínculo que fecha a issue fica em um lugar só, nas instruções comuns, vale para as três fases (especificação, código e issues pequenas) e vence o padrão de pull request.
- **RN-05**: a publicação retira a linha que é só o vínculo da própria issue. Vínculo com outra issue, ou no meio de uma frase, continua recusado.
- **RN-06**: a fila passa a usar o evento permitido pelo GitHub, com as mesmas condições e permissões. O evento de etiquetas não muda.
- **RN-07**: os testes ignoram o ambiente de quem os roda, por lista do que é permitido, em todos os arquivos de teste.
- **RN-08**: os testes apagam as pastas temporárias que criam.
- **RN-09**: nenhum arquivo novo tem "environ" no nome.

## Critérios de aceite

- **CA-01** (RN-01, RN-02, RN-03): QUANDO o agente recebe as instruções, em qualquer fase, ENTÃO o sistema DEVE avisar de cada item da RN-02 e da RN-03, e as regras de recusa DEVEM continuar iguais.
- **CA-02** (RN-04): QUANDO o agente recebe as instruções, em qualquer fase, ENTÃO o sistema DEVE trazer o aviso do vínculo uma única vez e dizer que ele vence o padrão de pull request.
- **CA-03** (RN-05): QUANDO a descrição tem uma linha que é só o vínculo da própria issue ENTÃO o sistema DEVE retirar a linha e publicar, sem repetir o vínculo e mantendo o resto do texto.
- **CA-04** (RN-05): QUANDO a descrição tem vínculo com outra issue, mesmo junto do vínculo da própria, ENTÃO o sistema DEVE recusar como hoje.
- **CA-05** (RN-05): QUANDO o vínculo, mesmo o da própria issue, está no meio de uma frase ENTÃO o sistema DEVE recusar como hoje.
- **CA-06** (RN-05): QUANDO a descrição não tem vínculo ENTÃO o sistema DEVE publicar exatamente como hoje.
- **CA-07** (RN-06): QUANDO uma pessoa mescla ou fecha um pull request do agente, sem conflito, ENTÃO o sistema DEVE conferir a fila na hora.
- **CA-08** (RN-06): QUANDO a etiqueta de uma issue muda ENTÃO o sistema DEVE agir como hoje, e as condições e permissões das duas conferências DEVEM ser as mesmas.
- **CA-09** (RN-07): QUANDO a suíte roda com `STAGE`, `GITHUB_REPOSITORY`, `GITHUB_OUTPUT`, `CI` e `GITHUB_ACTIONS` definidas ENTÃO o sistema DEVE ter zero falhas.
- **CA-10** (RN-07): QUANDO aparece no ambiente uma variável que não está na lista ENTÃO os testes DEVEM ignorá-la, sem que ninguém precise atualizar a lista.
- **CA-11** (RN-08): QUANDO a suíte termina, tendo começado com a pasta temporária vazia, ENTÃO a pasta DEVE estar vazia, e os testes DEVEM ter usado essa pasta, e não outra (ver Dúvidas sobre a sobra do `npm`).

## Fora do escopo

- Mudar as regras de recusa ou a configuração do repositório no GitHub.
- Mudar o padrão de pull request ou qualquer conteúdo do pacote: por isso a nota de mudança é vazia.
- Acordar a fila na hora quando um pull request com conflito é fechado sem mesclar: limite aceito, o horário diário cobre.
- Rodar outros arquivos de teste dentro da suíte.

## Plano de execução

- Fase 1 (paralelo): T1 [P], T2 [P], T3 [P]
- Fase 2 (sequencial): T4 → T5, porque mexem nos mesmos arquivos de teste.

Gate de fase, ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Ao fim da fase 2, também as duas provas (T4 e T5). O projeto não tem typecheck, build nem formatador.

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
- **Status**: pendente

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
- **Status**: pendente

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
- **Status**: pendente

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
- **Status**: pendente

### T5 Testes limpam as pastas que criam
- **O quê**: apaga as pastas temporárias ao fim dos testes, inclusive quando um teste falha.
- **Onde**: `tests/issue-claude-agent-apply-claude-guide.test.js`, `tests/issue-final-check-refs.test.js`, `tests/issue-claude-agent-progress-comment.test.js`, `tests/issue-size-set-publish.test.js` e outros que a prova mostrar (confira `retomada`, em `tests/resume-ending-helpers.js`)
- **Depende de**: T4
- **Reaproveita**: `tempDir` e `cleanup` de `tests/helpers.js`
- **Atende**: RN-08, CA-11
- **Pronto quando**: a prova termina com a pasta vazia, salvo a sobra do `npm` descrita em Dúvidas.
- **Teste**: nenhum novo; a prova falha antes e passa depois.
- **Gate**: `npm run lint` e a prova `TMPDIR=<pasta vazia> npm test`, listando a pasta antes e depois
- **Modelo**: economico
- **Status**: pendente

## Dúvidas

Do product-owner: nenhuma.

Do usuário (nenhuma impede começar):

- A pasta `node-compile-cache` é criada pelo próprio `npm`, não pelos testes. A prova da T5 pode desconsiderá-la, ou deve rodar com `NODE_DISABLE_COMPILE_CACHE=1`? Até a resposta, o relatório da prova mostra essa sobra à parte.
- O vínculo da própria issue pode vir em outras formas: com o nome do repositório, com o endereço completo ou como item de lista. Retirar também? Até a resposta, essas formas continuam recusadas, como hoje.
