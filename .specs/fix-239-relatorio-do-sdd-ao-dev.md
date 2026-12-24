# Garantir que o relatório do agente de especificação e do executor chegue ao dev que o chamou

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: fix/239-relatorio-do-sdd-ao-dev
> Criada em: 2026-12-24

Issue: #239 de felipe-sant/claude-kit, etiquetada como bug. A classificação como funcionalidade, tamanho médio, veio de quem pediu esta especificação. É a volta do problema da issue fechada #200.

Revisão de 2026-12-24: o PR #276 não passou na revisão e um ensaio mostrou que parte das regras não funciona em time de agentes. As regras RN-01, RN-02, RN-05, RN-06, RN-08 e RN-09 e os critérios ligados a elas foram reescritos. O usuário aprovou a nova redação em 2026-12-24 e, no mesmo dia, aprovou dar ao executor a ferramenta de mandar mensagem, só para entregar o relatório a quem o chamou. As decisões foram repassadas pelo Dev Back 3.

## Objetivo

Num time de agentes, o dev chama o agente de especificação ou o executor e não recebe o relatório: ele se perde, vai à orchestrator ou chega bem depois e é confundido com um pedido novo. O trabalho fica feito. O que falha é a entrega do relatório. A mudança ajusta só as instruções:

- em time, o dev diz o próprio nome ao agente de especificação ou ao executor, pede o relatório por mensagem e encerra a vez para recebê-lo;
- se o relatório não vier, o dev o pede de novo uma única vez e depois confere o trabalho e segue;
- o agente de especificação e o executor enviam o relatório inteiro ao dev e só recorrem à orchestrator se esse envio falhar;
- todo relatório começa dizendo a que pedido responde;
- em time, a orchestrator diz a cada integrante o nome dele no time, para que ele saiba qual endereço passar aos ajudantes.

## Resultado do ensaio

Feito em 2026-12-24, no Claude Code 2.1.358, só em time de agentes. O modo com subagentes não foi testado, e esta especificação não promete nada sobre ele.

1. A chamada de um ajudante volta na própria vez do dev sem o relatório. A plataforma recusa a entrega com o aviso "the agent that spawned you is no longer running", mesmo com o dev parado esperando a chamada. O texto final dessa primeira execução não chegou nem à orchestrator (4 de 4 palavras de controle se perderam).
2. A mensagem do ajudante ao nome do dev chega, também na primeira execução, mas só quando o dev encerra a vez.
3. O texto final de um ajudante retomado por mensagem vai à orchestrator, mesmo com o dev ativo.
4. O ajudante não sabe quem o chamou se o nome não for passado.
5. No ensaio, o executor não tinha a ferramenta de mandar mensagem, então o relatório dele não chegava direto ao dev em time. A T6 mudou isso depois do ensaio.

## Regras

- RN-01: Em time de agentes, ao chamar o agente de especificação ou o executor, o dev passa o próprio nome e pede que o relatório venha por mensagem a esse nome. Esperar o relatório, em time, é avisar a orchestrator do que está esperando e encerrar a vez, sem pausas cronometradas nem consultas repetidas. Fora do time, continua valendo não encerrar a vez enquanto o ajudante trabalha; esse comportamento não foi testado. Fonte: issue #239, ensaio de 2026-12-24 e pedido de revisão do dev; redação aprovada pelo usuário em 2026-12-24.
- RN-02: Quando o ajudante termina sem relatório, o dev segue uma sequência só: (1) em time, se pediu o envio por mensagem, encerra a vez para recebê-lo; (2) se não veio, pede de novo ao mesmo agente, uma única vez, e espera como na RN-01; (3) se ainda não veio, confere o histórico e o arquivo, segue com o que está gravado ou assume a tarefa, e avisa a orchestrator. A sequência é a mesma para o agente de especificação e para o executor. Fonte: issue #239, ensaio de 2026-12-24 e pedido de revisão do dev; redação aprovada pelo usuário em 2026-12-24.
- RN-03: Ao chamar o agente de especificação ou o executor, o dev pede que o relatório comece com uma linha dizendo a que pedido responde. Fonte: issue #239 (segundo comentário do dono).
- RN-04: Quando chega um relatório cuja primeira linha aponta um pedido anterior, o dev o trata como o resultado atrasado daquele pedido, nunca como um pedido novo nem como a resposta ao pedido atual. Fonte: issue #239 (segundo comentário do dono).
- RN-05: O agente de especificação envia o relatório inteiro por mensagem ao nome recebido em dois casos: quando isso foi pedido ou quando a entrega como retorno da chamada for recusada. Depois do envio, fecha com uma linha só, sem repetir o relatório. A recusa do retorno não quer dizer que quem chamou encerrou. Envia uma vez por pedido. Fonte: issue #239, ensaio de 2026-12-24 e pedido de revisão do dev; redação aprovada pelo usuário em 2026-12-24.
- RN-06: Mandar o relatório à orchestrator é o último recurso do agente de especificação, só quando o envio por mensagem a quem chamou falhar; a recusa do retorno, sozinha, não basta. Nesse caso vai, também por mensagem, a cópia completa do relatório, com o nome de quem chamou, para a orchestrator repassá-lo. Um aviso sozinho não basta. Fonte: issue #239, a regra da orchestrator de repassar ao dev o relatório que chegar a ela e ensaio de 2026-12-24 e pedido de revisão do dev; redação aprovada pelo usuário em 2026-12-24.
- RN-07: O relatório do agente de especificação e o do executor começam com uma linha dizendo a que pedido respondem. Fonte: issue #239 (segundo comentário do dono) e pedido desta especificação.
- RN-08: O executor entrega o relatório do mesmo jeito que o agente de especificação: envia o relatório inteiro por mensagem ao nome recebido, uma vez por pedido, e só recorre à orchestrator, com a cópia completa, se esse envio falhar. Usa a mensagem só para isso: nunca para pedir trabalho, tirar dúvida com outro agente ou falar com o usuário. Sem o nome de quem chamou, o relatório é a resposta final. Nunca encerra sem relatório. Fonte: issue #239 (primeiro comentário do dono), ensaio de 2026-12-24 e decisão do usuário de 2026-12-24 de dar ao executor a ferramenta de mandar mensagem; redação aprovada pelo usuário em 2026-12-24.
- RN-09: O relatório é entregue uma única vez por pedido, sem reenvio nem repetição. Um novo pedido do dev (RN-02) é outro pedido e recebe outra entrega. A recusa do retorno não encerra a obrigação: antes de parar, o agente de especificação faz o envio da RN-05. Fonte: instruções atuais do agente de especificação e dos devs e ensaio de 2026-12-24 e pedido de revisão do dev; redação aprovada pelo usuário em 2026-12-24.
- RN-10: O catálogo e os perfis não mudam. A cópia gerada do time neste repositório é regenerada depois das fontes, e a nota de mudança é do tipo correção (patch). Fonte: pedido desta especificação.
- RN-11: Em time de agentes, ao criar um integrante ou delegar trabalho a ele, a orchestrator diz a ele o próprio nome no time, exatamente como foi criado, porque é o endereço em que ele recebe os relatórios dos ajudantes. Fonte: decisão do usuário de 2026-12-24, repassada pelo Dev Back 3.

## Critérios de aceite

Dev:

- CA-01: QUANDO um dev (backend, banco de dados, infraestrutura, documentação, frontend, fullstack ou mobile) chama o agente de especificação ou o executor em time de agentes ENTÃO as instruções dele DEVEM mandar passar o próprio nome, pedir o relatório por mensagem, avisar a orchestrator e encerrar a vez para recebê-lo, sem pausas cronometradas nem consultas repetidas. No dev de documentação, vale só para o agente de especificação. Cobre RN-01.
- CA-02: QUANDO o dev trabalha fora do time ENTÃO as instruções DEVEM continuar mandando não encerrar a vez enquanto o ajudante trabalha, valendo para o agente de especificação e, nos devs que o chamam, para o executor. O dev de documentação não chama o executor. O critério confere só o texto: o comportamento nesse modo não foi testado. Cobre RN-01.
- CA-03: QUANDO o ajudante termina sem relatório ENTÃO as instruções do dev DEVEM trazer uma sequência única, na ordem da RN-02, com um único novo pedido, e sem outra frase que mande fazer diferente. Cobre RN-02.
- CA-13: QUANDO o relatório não vem nem depois do novo pedido ENTÃO as instruções DEVEM mandar conferir o histórico e o arquivo, seguir ou assumir a tarefa e avisar a orchestrator, sem pedir uma terceira vez. Cobre RN-02.
- CA-14: QUANDO o ajudante que terminou sem relatório é o executor, em time, ENTÃO as instruções DEVEM mandar seguir a mesma sequência usada com o agente de especificação, começando por encerrar a vez para receber a mensagem, sem exceção para o executor. Cobre RN-02 e RN-08.
- CA-04: QUANDO o dev chama o agente de especificação ou o executor ENTÃO as instruções DEVEM mandar pedir que o relatório comece com uma linha dizendo a que pedido responde. Cobre RN-03.
- CA-05: QUANDO chega ao dev um relatório que, pela primeira linha, responde a um pedido anterior ENTÃO as instruções DEVEM mandar tratá-lo como resultado atrasado daquele pedido, e não como pedido novo nem resposta ao atual. Cobre RN-04.

Agente de especificação:

- CA-06: QUANDO o envio por mensagem foi pedido, ou a entrega como retorno é recusada, ENTÃO as instruções do agente de especificação DEVEM mandar enviar o relatório inteiro ao nome recebido e fechar com uma linha só, e DEVEM dizer que a recusa não significa que quem chamou encerrou. Cobre RN-05.
- CA-07: QUANDO o envio por mensagem a quem chamou falha ENTÃO as instruções DEVEM mandar enviar à orchestrator a cópia completa do relatório, com o nome de quem chamou, e só nesse caso. Um aviso sozinho não basta. Cobre RN-06.
- CA-08: QUANDO o agente de especificação entrega o relatório ENTÃO as instruções DEVEM mandar que ele comece com uma linha dizendo a que pedido responde. Cobre RN-07.
- CA-09: QUANDO o relatório já foi entregue para um pedido ENTÃO as instruções DEVEM mandar não reenviar nem repetir, e DEVEM permitir nova entrega se o dev pedir de novo. Cobre RN-09.

Executor:

- CA-10: QUANDO o executor termina, com ou sem sucesso, ENTÃO as instruções dele DEVEM mandar que o relatório comece com uma linha dizendo a que pedido responde e seja enviado inteiro, por mensagem, ao nome recebido, uma vez por pedido, fechando com uma linha só. Sem o nome, o relatório inteiro é a resposta final. Cobre RN-07, RN-08 e RN-09.
- CA-15: QUANDO o envio do executor a quem o chamou falha ENTÃO as instruções DEVEM mandar enviar à orchestrator a cópia completa do relatório, com o nome de quem chamou, e só nesse caso. Cobre RN-08.
- CA-16: QUANDO o executor usa a ferramenta de mandar mensagem ENTÃO as instruções DEVEM limitá-la à entrega do relatório e proibir pedir trabalho, tirar dúvida com outro agente ou falar com o usuário. Cobre RN-08.

Orchestrator:

- CA-17: QUANDO a orchestrator cria um integrante ou delega trabalho a ele, em time de agentes, ENTÃO as instruções dela DEVEM mandar dizer a ele o próprio nome no time, exatamente como foi criado, e explicar que é o endereço em que ele recebe os relatórios dos ajudantes. Cobre RN-11.

O que já funcionava:

- CA-11: QUANDO a mudança termina ENTÃO os testes que existiam antes do PR DEVEM passar sem mudança, e as frases que eles fixam DEVEM continuar no texto. Os três testes criados pelo próprio PR mudam, porque fixam frases que o ensaio mostrou erradas ou incompletas:
  - o da espera do dev: fixa que o dev não encerra a vez, e em time a mensagem só chega quando ele encerra;
  - o da entrega do agente de especificação: fixa que ele só tenta a mensagem depois do retorno e trata a falha como sinal de que o dev encerrou, e o ensaio mostrou que a recusa acontece com o dev ativo;
  - o da linha de identificação: passa a conferir que a linha vai no relatório enviado por mensagem, e não só no retorno.

  Cobre RN-05, RN-07 e RN-09.
- CA-12: QUANDO a mudança termina ENTÃO o catálogo e os perfis DEVEM estar iguais, a cópia gerada do time DEVE estar atualizada com as fontes e o PR DEVE trazer uma nota de mudança do tipo correção. Cobre RN-10.

## Critérios de sucesso

- Em time de agentes, o dev recebe por mensagem o relatório do agente de especificação e o do executor depois de encerrar a vez.
- Em time de agentes, a falta do relatório de um ajudante não trava o dev: ele pede uma vez, confere o trabalho e segue.
- O agente de especificação e o executor só mandam o relatório à orchestrator quando o envio ao dev falha, e com o conteúdo completo.
- Um relatório atrasado é reconhecido pela primeira linha e não é confundido com o pedido atual.
- Lint, testes e a checagem do catálogo passam no CI.

## Fora do escopo

- Garantir o funcionamento no modo com subagentes, que não foi testado.
- Qualquer outro uso da mensagem pelo executor além de entregar o relatório. A ferramenta em si entrou no escopo por decisão do usuário de 2026-12-24 (T6).
- Mudanças no catálogo, nos perfis, no README e no `ai-sync`.
- Garantir pela plataforma que a chamada nunca perca o retorno. Isso não depende das instruções do time.

## Plano de execução

Nas tarefas que mudam definições de agentes (fontes do conteúdo sincronizado), o gancho de commit recusa o commit de uma enquanto a outra tem fonte alterada e não commitada. Por isso, a T2 só começa depois do commit da T1. As duas editam também o mesmo arquivo de testes, o que reforça a ordem. A T3 não mexe em fonte sincronizada e pode rodar junto com a T1. Pelo mesmo motivo, a T5 só começa depois do commit da T4, a T6 depois do commit da T5 e a T7 depois do commit da T6.

Todas as tarefas estão feitas e ficam como registro. Os textos de referência da T1 sobre esperar e pedir de novo, os da T2 sobre a entrega do agente de especificação e o corpo da nota da T3 são substituídos pela T4 e pela T5. A T6 substitui o que a T2, a T4 e a T5 dizem sobre o executor: o cabeçalho dele muda, ele passa a mandar mensagem, os devs deixam de tratá-lo como exceção e a nota de mudança passa a citar a entrega dele.

- Fase 1 (paralelo): T1 [P] T3 [P]
- Fase 2 (sequencial, depois do commit da T1): T2
- Fase 3 (sequencial, depois da aprovação da nova redação pelo usuário): T4
- Fase 4 (sequencial, depois do commit da T4): T5
- Fase 5 (sequencial, depois do commit da T5): T6
- Fase 6 (sequencial, depois do commit da T6 e da decisão do usuário de 2026-12-24): T7
- Gate de fase (ao fim de cada fase, antes do reviewer): `npm run lint`, `npm test`, `node bin/ai-sync.js --check`, `npm run sync` sem deixar diferença na cópia gerada (`git status --short` limpo depois do commit) e `npm pack --dry-run`. O projeto não tem build, typecheck nem formatador.

## Tarefas

### T1 [P] Dev espera, pede de novo e identifica o relatório

- O quê: nas definições dos sete devs, acrescentar as regras de esperar o relatório, pedi-lo de novo e pedir a linha de identificação, e de reconhecer o relatório atrasado.
- Onde: `agents/dev-backend.md`, `agents/dev-database.md`, `agents/dev-devops.md`, `agents/dev-frontend.md`, `agents/dev-fullstack.md`, `agents/dev-mobile.md` (no bloco "Executor (ajudante seu)", perto da linha "Se o `executor` ou o `sdd` terminar sem entregar o relatório"), `agents/dev-doc.md` (no bloco "Fluxo de especificação", perto da linha "Se o `sdd` encerrar sem devolver o relatório", só com o `sdd`), `tests/team.test.js` e a cópia gerada em `.claude/agents/`.
- Dev: dev do time de conteúdo (um só).
- Depende de: nada.
- Reaproveita: as linhas atuais sobre relatório que não chega, sem apagá-las, e as funções `body` e a lista `devs` de `tests/team.test.js`.
- Atende: RN-01, RN-02, RN-03, RN-04, RN-09, CA-01, CA-02, CA-03, CA-04, CA-05, CA-11.
- Texto de referência, igual nos seis devs com executor (no dev de documentação, só com o `sdd`):
  - "Depois de chamar o `sdd` ou o `executor`, espere o relatório dele antes de encerrar a sua vez: não encerre enquanto o ajudante ainda trabalha."
  - "Se o relatório não vier, peça-o de novo ao mesmo agente (SendMessage) antes de encerrar, em vez de seguir sem ele."
  - "Ao chamar o `sdd` ou o `executor`, peça que o relatório comece com uma linha dizendo a que pedido responde."
  - "Relatório cuja primeira linha aponta um pedido anterior é atrasado: use-o como resultado daquele pedido, nunca como pedido novo nem como resposta ao pedido atual."
- Pronto quando: os sete arquivos têm as frases (no dev de documentação, sem o `executor`); as linhas que já existem continuam; `npm run sync` regenerou a cópia gerada; o gate passa; há um commit atômico com as fontes, o teste e a cópia gerada.
- Teste: unitário de conteúdo em `tests/team.test.js`. Primeiro falha o teste novo "os devs esperam o relatório do ajudante, pedem de novo e reconhecem o atrasado", que percorre a lista `devs` mais `dev-doc` e confere as quatro frases (para o `dev-doc`, a versão só com o `sdd`). Os testes atuais das linhas 208 a 236 continuam passando sem alteração.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check` e `npm run sync` antes do commit. Sem typecheck nem formatador no projeto.
- Modelo: economico.
- Status: feita (commit 6438f1a; 2226 testes passaram; lint e ai-sync --check ok).

### T2 Agente de especificação e executor identificam o relatório e só desistem do chamador depois de tentar

- O quê: ajustar a entrega do relatório no agente de especificação e no executor, com a linha de identificação no começo, a tentativa obrigatória de entrega ao chamador e o envio à orchestrator só como último recurso, com cópia completa.
- Onde: `agents/sdd.md` (parágrafos do fim, hoje nas linhas 67 a 71), `agents/executor.md` (as duas últimas regras, hoje nas linhas 26 e 27), `tests/team.test.js` e a cópia gerada em `.claude/agents/`.
- Dev: dev do time de conteúdo (o mesmo da T1).
- Depende de: T1 (commit feito).
- Reaproveita: as frases atuais do agente de especificação que os testes já conferem ("A última ação é sempre devolver esse relatório curto como o retorno da chamada a quem o chamou (inclusive em modo time, sem nome)" e "Gravar e commitar a especificação não encerra o seu trabalho"), que ficam como estão.
- Atende: RN-05, RN-06, RN-07, RN-08, RN-09, CA-06, CA-07, CA-08, CA-09, CA-10, CA-11.
- Texto de referência:
  - Agente de especificação: "O relatório começa com uma linha dizendo a que pedido responde (a tarefa e quem pediu)."
  - Agente de especificação: "Só considere que quem chamou você encerrou depois de tentar entregar o relatório a ele: primeiro como retorno da chamada e, se não chegar, com o SendMessage ao próprio chamador."
  - Agente de especificação: "Mandar o relatório à orchestrator (`main`) é o último recurso, só quando a entrega ao chamador falhou, e leva a cópia completa do relatório com o nome de quem chamou, nunca só o aviso de que ele encerrou."
  - Agente de especificação, no lugar da linha 71: "Se a entrega ao chamador falhou porque ele já encerrou a vez dele, entregue o relatório uma única vez e pare: não reenvie o mesmo aviso nem repita o relatório."
  - Executor: "O relatório começa com uma linha dizendo a que pedido responde (a tarefa e o dev que pediu)" e "entregue-o como retorno da chamada ao dev que chamou você e não encerre antes de devolvê-lo".
- Pronto quando: as frases estão nos dois arquivos; as frases conferidas pelos testes atuais continuam; o envio à orchestrator aparece só como último recurso; o cabeçalho do executor não muda; `npm run sync` regenerou a cópia gerada; o gate passa; há um commit atômico com as fontes, o teste e a cópia gerada.
- Teste: unitário de conteúdo em `tests/team.test.js`. Primeiro falham os testes novos "o sdd só desiste do chamador depois de tentar entregar e manda à orchestrator a cópia completa como último recurso" e "o relatório do sdd e do executor começa dizendo a que pedido responde". Os testes atuais continuam passando sem alteração.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check` e `npm run sync` antes do commit. Sem typecheck nem formatador no projeto.
- Modelo: padrao.
- Status: feita (commit 6438f1a; 2226 testes passaram; lint e ai-sync --check ok).

### T3 [P] Nota de mudança

- O quê: criar a nota de mudança do tipo correção, em português simples, dizendo que o dev espera e pede de novo o relatório dos ajudantes e que o relatório diz a que pedido responde.
- Onde: um arquivo novo em `.changeset/` (sugestão de nome: `fix-239-relatorio-do-sdd-ao-dev.md`), com o cabeçalho `"@felipe-sant/claude-kit": patch`.
- Dev: dev do time de conteúdo.
- Depende de: nada.
- Reaproveita: o formato das notas que já estão em `.changeset/`.
- Atende: RN-10, CA-12.
- Pronto quando: o arquivo existe no formato das outras notas, com corpo de uma ou duas linhas; o gate passa; há um commit só com ele.
- Teste: nenhum (texto sem comportamento).
- Gate: `npm run lint` e `npm test`. Sem typecheck nem formatador no projeto.
- Modelo: economico.
- Status: feita (commit 6438f1a; 2226 testes passaram; lint e ai-sync --check ok).

### T4 Devs recebem o relatório por mensagem e seguem uma sequência só

- O quê: nas definições dos sete devs, trocar as regras de esperar e pedir de novo pelas novas RN-01 e RN-02.
- Onde: `agents/dev-backend.md`, `agents/dev-database.md`, `agents/dev-devops.md`, `agents/dev-frontend.md`, `agents/dev-fullstack.md`, `agents/dev-mobile.md`, `agents/dev-doc.md` (só com o `sdd`), `tests/team.test.js` (teste "os devs esperam o relatório do ajudante, pedem de novo e reconhecem o atrasado") e a cópia gerada em `.claude/`.
- Dev: Dev Back 3.
- Depende de: aprovação da nova redação pelo usuário (dada em 2026-12-24).
- Reaproveita: as linhas da T1 sobre identificação e relatório atrasado, que ficam. A linha "Se o `executor` ou o `sdd` terminar sem entregar o relatório" é absorvida pela sequência única. Ficam no texto, porque testes anteriores ao PR as fixam: "Se o `sdd` encerrar sem devolver o relatório, confira o arquivo da especificação em `.specs/` e o último commit dele", como último passo da sequência, e "Depois de mandar mensagem a um `sdd` já existente, espere o relatório dele".
- Atende: RN-01, RN-02, RN-03, RN-04, RN-08, CA-01, CA-02, CA-03, CA-04, CA-05, CA-11, CA-13, CA-14.
- Pronto quando: os sete arquivos trazem a espera em time (nome, SendMessage, aviso à orchestrator, encerrar a vez, sem `sleep` nem consulta repetida), a espera fora do time e a sequência única; nenhuma frase restante a contradiz; `npm run sync` regenerou a cópia; o gate passa; há um commit atômico.
- Teste: unitário de conteúdo. Primeiro muda o teste citado em "Onde", que deve falhar com o texto atual. Os testes anteriores ao PR não mudam.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check` e `npm run sync` antes do commit. Sem typecheck nem formatador no projeto.
- Modelo: padrao.
- Status: feita (commit 926fd06). Conferido com todas as tarefas aplicadas, no commit 255a9f2: 2315 testes passaram; lint e ai-sync --check ok; o projeto não tem typecheck. Correções da revisão no commit 3da11b4: 2318 testes passaram; lint e ai-sync --check ok; revisão aprovada, sem bloqueio.

### T5 Agente de especificação envia o relatório ao nome recebido, e a nota de mudança acompanha

- O quê: trocar as regras de entrega do agente de especificação pelas novas RN-05, RN-06 e RN-09 e ajustar o corpo da nota de mudança.
- Onde: `agents/sdd.md` (parágrafos de entrega do relatório), `tests/team.test.js` (testes "o sdd só desiste do chamador depois de tentar entregar e manda à orchestrator a cópia completa como último recurso" e "o relatório do sdd e do executor começa dizendo a que pedido responde"), `.changeset/fix-239-relatorio-do-sdd-ao-dev.md` e a cópia gerada em `.claude/`.
- Dev: Dev Back 3.
- Depende de: T4 (commit feito).
- Reaproveita: as frases que testes anteriores ao PR fixam e que ficam: "A última ação é sempre devolver esse relatório curto como o retorno da chamada a quem o chamou (inclusive em modo time, sem nome)", "Gravar e commitar a especificação não encerra o seu trabalho: o trabalho só termina quando o relatório é enviado" e "com o caminho do arquivo e as dúvidas em aberto, inclusive quando tudo deu certo". A primeira parece contrariar o fechamento com uma linha só: o texto novo, logo depois dela, deve dizer que, quando o relatório foi enviado por SendMessage, o retorno é só essa linha.
- Atende: RN-05, RN-06, RN-07, RN-09, RN-10, CA-06, CA-07, CA-08, CA-09, CA-11, CA-12.
- Pronto quando: o `sdd` envia o relatório inteiro ao nome recebido nos dois casos da RN-05, fecha com uma linha, usa `main` só se o envio falhar e entrega uma vez por pedido; a nota continua `patch`, descreve o comportamento novo e não promete a entrega do relatório do executor em time; `npm run sync` regenerou a cópia; o gate passa; há um commit atômico.
- Teste: unitário de conteúdo. Primeiro mudam os dois testes citados em "Onde", que devem falhar com o texto atual. Os testes anteriores ao PR não mudam.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check` e `npm run sync` antes do commit. Sem typecheck nem formatador no projeto.
- Modelo: padrao.
- Status: feita (commit 5fd6dc8). Conferido com todas as tarefas aplicadas, no commit 255a9f2: 2315 testes passaram; lint e ai-sync --check ok; o projeto não tem typecheck. Correções da revisão no commit 3da11b4: 2318 testes passaram; lint e ai-sync --check ok; revisão aprovada, sem bloqueio.

### T6 Executor envia o relatório por mensagem a quem o chamou

- O quê: dar ao executor a ferramenta de mandar mensagem, só para entregar o relatório, com as mesmas regras de entrega do agente de especificação, e tirar dos devs as exceções para o executor.
- Onde: `agents/executor.md` (cabeçalho e regras de entrega), `agents/dev-backend.md`, `agents/dev-database.md`, `agents/dev-devops.md`, `agents/dev-doc.md`, `agents/dev-frontend.md`, `agents/dev-fullstack.md`, `agents/dev-mobile.md`, `tests/team.test.js`, `.changeset/fix-239-relatorio-do-sdd-ao-dev.md` e a cópia gerada em `.claude/`.
- Dev: Dev Back 3.
- Depende de: T5 (commit feito) e decisão do usuário de 2026-12-24.
- Reaproveita: as frases de entrega do agente de especificação escritas na T5.
- Atende: RN-01, RN-02, RN-07, RN-08, RN-09, RN-10, CA-01, CA-03, CA-10, CA-12, CA-14, CA-15, CA-16.
- Pronto quando: o executor tem o SendMessage limitado à entrega do relatório; os devs tratam o `sdd` e o `executor` do mesmo jeito; a nota cita a entrega do executor; `npm run sync` regenerou a cópia; o gate passa; há um commit atômico.
- Teste: unitário de conteúdo em `tests/team.test.js`: teste novo "o executor envia o relatório por SendMessage só a quem o chamou, como o sdd" e ajuste dos testes do próprio PR sobre os devs e sobre a linha de identificação.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check` e `npm run sync` antes do commit. Sem typecheck nem formatador no projeto.
- Modelo: padrao.
- Status: feita (commit 255a9f2; 2315 testes passaram; lint e ai-sync --check ok; o projeto não tem typecheck). Correções da revisão no commit 3da11b4: 2318 testes passaram; lint e ai-sync --check ok; revisão aprovada, sem bloqueio.

### T7 Orchestrator diz a cada integrante o nome dele no time

- O quê: acrescentar às instruções da orchestrator, na parte sobre time de agentes, a regra de dizer a cada integrante o próprio nome, e citar isso na nota de mudança.
- Onde: `skills/team-setup/SKILL.md`, `tests/team.test.js`, `.changeset/fix-239-relatorio-do-sdd-ao-dev.md` e a cópia gerada em `.claude/`.
- Dev: Dev Back 3.
- Depende de: T6 (commit feito) e decisão do usuário de 2026-12-24.
- Reaproveita: a lista de regras do modo time que já existe na skill e a função `teamSetup` de `tests/team.test.js`.
- Atende: RN-10, RN-11, CA-12, CA-17.
- Pronto quando: a skill traz a regra; a nota de mudança a cita e continua `patch`; `npm run sync` regenerou a cópia; o gate passa; há um commit atômico.
- Teste: unitário de conteúdo em `tests/team.test.js`: teste novo "em time, a orchestrator diz a cada integrante o próprio nome, exatamente como o criou", visto falhar antes da mudança.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check` e `npm run sync` antes do commit. Sem typecheck nem formatador no projeto.
- Modelo: economico.
- Status: feita (commit 5362129; 2319 testes passaram; lint e ai-sync --check ok; o projeto não tem typecheck). Revisão aprovada no commit 587c777, sem bloqueio. Gate completo depois de juntar a branch principal (commit 70f98be): 2343 testes passaram; lint, ai-sync --check e npm pack --dry-run ok.

## Dúvidas

Para o product-owner:

- Nenhuma.

Só o usuário responde:

- Nenhuma.

Encerradas em 2026-12-24, conforme repassado pelo Dev Back 3:

- Se nem a mensagem nem o aviso da orchestrator chegarem, nada chama o dev de volta depois que ele encerra a vez. Decisão da orchestrator: basta ela, já avisada, retomar o dev. O ensaio não cobriu esse caso.
- Parte da causa está na plataforma, porque o relatório se perde mesmo com o dev esperando. Esse ponto fica com o usuário, fora desta issue.

Decididas pelo usuário em 2026-12-24:

- A nova redação das RN-01, RN-02, RN-05, RN-06, RN-08 e RN-09 está aprovada.
- O executor ganha a ferramenta de mandar mensagem, só para entregar o relatório a quem o chamou. Feito na T6.
- As instruções do executor deixam de dizer que o relatório chega ao dev só como retorno da chamada. Resolvido pela decisão anterior, na T6.
- A regra de a orchestrator dizer a cada integrante o nome dele no time entra neste PR. As instruções da orchestrator, antes fora do escopo, passam a fazer parte dele só nesse ponto. Feito na T7.

Decidida pela regra de status da especificação:

- O status final segue o campo Tipo do cabeçalho. Como o tipo é funcionalidade, é `implementada`, registrado depois da aprovação do reviewer, mesmo com a issue etiquetada como bug.
