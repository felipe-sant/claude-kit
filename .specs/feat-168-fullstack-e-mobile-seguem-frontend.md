# Fazer o dev fullstack e o dev mobile seguirem as regras e skills de frontend

> Status: em-revisao
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/168-fullstack-e-mobile-seguem-frontend
> Criada em: 2026-11-28

## Objetivo

Na tarefa anterior, o dev frontend, o revisor e o QA passaram a seguir as regras e skills de frontend quando elas estão instaladas no projeto. O dev fullstack e o dev mobile também criam e alteram telas, mas ficaram de fora dessa ligação, e por isso o trabalho deles em tela pode fugir do padrão que os outros seguem. Esta tarefa liga os dois agentes às regras e skills de frontend do mesmo jeito: ler as regras antes de implementar e citar as skills, sempre com a condição de estarem instaladas.

O dev mobile trabalha com telas de aplicativo, e parte do conteúdo de frontend foi escrito para telas de navegador. Por isso ele só cita o que faz sentido para tela de aplicativo, e essa lista depende da confirmação do dono (ver Dúvidas).

## Regras

- RN-01: O dev fullstack, antes de implementar, lê as regras de frontend que estiverem instaladas, as mesmas que o dev frontend lê: React, organização de arquivos, estilo, acessibilidade, testes de frontend, TypeScript e tradução. Fonte: issue #168.
- RN-02: O dev fullstack usa as skills de frontend que estiverem instaladas, as mesmas que o dev frontend usa: criação de componente, testes de unidade e componente, testes de ponta a ponta, fatia de estado e endpoints com Redux Toolkit. Fonte: issue #168.
- RN-03: O dev mobile lê as regras e usa as skills de frontend que fazem sentido para tela de aplicativo, cada uma com a condição de estar instalada. A lista exata ainda depende da confirmação do dono (Dúvidas, item 1). Fonte: issue #168.
- RN-04: Cada regra ou skill citada vem com a condição "se estiver instalada", no mesmo formato já usado pelo dev frontend e pelo QA. Regra que não está instalada não se aplica. Fonte: issue #168 e padrão da tarefa #132.
- RN-05: Projetos sem frontend não são afetados: a instalação não muda e a condição fica no texto dos agentes. Fonte: issue #168.
- RN-06: O resto das definições dos dois agentes continua dizendo o mesmo que antes. Fonte: issue #168.
- RN-07: As definições continuam em português, sem comentários, e o teste de formato dos agentes continua passando. Fonte: issue #168.

## Critérios de aceite

- CA-01: QUANDO o dev fullstack começa uma tarefa em um projeto com as regras de frontend instaladas ENTÃO a definição dele DEVE mandar ler, antes de implementar, as regras de React, organização de arquivos, estilo, acessibilidade, testes de frontend, TypeScript e tradução que estiverem instaladas. Cobre RN-01, RN-04.
- CA-02: QUANDO o dev fullstack começa uma tarefa em um projeto com skills de frontend instaladas ENTÃO a definição dele DEVE mandar usar as de criação de componente, testes de unidade e componente, testes de ponta a ponta, fatia de estado e endpoints com Redux Toolkit, com a condição de estarem instaladas. Cobre RN-02, RN-04.
- CA-03: QUANDO o dev mobile começa uma tarefa em um projeto com regras e skills de frontend instaladas ENTÃO a definição dele DEVE citar, com a condição de estarem instaladas, só as regras e skills aprovadas pelo dono para tela de aplicativo, e NÃO DEVE citar as que o dono deixar de fora. Cobre RN-03, RN-04.
- CA-04: QUANDO o dev fullstack ou o dev mobile trabalha em um projeto sem alguma dessas regras ou skills ENTÃO a definição dele DEVE deixar claro que aquela regra ou skill não se aplica, sem exigir um arquivo que não existe e seguindo o que o projeto já faz. Cobre RN-04, RN-05.
- CA-05: QUANDO um projeto sem frontend é sincronizado ENTÃO ele NÃO DEVE receber nenhuma regra nem skill de frontend, como já acontece hoje. Cobre RN-05.
- CA-06: QUANDO qualquer outra parte das duas definições é lida depois da mudança ENTÃO ela DEVE continuar dizendo o mesmo que antes (fluxo de especificação, TDD, gate, commits, divisão de trabalho, cuidado com a API no fullstack e com plataformas e tamanhos de tela no mobile). Cobre RN-06.
- CA-07: QUANDO a suíte de testes e a checagem de formato rodam depois das mudanças ENTÃO elas DEVEM passar, e as duas definições DEVEM estar em português e sem comentários. Cobre RN-07.

## Critérios de sucesso

- Em um projeto React, o dev fullstack cita as mesmas regras e skills de frontend que o dev frontend, e o dev mobile cita só as aprovadas para tela de aplicativo.
- Em um projeto sem tela, nada muda no comportamento dos dois agentes.
- `npm test` e `npm run lint` passam no CI.

## Fora do escopo

- Mudar a instalação (o `ai-sync`, o catálogo ou as regras de detecção de stack), incluindo criar uma stack própria de aplicativo: a condição fica no texto dos agentes, como na tarefa #132.
- Ligar o dev fullstack às regras de backend (NestJS, Laravel, AdonisJS): a issue pede só as de frontend.
- Incluir as regras e skills de frontend nos perfis manuais.
- Alterar o texto das próprias regras e skills de frontend, por exemplo para cobrir telas de aplicativo.
- Mudar o revisor e o QA, que já foram ligados na tarefa #132.

## Plano de execução

Os dois agentes são fonte do conteúdo sincronizado (`agents/`) e as duas tarefas acrescentam testes ao mesmo arquivo. Por isso elas seguem uma ordem fixa de commit, e a próxima só começa depois do commit da anterior. A nota de mudança não é conteúdo sincronizado e roda em paralelo. A T2 só começa depois da decisão do dono sobre a lista do dev mobile (Dúvidas, item 1).

- Fase 1 (sequencial, com uma tarefa paralela): T1 → T2, e T3 [P] a qualquer momento.
- Gate de fase: `npm test` (suíte completa), `npm run lint` (oxlint e checagem de formato do conteúdo), `node bin/ai-sync.js --check`, `npm pack --dry-run` e a sincronização em pasta temporária com e sem React:
  `T=$(mktemp -d) && echo '{"dependencies":{"react":"1","typescript":"1","i18next":"1"}}' > "$T/package.json" && node bin/ai-sync.js "$T" && ls "$T/.claude/rules" "$T/.claude/skills"; rm -rf "$T"` e o mesmo sem `package.json`, conferindo que o segundo não recebe regra nem skill de frontend.
- O projeto não tem typecheck, build nem formatador: o gate é testes, lint e a checagem do catálogo.

## Tarefas

### T1. Dev fullstack lê as regras e usa as skills de frontend

- O quê: a definição do dev fullstack passa a mandar ler, antes de implementar, as sete regras de frontend instaladas e usar as cinco skills de frontend instaladas, com o mesmo texto e a mesma condição do dev frontend.
- Onde: `agents/dev-fullstack.md` (seção Regras) e `tests/team.test.js`. O dev fullstack não está no perfil `tooling`, então não há arquivo gerado em `.claude/` nesta tarefa.
- Dev: dev-doc
- Depende de: nada
- Reaproveita: as duas linhas de regras e skills de frontend de `agents/dev-frontend.md` e as constantes `frontendRules` e `frontendSkills` e o teste do dev frontend em `tests/team.test.js`.
- Atende: RN-01, RN-02, RN-04, RN-05, RN-06, RN-07, CA-01, CA-02, CA-04, CA-05, CA-06, CA-07
- Pronto quando: a definição cita as sete regras e as cinco skills pelo nome, com a condição de estarem instaladas e a frase de que regra não instalada não se aplica; o resto da definição continua igual; o teste novo passa; o gate passa; um commit só com os dois arquivos.
- Teste: unitário de conteúdo. Primeiro escreva o teste que confere, na definição do dev fullstack, cada nome de `frontendRules` e `frontendSkills`, a frase "Antes de implementar, leia as regras de frontend que estiverem instaladas", "se estiverem instaladas" e "Regra que não está instalada não se aplica"; rode e veja falhar porque a definição ainda não os cita.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Modelo: economico
- Status: pendente

### T2. Dev mobile lê as regras e usa as skills de frontend que valem para tela de aplicativo

- O quê: a definição do dev mobile passa a mandar ler as regras e usar as skills de frontend aprovadas pelo dono para tela de aplicativo, cada uma com a condição de estar instalada, e a não citar as demais.
- Onde: `agents/dev-mobile.md` (seção Regras) e `tests/team.test.js`. O dev mobile não está no perfil `tooling`, então não há arquivo gerado em `.claude/` nesta tarefa.
- Dev: dev-doc
- Depende de: T1 (commitada) e a decisão do item 1 das Dúvidas.
- Reaproveita: o texto que a T1 deixar no dev fullstack, reduzido à lista aprovada, e o padrão do teste do QA em `tests/team.test.js`, que confere o que é citado e também o que não pode aparecer.
- Atende: RN-03, RN-04, RN-05, RN-06, RN-07, CA-03, CA-04, CA-05, CA-06, CA-07
- Pronto quando: a definição cita, com a condição de estarem instaladas, exatamente as regras e skills aprovadas e nenhuma das excluídas; a frase de que regra não instalada não se aplica está presente; o resto da definição continua igual; o teste novo passa; o gate passa; um commit só com os dois arquivos. Lista recomendada, pendente da decisão em Dúvidas: regras `react-standard`, `react-organization-standard`, `typescript-standard`, `i18n-standard` e `frontend-testing-standard`; skills `redux-slice` e `rtk-query-endpoint`; fora `style-standard`, `accessibility-standard`, `react-component`, `unit-component-testing` e `playwright-e2e`.
- Teste: unitário de conteúdo. Primeiro escreva o teste que confere, na definição do dev mobile, cada nome aprovado com a condição de estar instalado e que cada nome excluído não aparece; rode e veja falhar porque a definição ainda não cita os aprovados.
- Gate: `node --test tests/team.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: pendente

### T3. [P] Nota de mudança

- O quê: cria a nota de mudança do pull request, do tipo `patch` pela regra de versão do repositório (ajuste de texto em agentes que já existem, sem item novo e sem quebra), com uma ou duas linhas em português simples dizendo que o dev fullstack e o dev mobile passam a seguir as regras e skills de frontend quando estão instaladas.
- Onde: um arquivo novo em `.changeset/`, com nome único, criado à mão no formato do repositório.
- Dev: dev-doc
- Depende de: nada
- Reaproveita: o formato das notas que já existem em `.changeset/`, como a da tarefa #132.
- Atende: RN-07
- Pronto quando: o arquivo tem só a linha `"@felipe-sant/claude-kit": patch` no cabeçalho e o corpo curto; a checagem de nota de mudança do CI aceita; um commit só com ele.
- Teste: nenhum (texto).
- Gate: `npm run lint` e `node --test tests/changeset-check-workflow.test.js`.
- Modelo: economico
- Status: pendente

## Dúvidas

Para o product-owner ou o usuário (regra de negócio):

1. Quais regras e skills de frontend o dev mobile cita? O que foi encontrado no projeto:
   - Não há stack de aplicativo no catálogo (nada de React Native, Expo ou Flutter). Um aplicativo em React Native tem React entre as dependências, então recebe toda a stack de React, como um site. Em uma sincronização de teste com React Native, TypeScript, Testing Library para React Native, Redux Toolkit e tradução, o projeto recebeu as sete regras de frontend e as skills de componente, testes de unidade e componente, fatia de estado, endpoints, auditoria de acessibilidade e QA exploratório. Por isso a condição "se estiver instalada" não separa tela de site de tela de aplicativo, e a lista do dev mobile precisa ser explícita.
   - Aplicativo em Flutter ou nativo puro não recebe nenhuma dessas regras, então para ele a citação não tem efeito.
   - Recomendação por item (a decisão é do dono):
     - Regra de React: recomendo citar. Fala de componentes, props e efeitos, e vale também para React Native.
     - Regra de organização de arquivos e imports: recomendo citar. Fala de exportação, nomes em inglês e imports, sem nada de navegador.
     - Regra de TypeScript: recomendo citar. Não depende de tela.
     - Regra de tradução: recomendo citar. O próprio catálogo já detecta as bibliotecas de tradução de aplicativo.
     - Regra de testes de frontend: recomendo citar. É quase toda genérica; só o item de teste de ponta a ponta fala de esperar por estado, o que também vale em aplicativo.
     - Regra de estilo: não recomendo. Fala de arquivo de CSS por componente e de CSS global, que não existem em aplicativo.
     - Regra de acessibilidade: recomendo não citar, ou citar com a ressalva de seguir só o que vale para aplicativo. Ela se baseia em elementos de página (botão, link, navegação), teclado com Tab e preferência de movimento do navegador; o tamanho mínimo de toque, o texto alternativo e o contraste valeriam para aplicativo.
     - Skill de criação de componente: não recomendo. É escrita para componente React de página, com elementos semânticos e conferência no navegador.
     - Skill de testes de unidade e componente: não recomendo. É centrada em Vitest e fala de armazenamento e eventos do navegador, enquanto aplicativos costumam usar Jest.
     - Skill de testes de ponta a ponta com Playwright: não recomendo. Roda só no navegador.
     - Skills de fatia de estado e de endpoints com Redux Toolkit: recomendo citar. Não dependem de tela.
   - Outra opção é o dev mobile não citar nada por enquanto e esperar uma stack própria de aplicativo, que seria outra tarefa.

Só o usuário responde:

Nenhuma.
