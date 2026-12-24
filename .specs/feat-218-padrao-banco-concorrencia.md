# Regras de banco de dados e de ações simultâneas para backend

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/218-padrao-banco-concorrencia
> Criada em: 2026-12-23

## Objetivo

Hoje o kit só tem itens soltos sobre banco (consulta parametrizada, não devolver o registro inteiro, não editar migração aplicada). Esta tarefa cria quatro regras novas para projetos de backend: acesso a banco e seus testes (#218), mudança de esquema em etapas (#224), consultas seguras e previsíveis (#225) e ações repetidas, simultâneas e com efeito em outros serviços (#226). As regras são instaladas automaticamente nos projetos NestJS, Laravel e AdonisJS, pela detecção de stack que já existe. Este pull request só cria as regras; os agentes passam a segui-las no pull request da #223.

## Regras

- RN-01: São quatro regras novas: acesso a banco, mudança de esquema, consultas e ações simultâneas. Fonte: issues #218, #224, #225 e #226; usuário (desenho).
- RN-02: As regras são instaladas só em projetos detectados como NestJS, Laravel ou AdonisJS, pela detecção atual, sem opção nova no sincronizador. Fonte: usuário.
- RN-03: As regras são genéricas: não citam projeto, empresa nem ferramenta obrigatória; ferramentas só aparecem como exemplo entre parênteses. Fonte: usuário e #225.
- RN-04: Cada regra segue o formato das regras do kit: título "Padrão de ...", uma frase dizendo quando vale e que a convenção do projeto vence, e itens curtos e verificáveis. A frase de abertura diz que a regra vale quando o projeto usa banco relacional (nas três de banco) ou grava dados e chama outros serviços (na de ações simultâneas). Fonte: usuário e #218.
- RN-05: Cada ponto das quatro issues aparece em pelo menos um item de alguma regra (tabela abaixo). Fonte: issues.
- RN-06: As regras novas não contradizem as que já existem (segurança, NestJS, Laravel e AdonisJS); onde o assunto já está em outra regra, a nova complementa. Fonte: product-owner.
- RN-07: A mudança é uma versão minor (conteúdo novo instalado). Fonte: regra de versão do projeto.
- RN-08: Os perfis ficam como estão: nenhum perfil passa a levar as regras novas. Fonte: usuário (D-1).
- RN-09: As regras de acesso a banco e de mudança de esquema também valem nos arquivos de esquema das ferramentas de banco (por exemplo, `.prisma`), sem tornar nenhuma ferramenta obrigatória. Fonte: usuário (D-2).
- RN-10: O pull request fecha as quatro issues (#218, #224, #225 e #226) e registra na descrição o que delas ficou para o pull request da #223. Fonte: usuário (D-3).

### Cobertura dos pontos das issues

| Issue | Ponto | Regra |
| ----- | ----- | ----- |
| #218 | Acesso por contrato abstrato, com implementação real e falsa em memória | acesso a banco |
| #218 | Bateria única de testes de contrato rodando contra as duas implementações | acesso a banco |
| #218 | Acesso real testado contra banco em memória criado com as migrações reais | acesso a banco |
| #218 | Migrações versionadas, com comandos para gerar e aplicar | acesso a banco |
| #218 | Conexão obrigatória na configuração, nunca mostrada em mensagem, log ou resposta | acesso a banco |
| #218 | Filtro de erros do banco com mensagem fixa, sem dados da consulta no log | acesso a banco |
| #218 | Resposta nunca devolve o registro inteiro; conversão campo a campo | acesso a banco |
| #218 | Identificadores que não deixam adivinhar a quantidade de registros | acesso a banco |
| #218 | Como escolher a ferramenta de acesso, registrando a escolha e o motivo | acesso a banco |
| #218 | Ferramentas que geram código antes de compilar e a instalação só de produção | acesso a banco |
| #224 | Mudança em etapas: acrescentar, migrar uso e preencher, remover em entrega posterior (renomear, remover, trocar tipo, tornar obrigatório, índice ou chave em tabela grande) | mudança de esquema |
| #224 | Versão antiga e nova da aplicação funcionam com o banco durante a troca | mudança de esquema |
| #224 | Preenchimento não remove nada, roda em lotes e pode ser repetido | mudança de esquema |
| #224 | Índice e restrição em tabela grande sem travar leitura e escrita | mudança de esquema |
| #224 | Migração não espera trava por tempo indefinido | mudança de esquema |
| #224 | Migração aplicada nunca é editada; correção vem em uma nova | mudança de esquema |
| #224 | Conferir depois de aplicar que o objeto existe e está válido | mudança de esquema |
| #224 | Cada entrega diz a etapa e a ordem de publicação | mudança de esquema |
| #224 | Quando não dá para desfazer, isso fica dito | mudança de esquema |
| #225 | Índice em filtro, junção e chave estrangeira; índice novo só com a consulta que o justifica | consultas |
| #225 | Nada de consulta por item dentro de repetição | consultas |
| #225 | Listagem paginada, tamanho máximo, desempate por valor único, cursor em tabela que cresce muito | consultas |
| #225 | Transação curta, sem chamada a serviço externo dentro | consultas |
| #225 | Conexões reaproveitadas | consultas |
| #225 | Filtro de dono em toda consulta, inclusive totais e exportações | consultas |
| #225 | Exclusão lógica respeitada em todas as leituras | consultas |
| #225 | Busca por texto trata acento, maiúsculas, espaços e curingas digitados | consultas |
| #225 | Resultado cortado por limite não é apresentado como completo | consultas |
| #226 | Verificar e depois gravar seguro com duas requisições ou duas cópias da aplicação | ações simultâneas |
| #226 | Ação repetida não duplica o resultado | ações simultâneas |
| #226 | Mudança de estado confere o estado atual, também nos itens ligados | ações simultâneas |
| #226 | Avisos e chamadas externas só depois da gravação confirmada, com tempo limite e nova tentativa ou conciliação; falha só em log não basta | ações simultâneas |
| #226 | Item de fila que sempre falha conta tentativas e sai da frente | ações simultâneas |
| #226 | Datas e períodos com o fuso certo e fim de mês tratado | ações simultâneas |

## Critérios de aceite

- CA-01: QUANDO cada regra nova é lida ENTÃO ela DEVE trazer, em linguagem direta, todos os pontos da linha correspondente da tabela de cobertura. Cobre RN-01, RN-05.
- CA-02: QUANDO o sincronizador roda em um projeto NestJS, Laravel ou AdonisJS ENTÃO ele DEVE instalar as regras gerais, a regra da stack e as quatro regras novas, e nada mais. Cobre RN-02.
- CA-03: QUANDO o sincronizador roda em um projeto React, TypeScript sem backend, Redux, com biblioteca de tradução ou sem stack reconhecida ENTÃO ele NÃO DEVE instalar nenhuma das quatro regras. Cobre RN-02.
- CA-04: QUANDO o projeto tem frontend e backend juntos (por exemplo, React e NestJS) ENTÃO as quatro regras DEVEM ser instaladas uma única vez. Cobre RN-02.
- CA-05: QUANDO o sincronizador roda com qualquer perfil (`backend`, `default`, `frontend`, `tooling`) ENTÃO o resultado DEVE ser o mesmo de hoje, sem as regras novas. Cobre RN-02, RN-08.
- CA-06: QUANDO as regras são lidas ENTÃO nenhuma DEVE citar projeto, empresa ou dado de negócio, nem exigir uma ferramenta específica. Cobre RN-03.
- CA-07: QUANDO a checagem de conteúdo e os testes de padrões rodam ENTÃO cada regra DEVE passar: cabeçalho só com a lista de caminhos entre aspas, título "# Padrão de ...", quebra de linha final e no máximo 60 linhas (o limite já é conferido pelo teste de padrões, que mede toda regra do catálogo). Cobre RN-04.
- CA-08: QUANDO as regras novas são lidas junto das de segurança, NestJS, Laravel e AdonisJS ENTÃO nenhum item DEVE contradizer item dessas regras. Cobre RN-06.
- CA-09: QUANDO a regra já instalada foi editada pelo usuário e o sincronizador roda de novo ENTÃO ela NÃO DEVE ser alterada, como qualquer regra do kit hoje. Cobre RN-02.
- CA-10: QUANDO a checagem do catálogo roda ENTÃO ela DEVE passar sem aviso, com as quatro regras registradas. Cobre RN-01.
- CA-11: QUANDO o kit sincroniza a si mesmo com o perfil `tooling` ENTÃO nada DEVE mudar na pasta gerada. Cobre RN-02.
- CA-12: QUANDO o pull request é aberto ENTÃO ele DEVE ter uma nota de mudança minor em português simples, e o README DEVE citar as quatro regras e em que projetos entram. Cobre RN-07.
- CA-13: QUANDO o pull request é aberto ENTÃO a descrição DEVE fechar as issues #218, #224, #225 e #226 e listar, em Observações, os critérios das issues que ficaram para o pull request da #223 (agentes e sdd). Cobre RN-10.
- CA-14: QUANDO o cabeçalho de caminhos das regras de acesso a banco e de mudança de esquema é lido ENTÃO ele DEVE incluir os arquivos de esquema de ferramentas de banco (por exemplo, `**/*.prisma`) além dos de código e SQL. Cobre RN-09.

## Critérios de sucesso

- Um projeto NestJS, Laravel ou AdonisJS sincronizado recebe as quatro regras e os devs passam a ter, por escrito, como acessar, mudar e consultar o banco e como tratar ações repetidas.
- Projetos sem backend não percebem diferença.
- Lint, testes, checagem do catálogo e conferência de sincronia do kit passam.

## Fora do escopo

- Mudar agentes (dev-database, dev-backend, reviewer, sdd) para seguir e conferir as regras: os critérios das issues sobre agentes ficam registrados para o pull request da #223 (e na descrição deste pull request, CA-13). São eles: #218, o agente de banco e o revisor seguem e conferem a regra de acesso; #224, o dev de banco diz a etapa e como desfazer, e o revisor bloqueia remoção ou renome em um passo só de algo que o código publicado usa; #225, os agentes de banco, backend e revisão seguem e conferem a regra de consultas; #226, o sdd inclui critérios de repetição e concorrência quando a tarefa grava dados ou dispara avisos, e o dev de backend e o revisor seguem e conferem a regra, com teste para ação repetida.
- Mudar a skill de revisão de código.
- A skill de migração da #222 (a #224 pede que ela siga a regra de mudança de esquema, quando for criada).
- Detectar banco ou ferramenta de acesso (ORM): as issues #218, #224 e #225 pedem a instalação só em projetos com banco; por decisão do usuário, a instalação é por stack de backend, e a frase de abertura de cada regra diz que ela vale quando há banco.
- Opção nova no sincronizador.
- Incluir as regras em perfis: decisão do usuário (D-1).

## Plano de execução

Um só executor (dev-database). As tarefas T1 a T4 mexem nas mesmas fontes sincronizadas (`rules/` e `catalog.json`) e no mesmo teste, então seguem em ordem fixa de commit: a próxima só começa depois do commit da anterior. T5 e T6 não tocam fonte sincronizada.

- Fase 1 (sequencial): T1 → T2 → T3 → T4
- Fase 2 (paralelo): T5 [P] T6 [P]
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint`, `npm test` (suíte completa), `node bin/ai-sync.js --check` sem aviso e `npm run sync` seguido de `git status --short` sem mudança. O projeto é JavaScript sem typecheck nem formatador; o lint é o oxlint mais a checagem de formato do conteúdo.

## Tarefas

### T1: Regra de acesso a banco

- O quê: criar a regra de acesso a banco, registrá-la no catálogo e prová-la nos testes de instalação.
- Onde: `rules/database-access-standard.md`, `catalog.json` (entrada `database-access-standard`, `applies: ["nestjs","laravel","adonisjs"]`, com descrição), `tests/standards.test.js` (nome novo nas listas de `nestjs`, `laravel` e `adonisjs` do mapa de regras por stack e no teste de Laravel com pacote de idiomas).
- Dev: Dev Doc (executado pelo dev-database)
- Depende de: nada
- Reaproveita: formato de `rules/format-standard.md` e das regras de stack; cabeçalho `paths` com `**/*.ts`, `**/*.js`, `**/*.mjs`, `**/*.cjs`, `**/*.php`, `**/*.sql` e `**/*.prisma`; itens já existentes em `rules/security-standard.md` e `stacks/*/rules/` sobre consulta parametrizada, registro inteiro e migração aplicada, sem contradizê-los.
- Atende: RN-01 a RN-06, RN-08, RN-09; CA-01 a CA-10, CA-14 (linhas da #218)
- Pronto quando: a regra cobre as linhas da #218 em até 60 linhas e o gate passa.
- Teste: unitário; primeiro falha o teste de instalação por stack (`projeto nestjs recebe os padrões gerais...`) com o nome novo no mapa; os testes de React, TypeScript, Redux, tradução e sem stack já garantem que ela não entra em outros projetos.
- Gate: `node --test tests/standards.test.js`, `npm run lint`, `node bin/ai-sync.js --check` sem aviso.
- Modelo: padrao
- Status: feita (commit a360cb3; gate da fase passou com lint, 909 testes, check e sync sem mudança; vermelho antes: standards.test.js com 72 passando e 5 falhando (instalação por stack em nestjs, laravel, adonisjs, React com NestJS e Laravel com idiomas); depois 909 passando e 0 falhando; ajustes da revisão em 246bd4a, 6b66a86 e 1f97d3c; correção da linha 18 da regra, que volta a exigir o contrato com implementação falsa, em 17b3a2a; aprovada pelo reviewer no 17b3a2a, sem achado em aberto)

### T2: Regra de mudança de esquema

- O quê: criar a regra de mudança de esquema em etapas, registrá-la e prová-la nos testes, como na T1.
- Onde: `rules/schema-migration-standard.md`, `catalog.json`, `tests/standards.test.js`.
- Dev: Dev Doc (executado pelo dev-database)
- Depende de: T1 (commit)
- Reaproveita: o mesmo de T1, com o mesmo `paths` (inclui `**/*.prisma`).
- Atende: RN-01 a RN-06, RN-08, RN-09; CA-01 a CA-10, CA-14 (linhas da #224)
- Pronto quando: a regra cobre as linhas da #224 em até 60 linhas e o gate passa.
- Teste: unitário; primeiro falha o teste de instalação por stack com o nome novo no mapa.
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commit 152fd47; gate da fase passou com lint, 909 testes, check e sync sem mudança; vermelho antes: standards.test.js com 72 passando e 5 falhando (instalação por stack em nestjs, laravel, adonisjs, React com NestJS e Laravel com idiomas); depois 909 passando e 0 falhando; ajustes da revisão em 246bd4a, 6b66a86 e 1f97d3c)

### T3: Regra de consultas

- O quê: criar a regra de consultas seguras e previsíveis, registrá-la e prová-la nos testes, como na T1.
- Onde: `rules/query-standard.md`, `catalog.json`, `tests/standards.test.js`.
- Dev: Dev Doc (executado pelo dev-database)
- Depende de: T2 (commit)
- Reaproveita: o mesmo de T1, com `paths` sem `**/*.prisma`.
- Atende: RN-01 a RN-06, RN-08; CA-01 a CA-10 (linhas da #225)
- Pronto quando: a regra cobre as linhas da #225 em até 60 linhas e o gate passa.
- Teste: unitário; primeiro falha o teste de instalação por stack com o nome novo no mapa.
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commit 71cb118; gate da fase passou com lint, 909 testes, check e sync sem mudança; vermelho antes: standards.test.js com 72 passando e 5 falhando (instalação por stack em nestjs, laravel, adonisjs, React com NestJS e Laravel com idiomas); depois 909 passando e 0 falhando; ajustes da revisão em 246bd4a, 6b66a86 e 1f97d3c)

### T4: Regra de ações repetidas e simultâneas

- O quê: criar a regra de ações repetidas, simultâneas e com efeito em outros serviços, registrá-la e prová-la nos testes, como na T1.
- Onde: `rules/concurrency-standard.md`, `catalog.json`, `tests/standards.test.js`.
- Dev: Dev Doc (executado pelo dev-database)
- Depende de: T3 (commit)
- Reaproveita: o mesmo de T1; o `paths` dispensa `**/*.sql` e `**/*.prisma`.
- Atende: RN-01 a RN-06, RN-08; CA-01 a CA-10 (linhas da #226)
- Pronto quando: a regra cobre as linhas da #226 em até 60 linhas e o gate passa.
- Teste: unitário; primeiro falha o teste de instalação por stack com o nome novo no mapa.
- Gate: o mesmo da T1.
- Modelo: padrao
- Status: feita (commit 419314c; gate da fase passou com lint, 909 testes, check e sync sem mudança; vermelho antes: standards.test.js com 72 passando e 5 falhando (instalação por stack em nestjs, laravel, adonisjs, React com NestJS e Laravel com idiomas); depois 909 passando e 0 falhando; ajustes da revisão em 246bd4a, 6b66a86 e 1f97d3c)

### T5: README [P]

- O quê: citar as quatro regras e que entram só em projetos NestJS, Laravel e AdonisJS, sem mudar a contagem de regras gerais.
- Onde: `README.md` (parágrafo das regras).
- Dev: Dev Doc
- Depende de: T1 a T4 (nomes fixados nesta especificação; pode começar antes, conferindo no fim)
- Reaproveita: o parágrafo atual das regras.
- Atende: CA-12
- Pronto quando: o README cita os quatro nomes e o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit 5f2a07d; gate da fase passou com lint, 909 testes, check e sync sem mudança)

### T6: Nota de mudança [P]

- O quê: criar a nota de mudança minor, em português simples, citando as quatro regras.
- Onde: `.changeset/` (arquivo novo).
- Dev: Dev Doc
- Depende de: nada
- Reaproveita: `npm run changeset`.
- Atende: RN-07, CA-12
- Pronto quando: a nota existe com tipo minor e o gate passa.
- Teste: nenhum.
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit 3212c69; gate da fase passou com lint, 909 testes, check e sync sem mudança)

## Dúvidas

Nenhuma em aberto. Decisões do usuário registradas:

- D-1 (respondida): os perfis não levam as regras novas; a instalação é só pela detecção das stacks de backend. Virou RN-08.
- D-2 (respondida): os arquivos de esquema de ferramentas de banco (por exemplo, `.prisma`) entram nos caminhos das regras de acesso a banco e de mudança de esquema. Virou RN-09.
- D-3 (respondida): o pull request fecha as quatro issues (#218, #224, #225 e #226) e registra o que ficou para a #223. Virou RN-10.
