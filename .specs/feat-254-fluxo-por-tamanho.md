# Dar ao agente de issues um fluxo completo por tamanho, com especificação nas issues médias e grandes

> Status: implementada
> Aprovação: reviewer e qa aprovaram em bf26392, com 1823 testes sem falhas; nada da retomada foi verificado no GitHub real.
> O usuário aprovou antecipadamente, sem ter lido o texto (relatado na mensagem que pediu esta especificação).
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/254-fluxo-por-tamanho
> Criada em: 2026-12-24

Issue: #254 de felipe-sant/claude-kit. A branch parte de `feat/253-tamanhos-e-bloqueios`, e valem aqui as regras daquela etapa que esta não muda.

## Objetivo

Dar a cada tamanho de issue as conferências de que ela precisa antes de chegar ao dono. O Jerry, o agente de issues, passa a trabalhar também nas M e G. Nelas, ele primeiro entrega só a especificação e espera a aprovação do dono. Aprovada, a M volta para o Jerry e a G segue com o time.

Palavras usadas aqui:

- **Pull request de especificação**: rascunho que traz só a especificação, à espera de aprovação.
- **Retomada**: a execução em que o Jerry faz o código de uma M aprovada.
- **Etapa de publicação**: a parte da automação que roda depois do Jerry e publica o resultado.
- **Classificação nova**: a feita depois desta entrega, reconhecida por uma marca própria no comentário.

### Como é hoje

- O Jerry pega só PP e P, com uma rodada de revisão. M e G ficam paradas.
- Issue que já tem branch nunca é pega de novo, e branch que já existia nunca é publicada.
- Todo pull request do Jerry fecha a issue.
- As M e G abertas foram classificadas no sentido antigo, em que M também queria dizer "tem risco" ou "falta decisão". Elas não têm etiqueta de bloqueio.

## Regras

As regras com a fonte "decisão do team-lead" ou "proposta desta especificação" não estão na issue e ficam para o usuário conferir. RN-21 a RN-36 e CA-29 a CA-70 vieram dos ajustes pedidos depois da revisão.

Etapas por tamanho:

| Tamanho | Etapas |
| --- | --- |
| PP | fazer, checagens, revisor |
| P | as da PP, mais um segundo revisor que confere os achados que bloqueiam |
| M | especificação, aprovação do dono, as da P e validação do qa |
| G | especificação, aprovação do dono e continuação pelo time |

- RN-01: Cada tamanho segue as etapas da tabela. Fonte: issue #254.
- RN-02: São até 3 rodadas de revisão, inclusive na PP. O que ainda bloquear depois da terceira é contado no pull request. Fonte: issue #254 para P e M; para a PP, decisão do team-lead; contar o que sobrou é proposta desta especificação.
- RN-03: O segundo revisor não recebe o contexto da primeira revisão e tenta derrubar os achados que bloqueiam. Só os que sobrevivem são corrigidos. Sem achado que bloqueia, ele não é chamado. Fonte: issue #254 e decisão do team-lead; os detalhes seguem o fluxo do time descrito no guia do repositório.
- RN-04: Em qualquer tamanho, o teste vem primeiro sempre que houver lógica. Fonte: issue #254.
- RN-05: Nenhuma etapa é pulada por causa do gasto de tokens. Fonte: issue #254.
- RN-06: Além do revisor, a automação confere se o qa foi chamado na M. Se não der para confirmar, o pull request sai marcado como "sem validação". O segundo revisor é contado só na descrição, porque nem sempre é necessário. Fonte: proposta desta especificação, no modelo do "sem revisão" (D-06).

Especificação:

- RN-07: Na M e na G, o Jerry abre um rascunho só com a especificação, com a etiqueta "só especificação" no pull request e aviso no título e no topo da descrição. Fonte: issue #254.
- RN-08: Esse pull request leva também uma nota de mudança vazia, sem a qual a checagem do projeto o reprova. Nada além disso entra. Fonte: proposta desta especificação.
- RN-09: Ele não fecha a issue, e o Jerry não pega a issue de novo enquanto ela espera a aprovação. Fonte: issue #254.
- RN-10: O dono aprova pondo "especificação aprovada" na issue. Fonte: issue #254.
- RN-11: Para pedir ajuste, o dono edita a especificação na branch antes de aprovar, ou comenta na issue antes de aprovar, e o Jerry leva o comentário em conta na retomada. Para recusar, fecha o pull request e apaga a branch, e a issue volta à fila. Comentário feito no pull request não é lido pelo Jerry, e a descrição avisa isso. Fonte: proposta desta especificação (D-01).

Retomada:

- RN-12: Na M aprovada, o Jerry continua na mesma branch e no mesmo pull request. Fonte: issue #254.
- RN-13: Ao terminar, o pull request perde o aviso e a etiqueta "só especificação" e passa a fechar a issue. Só sai de rascunho com revisão e validação confirmadas, sem mudança de risco e sem bloqueio em aberto; senão, continua rascunho com o aviso do motivo. Se já estava marcado como pronto, vale RN-34. Fonte: decisão do team-lead (D-02).
- RN-14: Na G aprovada, o time continua na mesma branch e no mesmo pull request. O Jerry não a retoma. Fonte: issue #254.
- RN-15: Se a retomada falha por motivo técnico ou a publicação é recusada, a automação retira "especificação aprovada" e explica como tentar de novo. Sem isso, a mesma M falharia todo dia e, por ter prioridade, pararia a fila. A recusa de RN-32 também retira a aprovação, com o comentário próprio dela. Com outros bloqueios ou com o tamanho corrigido, a aprovação continua. Fonte: proposta desta especificação (D-03).
- RN-16: Mudança nos arquivos de automação que a trava da #253 não envia continua sem ser enviada, também na M. A especificação avisa isso ao dono antes da aprovação. Fonte: regra da #253; o aviso é proposta desta especificação.

O que o Jerry pega:

- RN-17: O Jerry pega M e G só a partir desta etapa. XG continua fora. Fonte: decisão do team-lead e issue #253.
- RN-18: Retomar uma M aprovada tem prioridade sobre começar outra issue e conta no limite de uma por dia. Entre várias, vale a ordem de RN-26. Fonte: decisão do team-lead.
- RN-19: Sozinho, o Jerry só pega M ou G com classificação nova. As antigas ficam paradas até o dono retirar a etiqueta de tamanho e a issue ser classificada de novo. O pedido manual com o número é escolha do dono e passa, mas começa sempre pela especificação. Fonte: caminho seguro pedido pelo team-lead; a forma é proposta desta especificação.
- RN-20: Se faltar alguma etiqueta, inclusive as duas novas, a automação para antes de começar e diz quais faltam. Ela nunca cria etiqueta. Fonte: regra da #253, estendida às novas.

Ajustes depois da revisão:

- RN-21: A retomada precisa trazer a mudança aprovada. Entrega só com a especificação e a nota de mudança é recusada. Fonte: ajuste pedido depois da revisão.
- RN-22: O pull request de especificação guarda uma marca invisível do ponto publicado para aprovação. Na retomada, se a especificação mudou desde então, ou se não dá para conferir, o topo da descrição avisa. O aviso não impede a entrega. Fonte: ajuste pedido depois da revisão.
- RN-23: Issue M ou G que já tem especificação na principal não ganha outra. Fonte: ajuste pedido depois da revisão.
- RN-24: Revisor e qa só contam como feitos quando terminaram e entregaram o relatório, pelo mesmo critério. Fonte: ajuste pedido depois da revisão.
- RN-25: Há uma só regra de nome de branch, na fase da especificação e na retomada, e ela aceita acento. Fonte: ajuste pedido depois da revisão.
- RN-26: Em qualquer tamanho e na retomada, vem primeiro a mais antiga entre as que não falharam na última tentativa. As que falharam, inclusive por parada do Jerry, vão para o fim da fila. A M aprovada continua na frente das outras. Fonte: regra da #253, estendida a M, G e retomada.
- RN-27: Cada bloqueio leva etiqueta e motivo. Quando só falta responder uma pergunta, basta o dono responder e tirar "aguardando resposta". Pergunta repetida é reconhecida, mesmo com linha em branco no meio. Pergunta nova para o trabalho de novo. Fonte: regra da #253, aplicada também às M e G.
- RN-28: Na nova classificação, o bloqueio que o dono já liberou não volta, e isso é avisado na issue e no registro da execução. Fonte: regra da #253, aplicada também às M e G.
- RN-29: Menção a pessoas na descrição não notifica ninguém, em nenhum pull request do Jerry, inclusive o de especificação. Fonte: regra da #253, estendida ao de especificação.
- RN-30: Quando o Jerry para e deixa trabalho guardado, o comentário avisa o prazo de 7 dias. A frase que diz como ele retoma vale para PP, P, M e G, não para XG. Na G, ela diz que ele retoma para entregar a especificação, sem prometer código. Fonte: regra da #253, estendida às M e G.
- RN-31: A correção pedida pelo qa volta ao revisor antes da publicação. Fonte: ajuste pedido depois da revisão.
- RN-32: Na retomada, a recusa por mexer nas automações do GitHub põe "Bloqueio: segurança ou automação" na issue. O comentário diz o motivo, o estado do pull request da especificação (RN-34), que o código não foi publicado, onde está o trabalho guardado, que o time precisa fazer a mudança e que tirar o bloqueio não resolve. A aprovação é retirada. Fonte: decisão da orchestrator (D-07), no modelo da D-12 da #253, para o usuário conferir.
- RN-33: Quando o Jerry para com explicação na retomada, o próprio comentário da parada, que continua único, diz em que estado a issue ficou, conforme a tabela abaixo. Ele só diz que a aprovação saiu quando ela saiu de fato. As três últimas linhas valem para todos os finais sem entrega: recusa, parada, falha, conflito com a principal e resultado ilegível, com e sem bloqueio. Nelas, a aprovação só continua na issue se houver outro bloqueio, se o tamanho mudou ou se a retirada falhou (RN-35). Fonte: ajuste pedido na segunda rodada de revisão.

| Como a retomada parou | Aprovação | O que o comentário diz |
| --- | --- | --- |
| Parada explicada, sem bloqueio | Retirada | O código não foi publicado, o estado do pull request da especificação e como tentar de novo. |
| Bloqueio ou decisão pendente | Continua | O código não foi publicado, o estado do pull request da especificação e que o Jerry retoma quando as etiquetas de bloqueio saírem. |
| Issue maior (G ou XG) | Continua | O código não foi publicado, o estado do pull request da especificação e que o Jerry não retoma, porque ela deixou de ser M: segue com o time. |
| Recusa por mexer nas automações | Retirada | O que diz RN-32: o time precisa fazer a mudança, sem convidar a aprovar de novo. |
| Sem um único pull request de especificação aberto (fechado, ou mais de um, inclusive em outra branch da mesma issue) | Retirada, ou continua com outro bloqueio | O motivo, sem prometer retomada, salvo o aviso de RN-35. Para continuar, deixar um único pull request aberto e, se a aprovação saiu, pô-la de novo. Para recomeçar, fechar o pull request, apagar a branch e, se a aprovação ficou, tirá-la. Com mais de um, fechar todos os da issue e apagar as branches deles. |
| Branch apagada | Retirada, ou continua com outro bloqueio | A branch não existe mais, não há o que retomar e como recomeçar. Não diz que o Jerry retoma, não manda resolver conflito nem repor a aprovação. Com bloqueio na issue, avisa que as etiquetas de bloqueio também precisam sair. |
| Conferência que falha | Retirada, ou continua com outro bloqueio | Não foi possível conferir o pull request da especificação. Não afirma nenhum estado e manda conferir antes de tentar de novo. |

- RN-34: O comentário só diz que o pull request da especificação continua aberto quando há um único aberto e a branch existe. Ele diz o estado real: em rascunho ou já marcado como pronto. Isso vale também quando o trabalho do Jerry falha. Se a conferência falhar, o comentário diz que não foi possível conferir e não afirma nenhum estado. O Jerry não devolve a rascunho o que já estava pronto. Fonte: ajuste pedido na última rodada de revisão.
- RN-35: Quando a aprovação não pôde ser retirada, o aviso manda tirá-la à mão e não convida a pô-la de novo. Se a retomada ainda é possível, avisa que o Jerry pode retomar sozinho enquanto ela estiver na issue. Sem um único pull request de especificação aberto, ou com a conferência que falhou, diz que a aprovação continua, que o Jerry retoma quando houver um único aberto e que, para não retomar, é preciso tirar a etiqueta à mão. Na conferência que falhou, a branch também precisa existir, e o aviso manda conferir o pull request. Fonte: ajuste pedido na última rodada de revisão.
- RN-36: Quando o texto do pull request não atualiza, o comentário lista tudo o que ficou pendente: bloqueio, mudança de risco, sem revisão, sem validação e especificação alterada ou não conferida. Só manda marcar como pronto quando não há pendência. Fonte: ajuste pedido na última rodada de revisão.

### Issues antigas entre o merge e a reclassificação

| Situação da issue | O que acontece |
| --- | --- |
| M ou G antiga, sem bloqueio | Fica parada. O Jerry não a pega sozinho, mesmo sem etiqueta de bloqueio. |
| M ou G antiga, pedida pelo número | O Jerry escreve só a especificação e espera a aprovação. |
| PP ou P antiga | Continua na fila, como hoje. |
| Classificada pela #253 antes desta entrega | Conta como antiga: a M ou G fica parada. |
| M ou G com especificação já na principal | O Jerry não escreve outra, nem com pedido manual. |
| Etiqueta de tamanho retirada pelo dono | É classificada de novo, com bloqueios à parte. Só então a M ou G entra na fila. |

## Critérios de aceite

Etapas:

- CA-01: QUANDO o Jerry resolve uma PP ENTÃO as instruções DEVEM mandar fazer, rodar as checagens e chamar o revisor, em até 3 rodadas. Cobre RN-01, RN-02.
- CA-02: QUANDO a issue é P ou M e o revisor aponta algo que bloqueia ENTÃO as instruções DEVEM mandar um segundo revisor conferir antes da correção. Cobre RN-01, RN-03.
- CA-03: QUANDO a issue é M aprovada ENTÃO as instruções DEVEM mandar seguir a especificação e chamar o qa depois da revisão, e corrigir o que ele reprovar. Cobre RN-01.
- CA-04: QUANDO há lógica ENTÃO as instruções DEVEM mandar escrever o teste primeiro, em qualquer tamanho, e DEVEM proibir pular etapa por gasto de tokens. Cobre RN-04, RN-05.
- CA-05: QUANDO a chamada ao qa não é confirmada na M ENTÃO o sistema DEVE abrir o pull request com "sem validação" no título e aviso no topo. Cobre RN-06.

Especificação:

- CA-06: QUANDO o Jerry pega uma M ou G sem especificação ENTÃO o sistema DEVE abrir um único rascunho, com a etiqueta "só especificação", o aviso no título e, no topo, como aprovar, pedir ajuste ou recusar. Cobre RN-07, RN-11.
- CA-07: QUANDO esse pull request é aberto ENTÃO o sistema NÃO DEVE incluir vínculo que feche a issue. Cobre RN-09.
- CA-08: QUANDO a entrega traz qualquer coisa além da especificação e da nota vazia, ou não traz a especificação ENTÃO o sistema NÃO DEVE enviar nada e DEVE dizer o motivo na issue. Cobre RN-07, RN-08.
- CA-09: QUANDO a issue espera a aprovação ENTÃO o sistema NÃO DEVE pegá-la, nem com pedido manual, e DEVE dizer que falta a aprovação. O aviso DEVE orientar a aprovar só se o código ainda não foi enviado ao pull request; se já foi, a terminar o pull request à mão. Cobre RN-09.
- CA-10: QUANDO o pull request é aberto, mas a etiqueta não entra ENTÃO a execução DEVE terminar com falha visível e dizer ao dono que ponha a etiqueta. Cobre RN-07.

Retomada:

- CA-11: QUANDO uma M sem bloqueio tem "especificação aprovada" e exatamente um pull request de especificação aberto ENTÃO o sistema DEVE retomá-la antes de qualquer outra issue, na mesma branch e no mesmo pull request. Cobre RN-12, RN-18.
- CA-12: QUANDO a issue está aprovada, mas não há pull request de especificação aberto, ou há mais de um ENTÃO o sistema NÃO DEVE retomá-la e, no pedido manual, DEVE dizer o motivo. Cobre RN-12.
- CA-13: QUANDO a retomada termina bem ENTÃO o sistema DEVE atualizar título e descrição, fechar a issue pelo pull request, retirar "só especificação" e tirá-lo de rascunho. Sem revisão ou validação confirmada, com mudança de risco ou com bloqueio em aberto, DEVE mantê-lo como rascunho, com o aviso. Se ele já estava marcado como pronto, vale CA-55. Cobre RN-13.
- CA-14: QUANDO o GitHub recusa tirar o pull request de rascunho ENTÃO o sistema DEVE manter a entrega e avisar na issue que falta marcar como pronto. Cobre RN-13.
- CA-15: QUANDO a M já foi entregue ENTÃO o sistema NÃO DEVE retomá-la, mesmo com "especificação aprovada" na issue. Se "só especificação" não puder ser retirada do pull request, DEVE retirar a aprovação da issue e avisar. Cobre RN-12.
- CA-16: QUANDO a G é aprovada ENTÃO o sistema NÃO DEVE retomá-la e, no pedido manual, DEVE dizer que ela segue com o time. Cobre RN-14.
- CA-17: QUANDO alguém altera a branch enquanto o Jerry trabalha ENTÃO o sistema NÃO DEVE sobrescrever a alteração, NÃO DEVE mudar o pull request e DEVE dizer o motivo. Cobre RN-12, RN-15.
- CA-18: QUANDO a aprovação é retirada, o tamanho muda ou um bloqueio é posto durante o trabalho ENTÃO o sistema NÃO DEVE publicar. Cobre RN-10, RN-12.
- CA-19: QUANDO a retomada falha por motivo técnico, atinge o limite de uso ou é recusada na publicação ENTÃO o sistema DEVE retirar "especificação aprovada" e explicar como tentar de novo. Bloqueio, menos o de CA-45, e tamanho corrigido não retiram a aprovação. Na recusa de CA-45 e com a branch apagada, NÃO DEVE convidar a aprovar de novo. Cobre RN-15.
- CA-20: QUANDO a retomada para sem entregar ENTÃO o sistema DEVE manter a branch e o pull request de especificação como estavam. Cobre RN-12, RN-15.
- CA-21: QUANDO o código é enviado ao pull request que já existia ENTÃO o sistema DEVE enviá-lo pelo aplicativo do Jerry, se ele tiver a permissão opcional, para as checagens rodarem. Sem ela, DEVE enviar pela automação do GitHub e pedir na issue que o dono escolha "Approve workflows to run" no pull request. Cobre RN-13.

O que o Jerry pega:

- CA-22: QUANDO não há M aprovada ENTÃO o sistema DEVE pegar, na ordem de RN-26, uma issue entre PP, P, M e G que estejam sem bloqueio, sem dependência aberta e, nas M e G, com classificação nova. Cobre RN-17, RN-19.
- CA-23: QUANDO já houve um trabalho no dia ENTÃO o sistema NÃO DEVE começar nem retomar nada sozinho. Cobre RN-18.
- CA-24: QUANDO a M ou G é antiga ENTÃO o sistema NÃO DEVE pegá-la sozinho, mesmo sem bloqueio. Marca imitada por outra pessoa não vale. Cobre RN-19.
- CA-25: QUANDO o Jerry corrige o tamanho para M ou G ENTÃO o sistema DEVE contar isso como classificação nova. Cobre RN-19.
- CA-26: QUANDO falta "só especificação" ou "especificação aprovada" ENTÃO o sistema DEVE parar antes de acionar o Claude, com uma mensagem que cita a que falta. Cobre RN-20.
- CA-27: QUANDO a especificação prevê mudança nos arquivos de automação que não podem ser enviados ENTÃO as instruções DEVEM mandar avisar isso na especificação e na descrição. Cobre RN-16.
- CA-28: QUANDO a issue é PP ou P ENTÃO o sistema DEVE publicar como na #253, com vínculo, avisos e rascunho por risco. Cobre RN-01.

Ajustes depois da revisão:

- CA-29: QUANDO a retomada só traz a especificação e a nota de mudança ENTÃO o sistema NÃO DEVE enviar nada e DEVE dizer o motivo. Cobre RN-21.
- CA-30: QUANDO a especificação mudou depois de publicada para aprovação ENTÃO o sistema DEVE avisar no topo da descrição, sem impedir a entrega. Se está igual, NÃO DEVE avisar. Cobre RN-22.
- CA-31: QUANDO não dá para conferir se a especificação mudou ENTÃO o sistema DEVE dizer isso no topo da descrição. Cobre RN-22.
- CA-32: QUANDO a M ou G já tem especificação na principal ENTÃO o sistema NÃO DEVE pegá-la para escrever outra e, no pedido manual, DEVE dizer o motivo. Especificação de outra issue não conta. Cobre RN-23.
- CA-33: QUANDO o revisor ou o qa foi chamado, mas não terminou ou não entregou o relatório ENTÃO o sistema NÃO DEVE contá-lo como feito. Cobre RN-06, RN-24.
- CA-34: QUANDO o nome da branch tem acento e segue o padrão da issue ENTÃO o sistema DEVE aceitá-lo na especificação e na retomada. Cobre RN-25.
- CA-35: QUANDO o nome da branch é recusado na retomada ENTÃO o motivo DEVE aparecer no comentário da issue. Cobre RN-25.
- CA-36: QUANDO a revisão da M retomada termina com bloqueio em aberto ENTÃO o sistema DEVE manter o rascunho, se ele ainda for rascunho, com aviso no topo da descrição e o motivo no comentário. Cobre RN-13.
- CA-37: QUANDO uma M ou G falhou na última tentativa ENTÃO o sistema DEVE pegar antes as que não falharam. O mesmo vale entre as M aprovadas. Cobre RN-26.
- CA-38: QUANDO surge uma pergunta diferente da já respondida, inclusive na retomada ENTÃO o sistema DEVE publicá-la e pôr "aguardando resposta" de novo. Cobre RN-27.
- CA-39: QUANDO a pergunta já respondida se repete, mesmo com linha em branco no meio ENTÃO o sistema DEVE reconhecê-la como repetida. Pergunta que só começa igual conta como nova. Cobre RN-27.
- CA-40: QUANDO a nova classificação de uma M ou G traz um bloqueio já liberado ENTÃO o sistema NÃO DEVE repô-lo e DEVE avisar na issue e no registro da execução. Cobre RN-28.
- CA-41: QUANDO a descrição cita uma pessoa com @ ENTÃO o pull request NÃO DEVE notificá-la, inclusive o de especificação. Cobre RN-29.
- CA-42: QUANDO o Jerry para e deixou trabalho guardado ENTÃO o comentário DEVE avisar o prazo de 7 dias. Sem trabalho guardado, NÃO DEVE falar em recuperar. Cobre RN-30.
- CA-43: QUANDO um bloqueio é explicado em PP, P, M ou G ENTÃO o comentário DEVE dizer quais etiquetas tirar para o Jerry retomar. Na G, DEVE dizer que ele retoma para entregar a especificação, sem prometer código. Em XG, NÃO DEVE prometer a retomada. Cobre RN-27, RN-30.
- CA-44: QUANDO o qa reprova algo e o Jerry corrige ENTÃO as instruções DEVEM mandar a correção de volta ao revisor antes de publicar. Cobre RN-31.
- CA-45: QUANDO a retomada é recusada por mexer nas automações do GitHub ENTÃO o sistema DEVE pôr "Bloqueio: segurança ou automação" na issue, com o comentário de RN-32, sem dizer que o pull request não foi aberto, NÃO DEVE enviar nada e DEVE retirar a aprovação. Cobre RN-15, RN-32.
- CA-46: QUANDO o Jerry para com explicação na retomada ENTÃO o sistema DEVE deixar um único comentário da parada, com o estado da issue conforme a tabela de RN-33. Cobre RN-15, RN-33.
- CA-47: QUANDO a etiqueta de aprovação não pôde ser retirada ENTÃO o comentário NÃO DEVE dizer que ela saiu e DEVE seguir RN-35. Vale também quando o comentário da parada não é publicado. Cobre RN-33, RN-35.
- CA-48: QUANDO o comentário da parada não pode ser editado ENTÃO o sistema DEVE manter o comentário de acompanhamento, com o estado da issue. Cobre RN-33.
- CA-49: QUANDO a retomada termina sem revisão confirmada ENTÃO o comentário final DEVE dizer que a revisão automática não foi confirmada. Cobre RN-13.
- CA-50: QUANDO o título e a descrição do pull request não atualizam ENTÃO o comentário DEVE listar todas as pendências de RN-36 e só DEVE mandar marcar como pronto quando não há nenhuma. Cobre RN-13, RN-36.
- CA-51: QUANDO a seleção roda ENTÃO ela DEVE ler as especificações que já estão na principal. Cobre RN-23.
- CA-52: QUANDO a retomada para, é bloqueada ou a issue se mostra maior ENTÃO o comentário DEVE dizer que o código não foi publicado e NÃO DEVE dizer que não abriu pull request. Cobre RN-33.
- CA-53: QUANDO o tamanho virou G ou XG durante a retomada ENTÃO o sistema NÃO DEVE publicar e DEVE dizer que a tarefa segue com o time. Cobre RN-33.
- CA-54: QUANDO a branch da especificação foi apagada ENTÃO o sistema DEVE dizer que não há o que retomar e como recomeçar, e NÃO DEVE dizer que o Jerry retoma, mandar resolver conflito nem mandar repor a aprovação. Vale em todos os finais sem entrega. Cobre RN-33.
- CA-55: QUANDO o pull request já estava marcado como pronto antes da retomada ENTÃO o sistema NÃO DEVE devolvê-lo a rascunho e o comentário DEVE dizer o estado real, com o que ficou em aberto. Cobre RN-34.
- CA-56: QUANDO não há um único pull request de especificação aberto, a branch não existe ou a conferência falha ENTÃO o comentário NÃO DEVE dizer que ele continua aberto. Se a conferência falhou, DEVE dizer que não foi possível conferir. Cobre RN-34.
- CA-57: QUANDO a retomada é recusada por mexer nas automações e a etiqueta de bloqueio ou o comentário falha ENTÃO o sistema NÃO DEVE convidar a aprovar de novo. Se a aprovação também não pôde ser retirada, DEVE dizer que ela ficou na issue. Cobre RN-32, RN-35.
- CA-58: QUANDO há mais de um motivo de recusa na retomada ENTÃO o sistema DEVE conferir a branch e o pull request de especificação antes de qualquer outra recusa. Com o pull request fechado e um bloqueio, vale a recusa do pull request. Cobre RN-34.
- CA-59: QUANDO a aprovação não pôde ser retirada e a retomada ainda é possível ENTÃO o aviso DEVE dizer que o Jerry pode retomar sozinho enquanto ela estiver na issue. Sem um único pull request de especificação aberto, ou com a conferência que falhou, vale CA-68. Cobre RN-35.
- CA-60: QUANDO o trabalho do Jerry falha na retomada (limite de uso, limite de passos ou de tempo, ou conflito na junção com a principal) ENTÃO o sistema DEVE conferir o pull request da especificação, sem alterá-lo, e dizer no comentário o estado real. Cobre RN-34.
- CA-61: QUANDO a retomada termina sem entrega e não há um único pull request de especificação aberto ENTÃO o comentário DEVE dizer o motivo e como continuar ou recomeçar, e NÃO DEVE prometer a retomada, com ou sem bloqueio. A exceção é CA-68. Cobre RN-33.
- CA-62: QUANDO há outro pull request de especificação aberto para a mesma issue, mesmo em outra branch ENTÃO o sistema DEVE contá-lo como mais de um. Cobre RN-33, RN-34.
- CA-63: QUANDO a aprovação continua na issue, inclusive porque a retirada falhou ENTÃO o caminho indicado NÃO DEVE mandar pô-la de novo. QUANDO ela saiu, NÃO DEVE mandar tirá-la. Cobre RN-33, RN-35.
- CA-64: QUANDO a conferência falha ENTÃO o comentário DEVE mandar conferir o pull request e a branch antes de tentar de novo. Cobre RN-33, RN-34.
- CA-65: QUANDO a etapa que abre ou atualiza o pull request não chega a rodar ENTÃO o sistema DEVE conferir o pull request da especificação mesmo assim. Vale também quando o Jerry para e quando não entregou nenhuma branch ou quando o pacote do trabalho está ausente ou ilegível. Cobre RN-34.
- CA-66: QUANDO há branch ou trabalho guardado ENTÃO o comentário NÃO DEVE dizer que não há branch com trabalho. Cobre RN-30, RN-33.
- CA-67: QUANDO a conferência recebe um número de issue inválido ENTÃO o sistema DEVE recusá-lo. Cobre RN-34.
- CA-68: QUANDO a aprovação não pôde ser retirada e não há um único pull request de especificação aberto, ou a conferência falhou ENTÃO o comentário DEVE dizer que ela continua na issue, em que condição o Jerry retoma e que, para não retomar, é preciso tirar a etiqueta à mão. Se a conferência falhou, DEVE mandar conferir o pull request. Cobre RN-35.
- CA-69: QUANDO a branch foi apagada e a issue tem bloqueio ENTÃO a orientação para recomeçar DEVE avisar que as etiquetas de bloqueio também precisam sair. Cobre RN-33.
- CA-70: QUANDO há mais de um pull request de especificação aberto ENTÃO a orientação para recomeçar DEVE mandar fechar todos os da issue e apagar as branches deles. Cobre RN-33.

## Critérios de sucesso

- Antes do merge: as checagens passam, e testes provam a seleção, os dois tipos de publicação, a retomada e as recusas, com repositório local e API simulada.
- **Não verificado antes do merge**, e o pull request deve dizer isso em "Como foi verificado":
  - o funcionamento no GitHub Actions, incluindo revisor, segundo revisor, qa e sdd rodando ali;
  - uma execução longa, com o limite de 300 turnos, o tempo máximo de 120 minutos do trabalho do Jerry (valores iniciais, não medidos) e o limite de 1h do token do aplicativo usado pelo Claude: só rodando de verdade se confirma;
  - se o aplicativo pode tirar o pull request de rascunho;
  - se as checagens rodam sozinhas depois do envio pelo aplicativo e se, no envio pela automação do GitHub, ficam aguardando a aprovação do dono;
  - se o GitHub aceita o envio da branch depois de juntada com a principal.
- Depois do merge, acompanhar uma PP ou P, uma M da especificação à entrega e uma G até a aprovação.

## Fora do escopo

- Criar, retirar ou renomear etiquetas do projeto e reclassificar issues: são passos do dono.
- Enviar mudança em arquivos de automação: continua valendo a trava da #253.
- Ler comentários do pull request e refazer a especificação sozinho: a issue não pede.
- Mudar os agentes ou as skills do time entregues aos outros projetos: a orientação para continuar a G fica no próprio pull request.
- Impedir nova tentativa diária quando falha uma PP, uma P ou a escrita da especificação: continua como na #253.

## Desenho

A seleção escolhe a issue e a **fase**, e o resto da automação segue a fase.

```
small:  PP ou P                     -> código         -> pull request que fecha a issue
spec:   M ou G sem especificação    -> especificação  -> rascunho "só especificação"
build:  M aprovada                  -> código         -> atualiza o mesmo pull request
```

Estado de uma M ou G, lido só das etiquetas e do pull request:

| Etiqueta na issue | Pull request aberto com "só especificação" | Estado |
| --- | --- | --- |
| sem aprovação | não, e sem branch | na fila (`spec`) |
| sem aprovação | sim | espera o dono |
| aprovada | sim | M: retomar (`build`). G: com o time |
| aprovada | não | já entregue ou incompleta: não retoma |

Contratos entre as partes:

- **Saídas da seleção**: `pr_issue`, `reason`, `stage` (`small`, `spec` ou `build`), `spec_branch` e `spec_pull`, estas duas só em `build`.
- **Pull request de especificação reconhecido**: aberto, do próprio repositório, com a etiqueta "só especificação" e branch no padrão da issue.
- **Marca de classificação nova**: marca oculta, de texto fixo, no comentário de classificação e no de tamanho corrigido. Só vale de autor reconhecido do tipo robô. O texto visível não muda.
- **Pacote em `build`**: aceita só `spec_branch`, que já existia, e leva os commits além do ponto remoto dela. A branch chega ao Claude já juntada com a principal. Se houver conflito, a execução falha com motivo. Sem essa junção, a branch rodaria com a automação antiga. Se o GitHub recusar o envio, vale RN-15 e o trabalho fica guardado por 7 dias.
- **Publicação em `spec`**: só dois arquivos novos, `.specs/<branch-com-hífens>.md`, com status `em-revisao`, e a nota vazia.
- **Ordem em `build`**: reler a issue e o pull request, enviar sem forçar, atualizar título e descrição, retirar "só especificação" e tirar de rascunho quando RN-13 permitir. O que falhar depois do envio vira aviso na issue e não desfaz a entrega. Se a etiqueta não sair, a aprovação é retirada da issue, para a M entregue não ser retomada.
- **Checagens**: a retomada é enviada com um token do aplicativo com a permissão Contents de escrita, gerado só na publicação. Sem essa permissão, o envio usa o `GITHUB_TOKEN`, e as execuções ficam aguardando aprovação até o dono escolher "Approve workflows to run" (fonte: o dev, pela documentação do GitHub, docs.github.com/en/actions/concepts/security/github_token; ninguém mais conferiu). A permissão é opcional, e a decisão é do usuário. `ci.yml` e `changeset-check.yml` não mudam, e não há `actions: write`. Fonte: decisão do team-lead (D-05).
- **Bloqueio em aberto depois da revisão**: o sinal veio da correção da etapa anterior (#253), trazida por merge (459c2ea). Com ele, a M retomada continua rascunho (07970b3).
- **Status da especificação em `build`**: a etiqueta de aprovação é a aprovação do usuário. O sdd passa o status a `aprovada` no começo e a `implementada` depois de o revisor e o qa aprovarem.
- **Marca do ponto publicado**: o corpo do pull request de especificação guarda, em marca oculta, o commit publicado. A retomada compara a especificação desse commit com a da branch aprovada.
- **Nome da branch**: `specBranchProblem` é a única conferência na retomada, usada antes do Claude e na publicação, com a mesma regra da fase `spec`.
- **Cópia da automação**: leva também o script de `scripts/` de que a automação depende.
- **Recusa por automação em `build`**: põe "Bloqueio: segurança ou automação", com o comentário próprio da retomada (RN-32), e retira a aprovação (D-07). Com outros bloqueios, a aprovação continua.
- **Ordem das recusas em `build`**: a branch e o pull request de especificação são conferidos antes de qualquer outra recusa.
- **Conferência do pull request de especificação**: o modo `--spec-pull-state` de `open-pull-request.js` só lê e recusa número de issue inválido. Se o pacote está ausente ou ilegível, a própria abertura faz a conferência. O passo roda sempre que a abertura é pulada, com o `GITHUB_TOKEN` apenas, e devolve `draft`, `ready`, `closed`, `duplicated`, `gone` ou `unknown`.
- **Limites conhecidos**:
  - o aviso de que a aprovação não pôde ser retirada chega como edição de comentário, que não notifica ninguém;
  - o comentário pode repetir um ponto nos avisos de risco ou revisão e na lista de pendências.

## Plano de execução

Um único dev (Dev Ops), em sequência e sem tarefas paralelas, porque quase todas mexem nas mesmas automações. Cada tarefa só começa depois do commit da anterior.

- Fase 1 (sequencial): T1 → T2 → T3 → T4 → T5
- Fase 2 (sequencial, ajustes depois da revisão): T6
- Gate de fase, uma vez ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. O projeto não tem typecheck, build nem formatador.
- Evidência do conjunto, relatada pelo dev: em 37b890c, `npm run lint` ok, `npm test` com 1359 testes sem falhas e `node bin/ai-sync.js --check` ok; o actionlint passou limpo antes desse commit, sobre as mesmas mudanças. Em f8d4959, 1360 testes sem falhas. Sem typecheck no projeto. Na Fase 2, em 18802af: 1518 testes sem falhas, `npm run lint`, `node bin/ai-sync.js --check`, actionlint e a checagem da nota de mudança (`changeset status`) ok. Em 9ef862a, já com todas as rodadas: 1823 testes sem falhas e as mesmas checagens ok.

A automação só fica coerente com as seis tarefas juntas e só vale a partir da principal. Nenhuma tarefa escreve comentário em código, cria ou retira etiqueta, dispara automação ou comenta em issue. Os testes que mudam, mudam porque a regra mudou.

## Tarefas

### T1: Escolher a issue e a fase

- O quê: fazer a seleção devolver a fase, priorizar a M aprovada e deixar de fora as M e G antigas.
- Onde: `.github/issue-agent/issue-vocabulary.js`, `select-issues.js`, `publish-classification.js`, `publish-agent-result.js`, saídas do `select` em `.github/workflows/issue-claude-agent.yml` e os testes `issue-claude-agent-select`, `issue-agent-select`, `issue-size-set-publish`, `issue-claude-agent-publish-result` e `issue-claude-agent-workflow`.
- Dev: Dev Ops
- Depende de: nada
- Reaproveita: `isBaseEligible`, `refusalReason`, `fetchAllPages`, `normalizeAuthor`, os comentários que a seleção já lê e a conferência de etiquetas obrigatórias.
- Passos:
  1. Pôr no vocabulário "só especificação", "especificação aprovada" (ambas em `REQUIRED_LABELS`, fora dos bloqueios) e a marca de classificação nova.
  2. Escrever a marca nos comentários de classificação e de tamanho corrigido.
  3. Ler os pull requests abertos e reconhecer os de especificação pelo contrato do Desenho.
  4. No modo automático, depois do limite do dia, escolher a M aprovada mais antiga e, sem ela, a mais antiga da fila de CA-22. Devolver as saídas do Desenho.
  5. No pedido manual, aceitar M e G antigas em `spec` e dar motivo próprio para: espera aprovação, aprovada sem pull request ou com mais de um, G com o time e XG.
- Atende: RN-09, RN-14, RN-17 a RN-20, CA-09, CA-11, CA-12, CA-15, CA-16, CA-22 a CA-26
- Pronto quando: há teste para cada linha da tabela de estados e da tabela de issues antigas, para marca imitada e para cada etiqueta nova ausente.
- Teste: unitário, com API simulada. Falha primeiro: "M antiga sem bloqueio e sem a marca nova não entra na fila". Mudam os testes que recusam toda M e G (RN-17).
- Gate: `node --test "tests/issue-*.test.js"`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e actionlint. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit ac7a0a8, correção 813a252). Falhou primeiro: "M antiga sem bloqueio e sem a marca nova não entra na fila". Gate da tarefa não relatado; vale a evidência do conjunto, no plano de execução.

### T2: Instruções por fase e conferência do qa

- O quê: dar ao Jerry as etapas de cada tamanho e registrar se o qa foi chamado.
- Onde: `.github/issue-agent/agent-prompt.md`, `flow-small.md`, `flow-spec.md` e `flow-build.md` (novos, na mesma pasta), `execution-report.js`, montagem das instruções e turnos em `.github/workflows/issue-claude-agent.yml` e os testes `issue-claude-agent-prompt`, `issue-claude-agent-execution-report` e `issue-claude-agent-workflow`.
- Dev: Dev Ops
- Depende de: T1
- Reaproveita: o passo de revisão e a seção "Quando parar" atuais, e `reviewerWasCalled`.
- Passos:
  1. Deixar em `agent-prompt.md` só o que vale para todas as fases, com teste primeiro, nenhuma etapa pulada por tokens e os quatro tamanhos no resultado de parada. O workflow junta o arquivo da fase e informa a fase, a branch e o pull request.
  2. Em `flow-small.md`, descrever PP e P, com até 3 rodadas e, na P, o segundo revisor.
  3. Em `flow-spec.md`, mandar chamar o sdd, conferir o arquivo gravado e commitar só ele e a nota vazia. Dúvida importante segue "Quando parar". Incluir o aviso de CA-27.
  4. Em `flow-build.md`, mandar trabalhar na branch já preparada, seguir a especificação aprovada e os comentários do dono, revisar como na P, chamar o qa, trocar a nota vazia pela certa e atualizar o status pelo sdd.
  5. Registrar no relatório se o qa foi chamado e respondeu, com o mesmo critério do revisor, e subir o limite de turnos de 100 para 300, com tempo máximo de 120 minutos no trabalho do Jerry. São valores iniciais, não medidos.
- Atende: RN-01 a RN-06, RN-11, RN-16, CA-01 a CA-04, CA-27
- Pronto quando: há guarda de texto para cada etapa da tabela, cada fase recebe só o próprio fluxo e nenhuma instrução manda enviar, comentar ou mexer em etiqueta.
- Teste: unitário no texto e no relatório. Falha primeiro: "o fluxo da P manda um segundo revisor conferir os achados que bloqueiam". Mudam a guarda de uma única rodada (RN-02), as que citam só PP ou P (RN-17) e a de 100 turnos (RN-05).
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commit a35a3b6, correção 57da6fc). Falhou primeiro: "o fluxo da P manda um segundo revisor conferir os achados que bloqueiam". Gate da tarefa não relatado; vale a evidência do conjunto, no plano de execução.

### T3: Publicar o pull request de especificação

- O quê: abrir o rascunho só com a especificação, sem fechar a issue.
- Onde: `.github/issue-agent/open-pull-request.js`, `progress-comment.js`, `.github/workflows/issue-claude-agent.yml` (fase na publicação e conferência final) e os testes `issue-claude-agent-open-pull-request`, `issue-claude-agent-progress-comment` e `issue-claude-agent-workflow`.
- Dev: Dev Ops
- Depende de: T2
- Reaproveita: `branchFiles`, `validateDescription`, `createPullRequest` com rascunho e o modelo dos avisos.
- Passos:
  1. Fazer a conferência de tamanho depender da fase: `small` aceita PP e P, `spec` aceita M e G, e bloqueio recusa sempre. Fase ausente ou desconhecida recusa.
  2. Em `spec`, conferir antes do envio os dois arquivos do contrato, o status e a nota vazia.
  3. Montar título com " (só especificação)", aviso no topo com as orientações de CA-06 (na G, também como o time continua e o que tirar ao fim) e a linha "Issue: #n" no lugar do vínculo.
  4. Abrir como rascunho e pôr a etiqueta no pull request. Se ela falhar, seguir CA-10.
  5. Ajustar o comentário final e a conferência final para aceitar M ou G com um rascunho de especificação. "Sem revisão" e "sem validação" não valem em `spec`, que não tem revisor nem qa.
- Atende: RN-07 a RN-09, RN-11, RN-14, CA-06 a CA-08, CA-10, CA-18, CA-28
- Pronto quando: há teste para arquivo a mais, especificação ausente, nota com tipo, etiqueta recusada, rascunho recusado e PP ou P igual à #253.
- Teste: integração, com repositório local e API simulada. Falha primeiro: "a especificação de uma M abre rascunho com etiqueta e sem fechar a issue". Muda o teste que exige nenhum pull request na M (RN-07).
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commit f9a69cc, correção 349ad0c). Falhou primeiro: "a especificação de uma M abre rascunho com etiqueta e sem fechar a issue". Gate da tarefa não relatado; vale a evidência do conjunto, no plano de execução.

### T4: Retomar a M aprovada no mesmo pull request

- O quê: preparar a branch, publicar o código no pull request que já existe e tratar a falha.
- Onde: `.github/issue-agent/package-work.js`, `open-pull-request.js`, `update-spec-pull-request.js` e `release-approval.js` (novos), `progress-comment.js`, `.github/workflows/issue-claude-agent.yml` e os testes correspondentes.
- Dev: Dev Ops
- Depende de: T3
- Reaproveita: `importBranch`, `pushBranch`, `riskReasons`, o aviso "sem revisão" e o token do aplicativo que já existe na publicação.
- Passos:
  1. Antes do Claude, trocar para `spec_branch` e juntar a principal. No pacote e na publicação, aceitar em `build` só essa branch, com commits novos além do ponto remoto.
  2. Antes do envio, reler a issue e o pull request e recusar se deixou de ser M aprovada, sem bloqueio e com um único pull request de especificação. Manter as recusas da #253.
  3. Publicar na ordem do Desenho, tirando de rascunho pela operação própria da API GraphQL (`markPullRequestReadyForReview`) e conferindo o estado devolvido, com os avisos de risco, "sem revisão" e "sem validação" quando couber. Os avisos do que falhou depois do envio vão ao comentário final.
  4. Enviar a retomada com o token do aplicativo com Contents de escrita e, sem ele, pelo `GITHUB_TOKEN`, com o pedido de "Approve workflows to run" no comentário. Manter o rascunho nos casos de RN-13.
  5. Sem entrega e sem bloqueio nem tamanho corrigido, retirar "especificação aprovada" e explicar no comentário final. Ajustar a conferência final e a limpeza à branch que já existia, que nunca é apagada.
- Atende: RN-06, RN-10, RN-12, RN-13, RN-15, RN-16, CA-05, CA-11, CA-13 a CA-15, CA-17 a CA-21
- Pronto quando: há teste para branch alterada no meio, conflito com a principal, aprovação retirada, risco, saída de rascunho recusada ou sem efeito, etiqueta que não sai, envio com e sem a permissão do aplicativo, revisão ou validação não confirmada, cada tipo de parada e segunda execução depois da entrega. O teste lê de volta a branch no destino.
- Teste: integração, com repositório local e API simulada, e texto da automação. Falha primeiro: "a M aprovada envia o código à mesma branch e atualiza o mesmo pull request". Mudam os testes do token do aplicativo na publicação (CA-21) e as conferências que só contam branch nova (RN-12).
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commit 79d850f, correção 37b890c; o sinal de bloqueio em aberto, que faltava, foi feito em 07970b3). Falhou primeiro: "a M aprovada envia o código à mesma branch e atualiza o mesmo pull request". Gate da tarefa não relatado; vale a evidência do conjunto, no plano de execução.

### T5: Atualizar o guia e criar a nota de mudança

- O quê: descrever o fluxo por tamanho no guia do repositório e criar a nota vazia.
- Onde: `.claude/CLAUDE.md` (linha das automações do agente de issues) e `.changeset/feat-254-fluxo-por-tamanho.md`.
- Dev: Dev Ops
- Depende de: T4
- Reaproveita: o formato de nota vazia do guia.
- Passos:
  1. Trocar no guia "pega só PP e P" pelo fluxo por tamanho, a aprovação por etiqueta, a prioridade da M aprovada e a continuação da G pelo time.
  2. Criar a nota vazia, só com as duas linhas de três hifens. Ela é vazia porque só mudam automações, testes e o guia, e nada disso vai no pacote publicado.
- Atende: RN-01, RN-10, RN-14, RN-18
- Pronto quando: o guia não diz mais que só PP e P são pegas, e a nota existe.
- Teste: nenhum, só texto.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: economico
- Status: feita (commit f8d4959). Só texto, sem teste próprio. Gate da tarefa não relatado; vale a evidência do conjunto, no plano de execução.

### T6: Ajustes pedidos depois da revisão

- O quê: corrigir os pontos apontados na revisão e aplicar às M e G o que veio da #253 corrigida.
- Onde: `.github/issue-agent/open-pull-request.js`, `select-issues.js`, `decision-message.js`, `.github/workflows/issue-claude-agent.yml` e os testes `issue-claude-agent-*` e `issue-size-set-publish`.
- Dev: Dev Ops
- Depende de: T5 e o merge da #253 corrigida (459c2ea)
- Reaproveita: `findIssueBranch`, `isAllowedBranchName`, `neutralizeText`, o aviso de bloqueio em aberto e a ordem da fila da #253.
- Entregas:
  - Item 3, retomada sem a mudança aprovada é recusada: 5894105.
  - Item 4, marca do ponto publicado e aviso de especificação alterada: a8e85e5.
  - Item 6, sem segunda especificação para a mesma issue: c930a6e.
  - Item 8, mesmo critério e mesmos casos para revisor e qa: merge 459c2ea e teste a20fbea.
  - Item 9, uma só regra de nome de branch, com o motivo da recusa gravado: 914d635.
  - Item 10, rascunho com bloqueio em aberto na revisão: 07970b3.
  - Item 11, teste da credencial usada no envio da retomada, com e sem o token do aplicativo: 61cb029. Provado por mutação: com o token da automação, falha "o envio da retomada usa a credencial do token de envio do aplicativo". Gate com 1373 testes sem falhas.
  - Correção pedida pelo qa volta ao revisor antes de publicar: 30f7c9c.
  - Item 12, pergunta com linha em branco reconhecida como repetida: 929c221.
  - Item 13, testes do registro dos bloqueios liberados e do aviso dos 7 dias a partir do pacote: 5b4bf87.
  - Regras da #253 nas M, G e retomada: merge 459c2ea, menção neutralizada no pull request de especificação em 586a82b e testes em 5b4bf87.
  - D-07, bloqueio na issue e aprovação retirada quando a retomada mexe nas automações: d85a50f e 76ae2c6. Comentário próprio da retomada: fc5771a e 07cdd8e.
  - Na G, a frase de retomada fala em entregar a especificação: 76ae2c6.
  - Correção achada na junção: a cópia da automação não levava um script de que ela passou a depender, e o empacotamento falharia em toda execução: 3bca951. Teste que roda o empacotador a partir da cópia: 5db8636.
  - Segunda rodada, estado da issue no comentário da parada na retomada: 597fcb8.
  - Segunda rodada, aviso de revisão não confirmada no fim da retomada: 29a1d29.
  - Segunda rodada, bloqueio em aberto citado quando o texto do pull request não atualiza: e7b0c32.
  - Segunda rodada, teste de que a seleção lê as especificações da principal: 18802af.
  - Última rodada, pedido manual de issue com especificação sem aprovação: de77d34.
  - Última rodada, fim da retomada com o estado real do pull request, da aprovação e das pendências: 402c502.
  - Última rodada, estado do pull request da especificação também quando o trabalho do Jerry falha: 1b6f4b7.
  - Testes dos finais da retomada: 6511b05.
  - Rodada final, aprovada pelo usuário, sem prometer retomada quando o pull request ou a branch não permitem: ba56eb3.
  - Rodada final, caminho de saída conforme o estado da aprovação e teste da sequência completa: b0fba35.
  - Rodada final, dois testes pedidos pela prova por mutação: b909054.
  - Ajuste final dos avisos, com retirada que falha, branch apagada, pull requests duplicados e pacote ausente: 9ef862a.
- Atende: RN-06, RN-09, RN-13, RN-15, RN-21 a RN-36, CA-09, CA-13, CA-19, CA-21, CA-29 a CA-70
- Pronto quando: cada entrega tem teste e o gate passa.
- Teste: unitário e integração, com repositório local e API simulada.
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commits acima). Gate relatado pelo dev em 18802af: 1518 testes sem falhas, `npm run lint`, `node bin/ai-sync.js --check`, actionlint e a checagem da nota de mudança (`changeset status`) ok. Em 9ef862a, já com todas as rodadas: 1823 testes sem falhas e as mesmas checagens ok. Sem typecheck no projeto.

## Passos do dono

Nenhum é feito pelo dev. O pull request deve repetir esta lista em "Observações".

Antes do merge:

1. Concluir os passos do dono da #253 e criar, no mesmo roteiro das etiquetas de lá, "só especificação" e "especificação aprovada", com os nomes exatos. Sem elas, a classificação e o trabalho param com aviso, inclusive para PP e P.
2. Opcional, à escolha do usuário: a permissão "Contents: Read and write" do aplicativo do Jerry. Tudo funciona sem ela.
   - Sem a permissão (recomendado para começar): quando o Jerry continua uma M, o dono aprova as checagens com um clique no pull request, em "Approve workflows to run".
   - Com a permissão, aceita também na instalação: as checagens devem rodar sem esse clique.

Depois do merge:

3. Retirar a etiqueta de tamanho das issues abertas e deixar as rodadas diárias agirem, ou disparar a classificação à mão. São até 10 por rodada. Issue com responsável ou com pull request ligado não é classificada.
4. Acompanhar a primeira M, da especificação à entrega, e conferir os itens não verificados.

## Dúvidas

Só falta o usuário escolher a permissão opcional de D-05, que não impede o começo. As respostas abaixo são do team-lead, relatadas pelo dev, e ficam para o usuário conferir.

- D-01: Aceita. O dono pede ajuste editando a especificação ou comentando na issue antes de aprovar, e o Jerry não a refaz sozinho.
- D-02: Aceita com ajuste. A M só sai de rascunho com revisão e validação confirmadas, sem mudança de risco nem bloqueio em aberto (RN-13).
- D-03: Aceita. A retomada que falha retira "especificação aprovada", e o dono a põe de novo para tentar outra vez.
- D-04: Aceita. O pedido manual pode pegar M ou G antiga, começando pela especificação.
- D-05: Mudou. Não há disparo manual das checagens: a retomada é enviada pelo aplicativo, se ele tiver a permissão opcional, ou pela automação do GitHub, com um clique do dono para aprovar as checagens (CA-21). Dar ou não a permissão é decisão do usuário, ainda em aberto; o recomendado é começar sem ela.
- D-06: Aceita. Sem a confirmação do qa na M, o pull request sai marcado como "sem validação".
- D-07: Respondida pela orchestrator, para o usuário conferir. Sim: na retomada, a recusa por mexer nas automações do GitHub também põe "Bloqueio: segurança ou automação" na issue, com um comentário próprio da retomada, no modelo da D-12 da #253 (RN-32). A aprovação é retirada; com outros bloqueios, ela continua. Feito em d85a50f, 76ae2c6 e fc5771a.
