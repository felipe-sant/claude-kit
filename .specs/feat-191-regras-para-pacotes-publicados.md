# Regras para repositórios que são pacotes publicados

> Status: implementada
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/191-regras-para-pacotes-publicados
> Criada em: 2026-12-24

## Objetivo

Quem publica um pacote precisa de cuidados que uma aplicação dispensa: o que vai no arquivo publicado, quais dependências o consumidor recebe, como não publicar por engano, como versionar sem quebrar quem já usa, como entregar os tipos, como tratar arquivos de terceiros e como publicar com segurança. Hoje cada pacote descobre esses problemas sozinho.

Esta tarefa cria um conjunto de regras escritas para pacotes publicados, uma por tema, ligadas só quando o tipo do repositório é pacote publicado (o tipo criado na #190). A revisão de código e a skill de documentação passam a conferir essas regras nesses repositórios, e só neles.

## Regras

- RN-01: As regras novas valem só para repositórios do tipo pacote publicado. Aplicação e serviço não as recebem, com ou sem perfil, mesmo que o projeto use as mesmas tecnologias. Fonte: issue #191.
- RN-02: Há uma regra por tema, oito ao todo: conteúdo publicado, dependências, proteção contra publicação acidental, versionamento, interface pública, tipos e formato de entrega, arquivos de terceiros e publicação. Fonte: issue #191 (critérios de aceite) e pedido da orchestrator (um arquivo de regra por tema).
- RN-03: Conteúdo publicado: o pacote declara a lista explícita do que é publicado (lista de inclusão, não de exclusão); nada de configuração interna de desenvolvimento (testes, configuração de ferramentas, automações, arquivos de agentes, variáveis de ambiente) vai no pacote; e a lista do que será publicado é conferida antes de publicar. Fonte: issue #191.
- RN-04: Dependências: ferramentas de desenvolvimento (teste, lint, build, tipos só de desenvolvimento) nunca vão como dependência que o consumidor instala; bibliotecas que o consumidor já tem (por exemplo, o framework) entram como dependência de pares, com a faixa de versões aceitas declarada. Fonte: issue #191.
- RN-05: Proteção contra publicação acidental: enquanto o pacote não estiver pronto para publicar, ele é marcado de forma que a publicação seja recusada, e a marca só sai por decisão explícita de quem é dono do pacote. Fonte: issue #191. O mecanismo exato está em D-3.
- RN-06: Versionamento: a regra diz o que conta como mudança que quebra quem usa, quando subir cada número da versão (correção, novidade compatível, mudança que quebra) e como registrar o histórico de mudanças a cada versão. Fonte: issue #191. Quando o projeto já tem ferramenta de notas de versão, ela vence a forma manual. Fonte: padrão de código do kit (a convenção do projeto vence).
- RN-07: Interface pública: o pacote declara explicitamente o que exporta; o que não está declarado é interno e pode mudar; mudar o que é exportado segue a regra de versionamento; e o que vai sair é marcado como obsoleto, com aviso a quem usa, antes de ser removido. Fonte: issue #191. O prazo mínimo do aviso está em D-4.
- RN-08: Tipos e formato de entrega: os arquivos de tipos publicados são gerados do próprio código, nunca escritos à mão em paralelo, e o pacote declara o formato do código publicado (módulo moderno, formato antigo ou os dois) e onde estão os tipos de cada ponto de entrada. Fonte: issue #191. Pacote sem código tipado (por exemplo, só conteúdo) declara o formato e dispensa os tipos. Exceção, decidida pelo usuário em 2026-12-24 (D-9): pacote escrito só em JavaScript pode ter os arquivos de tipos escritos à mão, desde que um teste confira que eles batem com o código.
- RN-09: Arquivos de terceiros (fontes, imagens, ícones e outros): todo arquivo de terceiro publicado vai com a licença dele junto, e a licença precisa ser compatível com a do pacote; sem licença conhecida ou com licença incompatível, o arquivo não entra. Fonte: issue #191.
- RN-10: Publicação: a regra diz quem pode publicar, de onde a publicação sai e com qual verificação antes (testes, checagens e conferência do conteúdo), e que nenhum segredo de publicação fica no código, no repositório ou no pacote. Fonte: issue #191 e padrão de segurança do kit. Os valores exatos (quem e de onde) estão em D-5.
- RN-11: A revisão de código confere essas regras quando o repositório é pacote publicado, e não as exige nos outros tipos. Fonte: issue #191. Quais descumprimentos bloqueiam a entrega está em D-6.
- RN-12: A skill de documentação, quando o repositório é pacote publicado, garante na documentação o que o consumidor precisa: como instalar, o que é exportado, as dependências de pares e as versões aceitas, o formato entregue, o histórico de mudanças e os avisos do que vai sair. Nos outros tipos, nada muda. Fonte: issue #191.
- RN-13: "Repositório do tipo pacote publicado" é reconhecido pela presença das regras de pacote publicado instaladas no projeto, que só são instaladas nesse tipo. Fonte: decisão técnica desta especificação, coerente com o que o revisor já faz com as regras de frontend e de backend ("regra que não está instalada não é exigida"). Ver D-7.
- RN-14: As regras são texto em português simples, curtas (até 60 linhas, como as demais), dizem o que é obrigatório e o que é escolha do projeto, e complementam as regras gerais sem repeti-las (segredos continuam no padrão de segurança, mensagens de commit no padrão de commits). Fonte: padrão de conteúdo do kit.
- RN-15: Como o pacote marcado como privado não é descoberto como pacote publicado (#190), a regra de proteção contra publicação acidental avisa que, enquanto a marca estiver ligada, o tipo precisa ser informado à mão. Fonte: comportamento da #190 (descoberta ignora pacote privado).
- RN-16: O próprio claude-kit é pacote publicado (#190) e passa a receber essas regras na sua configuração gerada. Fonte: aviso registrado na especificação da #190.
- RN-17: A documentação do kit passa a dizer que o tipo pacote publicado liga as oito regras e cita cada uma. Fonte: issue #191 e a tabela de tipos do README, que hoje diz "Nada. As regras de pacote publicado virão depois."
- RN-18: A mudança é uma versão minor (regras novas, sem quebrar nada). Fonte: regra de versão do projeto.

## Critérios de aceite

### Quem recebe as regras

- CA-01: QUANDO um projeto é sincronizado com o tipo pacote publicado informado à mão ENTÃO ele DEVE receber, além do de sempre, as oito regras de pacote publicado, uma vez cada. Cobre RN-01, RN-02.
- CA-02: QUANDO um projeto com pacote publicável na raiz é sincronizado sem informar o tipo ENTÃO o tipo DEVE ser descoberto e o projeto DEVE receber as oito regras. Cobre RN-01.
- CA-03: QUANDO um projeto é sincronizado com o tipo aplicação ou serviço, sem tipo informado e sem terminal, ou com qualquer stack reconhecida ENTÃO ele NÃO DEVE receber nenhuma das regras de pacote publicado. Cobre RN-01.
- CA-04: QUANDO um projeto do tipo pacote publicado é sincronizado com qualquer um dos perfis manuais ENTÃO ele DEVE receber as oito regras; e QUANDO o tipo é aplicação ou serviço com qualquer perfil ENTÃO NÃO DEVE recebê-las. Cobre RN-01.
- CA-05: QUANDO o tipo muda de pacote publicado para aplicação e as regras não foram editadas ENTÃO elas DEVEM ser retiradas; se alguma foi editada, ela DEVE ser mantida com aviso. Cobre RN-01.
- CA-06: QUANDO o projeto já tem um arquivo seu com o mesmo nome de uma regra de pacote publicado ENTÃO a sincronização NÃO DEVE alterá-lo sem a opção de forçar. Cobre RN-01.
- CA-07: QUANDO um projeto é sincronizado com o catálogo real ENTÃO aplicação e serviço DEVEM continuar instalando os mesmos arquivos entre si, e pacote publicado DEVE instalar exatamente esses mesmos arquivos mais as oito regras. Cobre RN-01, RN-02.
- CA-08: QUANDO o próprio claude-kit é sincronizado com o seu perfil ENTÃO a configuração gerada dele DEVE ganhar as oito regras, sem perguntar nada, e a conferência de sincronia feita a cada commit DEVE continuar aceitando o commit com os gerados em dia. Cobre RN-16.

### Conteúdo de cada regra

- CA-09: QUANDO a regra de conteúdo publicado é lida ENTÃO ela DEVE exigir a lista explícita do que é publicado, proibir configuração interna de desenvolvimento no pacote e exigir a conferência do conteúdo antes de publicar, dizendo como conferir. Cobre RN-03.
- CA-10: QUANDO a regra de dependências é lida ENTÃO ela DEVE proibir ferramenta de desenvolvimento como dependência do consumidor e exigir que bibliotecas que o consumidor já tem entrem como dependência de pares, com faixa de versões declarada. Cobre RN-04.
- CA-11: QUANDO a regra de proteção contra publicação acidental é lida ENTÃO ela DEVE dizer como marcar o pacote para recusar a publicação enquanto não está pronto, quem tira a marca, e que, com a marca ligada, o tipo do repositório precisa ser informado à mão. Cobre RN-05, RN-15.
- CA-12: QUANDO a regra de versionamento é lida ENTÃO ela DEVE dizer o que conta como mudança que quebra, quando subir cada um dos três números da versão e como registrar o histórico de mudanças, valendo a ferramenta de notas do projeto quando existir. Cobre RN-06.
- CA-13: QUANDO a regra de interface pública é lida ENTÃO ela DEVE exigir a declaração explícita do que é exportado, dizer que o resto é interno, dizer como mudar sem quebrar e exigir o aviso de obsoleto antes de remover algo. Cobre RN-07.
- CA-14: QUANDO a regra de tipos e formato de entrega é lida ENTÃO ela DEVE exigir tipos gerados do código, a declaração do formato do código publicado e de onde estão os tipos de cada ponto de entrada, dizer o que vale para pacote sem código tipado e trazer a exceção do pacote escrito só em JavaScript, com o que o teste confere (cada ponto de entrada exporta exatamente os valores que os tipos declaram, sem contar o que só existe como tipo, e um exemplo de uso passa na checagem de tipos e, ao ser executado, dá o resultado esperado). Cobre RN-08.
- CA-15: QUANDO a regra de arquivos de terceiros é lida ENTÃO ela DEVE exigir a licença junto de cada arquivo de terceiro publicado, compatível com a do pacote, e proibir o arquivo sem licença conhecida ou com licença incompatível. Cobre RN-09.
- CA-16: QUANDO a regra de publicação é lida ENTÃO ela DEVE dizer quem publica, de onde a publicação sai, qual verificação roda antes e que nenhum segredo de publicação fica no código, no repositório ou no pacote. Cobre RN-10.
- CA-17: QUANDO qualquer regra de pacote publicado é conferida pela checagem de conteúdo ENTÃO ela DEVE ter título, até 60 linhas, a lista de arquivos em que vale, nenhum bloco de código e nenhum caminho de pasta do projeto, e estar registrada no catálogo só para o tipo pacote publicado. Cobre RN-02, RN-14.

### Revisão e documentação

- CA-18: QUANDO a revisão de código roda em um projeto com as regras de pacote publicado instaladas ENTÃO ela DEVE conferir a mudança contra elas e classificar o descumprimento como manda a D-6. Cobre RN-11, RN-13.
- CA-19: QUANDO a revisão de código roda em um projeto sem essas regras instaladas ENTÃO ela NÃO DEVE exigi-las nem bloquear por elas. Cobre RN-11, RN-13.
- CA-20: QUANDO a skill de documentação roda em um projeto com as regras de pacote publicado instaladas ENTÃO ela DEVE conferir e completar na documentação: instalação, o que é exportado, dependências de pares e versões aceitas, formato entregue, histórico de mudanças e avisos do que vai sair. Cobre RN-12, RN-13.
- CA-21: QUANDO a skill de documentação roda em um projeto sem essas regras ENTÃO ela NÃO DEVE pedir esses itens. Cobre RN-12, RN-13.

### Documentação do kit e versão

- CA-22: QUANDO o README é lido ENTÃO a tabela de tipos DEVE dizer que pacote publicado liga as oito regras, citando cada uma pelo nome e pelo tema, e a seção de regras DEVE citá-las; aplicação e serviço continuam sem ligar nada. Cobre RN-17.
- CA-23: QUANDO o pull request é aberto ENTÃO ele DEVE ter uma nota de mudança minor, com corpo em português simples. Cobre RN-18.
- CA-24: QUANDO a checagem do catálogo, o lint, a suíte de testes e a conferência do pacote rodam ENTÃO todos DEVEM passar, e o pacote publicado do kit DEVE levar as oito regras novas. Cobre RN-02, RN-18.

## Critérios de sucesso

- Um pacote publicado recebe as oito regras na primeira sincronização, sem nenhuma opção além da que já descobre o tipo, e uma aplicação não percebe diferença.
- Um revisor que roda a revisão em um pacote aponta, por exemplo, ferramenta de teste como dependência do consumidor ou mudança que quebra sem subir o número certo da versão.
- A documentação gerada para um pacote diz como instalar, o que é exportado e quais versões das dependências de pares são aceitas.
- A suíte de testes, o lint, a checagem do catálogo, a conferência do pacote e a conferência de sincronia do próprio kit passam.

## Fora do escopo

- Mudar o sincronizador ou a forma de descobrir o tipo: a #190 já entrega o necessário.
- Regras para aplicação e serviço.
- Ganchos, modelos de configuração ou automações que apliquem as regras sozinhos (por exemplo, uma checagem automática do conteúdo publicado): as regras dizem o que fazer, o projeto escolhe a ferramenta.
- Mudar a publicação do próprio claude-kit para seguir as regras novas: se a revisão apontar diferenças, elas viram issue à parte.
- Skills novas para pacote (por exemplo, uma de preparar versão).
- Mudar o comportamento de outros agentes além do revisor (a skill de documentação já é seguida pelo dev-doc).

## Desenho

Esta seção é técnica e serve aos devs.

### Partes

- Regras: oito arquivos novos em `rules/`, cada um registrado em `catalog.json` no grupo `rules` com `"applies": ["package"]`. Nenhuma stack nem `all`. O sincronizador já liga e retira itens por tipo (`withStackItems`, `withoutOtherTypes` e `autoConfig` em `bin/ai-sync.js`), então ele não muda.
- Cabeçalho `paths:` obrigatório, porque `tests/standards.test.js` ("cada padrão de stack se limita aos arquivos da stack e todo padrão é curto") exige `paths` em toda regra que não é `all`, e `lint/content.js` aceita só `paths:` com padrões entre aspas. Proposta de padrões por regra na tabela abaixo (ver D-1).
- Revisão: `skills/code-review/SKILL.md` ganha um passo e `agents/reviewer.md` ganha uma linha no mesmo estilo das de frontend e backend: confira contra as regras de pacote instaladas em `.claude/rules/`; regra não instalada não é exigida.
- Documentação: `skills/documentation/SKILL.md` ganha um passo condicionado às regras de pacote instaladas.
- Testes: arquivo novo `tests/package-rules.test.js` com a lista dos oito nomes, os pontos obrigatórios de cada regra (padrões de texto, como `backendRuleContent` em `tests/standards.test.js`), a instalação por tipo e por perfil e o texto das skills e do revisor. O teste "com o catálogo real os três tipos instalam os mesmos arquivos e só o tipo guardado muda", em `tests/repo-type.test.js`, muda porque a regra mudou: era a RN-12 da #190 ("nenhum tipo liga conteúdo nesta entrega"), que valia até esta issue. Ele passa a exigir aplicação igual a serviço e pacote igual a aplicação mais as oito regras (CA-07).
- Próprio kit: com o perfil `tooling` e o tipo `package` guardado, `npm run sync` passa a gerar `.claude/rules/<regra>.md` para cada regra nova e a registrá-las em `.claude/claude-kit.lock.json`. Cada commit de regra leva a fonte, o catálogo, o teste e esses gerados juntos, senão o gancho de commit recusa.
- O que é pacote para as skills (RN-13): a presença de qualquer `package-*-standard` em `.claude/rules/`. Alternativa recusada por ora: ler `options.type` do registro. Limite conhecido: quem trocou de tipo e editou uma regra de pacote a mantém (comportamento da #190) e continuará sendo revisado por ela até apagá-la.

### Contrato (fixo nesta especificação, usado pelas tarefas de regra, de skill, de README e pelos testes)

| Nome no catálogo | Tema | `paths` propostos | Pontos obrigatórios que o teste confere |
| --- | --- | --- | --- |
| `package-content-standard` | Conteúdo publicado | `package.json`, `.npmignore`, `composer.json`, `.gitattributes` | lista explícita de inclusão; configuração interna de desenvolvimento fora; conferência antes de publicar (no npm, `npm pack --dry-run`) |
| `package-dependency-standard` | Dependências | `package.json`, `composer.json` | ferramenta de desenvolvimento nunca como dependência do consumidor; dependência de pares; faixa de versões |
| `package-publish-guard-standard` | Proteção contra publicação acidental | `package.json`, `composer.json` | marca que recusa a publicação; quem tira a marca; com a marca, o tipo é informado com `--type package` |
| `package-versioning-standard` | Versionamento | `package.json`, `composer.json`, `CHANGELOG.md`, `.changeset/**` | mudança que quebra; os três números; histórico de mudanças; ferramenta de notas do projeto vence |
| `package-public-api-standard` | Interface pública | `package.json`, `**/*.ts`, `**/*.tsx`, `**/*.mts`, `**/*.cts`, `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs`, `**/*.vue`, `**/*.php` | o que é exportado é declarado; o resto é interno; mudar sem quebrar; obsoleto antes de remover |
| `package-types-standard` | Tipos e formato de entrega | `package.json`, `tsconfig*.json`, `**/*.ts`, `**/*.d.ts` | tipos gerados do código; formato do código publicado declarado; tipos por ponto de entrada; pacote sem código tipado |
| `package-third-party-standard` | Arquivos de terceiros | `**/*.woff`, `**/*.woff2`, `**/*.ttf`, `**/*.otf`, `**/*.svg`, `**/*.png`, `**/*.jpg`, `**/*.jpeg`, `**/*.gif`, `**/*.webp`, `**/*.mp3`, `**/*.wav`, `**/*.ogg`, `**/*.m4a`, `**/*.flac`, `**/LICENSE*`, `**/NOTICE*` | licença junto do arquivo; compatível com a do pacote; sem licença não entra |
| `package-release-standard` | Publicação | `package.json`, `composer.json`, `.npmrc`, `.github/workflows/**` | quem publica; de onde sai; verificação antes; nenhum segredo de publicação no código, no repositório ou no pacote |

- Cada regra começa com o título, depois a frase "Esta regra vale para repositórios do tipo pacote publicado." e, quando couber, "Complementa o `<regra geral>`". Sem bloco de código e sem caminho de pasta do projeto, como as regras de backend.
- Os padrões de texto de cada linha da tabela viram expressões no teste. O dev da tarefa escolhe a expressão exata, desde que prove o ponto (e falhe ao retirá-lo).
- Texto do passo na revisão e no revisor: "Em pacote publicado (alguma regra `package-*-standard` instalada em `.claude/rules/`), confira a mudança contra as regras de pacote instaladas: ..." seguido dos oito temas e da classificação da D-6. Sem essas regras, não as exija nem bloqueie por elas.
- Texto do passo na documentação: "Em pacote publicado (alguma regra `package-*-standard` instalada em `.claude/rules/`), a documentação traz como instalar, o que é exportado, as dependências de pares e as versões aceitas, o formato entregue, o histórico de mudanças e os avisos do que vai sair." Sem essas regras, o passo não vale.

## Plano de execução

Um só dev de conteúdo (sugestão: Dev Doc para o texto das regras e das skills, com um Dev Back se a orchestrator preferir separar os testes; a escolha é da orchestrator), dono de todos os arquivos da tarefa.

As tarefas T1 a T9 mudam fontes do conteúdo sincronizado (regras, catálogo, skills e agentes) e alimentam os mesmos arquivos gerados: elas não são paralelas entre si e seguem a ordem fixa de commit T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9. A próxima só começa depois do commit da anterior. A T10 (README) e a T11 (nota de mudança) não mexem em fonte sincronizada e rodam em paralelo com qualquer uma delas.

- Fase 1 (paralelo): T1 [P], T10 [P] e T11 [P]
- Fase 2 (sequencial): T2 → T3 → T4 → T5 → T6 → T7 → T8
- Fase 3 (sequencial): T9
- Gate de fase, ao fim de cada uma, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check`, `npm pack --dry-run` (as oito regras aparecem na lista) e `npm run sync` seguido de `git status --short` sem mudança.
- Na fase 3, antes do reviewer, também a conferência à mão em pasta temporária: `T=$(mktemp -d) && node bin/ai-sync.js "$T" --type package < /dev/null && ls "$T/.claude/rules" && node bin/ai-sync.js "$T" --type app < /dev/null && ls "$T/.claude/rules"; rm -rf "$T"` (na primeira rodada aparecem as oito regras; na segunda elas saem).

O projeto não tem typecheck, build nem formatador: o gate é testes, lint, checagem do catálogo e sincronização sem mudança.

## Tarefas

### T1 [P] Regra de conteúdo publicado e a base dos testes de pacote

- O quê: criar a regra de conteúdo publicado, registrá-la só para o tipo pacote publicado, criar o arquivo de testes das regras de pacote e ajustar o teste que hoje exige que os três tipos instalem os mesmos arquivos.
- Onde: pasta de regras, catálogo, arquivo novo de testes das regras de pacote, teste do tipo do repositório (só o teste do catálogo real) e os arquivos gerados do próprio kit.
- Dev: dev de conteúdo
- Depende de: nada
- Reaproveita: a forma das regras de backend (título, frase de quando vale, "Como testar") e os testes de conteúdo delas; os ajudantes de teste que sincronizam em pasta temporária; a ligação por tipo da #190.
- Atende: RN-01, RN-02, RN-03, RN-14, RN-16; CA-01 a CA-09, CA-17, CA-24.
- Pronto quando:
  - a regra traz os pontos obrigatórios da linha de conteúdo publicado do contrato, com no máximo 60 linhas, lista de arquivos em que vale, sem bloco de código e sem caminho de pasta;
  - o teste prova que ela entra com o tipo pacote publicado informado e descoberto, com e sem perfil, e não entra com aplicação, serviço, sem tipo e sem terminal, nem com stacks reconhecidas;
  - o teste prova que trocar para aplicação a retira, mantém a editada com aviso e não altera arquivo do usuário com o mesmo nome;
  - o teste do catálogo real passa a exigir aplicação igual a serviço e pacote igual a aplicação mais as regras de pacote da lista (a lista cresce a cada tarefa);
  - os arquivos gerados do kit trazem a regra nova e o commit é aceito pelo gancho;
  - o gate passa.
- Teste: integração. Deve falhar primeiro "com o tipo pacote publicado o projeto recebe a regra de conteúdo publicado" (hoje a regra não existe).
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit e3193a9; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T2 Regra de dependências

- O quê: criar a regra de dependências e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T1 (commitada)
- Reaproveita: a base de testes da T1 (basta acrescentar o nome à lista e os pontos obrigatórios).
- Atende: RN-02, RN-04, RN-14; CA-10, CA-17.
- Pronto quando: a regra traz os pontos da linha de dependências do contrato e segue os limites de formato; a lista de regras de pacote dos testes inclui a nova; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de dependências exige dependência de pares com faixa de versões".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 5fbd8d7; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T3 Regra de proteção contra publicação acidental

- O quê: criar a regra de proteção contra publicação acidental e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T2 (commitada)
- Reaproveita: a base de testes da T1; o texto do README sobre a descoberta ignorar pacote privado.
- Atende: RN-02, RN-05, RN-14, RN-15; CA-11, CA-17.
- Pronto quando: a regra traz os pontos da linha de proteção do contrato, com o mecanismo decidido na D-3, e avisa que com a marca ligada o tipo é informado à mão; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de proteção diz que o tipo é informado à mão enquanto a marca estiver ligada".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit d53a453; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T4 Regra de versionamento

- O quê: criar a regra de versionamento e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T3 (commitada)
- Reaproveita: a base de testes da T1; a regra de versão do próprio kit como exemplo do que é mudança que quebra.
- Atende: RN-02, RN-06, RN-14; CA-12, CA-17.
- Pronto quando: a regra traz os pontos da linha de versionamento do contrato e diz que a ferramenta de notas do projeto vence a forma manual; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de versionamento diz quando subir cada número da versão".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit da99d3d; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T5 Regra de interface pública

- O quê: criar a regra de interface pública e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T4 (commitada)
- Reaproveita: a base de testes da T1; a regra de versionamento da T4, citada pelo nome.
- Atende: RN-02, RN-07, RN-14; CA-13, CA-17.
- Pronto quando: a regra traz os pontos da linha de interface pública do contrato, com o prazo do aviso decidido na D-4; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de interface pública exige o aviso de obsoleto antes de remover".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 2aa3d1b; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T6 Regra de tipos e formato de entrega

- O quê: criar a regra de tipos e formato de entrega e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T5 (commitada)
- Reaproveita: a base de testes da T1; a regra de TypeScript do kit, citada sem repetir.
- Atende: RN-02, RN-08, RN-14; CA-14, CA-17.
- Pronto quando: a regra traz os pontos da linha de tipos do contrato, incluindo o caso do pacote sem código tipado; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de tipos exige tipos gerados do código".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit bf0d091; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T7 Regra de arquivos de terceiros

- O quê: criar a regra de arquivos de terceiros e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T6 (commitada)
- Reaproveita: a base de testes da T1.
- Atende: RN-02, RN-09, RN-14; CA-15, CA-17.
- Pronto quando: a regra traz os pontos da linha de arquivos de terceiros do contrato; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de arquivos de terceiros proíbe arquivo sem licença conhecida".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: economico
- Status: feita (commit 6d5b7f3; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T8 Regra de publicação

- O quê: criar a regra de publicação e registrá-la só para o tipo pacote publicado.
- Onde: pasta de regras, catálogo, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T7 (commitada)
- Reaproveita: a base de testes da T1; o padrão de segurança do kit, citado para os segredos; as regras de conteúdo publicado e de proteção, citadas pelo nome.
- Atende: RN-02, RN-10, RN-14; CA-16, CA-17, CA-24.
- Pronto quando: a regra traz os pontos da linha de publicação do contrato, com os valores decididos na D-5; a lista dos testes tem as oito regras; o pacote do kit leva as oito; o gate passa.
- Teste: integração. Deve falhar primeiro "a regra de publicação proíbe segredo de publicação no código e no pacote".
- Gate: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm pack --dry-run`.
- Modelo: padrao
- Status: feita (commit c9d6e7c; teste falhou antes, por a regra ainda não existir; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T9 Revisão de código, revisor e skill de documentação conferem as regras de pacote

- O quê: a skill de revisão, o revisor e a skill de documentação passam a conferir as regras de pacote quando elas estão instaladas, e não as exigem quando não estão.
- Onde: skill de revisão de código, definição do revisor, skill de documentação, testes das regras de pacote e arquivos gerados do kit.
- Dev: dev de conteúdo
- Depende de: T8 (commitada)
- Reaproveita: as linhas do revisor sobre regras de frontend e de backend ("regra que não está instalada não é exigida"); o texto do contrato do Desenho.
- Atende: RN-11, RN-12, RN-13; CA-18 a CA-21.
- Pronto quando:
  - a skill de revisão e o revisor dizem como reconhecer o pacote publicado, citam os oito temas, classificam como na D-6 e dizem que sem as regras instaladas nada é exigido;
  - a skill de documentação traz o passo do contrato, condicionado às regras instaladas;
  - os testes conferem esses textos;
  - o gate passa.
- Teste: integração (texto). Deve falhar primeiro "a skill de revisão confere as regras de pacote só quando estão instaladas".
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 6136aa2; teste "a skill de revisão confere as regras de pacote só quando estão instaladas" falhou antes com "deve ter um passo de pacote publicado"; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T10 [P] README com as regras de pacote publicado

- O quê: a tabela de tipos do README diz que pacote publicado liga as oito regras e a seção de regras cita cada uma, pelo nome e pelo tema.
- Onde: README.
- Dev: dev de conteúdo
- Depende de: nada (usa os nomes e temas do contrato)
- Reaproveita: a tabela de tipos e os parágrafos das regras de backend do README.
- Atende: RN-15, RN-17; CA-22.
- Pronto quando: a linha do pacote publicado na tabela troca "Nada. As regras de pacote publicado virão depois." pelas oito regras; há um parágrafo com cada regra e o tema, que diz que só o tipo pacote publicado as recebe, que a revisão e a documentação as conferem nesse tipo e que pacote marcado como privado precisa informar o tipo à mão; aplicação e serviço continuam "Nada."; o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit 0e54c1b; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

### T11 [P] Nota de mudança minor

- O quê: criar a nota de mudança minor das regras de pacote publicado.
- Onde: pasta de notas de mudança, com um nome novo e único.
- Dev: dev de conteúdo
- Depende de: nada
- Reaproveita: o formato da nota da #190.
- Atende: RN-18; CA-23.
- Pronto quando: a nota tem o cabeçalho só com o pacote do kit e `minor` e um corpo de uma ou duas linhas em português simples sobre as regras de pacote publicado; o gate passa.
- Teste: nenhum (a checagem de nota de mudança do CI confere).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commits b22f7f0 e 8a2be83, este juntando o texto na nota que já existia na branch, por decisão da orchestrator; gate final ok: npm test 2107 de 2107, lint, --check, npm pack --dry-run com as oito regras, sync sem mudança; conferência à mão: pacote recebe as oito regras, aplicação não; projeto sem typecheck)

## Ajustes depois do QA e da revisão

Feitos depois das tarefas T1 a T11. Onde divergem do texto acima, vale o que está aqui.

- A convenção do projeto não dispensa os itens obrigatórios: ela decide como cumpri-los e o que é escolha (43d3f48).
- Versionamento: ao subir um número, os da direita voltam a zero; o que vale antes da 1.0.0 é apresentado como convenção do kit; e o que é só recomendação está marcado assim, também na regra de dependências (0a35de6).
- As regras de interface pública e de arquivos de terceiros valem em mais tipos de arquivo (tabela do Contrato já atualizada), e as regras de interface pública e de conteúdo publicado mandam abrir a regra relacionada que não é carregada em mudança só de código (055b24c). Fonte dos tipos de arquivo: decisão da orchestrator, a partir de achado do QA.
- Conteúdo publicado: traz o padrão do Composer que funciona e avisa que arquivos de exclusão em subpastas retiram itens da lista sem avisar (543d28e).
- Os testes protegem também as linhas do que conta como mudança que quebra e as do Composer (dbe37da).
- O README diz como desligar as regras de pacote e que a regra editada é mantida e cobrada até ser apagada (639293c).
- Cada regra separa o que é obrigatório do que é "Escolha do projeto" (f121bde).
- D-6 na revisão: em projeto com ferramenta de notas de versão, a nota do tipo certo conta como subir o número certo. Dois testes novos protegem linhas da regra de tipos (0818ac4).
- Gate em 86f2ebf, com a branch principal mesclada: npm test 2186 de 2186, lint e --check verdes.
- Depois de 86f2ebf: acerto do texto do Composer sobre `* export-ignore` (d4848e1) e nova junção com a branch principal, já com a #275 (c361e7c). Gate em c361e7c: npm test 2223 de 2223, lint e --check verdes, pacote com as oito regras.
- O teste da regra de pacote editada deixou de depender da frase exata do aviso, a pedido da orchestrator, por causa do PR #282 (issue #279); sem o aviso, o teste falha (54c176f). Gate em 54c176f: npm test 2223 de 2223, lint e --check verdes; os mesmos 2223 passaram em uma cópia descartável com a branch da #279 juntada.
- Vereditos: reviewer-2 aprovou em 86f2ebf (2223 testes na junção com a branch principal); qa aprovou em dc20f7f, e os ajustes posteriores a esse commit foram conferidos só pelo reviewer-2.
- A D-9 segue em aberto: a regra de tipos fica como aprovada, sem exceção, e uma mudança virá em commit próprio se o usuário aprovar.

## Dúvidas

As tarefas seguem com a recomendação de cada dúvida até o usuário responder na aprovação.

### Só o usuário responde

- D-1: Toda regra que não vale para qualquer projeto precisa, hoje, de uma lista de arquivos em que vale (a regra só é lida quando o agente mexe nesses arquivos). Para as regras de pacote, isso pode fazer a regra não ser lida em uma mudança que importa (por exemplo, a de versionamento ao mexer só no código). Recomendação: manter a lista, com os arquivos propostos no Desenho, e não mudar a exigência do kit nesta issue. Alternativa: permitir regra de tipo sem lista, o que muda a checagem do kit.
- D-2: As regras valem só para npm ou também para Composer e outros gerenciadores? A descoberta do tipo é só npm, mas o tipo pode ser informado à mão em qualquer projeto. Recomendação: texto genérico, com o nome do npm e, quando muda, o do Composer; outros gerenciadores ficam pelo princípio.
- D-3: Como marcar o pacote para recusar a publicação enquanto não está pronto? Recomendação: no npm, a marca de pacote privado, que o próprio npm respeita, e no Composer não registrar o pacote nem criar a etiqueta de versão; quem tira a marca é o dono do pacote, no mesmo pull request que prepara a primeira versão. Alternativa: um passo antes da publicação que falha de propósito.
- D-4: Quanto tempo o aviso de obsoleto precisa durar antes de remover algo? Recomendação: o aviso sai em pelo menos uma versão de novidade compatível antes da versão que remove, e a remoção só acontece em versão que quebra.
- D-5: Quem publica e de onde? Recomendação: só a automação de publicação do repositório, a partir da branch principal ou de uma etiqueta de versão, depois de testes, lint e conferência do conteúdo passarem; o segredo de publicação fica só no cofre de segredos da automação; publicação manual da máquina de alguém só em emergência, decidida pelo dono. Alternativa: a regra só exige que o projeto declare quem, de onde e com qual verificação, sem fixar os valores.
- D-6: Na revisão, qual descumprimento das regras de pacote bloqueia a entrega? Recomendação: bloqueia mudança que quebra quem usa sem subir o número certo da versão ou sem aviso de obsoleto, ferramenta de desenvolvimento como dependência do consumidor, arquivo de terceiro sem licença, configuração interna ou segredo indo para o pacote e segredo de publicação no repositório; o resto segue a gravidade do achado.
- D-7: Reconhecer o pacote publicado pelas regras instaladas, e não pelo tipo guardado no registro, é aceitável? Recomendação: sim, é o mesmo critério que o revisor já usa para frontend e backend, e funciona mesmo sem registro. O custo é que uma regra de pacote editada e mantida depois de trocar o tipo continua sendo cobrada até ser apagada.
- D-8: O próprio claude-kit passa a receber as oito regras e a ser revisado por elas. Se a primeira revisão apontar diferenças na publicação do kit, elas viram issue à parte (Fora do escopo). Recomendação: aceitar.

- D-9 (decidida pelo usuário em 2026-12-24; surgiu depois da aprovação): em pacote de JavaScript puro, os arquivos de tipos podem ser escritos à mão? A RN-08 exige tipos gerados do próprio código e dispensa os tipos em pacote sem código tipado, mas não diz o que vale para quem escreve tipos à mão nesse caso. Decisão: pode, desde que um teste confira que eles batem com o código; para pacote em TypeScript nada muda.

### Do product-owner

Nenhuma.
