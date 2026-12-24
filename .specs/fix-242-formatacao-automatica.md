# A formatação automática do projeto faz o kit parar de atualizar os próprios arquivos

> Status: implementada
> Tipo: bug
> Tamanho: media
> Branch: fix/242-formatacao-automatica
> Criada em: 2026-12-24

Issue: #242 de felipe-sant/claude-kit.

## Comportamento observado

Em um projeto que formata os arquivos automaticamente a cada commit, os arquivos que a sincronização entrega (agentes, regras, skills) passam pelo formatador do projeto e são reescritos só na formatação, sem mudança de conteúdo. Na sincronização seguinte, o kit compara o arquivo exatamente com o que ele gravou, entende a diferença de formatação como edição do usuário, avisa "você editou este arquivo; não mexi nele" e deixa de atualizar esses arquivos. O único jeito de voltar a atualizá-los hoje é forçar a reinstalação, que também sobrescreve o que o usuário editou de verdade.

## Comportamento esperado

A sincronização compara os arquivos ignorando a formatação. Um arquivo que só foi reformatado continua sendo tratado como do kit: fica como está quando o kit não mudou, é atualizado quando o kit tem versão nova e é removido quando sai do catálogo, sem aviso de edição. Um arquivo editado de verdade (palavra, valor ou sinal fora da lista de formatação) continua preservado, com o aviso de hoje. A documentação orienta, como opção, configurar o formatador do projeto para ignorar os arquivos do kit.

## Regras

- RN-01 (fonte: usuário, decisão na issue): a sincronização compara o conteúdo ignorando a formatação, junto com orientação na documentação.
- RN-02 (fonte: usuário, condição da decisão): um arquivo realmente editado pelo usuário continua preservado. Na dúvida sobre o que é só formatação, a diferença conta como edição.
- RN-03 (fonte: pedido desta especificação, a confirmar na aprovação): conta como "só formatação", e portanto é ignorado na comparação:
  - espaços, tabulações, recuo e espaços no fim da linha;
  - quebras de linha, linhas em branco (a mais ou a menos) e a quebra de linha no fim do arquivo;
  - o tipo de fim de linha (Windows ou Linux) e a marca invisível de início de arquivo;
  - nas tabelas de markdown, os espaços de alinhamento junto às barras e a quantidade de traços da linha que separa o cabeçalho;
  - o sinal do marcador de lista sem número (traço, asterisco ou mais);
  - o estilo de ênfase e de negrito (asterisco ou sublinhado), só quando o sinal abre ou fecha um trecho; um sublinhado dentro de uma palavra continua contando, também em palavra com acento ou de outro alfabeto. Nenhum sinal dentro de código (crases, bloco de código, bloco por recuo, cabeçalho do arquivo ou código em HTML) é tratado como formatação.
- RN-04 (fonte: pedido desta especificação, a confirmar na aprovação): qualquer outra diferença conta como edição, inclusive um sinal trocado dentro de código e um sublinhado dentro de palavra com acento: mudar, acrescentar, tirar ou reordenar palavras, números ou valores; juntar duas palavras ou separar uma; trocar aspas, acrescentar ou tirar ponto e vírgula, barra de escape, numeração de lista, estilo de título ou de bloco de código. Nos scripts entregues pelo kit (ganchos), só valem as diferenças de espaço e de linha da RN-03.
- RN-05 (fonte: pedido desta especificação): um arquivo do kit que, ignorando a formatação, continua igual ao que o kit instalou é tratado como não editado:
  - se o kit não mudou o arquivo, ele fica como está (o kit não o reescreve), sem aviso;
  - se o kit tem versão nova do arquivo, ele é atualizado e aparece em "Atualizados";
  - se o arquivo saiu do catálogo, ele é removido e aparece em "Removidos".
- RN-06 (fonte: pedido desta especificação): um arquivo que, ignorando a formatação, é igual à versão atual do kit fica como está e passa a ser acompanhado, sem aviso: com registro anterior, volta a ser acompanhado como hoje; sem registro, entra em "Já em dia (passaram a ser acompanhados)", sem ser reescrito.
- RN-07 (fonte: pedido desta especificação): o registro de instalação guarda, para cada arquivo, também uma marca do conteúdo sem formatação, para saber depois se o arquivo foi só reformatado. Registros antigos, sem essa marca, são completados na sincronização quando o arquivo do kit não mudou desde a instalação; nesse caso a comparação ignorando a formatação é feita contra a versão atual do kit, que é a mesma que foi instalada.
- RN-08 (fonte: pedido desta especificação, caminho mais seguro): com registro antigo, sem a marca, quando o kit mudou o arquivo desde a instalação, não há como saber se o arquivo atual foi só reformatado. Nesse caso vale o comportamento de hoje: só a comparação exata, e o arquivo diferente é preservado com o aviso de edição. O mesmo vale para a remoção de arquivo que saiu do catálogo com registro antigo.
- RN-09 (fonte: pedido desta especificação): o registro de instalação só é regravado quando o que ele diz muda. Se o formatador reescreveu só a formatação do registro, a sincronização sem mudança não o regrava.
- RN-10 (fonte: CLAUDE.md, garantia do ai-sync): a sincronização nunca apaga nem sobrescreve arquivo do usuário. Arquivo com o mesmo nome e sem registro, que difere da versão do kit além da formatação, continua intocado com o aviso de hoje.
- RN-11 (fonte: pedido desta especificação): com a opção de forçar, o arquivo editado de verdade continua sendo sobrescrito como hoje. O arquivo só reformatado não é mais um conflito: com o kit sem mudança fica como está, e com versão nova é atualizado, aparecendo em "Atualizados", não em "Sobrescritos".
- Risco aceito pela decisão do usuário: uma edição feita pelo usuário que só mexe na formatação (por exemplo, acrescentar uma linha em branco ou trocar o marcador de uma lista) passa a ser tratada como não editada e pode ser substituída por uma versão nova do kit.

## Impacto

- Qualquer projeto com formatação automática no commit, comum em frontend. No teste relatado na issue, com a versão 2.0.0, 18 de 48 arquivos entregues foram reescritos pelo formatador (10 agentes, 1 regra, 5 skills, as configurações e o registro), e os 16 agentes, regras e skills reescritos deixaram de receber atualização.
- Quem usa a opção de forçar para voltar a receber atualizações perde as edições reais que tinha feito.

## Como reproduzir

1. Em uma pasta vazia, rode a sincronização.
2. Reescreva um agente instalado só na formatação (por exemplo, troque os marcadores de lista de traço por asterisco, acrescente linhas em branco e alinhe uma tabela), sem mudar nenhuma palavra.
3. Rode a sincronização de novo: aparece o aviso "você editou este arquivo; não mexi nele".
4. Mude esse agente no kit e rode de novo: o arquivo continua na versão antiga, com o aviso de que há versão nova.

## Evidência

- Relato da issue, com a versão 2.0.0 (números em Impacto).
- Lido no código desta branch: a sincronização compara a marca exata do arquivo atual com a marca exata gravada no registro e com a do arquivo do kit. Qualquer byte diferente leva ao aviso de edição. A remoção de arquivo que saiu do catálogo usa a mesma comparação exata. O registro guarda só a marca exata e a versão de cada arquivo.
- Lido no código: o registro é regravado sempre que o texto dele difere do que a sincronização produziria, mesmo que o conteúdo seja o mesmo; um registro reformatado é regravado a cada sincronização.
- Lido no código: as configurações do Claude já são comparadas pelo valor, não pelo texto, então a reformatação delas não gera aviso nem é afetada por esta correção.
- Os arquivos entregues pelo kit hoje são markdown e um script de gancho; as configurações em JSON não são entregues como arquivo, são mescladas.

## Causa suspeita

Hipótese: a comparação de "o usuário editou" usa só a marca exata do conteúdo, gravada no registro na instalação. Como não há nenhuma marca do conteúdo sem formatação, uma mudança só de formatação é indistinguível de uma edição.

## Critérios de aceite

- CA-01 (RN-01, RN-03, RN-05): QUANDO um arquivo instalado foi só reformatado e o kit não mudou ENTÃO o sistema DEVE deixá-lo exatamente como está, sem aviso de edição, e dizer que está tudo em dia. Este é o teste que reproduz o bug e falha antes da correção.
- CA-02 (RN-05): QUANDO um arquivo instalado foi só reformatado e o kit tem versão nova dele ENTÃO o sistema DEVE atualizá-lo para a versão nova e listá-lo em "Atualizados", sem aviso.
- CA-03 (RN-02, RN-04): QUANDO um arquivo instalado teve uma palavra mudada, acrescentada ou tirada, mesmo junto com reformatação ENTÃO o sistema DEVE deixá-lo intocado e mostrar o aviso de edição, com a menção de versão nova quando houver.
- CA-04 (RN-04): QUANDO a única diferença é juntar duas palavras, trocar aspas, acrescentar ponto e vírgula, mudar a numeração de uma lista ou trocar um sublinhado dentro de uma palavra ENTÃO o sistema DEVE tratar como edição e preservar o arquivo.
- CA-05 (RN-03): QUANDO a diferença é só de cada item da RN-03 (um teste por item: espaços e recuo, linhas em branco e fim de arquivo, fim de linha do Windows e marca de início, alinhamento de tabela, marcador de lista, estilo de ênfase e de negrito) ENTÃO o sistema DEVE tratar como não editado.
- CA-06 (RN-05): QUANDO um arquivo instalado foi só reformatado e saiu do catálogo ENTÃO o sistema DEVE removê-lo e listá-lo em "Removidos"; QUANDO foi editado de verdade ENTÃO DEVE mantê-lo com o aviso de hoje.
- CA-07 (RN-06, RN-10): QUANDO não há registro e existe um arquivo com o mesmo nome que, ignorando a formatação, é igual à versão do kit ENTÃO o sistema DEVE deixá-lo como está, listá-lo em "Já em dia (passaram a ser acompanhados)" e registrá-lo; QUANDO difere além da formatação ENTÃO DEVE deixá-lo intocado, fora do registro, com o aviso de arquivo seu.
- CA-08 (RN-07): QUANDO o registro é antigo, sem a marca do conteúdo sem formatação, o kit não mudou o arquivo e ele foi só reformatado ENTÃO o sistema DEVE tratá-lo como não editado, sem aviso, e completar o registro com a marca.
- CA-09 (RN-08): QUANDO o registro é antigo, sem a marca, o kit mudou o arquivo e ele está diferente do que foi gravado ENTÃO o sistema DEVE preservá-lo com o aviso de edição, como hoje; QUANDO o arquivo saiu do catálogo nessa situação ENTÃO DEVE mantê-lo com o aviso de hoje.
- CA-10 (RN-01, RN-09): QUANDO o projeto instala o kit, o formatador reescreve os arquivos entregues e o registro, e a sincronização roda duas vezes seguidas ENTÃO o sistema DEVE não mostrar nenhum aviso de arquivo editado, dizer que está tudo em dia e não alterar nenhum arquivo da pasta, nem o registro. Este é o critério de pronto da issue.
- CA-11 (RN-09): QUANDO o registro foi só reformatado e algo muda na sincronização (por exemplo, um arquivo novo no kit) ENTÃO o sistema DEVE regravar o registro com o conteúdo novo.
- CA-12 (RN-11): QUANDO a sincronização roda com a opção de forçar ENTÃO o sistema DEVE sobrescrever o arquivo editado de verdade (em "Sobrescritos"), deixar como está o arquivo só reformatado com o kit sem mudança e atualizar (em "Atualizados") o arquivo só reformatado com versão nova.
- CA-13 (RN-03): QUANDO o script de gancho entregue pelo kit foi reformatado só em espaços e linhas ENTÃO o sistema DEVE tratá-lo como não editado; QUANDO ganhou ponto e vírgula ou teve as aspas trocadas ENTÃO DEVE tratá-lo como edição.
- CA-14 (RN-03, não regressão): QUANDO o formatador reescreve as configurações do Claude ENTÃO o sistema DEVE continuar sem aviso e sem regravá-las, como hoje.
- CA-15 (não regressão): QUANDO não há formatação envolvida (arquivo criado, sem alterações, editado, igual ao do kit, removido, link simbólico, caminho fora das pastas do kit, registro de nome antigo) ENTÃO o sistema DEVE se comportar exatamente como antes, e toda a suíte de testes existente DEVE continuar passando sem alteração nos testes atuais.
- CA-16 (RN-01): QUANDO alguém lê a seção de atualização da documentação ENTÃO DEVE encontrar que a diferença só de formatação não conta como edição, o que conta, a opção de configurar o formatador para ignorar os arquivos do kit e o que fazer com um arquivo instalado antes desta versão que ainda mostra o aviso.

## Fora do escopo

- Entregar os arquivos do kit já no formato da regra de estilo de código: a issue aponta que isso sozinho não resolve projetos com outra configuração e não foi o caminho escolhido.
- Configurar o formatador do projeto na instalação: o kit continua sem alterar arquivos de configuração do projeto; a documentação só orienta.
- Entender mudanças de formatação próprias de código (aspas, ponto e vírgula, vírgula final) nos scripts entregues: ficam como edição (RN-04).
- Mudar o texto dos avisos da sincronização.
- Recuperar a marca sem formatação de registros antigos quando o kit já mudou o arquivo (RN-08): não há como saber o conteúdo instalado.

## Plano de execução

- Fase 1 (paralelo): T1 [P] e T2 [P].
- Ordem de commit: T1 commita primeiro. T2 pode ser escrita ao mesmo tempo, mas só commita depois do commit de T1, porque o gancho de commit roda a sincronização com o código da pasta e, com a mudança de T1 ainda não commitada, o registro gerado deste repositório muda e o commit de T2 seria recusado.
- Gate de fase: `npm run lint`, `npm test` (suíte completa), `node bin/ai-sync.js --check`, `npm pack --dry-run` e a sincronização em pasta temporária (`T=$(mktemp -d) && node bin/ai-sync.js "$T" && ls -R "$T/.claude"; rm -rf "$T"`), rodados uma vez ao fim da fase e antes do reviewer. Conferir também que `git status --short` não mostra nada em `.claude/` depois dos commits.
- O projeto não tem typecheck nem formatador (JavaScript puro, sem TypeScript nem Prettier); por isso os gates não têm essas etapas. O lint é o `oxlint` mais a checagem de conteúdo, os mesmos do CI.

## Tarefas

### T1 [P] Comparar os arquivos do kit ignorando a formatação

- O quê: a sincronização passa a tratar arquivo só reformatado como não editado (fica, atualiza ou é removido), guarda no registro a marca do conteúdo sem formatação e não regrava o registro reformatado sem mudança, com testes escritos antes.
- Onde: `bin/ai-sync.js` (`hashOf` perto da linha 245, `syncFiles` perto das linhas 348-428, `writeManifest` perto das linhas 661-674); teste novo `tests/format-insensitive.test.js` (ou testes acrescentados ao fim de `tests/ai-sync.test.js`, sem mudar os existentes); `.claude/claude-kit.lock.json` regenerado por `npm run sync`.
- Dev: Dev Back.
- Depende de: nada.
- Reaproveita: `hashOf`, `readJson`, `isPlainObject`; o fluxo atual de `install`, `report.updated`, `report.adopted`, `report.removed` e `report.kept`; os helpers `makeCore`, `makeTarget`, `run`, `read`, `snapshot`, `setContent` e `removeItem` de `tests/helpers.js`; o padrão de `basicCore` e `agent` de `tests/ai-sync.test.js`; o `lockWithEntries` desse arquivo como modelo de registro antigo, sem a marca nova.
- Detalhe técnico:
  - Uma função de normalização por texto: tirar BOM; trocar `\r\n` por `\n`; no início de cada linha, trocar marcador `*` ou `+` seguido de espaço por `-`; trocar `__x__` por `**x**` e `_x_` por `*x*` só quando o sinal está em borda de palavra; em linha de tabela, tirar espaços junto a `|` e reduzir sequências de `-` da linha separadora a `---` (mantendo `:`); por fim, reduzir toda sequência de espaço em branco, inclusive quebras de linha, a um espaço e aparar as pontas. Para `.cjs` e outros não markdown, só a parte de espaço em branco e fim de linha. A marca nova é o sha256 do texto normalizado.
  - Entrada do registro passa a ter `{ hash, <marca nova>, version }`, nessa ordem, também ao completar registro antigo, porque o teste de sincronização deste repositório compara o texto do registro com o de uma instalação nova. Nome sugerido da chave: `normalizedHash`.
  - Ordem de decisão em `syncFiles` para arquivo existente: igual exato ao kit; igual ao kit ignorando formatação (RN-06, sem reescrever); com registro e igual exato ao gravado (atualiza); com registro e igual ao gravado ignorando formatação, usando a marca nova ou, no registro antigo, a do kit atual quando `recorded.hash === sourceHash` (RN-05, RN-07: fica sem reescrever se o kit não mudou, atualiza se mudou); `--force`; sem registro; editado.
  - Na remoção, aceitar a marca nova do registro além do hash exato; registro sem a marca só pelo hash exato (RN-08).
  - Em `writeManifest`, comparar o registro atual e o novo pelo conteúdo lido como JSON, não pelo texto (RN-09), mantendo a migração do registro de nome antigo como hoje.
- Atende: RN-01 a RN-11; CA-01 a CA-15.
- Teste: unitário de comportamento pelo próprio comando, em pasta temporária. O primeiro teste, que deve falhar antes da correção: instalar, reescrever um agente só na formatação, sincronizar de novo e conferir que não há aviso de edição e que o arquivo ficou como estava (CA-01). Mostrar a falha localmente antes de corrigir; nunca commitar teste vermelho. Depois, um teste por critério de CA-02 a CA-14, com o CA-05 dividido em um teste por item da RN-03, o CA-04 com um teste por exemplo, e o CA-10 simulando o formatador sobre todos os arquivos entregues e sobre o registro (por exemplo, registro com recuo de 4 espaços), rodando duas vezes e comparando com `snapshot`. Nos testes de gravação, ler de volta o registro e conferir a marca nova. Prova por mutação na normalização (tirar uma etapa e ver um teste falhar). Os testes atuais não podem ser alterados.
- Gate: `node --test tests/format-insensitive.test.js tests/ai-sync.test.js tests/self-sync.test.js`, `npm run lint` e `node bin/ai-sync.js --check` (sem typecheck nem formatador no projeto).
- Pronto quando: o teste do CA-01 falhou antes e passa depois; os testes novos e os existentes passam; o gate passa; `npm run sync` regenera o registro deste repositório com a marca nova; um commit atômico, por caminho, com `bin/ai-sync.js`, o arquivo de teste e `.claude/claude-kit.lock.json`, por exemplo `Fix :bug: [#242] Compara os arquivos do kit ignorando a formatação`. Se o gancho de commit recusar ou outro arquivo de `.claude/` mudar, parar e avisar a orchestrator.
- Modelo: padrao.
- Status: feita (commits c2163a0 e b6f4b92; reviewer aprovou após 2 rodadas, com os dois bloqueios de teste corrigidos; qa sem reprovação, suíte completa com 2252 testes e lint passando; cenários não exercitados à mão por falta de permissão de escrita na pasta temporária).

### T2 [P] Orientar no README e registrar a nota de mudança

- O quê: na seção de atualização, explicar que diferença só de formatação não conta como edição (com a lista do que conta, em linguagem simples), que configurar o formatador do projeto para ignorar os arquivos do kit é opcional, e que arquivo instalado antes desta versão e que ainda mostra o aviso pode ser conferido no histórico e, se a diferença for só de formatação, apagado para a sincronização seguinte recriá-lo; e criar a nota de mudança patch.
- Onde: `README.md`, seção "Atualizar" (perto da linha 23, que já fala de `--force`); nota nova em `.changeset/` (por exemplo `.changeset/fix-242-formatacao-automatica.md`) com cabeçalho `"@felipe-sant/claude-kit": patch` e uma ou duas linhas em português.
- Dev: Dev Back.
- Depende de: nada para escrever (o comportamento está fixado nas regras desta especificação); o commit só depois do commit de T1.
- Reaproveita: o texto atual da seção "Atualizar" e o tom da seção "Padrão de estilo de código"; o formato das notas existentes em `.changeset/`.
- Atende: RN-01, RN-03, RN-04, RN-08; CA-16.
- Teste: nenhum (só texto). Confirmar que nenhum teste de conteúdo ou de nota de mudança quebra.
- Gate: `npm run lint` e `node --test tests/content.test.js tests/standards.test.js tests/changeset-check-workflow.test.js` (sem typecheck nem formatador no projeto).
- Pronto quando: o README descreve o comportamento sem contradizer a frase de que, sem `--force`, nada editado é sobrescrito; a nota é patch; o gate passa; um commit atômico, por caminho, com `README.md` e a nota, por exemplo `Docs :bulb: [#242] Orienta sobre a formatação automática dos arquivos do kit`.
- Modelo: economico.
- Status: feita (commit 6016514; reviewer aprovou; suíte completa com 2252 testes e lint passando).

## Dúvidas

Product-owner: nenhuma. A decisão de caminho é do usuário e está registrada em Regras.

Usuário:
- A lista do que conta como "só formatação" (RN-03) e do que continua contando como edição (RN-04) foi definida nesta especificação pelo caminho mais seguro. Confirmar na aprovação, em especial: trocar a numeração de listas, o estilo de título, o bloco de código e as barras de escape contam como edição.
- Qual formatador e qual configuração foram usados no teste relatado na issue? Se for outro além do Prettier com a configuração padrão, ou com quebra automática de parágrafos, pode haver mudança fora da lista da RN-03 que continuaria gerando aviso.
- Projetos instalados antes desta versão, com arquivos já reformatados e que o kit mudou desde então, ainda verão o aviso uma vez para esses arquivos (RN-08). A orientação no README (conferir e apagar o arquivo para ele ser recriado) é suficiente, ou deve haver outro caminho?
- Com a opção de forçar, o arquivo só reformatado com o kit sem mudança fica como está (RN-11), em vez de voltar ao formato do kit. Confirmar.
- O script de gancho reformatado com ponto e vírgula ou aspas trocadas continua contando como edição (RN-04, CA-13). Confirmar, ou incluir a formatação de código na lista.
