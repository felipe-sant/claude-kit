# Dar ao agente de issues cinco tamanhos, bloqueios à parte e identidade própria nos comentários

> Status: implementada
> O reviewer (terceira rodada) e o qa aprovaram o commit 37db85a, conforme relato do team-lead. O 6054e37, posterior, acrescentou uma frase às instruções da classificação, conferida pelo team-lead. Gate em 6054e37: lint ok, `npm test` 1345/1345, `ai-sync --check` ok e actionlint 1.7.12 ok.
> O usuário aprovou antecipadamente, sem ter lido o texto (relatado na mensagem que pediu esta especificação).
> As decisões e correções da revisão (D-01, D-02 e T7 a T12) também vieram com aprovação antecipada, relatada pelo team-lead.
> As correções da segunda rodada de revisão (T13) são decisão do team-lead.
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/253-tamanhos-e-bloqueios
> Criada em: 2026-12-24

Issue: #253 de felipe-sant/claude-kit. A branch parte de `fix/251-revisao-obrigatoria`, que vem depois de `feat/252-separar-publicacao`. A #251 entrou nesta branch pela mesclagem 00af793. A #254 é a etapa seguinte e fica fora.

## Objetivo

Hoje o tamanho da issue mistura o esforço com os motivos para o agente não resolver sozinho. Esta entrega separa os dois: o tamanho passa a dizer só quanto trabalho a issue dá, e os bloqueios ganham etiquetas próprias. Quando faltar uma decisão importante, o Jerry, o agente de issues, pergunta ao dono em um comentário completo e espera. Os comentários passam a sair com a identidade dele.

Palavras usadas aqui:

- **Classificação**: a rotina que lê a issue e define tamanho e bloqueios.
- **Trabalho**: a rotina em que o Jerry pega uma issue e tenta resolvê-la.
- **Etapa de publicação**: a parte da automação que roda depois do Jerry e publica o resultado.
- **Mudança de risco**: mudança em partes sensíveis do projeto, listadas em RN-13.

### Divergência da #252

A #252 (RN-12 e D-02 da especificação dela) reconhecia a desistência quando o Jerry comentava na issue e não gravava a descrição. Na mesclagem, esse caminho foi removido, porque o Jerry não comenta mais por conta própria. O arquivo com o resultado de parada o substitui. A especificação da #252 fica como registro do que valia antes.

### Como era antes desta entrega

- São três tamanhos (P, M e G). Mexer em automação ou quebrar algo leva a issue para M, mesmo com pouco esforço.
- Tirar a etiqueta de tamanho não adianta: o comentário antigo impede nova classificação.
- Não há limite por dia: cada issue nova pode disparar um trabalho. Entre 23 e 24/12/2026 a rotina de trabalho rodou quatro vezes em cerca de quatro horas.
- Os comentários saem por dois autores, o Claude e a automação do GitHub. Os pull requests já saem pelo Jerry.
- O Jerry não lê os próprios comentários. Se perguntasse algo, leria depois "opção 2" sem saber quais eram as opções.

## Regras

As fontes "decisão do team-lead" e "proposta desta especificação" não estão na issue e ficam para o usuário conferir.

Tamanhos:

- RN-01: Os tamanhos PP, P, M, G e XG medem só o esforço. Fonte: issue #253.
- RN-02: Mudança em mais de um repositório é sempre XG. Não contam como outro repositório a wiki do próprio projeto nem a mudança feita só no claude-kit que chega aos outros pelo sincronizador. Fonte: issue #253.
- RN-03: Issue sem etiqueta de tamanho é classificada, mesmo que já tenha um comentário de classificação. Issue com etiqueta de tamanho nunca é reclassificada. Fonte: issue #253 e decisão do team-lead.
- RN-04: A referência de esforço é aproximada e não conta arquivos gerados. Na dúvida entre dois tamanhos, vale o maior. Fonte: decisão do team-lead (D-01).

| Tamanho | Referência aproximada |
| --- | --- |
| PP | 1 arquivo, cerca de 10 linhas, só texto |
| P | até 3 arquivos e cerca de 60 linhas |
| M | até 10 arquivos e cerca de 300 linhas |
| G | acima de M |
| XG | migração, fluxo inteiro ou mais de um repositório |

Bloqueios:

- RN-05: Os bloqueios têm etiquetas próprias, separadas do tamanho. Fonte: issue #253; os nomes são proposta desta especificação.

| Motivo | Etiqueta |
| --- | --- |
| Decisão importante em aberto | `aguardando resposta` |
| Mudança que quebra algo que existe | `Bloqueio: mudança que quebra` |
| Segurança ou automação | `Bloqueio: segurança ou automação` |
| Apagar ou sobrescrever arquivo do usuário | `Bloqueio: apagar arquivo` |
| Bug que não dá para reproduzir | `Bloqueio: não reproduz` |
| Problema que voltou depois de corrigido | `Bloqueio: problema que voltou` |

- RN-06: Qualquer bloqueio, inclusive "aguardando resposta", impede pegar a issue e abrir pull request. Fonte: issue #253 e decisão do team-lead.
- RN-07: Apagar arquivo do próprio projeto também usa "Bloqueio: apagar arquivo", porque o Jerry não pode apagar. Fonte: proposta desta especificação; hoje isso leva a issue para M.
- RN-08: Quando falta uma decisão importante do dono, o Jerry faz um comentário único com seis partes: o que entendeu, o que encontrou e por que parou, a decisão necessária, as opções com vantagens e riscos, a recomendação e como responder. Ele não abre pull request. Se só falta essa decisão, usa apenas "aguardando resposta". As etiquetas "Bloqueio: ..." são para os outros bloqueios e só a acompanham quando há também outro motivo. Fonte: issue #253 e decisão do team-lead (D-02).
- RN-09: Quem libera a issue é o dono, ao retirar as etiquetas de bloqueio. A automação só as acrescenta, com uma exceção: quando o comentário não pôde ser publicado, desfaz o que ela mesma pôs na execução, como diz RN-25. O Jerry retoma quando não restar nenhuma, e o comentário diz exatamente quais retirar. Se só faltava a decisão, tirar "aguardando resposta" basta. Fonte: issue #253 e decisão do team-lead (D-02).
- RN-10: Ao retomar, o Jerry recebe os próprios comentários de bloqueio, com ou sem pergunta, e as respostas do dono. Bloqueio já comentado e sem a etiqueta conta como liberado, e ele não para de novo pelo mesmo motivo. Durante o trabalho, um motivo diferente ainda o faz parar. Na nova classificação é diferente: bloqueio já liberado não volta, mesmo com motivo novo. O comentário e o registro da execução dizem qual bloqueio ficou de fora, que o dono já o tinha liberado, o motivo atual e como repor (pôr a etiqueta de volta). Pergunta já respondida não se repete, mas pergunta nova para a issue de novo com "aguardando resposta". Fonte: proposta desta especificação, necessária para RN-08, e decisão do team-lead.
- RN-11: Em dúvida pequena, o Jerry segue pelo caminho mais seguro e registra isso no pull request. Fonte: issue #253.

Trava de mudança de risco:

- RN-12: A etapa de publicação confere o que mudou. Se houver mudança de risco, o pull request sai como rascunho, com aviso no título e no topo da descrição, e o comentário na issue também avisa. Fonte: issue #253 e decisão do team-lead.
- RN-13: É mudança de risco: mexer em automações, no sincronizador, nos ganchos, nos modelos de configuração, nos scripts de versão ou nas dependências; apagar ou renomear qualquer arquivo; trazer nota de mudança "major", em qualquer forma de escrita; ou trazer nota fora do formato do projeto. Não é risco o arquivo gerado a partir das regras do projeto, quando o conteúdo é igual ao da fonte. Editá-lo à mão, apagá-lo ou renomeá-lo continua sendo. Fonte: decisão do team-lead (D-08).
- RN-14: Mudança nos arquivos de automação que o GitHub não deixa a automação enviar (suposição a confirmar, D-04) não vira pull request. A issue recebe "Bloqueio: segurança ou automação" e um comentário com o motivo, que diz que o time precisa fazer a mudança e que tirar o bloqueio não resolve (D-12), e o trabalho fica guardado na execução por 7 dias. Fonte: proposta desta especificação, para não descartar o trabalho em silêncio, e decisão do team-lead sobre a etiqueta.

O que o Jerry pega:

- RN-15: Nesta etapa, o Jerry pega só PP e P sem bloqueio, uma por dia, da mais antiga para a mais nova. As que falharam na última tentativa, inclusive por parada técnica do Jerry, ficam atrás das não tentadas. M e G só a partir da #254. Fonte: issue #253 e decisão do team-lead.
- RN-16: O dia segue o horário de Brasília e conta qualquer trabalho começado, mesmo que falhe. O pedido manual do dono com o número da issue não é barrado pelo limite, mas conta para ele e respeita tamanho e bloqueios. Fonte: proposta desta especificação (D-03).
- RN-17: O Jerry não pega XG. O comentário da classificação sugere como dividir a issue. Fonte: issue #253.
- RN-18: Se descobrir no meio do trabalho que a issue é maior, inclusive de PP para P, o Jerry para, corrige o tamanho e avisa na issue. Fonte: issue #253.

Identidade:

- RN-19: Todo comentário da automação sai com a identidade do Jerry: classificação, começo e fim do trabalho, bloqueio, tamanho corrigido e aviso de problema. Fonte: issue #253.
- RN-20: Se o aplicativo ainda não puder escrever em issues, o comentário sai pela automação do GitHub, e a publicação do pull request não falha por isso. Fonte: decisão do team-lead.
- RN-21: Comentários e pull requests antigos, de qualquer um dos autores, continuam reconhecidos, sem reclassificar nem duplicar. Fonte: decisão do team-lead.
- RN-22: Enquanto faltar alguma etiqueta, a automação para antes de começar e diz quais faltam. Ela nunca cria etiqueta. Fonte: decisão do team-lead.
- RN-23: A revisão continua com uma rodada, e o pull request sem revisão continua marcado. Ele só sai como sem revisão quando o revisor não respondeu. Fonte: decisão do team-lead.

Correções da revisão (fonte de todas: decisão do team-lead):

- RN-24: Cada bloqueio leva, no comentário, uma frase simples com o motivo.
- RN-25: O comentário cabe no limite do GitHub e tem número limitado de opções. São até 5 opções (D-09). Se o comentário não sair, a classificação não deixa nenhuma etiqueta que pôs, nem a de tamanho, e a próxima rodada tenta de novo. Na parada do Jerry, a "aguardando resposta" posta na execução é desfeita, não sai pull request e a execução conta como tentativa que falhou (D-11). Os textos do Jerry não notificam pessoas citadas neles, nem nos comentários nem no corpo do pull request. O título do pull request não muda.
- RN-26: A classificação avisa quando deixa de fora uma issue pedida e aceita um só tamanho por issue. A issue precisa ter exatamente uma etiqueta de tamanho: com nenhuma ou mais de uma, o Jerry não a pega nem publica o trabalho, e explica o motivo (D-10). Etiqueta de tamanho desconhecida é recusada como não reconhecida.
- RN-27: As mensagens dizem o que de fato aconteceu, se há trabalho guardado, por quanto tempo e como recuperá-lo. Isso inclui a parada explicada que deixou uma branch com trabalho: ele fica guardado por 7 dias.
- RN-28: Falha do revisor, ou comando negado durante a revisão, não é desistência: o trabalho segue, e o pull request só sai marcado como sem revisão quando o revisor não respondeu (RN-23). Fora da revisão, comando negado continua sendo motivo de parada. Se as checagens falharem depois da correção pedida na revisão, a descrição não é gravada e o trabalho para.
- RN-29: As partes da automação que usam a chave do aplicativo partem sempre da versão principal do projeto.
- RN-30: Ficam de fora da reclassificação geral as issues com pull request ligado, com responsável ou de autor de fora. Elas são listadas para o dono. São até 10 por rodada.

## Critérios de aceite

Tamanhos:

- CA-01: QUANDO uma issue é classificada ENTÃO o sistema DEVE pôr uma única etiqueta de tamanho, entre PP, P, M, G e XG, escolhida só pelo esforço. Cobre RN-01, RN-04.
- CA-02: QUANDO uma issue pequena mexe em automação ou quebra algo que existe ENTÃO o sistema DEVE manter o tamanho pequeno e pôr a etiqueta do bloqueio. Cobre RN-01, RN-05.
- CA-03: QUANDO a mudança envolve mais de um repositório ENTÃO as instruções DEVEM mandar usar XG, com as duas exceções de RN-02. Cobre RN-02.
- CA-04: QUANDO o dono tira a etiqueta de tamanho ENTÃO o sistema DEVE classificar a issue de novo na próxima rodada, com um novo comentário. Cobre RN-03.
- CA-05: QUANDO a issue já tem etiqueta de tamanho ENTÃO o sistema NÃO DEVE classificá-la nem comentar, seja quem for o autor do comentário antigo. Cobre RN-03, RN-21.
- CA-06: QUANDO a issue recebe XG ENTÃO o comentário DEVE sugerir uma divisão em partes. Cobre RN-17.

Bloqueios:

- CA-07: QUANDO a classificação ou o trabalho encontra um bloqueio ENTÃO o sistema DEVE pôr a etiqueta do motivo e explicar em um comentário. Cobre RN-05, RN-06.
- CA-08: QUANDO falta uma decisão importante ENTÃO o sistema DEVE publicar um único comentário com as seis partes de RN-08, pôr "aguardando resposta" e NÃO DEVE abrir pull request. Se só falta a decisão, NÃO DEVE pôr etiqueta "Bloqueio: ...". Na classificação, tamanho e decisão saem no mesmo comentário. Cobre RN-08.
- CA-09: QUANDO a issue já espera resposta ENTÃO o sistema NÃO DEVE publicar outra pergunta. Se a etiqueta foi posta à mão pelo dono, NÃO DEVE falar de uma pergunta que não existiu. Cobre RN-08, RN-27.
- CA-10: QUANDO a issue tem qualquer etiqueta de bloqueio ENTÃO o sistema NÃO DEVE pegá-la, nem com pedido manual, e DEVE dizer o motivo da recusa. Cobre RN-06.
- CA-11: QUANDO o dono responde e retira as etiquetas de bloqueio ENTÃO o sistema DEVE voltar a considerar a issue, e o Jerry DEVE receber o comentário do bloqueio e a resposta, se houver, sem parar de novo pelo mesmo motivo. Vale também para bloqueio sem pergunta. Se só faltava a decisão, retirar "aguardando resposta" DEVE bastar. Cobre RN-09, RN-10.
- CA-12: QUANDO um comentário de outra pessoa imita um comentário de bloqueio do Jerry ENTÃO o sistema NÃO DEVE entregá-lo como se fosse dele. Cobre RN-10.
- CA-13: QUANDO a dúvida é pequena ENTÃO as instruções DEVEM mandar seguir pelo caminho mais seguro e registrar isso em "Observações". Cobre RN-11.

Trava de mudança de risco:

- CA-14: QUANDO a mudança pronta inclui algo de RN-13 ENTÃO o sistema DEVE abrir o pull request como rascunho, com "mudança de risco" no título, os motivos no topo da descrição e o aviso no comentário da issue. Cobre RN-12, RN-13.
- CA-15: QUANDO um arquivo sensível é renomeado para fora da área sensível, ou o contrário ENTÃO o sistema DEVE tratar como mudança de risco, mesmo que seja arquivo gerado. Cobre RN-13.
- CA-16: QUANDO o pull request também está sem revisão confirmada ENTÃO o sistema DEVE mostrar os dois avisos. Cobre RN-12, RN-23.
- CA-17: QUANDO a mudança inclui arquivo que o GitHub não deixa a automação enviar ENTÃO o sistema NÃO DEVE tentar o envio, DEVE pôr "Bloqueio: segurança ou automação" e DEVE dizer na issue o motivo, onde o trabalho está guardado, que o time precisa fazer a mudança e que tirar o bloqueio não resolve. Cobre RN-14.
- CA-18: QUANDO não há mudança de risco ENTÃO o sistema DEVE abrir o pull request como hoje. Cobre RN-12.

O que o Jerry pega:

- CA-19: QUANDO há PP e P sem bloqueio na fila ENTÃO o sistema DEVE pegar só uma: a mais antiga entre as não tentadas ou, se não houver, a mais antiga entre as que falharam na última tentativa, inclusive por parada técnica do Jerry. Cobre RN-15.
- CA-20: QUANDO já houve um trabalho no dia ENTÃO o sistema NÃO DEVE pegar outra issue sozinho e DEVE registrar esse motivo na execução. Cobre RN-15, RN-16.
- CA-21: QUANDO o dono pede uma issue pelo número ENTÃO o sistema DEVE ignorar só o limite do dia. Cobre RN-16.
- CA-22: QUANDO não dá para saber se já houve trabalho no dia ENTÃO o sistema NÃO DEVE pegar issue sozinho. Cobre RN-15.
- CA-23: QUANDO o Jerry descobre que a issue é maior ENTÃO o sistema DEVE trocar o tamanho, avisar em um comentário e NÃO DEVE abrir pull request. Cobre RN-18.
- CA-24: QUANDO o tamanho muda ou um bloqueio é posto durante o trabalho ENTÃO o sistema DEVE conferir de novo antes de publicar e NÃO DEVE abrir pull request. Cobre RN-06, RN-15.

Identidade e falhas:

- CA-25: QUANDO a automação comenta e o aplicativo tem permissão ENTÃO o autor DEVE ser o Jerry. Cobre RN-19.
- CA-26: QUANDO o aplicativo não tem permissão ou recusa o comentário ENTÃO o sistema DEVE comentar uma única vez pela automação do GitHub e DEVE seguir com o pull request. Cobre RN-20.
- CA-27: QUANDO o acompanhamento e a explicação saem pelo mesmo autor ENTÃO o sistema DEVE distinguir um do outro. O comentário de começo nunca conta como explicação. Cobre RN-19, RN-21.
- CA-28: QUANDO um pull request sai depois de uma falha antiga ENTÃO o sistema DEVE marcar o aviso antigo como resolvido, seja da automação do GitHub ou do Jerry. Cobre RN-21.
- CA-29: QUANDO falta alguma etiqueta no projeto ENTÃO o sistema DEVE parar antes de acionar o Claude, com uma mensagem que cita as que faltam, e NÃO DEVE criá-las. Cobre RN-22.
- CA-30: QUANDO o resultado entregue pelo Jerry está ilegível ou incompleto ENTÃO o sistema NÃO DEVE abrir pull request nem mudar etiquetas com base nele, e DEVE avisar. Na classificação, as outras issues da rodada DEVEM seguir normalmente. Cobre RN-06, RN-22.
- CA-31: QUANDO o comentário da classificação não sai por nenhum autor ENTÃO o sistema NÃO DEVE deixar na issue nenhuma etiqueta posta nesta execução, nem a de tamanho, DEVE manter as que já existiam, DEVE terminar com falha visível e DEVE tentar de novo na próxima rodada. Cobre RN-09, RN-20, RN-25.
- CA-31a: QUANDO o comentário de parada do Jerry não sai por nenhum autor ENTÃO o sistema DEVE retirar a "aguardando resposta" posta nesta execução, manter a que já existia, terminar com falha visível, sem pull request, e contar a execução como tentativa que falhou. Cobre RN-09, RN-15, RN-20, RN-25.

Correções da revisão:

- CA-32: QUANDO a mudança traz um arquivo gerado igual à fonte das regras ENTÃO o sistema NÃO DEVE tratá-lo como risco. QUANDO ele difere da fonte ENTÃO DEVE tratar. Cobre RN-13.
- CA-33: QUANDO a nota está fora do formato do projeto, ou é "major" em qualquer forma de escrita ENTÃO o sistema DEVE tratar como mudança de risco. Cobre RN-13.
- CA-34: QUANDO um comentário informa bloqueios ENTÃO cada um DEVE ter uma frase com o motivo, e o comentário DEVE dizer exatamente quais etiquetas retirar. Cobre RN-09, RN-24.
- CA-35: QUANDO o resultado traz mais de 5 opções ou o comentário passaria do limite do GitHub ENTÃO o sistema DEVE recusar o resultado antes de pôr qualquer etiqueta e avisar. Cobre RN-25.
- CA-36: QUANDO o texto do Jerry cita uma pessoa ENTÃO nem o comentário nem o corpo do pull request DEVEM notificá-la, e o título do pull request DEVE ficar como está. Cobre RN-25.
- CA-37: QUANDO a classificação deixa de fora uma issue pedida ENTÃO o sistema DEVE avisar qual foi. Cobre RN-26.
- CA-37a: QUANDO a issue tem nenhuma ou mais de uma etiqueta de tamanho ENTÃO o sistema NÃO DEVE pegá-la para trabalho nem publicar o trabalho dela, e DEVE explicar o motivo. Cobre RN-26.
- CA-37b: QUANDO a etiqueta de tamanho da issue é desconhecida ENTÃO o sistema DEVE recusá-la dizendo que o tamanho não é reconhecido. O campo da execução manual DEVE citar PP. Cobre RN-26, RN-27.
- CA-38: QUANDO uma issue é reclassificada ENTÃO o sistema NÃO DEVE repor bloqueio liberado, mesmo com motivo novo, nem repetir pergunta respondida. O comentário e o registro da execução DEVEM dizer qual bloqueio ficou de fora, que o dono já o tinha liberado, o motivo atual e como repor (pôr a etiqueta de volta). Cobre RN-10.
- CA-38a: QUANDO a reclassificação traz uma pergunta diferente da respondida ENTÃO o sistema DEVE publicá-la e pôr "aguardando resposta" de novo. Cobre RN-08, RN-10.
- CA-39: QUANDO o resultado de parada é inválido, ou o dono trocou o tamanho durante o trabalho ENTÃO a mensagem DEVE dizer que o resultado não pôde ser lido, se há branch ou decisão legível e que o pacote fica guardado por 7 dias, e NÃO DEVE dizer que o Jerry "terminou sem fazer nada". Cobre RN-27.
- CA-39a: QUANDO o Jerry para com explicação e deixou uma branch com trabalho ENTÃO a mensagem DEVE dizer que o trabalho fica guardado por 7 dias e como recuperá-lo. Cobre RN-27.
- CA-40: QUANDO o pull request é recusado, seja pelo rascunho, por falta de permissão ou no envio ENTÃO a mensagem DEVE dizer que o trabalho está no pacote, por quanto tempo e como recuperar. Cobre RN-27.
- CA-41: QUANDO já existia um pull request aberto que não é rascunho ENTÃO a mensagem NÃO DEVE dizer que ele saiu como rascunho. Cobre RN-27.
- CA-42: QUANDO o comentário diz como o Jerry retoma ENTÃO isso DEVE vir depois da pergunta e só nos tamanhos que ele pega. Cobre RN-15, RN-27.
- CA-43: QUANDO a revisão falha ou tem comando negado ENTÃO as instruções DEVEM mandar seguir sem gravar resultado de parada. Cobre RN-28.
- CA-43a: QUANDO as checagens falham depois da correção da revisão ENTÃO as instruções DEVEM mandar parar sem gravar a descrição, e nenhum pull request sai. Cobre RN-23, RN-28.
- CA-44: QUANDO uma parte da automação usa a chave do aplicativo, inclusive o anúncio do começo ENTÃO ela DEVE partir da versão principal do projeto. Cobre RN-29.

## Critérios de sucesso

- Antes do merge: as checagens passam, e testes provam a seleção, a leitura dos resultados, as etiquetas, a troca de autor em caso de recusa e a trava de risco.
- **Não verificado antes do merge**: o funcionamento no GitHub Actions, a permissão do aplicativo em issues, a identidade real nos comentários e o encadeamento entre as etapas. O pull request deve dizer isso em "Como foi verificado".
- Depois do merge, conferir em execuções reais uma classificação, um trabalho com pull request e uma pergunta ao dono seguida de retomada.

## Fora do escopo

- Fluxo por tamanho, segundo revisor, mais rodadas, especificação em issue e trabalho em M e G: são da #254.
- Classificar de novo assim que a etiqueta de tamanho é retirada: a issue não pede imediatismo. Vale a próxima rodada, diária ou manual, com até 10 issues.
- Mudar a identidade de comentários antigos.
- Criar etiquetas ou mexer no aplicativo, em chaves ou em configurações: são passos do dono.
- Dar ao Jerry acesso para editar a wiki: a issue só a cita na regra do XG.
- Impedir nova tentativa de uma issue que falhou por motivo técnico: ela só vai para trás das não tentadas (RN-15).

## Desenho

O Jerry deixa de comentar e de mexer em etiquetas por conta própria. Ele grava o resultado em um arquivo, e uma etapa sem o Claude confere, comenta e põe as etiquetas. É a mesma separação criada na #252.

```
Classificação: seleção -> Claude grava classification.json -> publicação -> encadeamento
Trabalho:      seleção -> início (comentário) -> Claude grava agent-result.json ou a descrição -> publicação
```

Contratos entre as partes:

- **Vocabulário único**: um módulo com tamanhos, etiquetas de bloqueio, autores reconhecidos e marcas. Scripts e textos usam os mesmos nomes, com teste de igualdade onde os YAML precisarem repeti-los.
- **Resultado da classificação** (`classification.json`): lista com `number`, `size`, `reason`, `blocks`, `division` (obrigatório em XG) e `decision` (opcional). A partir de T8, cada item de `blocks` tem `label` e `reason`.
- **Resultado do trabalho** (`agent-result.json`, só quando não há pull request a abrir): `kind` (`blocked`, `resized` ou `stopped`), `reason`, `blocks`, `size` e `decision`. Com esse arquivo no pacote, a descrição é ignorada. A partir de T8, `blocks` segue o mesmo formato da classificação.
- **Decisão** (`decision`): `understood`, `found`, `question`, `options` (com `name`, `advantages` e `risks`), `recommendation` e `answer`. O script monta o texto, para as seis partes saírem sempre, e confere o tamanho total, de até 65.536 caracteres, antes de pôr etiquetas.
- **Papel do comentário**: definido por marca ou identificador, nunca pelo autor.
- **Autoria**: o token do aplicativo para issues é gerado em passo próprio, só com essa permissão e tolerante a falha, separado do token do pull request. Só há troca para o `GITHUB_TOKEN` quando não há token ou a API recusa com 401, 403 ou 404. Resposta incerta não troca, para não duplicar.
- **Ordem de escrita**: reler a issue, pôr as etiquetas e só então comentar. Se a etapa cair no meio, a issue fica fora da fila em vez de receber outro comentário. Se o comentário for recusado pelos dois autores, a execução falha: na classificação, saem todas as etiquetas postas nela, inclusive a de tamanho; na parada do Jerry, sai a "aguardando resposta".
- **Chave do aplicativo**: só em trabalhos que não rodam o Claude e que partem da principal fixada (`ref: main`), inclusive `announce`.

## Plano de execução

Um único dev (Dev Ops), em sequência e sem tarefas paralelas, porque quase todas mexem nas mesmas automações. Cada tarefa só começa depois do commit da anterior.

- Fase 1 (sequencial, concluída): T1 → T2 → T3 → T4 → T5 → T6
- Evidência da Fase 1, relatada pelo dev e repetida pelo reviewer em fff6f9e: lint ok, `npm test` com 1239 testes sem falhas, `ai-sync --check` ok e actionlint limpo. O gate de cada tarefa não foi relatado. Não há typecheck.
- Fase 2 (sequencial, correções da revisão, concluída): T7 → T8 → T9 → T10 → T11. T12 é só esta especificação e já está feita.
- Evidência da Fase 2, relatada pelo dev em 041d851: lint ok, `npm test` com 1332 de 1332 testes, `ai-sync --check` ok e actionlint 1.7.12 sem achados.
- Fase 3 (sequencial, correções da segunda rodada de revisão, concluída): T13.
- Evidência da Fase 3, relatada em fb53d33: lint ok, `npm test` com 1341 de 1341 testes, `ai-sync --check` ok e actionlint 1.7.12 sem achados. Depois do complemento da T13, relatada em 3d25054: lint ok, `npm test` com 1344 de 1344 testes, `ai-sync --check` ok e actionlint 1.7.12 sem achados.
- Gate de fase, uma vez ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. O projeto não tem typecheck, build nem formatador.

A automação só fica coerente com as tarefas juntas. Como ela vale a partir da principal, os commits intermediários não afetam execuções reais. Os testes citados como alterados mudam porque a regra mudou, e não para passar. Nenhuma tarefa escreve comentário em código, cria etiqueta, dispara automação ou comenta em issue.

### Escolhas e limites das Fases 2 e 3

- A reclassificação não repõe o bloqueio já liberado, mesmo que o motivo novo seja outro: o texto do motivo varia a cada rodada e não dá para comparar com segurança. O comentário e o registro da execução contam isso (RN-10). A trava de mudança de risco no pull request é a segunda barreira. Substitui a escolha anterior, de retirar em silêncio. Decisão do team-lead, para o usuário conferir.
- Um motivo diferente só faz parar durante o trabalho do Jerry. Na reclassificação, só uma pergunta nova para a issue de novo.
- A marca de falha vai no próprio comentário de parada, e o comentário do Jerry continua único. Decisão do team-lead, para o usuário conferir.
- A pergunta repetida é reconhecida pelo texto, sem contar maiúsculas e espaços. Uma pergunta reescrita conta como nova.
- Quando o comentário falha, são desfeitas a "aguardando resposta" e, na classificação, todas as etiquetas postas. A troca de tamanho e a etiqueta da recusa por mudança em automação não são desfeitas.
- A neutralização de menções a pessoas vale para os comentários e o corpo do pull request, não para o título.
- Mudaram textos fixados por testes antigos, como manda RN-27.

## Tarefas

### T1: Vocabulário único e nova seleção

- O quê: criar o vocabulário de tamanhos, bloqueios e autores e aplicar as novas regras de escolha.
- Onde: `.github/issue-agent/issue-vocabulary.js` (novo), `.github/issue-agent/select-issues.js`, `.github/workflows/issue-claude-agent.yml` e `.github/workflows/issue-size-set.yml` (permissões de `select` e `chain`), `tests/issue-size-set-select.test.js`, `tests/issue-claude-agent-select.test.js`, `tests/issue-agent-select.test.js`, `tests/issue-automations.test.js` e os dois testes de workflow.
- Dev: Dev Ops
- Depende de: nada
- Reaproveita: `isBaseEligible`, `openDependencies`, `refusalReason`, `fetchAllPages` e `request`.
- Passos:
  1. Criar o módulo com os cinco tamanhos, as seis etiquetas de RN-05, os autores `claude[bot]`, `github-actions[bot]` e `jerry-the-helper[bot]` e a marca de classificação.
  2. Tirar de `selectSizeSet` o filtro pelo comentário antigo: só a etiqueta de tamanho impede nova classificação.
  3. No modo `agent`, aceitar PP e P e recusar outro tamanho ou qualquer bloqueio, com motivo próprio para bloqueio, M ou G, e XG.
  4. Aplicar o limite do dia só sem número informado: consultar as execuções de `issue-claude-agent.yml` do dia em Brasília, menos a atual, e contar as que têm o trabalho "Agente" não pulado. Falha na consulta encerra com erro. Dar `actions: read` ao `select` do agente; o `chain` já tem `actions: write`.
  5. Nos dois modos, conferir antes as etiquetas do repositório. Faltando alguma, encerrar com erro que lista os nomes, sem gerar saída de issue.
- Atende: RN-03, RN-06, RN-15, RN-16, RN-21, RN-22, CA-04, CA-05, CA-10, CA-19 a CA-22, CA-29
- Pronto quando: há teste para cada critério citado, incluindo a virada do dia em Brasília, execução em andamento, execução com trabalho pulado e pedido manual com bloqueio.
- Teste: unitário, com API simulada. Falha primeiro: "issue sem etiqueta de tamanho e com comentário de classificação antigo volta a ser classificada". Testes que mudam: "comentário de classificação do agente impede nova classificação" (RN-03), os que citam só P, M e G (RN-01, RN-15), as permissões exatas de `select` (RN-15) e o de `issue-automations.test.js` que lê a marca de classificação no script de seleção, que passa a lê-la no vocabulário (RN-21).
- Gate: `node --test tests/issue-size-set-select.test.js tests/issue-claude-agent-select.test.js tests/issue-agent-select.test.js tests/issue-automations.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e actionlint. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 6b06806; falhou antes: "issue sem etiqueta de tamanho e com comentário de classificação antigo volta a ser classificada"; gate final da Fase 1 no plano de execução)

### T2: Comentar como Jerry, com troca de autor em caso de recusa

- O quê: criar o envio de comentários com a identidade do Jerry e usá-lo no começo e no fim do trabalho.
- Onde: `.github/issue-agent/issue-comment.js` (novo), `.github/issue-agent/progress-comment.js`, `.github/workflows/issue-claude-agent.yml`, `tests/issue-comment.test.js` (novo), `tests/issue-claude-agent-progress-comment.test.js` e `tests/issue-claude-agent-workflow.test.js`.
- Dev: Dev Ops
- Depende de: T1
- Reaproveita: `fetchWithRetry`, `redact` de `execution-report.js` e a ação de token já fixada por commit.
- Passos:
  1. Criar as funções de criar, editar e apagar comentário, tentando `ISSUE_COMMENT_TOKEN` e trocando para `GITHUB_TOKEN` só nos casos do Desenho. O texto passa por `redact`.
  2. Fazer `progress-comment.js` usar esse envio e reconhecer falhas antigas da automação do GitHub e do Jerry pela marca de falha.
  3. Criar o trabalho `announce`, entre `select` e `agent`, que gera o token de issues e publica o começo. O identificador do comentário passa a sair dele, e `agent` roda mesmo que ele falhe.
  4. Em `publish`, gerar o token de issues em passo próprio, com `permission-issues: write`, `continue-on-error` e condição que rode também quando o agente falha. O token do pull request não muda.
  5. Tirar do `agent` o passo de começo e ajustar "Fatos de antes" e "Fim do acompanhamento".
- Atende: RN-19, RN-20, RN-21, CA-25 a CA-28
- Pronto quando: sem token e com 401, 403 e 404 o comentário sai uma vez pelo segundo autor; com falha incerta não há segunda tentativa por outro autor; a chave do aplicativo só aparece em `announce` e `publish`; nenhum token aparece em mensagem.
- Teste: unitário com API simulada e texto da automação. Falha primeiro: "com o aplicativo recusado, o comentário sai uma única vez pelo token do workflow". Testes que mudam por RN-19: "o acompanhamento começa depois da foto de antes e antes da ação, pelo token do workflow", o do segredo fora do passo que gera o token, o das permissões exatas e o do último passo.
- Gate: `node --test tests/issue-comment.test.js tests/issue-claude-agent-progress-comment.test.js tests/issue-claude-agent-workflow.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e actionlint. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 314c938; falhou antes: módulo inexistente; gate final da Fase 1 no plano de execução)

### T3: Classificar com cinco tamanhos e bloqueios

- O quê: fazer o Claude só gravar a classificação e uma etapa separada publicar etiquetas e comentário.
- Onde: `.github/issue-agent/size-set-prompt.md`, `.github/issue-agent/decision-message.js` (novo), `.github/issue-agent/publish-classification.js` (novo), `.github/workflows/issue-size-set.yml`, `tests/issue-size-set-publish.test.js` (novo), `tests/issue-size-set-prompt.test.js`, `tests/issue-size-set-workflow.test.js`, `tests/issue-final-check-refs.test.js` e `tests/issue-automations.test.js`.
- Dev: Dev Ops
- Depende de: T2
- Reaproveita: o vocabulário de T1, o envio de T2 e a passagem por artefato da #252.
- Passos:
  1. Reescrever as instruções: esforço (RN-01, RN-02, RN-04), bloqueios à parte, divisão no XG, decisão nas partes do Desenho e gravação de `classification.json` com a ferramenta de escrita. Nada de comentar nem pôr etiqueta.
  2. Criar `decision-message.js`, que valida `decision` e monta as seis partes, com a lista de etiquetas a retirar. Todo comentário que informa bloqueio, com ou sem pergunta, leva uma marca de bloqueio com os motivos.
  3. Criar `publish-classification.js`: valida item a item contra a lista pedida, relê a issue, pula a que já ganhou tamanho, põe tamanho e bloqueios e publica um comentário com a marca de classificação e o link. Se a issue já espera resposta, omite a pergunta.
  4. No workflow, liberar ao Claude só leitura e escrita de arquivo, deixar `classify` com `issues: read` e criar `publish` com `contents: read`, `issues: write`, cópia limpa e token de issues. O `chain` passa a depender também de `publish`.
  5. Dividir a conferência final: principal, branches e pull requests ficam em `classify`; etiquetas e comentários vão para `publish`, contra uma foto tirada ali, aceitando novos bloqueios e exatamente um comentário novo por issue publicada.
- Atende: RN-01 a RN-09, RN-17, RN-19, RN-22, CA-01 a CA-09, CA-30, CA-31
- Pronto quando: há teste para item inválido no meio da lista, issue fora da lista pedida, XG sem divisão, issue que já espera resposta, reclassificação com comentário antigo de cada autor e comentário que não sai; a lista de proibições continua igual nas duas automações.
- Teste: unitário com API simulada e texto da automação. Falha primeiro: "issue pequena que mexe em automação recebe tamanho P e a etiqueta de bloqueio". Testes que mudam: as guardas "na dúvida entre P e M, M", "workflows e automações são sempre M", "apagar arquivo é M", "mudança major pela regra de versão é M" e "você só define o tamanho" (RN-01, RN-05); "a ferramenta liberada é exatamente a do contrato" e as permissões (RN-19); a conferência final (RN-03, RN-05).
- Gate: `node --test tests/issue-size-set-publish.test.js tests/issue-size-set-prompt.test.js tests/issue-size-set-workflow.test.js tests/issue-final-check-refs.test.js tests/issue-automations.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e actionlint. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 1f57e1c; falhou antes: módulo inexistente; gate final da Fase 1 no plano de execução)

### T4: Parar, perguntar e retomar durante o trabalho

- O quê: fazer o Jerry entregar bloqueio, tamanho corrigido ou problema em arquivo, e a etapa de publicação aplicar o resultado.
- Onde: `.github/issue-agent/agent-prompt.md`, `.github/issue-agent/package-work.js`, `.github/issue-agent/publish-agent-result.js` (novo), `.github/issue-agent/open-pull-request.js` (`checkSize` e resultado presente), `.github/issue-agent/issue-context.js`, `.github/workflows/issue-claude-agent.yml` e os testes `issue-claude-agent-prompt`, `-package-work`, `-publish-result` (novo), `-open-pull-request`, `-workflow` e `issue-agent-context`.
- Dev: Dev Ops
- Depende de: T3
- Reaproveita: `decision-message.js`, o envio de T2, `copyRegularFile` e o arquivo `agent-commented`.
- Passos:
  1. Reescrever as instruções: PP e P, motivos de bloqueio, decisão importante ou dúvida pequena, issue maior e problema técnico. Os casos de parada gravam `agent-result.json`, sem comentar nem mexer em etiqueta. Bloqueio já comentado e sem a etiqueta está liberado e não para de novo.
  2. Levar `agent-result.json` no pacote e criar `publish-agent-result.js`, que valida, relê a issue, aplica etiquetas (no tamanho, põe o novo e depois tira o antigo), comenta uma vez e grava `agent-commented` só se o comentário saiu.
  3. Fazer `open-pull-request.js` não abrir nada quando há resultado de parada, legível ou não, e aceitar só PP ou P sem bloqueio no momento de publicar.
  4. Incluir no contexto filtrado os comentários com a marca de bloqueio feitos por autor reconhecido do tipo robô.
  5. No workflow, tirar do Claude os comandos de comentar e etiquetar, deixar `agent` com `issues: read`, trocar "Registro do comentário do agente" pela publicação do resultado e ajustar a conferência final aos cinco tamanhos, aos bloqueios e à marca `agent-commented`.
- Atende: RN-06 a RN-11, RN-18, RN-19, RN-23, CA-07 a CA-09, CA-11 a CA-13, CA-23, CA-24, CA-27, CA-30, CA-31
- Pronto quando: há teste para cada `kind`, resultado ilegível, resultado junto com descrição, bloqueio posto pelo dono durante o trabalho, issue que já espera resposta, retomada de bloqueio com e sem pergunta e comentário imitado; a execução sem pull request e sem explicação continua reprovada; as instruções mantêm uma rodada de revisão.
- Teste: integração na publicação, com repositório local e API simulada, e unitário no texto. Falha primeiro: "bloqueio com decisão gera um comentário com as seis partes, a etiqueta e nenhum pull request". Testes que mudam: as guardas que citam trocar P por M, "major nunca é P" e comentar na issue (RN-05, RN-18, RN-19); "a edição de issue só pode pôr e tirar etiquetas", a contagem de comentários por autor e a conferência "exige Size P ou M" (RN-01, RN-19).
- Gate: `node --test "tests/issue-*.test.js"`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e actionlint. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 08aba36; falhou antes: módulo inexistente; gate final da Fase 1 no plano de execução)

### T5: Trava de mudança de risco

- O quê: abrir como rascunho, com avisos, o pull request que traz mudança de risco.
- Onde: `.github/issue-agent/risk-check.js` (novo), `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/progress-comment.js`, `.github/workflows/issue-claude-agent.yml` e os testes `issue-claude-agent-risk-check` (novo), `-open-pull-request`, `-progress-comment` e `-workflow`.
- Dev: Dev Ops
- Depende de: T4
- Reaproveita: `branchFiles`, que hoje descarta a origem da renomeação e precisa devolvê-la, e o modelo do aviso "sem revisão".
- Passos:
  1. Criar `risk-check.js`, que recebe os arquivos mudados e o tipo da nota e devolve os motivos em linguagem simples. Áreas: `.github/`, `.githooks/`, `bin/`, `hooks/`, `templates/`, `scripts/`, `package.json`, `package-lock.json`, `.changeset/config.json` e `.claude/settings.json`; mais arquivo apagado ou renomeado e nota `major`.
  2. Antes do envio, recusar mudança em `.github/workflows/`, com motivo claro e a indicação da execução, e guardar o pacote por 7 dias.
  3. Com risco, criar com `draft: true`, " (mudança de risco)" no fim do título e o aviso no topo da descrição, junto do "sem revisão" quando houver.
  4. Expor o risco como saída do passo de abertura, também quando o pull request já existia, e levá-la ao fim do acompanhamento.
  5. Dizer no comentário final que o pull request saiu como rascunho e por quê, sem tratar como falha.
- Atende: RN-12 a RN-14, RN-23, CA-14 a CA-18
- Pronto quando: há teste para cada área, para renomeação nos dois sentidos, para os dois avisos juntos e para mudança comum, que sai como hoje; na recusa do passo 2 a branch não chega ao destino do teste; o vínculo com a issue e a linha fixa do fim continuam.
- Teste: unitário na regra e integração na abertura. Falha primeiro: "mudança no sincronizador abre o pull request como rascunho com aviso". Testes que mudam: "o agente empacota o trabalho depois de rodar e o guarda por um dia" (RN-14) e, se preciso, os dados enviados na criação (RN-12).
- Gate: `node --test tests/issue-claude-agent-risk-check.test.js tests/issue-claude-agent-open-pull-request.test.js tests/issue-claude-agent-progress-comment.test.js tests/issue-claude-agent-workflow.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e actionlint. Sem typecheck no projeto.
- Modelo: padrao
- Ajuste: T7 muda a regra dos arquivos gerados e a leitura da nota (RN-13, D-08).
- Status: feita (commit af51d8a; falhou antes: "mudança no sincronizador abre o pull request como rascunho com aviso"; gate final da Fase 1 no plano de execução)

### T6: Atualizar o guia e criar a nota de mudança

- O quê: descrever o novo comportamento no guia do repositório e criar a nota de mudança vazia.
- Onde: `.claude/CLAUDE.md` (linha das automações do agente de issues) e `.changeset/feat-253-tamanhos-e-bloqueios.md` (só as duas linhas de três hifens).
- Dev: Dev Ops
- Depende de: T5
- Reaproveita: o formato de nota vazia do guia. A nota é vazia porque a mudança é só de automação e testes, e nada dela vai no pacote publicado.
- Passos:
  1. Trocar no guia "P, M, G" pelos cinco tamanhos, com bloqueios, limite de uma por dia, rascunho em mudança de risco e comentários como Jerry.
  2. Trocar a frase "Mudança major nunca é P para o agente de issues" pela regra do bloqueio.
  3. Criar a nota vazia.
- Atende: RN-01, RN-05, RN-12, RN-15, RN-19
- Pronto quando: o guia não cita mais a regra antiga e a nota existe.
- Teste: nenhum, só texto.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Sem typecheck no projeto.
- Modelo: economico
- Status: feita (commit fff6f9e; só texto, sem teste; gate final da Fase 1 no plano de execução)

### T7: Ajustar a regra de mudança de risco

- O quê: não tratar como risco o arquivo gerado igual à fonte e reconhecer melhor a nota de mudança.
- Onde: `.github/issue-agent/risk-check.js`, `.github/issue-agent/open-pull-request.js`, `tests/issue-claude-agent-risk-check.test.js` e `tests/issue-claude-agent-open-pull-request.test.js`.
- Dev: Dev Ops
- Depende de: T6
- Reaproveita: `isValidChangesetNote` de `scripts/changeset-note.js`, `branchFiles`, `noteTypeIn` e o grupo `github` do catálogo.
- Passos:
  1. Ler do `catalog.json` da cópia confiável (a principal) os destinos em `.github/` cuja fonte está em `rules/`.
  2. Comparar, na branch do Jerry, o conteúdo do destino com o da fonte. Igual não é risco; diferente, apagado ou renomeado é.
  3. Tratar como risco a nota que `isValidChangesetNote` recusa, com motivo em linguagem simples.
  4. Reconhecer `major` com aspas, com comentário na linha ou depois de outro pacote.
- Atende: RN-13, CA-14, CA-15, CA-32, CA-33
- Pronto quando: há teste para arquivo gerado igual, diferente, apagado e renomeado, para catálogo alterado na branch, para nota inválida, vazia e válida e para as três formas de `major`.
- Teste: unitário e integração na abertura. Falha primeiro: "arquivo gerado igual à fonte não é mudança de risco".
- Gate: `node --test tests/issue-claude-agent-risk-check.test.js tests/issue-claude-agent-open-pull-request.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit cac6f8a, mais o teste em 041d851; falharam antes: "mudança na regra com o arquivo gerado igual não abre rascunho" e "major é reconhecido com aspas, com comentário na linha ou depois de outro pacote"; gate final da Fase 2 no plano de execução)

### T8: Corrigir classificação, bloqueios e perguntas

- O quê: aplicar D-01 e D-02 e as regras de comentário nos dois publicadores, o da classificação e o do resultado do trabalho.
- Onde: `.github/issue-agent/size-set-prompt.md`, `.github/issue-agent/agent-prompt.md`, `.github/issue-agent/decision-message.js`, `.github/issue-agent/publish-classification.js`, `.github/issue-agent/publish-agent-result.js`, `.github/issue-agent/issue-context.js` (se preciso), `.github/issue-agent/select-issues.js`, `.github/issue-agent/open-pull-request.js` (`checkSize`) e os testes `issue-claude-agent-select`, `issue-claude-agent-open-pull-request`, `issue-size-set-prompt`, `issue-size-set-publish`, `issue-claude-agent-prompt`, `issue-claude-agent-publish-result` e `issue-agent-context`.
- Dev: Dev Ops
- Depende de: T7
- Reaproveita: `decisionProblems`, `neutralizeMarks`, `blockMark`, `findBlockMarks`, `removalText` e o envio de T2.
- Passos:
  1. Pôr nas instruções a referência de tamanhos de RN-04 e o uso de "aguardando resposta" sozinha quando só falta a decisão.
  2. Trocar `blocks` pelo formato com `label` e `reason` e mostrar uma frase por bloqueio, com a lista exata de etiquetas a retirar.
  3. Limitar a 5 o número de opções (D-09), também nas instruções, e o tamanho total do comentário a 65.536 caracteres, conferindo antes de pôr etiquetas.
  4. Neutralizar menções a usuários em todos os textos vindos do Jerry.
  5. Se o comentário falhar pelos dois autores, terminar com falha visível. Na classificação, não deixar nenhuma etiqueta posta nesta execução, nem a de tamanho. Na parada do Jerry, retirar a "aguardando resposta" posta nesta execução, não abrir pull request e contar como tentativa que falhou (D-11, D-13).
  6. Avisar cada issue pedida que não veio no resultado e exigir exatamente uma etiqueta de tamanho ao escolher e ao publicar o trabalho, com o motivo (D-10).
  7. Com "aguardando resposta" posta à mão, sem pergunta anterior do Jerry, não falar em pergunta repetida.
  8. Na reclassificação, comparar com os bloqueios já comentados e sem etiqueta: não repor nem perguntar de novo.
- Atende: RN-04, RN-08 a RN-10, RN-24 a RN-26, CA-08, CA-09, CA-11, CA-31, CA-31a, CA-34 a CA-38, CA-37a
- Pronto quando: cada passo tem teste nos dois publicadores, quando se aplica aos dois, incluindo "aguardando resposta" que já existia e não pode ser retirada na falha, issue sem tamanho e com dois tamanhos, e classificação que volta à fila depois da falha do comentário.
- Teste: unitário com API simulada e texto das instruções. Falha primeiro: "classificação com comentário recusado pelos dois autores não deixa etiqueta de tamanho na issue". Testes que mudam: os que usam `blocks` como lista de textos (RN-24) e os que fixam a referência antiga de tamanhos (RN-04).
- Gate: `node --test tests/issue-claude-agent-select.test.js tests/issue-claude-agent-open-pull-request.test.js tests/issue-size-set-prompt.test.js tests/issue-size-set-publish.test.js tests/issue-claude-agent-prompt.test.js tests/issue-claude-agent-publish-result.test.js tests/issue-agent-context.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 62393d1; falhou antes: "classificação com comentário recusado pelos dois autores não deixa etiqueta de tamanho na issue"; gate final da Fase 2 no plano de execução)

### T9: Corrigir as mensagens ao dono

- O quê: fazer cada mensagem dizer o que aconteceu e como recuperar o trabalho.
- Onde: `.github/issue-agent/progress-comment.js`, `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/publish-agent-result.js`, `.github/issue-agent/publish-classification.js`, `.github/issue-agent/decision-message.js`, `.github/issue-agent/select-issues.js`, `.github/workflows/issue-claude-agent.yml` e os testes de cada um.
- Dev: Dev Ops
- Depende de: T8
- Reaproveita: `describeOutcome`, `reportFailure`, `checkWorkflowFiles`, `ARTIFACT_NAME` e `ARTIFACT_DAYS`.
- Passos:
  1. Com resultado de parada inválido ou tamanho trocado pelo dono, dizer que não pôde ser lido, se há branch ou decisão legível e que o pacote fica guardado por 7 dias.
  2. Na recusa do pull request (rascunho, 403 ou envio), dizer que o trabalho está no pacote, por quanto tempo e como recuperar.
  3. Com pull request já aberto, só dizer que é rascunho se ele for.
  4. Pôr "Para o Jerry retomar" depois da pergunta e só em PP e P. Nos outros tamanhos, dizer quais etiquetas retirar sem prometer retomada.
  5. Citar PP onde o texto só fala em P e os cinco tamanhos na mensagem de recusa.
  6. Corrigir a pontuação duplicada em "vantagens: X.. Riscos".
- Atende: RN-09, RN-14, RN-27, CA-39 a CA-42
- Pronto quando: há teste para cada mensagem, com e sem branch e com e sem decisão legível.
- Teste: unitário e integração na abertura. Falha primeiro: "resultado de parada inválido não diz que o agente terminou sem fazer nada". Mudam os testes que fixam os textos antigos (RN-27).
- Gate: `node --test "tests/issue-*.test.js"`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 14c9187; falhou antes: "resultado de parada inválido não diz que o agente terminou sem fazer nada"; gate final da Fase 2 no plano de execução)

### T10: Ajustar a fila

- O quê: pôr as issues que falharam atrás das não tentadas e bloquear a recusada por mexer em automação.
- Onde: `.github/issue-agent/select-issues.js`, `.github/issue-agent/open-pull-request.js`, `.github/issue-agent/publish-agent-result.js` ou a etapa de publicação que couber, `.github/workflows/issue-claude-agent.yml` e os testes `issue-claude-agent-select`, `issue-agent-select`, `issue-claude-agent-open-pull-request`, `issue-claude-agent-publish-result` e `issue-claude-agent-workflow`.
- Dev: Dev Ops
- Depende de: T9
- Reaproveita: `FAILURE_MARK` e a marca de falha resolvida de `progress-comment.js`, `byOldest`, `touchesWorkflows` e `blockMark`.
- Passos:
  1. Na escolha automática, ordenar primeiro as issues sem falha em aberto e depois as que têm a marca de falha de autor reconhecido, cada grupo da mais antiga para a mais nova. Não criar estado novo.
  2. Na recusa por mudança em `.github/workflows/`, pôr "Bloqueio: segurança ou automação" e comentar o motivo, com a marca de bloqueio e a forma de recuperar o trabalho. O comentário diz que o time precisa fazer a mudança e que tirar o bloqueio não resolve, sem o texto "Para o Jerry retomar" (D-12).
- Atende: RN-14, RN-15, CA-17, CA-19
- Pronto quando: há teste para falha em aberto, falha resolvida, marca imitada por outra pessoa, fila só com falhas e recusa com etiqueta e comentário; o pedido manual não muda.
- Teste: unitário com API simulada e integração na abertura. Falha primeiro: "issue que falhou na última tentativa fica atrás da não tentada mais nova".
- Gate: `node --test "tests/issue-*.test.js"`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit 844e6df; falhou antes: "issue que falhou na última tentativa fica atrás da não tentada mais nova"; gate final da Fase 2 no plano de execução)

### T11: Fixar a origem da automação e a regra da revisão

- O quê: fazer os trabalhos com a chave do aplicativo partirem da principal e esclarecer nas instruções o que não é desistência.
- Onde: `.github/workflows/issue-claude-agent.yml`, `.github/workflows/issue-size-set.yml`, `.github/issue-agent/agent-prompt.md`, `tests/issue-claude-agent-workflow.test.js`, `tests/issue-size-set-workflow.test.js` e `tests/issue-claude-agent-prompt.test.js`.
- Dev: Dev Ops
- Depende de: T10
- Reaproveita: o `ref: main` já usado nas etapas de publicação.
- Passos:
  1. Usar `ref: main` em todo trabalho que recebe a chave do aplicativo, inclusive `announce`.
  2. Nas instruções, dizer que falha do reviewer ou comando negado durante a revisão não é desistência e não grava `agent-result.json`. Fora da revisão, comando negado continua sendo parada.
- Atende: RN-28, RN-29, CA-43, CA-44
- Pronto quando: um teste percorre os trabalhos que usam a chave e exige `ref: main`, e outro fixa as duas regras nas instruções, sem trechos que se contradigam.
- Teste: unitário sobre o texto da automação e das instruções. Falha primeiro: "todo trabalho com a chave do aplicativo parte da principal".
- Gate: `node --test tests/issue-claude-agent-workflow.test.js tests/issue-size-set-workflow.test.js tests/issue-claude-agent-prompt.test.js`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commit e1215a9; falhou antes: "todo trabalho com a chave do aplicativo parte da principal"; gate final da Fase 2 no plano de execução)

### T12: Escrever o roteiro do dono

- O quê: deixar nesta especificação os comandos e passos do dono.
- Onde: seção "Passos do dono" desta especificação.
- Dev: nenhum, só a especificação
- Depende de: nada
- Reaproveita: o roteiro enviado pelo team-lead.
- Atende: RN-22, RN-30
- Pronto quando: a seção traz os comandos, e ninguém do time os rodou.
- Teste: nenhum, só texto.
- Gate: nenhum além da leitura.
- Modelo: economico
- Status: feita (neste documento)

### T13: Corrigir os achados da segunda rodada de revisão

- O quê: acertar a fila, a reclassificação, as menções, as instruções de revisão e as mensagens de tamanho.
- Onde: `decision-message.js`, `issue-context.js`, `publish-agent-result.js`, `publish-classification.js`, `open-pull-request.js`, `agent-prompt.md` e `select-issues.js`, todos em `.github/issue-agent/`; `.github/workflows/issue-claude-agent.yml`; e, em `tests/`, `issue-claude-agent-publish-result`, `issue-size-set-publish`, `issue-claude-agent-open-pull-request`, `issue-claude-agent-prompt`, `issue-claude-agent-select` e `issue-claude-agent-workflow`.
- Dev: Dev Ops
- Depende de: T11
- Reaproveita: a marca de falha da fila (T10), as marcas de bloqueio e a neutralização de menções (T8).
- Passos:
  1. Pôr a issue da parada técnica do Jerry atrás das não tentadas.
  2. Na reclassificação, contar no comentário o bloqueio já liberado, com o motivo atual, e descartar só a pergunta repetida.
  3. Nas instruções, mandar parar sem gravar a descrição quando as checagens falham depois da correção da revisão, e deixar o pull request sem revisão só para quando o revisor não respondeu.
  4. Neutralizar menções também no corpo do pull request, sem mudar o título.
  5. Citar PP no campo da execução manual e recusar etiqueta de tamanho desconhecida como não reconhecida.
  6. Complemento: dizer também no registro da execução, em uma linha, qual bloqueio liberado ficou de fora, o motivo atual e como repor.
  7. Complemento: na parada explicada que deixou branch com trabalho, dizer que ele fica guardado por 7 dias e como recuperar.
  8. Complemento: nas instruções da classificação, dizer que pergunta já respondida não se refaz com outras palavras. Limite aceito pelo team-lead: a pergunta repetida é reconhecida só pelo mesmo texto, porque assim o erro fica para o lado de perguntar. Esse limite deve constar no pull request.
- Atende: RN-10, RN-15, RN-23, RN-25 a RN-28, CA-19, CA-36, CA-37b, CA-38, CA-38a, CA-39a, CA-43a
- Pronto quando: cada passo tem teste que falhava antes, e há testes para desfazer só a espera e para arquivo renomeado.
- Teste: unitário com API simulada, integração na abertura e texto das instruções. Os que falharam primeiro estão no Status.
- Gate: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.12`. Sem typecheck no projeto.
- Modelo: padrao
- Status: feita (commits 6764dd3, passos 1 e 2, mais o teste de desfazer só a espera; ed45698, passo 3; f419624, passo 4, mais o teste de arquivo renomeado; fb53d33, passo 5. Falharam antes: "parada técnica do agente põe a issue atrás da não tentada na fila", "na reclassificação, uma pergunta nova para a issue de novo", "checagens que falham depois da correção não deixam gravar a descrição", "o corpo do pull request não notifica pessoas e o título fica como está" e "tamanho que não existe é recusado como não reconhecido". Cada correção foi provada por mutação: 11 mutações, todas derrubadas. Complemento: a95cb94, passo 6; 3d25054, passo 7. Falharam antes: "o registro da execução diz qual bloqueio ficou de fora, o motivo atual e como repor, em uma linha" e "parada que deixou branch com trabalho diz por quanto tempo fica guardado e como recuperar". Mais 4 mutações, todas derrubadas. Segundo complemento: 6054e37, passo 8. Falhou antes: "as instruções trazem a guarda: pergunta respondida não se refaz com outras palavras". Gate: lint ok, `npm test` 1345/1345, `ai-sync --check` ok e actionlint 1.7.12 ok. Gate final da Fase 3 no plano de execução)

## Passos do dono

Só o dono roda estes comandos: nenhum agente os executa. O pull request aponta para esta seção em linguagem simples, sem repetir os comandos.

Antes do merge, criar as etiquetas:

```bash
R=felipe-sant/claude-kit
gh label create "Size: PP" --repo $R --color C2E0C6 --description "Ajuste pontual, um só resultado"
gh label create "Size: XG" --repo $R --color 5319E7 --description "Não cabe em uma entrega: dividir"
gh label create "aguardando resposta" --repo $R --color FBCA04 --description "Falta uma decisão do dono"
for name in "mudança que quebra" "segurança ou automação" "apagar arquivo" "não reproduz" "problema que voltou"; do gh label create "Bloqueio: $name" --repo $R --color D93F0B --description "O Jerry não pega enquanto existir"; done
gh label list --repo $R --limit 100
```

Antes do merge, conferir nas configurações do app do Jerry (Developer settings, GitHub Apps, Permissions) se há "Issues: Read and write" e, na instalação do repositório, se a permissão nova foi aceita. Não há comando pronto para isso sem a chave do app.

Na reclassificação final (no encerramento da #254), listar o que será afetado (só leitura):

```bash
gh api graphql -f query='query { repository(owner: "felipe-sant", name: "claude-kit") { issues(states: OPEN, first: 100, orderBy: {field: CREATED_AT, direction: ASC}) { pageInfo { hasNextPage } nodes { number authorAssociation assignees(first: 1) { totalCount } closedByPullRequestsReferences(first: 1, includeClosedPrs: true) { totalCount } labels(first: 50) { nodes { name } } } } } }' > issues.json
SIZED='.data.repository.issues.nodes[] | select(any(.labels.nodes[].name; startswith("Size:")))'
ELIGIBLE='(.authorAssociation == "OWNER" or .authorAssociation == "MEMBER" or .authorAssociation == "COLLABORATOR") and .assignees.totalCount == 0 and .closedByPullRequestsReferences.totalCount == 0'
echo "Há mais de 100 issues abertas: $(jq '.data.repository.issues.pageInfo.hasNextPage' issues.json)"
echo "Ficam com o tamanho atual:"
jq -r "$SIZED | select(($ELIGIBLE) | not) | .number" issues.json
echo "Serão reclassificadas nesta rodada:"
jq -r "[$SIZED | select($ELIGIBLE) | .number][:10][]" issues.json
```

Depois de conferir a lista, retirar o tamanho de até 10 (repetir a cada rodada de classificação):

```bash
jq -r "[$SIZED | select($ELIGIBLE) | .number][:10][]" issues.json | while read -r number; do
  labels=$(jq -r --argjson number "$number" '.data.repository.issues.nodes[] | select(.number == $number) | [.labels.nodes[].name | select(startswith("Size:"))] | join(",")' issues.json)
  gh issue edit "$number" --repo felipe-sant/claude-kit --remove-label "$labels"
done
```

Ao repetir em outra rodada, não use a lista do mesmo jeito: as issues já reclassificadas voltam a ter tamanho e seriam escolhidas de novo. Mantenha o `issues.json` da primeira vez e troque `[:10]` por `[10:20]`, depois `[20:30]`, e assim por diante, nos dois comandos.

Outros passos:

- Antes do merge, atualizar as descrições de "Size: P", "Size: M" e "Size: G", que ainda falam de quem resolve, e não de esforço.
- Depois do merge, acompanhar a primeira classificação e o primeiro trabalho e conferir o autor dos comentários.

Sem as etiquetas, a classificação e o trabalho param com aviso. Sem a permissão do aplicativo, os comentários saem pela automação do GitHub. Até a reclassificação, as issues antigas ficam com o tamanho atual.

## Dúvidas

Nenhuma impede o trabalho. Cada uma em aberto traz o que as tarefas adotam até haver resposta.

Do product-owner:

- D-01 (decidida, relatada pelo team-lead): Os tamanhos seguem a referência aproximada de RN-04, sem contar arquivos gerados.

Só o usuário responde:

- D-02 (decidida, relatada pelo team-lead): Quando só falta uma decisão do dono, a issue recebe apenas "aguardando resposta", e tirá-la basta para retomar. As etiquetas "Bloqueio: ..." são para os outros bloqueios, e o comentário diz exatamente quais tirar.
- D-03 (muda o escopo): "Uma por dia" deve barrar também o pedido manual com o número da issue? As tarefas adotam que não: o pedido passa, mas conta no dia.
- D-04 (diverge do pedido): Mudança nos arquivos de automação não sai nem como rascunho (RN-14). A especificação supõe que o GitHub recusa esse envio pela automação, o que não foi testado aqui. Pode ser assim, com aviso na issue e trabalho guardado por 7 dias?
- D-05 (muda a #252): A chave do aplicativo, que ficava só na publicação, passa a ser usada também no começo do trabalho e na publicação da classificação, para o comentário sair como Jerry. Nunca fica junto do Claude. Tudo bem?
- D-06: Sem a permissão do aplicativo, os comentários saem todos pela automação do GitHub, inclusive os que hoje saem como Claude. Tudo bem?
- D-07: Ao tirar a etiqueta de tamanho, a nova classificação pode esperar a próxima rodada, diária ou manual? As tarefas adotam que sim.
- D-08 (decidida em parte, relatada pelo team-lead): Arquivo gerado igual à fonte das regras não é risco, e nota fora do formato do projeto é (T7). O resto da lista de RN-13 continua como proposta.
- D-09 (decidida pela orchestrator, para o usuário conferir): Uma pergunta tem até 5 opções.
- D-10 (decidida pela orchestrator, para o usuário conferir): A issue precisa ter exatamente uma etiqueta de tamanho. Com nenhuma ou mais de uma, o Jerry não a pega nem publica, e explica.
- D-11 (decidida pela orchestrator, para o usuário conferir): Na classificação, se o comentário falhar, nem o tamanho é aplicado, e a próxima rodada tenta de novo. Na parada do Jerry, "aguardando resposta" é desfeita, a falha fica à vista, não sai pull request e conta como tentativa que falhou.
- D-12 (decidida pela orchestrator, para o usuário conferir): Na recusa por mexer nas automações do GitHub, o comentário diz que o time precisa fazer a mudança e que tirar o bloqueio não resolve.
- D-13: A fila reconhece a tentativa que falhou por uma marca em comentário (T10). Se o GitHub recusar também a atualização do comentário de acompanhamento, a marca não é gravada e a issue não vai para trás da fila. As tarefas adotam gravar a marca nesse comentário sempre que possível e aceitar esse caso raro. Serve?
