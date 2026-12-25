# Com a opção de forçar, o kit não troca mais o texto de um arquivo do projeto através de um atalho

> Status: resolvida (o usuário aprovou de antemão as especificações deste lote, segundo a orchestrator; as decisões D1 a D4 ele ainda não viu; o reviewer-2 aprovou em 47e3746, na terceira e última rodada, já com a correção de 53e90b2, segundo o Dev Back; depois só entrou um teste, em 1f79508)
> Tipo: bug
> Tamanho: media
> Branch: fix/295-atalho-com-force
> Criada em: 2026-12-24

Issue: #295. Parte da branch da #286 (f7ac014). Aqui, "pastas do kit" são as duas pastas do projeto em que o kit entrega arquivos: a do Claude (`.claude`) e a do GitHub (`.github`). "Atalho" é um link simbólico.

## Comportamento observado

Quando o arquivo que o kit entrega é, no projeto, um atalho para outro arquivo do próprio projeto, a sincronização com a opção de forçar segue o atalho e troca o texto da pessoa pelo do kit. O mesmo acontece quando uma das pastas do kit é um atalho para outra pasta do projeto.

## Comportamento esperado

Com a opção de forçar, o kit não troca, através de um atalho, um texto que está em um arquivo que ele não entrega, em qualquer pasta. Ele avisa, diz para onde o atalho leva e como resolver, e segue com os outros itens.

## Impacto

A pessoa pode perder um texto que escreveu, em um lugar que o kit nunca disse que mexeria. É raro: só acontece com a opção de forçar e com atalhos dentro do projeto.

## Como reproduzir

1. Em um projeto, escreva um texto próprio em um arquivo fora das pastas do kit, por exemplo "guia.md" na pasta de documentação.
2. Na pasta do GitHub, crie o arquivo de contribuição como atalho para esse arquivo.
3. Rode a sincronização com a opção de forçar.
4. O texto de "guia.md" vira o texto do kit.

## Evidência

Leitura do código em f7ac014: a sincronização só recusa atalho que sai do projeto, atalho quebrado, atalho para um nome que só difere em maiúsculas (#243) e atalho para um dos nomes reconhecidos na raiz ou na documentação (#286). Nos demais, a gravação forçada segue o atalho. A documentação da #286 registra esse limite.

## Causa suspeita

Hipótese: antes da gravação forçada, falta conferir se o destino real do atalho fica dentro das pastas do kit.

## Regras

- RN-01: Com a opção de forçar, o kit nunca troca, através de um atalho, o texto de um arquivo que ele não entrega nesta sincronização. Estar dentro das pastas do kit não basta para poder ser trocado. Fonte: orchestrator e issue #295; ampliada nos ajustes que ela pediu, segundo o Dev Back. (Mudou depois da primeira revisão.)
- RN-02: Nesse caso, o kit avisa, diz para onde o atalho leva e como resolver, e segue com os outros itens. Fonte: orchestrator.
- RN-03: O kit nunca troca o atalho por um arquivo comum. Fonte: orchestrator.
- RN-04: Esta tarefa inverte parte da RN-08 da #243: atalho para dentro do projeto que leva a um arquivo que o kit não entrega não é mais sobrescrito com a opção de forçar. O restante da RN-08 continua. Fonte: relato do Dev Back, consequência da RN-01. (Incluída depois da implementação.)

Decisões do Dev Back que o usuário ainda não viu:

- D1: A recusa vale para a gravação que só a opção de forçar faz, ou seja, por cima de conteúdo que não é o do kit (editado ou nunca instalado). Criar arquivo que falta e atualizar arquivo intacto (igual ao que o kit registrou) através do atalho continuam, com ou sem a opção. Motivo: nada se perde, e forçar não pode gravar menos que a execução comum. A exceção é o arquivo que mais de um item alcança (D3): só um deles grava, em qualquer modo. (Mudou depois da segunda revisão.)
- D2: Com uma pasta que é atalho para outra pasta do projeto, quem faz isso de propósito continua recebendo arquivos novos e atualizações dos intactos. O que foi editado não é mais sobrescrito pela opção de forçar.
- D3: Dono de um arquivo é só o item cujo próprio caminho é o destino real. Quando há dono, só ele grava, e os itens ligados ao arquivo dele não gravam nem criam, com ou sem a opção de forçar. Quando não há dono e mais de um item chega ao mesmo arquivo por atalho, um só do grupo, o primeiro pela ordem do nome e nunca pela do catálogo, cria e atualiza pelo atalho; os outros não alternam o conteúdo e, se o texto deles é igual, não avisam. Texto da pessoa em um arquivo sem dono nunca é trocado, nem com a opção de forçar. Substitui as versões anteriores da D3. (Mudou depois da segunda revisão.)
- D4: Quando um item deixa de ser entregue e o próprio arquivo é um atalho que leva ao arquivo da pessoa, o atalho fica, mesmo que outro item também leve lá, com aviso e registro mantido. Em uma pasta que é atalho, o arquivo usado por outro item não é apagado. Vale com ou sem a opção de forçar. Outro arquivo comum intacto dentro de uma pasta que é atalho é removido como hoje, porque o conteúdo é do kit. (Mudou depois da segunda revisão.)

## Critérios de aceite

- CA-01: QUANDO o arquivo do kit é um atalho para um arquivo do projeto que o kit não entrega, dentro ou fora das pastas do kit, com conteúdo que não é o do kit, e a sincronização roda com a opção de forçar ENTÃO o sistema DEVE manter o texto igual, byte a byte, e o atalho como está. Cobre RN-01, RN-03, D1.
- CA-02: QUANDO a gravação é recusada ENTÃO o sistema DEVE mostrar um aviso que cita o arquivo, diz para onde o atalho leva e como resolver, NÃO DEVE listá-lo como sobrescrito e DEVE entregar os outros itens. Se o arquivo é o atalho, o aviso DEVE dizer para apagar o atalho, que o arquivo da pessoa continua onde está, e rodar de novo; se o atalho é uma pasta, DEVE dizer para copiar antes o que quiser manter. Cobre RN-02. (Mudou depois da primeira revisão.)
- CA-03: QUANDO a gravação é recusada ENTÃO o sistema DEVE manter o registro anterior do arquivo, se houver, e NÃO DEVE registrá-lo como instalado, se não houver. Cobre RN-01.
- CA-04: QUANDO uma das pastas do kit, ou uma pasta dentro delas, é atalho para outra pasta do projeto e um arquivo ali foi editado ou nunca foi instalado pelo kit ENTÃO a sincronização com a opção de forçar DEVE se comportar como nos CA-01 a CA-03. Cobre RN-01, D2.
- CA-05: QUANDO o arquivo falta em uma pasta que é atalho, ou está intacto atrás de um atalho, ENTÃO o sistema DEVE criá-lo ou atualizá-lo, com ou sem a opção de forçar, sem o aviso novo e mantendo o atalho, salvo o caso do CA-06. Cobre D1, D2. (Mudou depois da primeira revisão.)
- CA-06: QUANDO o atalho leva ao arquivo cujo dono é outro item ENTÃO o item ligado NÃO DEVE gravar nem criar nada por ele, com ou sem a opção de forçar, DEVE avisar quando deixar de gravar, e o arquivo DEVE ficar com o texto do dono, seja qual for a ordem dos itens. Cobre D3. (Mudou depois da segunda revisão.)
- CA-06a: QUANDO dois ou mais itens chegam por atalho ao mesmo arquivo, sem dono, e ele falta ou está intacto ENTÃO só o primeiro pela ordem do nome DEVE criá-lo ou atualizá-lo, uma única vez, com o mesmo resultado em qualquer ordem do catálogo e sem alternar o conteúdo entre sincronizações. Os outros NÃO DEVEM avisar quando o texto deles é igual. Limite conhecido: se o arquivo falta, o primeiro pelo nome chega por atalho de arquivo e o outro por uma pasta que é atalho, ninguém o cria e os dois avisam; nada se perde, e basta criar o arquivo ou desfazer o atalho. Cobre D3. (Incluído depois da segunda revisão.)
- CA-06b: QUANDO dois ou mais itens chegam por atalho ao mesmo arquivo, sem dono, com texto da pessoa, e a sincronização roda com a opção de forçar ENTÃO o texto DEVE continuar igual, e o aviso de cada item DEVE dizer que o destino não é um arquivo que o kit entrega e como resolver, como no CA-02. Cobre RN-01, RN-02, D3. (Incluído depois da segunda revisão.)
- CA-07: QUANDO um item deixa de ser entregue e o próprio arquivo, com conteúdo intacto, é um atalho para um arquivo que o kit não entrega, dentro ou fora das pastas do kit, ENTÃO o sistema DEVE manter o atalho, o arquivo de destino e o registro, e avisar, mesmo que outro item também leve a esse arquivo. Cobre D4. (Mudou depois da segunda revisão.)
- CA-08: QUANDO um item deixa de ser entregue e é um arquivo comum intacto dentro de uma pasta que é atalho ENTÃO o sistema DEVE removê-lo e manter o atalho da pasta, como hoje. Cobre D4.
- CA-08a: QUANDO um item deixa de ser entregue e o seu caminho passa por uma pasta que é atalho e leva a um arquivo usado por outro item ENTÃO o sistema NÃO DEVE apagá-lo, DEVE manter o registro e DEVE avisar. Cobre D4. (Incluído depois da primeira revisão.)
- CA-09: QUANDO a sincronização forçada recusada roda de novo sem mudança no projeto ENTÃO nada DEVE mudar e o aviso DEVE aparecer de novo. Cobre RN-01, RN-02.
- CA-10: QUANDO o caso é o da #243 (nome que só difere em maiúsculas) ou o da #286 (mesmo arquivo na raiz ou na documentação) ENTÃO o sistema DEVE mostrar o aviso que já existe para ele, sem somar o novo.
- CA-11: QUANDO não há atalho no caminho, ou a sincronização grava sem a opção de forçar e o atalho não leva ao arquivo de outro item, ENTÃO tudo DEVE continuar como antes, e os testes atuais DEVEM passar sem alteração, salvo os 4 testes da #243 que esperavam a gravação forçada através do atalho, reescritos de propósito pela RN-04. (Mudou depois da implementação.)
- CA-12: QUANDO alguém lê a documentação ENTÃO ela DEVE explicar o novo comportamento, e a frase que deixava o caso para outra issue NÃO DEVE mais existir.

## Fora do escopo

- Os arquivos de configuração do Claude e o registro do kit: não são arquivos entregues, e a opção de forçar não muda o que acontece com eles.
- Atalhos que saem do projeto ou estão quebrados: já são recusados.
- Limite conhecido: "intacto" quer dizer igual ao que o kit registrou. Um texto da pessoa idêntico ao do kit, atrás do atalho, conta como do kit.
- Limite conhecido: link físico (dois nomes para o mesmo arquivo, sem atalho) não é detectado.
- Limite conhecido: um arquivo de destino retirado na mesma execução ainda é citado no aviso.

## Plano de execução

- Fase 1 (sequencial): T1, com um dev.
- Gate de fase, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm run sync` sem mudança em `git status --short`. O projeto não tem typecheck, build nem formatador.

## Tarefas

### T1 Recusar a gravação forçada através de atalho para fora das pastas do kit

- O quê: a sincronização recusa a gravação forçada e a remoção descritas nas regras, com aviso, e a documentação e a nota de mudança acompanham.
- Onde: `bin/ai-sync.js` (`syncFiles`, gravação e remoção), `tests/symlinks.test.js`, `README.md` (parágrafo do arquivo de contribuição, frase final criada na #286) e `.changeset/fix-295-atalho-com-force.md` (patch).
- Dev: Dev Back
- Depende de: nada
- Reaproveita: `leavesSyncedRoot`, `isInsideSyncedRoot`, `readLinkAt`, `linksToTwin`, `isSameFile` e os testes de atalho que já existem em `tests/symlinks.test.js` e `tests/github-files.test.js`.
- Atende: RN-01 a RN-04, D1 a D4, CA-01 a CA-12, CA-06a, CA-06b e CA-08a.
- Pronto quando: cada critério de comportamento (CA-01 a CA-10) tem teste que lê de volta o arquivo, o atalho e o registro; os testes atuais passam sem alteração, salvo os 4 da #243 citados no CA-11; a documentação e a nota estão atualizadas; o gate passa. Sem comentários no código.
- Teste: integração. Devem falhar primeiro os testes do CA-01 (o texto do projeto é trocado) e do CA-07 (o atalho é removido).
- Gate: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm run sync` sem mudança.
- Modelo: padrao
- Status: feita (commit 060c1c5, aprovado pelo reviewer-2 em 2dc7229; relato do Dev Back: 7 testes de `tests/link-outside-kit.test.js` falharam antes da correção, por exemplo "com --force, não troca o texto de fora das pastas do kit quando o arquivo é um link para outro arquivo do projeto"; 4 testes de `tests/name-case.test.js` reescritos de propósito pela RN-04; gate: 2582 de 2582 testes, lint, `--check`, `npm run sync` sem mudança e `npm pack` passaram; ajustes pedidos pela orchestrator no commit de49eb7, aprovados pelo reviewer-2 em bdd48ed, aprovação depois retirada, gate: 2599 de 2599 testes, lint, `--check`, `npm run sync` sem mudança e `npm pack` passaram; texto dos avisos e testes no commit 9e93613, depois da aprovação, gate: 2602 de 2602 testes, lint, `--check` e `npm run sync` sem mudança; correção no commit 53e90b2, aprovada pelo reviewer-2 em 47e3746: 36 testes falharam antes, por exemplo "dois itens só por link, intacto: atualiza uma vez" e "item retirado mantém o link que leva ao seu arquivo mesmo com outro item levando lá", gate: 2642 de 2642 testes, lint, `--check`, `npm run sync` sem mudança e `npm pack` passaram; um teste a mais no commit 1f79508, depois da aprovação, gate: 2643 de 2643 testes, lint, `--check` e `npm run sync` sem mudança)

## Dúvidas

Nenhuma que bloqueie. As decisões D1 a D4 ainda precisam ser mostradas ao usuário.
