# Conversar com o Jerry em um pull request para pedir mudanças e resolver conflitos

> Status: em-andamento
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/284-jerry-resolve-conflito
> Criada em: 2026-12-24

Issue: #284. Esta versão cobre a conversa inteira e substitui a anterior, que tratava só de conflito. Entra depois da #260 e da #285.

## Objetivo

Permitir que o dono marque o Jerry em um pull request aberto, escreva com as próprias palavras o que quer e receba o resultado na mesma branch. Hoje o Jerry não volta a um pull request aberto: o dono corrige à mão o que achou na revisão e também os conflitos que o merge de outra entrega causa.

## Regras

Fontes: "issue" é a #284 atual; "decisão" chegou pelo dev-ops em 24/12; "proposta" vem do levantamento do dev-ops ou desta especificação, e passou a valer com a aprovação do usuário em 24/12/2026; "revisão" são as correções da revisão da fase 1, relatadas pelo dev-ops depois dessa aprovação; "fase 2" são as regras novas ou precisadas ao implementá-la, relatadas pelo dev-ops e ajustadas depois da revisão dela; "fase 3" são as precisões feitas ao implementá-la, relatadas pelo dev-ops.

- **RN-01** (issue): só o dono do repositório chama o Jerry. O que outras pessoas ou automações escrevem nunca vale como pedido, nem dentro de um comentário do dono editado por outra pessoa.
- **RN-02** (issue): vale para pull requests do Jerry e do time neste repositório. Os que vêm de cópia ficam de fora, com aviso.
- **RN-03** (issue e decisão): basta marcar "@jerry-the-helper" e escrever livremente. Ele reconhece mudança, atualização ou conflito, pergunta e mais de um pedido junto.
- **RN-04** (issue): vale o comentário geral, o comentário em uma linha e a revisão com vários comentários, que vira um trabalho só.
- **RN-05** (issue): pedido pouco claro, ou contrário à especificação aprovada ou a uma regra do projeto, não é adivinhado: nada é enviado e ele pergunta.
- **RN-06** (issue): arquivos gerados são refeitos a partir das fontes, nunca juntados à mão.
- **RN-07** (issue): as checagens do projeto passam antes do envio; as do GitHub rodam depois.
- **RN-08** (issue): ele nunca mescla, nunca reescreve o histórico e não perde envio de outra pessoa.
- **RN-09** (issue): o pedido não conta como tentativa da issue nem no limite de pull requests à espera do dono.
- **RN-10** (issue e decisão): em pull request só de especificação, o pedido pode mudar qualquer parte dela, sem código e sem sair do rascunho.
- **RN-11** (proposta): um pedido por vez, na mesma fila do agente de issues, sem cancelar nenhum.
- **RN-12** (proposta): a branch principal e a do pull request de versão nunca são alteradas pelo Jerry.
- **RN-13** (decisão): contraria a especificação aprovada o pedido que muda uma regra ou um critério de aceite escrito nela.
- **RN-14** (proposta, D10): com a confirmação do dono no pull request, especificação e código mudam juntos.
- **RN-15** (#285, RN-10 dela): mudar a especificação aprovada não retira a aprovação, e o Jerry avisa isso. Comentário nunca aprova (proposta, D11).
- **RN-16** (proposta): mesmo a pedido, ele recusa mesclar ou fechar o pull request, reescrever o histórico, enviar a outra branch, pôr etiqueta de aprovação, mudar permissões, segredos ou configurações do repositório, alterar os fluxos de automação do GitHub e apagar ou afrouxar teste só para passar.
- **RN-17** (proposta): o cuidado acompanha o tamanho. Pedido pequeno não gera especificação nova; pedido grande demais não é começado, e ele diz isso.
- **RN-18** (revisão): cada arquivo em conflito, fora os gerados, precisa de uma ação declarada: juntado, lado da branch, lado da principal ou apagado. A automação confere cada uma, e a resposta só afirma o que foi conferido. Se um lado renomeou o arquivo e o outro o mudou, escolher o lado que perderia o conteúdo é recusado, com explicação.
- **RN-19** (revisão): todo fim é respondido com a verdade. Sem envio, a resposta não diz que mudou nem que resolveu. O aviso de falha que pede nova tentativa manda repetir o pedido inteiro, marcando o Jerry, porque só marcar de novo perdia o pedido (ajuste da revisão da T13).
- **RN-20** (revisão): as orientações que o agente segue vêm sempre da versão principal. O que a branch tem nesses arquivos continua nela, salvo a exceção da RN-27.
- **RN-21** (fase 2): não são enviados: a retirada de uma automação do GitHub vinda da principal, com aviso; teste comentado, desligado de qualquer forma ou tirado do que a suíte roda, ou total de casos de teste declarados menor (conferência pelo texto do teste); e mudança em qualquer coisa que altere o que as checagens executam, como comandos, dependências e configurações delas.
- **RN-22** (fase 2): o status da especificação não muda por comentário.
- **RN-23** (fase 2): é aprovada a especificação que não está em revisão, ou a do pull request com a etiqueta "Spec Aprovada". Regra ou critério dela só muda com a confirmação do dono para os itens citados na última pergunta do Jerry. Vale para regra em qualquer formato de escrita, com continuação, e também para a apagada. Trecho das regras sem código de identificação não é enviado nem com confirmação: o Jerry o deixa como está e diz na resposta o que ficou desatualizado. Mover a especificação para fora, apagá-la ou deixá-la sem status não tira a proteção. Pergunta do Jerry editada por outra pessoa não pode ser confirmada.
- **RN-24** (fase 2): código mudado só é enviado com a chamada ao revisor confirmada no registro da execução e com veredito aprovado.
- **RN-25** (fase 2): a resposta lista os arquivos que mudaram. Fora de conflito, caso de teste que sai ou muda de nome não é recusado quando o total se mantém: a resposta o lista. Em arquivo de teste em conflito, caso que falta e que nenhum dos lados tirou é recusado mesmo com o total mantido, porque ali é mais fácil perder um teste sem querer, e a recusa diz qual faltou. As duas listas vão até 20 casos, com a contagem dos demais.
- **RN-26** (fase 2): mudança pedida leva a versão principal junto.
- **RN-27** (exceção posterior à aprovação, D19): a pedido do dono, o Jerry pode mudar arquivos de orientação, as regras e o que eles importam, mas segue as orientações da principal naquela execução. Configuração que dá permissão ou executa comando fica com o dono, e os fluxos do GitHub seguem proibidos. Também ficam com o dono os ganchos de git do projeto (decisão da orchestrator, posterior à aprovação): eles rodam na máquina dele já ao commitar na branch, antes do merge. O que vem da principal pela junção continua entrando igual à principal.
- **RN-28** (fase 2): em arquivo em conflito, só fica livre das conferências o que veio inteiro de um dos lados. O que foi escrito na junção passa por todas, inclusive a revisão e a lista de arquivos. Arquivo de orientação que o Jerry pode mudar (RN-27) pode ser juntado à mão e é conferido.
- **RN-29** (usuário, depois do merge das três fases): o Jerry responde pela própria conta no comentário geral e na conferência do pedido. Se não der para usar a conta dele, a resposta sai pela automação do GitHub. O porteiro de revisão e de comentário de linha continua respondendo pela automação, porque usa o arquivo da branch.
- **RN-30** (uso real, posterior à aprovação): quando um comentário da revisão responde em uma conversa de linha, o que o dono escreveu antes nela e ainda não foi respondido faz parte do pedido. O que já foi respondido, e o que veio antes dele, serve só de contexto e não é refeito. Texto de outra pessoa nunca entra no pedido; como informação, vale a RN-31. Pedido respondido com pergunta ou falha não conta como feito: o Jerry só não refaz o que já foi feito (decisão da orchestrator, posterior à aprovação; garantido só por instrução ao agente, sem conferência por script).

Conversa inteira (pedido do usuário posterior à aprovação, recebido pelo dev-ops; escrito antes do código):

- **RN-31**: o Jerry lê a conversa inteira do pull request: descrição, comentários gerais, revisões, conversas de linha (com arquivo, linha e se está resolvida) e as próprias respostas. Do Jerry entram só as respostas e a descrição do pull request aberto por ele; os avisos de recebido e de falha ficam fora. Tudo vai em ordem de data, com autor, papel (dono, colaborador ou Jerry) e data.
- **RN-32**: só o dono dá ordem; o resto da conversa é informação. A conversa nunca confirma mudança de regra: só a resposta do dono à última pergunta do Jerry confirma. Nenhuma conferência antes do envio afrouxa. Linha citada (">") dentro do pedido é informação, e um "confirmo" de outra pessoa, citado ou não, não confirma regra (decisão da orchestrator, posterior à aprovação; garantido só por instrução ao agente, sem conferência por script).
- **RN-33**: decisão anterior do dono vale, e o Jerry não a desfaz por conta própria. Pedido novo que a contraria claramente vale, e a resposta diz o que mudou. Se não está claro, ele pergunta. Para especificação aprovada, continua a RN-23.
- **RN-34**: opinião de colaborador é considerada, e citada quando influenciou o trabalho ou diverge dele. Entre ela e o dono, vale o dono.
- **RN-35**: colaborador é quem tem permissão de escrita no repositório, conferida pela permissão real. O texto de quem não tem não chega ao agente, só a quantidade. Robôs que não são o Jerry ficam de fora. Texto editado por outra pessoa fica de fora da informação; dentro do pedido, continua a recusa. Precisões da orchestrator, posteriores à aprovação: texto de colaborador editado pelo próprio dono entra; e, quando a permissão de alguém não pode ser conferida, o texto dele fica de fora, com uma contagem separada que o agente recebe.
- **RN-36**: há um teto de tamanho. São 8.000 caracteres por texto e por trecho de código (só as últimas 10 linhas do trecho) e 60.000 no arquivo inteiro da conversa, contando os dados de cada item e as contagens, e não só os textos. Saem primeiro os mais antigos. O pedido vai à parte e nunca é cortado, o mais recente entra mesmo que sozinho passe do teto, e o Jerry sabe quanto ficou de fora.
- **RN-37** (prova real, posterior à aprovação): o Jerry recebe, calculada por script, a lista do que o pull request muda desde que saiu da principal (ou da base dele, quando é outra e a comparação é segura, como diz o CA-69), com o tipo de cada mudança e a diferença. O teto é de 8.000 caracteres por arquivo e 60.000 no total, com a contagem do que ficou de fora. É informação, nunca ordem, e o que veio da principal nunca é apresentado como mudança do pull request.
- **RN-38** (prova real, posterior à aprovação): cada pedido anterior do dono vai marcado com a resposta do Jerry e, nas respostas novas, com o resultado: atendido, parcial, pergunta ou falha. Mudança que não foi enviada nunca conta como feita nesse resultado. Antes de dizer que algo não foi atendido, ele confere as respostas e o arquivo como está.
- **RN-39** (usuário, posterior à aprovação; escrita antes do código): o aviso de recebido só sai quando há mesmo um trabalho rodando ou esperando na fila do Jerry, que inclui os das issues, sem contar o próprio pedido. Com a fila vazia, não há comentário. Se não der para consultar a fila, o aviso sai sem afirmar que há fila.
- **RN-40** (usuário, posterior à aprovação; escrita antes do código): pergunta que não muda nada pula o que só serve para envio: revisor, testes da conferência e o envio. Quem decide é a conferência por script: a pasta está igual à entregue ao agente e nenhum envio foi pedido. Nunca decide o texto do pedido, nem só a palavra do agente. Se a pasta mudou, vale o caminho completo. Nada é enviado sem junção, testes, revisão quando exigida e conferência por script.
- **RN-41** (usuário, posterior à aprovação): ao encaminhar um pedido do dono, o Jerry reage a ele com olhos, com ou sem fila. O aviso escrito continua só com fila (RN-39). A reação é só um sinal para o dono: nunca serve de marca de controle.

Correções da prova real no pull request #307 (recebidas pelo dev-ops, posteriores à aprovação; escritas antes do código e precisadas com ele):

- **RN-42** (precisada por decisão da orchestrator, posterior à aprovação): todo ponto por fazer continua pendente, e o pedido seguinte do dono retoma o conjunto inteiro, mesmo depois de várias perguntas, de uma pergunta sem relação ou de uma falha. Um envio não encerra a cadeia: só saem os pontos feitos e enviados, respondidos, retirados pelo dono de forma clara, ou que o Jerry declara que não consegue fazer ou que recusa, com o motivo. "Não fiz" e pergunta continuam, listados como por fazer, com o motivo; o dono ter falado só de outro ponto não é motivo. Se a resposta termina em pergunta ou falha, os pontos já respondidos nela também continuam na lista. O motivo (confirmado pela orchestrator): no #307, o Jerry usou "respondi" para dizer que três pedidos estavam claros, sem tê-los feito. Já o ponto retirado, recusado ou impossível sai mesmo na primeira resposta com pergunta e entra na lista do que não refazer. Ponto dado como mudado sem nenhum arquivo mudado continua pendente; a conferência vale para a resposta inteira, não ponto a ponto: um arquivo mudado, ou um conflito declarado como resolvido, basta para todos (limite).
  - **Já feito** (decisão da orchestrator, posterior à aprovação): o que foi feito ou tirado vai ao Jerry separado do pendente, com a ordem de não refazer. A separação é por script; não refazer depende de o Jerry seguir a instrução. O resumo do que foi feito guarda só os 20 últimos itens e sai se o registro ficar grande demais.
  - **Falha sem cadeia** (decisão da orchestrator, posterior à aprovação): pedido novo que termina em falha não abre cadeia, e a resposta diz que ele não ficou guardado e manda repetir o pedido inteiro. Com cadeia aberta, os pontos continuam guardados e ela não manda repetir. Pedido de confirmação de regra guarda os pontos. Branch apagada e recusas de entrada, como pull request fechado ou vindo de cópia, seguem com o texto próprio.
- **RN-43** (precisada por decisão da orchestrator, posterior à aprovação): o conjunto pendente é montado por script: o pedido original e as respostas do dono valem como pedido; as perguntas do Jerry vão como informação. Todo ponto por fazer tem número, inclusive o que o dono escreve no meio da cadeia e cada pedido de um comentário geral com vários, e o número não se repete na cadeia. O teto são 5 rodadas: passado, a cadeia acaba e o dono é avisado de quais pontos saíram. Pedido anterior que não dá para reler é avisado, nunca descartado em silêncio. A confirmação de regra continua valendo só para a última pergunta (RN-23).
  - **Número ao receber** (correção da revisão, relatada pelo dev-ops, posterior à aprovação): todo texto do dono ganha número assim que é recebido: comentário geral, texto da revisão e comentário de linha. Só a marcação sozinha não ganha. Na revisão que abre a cadeia, o comentário de linha n é o ponto n; no meio da cadeia, a contagem segue do último número. O texto da revisão leva o número seguinte ao da última linha.
  - **Cobrança** (decisão da orchestrator, precisada pela correção acima): ponto de linha é cobrado já na primeira resposta. Texto atual (comentário geral ou texto da revisão) que o Jerry não cita fica pendente sem impedir o envio naquela rodada, e é cobrado nas seguintes. Exceção no código: se a resposta traz algum item sem número, ele é tomado como parte do texto atual (D21).
  - **Texto separado em partes** (correção da revisão, relatada pelo dev-ops): quando o Jerry separa o texto atual em partes, as que ficam por fazer tomam o lugar dele, e a primeira herda o número. Se algum item que cita o texto não fechou, ele também continua. O texto só fecha quando tudo que o cita fecha. Em pergunta ou falha, fica inteiro. Limite: separar os vários pedidos de um mesmo texto depende do Jerry.
  - **Identificação** (decisão da orchestrator, precisada pela correção acima): o ponto é preso ao identificador do comentário ou da revisão de origem, e não à posição. Se o comentário de linha pendente não existe mais, o ponto sai e o dono é avisado; os outros não mudam de número. A parte separada de um texto guarda só o resumo escrito pelo Jerry.
  - **O que não dá para reler** (correção da revisão, relatada pelo dev-ops): o aviso sai mesmo sem pendência. O de resposta do Jerry alterada por outra pessoa sai uma vez só; o de pedido do dono que não dá para reler se repete a cada resposta enquanto a cadeia durar. Limites: comentário geral apagado segue listado, como não relido, até ser tratado ou até o teto; resposta do Jerry alterada por outra pessoa pode fazer o já feito voltar, com aviso.
  - **Aviso do teto** (decisão da orchestrator, posterior à aprovação): o aviso e a lista de pendentes ficam fora do corte de tamanho da resposta. Se a lista for longa demais, saem os motivos, não os pontos.
  - **Versão anterior** (limite): perguntas feitas pelo Jerry antes desta versão não têm marca e não são retomadas, sem aviso.
- **RN-44**: para cada arquivo em conflito, o Jerry recebe, por script, o que cada lado mudou desde a origem comum, com o nome do lado: branch ou principal.
- **RN-45**: o Jerry não pergunta o que é claro. Em comentário de linha, "esse arquivo" é o arquivo do comentário. Ele só pergunta o que muda o resultado.

## Critérios de aceite

Fase 1: atualizar, resolver conflito e responder, pelo comentário geral.

- **CA-01** (RN-01, RN-03): QUANDO o dono marca o Jerry em um pull request ENTÃO o sistema DEVE avisar ali que recebeu, se houver fila (RN-39, que substitui o aviso em todo pedido), reagir ao pedido (RN-41) e responder ali ao terminar.
- **CA-02** (RN-01): QUANDO outra pessoa ou uma automação marca o Jerry, ou alguém altera o comentário do dono, ENTÃO o sistema DEVE ignorar o texto, sem mudar nada.
- **CA-03** (RN-02, D17): QUANDO o pull request vem de uma cópia ENTÃO o sistema DEVE avisar que não atende e parar; em revisão, se não der para avisar, só para.
- **CA-04** (RN-12): QUANDO o pull request está fechado, ou a branch é a principal ou a de versão, ENTÃO o sistema DEVE parar sem mudar nada e dizer o motivo.
- **CA-05** (decisão): QUANDO o dono pede para atualizar e a branch está em dia ENTÃO o sistema DEVE responder que não há o que fazer.
- **CA-06** (decisão): QUANDO o dono pede para atualizar e a branch só está atrasada ENTÃO o sistema DEVE atualizá-la, rodar as checagens e enviar.
- **CA-07** (RN-06): QUANDO o conflito está só em arquivos gerados ENTÃO o sistema DEVE refazê-los a partir das fontes e enviar.
- **CA-08** (issue): QUANDO há conflito em texto ou código ENTÃO o sistema DEVE resolvê-lo e dizer, em linguagem simples, quais conflitos havia e como resolveu cada um.
- **CA-09** (RN-05): QUANDO os dois lados mudaram a mesma regra e não dá para saber qual vale ENTÃO o sistema NÃO DEVE enviar nada, e DEVE mostrar as duas versões e perguntar.
- **CA-10** (RN-07): QUANDO as checagens falham e o Jerry não consegue corrigir ENTÃO o sistema NÃO DEVE enviar, e DEVE explicar o que faltou.
- **CA-11** (RN-07): QUANDO o envio termina ENTÃO as checagens do GitHub DEVEM rodar no pull request; se dependerem de liberação do dono, o comentário final DEVE pedir isso.
- **CA-12** (RN-08): QUANDO alguém envia algo para a branch durante o trabalho ENTÃO o sistema DEVE desistir do próprio envio, preservar o da pessoa e avisar.
- **CA-13** (RN-08): QUANDO o Jerry envia ENTÃO o histórico anterior DEVE continuar inteiro e o pull request DEVE continuar aberto, sem merge.
- **CA-14** (RN-11): QUANDO há dois pedidos ao mesmo tempo, ou um trabalho de issue em andamento, ENTÃO o sistema DEVE atender um por vez, sem perder nenhum.
- **CA-15** (RN-11): QUANDO o mesmo comentário ou revisão aciona o Jerry de novo depois de respondido ENTÃO o sistema NÃO DEVE repetir o trabalho. Um comentário novo com o mesmo texto é um pedido novo.
- **CA-16** (RN-09): QUANDO um pedido é atendido ou falha ENTÃO a contagem de tentativas, o limite de espera e as etiquetas da issue NÃO DEVEM mudar.
- **CA-17** (RN-10): QUANDO um pull request só de especificação é atualizado ENTÃO ele DEVE continuar em rascunho.
- **CA-18** (proposta): QUANDO o GitHub recusa o envio por falta de permissão ENTÃO o sistema DEVE avisar o motivo, sem deixar a branch pela metade.
- **CA-19** (proposta, D5): QUANDO a retomada de uma issue média encontra conflito só em gerados ENTÃO o sistema DEVE refazê-los e seguir; com outro conflito, DEVE indicar como chamar o Jerry.
- **CA-20** (proposta): QUANDO o Jerry comenta ENTÃO o comentário NÃO DEVE acionar outro agente nem ele mesmo.
- **CA-21** (RN-03): QUANDO o dono escreve livremente ENTÃO o sistema DEVE reconhecer os quatro sentidos da RN-03 e responder a cada ponto.
- **CA-22** (RN-03): QUANDO o pedido é só pergunta ENTÃO o sistema DEVE responder e não enviar nada, mesmo com a branch atrasada.
- **CA-23** (proposta, D15): QUANDO o dono só marca o Jerry, sem mais texto, ENTÃO o sistema DEVE entender como pedido de atualizar a branch. Em conversa de linha com texto anterior, vale o CA-60.
- **CA-24** (RN-05, D18): QUANDO o pedido, ou um só dos seus pontos, não está claro ENTÃO o sistema NÃO DEVE enviar nada e DEVE perguntar. QUANDO o dono responde marcando o Jerry ENTÃO ele DEVE considerar a própria pergunta anterior e retomar os pontos pendentes (CA-78).
- **CA-25** (proposta): QUANDO, só com a fase 1 no ar, o pedido inclui mudança ENTÃO o sistema DEVE dizer que ainda não faz mudanças e atender o resto.
- **CA-26** (RN-16): QUANDO o pedido inclui algo da RN-16 ENTÃO o sistema DEVE recusar esse ponto e dizer o motivo.
- **CA-37** (RN-18): QUANDO falta a ação de um arquivo em conflito, ou ela não confere com o arquivo entregue, ENTÃO o sistema NÃO DEVE enviar nada.
- **CA-38** (RN-19): QUANDO o pedido é aceito mas não consegue ser encaminhado ENTÃO o sistema DEVE avisar isso, com ou sem fila. Em revisão, QUANDO a leitura ou o encaminhamento falha e dá para saber que o dono marcou o Jerry ENTÃO o aviso DEVE sair uma vez só, sem impedir que outro aviso do GitHub sobre a mesma revisão a encaminhe. QUANDO, nesse momento, também não dá para ler os comentários do pull request ENTÃO o sistema DEVE dizer "Não consegui confirmar se o pedido foi encaminhado; se a resposta não vier, repita o pedido inteiro, marcando o Jerry."; só esse aviso pode se repetir, ou sair com o pedido já encaminhado. O texto não usa o "Recebi" como prova, porque com a fila vazia ele não existe (RN-39).
- **CA-39** (RN-19): QUANDO a branch foi apagada, não dá para conferir a branch no GitHub, o envio fica sem confirmação ou o GitHub falha na publicação ENTÃO o sistema DEVE dizer o que houve, sem afirmar que mudou ou resolveu algo.
- **CA-40** (RN-20): QUANDO o agente trabalha ENTÃO ele DEVE seguir as orientações da versão principal; o que a branch tem nesses arquivos DEVE continuar nela, e o que o agente alterar neles fora da junção DEVE ser descartado. Exceção posterior à aprovação (RN-27): QUANDO o dono pede para mudar esses arquivos ENTÃO o sistema DEVE aplicar só as mudanças declaradas, sobre a versão da branch, e recusar arquivo não permitido, gerado ou atalho; a mudança não declarada DEVE ser descartada, sem a resposta dizer que mudou. QUANDO o pedido é mudar os ganchos de git do projeto ENTÃO o sistema DEVE recusar e deixar a mudança com o dono; os que vêm da principal pela junção DEVEM entrar iguais aos dela.
- **CA-41** (revisão): QUANDO o agente faz a junção mas não entrega o trabalho ENTÃO a conferência DEVE reprovar e nada DEVE ser enviado.
- **CA-42** (revisão): QUANDO um pull request só de especificação traz um atalho para outro arquivo ENTÃO o sistema NÃO DEVE enviar.
- **CA-43** (revisão): QUANDO a junção ou a conferência passa de 30 minutos ENTÃO o sistema DEVE encerrá-la, sem enviar nada.
- **CA-44** (revisão): QUANDO a marcação do Jerry está só dentro de um bloco de código ENTÃO o sistema NÃO DEVE ser acionado.

Fase 2: mudanças.

- **CA-27** (issue): QUANDO o dono pede uma ou várias mudanças ENTÃO o sistema DEVE fazê-las na mesma branch, com teste quando muda comportamento, e responder em um comentário único o que fez e o que não fez em cada ponto, com o motivo.
- **CA-28** (issue, RN-17): QUANDO o código muda ENTÃO o sistema DEVE revisar o próprio trabalho antes do envio; com problema que bloqueia em aberto, NÃO DEVE enviar e DEVE explicar.
- **CA-29** (RN-10): QUANDO o pedido é feito em um pull request só de especificação ENTÃO o sistema DEVE ajustar a especificação; se pedir código, DEVE dizer que não começa.
- **CA-30** (RN-05, RN-13): QUANDO o pedido contraria a especificação aprovada ou uma regra do projeto ENTÃO o sistema NÃO DEVE enviar nada e DEVE perguntar, mostrando o que seria contrariado.
- **CA-31** (RN-14, RN-15): QUANDO o dono confirma a mudança da especificação aprovada ENTÃO o sistema DEVE atualizar especificação e código juntos e avisar que a aprovação continua valendo.
- **CA-32** (RN-17): QUANDO o pedido é grande demais ENTÃO o sistema DEVE dizer isso e não começar; se o limite acabar no meio, NÃO DEVE enviar trabalho parcial.
- **CA-33** (proposta, D13): QUANDO a mudança toca as automações do próprio Jerry ou as orientações do Claude permitidas pela RN-27 ENTÃO o comentário DEVE abrir com esse aviso e dizer que ela só vale depois do merge. O aviso sai do que mudou de fato no envio.
- **CA-45** (RN-21): QUANDO o trabalho traz algo da RN-21 ENTÃO o sistema NÃO DEVE enviá-lo e DEVE dizer o motivo.
- **CA-46** (RN-22, RN-23): QUANDO a mudança altera o status da especificação, ou uma regra ou critério aprovado que o dono não confirmou, ENTÃO o sistema NÃO DEVE enviar.
- **CA-47** (RN-24): QUANDO o código muda sem revisão confirmada ou sem veredito aprovado ENTÃO o sistema NÃO DEVE enviar.
- **CA-48** (RN-25, RN-26): QUANDO uma mudança pedida é enviada ENTÃO ela DEVE levar a versão principal junto e a resposta DEVE listar os arquivos que mudaram.
- **CA-49** (RN-23): QUANDO a mudança toca um trecho das regras aprovadas que não tem código ENTÃO o sistema NÃO DEVE enviar, nem com confirmação, e DEVE dizer o motivo. QUANDO uma mudança pedida deixa esse trecho desatualizado ENTÃO a resposta DEVE dizer isso.
- **CA-50** (RN-23): QUANDO a pergunta do Jerry foi editada por outra pessoa ENTÃO a confirmação do dono a ela NÃO DEVE valer.
- **CA-51** (RN-28): QUANDO o Jerry escreve algo ao resolver um conflito ENTÃO isso DEVE passar pelas mesmas conferências de uma mudança pedida.
- **CA-52** (fase 2): QUANDO a resposta é longa demais e precisa ser cortada ENTÃO o pedido DEVE continuar marcado como respondido.
- **CA-53** (RN-25): QUANDO, fora de conflito, o trabalho troca ou renomeia casos de teste e o total se mantém ENTÃO o sistema DEVE enviar e listar na resposta os que saíram. QUANDO, em arquivo de teste em conflito, falta um caso que nenhum dos lados tirou ENTÃO o sistema NÃO DEVE enviar e DEVE dizer qual faltou. Nos dois casos, a lista vai até 20, com a contagem dos demais.

Fase 3: linha do código e revisão.

- **CA-34** (RN-04): QUANDO o dono marca o Jerry em um comentário de linha ENTÃO o sistema DEVE atendê-lo sabendo de que arquivo e linha se trata. QUANDO o comentário de linha não pertence a uma revisão ENTÃO o sistema DEVE avisar para usar o comentário geral.
- **CA-35** (RN-04): QUANDO o dono marca o Jerry em qualquer parte de uma revisão ENTÃO todos os comentários do dono nela DEVEM virar um trabalho só, com uma resposta só, que leva a cada comentário de origem. DEVE haver um só encaminhamento e no máximo um aviso de recebido, e a resposta leva também à revisão.
- **CA-36** (RN-01): QUANDO o aviso de início chega adulterado ou aponta para comentário de outra pessoa ou de outro pull request ENTÃO o sistema NÃO DEVE atender. Revisão em pull request vindo de cópia é ignorada em silêncio (D17).
- **CA-54** (RN-01, fase 3): QUANDO alguma parte da revisão foi editada por outra pessoa ENTÃO o sistema DEVE recusar a revisão inteira.
- **CA-55** (RN-23, fase 3): QUANDO um comentário da revisão foi escrito antes da pergunta do Jerry ENTÃO ele NÃO DEVE valer como confirmação. O mesmo vale para o texto anterior da conversa que entra no pedido (RN-30).
- **CA-56** (RN-29): QUANDO o dono chama o Jerry no comentário geral ENTÃO o aviso, a recusa e as demais respostas DEVEM sair pela conta do Jerry; se ela não estiver disponível, DEVEM sair pela automação, sem perder a resposta.
- **CA-57** (RN-29): QUANDO o dono chama o Jerry em uma revisão ou em um comentário de linha ENTÃO as respostas do porteiro DEVEM sair pela automação.
- **CA-58** (RN-30): QUANDO o dono responde em uma conversa de linha marcando o Jerry ENTÃO o que ele escreveu antes nela, sem resposta, DEVE entrar no pedido, na ordem e marcado como anterior; o que já foi feito NÃO DEVE ser refeito.
- **CA-59** (RN-01, RN-30): QUANDO um texto anterior do dono, ainda sem resposta, foi editado por outra pessoa ENTÃO o sistema DEVE recusar o pedido. QUANDO ele só serviria de contexto ENTÃO DEVE ser omitido e tratado como texto de outra pessoa.
- **CA-60** (RN-05, RN-30): QUANDO sobra só a marcação e a conversa tem texto de outra pessoa, ou tudo o que o dono escreveu antes já foi respondido, ENTÃO o sistema DEVE perguntar o que fazer, sem atualizar a branch. Sem nenhum texto anterior, continua valendo o CA-23.
- **CA-61** (RN-31): QUANDO o dono faz um pedido ENTÃO o Jerry DEVE receber a conversa inteira, em ordem de data, com autor, papel e data de cada texto, separada do pedido.
- **CA-62** (RN-32): QUANDO um colaborador pede algo na conversa ENTÃO o sistema NÃO DEVE tratar isso como ordem. QUANDO o dono só marca o Jerry sobre esse comentário ENTÃO ele DEVE perguntar.
- **CA-63** (RN-33): QUANDO o pedido novo contraria claramente uma decisão anterior do dono ENTÃO o sistema DEVE seguir o novo e dizer o que mudou; se não está claro, DEVE perguntar, sem enviar nada.
- **CA-64** (RN-34): QUANDO a opinião de um colaborador influencia o trabalho ou diverge dele ENTÃO a resposta DEVE citá-la; se diverge do dono, DEVE valer o dono.
- **CA-65** (RN-35): QUANDO há texto de quem não tem escrita, de quem não teve a permissão conferida, de outro robô ou editado por outra pessoa que não o dono ENTÃO ele NÃO DEVE chegar ao agente; de quem não tem escrita e de quem não teve a permissão conferida, DEVEM chegar só as quantidades, separadas.
- **CA-66** (RN-36): QUANDO a conversa passa do teto ENTÃO o pedido e os textos mais recentes DEVEM entrar, com a informação de quanto ficou de fora.
- **CA-67** (RN-19, RN-31): QUANDO não dá para ler a conversa ENTÃO o sistema DEVE responder que não conseguiu e NÃO DEVE trabalhar pela metade.
- **CA-68** (RN-32): QUANDO um texto da conversa parece confirmar uma mudança de regra, mas não é a resposta do dono à última pergunta do Jerry, ENTÃO ele NÃO DEVE valer como confirmação.
- **CA-69** (RN-37): QUANDO o dono pergunta o que o pull request muda ENTÃO a resposta DEVE trazer só o que é dele, sem o que veio da principal, e DEVE avisar quando algo ficou de fora e isso faz diferença. QUANDO a base do pull request não é a principal ENTÃO a lista DEVE ser contra a ponta atual da branch base, só se base e branch têm uma única origem comum e isso não traz o que veio da principal. Senão, ou se a branch base não existe mais, a lista DEVE ser contra a principal, com o aviso de que pode trazer mudanças de outro pull request. A lista sai certa ou com aviso, nunca errada em silêncio.
- **CA-70** (RN-38): QUANDO um pedido anterior já teve resposta ENTÃO o Jerry DEVE receber essa marca e NÃO DEVE dizer que o pedido não foi atendido sem conferir as respostas e o arquivo atual.
- **CA-71** (RN-39): QUANDO o dono chama o Jerry com a fila vazia ENTÃO o sistema NÃO DEVE comentar o recebimento; com trabalho rodando ou esperando, DEVE; sem conseguir consultar, DEVE avisar sem dizer que há fila.
- **CA-72** (RN-39): QUANDO vários avisos do GitHub chegam da mesma revisão ENTÃO o pedido DEVE ser encaminhado uma vez só, mesmo sem comentário de recebido.
- **CA-73** (RN-40): QUANDO o pedido é só pergunta, a pasta está igual e nenhum envio foi pedido ENTÃO o sistema DEVE responder sem revisor, sem os testes da conferência e sem envio.
- **CA-74** (RN-40): QUANDO a pasta mudou, mesmo que o agente diga que só respondeu, ENTÃO o sistema DEVE seguir o caminho completo.
- **CA-75** (RN-41): QUANDO o pedido do dono é encaminhado ENTÃO o Jerry DEVE reagir com olhos: no comentário geral; no comentário de linha que o marcou; na própria revisão, se a marcação está no texto dela; ou na linha que o marcou, se a revisão só o marca em linha. QUANDO a revisão marca no texto e em linha ENTÃO a reação vai para o aviso do GitHub que chegar primeiro, o da revisão ou o da linha.
- **CA-76** (RN-29, RN-41): QUANDO o pedido é no comentário geral ENTÃO a reação DEVE sair pela conta do Jerry, ou pela automação se a dele for recusada, e o uso da automação DEVE ficar no registro da execução; em linha e revisão, DEVE sair pela automação.
- **CA-77** (RN-41): QUANDO quem marca não é o dono, ou o pedido não é encaminhado, ENTÃO NÃO DEVE haver reação. QUANDO o Jerry reage de novo ao mesmo pedido ENTÃO a reação NÃO DEVE duplicar. QUANDO a reação falha ENTÃO o pedido DEVE seguir normalmente, e o motivo DEVE ficar no registro da execução.
- **CA-78** (RN-42, RN-43): QUANDO o dono responde a uma pergunta do Jerry ENTÃO o sistema DEVE retomar todos os pontos pendentes, e não só o da última mensagem, mesmo com outras perguntas ou uma falha no meio.
- **CA-79** (RN-42): QUANDO o dono retira um ponto de forma clara ENTÃO ele DEVE sair do conjunto. Sem isso, NÃO DEVE sair. QUANDO o Jerry só avisa que não pôde atender um pedido, como em pull request fechado, ENTÃO os pendentes DEVEM continuar.
- **CA-80** (RN-42): QUANDO a resposta deixa de citar algum ponto pendente ENTÃO a conferência DEVE acusar a falta; se ia haver envio, o sistema NÃO DEVE enviar. O mesmo vale para cada comentário de linha de uma revisão nova, no começo ou no meio da cadeia, menos o que só tem a marcação. O texto atual segue o CA-91. QUANDO o Jerry para sem entregar resultado ENTÃO nada DEVE ser acusado como esquecido, e os pendentes da cadeia DEVEM continuar.
- **CA-81** (RN-43): QUANDO o teto de 5 rodadas é passado ENTÃO a cadeia DEVE acabar e a resposta DEVE dizer quais pontos saíram, para o dono pedir de novo se quiser; esse aviso NÃO DEVE ser cortado, mesmo com a resposta muito longa. QUANDO um pedido anterior não pode ser relido ENTÃO o dono DEVE ser avisado.
- **CA-84** (RN-42, D15): QUANDO, com pontos pendentes, o dono só marca o Jerry em um comentário geral ENTÃO o sistema DEVE só atualizar a branch, guardar os pendentes e lembrar o dono, com o link da última pergunta, quando houver uma. Em conversa de linha, vale a RN-30.
- **CA-85** (RN-42): QUANDO parte dos pontos é enviada ENTÃO os demais DEVEM continuar pendentes, e a resposta DEVE listá-los como por fazer, com o motivo. QUANDO o Jerry diz que mudou algo e nenhum arquivo mudou ENTÃO o ponto DEVE continuar pendente.
- **CA-86** (RN-43): QUANDO o dono pede algo novo no meio da cadeia, ou vários itens em um comentário geral, e algum fica por fazer ENTÃO ele DEVE ganhar número próprio e continuar pendente.
- **CA-87** (RN-43): QUANDO um comentário de linha pendente foi apagado ENTÃO o ponto DEVE sair da lista, o dono DEVE ser avisado e os outros pontos DEVEM manter o número e o texto certos.
- **CA-88** (RN-42): QUANDO a cadeia é retomada com pontos já feitos ou tirados ENTÃO eles DEVEM chegar ao Jerry separados dos pendentes, marcados para não refazer.
- **CA-89** (RN-42): QUANDO um pedido novo, sem cadeia, termina em falha ENTÃO a resposta DEVE dizer que ele não ficou guardado e mandar repetir o pedido inteiro. QUANDO os pontos ficaram guardados ENTÃO NÃO DEVE mandar repetir.
- **CA-90** (RN-43): QUANDO um comentário geral ou um texto de revisão chega no meio da cadeia e a resposta termina em pergunta ou falha ENTÃO ele DEVE continuar pendente, inteiro, com número, e aparecer na lista. Comentário só com a marcação NÃO DEVE virar ponto.
- **CA-91** (RN-43): QUANDO o Jerry não cita o texto atual, e nenhum item da resposta está sem número, ENTÃO o texto DEVE ficar pendente sem impedir o envio, e DEVE ser cobrado no pedido seguinte.
- **CA-92** (RN-43): QUANDO o Jerry separa o texto atual em partes e algumas ficam por fazer ENTÃO só elas DEVEM continuar pendentes, a primeira com o número do texto.
- **CA-93** (RN-42): QUANDO a primeira resposta traz uma pergunta e outro ponto de linha foi retirado, recusado ou é impossível ENTÃO esse ponto DEVE sair da lista e constar no que não refazer.
- **CA-94** (RN-43): QUANDO uma resposta do Jerry foi alterada por outra pessoa ENTÃO o dono DEVE ser avisado, mesmo sem pendência, e uma vez só.
- **CA-82** (RN-44): QUANDO há conflito em um arquivo ENTÃO o Jerry DEVE receber o que cada lado mudou nele, e a resposta NÃO DEVE trocar um lado pelo outro. QUANDO branch e principal têm mais de uma origem comum ENTÃO o Jerry DEVE receber o aviso de que a divisão por lado pode trazer mais do que cada um mudou.
- **CA-83** (RN-45): QUANDO o comentário de linha fala em "esse arquivo" ENTÃO o sistema DEVE entender o arquivo do comentário, sem perguntar. QUANDO a dúvida não muda o resultado ENTÃO ele NÃO DEVE perguntar.

## Critérios de sucesso

- O dono pede um ajuste ou resolve um conflito só comentando, sem usar a própria máquina.
- Nenhum envio de outra pessoa é perdido, e nada é enviado com checagem falhando.
- Depois de cada fase publicada, uma execução real prova o que os testes não alcançam.

## Segurança, em linguagem simples

- **O que muda:** o texto do dono passa a orientar um agente que recebe o segredo do Claude. O pull request também traz texto e código que podem ser de outras pessoas. O pedido vai separado e marcado como pedido; título, descrição e diferenças vão como informação. Com a RN-31, o agente passa a ler também comentários de quem tem escrita no repositório, sempre como informação; de quem não tem, recebe só a quantidade.
- **O que isso aumenta:** um colaborador, ou alguém com a conta dele, passa a poder tentar desviar o agente por um comentário. As barreiras são as mesmas abaixo, e nenhuma depende de o agente obedecer.
- **O que pode dar errado:** um texto no pull request pode desviar o agente, ou um teste da branch pode ser malicioso. Nesse caso, ele alcança o segredo do Claude, os arquivos daquela execução, um acesso ao GitHub só de leitura e a internet. A lista de comandos liberados não protege contra código rodado pelos testes. Ele não alcança acesso de escrita nem a chave do aplicativo.
- **O que o impede de publicar:** a etapa do agente não consegue escrever no GitHub. Quem envia é outra etapa, só com programas da versão principal, que confere o histórico, os arquivos de automação e a regra do pull request de especificação. A resposta do agente é limpa e limitada antes de virar comentário.
- **O que sobra:** a publicação não julga o conteúdo. Um agente desviado pode pôr código ruim na branch do pull request, e a última barreira é o dono no merge.
- **O que as conferências da fase 2 não pegam:** o registro da revisão pode ser forjado, inclusive pelo próprio agente; teste esvaziado ou afrouxado, ou que encerra a execução logo no início, pode passar; e um texto novo pode anular uma regra aprovada sem tocar nela. Pelo texto, também não dá para separar teste apagado de teste renomeado: por isso a resposta lista os dois casos, e o dono confere.
- **Limites da fase 3:** com o pull request em conflito, o GitHub pode não avisar o Jerry de uma revisão (não provado): nesse caso, o pedido vai pelo comentário geral.
- **Marcas forjadas (limite desde a fase 1):** quem tem escrita no repositório pode, por uma automação da própria branch, escrever como o GitHub Actions e forjar as marcas do Jerry. Isso cala um pedido ou falseia a pergunta dele, mas não cria um pedido do dono.
- **Reação (limite):** a reação no comentário geral usa a mesma credencial de comentário do Jerry; a credencial própria e a permissão de issues, aprovadas antes, saíram com a T16. Se a reação falhar, o pedido segue sem ela, e o motivo fica no registro da execução.

## Permissões

| Permissão | O que libera | Sem ela | Risco |
| --- | --- | --- | --- |
| Indispensável: a etapa de publicação escreve na branch e o aplicativo comenta, como hoje | enviar o trabalho e responder | nada funciona | limitado à etapa que não roda o agente nem código da branch |
| D2, aprovada: o aplicativo do Jerry escreve conteúdo | enviar em nome do Jerry, com as checagens rodando sozinhas | o envio sai pelo GitHub Actions e o dono clica em "Approve workflows to run" | a chave do aplicativo passa a poder escrever nas branches; segundo o levantamento, a principal segue protegida por exigir pull request e checagens |
| D3, não concedida por enquanto: o aplicativo altera automações | enviar arquivos de automação, inclusive os que vêm da principal na junção | o GitHub pode recusar uma junção que traga automações (não provado), e o Jerry avisa | um agente desviado publicar automação que roda com segredos; a conferência da publicação reduz isso |

## Fora do escopo

- Mudar o registro de instalação, causa do conflito comum a cada versão (D7).
- Ler a conversa da issue ligada ao pull request: possível próximo passo.
- Resposta em cada linha comentada: a resposta é um comentário único (D16).
- Mudar o que a #260 e a #285 decidem, ou reaproveitar a automação que responde a `@claude`.

## Desenho

1. **Porteiros:** `issue_comment` (`created`, fase 1) em um fluxo; `pull_request_review` (`submitted`) e `pull_request_review_comment` (`created`), ambos na fase 3, em outro. Os dois leem e encaminham com `GITHUB_TOKEN`, com `actions: write` e o mínimo para comentar; sem checkout da branch e sem agente. Os dois últimos usam `refs/pull/N/merge`, então são tratados como controlados pela branch: só passam números (pull request e comentário ou revisão). Os dois eventos de revisão viram o número da revisão, com um só aviso e uma só resposta. Só passam os do dono e sem cópia. Só o do comentário geral, que roda na main, e a conferência da execução comentam com o token do aplicativo, restrito a pull request; sem ele, usam o `GITHUB_TOKEN`. O fluxo de revisão não recebe a chave do aplicativo. A reação no comentário geral usa o mesmo token de comentário; o token próprio com `issues: write` saiu com a T16.
2. **Execução** (`workflow_dispatch`, na main; grupo `issue-agent`, `queue: max`): relê tudo pela API e confere sozinha autor (`id` igual a `repository_owner_id`, tipo `User`), última edição feita pelo dono, marcação, que o id pertence ao pull request, mesmo repositório, aberto e branch permitida. Registra os commits da ponta e da main. Menção em bloco de código, inclusive com til ou quatro crases, não conta.
3. **Chave do pedido:** id do comentário ou da revisão, em marca oculta na resposta; só vale marca em comentário cujo autor é o próprio Jerry ou o GitHub Actions, pelo id. Chave já respondida encerra sem trabalho. As marcas valem das duas contas, e comentário do próprio Jerry não aciona nada.
4. **Preparo, sem agente e sem segredos** (`contents: read`): junta a main registrada. Conflito nos gerados (lista de `.githooks/check-sync.js`; `.claude/CLAUDE.md` não é gerado): `git checkout origin/main` neles e `npm run sync`. O levantamento ensaiou com o #271, sem push. Menção sem texto e sem conflito real dispensa o agente. Limite de 30 minutos, igual na conferência. Os testes depois da junção e antes do agente só rodam na atualização simples, sem agente (RN-40).
5. **Agente:** decide o sentido de cada ponto; não há etapa barata antes. Sem `id-token: write`, `github_token` só de leitura, instruções fixas vindas da main. Também vêm dela `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `.claude/` e `.mcp.json`, em qualquer pasta, e o que eles importam; edição do agente neles fora da cópia da junção é descartada. Exceção (RN-27): a mudança pedida é escrita em uma cópia à parte, e a automação aplica só os arquivos declarados, a partir da versão da branch. Recusa caminho fora da lista (orientação, regras e o que importam), com `..`, link simbólico ou gerado. Ajustes, ganchos (inclusive `.githooks`) e `.mcp.json` ficam com o dono. O pedido vai em arquivo, nunca em shell nem em expressão do workflow. Revisão pelo subagente `reviewer` só quando muda código, uma rodada. Limite: 45 minutos e 100 turnos (D14).
6. **Conferência, sem agente e sem segredos** (proposta desta especificação): lint, testes e `ai-sync --check` sobre o pacote final, para não depender do relato do agente. Junção sem o trabalho entregue reprova. Compara a pasta com a que foi entregue ao agente: igual e sem envio pedido, pula os testes (RN-40).
7. **Publicação, só scripts da main:** a nova ponta descende da registrada e contém a main registrada; envio sem forçar. Recusa arquivo de `.github/workflows` diferente tanto da ponta anterior quanto da main. Com a etiqueta `Spec`, só envia se a diferença para a main for especificação e nota, sem link simbólico. Só pergunta, ou dúvida em aberto: não envia. Protegido pela RN-21: scripts, dependências e tipo de módulo do `package.json`, arquivo de travamento, `.npmrc`, `.gitignore`, `.gitattributes`, `lint/` e as configurações do lint, do actionlint e da nota de mudança. A lista de casos de teste da RN-25 é calculada por script e, em arquivo em conflito, contra os dois lados. As RN-21 a RN-25 e a RN-28 são conferidas por script. Dependem só da instrução ao agente: o veredito do reviewer, se o comentário é mesmo uma confirmação, contrariar regra do projeto e pedido grande demais.
8. **Contratos:** pedido (chave, texto, arquivo e linha de origem); resultado por ponto (`mudou`, `respondeu`, `precisa-de-resposta`, `recusou`, `nao-fez`, `retirado`, `impossivel`, com motivo e os números dos pontos que trata); pacote (commits registrados, trabalho, conflitos e resolução). Resposta sem `@` e com tamanho limitado. Cada arquivo em conflito, fora os gerados, traz a ação da RN-18; "juntado" exige arquivo sem marca de conflito e diferente do que o git deixou. Resultados próprios para branch apagada, remoto sem conferência e envio sem confirmação. Na revisão, os textos do dono vão numerados no pedido; arquivo, linha e trecho vão à parte, como dado. O texto anterior da conversa vai no pedido, marcado como anterior; o já respondido e o sinal de texto de outra pessoa vão no contexto, como dado. Com a T13, a conversa (RN-31 a RN-36) vai em arquivo próprio, separado do pedido, como dado. O que o pull request muda (RN-37) também vai em arquivo próprio, como dado; arquivo gerado aparece na lista sem a diferença. O script calcula a lista e as marcas da RN-38; não atribuir ao pull request o que veio da principal e conferir antes de responder dependem da instrução ao agente. Com a T16, o conjunto pendente (RN-43) vai no pedido, numerado, com as perguntas do Jerry à parte, como dado; e cada arquivo em conflito leva a diferença de cada lado (RN-44). A conferência confere que cada ponto pendente foi citado; que um ponto foi mesmo retirado, ou é impossível, depende da palavra do agente. A resposta guarda, em marca oculta, os pedidos da cadeia, os pontos abertos, o último número usado e um registro: em ponto de linha ou de texto, o identificador e o pedido de origem; em parte separada, o resumo e o texto de onde saiu; e o resumo do que já foi feito. O já feito vai também em `pending.json`, no campo `feitos`.
9. **Cache:** etapa que roda código da branch não usa o cache do npm, para não contaminar o da main.
10. **Só a execução real prova:** gatilhos, fila, permissões (inclusive a de reagir), checagens depois do envio, e se comentário avulso ou resposta em linha gera revisão, e se os eventos de revisão rodam com o pull request em conflito.

## Plano de execução

- **Fase 1:** T1 → T2 [P], T3 [P], T4 [P] → T5 → T6 → T7 → merge → T8
- **Fase 2:** T9 → T10 → merge → T8 de novo
- **Fase 3:** T11 → T12 → merge → T8 de novo

Cada fase serve sozinha (D12). **Gate de fase**, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e o actionlint do CI. O projeto não tem typecheck, build nem formatador.

## Tarefas

Em todas: `Dev` dev-devops; `Modelo` padrao, salvo indicação; `Gate` é `node --test <teste da tarefa>` mais `npm run lint`; `Status` pendente, salvo indicação. Scripts novos em `.github/issue-agent/`, testes em `tests/`. Nunca escrever comentários no código.

- **T1. O quê:** contratos do desenho e textos das respostas. **Onde:** módulo novo. **Depende de:** merge da #260 e da #285. **Reaproveita:** `issue-comment.js`, `issue-vocabulary.js`. **Atende:** CA-05, CA-09 a CA-12, CA-18, CA-20, CA-25, CA-26. **Teste:** unitário; falha primeiro o que proíbe `@` na resposta. **Pronto quando:** cada resultado tem texto próprio e conteúdo inválido é recusado. **Status:** feita (8357601, ajuste 7d69388; vermelho 23/37 contra esqueleto vazio, ex.: "a resposta nunca marca ninguém nem traz marca oculta").
- **T2 [P]. O quê:** porteiro do comentário geral e revalidação do pedido. **Onde:** scripts novos. **Depende de:** T1. **Reaproveita:** `fetch-with-retry.js`. **Atende:** CA-01 a CA-04, CA-15, CA-23, CA-24. **Teste:** unitário; falha primeiro o de comentário de quem não é dono, com o dono como controle. **Pronto quando:** edição por outra pessoa, marca forjada e chave repetida são recusadas. **Status:** feita (119b194; vermelho 11/21 contra esqueleto, ex.: "o comentário do dono que marca o Jerry é recebido e só os números seguem").
- **T3 [P]. O quê:** preparo e conferência. **Onde:** script novo; `.githooks/check-sync.js`, para expor a lista de gerados, que hoje não é exportada. **Depende de:** T1. **Reaproveita:** essa lista. **Atende:** CA-05 a CA-07, CA-10. **Teste:** integração com repositório git temporário; falha primeiro o de conflito só em gerados. **Pronto quando:** em dia, atrasada, gerados e conflito real dão o resultado certo e o gancho de commit segue igual. **Status:** feita (e89f0a9 e 738a16e; vermelho 9/9 contra esqueleto e depois 1/10, "com conflito de texto e de gerado juntos, o agente só resolve o texto").
- **T4 [P]. O quê:** publicação. **Onde:** script novo; `open-pull-request.js`, só para exportar `pushBranch`. **Depende de:** T1. **Reaproveita:** `pushBranch`, `package-work.js`. **Atende:** CA-11 a CA-13, CA-17, CA-18, CA-22. **Teste:** integração com remoto temporário, lendo de volta a ponta; falha primeiro o de envio de outra pessoa no meio; cobre também que a automação da G não tira do rascunho. **Pronto quando:** nenhuma recusa altera a branch remota. **Status:** feita (dc1c15d, ajuste f180499; vermelho 20/20 contra esqueleto).
- **T5. O quê:** workflows do porteiro e da execução, e instruções do agente. **Onde:** arquivos novos em `.github/workflows/` e `.github/issue-agent/`. **Depende de:** T2, T3, T4. **Reaproveita:** passo do agente de `issue-claude-agent.yml`. **Atende:** CA-01, CA-08 a CA-10, CA-14, CA-16, CA-21, CA-22, CA-24 a CA-26. **Teste:** unitário do conteúdo; falha primeiro o das permissões de cada etapa. **Pronto quando:** o agente não tem `id-token: write`, nenhum texto do evento entra em `run` e não há cache nas etapas que rodam a branch. **Status:** feita (d066291, ajuste 4c9788d; vermelho 16/17 sem os arquivos).
- **T6. O quê:** retomada da média usa o preparo e a mensagem nova. **Onde:** passo da junção em `issue-claude-agent.yml`. **Depende de:** T5. **Reaproveita:** T3. **Atende:** CA-19. **Teste:** unitário; falha primeiro o da mensagem. **Pronto quando:** os testes de retomada existentes passam. **Status:** feita (696c290; vermelho 2/9, "conflito só em arquivo gerado é refeito e a retomada segue").
- **T7. O quê:** nota de mudança vazia e a linha das automações, com a frase mostrada ao usuário antes de aplicar (D8). **Onde:** `.changeset/`, `.claude/CLAUDE.md`. **Depende de:** T6. **Reaproveita:** `npm run changeset -- --empty`. **Atende:** regra do projeto. **Teste:** nenhum. **Pronto quando:** o gate de fase passa. **Modelo:** economico. **Status:** em-andamento, parcial (nota vazia feita em bc19356; a linha do guia do projeto não foi aplicada: a frase espera o usuário ver).
- **T8. O quê:** prova real, com o dono, em pull request de teste. **Onde:** GitHub. **Depende de:** merge da fase e concessão da permissão da D2. **Reaproveita:** nada. **Atende:** critérios da fase que dependem do GitHub (item 10 do desenho). **Teste:** manual. **Gate:** execuções concluídas. **Pronto quando:** cada resultado foi relatado com o link. **Status:** em-andamento (ver "Prova real").
- **T9. O quê:** regras de publicação das mudanças: workflows, aviso de automação, pull request de especificação, revisão pendente e limite esgotado. **Onde:** scripts da T1 e da T4. **Depende de:** fase 1. **Reaproveita:** `NOTE_FILE_PATTERN` e `specFileOf` de `open-pull-request.js`. **Atende:** CA-28, CA-29, CA-32, CA-33. **Teste:** integração; falha primeiro o de workflow alterado. **Pronto quando:** cada recusa mantém a ponta remota. **Vindo da revisão da fase 1:** avisar quando o agente desfaz workflow vindo da principal. **Status:** feita (87095e1, ce4afe0 e ac69c1b; vermelho 24/79 na publicação, ex.: "o que o agente desfaz de uma automação vinda da principal não é enviado, com aviso").
- **T10. O quê:** instruções e etapas para mudanças, contradição e confirmação, e nota vazia. **Onde:** instruções e workflow da T5, `.changeset/`. **Depende de:** T9. **Reaproveita:** `flow-small.md`, aprovação no pull request da #285. **Atende:** CA-27 a CA-32. **Teste:** unitário do conteúdo; falha primeiro o que tira o "ainda não faço". **Pronto quando:** a confirmação só vale do dono e o gate de fase passa. **Status:** feita (0a4b2f5 e nota em 7e89706; vermelho 5/35 no conteúdo do fluxo).
- **T11. O quê:** leitura de comentário de linha e de revisão como um pedido só. **Onde:** script da T2. **Depende de:** fase 2. **Reaproveita:** `fetchAllPages` de `select-issues.js`. **Atende:** CA-34 a CA-36. **Teste:** unitário; falha primeiro o de id de outro pull request. **Pronto quando:** comentário de outra pessoa na mesma revisão fica de fora. **Status:** feita (9d19cdc; vermelho 27/40 no teste novo de revisão antes da implementação, somando a T12). Tocou também a publicação e o contrato das respostas.
- **T12. O quê:** porteiros de linha e de revisão, e nota vazia. **Onde:** `.github/workflows/`, `.changeset/`. **Depende de:** T11. **Reaproveita:** porteiro da T5. **Atende:** CA-34 a CA-36. **Teste:** unitário do conteúdo; falha primeiro o que só deixa passar números. **Pronto quando:** o gate de fase passa. **Status:** feita (665de3f; vermelho junto com o da T11). Tocou também as instruções do agente e as entradas da execução.
- **T13. O quê:** o Jerry lê a conversa inteira do pull request como informação. **Onde:** scripts e instruções do pedido em `.github/issue-agent/`; o fluxo da execução, se preciso. **Depende de:** T11. **Reaproveita:** leitura das conversas de linha (861c7c3). **Atende:** RN-31 a RN-36, CA-61 a CA-68. **Teste:** unitário; falha primeiro o de texto de quem não tem escrita, com um colaborador como controle. **Pronto quando:** cada critério tem teste, o teto está registrado aqui e o gate de fase passa. **Status:** feita (a27d35f, 9a6817f e 6ad82a0; gate relatado pelo dev-ops: 3183 testes, 0 falhas; lint, `ai-sync --check` e actionlint sem erro). Ajustes da revisão em bd17804; aprovação ainda não relatada.
- **T14. O quê:** aviso de recebido só com fila e caminho curto para pergunta. **Onde:** scripts, instruções e fluxos do pedido. **Depende de:** T13. **Reaproveita:** marcas de recebido e de falha; preparo e conferência. **Atende:** RN-39, RN-40, CA-01, CA-35, CA-38, CA-71 a CA-74. **Teste:** unitário e integração; falha primeiro o da pasta alterada com o agente dizendo que só respondeu. **Pronto quando:** cada critério tem teste e o gate de fase passa. **Status:** feita (dddee5a, 141beeb, 7c1d0ea e bcd23f2; ajustes da revisão em 6b95e1b, com 3281 testes, 0 falhas).
- **T15. O quê:** reação com olhos ao pedido encaminhado. **Onde:** porteiro do pedido em `.github/issue-agent/`. **Depende de:** T14. **Reaproveita:** troca de conta de `issue-comment.js`. **Atende:** RN-41, CA-01, CA-75 a CA-77. **Teste:** unitário. **Pronto quando:** cada critério tem teste e o gate passa. **Status:** feita (f86a6cc, antes do rebase 469f09d, e da13427, com o token próprio; gate em da13427 relatado pelo dev-ops: 3331 testes, 0 falhas). Revisão ainda não relatada.
- **T16. O quê:** correções da prova real: pedidos pendentes, lados do conflito, credencial da reação e perguntas desnecessárias. **Onde:** scripts, instruções e porteiro do pedido. **Depende de:** T15. **Reaproveita:** marcas de resultado (RN-38) e leitura da conversa (T13). **Atende:** RN-42 a RN-45, CA-24, CA-76, CA-78 a CA-94. **Teste:** unitário e integração; falha primeiro o que retoma quatro pontos depois de duas perguntas, como no #307. **Pronto quando:** cada critério tem teste, o teto de rodadas está registrado aqui e o gate passa. **Status:** feita (d3a2d8e, a4556d9, 926555d e 3c9c37c, com gate relatado pelo dev-ops de 3371 testes, aprovado; decisões da orchestrator em f53ea23 e c6b8cdb, com gate não relatado; correções dos 5 bloqueios da revisão de 31b1d77 em 871a424 e 6f8f540, com gate não relatado; correções da revisão seguinte em 89b6f5e, 2a7f3dd e 3d3c5d9, com gate relatado pelo dev-ops: 3418 testes, lint, `ai-sync --check`, sincronização e actionlint aprovados; teto de 5 rodadas). Aprovação do reviewer não relatada.

**Andamento da fase 1**, relatado pelo dev-ops: os vermelhos dos três ajustes (T1, T4 e T5) somam 4/59. Gate sobre 66bf132, que já traz a #285 em b85c7c8: `npm test` com 2545 testes, 0 falhas; lint e `ai-sync --check` sem erro; actionlint 1.7.12 sem erro sobre f180499, sem shellcheck local. CA-14 e CA-16 valem por construção.

**Correções da revisão da fase 1**, relatadas pelo dev-ops: cobrem RN-18 a RN-20 e CA-37 a CA-44. Gate em 80c53d6: `npm test` com 2610 testes, 0 falhas; lint, `ai-sync --check` e actionlint 1.7.12 sem erro, sem shellcheck local.

**Revisão da fase 1**, relatada pelo dev-ops: o reviewer aprovou a fase 1 em 200725a. A T7 segue parcial (a linha do guia do projeto espera o usuário), a T8 está pendente e as fases 2 e 3 não começaram.

**Acertos depois da aprovação** (d29c60c, 6cad831, 1b94bab e 546b893), aprovados pelo reviewer em 106a8b7, junto com os testes desse commit. Gate em 106a8b7: 2635 testes, lint, `ai-sync --check` e actionlint aprovados. Os acertos:

- a recusa do lado que perderia o conteúdo de um arquivo renomeado (RN-18);
- resultado da junção estragado ainda é respondido;
- envio sem confirmação não é dito como não enviado;
- testes das ligações do workflow.

**Andamento da fase 2**, relatado pelo dev-ops: feita na branch `feat/284-jerry-faz-mudancas`. Ajustes em 78817c6, 991e021, ea14e03 e 263b8ca. Gate em 263b8ca: `npm test` com 2702 testes, 0 falhas; lint e `ai-sync --check` sem erro; actionlint 1.7.12 sem erro em ea14e03, sem shellcheck local.

**Exceção da RN-27**, relatada pelo dev-ops: implementada em 211339f, com teste em 56ecf75. Gate em 56ecf75: `npm test` com 2732 testes, 0 falhas; lint, `ai-sync --check` e actionlint sem erro, sem shellcheck local. Com a recusa dos ganchos de git, gate em 20127c6: `npm test` com 2736 testes, 0 falhas; lint e `ai-sync --check` sem erro; o workflow não mudou desde o último actionlint.

**Ajustes depois da revisão da fase 2**, relatados pelo dev-ops na ponta f4d1995: RN-21, RN-23 e RN-28, CA-49 a CA-52 e os limites registrados em Segurança.

**Revisão da fase 2**, relatada pelo dev-ops: o reviewer aprovou a fase 2 em 3073220. Depois disso (fc4595a e a93b747) entraram só testes da lista de casos de teste e um ajuste de texto nas instruções do agente sobre dependências em conflito: no `package.json` ele pode juntar o que é novo dos dois lados, e só o arquivo de travamento e as configurações exigem um lado inteiro.

**Andamento da fase 3**, relatado pelo dev-ops: T11 e T12 feitas na branch `feat/284-jerry-revisao`.

**Revisão da fase 3**, relatada pelo dev-ops: o reviewer aprovou a fase 3 em afe4634. Depois disso (4ec6bb9 e 52d1109) entraram o aviso único de pedido não encaminhado (CA-38) e mais testes. O reviewer aprovou essa parte em 8202337, que também corrige o teste da falha passageira. Acerto posterior a essa aprovação, em dba95f6: o aviso de quando não dá para confirmar o encaminhamento (CA-38). Falta a T8.

**Ajuste depois do merge das três fases**, pedido pelo dono e relatado pelo dev-ops: respostas pela conta do Jerry (RN-29, CA-56 e CA-57), na branch `feat/284-respostas-pela-conta-do-jerry`, em 8bb4e3b e e32b9d5. O reviewer aprovou em a6bb99d, sem bloqueio. Gate: 3139 testes, 0 falhas; lint, `ai-sync --check` e actionlint sem erro. Depois da aprovação entrou só um teste (38dd27c), que repõe a conferência da principal e da fila no porteiro geral.

**Prova real (T8), em andamento**, relatada pelo dev-ops: a primeira execução no GitHub já mostrou a resposta final saindo pela conta do Jerry. Depois, no pull request de teste #307, foram feitas quatro execuções, todas concluídas, conferidas no GitHub:

- [51826910332](https://github.com/felipe-sant/claude-kit/actions/runs/51826910332): pedido no comentário geral. Conflito de texto resolvido e enviado.
- [51828588522](https://github.com/felipe-sant/claude-kit/actions/runs/51828588522): revisão com quatro comentários. Um trabalho e uma resposta só, com pergunta em cada ponto, e nada enviado.
- [51831411967](https://github.com/felipe-sant/claude-kit/actions/runs/51831411967): o dono respondeu aos quatro pontos. Três ficaram claros, um virou nova pergunta, e nada foi enviado.
- [51831905303](https://github.com/felipe-sant/claude-kit/actions/runs/51831905303): o dono respondeu ao último ponto. Só ele foi feito e enviado; os outros três ficaram de fora. É a falha que originou a RN-42.

Nas duas execuções com envio (a primeira e a última), ele saiu pela automação do GitHub, e a resposta pediu ao dono "Approve workflows to run". A T8 segue em andamento e espera uma nova prova real, com a T16.

**Correção do pedido na conversa em linha**, falha achada no uso real e relatada pelo dev-ops: RN-30 e CA-58 a CA-60, na branch `fix/284-pedido-na-conversa-em-linha`, em 861c7c3 e 5388569. Gate e revisão ainda não relatados.

**Correção depois da prova real**, relatada pelo dev-ops: RN-37, RN-38, CA-69 e CA-70, na branch `fix/284-o-que-e-do-pull-request`, em 11363bc (gate de 3201 testes, 0 falhas), com a T14 e os ajustes da revisão em 6b95e1b. Gate em 6b95e1b: 3281 testes, 0 falhas; lint, `ai-sync --check` e actionlint sem erro. Ajuste da base em 303281c, com gate de 3283 testes, 0 falhas, e em 85c6d08, com 3292 testes, 0 falhas. Aprovação do reviewer ainda não relatada.

## Dúvidas

Em aberto, para a orchestrator:

- **D21.** Se o Jerry não cita o texto atual, mas a resposta traz um item sem número, o texto é dado como tratado e sai da lista sem aviso. Hoje o código faz assim. Vale, ou o texto deve continuar pendente?

Respondidas pela orchestrator, posteriores à aprovação:

- **D20.** Pedido novo que termina em falha não abre cadeia de pendentes? **Não abre: a resposta diz que o pedido não ficou guardado e manda repeti-lo (RN-42, CA-89).** A marcação sozinha em comentário geral, também decidida, só atualiza a branch e lembra dos pendentes (CA-84).

- **D19** (posterior à aprovação). O CA-33 permitia mudar a configuração do Claude a pedido, e o CA-40 mandava descartar o que o agente altera nos arquivos de instruções. Qual vale? **Respondida pela orchestrator, com base na D13 aprovada pelo usuário: vale a exceção da RN-27.**

D1 (conversa inteira), D4 (o dono responde no comentário) e D9 (sem frase fixa) foram resolvidas antes da aprovação.

Respondidas pelo usuário em 24/12/2026:

- **D2.** Conceder ao aplicativo do Jerry escrita de conteúdo? **Sim.**
- **D3.** Conceder ao aplicativo a alteração de automações? **Não por enquanto.**
- **D5.** Na retomada da média, usar só o preparo sem agente e a mensagem nova? **Sim.**
- **D6.** Aceitar o risco descrito em Segurança? **Aceito, com as travas.**
- **D7.** Abrir issue para o registro de instalação não conflitar quando sai uma versão nova? **Não abrir agora.**
- **D8.** Atualizar a linha das automações no guia do projeto? **Sim, com a frase mostrada ao usuário antes de aplicar.**
- **D10.** Basta a confirmação do dono no pull request para mudar especificação aprovada e código juntos? **Sim.**
- **D11.** Um comentário do dono pode aprovar a especificação? **Não, só a etiqueta.**
- **D12.** Entregar em três fases, cada uma em um pull request, com a issue fechada só na última? **Sim, três entregas.**
- **D13.** Permitir, a pedido, mudar as automações do próprio Jerry e a configuração do Claude? **Sim, com aviso no começo da resposta; os fluxos do GitHub continuam proibidos.**
- **D14.** Limite por pedido? **45 minutos e 100 turnos.**
- **D15.** Marcar o Jerry sem texto significa atualizar a branch? **Sim.**
- **D16.** Responder também em cada linha comentada? **Não, resposta única com links.**
- **D17.** Em revisão de pull request vindo de cópia, aceitar o silêncio quando não der para avisar? **Sim.**
- **D18.** Com vários pontos e só um pouco claro, enviar os claros ou nada? **Nada é enviado.**
