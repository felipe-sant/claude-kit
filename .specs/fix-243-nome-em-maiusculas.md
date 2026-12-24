# O sincronizador cria um segundo arquivo quando o existente só difere em maiúsculas

> Status: resolvida (aprovada pelo usuário em 2026-12-24, com todas as recomendações; reviewer-2 aprovou em 9a945c2, sem achado que bloqueie)
> Tipo: bug
> Tamanho: media
> Branch: fix/243-nome-em-maiusculas
> Criada em: 2026-12-24

Issue: #243 de felipe-sant/claude-kit.

Nesta especificação, **variante** é um arquivo ou pasta que está no lugar do item do kit e cujo nome só difere em maiúsculas e minúsculas.

## Comportamento observado

O sincronizador só reconhece conflito quando o nome é exatamente igual. Com uma variante do usuário, cria o arquivo do kit ao lado, sem aviso.

## Comportamento esperado

A variante é tratada como o mesmo arquivo: o kit avisa o conflito e não cria o segundo. Sem a opção de forçar, nada do usuário é alterado ou apagado.

## Impacto

- O projeto fica com dois modelos e não se sabe qual vale.
- Os dois não cabem na mesma pasta em computadores que não diferenciam maiúsculas, o que atrapalha baixar o repositório. Isso vale para os arquivos do GitHub e para os do Claude.

## Como reproduzir

1. Em uma pasta vazia, crie `.github/PULL_REQUEST_TEMPLATE.md` com um texto seu.
2. Rode o `ai-sync`: surge `.github/pull_request_template.md` ao lado, sem aviso.
3. Rode com `--force`: os dois continuam, sem aviso.

## Evidência

- Reproduzido no Linux com o comando real: ocorre com o modelo de pull request, o arquivo de contribuição, os modelos de issue, um agente, uma skill e a pasta do GitHub com outra caixa. Com uma variante que é link para fora do projeto, o kit também cria o segundo arquivo; o link e o alvo ficam intactos.
- Simulado no Linux, sem macOS real: em sistema que não diferencia maiúsculas, o kit não cria o segundo e avisa, mas cita o nome do kit. Com a opção de forçar, troca o conteúdo e mantém o nome do usuário. Ao sincronizar esse projeto depois no Linux, cria o segundo arquivo.
- Documentação do GitHub: o nome do arquivo de contribuição não diferencia maiúsculas. A página do modelo de pull request não trata disso; a fonte para ele é a issue.

## Causa suspeita

Hipótese, apoiada na leitura do código: o sincronizador pergunta ao sistema se o nome exato existe, em vez de olhar os nomes que estão na pasta.

## Regras

- RN-01 (issue; pedido): uma variante única, sem o arquivo de nome exato, segue as mesmas regras do arquivo de nome igual, no nome real dela: igual ao do kit, passa a ser acompanhada; intacta desde a instalação, é atualizada; diferente, é preservada com aviso. O kit nunca cria o segundo arquivo nem muda o nome do existente.
- RN-02 (pedido): vale para todos os arquivos que o kit entrega, do GitHub e do Claude.
- RN-03 (pedido): o aviso cita o nome real do arquivo e o nome usado pelo kit. As listas do resultado mostram o nome real.
- RN-04 (usuário, 2026-12-24): com a opção de forçar, a variante única recebe o conteúdo do kit e mantém o próprio nome.
- RN-05 (pedido): com mais de uma variante e sem o nome exato, o kit não cria, não escolhe e não altera nenhuma, mesmo ao forçar. Avisa listando todas.
- RN-06 (usuário, 2026-12-24): com o nome exato e variantes juntos, o de nome exato segue como hoje e as variantes nunca são tocadas, mesmo ao forçar. A cada sincronização, um aviso diz que há dois, qual é o do kit e que o usuário deve ficar com um só. Exceção: ao forçar, se o nome exato (arquivo ou pasta) é um link que leva à variante, direto, por uma cadeia de links ou por uma pasta-mãe ligada, é conflito, e o kit avisa e não grava nada; sem forçar, segue como hoje. (Exceção incluída depois da aprovação, por decisão da orchestrator após a revisão.)
- RN-07 (usuário, 2026-12-24): quando uma pasta do caminho é variante, o kit não cria a pasta paralela nem grava, altera ou remove nada dentro dela, mesmo ao forçar. Mostra um único aviso por pasta, pedindo para renomeá-la, e mantém o que já estava registrado. Se a pasta de nome exato também existir, ela segue como hoje, com o aviso de que há duas.
- RN-08 (pedido): variante que é link para fora do projeto ou quebrado recebe o aviso de link de hoje e nada é gravado. Vale também para pasta variante. Link para dentro segue as regras do arquivo, salvo a exceção da RN-06. (Pasta e exceção incluídas depois da aprovação.)
- RN-09 (pedido): item que saiu do catálogo só é removido se estiver igual ao que foi instalado, no nome real. Havendo o nome exato, só ele pode ser removido.
- RN-10 (esta especificação): se o kit mudar só a caixa do nome de um item, o arquivo instalado continua acompanhado e não é removido como se tivesse saído do catálogo.
- RN-11 (pedido): o formato do registro não muda, e ele guarda sempre o nome usado pelo kit.

## Critérios de aceite

- CA-01 (RN-01, RN-02, RN-03): QUANDO só existe uma variante diferente do arquivo do kit, sem registro, ENTÃO o sistema DEVE deixá-la intacta, não criar o segundo, não registrá-la e avisar com os dois nomes. DEVE valer para modelo de pull request, contribuição, modelo de issue, agente, regra, skill e gancho, e repetir o mesmo resultado na sincronização seguinte.
- CA-02 (RN-01, RN-11): QUANDO a variante é igual ao arquivo do kit ENTÃO o sistema DEVE passar a acompanhá-la sem alterá-la, e a sincronização seguinte DEVE dizer que está tudo em dia, sem removê-la.
- CA-03 (RN-01): QUANDO o usuário só trocou a caixa do nome de um arquivo instalado e o kit tem versão nova ENTÃO o sistema DEVE atualizá-lo no nome atual, sem criar outro.
- CA-04 (RN-01): QUANDO há registro e a variante difere do instalado e do kit ENTÃO o sistema DEVE preservá-la com o aviso de arquivo editado e manter o registro. Isso inclui o usuário que apagou a cópia do kit e ficou com a sua.
- CA-05 (RN-04): QUANDO a sincronização é forçada com uma variante única ENTÃO o sistema DEVE trocar o conteúdo, manter o nome, deixar um arquivo só e listá-lo como sobrescrito. A sincronização seguinte DEVE ficar em dia.
- CA-06 (RN-05): QUANDO há duas variantes sem o nome exato ENTÃO o sistema DEVE deixar as duas intactas, não criar outro e citar ambas no aviso, com e sem forçar.
- CA-07 (RN-06): QUANDO existem o nome exato e uma variante ENTÃO o sistema DEVE tratar o exato como hoje, manter a variante intacta e avisar que há dois, em toda sincronização, com e sem forçar. QUANDO a sincronização é forçada e o nome exato, de arquivo ou de pasta, é um link que leva à variante ENTÃO DEVE avisar o conflito, não gravar nada e manter o registro. (Segunda parte incluída depois da aprovação.)
- CA-08 (RN-07): QUANDO a pasta do GitHub, de modelos, de agentes ou de uma skill é variante ENTÃO o sistema DEVE não criar outra pasta nem mexer dentro dela, manter o registro e mostrar um aviso por pasta, com e sem forçar.
- CA-09 (RN-08): QUANDO a variante, arquivo ou pasta, é link para fora ou quebrado ENTÃO o sistema DEVE mostrar o aviso de link e não alterar link nem alvo, com e sem forçar. QUANDO é um arquivo com link para dentro ENTÃO DEVE seguir CA-01 e CA-05. (Pasta incluída depois da aprovação.)
- CA-10 (RN-09): QUANDO um item sai do catálogo ENTÃO o sistema DEVE remover a variante registrada e intacta, manter a editada e, havendo os dois nomes, nunca remover a variante.
- CA-11 (RN-10): QUANDO o kit muda só a caixa do nome de um item instalado ENTÃO o sistema DEVE manter o arquivo e continuar a acompanhá-lo, sem criar outro.
- CA-12 (RN-01, RN-05): QUANDO no lugar de um arquivo do kit existe uma pasta, ou no lugar de uma pasta existe um arquivo, com o nome exato ou variante, ENTÃO o sistema DEVE avisar, não mexer, manter o que já estava registrado e concluir o restante da sincronização, com e sem forçar. (O nome exato foi incluído depois da aprovação, a pedido da orchestrator.)
- CA-13 (RN-03, RN-11): QUANDO o projeto é sincronizado em um sistema que não diferencia maiúsculas (simulado) e depois no Linux, com e sem forçar, ENTÃO o sistema DEVE manter um arquivo só e citar o nome real nos avisos.
- CA-14 (não regressão): QUANDO não há variante ENTÃO o sistema DEVE se comportar como antes, inclusive sem aviso para arquivos na raiz e em outras pastas, e os testes atuais DEVEM passar sem alteração. Única exceção: o teste da #177 que esperava o modelo em maiúsculas sem aviso, reescrito porque RN-01 e RN-04 invertem o que ele esperava.
- CA-15 (RN-01, RN-04): QUANDO alguém lê a documentação ENTÃO DEVE encontrar o que acontece com um arquivo que só difere em maiúsculas, com e sem forçar.

## Fora do escopo

- Arquivos na raiz ou na pasta de documentação: são outro lugar, não diferença de caixa, e a documentação já diz que não são tocados. Problema separado: o arquivo de contribuição do kit passa na frente do que o usuário tem na raiz, pela prioridade do GitHub. A orchestrator decide se vira issue.
- As configurações do Claude, o registro e a própria pasta do Claude com outra caixa.
- Juntar ou apagar arquivos duplicados que já existem.

## Plano de execução

- Fase 1 (paralelo): T1 [P] e T2 [P], do mesmo dev.
- Gate de fase, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e uma sincronização em pasta temporária. O projeto não tem typecheck nem formatador.
- **Encontro com a #242** (PR #271): por junção, sem rebase. Esta branch juntou a da #242 em d069a18 (commit 0dff16b) e, depois do merge do #271, a principal (commit 0a217ca). A correção da comparação de formatação saiu no PR #289 e foi juntada com a principal (78b3040) no commit 65deb78.
- Gate de fase depois de 9a945c2: 2377 testes, lint, `--check`, sincronização em pasta temporária e `npm pack` passando.
- Antes do merge da #243: conferência manual em uma pasta do Windows pelo WSL (decisão 4). Feita, segundo o Dev Back.
- Pontos de contato com a #242:
  - Decisão em `syncFiles`: primeiro resolver o nome real, depois comparar (exato ou ignorando a formatação). Variante só reformatada segue as RN-05 e RN-06 da #242; acrescentar um teste disso em T1.
  - Registro: a #242 acrescenta um campo à entrada; a #243 não muda o formato.
  - Laço de remoção: mudado pelas duas.
  - README: a #242 mexe em "Atualizar"; a #243, nos parágrafos dos arquivos do GitHub.

## Tarefas

### T1 [P] Tratar a variante como o mesmo arquivo

- O quê: resolver o nome real de cada destino e usá-lo em toda decisão da sincronização.
- Onde: `bin/ai-sync.js` (`syncFiles`, `leavesSyncedRoot`); novos `tests/name-case.test.js` e `tests/case-insensitive-fs.js`.
- Dev: Dev Back.
- Depende de: nada (a #242 já está nesta branch).
- Reaproveita: `install`, `report`, `leavesSyncedRoot`, `LINK_WARNING`, `pruneEmptyDirs`; `tests/helpers.js`; `symlinksAllowed` de `tests/symlinks.test.js` como modelo de `skip`.
- Detalhe técnico:
  - Uma função única lista cada pasta e resolve segmento a segmento, preferindo o nome exato. Em `.claude/...` começa depois de `.claude`; em `.github/...`, no próprio `.github`. Devolve o caminho real ou o impedimento (várias variantes, pasta variante, tipo trocado) e as variantes ao lado do nome exato.
  - Listar nomes, e não usar `existsSync`, para enxergar link quebrado e sistema que não diferencia. Checar o link no caminho real.
  - O caminho real serve para ler, gravar, remover e relatar; `manifest`, `previous` e `desired` continuam com a chave do catálogo. Com a variante como chave, o laço de remoção a apagaria na sincronização seguinte.
  - RN-10: sem `previous[rel]`, procurar a entrada cuja chave só difere em caixa; o laço de remoção pula a chave que só difere em caixa de uma desejada.
- Atende: RN-01 a RN-11; CA-01 a CA-14.
- Teste: integração, pelo comando real, em pasta temporária, lendo de volta arquivos, nomes da pasta e registro. Primeiro a falhar: CA-01 com `PULL_REQUEST_TEMPLATE.md`. Depois, ao menos um por critério e prova por mutação na preferência pelo nome exato e no laço de remoção. Para o CA-13, `tests/case-insensitive-fs.js` faz o `fs` ignorar a caixa e é carregado com `node --require` em um `spawnSync` do próprio teste, porque `h.run` não aceita opções do node. Testes com dois nomes na mesma pasta levam `skip` onde o sistema não diferencia.
- Gate: `node --test tests/name-case.test.js tests/ai-sync.test.js tests/github-files.test.js tests/symlinks.test.js`, `npm run lint` e `node bin/ai-sync.js --check`; `npm test` antes do commit.
- Pronto quando: o primeiro teste falhou antes e passa depois; o gate passa; nenhum teste atual foi alterado, salvo a exceção do CA-14 (`tests/pull-request-template.test.js`); não há comentários no código; commits só com os arquivos da tarefa (foi mais de um, pelos ajustes do CA-12).
- Modelo: padrao.
- Status: feita (commits 6c9adb9, 41e156f, 67eb877, 2ccc75d e 9a945c2, que ao forçar segue cada passo do link; gate passando, 2377 testes na suíte completa; reviewer-2 aprovou).
  - Falharam antes da correção: "não cria o segundo arquivo quando existe um seu só com outra caixa: modelo de pull request" (só "Criados", sem aviso; 32 de 33 falhavam); "não pede para renomear um arquivo que está no lugar da pasta"; e os de pasta no lugar do arquivo (EISDIR) e de arquivo no lugar da pasta (EEXIST), com o nome exato (8 de 46 falhavam).
  - Na correção depois da revisão (2ccc75d), falharam antes: "com --force, não grava através do nome exato que é link para a variante" e "avisa o link quando a pasta variante é um link quebrado" (7 falhavam).
  - Prova por mutação na preferência pelo nome exato, no laço de remoção e na remoção com link para fora.

### T2 [P] Documentar e criar a nota de mudança

- O quê: explicar o caso no README e criar a nota patch.
- Onde: `README.md` (parágrafos do arquivo de contribuição, do modelo de pull request e dos modelos de issue, perto da linha 67); `.changeset/fix-243-nome-em-maiusculas.md`.
- Dev: Dev Back.
- Depende de: nada (o comportamento está fixado nas regras aprovadas).
- Reaproveita: o texto atual desses parágrafos e o formato das notas existentes.
- Atende: RN-01, RN-04; CA-15.
- Teste: nenhum (só texto).
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Pronto quando: o README descreve o caso uma vez, sem repetir nos três parágrafos; a nota é patch; o gate passa; um commit só com esses dois arquivos.
- Modelo: economico.
- Status: feita (commit 3e60455; a nota ganhou uma frase em 67eb877; gate passando).

## Decisões do usuário

Aprovadas em 2026-12-24:

1. Forçar com uma variante única: troca o conteúdo e mantém o nome (RN-04).
2. Projeto que já tem os dois arquivos: o kit só avisa (RN-06).
3. Pasta com outra caixa: o kit não grava nela e pede para renomear (RN-07).
4. Conferência manual em uma pasta do Windows pelo WSL, antes do merge. A simulação dos testes não prova o comportamento do macOS.

## Dúvidas

Nenhuma.
