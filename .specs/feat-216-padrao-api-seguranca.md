# Padrões de API, contrato, observabilidade e segurança HTTP para backend, e testes de acesso em rota

> Status: em-revisao
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/216-padrao-api-seguranca
> Criada em: 2026-12-23

## Objetivo

Todo backend repete as mesmas decisões (configuração, validação, formato de erro, versão das rotas, documentação, contrato REST, log, cabeçalhos de segurança, CORS, desligamento) e cada projeto decide do zero ou esquece alguma. Além disso, nada obriga a provar com teste que quem não pode acessar uma rota é barrado.

Esta tarefa cria quatro regras novas de backend, instaladas só nos projetos NestJS, Laravel e AdonisJS, e acrescenta ao padrão de testes os testes de quem não pode acessar uma rota. Cobre o conteúdo das issues #216 (com o comentário do contrato REST), #217 e #227. Os agentes, o revisor e a revisão de código passam a cobrar essas regras em pull requests seguintes.

## Regras

- RN-01: Este pull request só cria regras novas e ajusta o padrão de testes. Não muda agentes, o revisor nem a revisão de código. Fonte: usuário.
- RN-02: As regras novas valem para qualquer framework de backend e não citam projeto nem empresa. O que depende de biblioteca aparece como "escolha do projeto". Fonte: usuário e issue #216.
- RN-03: Cada regra diz, em cada ponto, o que é obrigatório e o que é escolha do projeto. Fonte: issue #216.
- RN-04: As regras novas são instaladas pela detecção de stack só em projetos NestJS, Laravel e AdonisJS. Não são instaladas em projeto de frontend sem backend, em projeto sem stack reconhecida nem no próprio kit. Fonte: usuário e issue #216.
- RN-05: Cada regra tem no máximo 60 linhas contadas pelo teste do kit, cabeçalho incluído. Fonte: teste de padrões do kit.
- RN-06: Divisão do conteúdo em quatro regras (decisão desta especificação, para caber no limite com o "como testar" de cada ponto):
  - `api-standard`: configuração validada na subida, validação de entrada, formato único de erro, prefixo e versão das rotas, documentação interativa. Fonte: issue #216.
  - `api-contract-standard`: o contrato REST. Fonte: comentário do usuário na issue #216.
  - `observability-standard`: log de requisição, nível de log, posição do log antes do CORS, desligamento ordenado e como testar cada um. Fonte: issue #217.
  - `http-security-standard`: cabeçalhos de segurança, CORS e como testar cada um. Fonte: issue #217.
- RN-07: Configuração lida de um único lugar e validada na subida; a mensagem de falha diz a regra sem repetir o valor recebido. Fonte: issue #216.
- RN-08: Validação global de entrada que recusa campos não descritos, converte tipos e responde com mensagens em português. Fonte: issue #216.
- RN-09: Formato único de erro com código, mensagem sempre em texto, caminho e lista de campos na validação; vale também para rota inexistente e para erro de leitura do corpo. Erro inesperado tem mensagem fixa, e resposta 5xx nunca traz detalhe interno nem pilha; a pilha só vai para o log. Fonte: issue #216.
- RN-10: Rotas com prefixo e versão; saúde e documentação ficam fora do prefixo; rota inexistente responde no formato único de erro. Fonte: issue #216.
- RN-11: Documentação interativa gerada a partir do código, com as respostas de erro padrão descritas por um único recurso reaproveitável, desligada por padrão em produção, e com a política de conteúdo relaxada só nas rotas da página da documentação. Fonte: issue #216.
- RN-12: Contrato REST: endereços nomeiam recursos; método e código de resposta dizem o que aconteceu, com regra para ações que não são criar, ler, alterar ou apagar; listagem paginada desde o início com tamanho máximo; ação que o cliente pode repetir não duplica o resultado; rota ou campo publicado não é renomeado nem removido sem plano de compatibilidade e ordem de publicação; identificador em formato inválido responde erro do cliente, nunca do servidor. Fonte: comentário do usuário na issue #216.
- RN-13: Log em JSON, uma linha por requisição, só com método, caminho sem a consulta, código e tempo; a regra lista o que nunca vai para o log (corpo, cabeçalhos, consulta, dados pessoais, senhas, tokens). Nível vem da configuração; 4xx em nível de aviso e 5xx em nível de erro; o log de requisição vem antes do CORS, para registrar também a pré-requisição. Fonte: issue #217.
- RN-14: Cabeçalhos de segurança em toda resposta, inclusive de erro. Origens do CORS em lista na configuração, nenhuma liberada por padrão, sem curinga, cada item validado como origem. Fonte: issue #217.
- RN-15: Desligamento ordenado com tempo-limite configurável: para de aceitar, espera as requisições em andamento, fecha as conexões e força a saída no prazo. Fonte: issue #217.
- RN-16: Cada ponto da #217 diz como testar; o desligamento é simulado dentro do teste, e a conferência com o sinal real fica para quem valida. Fonte: issue #217.
- RN-17: Toda rota nova ou alterada tem testes de quem não pode: sem login, sem a permissão e com login de outro dono tentando o registro pelo identificador; em escrita, o teste confere que o registro não mudou. A proteção é comparada com a das rotas irmãs (alterar e apagar nunca exigem menos que ler); item pai bloqueado bloqueia criar, alterar e apagar os filhos; outros caminhos para a mesma ação (tempo real, envio de arquivo) têm as mesmas checagens, e o arquivo não é guardado antes da autorização. Entra no padrão de testes, valendo quando o projeto tem rotas. Fonte: issue #227.
- RN-18: Tudo sai numa versão minor, com nota de mudança, entrada no catálogo para cada regra nova e lista de regras do README atualizada. Fonte: usuário.

## Critérios de aceite

### Conteúdo das regras

- CA-01: QUANDO a `api-standard` é lida ENTÃO ela DEVE trazer cada ponto de RN-07 a RN-11 como item verificável, cada um marcado como obrigatório ou escolha do projeto. (RN-03, RN-07 a RN-11)
- CA-02: QUANDO a `api-contract-standard` é lida ENTÃO ela DEVE trazer os seis pontos de RN-12, incluindo o tamanho máximo da página, a repetição sem duplicar, o plano de compatibilidade com ordem de publicação e o identificador inválido como erro do cliente. (RN-03, RN-12)
- CA-03: QUANDO a `observability-standard` é lida ENTÃO ela DEVE trazer RN-13, RN-15 e a lista do que nunca vai para o log, e dizer como testar cada ponto, com o desligamento simulado no teste e o sinal real com quem valida. (RN-13, RN-15, RN-16)
- CA-04: QUANDO a `http-security-standard` é lida ENTÃO ela DEVE trazer RN-14 e dizer como testar cada ponto (cabeçalhos também em resposta de erro, origem fora da lista recusada, configuração com curinga ou origem inválida recusada na subida). (RN-14, RN-16)
- CA-05: QUANDO o padrão de testes é lido ENTÃO ele DEVE trazer todos os pontos de RN-17, válidos quando o projeto tem rotas, sem perder nenhum item que já tinha. (RN-17)
- CA-06: QUANDO qualquer regra nova ou alterada é lida ENTÃO ela NÃO DEVE citar projeto, empresa nem cliente, e NÃO DEVE trazer comentários em exemplos de código. (RN-02)
- CA-07: QUANDO o teste de padrões do kit roda ENTÃO cada regra nova DEVE ter no máximo 60 linhas e começar pelo cabeçalho de caminhos. (RN-05)

### Instalação

- CA-08: QUANDO o projeto é NestJS, Laravel ou AdonisJS ENTÃO a sincronização DEVE instalar as quatro regras novas, além das gerais e da regra da própria stack. (RN-04)
- CA-09: QUANDO o projeto é só React, ou não tem stack reconhecida ENTÃO a sincronização NÃO DEVE instalar nenhuma das quatro regras. (RN-04)
- CA-10: QUANDO o projeto tem React e NestJS ENTÃO a sincronização DEVE instalar as regras das duas stacks e as quatro regras novas, cada uma uma vez. (RN-04)
- CA-11: QUANDO o kit é sincronizado nele mesmo ENTÃO o `.claude/` gerado NÃO DEVE ganhar nenhuma das quatro regras; só o padrão de testes gerado muda. (RN-04, RN-17)
- CA-12: QUANDO a checagem do catálogo roda ENTÃO ela DEVE passar sem aviso de regra fora do catálogo. (RN-18)

### Versão e documentação

- CA-13: QUANDO o pull request é aberto ENTÃO ele DEVE ter uma nota de mudança minor e o README DEVE citar as quatro regras e as stacks em que são instaladas. (RN-18)

## Critérios de sucesso

- Um projeto NestJS, Laravel ou AdonisJS sincronizado recebe as quatro regras, e um projeto de frontend ou sem stack continua como antes.
- Lint, suíte completa, checagem do catálogo e sincronização do kit sem mudança passam.

## Fora do escopo

- Mudar os agentes de backend e o QA para seguirem e relatarem as regras (critérios das issues #216, #217 e #227 sobre agentes): fica para o pull request da #223.
- Mudar o revisor e a skill de revisão para cobrarem as regras: fica para os pull requests da #228 e #229.
- Instalar as regras novas pelos perfis manuais (`backend`, `default`): ver D-1.
- Criar stack nova para frameworks de backend que o kit ainda não detecta (Express, Fastify e outros).

## Plano de execução

Um dev (Dev Back do kit), na mesma pasta, tudo em sequência. As tarefas T1 a T6 mudam fontes do conteúdo sincronizado (`rules/` e `catalog.json`): a próxima só começa depois do commit da anterior. O texto de cada regra é commitado antes da entrada dela no catálogo, porque o catálogo não pode apontar para regra que não existe. Até a T6, a checagem do catálogo só avisa que as regras novas estão fora dele; esse aviso é esperado.

- Fase 1 (sequencial): T1 → T2 → T3 → T4 → T5 → T6 → T7
- Gate de fase 1, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` sem aviso, `npm pack --dry-run` com as quatro regras no pacote, e `npm run sync` seguido de `git status --short` sem mudança. Também a conferência em pasta temporária: `T=$(mktemp -d) && echo '{"dependencies":{"@nestjs/core":"10"}}' > "$T/package.json" && node bin/ai-sync.js "$T" && ls "$T/.claude/rules"; rm -rf "$T"` (as quatro regras aparecem) e o mesmo com `{"dependencies":{"react":"18"}}` (não aparecem).

O projeto não tem typecheck, build nem formatador (JavaScript sem compilação). Não há `Typecheck lento`.

## Tarefas

Regras comuns das tarefas T1 a T4:
- Arquivo em `rules/` (lugar único para regra que vale para mais de uma stack, como `rules/format-standard.md`), não em `stacks/<stack>/rules/`.
- Cabeçalho `paths:` com `**/*.ts`, `**/*.js`, `**/*.mjs`, `**/*.cjs` e `**/*.php`. Lista curta de propósito: cobre o ponto de entrada, a configuração e os testes, onde ficam log, CORS e desligamento, que as listas das regras de stack não cobrem. Em projeto com frontend e backend juntos, a regra também carrega em arquivos `.ts` do frontend (sem `.tsx` e `.jsx`); ver D-2.
- No máximo 60 linhas pelo teste (`split('\n').length`): com a quebra de linha final, o arquivo tem até 59 linhas de texto, cabeçalho incluído.
- Título, uma linha dizendo para quem vale, e cada item marcado como obrigatório ou escolha do projeto. Sem nome de projeto ou empresa e sem comentários em código.

### T1 Texto da `api-standard`

- O quê: criar a regra com configuração, validação de entrada, formato de erro, prefixo e versão, e documentação.
- Onde: `rules/api-standard.md` (novo).
- Dev: Dev Back
- Depende de: nada
- Reaproveita: a forma de `rules/format-standard.md` e os itens de configuração e validação de `stacks/nestjs/rules/nestjs-standard.md`, dizendo-os de forma genérica.
- Atende: RN-02, RN-03, RN-05 a RN-11; CA-01, CA-06, CA-07.
- Pronto quando: a regra segue as regras comuns e traz todos os pontos de RN-07 a RN-11; o gate passa.
- Teste: nenhum nesta tarefa (só texto); o conteúdo é conferido na T6.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check` (aviso de regra fora do catálogo esperado).
- Commit: `Feat :sparkles: [#216] Adiciona o padrão de API para backend`
- Modelo: padrao
- Status: pendente

### T2 Texto da `api-contract-standard`

- O quê: criar a regra do contrato REST.
- Onde: `rules/api-contract-standard.md` (novo).
- Dev: Dev Back
- Depende de: T1 (commitada)
- Reaproveita: o comentário do usuário na issue #216.
- Atende: RN-02, RN-03, RN-05, RN-06, RN-12; CA-02, CA-06, CA-07.
- Pronto quando: a regra segue as regras comuns e traz os seis pontos de RN-12; o gate passa.
- Teste: nenhum (só texto); conferido na T6.
- Gate: o mesmo da T1.
- Commit: `Feat :sparkles: [#216] Adiciona o padrão de contrato REST para backend`
- Modelo: padrao
- Status: pendente

### T3 Texto da `observability-standard`

- O quê: criar a regra de log e desligamento ordenado, com como testar cada ponto.
- Onde: `rules/observability-standard.md` (novo).
- Dev: Dev Back
- Depende de: T2 (commitada)
- Reaproveita: o item de log de `rules/security-standard.md`, sem repeti-lo, apontando para ele.
- Atende: RN-02, RN-03, RN-05, RN-06, RN-13, RN-15, RN-16; CA-03, CA-06, CA-07.
- Pronto quando: a regra segue as regras comuns, traz RN-13 e RN-15, a lista do que nunca vai para o log e como testar cada ponto; o gate passa.
- Teste: nenhum (só texto); conferido na T6.
- Gate: o mesmo da T1.
- Commit: `Feat :sparkles: [#217] Adiciona o padrão de observabilidade para backend`
- Modelo: padrao
- Status: pendente

### T4 Texto da `http-security-standard`

- O quê: criar a regra de cabeçalhos de segurança e CORS, com como testar cada ponto.
- Onde: `rules/http-security-standard.md` (novo).
- Dev: Dev Back
- Depende de: T3 (commitada)
- Reaproveita: `rules/security-standard.md`, sem repetir o que ele já diz.
- Atende: RN-02, RN-03, RN-05, RN-06, RN-14, RN-16; CA-04, CA-06, CA-07.
- Pronto quando: a regra segue as regras comuns e traz RN-14 e como testar cada ponto; o gate passa.
- Teste: nenhum (só texto); conferido na T6.
- Gate: o mesmo da T1.
- Commit: `Feat :sparkles: [#217] Adiciona o padrão de segurança HTTP para backend`
- Modelo: padrao
- Status: pendente

### T5 Testes de quem não pode acessar no padrão de testes

- O quê: acrescentar ao padrão de testes uma seção curta "Rota nova ou alterada" com os pontos de RN-17, válida quando o projeto tem rotas.
- Onde: `rules/testing-standard.md` e `tests/team.test.js` (teste do conteúdo, ao lado dos testes do padrão de segurança).
- Dev: Dev Back
- Depende de: T4 (commitada)
- Reaproveita: `ruleText` de `tests/team.test.js`. O padrão de testes já vale para todos os projetos, sem `paths`, e carrega também nos arquivos de teste; assim os testes de acesso valem também em backend que o kit não detecta. O padrão de segurança não muda (o item de conferir o dono do recurso continua lá; o de testes passa a exigir a prova).
- Atende: RN-17; CA-05, CA-06, CA-11.
- Pronto quando: o padrão de testes traz todos os pontos de RN-17, mantém os itens atuais e fica bem abaixo de 60 linhas; o `.claude/rules/testing-standard.md` gerado do kit entra no mesmo commit pelo gancho; o gate passa.
- Teste: conteúdo com `node --test`. Deve falhar primeiro "o padrão de testes exige os testes de quem não pode acessar em rota nova ou alterada" (sem login, sem permissão, outro dono, registro não mudou, rotas irmãs, item pai bloqueado, tempo real e envio de arquivo, arquivo não guardado antes da autorização).
- Gate: `node --test tests/team.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Commit: `Feat :sparkles: [#227] Exige testes de quem não pode acessar em rota nova ou alterada`
- Modelo: padrao
- Status: pendente

### T6 Catálogo e testes de instalação e conteúdo das regras novas

- O quê: registrar as quatro regras no catálogo com `applies: ["nestjs", "laravel", "adonisjs"]` e testar a instalação e o conteúdo.
- Onde: `catalog.json` (grupo `rules`) e `tests/standards.test.js`.
- Dev: Dev Back
- Depende de: T5 (commitada)
- Reaproveita: a seleção atual do sincronizador, que já instala item com várias stacks em `applies` (há uma skill assim no catálogo), sem mudar o sincronizador; `sync`, `rulesOf`, `projects` e `stackRules` de `tests/standards.test.js`; o teste "cada padrão de stack se limita aos arquivos da stack e todo padrão é curto", que passa a cobrir as regras novas.
- Atende: RN-04, RN-05, RN-18; CA-01 a CA-04, CA-06 a CA-12.
- Pronto quando:
  - `stackRules` de nestjs, laravel e adonisjs inclui as quatro regras, e a expectativa fixa do Laravel com pacote de idiomas também;
  - o teste de React com NestJS recebe as quatro uma vez;
  - testes negativos: projeto só React e projeto sem stack não recebem as regras; os perfis `backend` e `tooling` continuam só com as regras gerais;
  - um teste por regra confere os pontos obrigatórios de CA-01 a CA-04 e a marcação de obrigatório e escolha do projeto;
  - um teste confere que nenhuma regra nova tem bloco de código com comentário;
  - `node bin/ai-sync.js --check` passa sem aviso e o `.claude/` do kit não muda;
  - o gate passa.
- Teste: integração e conteúdo com `node --test`. Deve falhar primeiro "projeto nestjs recebe os padrões gerais e só os de nestjs" com as quatro regras na lista (hoje elas não estão no catálogo).
- Gate: `node --test tests/standards.test.js`, `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Commit: `Feat :sparkles: [#216] Instala os padrões de backend nas stacks NestJS, Laravel e AdonisJS`
- Modelo: economico
- Status: pendente

### T7 README e nota de mudança

- O quê: citar as quatro regras e as stacks em que são instaladas no README, e criar a nota de mudança minor.
- Onde: `README.md` (parágrafo das regras) e arquivo novo em `.changeset/`.
- Dev: Dev Back
- Depende de: T6 (commitada)
- Reaproveita: o parágrafo das regras do README e o formato das notas de mudança anteriores.
- Atende: RN-18; CA-13.
- Pronto quando: o README cita as quatro regras, que são instaladas em NestJS, Laravel e AdonisJS e não em frontend, e que o padrão de testes exige os testes de quem não pode acessar; a nota tem só `"@felipe-sant/claude-kit": minor` no cabeçalho e uma ou duas linhas em português simples citando #216, #217 e #227; o gate de fase passa.
- Teste: nenhum (só texto; a checagem de nota de mudança do CI confere).
- Gate: `npm run lint`, `npm test` e o gate de fase 1.
- Commit: `Docs :bulb: [#216] Documenta os padrões de backend e adiciona a nota de mudança`
- Modelo: economico
- Status: pendente

## Dúvidas

### Do product-owner (regra de negócio)

- D-1: Os perfis manuais `backend` e `default` devem levar as quatro regras novas, como os perfis `frontend` e `default` já levam as de React? Hoje, com `--profile backend`, elas não são instaladas, e backend que o kit não detecta (Express, Fastify) também fica sem elas. Esta especificação deixa os perfis como estão; se a resposta for sim, entra uma tarefa a mais, depois da T6, mexendo em `profiles/` e nos testes de perfil.

### Só o usuário responde

- D-2: A lista de caminhos curta (`.ts`, `.js`, `.mjs`, `.cjs` e `.php`) carrega as regras também em arquivos `.ts` do frontend num projeto com frontend e backend juntos. Aceita esse custo, ou prefere listar pastas de backend (mais preciso, mas pode não carregar em projetos com outra estrutura)?
- D-3: Este pull request fecha as issues #216, #217 e #227 ou só as referencia, já que os critérios delas sobre agentes, revisor e QA ficam para os pull requests da #223, #228 e #229?
