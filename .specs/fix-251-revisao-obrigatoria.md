# Fazer o agente de issues revisar a mudança antes de entregá-la

> Status: aprovada
> O usuário aprovou antecipadamente, sem ter lido o texto (relatado na mensagem que pediu esta especificação).
> Tipo: bug
> Tamanho: media
> Branch: fix/251-revisao-obrigatoria
> Criada em: 2026-12-24

Issue: #251 de felipe-sant/claude-kit. A branch parte de `feat/252-separar-publicacao`, que separou o trabalho do agente da etapa de publicação.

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
- RN-06: A revisão conta como feita quando houve ao menos uma chamada ao revisor, feita pelo agente principal, que retornou sem erro. Esse dado vai no pacote entregue à publicação. Fonte: decisão do team-lead.
- RN-07: Se não houve revisão, ou não dá para saber, o pull request é aberto mesmo assim, com "sem revisão" no título e um aviso no topo da descrição. O comentário de acompanhamento também diz. Nenhuma etiqueta nova é criada. Fonte: issue #251 e decisão do team-lead.
- RN-08: A conferência é de processo: prova que a chamada aconteceu, não a qualidade da revisão. Fonte: issue #251 e decisão do team-lead.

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
  - o revisor foi só posto para rodar em segundo plano;
  - a chamada partiu de um subagente;
  - o dado da revisão falta, não pode ser lido ou tem valor inesperado.

Pull request e acompanhamento:

- CA-09: QUANDO não há revisão confirmada e o resto está válido ENTÃO o sistema DEVE abrir o pull request com "sem revisão" no título e o aviso no topo da descrição, sem criar etiqueta. Cobre RN-07.
- CA-10: QUANDO um pull request sem revisão confirmada é aberto ENTÃO o comentário de acompanhamento DEVE trazer o link e dizer que ele está sem revisão, sem ser tratado como falha. Cobre RN-07.
- CA-11: QUANDO a revisão está confirmada ENTÃO o título, a descrição e o comentário DEVEM sair no mesmo formato de hoje, sem aviso. Cobre RN-07.

O que não pode mudar:

- CA-12: QUANDO o pull request sai marcado ENTÃO o sistema DEVE manter as três seções na ordem, o vínculo com a issue e a linha fixa do fim. Cobre RN-07.
- CA-13: QUANDO ocorre um caso em que hoje o pull request não é aberto ENTÃO o sistema DEVE continuar sem abri-lo, com os mesmos avisos. Cobre RN-07.
- CA-14: QUANDO o relatório é gerado ENTÃO o sistema DEVE continuar informando os comandos barrados e o limite de uso como hoje. Cobre RN-06.

## Critérios de sucesso

- Antes do merge: as checagens do projeto passam, e os testes provam a conferência, a marca e o aviso.
- **Não verificado**: se o revisor funciona no ambiente da automação. Só uma execução real confirma. Se não funcionar, os pull requests sairão marcados como "sem revisão".
- O dev fará uma prova local com o Claude Code. Ela não substitui a execução real.
- Depois do merge, confirmar em uma issue pequena que o revisor respondeu, que o resultado está na descrição e que o pull request saiu sem a marca.

## Fora do escopo

- Trocar o modelo do agente ou do revisor: a issue deixa isso de fora.
- Segunda rodada de revisão e verificador dos achados: ficam fora desta entrega.
- Avaliar a qualidade da revisão: a conferência só prova a chamada.
- Criar etiqueta para o pull request sem revisão.
- Exigir especificação do agente: a dispensa é deliberada.

## Plano de execução

Um único dev (Dev Ops), em sequência e sem tarefas paralelas. Cada tarefa só começa depois do commit da anterior.

- Fase 1 (sequencial): T1 → T2 → T3 → T4
- Gate de fase, uma vez ao fim e antes do reviewer: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. O projeto não tem typecheck, build nem formatador.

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
  - o aviso de que o agente foi lançado em segundo plano pode voltar sem erro e não conta como resposta.
- Atende: RN-05, RN-06, RN-08, CA-06, CA-07, CA-08, CA-14
- Pronto quando: há teste para cada caso de CA-06 a CA-08 que depende do registro; registro vazio ou ilegível dá `false` sem derrubar o passo; o relato da tarefa traz o resultado da prova local e o que ela não cobre.
- Teste: unitário. Falha primeiro: "chamada ao reviewer pelo agente principal com retorno sem erro conta como revisão". Testes que mudam por RN-06: os que comparam os dados do relatório por igualdade exata.
- Gate: `node --test tests/issue-claude-agent-execution-report.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: pendente

### T2: Marcar o pull request e o acompanhamento sem revisão

- O quê: ler o dado do pacote e, sem revisão confirmada, marcar o título, a descrição e o comentário de acompanhamento.
- Onde: `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/progress-comment.js`, `tests/issue-claude-agent-open-pull-request.test.js` e `tests/issue-claude-agent-progress-comment.test.js`.
- Dev: Dev Ops
- Depende de: T1
- Reaproveita: `readReportData`, que hoje descarta campos novos e precisa passar a devolver `reviewed`; `buildTitle`, `buildBody` e `buildEndMessage`.
- Como encaixa:
  - título: o de hoje, com " (sem revisão)" no fim, para manter o padrão de commits no começo;
  - descrição: o aviso entra antes de "O que muda", depois de validado o texto do agente. Texto adotado: "> **Sem revisão:** a automação não confirmou que o revisor foi chamado nesta execução. Revise com mais atenção.";
  - comentário: o texto de hoje, com o link, mais a frase de que o pull request está sem revisão, só quando há pull request aberto.
- Atende: RN-07, CA-08 a CA-13
- Pronto quando: `reviewed` ausente, ilegível ou diferente de `true` gera a marca nos três lugares; com `true`, os três saem como hoje; a linha fixa do fim continua, porque a conferência final conta os pull requests por ela; o comentário não leva a marca de falha; as recusas atuais continuam iguais.
- Teste: integração na abertura, com repositório local e API simulada, e unitário no comentário. Falha primeiro: "sem dado de revisão no pacote, o pull request sai marcado como sem revisão". Testes que mudam por RN-07: o do caminho feliz da abertura, cujo pacote passa a trazer `reviewed: true`, e, se preciso, o estado base dos testes do comentário.
- Gate: `node --test tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-progress-comment.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: padrao
- Status: pendente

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
- Status: pendente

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
- Status: pendente

## Dúvidas

Nenhuma impede o começo. Cada uma traz o que as tarefas adotam até haver resposta.

Do product-owner:

- Nenhuma.

Só o usuário responde:

- D-01: O texto e a posição da marca servem? As tarefas adotam "(sem revisão)" no fim do título e o aviso descrito em T2.
- D-02: Se algo que bloqueia continuar em aberto depois da rodada única, o pull request deve sair? As tarefas adotam que sim, se as checagens passarem, com a pendência contada em "Como foi verificado". Ele não leva a marca, porque a revisão aconteceu.
