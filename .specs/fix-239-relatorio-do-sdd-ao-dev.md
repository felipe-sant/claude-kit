# Garantir que o relatório do agente de especificação e do executor chegue ao dev que o chamou

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: fix/239-relatorio-do-sdd-ao-dev
> Criada em: 2026-12-24

Issue: #239 de felipe-sant/claude-kit, etiquetada como bug. A classificação como funcionalidade, tamanho médio, veio de quem pediu esta especificação. É a volta do problema da issue fechada #200.

## Objetivo

Num time de agentes, o dev chama o agente de especificação ou o executor e às vezes não recebe o relatório: ele vai à orchestrator com a explicação de que o dev "já encerrou", ou chega bem depois e é confundido com um pedido novo. O trabalho fica feito. O que falha é a entrega do relatório. A mudança ajusta só as instruções dos três lados:

- o dev espera o relatório e, se ele não vier, pede de novo;
- o agente de especificação só desiste do dev depois de tentar entregar a ele;
- todo relatório começa dizendo a que pedido responde.

## Regras

- RN-01: Depois de chamar o agente de especificação ou o executor, o dev espera o relatório antes de encerrar a vez dele. Ele não encerra enquanto o ajudante ainda trabalha. Fonte: issue #239 (sugestão e comentário do dono).
- RN-02: Se o relatório não vier, o dev pede de novo ao mesmo agente, por mensagem, em vez de encerrar. A conferência do trabalho pelo histórico, que já existe, continua valendo. Fonte: issue #239 (sugestão).
- RN-03: Ao chamar o agente de especificação ou o executor, o dev pede que o relatório comece com uma linha dizendo a que pedido responde. Fonte: issue #239 (segundo comentário do dono).
- RN-04: Quando chega um relatório cuja primeira linha aponta um pedido anterior, o dev o trata como o resultado atrasado daquele pedido, nunca como um pedido novo nem como a resposta ao pedido atual. Fonte: issue #239 (segundo comentário do dono).
- RN-05: O agente de especificação só considera que quem o chamou encerrou depois de tentar entregar o relatório a ele: primeiro como retorno da chamada e, se isso não chegar, por mensagem ao próprio chamador. Fonte: issue #239 (sugestão).
- RN-06: Mandar o relatório à orchestrator é o último recurso do agente de especificação, só quando a entrega ao chamador falhou. Nesse caso vai a cópia completa do relatório, com o nome de quem chamou, para a orchestrator repassá-lo. Um aviso de que o chamador encerrou não basta. Fonte: issue #239 (sugestão) e a regra da orchestrator de repassar ao dev o relatório que chegar a ela.
- RN-07: O relatório do agente de especificação e o do executor começam com uma linha dizendo a que pedido respondem. Fonte: issue #239 (segundo comentário do dono) e pedido desta especificação.
- RN-08: O executor sempre entrega o relatório como retorno da chamada ao dev que o chamou e não encerra antes disso. Fonte: issue #239 (primeiro comentário do dono) e pedido desta especificação.
- RN-09: A regra de entregar o relatório uma única vez quando o chamador já encerrou continua valendo, sem reenvio nem repetição. Agora ela só vale depois da tentativa de entrega da RN-05. Fonte: instruções atuais do agente de especificação e dos devs.
- RN-10: O catálogo e os perfis não mudam. A cópia gerada do time neste repositório é regenerada depois das fontes, e a nota de mudança é do tipo correção (patch). Fonte: pedido desta especificação.

## Critérios de aceite

Dev:

- CA-01: QUANDO um dev (backend, banco de dados, infraestrutura, documentação, frontend, fullstack ou mobile) chama o agente de especificação ENTÃO as instruções dele DEVEM mandar esperar o relatório antes de encerrar a vez, sem encerrar enquanto o ajudante trabalha. Cobre RN-01.
- CA-02: QUANDO um dev que pode chamar o executor o chama ENTÃO as instruções DEVEM mandar o mesmo que no CA-01. O dev de documentação, que não chama o executor, fica de fora. Cobre RN-01.
- CA-03: QUANDO o relatório do ajudante não vem ENTÃO as instruções do dev DEVEM mandar pedi-lo de novo ao mesmo agente, por mensagem, antes de encerrar. A conferência pelo histórico que já existe continua no texto. Cobre RN-02.
- CA-04: QUANDO o dev chama o agente de especificação ou o executor ENTÃO as instruções DEVEM mandar pedir que o relatório comece com uma linha dizendo a que pedido responde. Cobre RN-03.
- CA-05: QUANDO chega ao dev um relatório que, pela primeira linha, responde a um pedido anterior ENTÃO as instruções DEVEM mandar tratá-lo como resultado atrasado daquele pedido, e não como pedido novo nem resposta ao atual. Cobre RN-04.

Agente de especificação:

- CA-06: QUANDO o agente de especificação termina ENTÃO as instruções dele DEVEM mandar só considerar que o chamador encerrou depois de tentar o retorno da chamada e, em seguida, a mensagem ao próprio chamador. Cobre RN-05.
- CA-07: QUANDO a entrega ao chamador falha ENTÃO as instruções DEVEM tratar o envio à orchestrator como último recurso, com a cópia completa do relatório e o nome de quem chamou. Um aviso sozinho não basta. Cobre RN-06.
- CA-08: QUANDO o agente de especificação entrega o relatório ENTÃO as instruções DEVEM mandar que ele comece com uma linha dizendo a que pedido responde. Cobre RN-07.
- CA-09: QUANDO a entrega ao chamador falhou porque ele já encerrou ENTÃO as instruções DEVEM continuar mandando entregar uma única vez e parar, sem reenviar nem repetir. Cobre RN-09.

Executor:

- CA-10: QUANDO o executor termina, com ou sem sucesso, ENTÃO as instruções dele DEVEM mandar que o relatório comece com uma linha dizendo a que pedido responde e seja entregue como retorno da chamada ao dev, sem encerrar antes disso. Cobre RN-07 e RN-08.

O que já funcionava:

- CA-11: QUANDO a mudança termina ENTÃO as instruções que já existem DEVEM continuar no texto: a conferência da especificação gravada quando o relatório não chega, a espera do relatório antes de chamar outro agente de especificação, o relatório curto de no máximo 30 linhas, a última ação sempre ser o relatório e a entrega também quando tudo deu certo. Os testes que já existem passam sem mudança. Cobre RN-09.
- CA-12: QUANDO a mudança termina ENTÃO o catálogo e os perfis DEVEM estar iguais, a cópia gerada do time DEVE estar atualizada com as fontes e o PR DEVE trazer uma nota de mudança do tipo correção. Cobre RN-10.

## Critérios de sucesso

- Numa sessão com time de agentes, o dev recebe o relatório do agente de especificação e do executor e não precisa conferir o trabalho só pelo histórico do git.
- Relatórios de pedidos feitos por devs deixam de chegar à orchestrator, a não ser como último recurso, e quando chegam trazem o conteúdo completo.
- Um relatório atrasado é reconhecido pela primeira linha e não é confundido com o pedido atual.
- Lint, testes e a checagem do catálogo passam no CI.

## Fora do escopo

- As instruções da orchestrator. Ela já manda repassar ao dev, na hora, o relatório que chegar a ela, e esta issue não pede mudança ali.
- Dar ao executor a ferramenta de mandar mensagem. Hoje ele não a tem, e a decisão está em Dúvidas.
- Mudanças no catálogo, nos perfis, no README e no `ai-sync`.
- Garantir pela plataforma que a chamada nunca perca o retorno. Isso não depende das instruções do time.

## Plano de execução

Nas tarefas que mudam definições de agentes (fontes do conteúdo sincronizado), o gancho de commit recusa o commit de uma enquanto a outra tem fonte alterada e não commitada. Por isso, a T2 só começa depois do commit da T1. As duas editam também o mesmo arquivo de testes, o que reforça a ordem. A T3 não mexe em fonte sincronizada e pode rodar junto com a T1.

- Fase 1 (paralelo): T1 [P] T3 [P]
- Fase 2 (sequencial, depois do commit da T1): T2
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

## Dúvidas

Para o product-owner:

- Nenhuma.

Só o usuário responde:

- O executor não tem a ferramenta de mandar mensagem. Por isso, as regras de pedir de novo e de usar a orchestrator como último recurso valem só para o agente de especificação. O executor fica só com o retorno da chamada e com a linha de identificação. O executor deve ganhar a ferramenta de mandar mensagem para ter o mesmo último recurso? Esta especificação não a acrescenta (ver Fora do escopo).
- A classificação desta especificação é funcionalidade, como foi pedido, mas a issue está etiquetada como bug. No fim, o status final passa a `implementada` (funcionalidade) e não `resolvida` (bug). Está certo assim?
- A hipótese do dono (o dev encerra a vez enquanto o ajudante trabalha) não foi confirmada. Se o relatório se perder mesmo com o dev esperando, a causa está na plataforma e as instruções sozinhas não resolvem. Vale abrir outra issue nesse caso?
