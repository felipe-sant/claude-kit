# O aviso de falha do agente de issues continua na issue depois que uma nova tentativa abre o pull request

> Status: resolvida (correção aprovada pelo reviewer, sem achado bloqueante)
> Tipo: bug
> Tamanho: media
> Branch: fix/143-comentario-de-falha-com-pr-aberto
> Criada em: 2026-11-28

Issue: #143 de felipe-sant/claude-kit.

## Comportamento observado

- A cada execução, o agente de issues deixa na issue um comentário de acompanhamento e, ao fim, troca o texto dele pelo desfecho.
- Quando a execução falha (o agente falhou, o limite de uso do Claude foi atingido, o pull request não foi aberto, o agente desistiu sem explicar ou terminou sem fazer nada), o comentário passa a dizer que houve falha.
- Se outra execução, no dia seguinte pelo agendamento ou disparada à mão, abre o pull request, ela deixa o próprio aviso de pull request aberto, mas o aviso de falha da execução anterior continua na issue do mesmo jeito.
- Hoje os avisos de falha não têm nenhuma marca que os identifique, e nenhuma execução olha os avisos das execuções anteriores.

## Comportamento esperado

- Quem lê a issue entende, sem abrir as execuções, que a falha anterior foi superada e que o pull request saiu numa nova tentativa.
- O usuário escolheu o caminho proposto pelo dev (marcar a falha antiga como resolvida):
  - todo aviso de falha passa a levar uma marca invisível, própria de falha, que permite reconhecê-lo depois;
  - quando uma execução abre o pull request, ela procura na mesma issue os avisos de falha com essa marca e edita cada um, sem apagar, acrescentando uma linha que diz que o problema foi resolvido numa nova tentativa, com o link do pull request;
  - o aviso de pull request aberto da execução nova continua como está.

## Impacto

- Quem acompanha a issue (o dono e quem revisa) acha que o agente falhou, mesmo com o pull request aberto.
- Gera conferência à mão das execuções para entender o que de fato aconteceu.
- Afeta toda issue em que o agente falhou ao menos uma vez antes de conseguir abrir o pull request.

## Como reproduzir

1. Ter uma issue de tamanho P na fila do agente de issues.
2. Rodar o agente numa situação em que ele falha (por exemplo, com o limite de uso atingido): o comentário de acompanhamento termina dizendo que houve falha.
3. Rodar o agente de novo na mesma issue (pelo agendamento do dia seguinte ou à mão) e deixar que ele abra o pull request.
4. Abrir a issue: o aviso de falha da primeira execução continua igual, ao lado do aviso de pull request aberto.

## Evidência

- Relato da issue #143.
- Comportamento atual conferido na automação: cada execução só cria e edita o próprio comentário de acompanhamento; o texto de falha é escrito sem marca própria; os comentários saem pela conta da automação do GitHub (e não pela conta do Claude); a etapa de fim do acompanhamento roda sempre, mesmo quando algo antes falhou, e um erro ao falar com o GitHub nela só vira aviso, sem derrubar a execução.

## Causa suspeita

Hipótese: o fim do acompanhamento só conhece a execução atual. Como o aviso de falha não tem marca, a execução que abre o pull request não tem como achar os avisos antigos nem motivo para olhá-los.

## Regras

- RN-01: Depois que uma nova tentativa abre o pull request, a issue não pode dar a entender que o agente falhou sem dizer que a falha foi superada. Fonte: issue #143 (usuário).
- RN-02: Todo aviso de falha passa a ser reconhecível pela automação por uma marca invisível, que não aparece para quem lê. Fonte: proposta do dev, aprovada pelo usuário.
- RN-03: Contam como falha: o agente falhou, o limite de uso do Claude foi atingido (parada da #100), o pull request não foi aberto, o agente desistiu sem fazer a mudança por comandos barrados, e o agente terminou sem fazer nada, sem criar branch e sem explicar. Fonte: proposta do dev e decisão do usuário.
- RN-04: Quando uma execução abre o pull request, cada aviso de falha anterior marcado, da mesma issue, é editado (não apagado, para manter o histórico) com uma linha dizendo que o problema foi resolvido numa nova tentativa e com o link do pull request. Fonte: proposta do dev e decisão do usuário (editar, nunca apagar).
- RN-05: Um aviso de falha já marcado como resolvido nunca é editado de novo. Fonte: proposta do dev.
- RN-06: Só os avisos escritos pela própria automação são considerados; um comentário de outra pessoa com a mesma marca é ignorado. Fonte: proposta do dev (segurança), aprovada com o caminho escolhido pelo usuário.
- RN-07: Falha ao procurar ou editar os avisos antigos nunca derruba a execução nem impede o aviso de pull request aberto: vira só um aviso no registro da execução. Fonte: proposta do dev, seguindo o comportamento atual do acompanhamento.
- RN-08a: Avisos de falha anteriores a esta correção, sem marca, ficam como estão. Fonte: decisão do usuário.
- RN-08: O aviso de pull request aberto, os avisos dos demais desfechos e a remoção do acompanhamento quando o agente já explicou em comentário continuam como hoje. Fonte: comportamento atual.

## Critérios de aceite

- CA-01: QUANDO uma execução termina em falha do agente, com ou sem comandos barrados, ENTÃO o sistema DEVE deixar o aviso de falha com a marca de falha, sem mudar o texto que o leitor vê. (RN-02, RN-03)
- CA-02: QUANDO uma execução termina porque o limite de uso foi atingido ENTÃO o sistema DEVE deixar o aviso com a marca de falha. (RN-02, RN-03)
- CA-03: QUANDO o agente termina mas o pull request não é aberto, ele desiste por comandos barrados, ou termina sem fazer nada, sem criar branch e sem explicar, ENTÃO o sistema DEVE deixar o aviso com a marca de falha. (RN-02, RN-03)
- CA-04: QUANDO a execução abre o pull request, ou o agente explica o motivo em comentário ENTÃO o sistema DEVE deixar o aviso sem a marca de falha. (RN-03, RN-08)
- CA-05: QUANDO uma execução abre o pull request e a issue tem um ou mais avisos de falha marcados de execuções anteriores ENTÃO o sistema DEVE editar cada um, mantendo o texto original e acrescentando a linha de resolvido numa nova tentativa com o link do pull request. (RN-01, RN-04)
- CA-06: QUANDO a issue tem um aviso de falha já marcado como resolvido ENTÃO o sistema NÃO DEVE editá-lo de novo. (RN-05)
- CA-07: QUANDO a issue tem um comentário com a marca de falha escrito por outra conta que não a da automação ENTÃO o sistema NÃO DEVE editá-lo. (RN-06)
- CA-08: QUANDO a issue tem mais comentários do que cabem numa página da consulta ao GitHub ENTÃO o sistema DEVE achar também os avisos de falha das páginas seguintes. (RN-04)
- CA-09: QUANDO a busca ou a edição de um aviso antigo falha no GitHub ENTÃO o sistema DEVE registrar só um aviso, seguir para os demais, terminar a etapa sem erro e manter o aviso de pull request aberto da execução atual. (RN-07)
- CA-10: QUANDO uma execução termina sem abrir o pull request ENTÃO o sistema NÃO DEVE mexer nos avisos de falha anteriores. (RN-04, RN-08)
- CA-11: QUANDO os avisos de pull request aberto, de agente que explicou em comentário e dos demais desfechos são gerados ENTÃO o sistema DEVE manter os textos e a remoção do acompanhamento como hoje, e os testes que já existem continuam passando sem alteração. (RN-08)
- CA-12: QUANDO a issue tem avisos de falha antigos, de antes desta correção e sem marca ENTÃO o sistema DEVE deixá-los como estão. (RN-02, RN-08a)

## Fora do escopo

- Mudar o texto dos avisos de cada desfecho além da linha de resolvido: a issue só trata do aviso de falha que fica para trás.
- Mudar como a execução escolhe a issue, abre o pull request ou trata o limite de uso (assunto da #100).
- Tratar avisos de falha antigos, sem marca: ficam como estão, por decisão do usuário (RN-08a).
- Exportar e reaproveitar a busca paginada de comentários que já existe no script de seleção de issues: sugestão opcional do reviewer, sem decisão.
- Mudar a configuração do workflow além do necessário: o job já tem permissão de escrita em issues e já conhece o número da issue.

## Plano de execução

- Fase 1 (sequencial): T1 → T2. Em paralelo com a fase toda: T3 [P].
- Gate de fase: `npm run lint`, `npm test` (suíte completa), `node bin/ai-sync.js --check` e `actionlint` (o CI roda os três primeiros por npm e o actionlint em job próprio; se o actionlint não estiver instalado localmente, registrar que só o CI o roda). Não há build nem typecheck no projeto.
- T1 e T2 mexem no mesmo script e no mesmo teste, por isso são sequenciais. Nenhuma tarefa mexe em fonte do conteúdo sincronizado, então o hook de commit não trava entre elas.

## Tarefas

### T1: Marca invisível nos avisos de falha

- O quê: o aviso de fim do acompanhamento passa a levar uma marca invisível própria quando o desfecho é falha, sem mudar o texto visível.
- Onde: `.github/issue-agent/progress-comment.js` (`describeOutcome`, `buildEndMessage`, nova função que diz se o desfecho é falha, constante com a marca, exportações) e `tests/issue-claude-agent-progress-comment.test.js`.
- Dev: dev-devops.
- Depende de: nada.
- Reaproveita: o estado já montado em `end()` e o objeto `base` dos testes.
- Atende: RN-02, RN-03, RN-08, CA-01, CA-02, CA-03, CA-04, CA-11.
- Pronto quando: a marca aparece só nos desfechos de falha da RN-03, os testes atuais passam sem alteração e o gate passa.
- Teste: unitário. Falha primeiro: "o aviso de falha do agente leva a marca de falha" e "o aviso de pull request aberto não leva a marca de falha". Cobrir cada desfecho de falha e cada desfecho que não é falha.
- Gate: `npm run lint`, `node --test tests/issue-claude-agent-progress-comment.test.js`, `node bin/ai-sync.js --check` (sem typecheck nem formatador no projeto).
- Regra: nunca escrever comentários no código nem no workflow.
- Modelo: economico.
- Status: feita (commit b1874d2; marca invisível nos avisos de falha; o teste falhou antes com a marca ausente; gate ok: lint, 786 testes, --check).

### T2: A execução que abre o pull request marca as falhas anteriores como resolvidas

- O quê: no fim do acompanhamento, quando há pull request aberto, a execução lista os comentários da issue (todas as páginas), filtra os da conta da automação com a marca de falha e ainda sem a marca de resolvido, e edita cada um acrescentando a linha de resolvido numa nova tentativa com o link do pull request e uma marca de resolvido.
- Onde: `.github/issue-agent/progress-comment.js` (`end()`, novas funções puras para escolher os comentários e montar o texto resolvido) e `tests/issue-claude-agent-progress-comment.test.js` (casos puros e casos com o `fetch` dublado, no molde de `runEnd`).
- Dev: dev-devops.
- Depende de: T1.
- Reaproveita: `request` e a paginação usada em `issue-context.js` e `open-pull-request.js`, `fetchWithRetry`, `PR_ISSUE` já disponível no job, o tratamento de erro que só emite `::warning::`, e o dublê de `fetch` dos testes atuais.
- Atende: RN-01, RN-04, RN-05, RN-06, RN-07, RN-08, RN-08a, CA-05, CA-06, CA-07, CA-08, CA-09, CA-10, CA-12.
- Pronto quando: os avisos marcados da automação são editados uma única vez, comentários de outras contas, sem marca ou já resolvidos ficam intactos, execução sem pull request não lista comentários, erro do GitHub vira só aviso, cada edição falha isolada não impede as outras nem o aviso da execução atual, e o gate passa.
- Teste: unitário e com o `fetch` dublado. Falha primeiro: "com pull request aberto o aviso de falha anterior marcado ganha a linha de resolvido com o link do pull request". Depois: já resolvido não é editado, outra conta não é editada, sem marca não é editado, segunda página é lida, erro na listagem ou na edição só gera aviso e o passo termina com sucesso, sem pull request não há listagem.
- Gate: `npm run lint`, `node --test tests/issue-claude-agent-progress-comment.test.js tests/issue-claude-agent-workflow.test.js`, `node bin/ai-sync.js --check`; `actionlint` só se o workflow for alterado.
- Regra: nunca escrever comentários no código nem no workflow.
- Modelo: padrao.
- Status: feita (commit 91bd0da; a execução que abre o pull request edita os avisos de falha anteriores com a linha de resolvido e o link do pull request; 5 testes falharam antes; gate ok: lint, 795 testes, --check; workflow não alterado, actionlint não se aplica).

### T3 [P]: Nota de mudança

- O quê: criar a nota de mudança do tipo patch dizendo, em uma ou duas linhas simples, que o aviso de falha do agente de issues passa a indicar quando uma nova tentativa abriu o pull request.
- Onde: arquivo novo em `.changeset/` (nome livre e único), com o cabeçalho `"@felipe-sant/claude-kit": patch`.
- Dev: dev-devops.
- Depende de: nada.
- Reaproveita: o formato das notas existentes em `.changeset/`.
- Atende: regra de changeset do repositório.
- Pronto quando: o arquivo existe no formato do CLAUDE.md e o gate passa.
- Teste: nenhum.
- Gate: `npm run lint`, `npm test`.
- Modelo: economico.
- Status: feita (commit 1a668db; nota de mudança patch).

## Dúvidas

Nenhuma. Decisões do usuário registradas na aprovação:

1. Caminho: marcar a falha antiga como resolvida (proposta do dev).
2. O aviso de falha antigo é editado, sem apagar, com uma linha dizendo que foi resolvido numa nova tentativa e com o link do pull request.
3. Avisos de falha anteriores à correção, sem marca, ficam de fora.
4. Vale também para a parada por limite de uso (#100).
5. O desfecho "terminou sem fazer nada, sem criar branch e sem explicar" conta como falha a ser marcada.
