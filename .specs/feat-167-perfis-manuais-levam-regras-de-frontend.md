# Fazer os perfis manuais de frontend instalarem as regras e skills de frontend

> Status: implementada (código aprovado pelo reviewer, sem achado bloqueante)
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/167-perfis-manuais-levam-regras-de-frontend
> Criada em: 2026-11-28

## Objetivo

Quem instala o time escolhendo um perfil à mão (em vez de deixar a ferramenta descobrir a tecnologia do projeto) e escolhe um perfil com trabalho de tela hoje recebe os agentes, as regras gerais e as skills gerais, mas não recebe as regras e skills de frontend. O dev frontend, o revisor e o QA só usam essas regras e skills quando elas estão instaladas, então nesses perfis elas nunca valem. Esta tarefa faz os perfis com trabalho de tela levarem também esse conteúdo, sem mudar nada para os perfis sem tela.

## Regras

- RN-01: Quem usa um perfil manual de frontend recebe as regras e as skills de frontend junto com o restante do perfil. Fonte: issue #167.
- RN-02: Quem usa um perfil sem frontend continua sem receber esse conteúdo. Fonte: issue #167.
- RN-03: A instalação nunca apaga nem sobrescreve arquivo do usuário. Fonte: issue #167 e regras do projeto.
- RN-04: A checagem do catálogo e os testes de perfis e de instalação continuam passando. Fonte: issue #167.
- RN-05: "Conteúdo de frontend" são as cinco regras de telas React (padrão de componentes, organização de arquivos, estilo, testes de frontend e acessibilidade) e as três skills de telas React (criar componente, auditoria de acessibilidade e teste exploratório de tela). Ficam de fora as regras e skills que dependem de uma ferramenta que o projeto pode não usar (TypeScript, tradução, Vitest, Testing Library, Playwright e Redux Toolkit). Fonte: recomendação do sdd e decisão do usuário.
- RN-06: "Perfil de frontend" é todo perfil que inclui o dev frontend. Hoje isso significa o perfil `frontend` e o perfil `default` (time completo); `backend` e `tooling` ficam sem o conteúdo. Fonte: recomendação do sdd e decisão do usuário.
- RN-07: Os perfis de frontend listam os itens um a um, sem mudar a ferramenta de instalação. Quando surgir uma nova regra ou skill de telas React, a suíte de testes reprova até que ela seja incluída nos perfis de frontend, para que esses perfis não fiquem para trás. Fonte: recomendação do sdd e decisão do usuário (opção a).

## Critérios de aceite

- CA-01: QUANDO alguém instala o time em um projeto vazio com o perfil `frontend` ENTÃO o sistema DEVE instalar as cinco regras e as três skills de frontend da RN-05, além do que o perfil já instalava. Cobre RN-01, RN-05.
- CA-02: QUANDO alguém instala o time em um projeto vazio com o perfil `default` ENTÃO o sistema DEVE instalar as mesmas regras e skills de frontend do CA-01. Cobre RN-01, RN-06.
- CA-03: QUANDO alguém instala o time com o perfil `backend` ou `tooling` ENTÃO o sistema NÃO DEVE instalar nenhuma das regras ou skills de frontend. Cobre RN-02, RN-06.
- CA-04: QUANDO alguém instala com um perfil de frontend ENTÃO o sistema NÃO DEVE instalar as regras e skills de TypeScript, tradução, Vitest, Testing Library, Playwright e Redux Toolkit. Cobre RN-05.
- CA-05: QUANDO o projeto já tem um arquivo do usuário com o mesmo nome de uma regra ou skill de frontend e alguém instala com um perfil de frontend ENTÃO o sistema DEVE manter o arquivo do usuário como está e avisar que existe uma versão disponível. Cobre RN-03.
- CA-06: QUANDO alguém roda a instalação com um perfil de frontend pela segunda vez, sem mudanças ENTÃO o sistema NÃO DEVE alterar nenhum arquivo. Cobre RN-03, RN-04.
- CA-07: QUANDO um projeto que usava um perfil de frontend passa a usar um perfil sem frontend ENTÃO o sistema DEVE remover as regras e skills de frontend que o usuário não editou e manter, com aviso, as que ele editou. Cobre RN-02, RN-03.
- CA-08: QUANDO uma regra ou skill de telas React nova entra no catálogo e não é incluída nos perfis de frontend, ou é incluída em um perfil sem frontend ENTÃO a suíte de testes DEVE reprovar, dizendo qual item e qual perfil. Cobre RN-07.
- CA-09: QUANDO a checagem do catálogo, o lint e a suíte completa rodam depois da mudança ENTÃO todos DEVEM passar. Cobre RN-04.
- CA-10: QUANDO alguém lê a seção de perfis do README ENTÃO ela DEVE dizer quais perfis trazem as regras e skills de frontend, sem afirmar que todos trazem só as regras gerais. Cobre RN-01, RN-02.

## Critérios de sucesso

- Um projeto instalado com o perfil `frontend` ou `default` tem as regras e skills de frontend disponíveis, e o dev frontend, o revisor e o QA passam a segui-las sem nenhuma ação extra.
- Os perfis `backend` e `tooling` instalam exatamente o mesmo que antes.
- O `.claude/` deste repositório (perfil `tooling`) não muda.
- Nenhum arquivo do usuário é apagado ou sobrescrito em nenhum dos cenários dos critérios.

## Fora do escopo

- Instalação sem perfil (detecção automática): já instala o conteúdo de frontend quando encontra React e não muda.
- Ensinar os perfis a declarar tecnologias em vez de listar os itens: o usuário escolheu listar os itens (opção a), sem mudar a ferramenta.
- Mudar o texto dos agentes: eles já dizem para usar as regras e skills de frontend quando instaladas.
- A página "Perfis" da wiki, que fica fora deste repositório: o time a atualiza depois do merge, e a descrição do pull request avisa isso (decisão do usuário).
- Criar um perfil novo ou mudar os agentes de cada perfil.

## Plano de execução

- Sem typecheck nem formatador no projeto (JavaScript puro, só o oxlint). O gate de cada tarefa é o lint, o teste da tarefa e a checagem do catálogo.
- Fase 1 (paralelo): T1 [P], T2 [P], T3 [P]. Só a T1 mexe em fonte do conteúdo sincronizado (perfis); T2 e T3 não, então não há ordem fixa de commit entre elas. A T2 altera o README, que um teste confere, e por isso o teste ajustado vai junto na própria T2.
- Gate de fase (uma vez, ao fim da fase e antes do reviewer): `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm pack --dry-run` (conferir que a pasta de perfis segue no pacote).

## Tarefas

### T1 [P] Incluir o conteúdo de frontend nos perfis de frontend, com teste de guarda

- O quê: os perfis `frontend.json` e `default.json` passam a listar as regras e skills com `applies` `["react"]`, e um teste garante que todo perfil com `dev-frontend` lista esses itens e nenhum perfil sem `dev-frontend` os lista.
- Onde: `tests/team.test.js` (perto das asserções de perfis, linhas 215 a 340), `tests/standards.test.js`, `profiles/frontend.json`, `profiles/default.json`; se necessário, `tests/ai-sync.test.js` para os cenários de arquivo do usuário e troca de perfil com os perfis reais.
- Dev: dev-backend-1
- Depende de: nada
- Reaproveita: o loop de perfis e o `catalog` já lidos em `tests/team.test.js`; o teste "cada perfil do repositório aplica em um projeto limpo e roda de novo sem mudar nada" de `tests/ai-sync.test.js` (cobre CA-06 sem mudança); a lógica de conflito e remoção do `bin/ai-sync.js` (`syncFiles`), que não muda; os auxiliares `makeTarget`, `run` e `snapshot` de `tests/helpers.js`.
- Atende: RN-01, RN-02, RN-03, RN-05, RN-06, RN-07, CA-01 a CA-08.
- Pronto quando: o teste de guarda deriva a lista de itens do catálogo (filtrando `applies` que contém `react`) e não de uma lista fixa; reprova se faltar item em perfil com `dev-frontend` ou sobrar em perfil sem ele; os dois perfis listam as cinco regras e as três skills; nenhum item de `typescript`, `i18n`, `vitest`, `testing-library`, `playwright` ou `redux-toolkit` entra nos perfis; existe teste com os perfis reais provando CA-05 (arquivo do usuário com o mesmo nome é mantido e há aviso) e CA-07 (troca de `frontend` para `backend` remove o não editado e mantém o editado); gate verde.
- Teste: unitário e de integração. Primeiro o teste de guarda, que deve falhar hoje dizendo que `frontend.json` e `default.json` não listam `react-standard` (e os demais); depois os cenários CA-05 e CA-07, que falham enquanto os perfis não listam os itens.
- Gate: `npm run lint`, `node --test tests/team.test.js tests/ai-sync.test.js` e `node bin/ai-sync.js --check`. Commit por caminhos; o hook regenera o `.claude/` e, como o perfil `tooling` não muda, nada do `.claude/` deve entrar. Se entrar, rodar `npm run sync`, incluir os gerados nos caminhos e avisar no relato.
- Modelo: padrao
- Status: feita (commit 4df6b07; 5 falhas antes; gate ok: 793 testes)

### T2 [P] Atualizar a seção de perfis do README

- O quê: o README deixa de dizer que todos os perfis trazem só as regras e skills gerais e passa a dizer que `default` e `frontend` trazem também as regras e skills de frontend.
- Onde: `README.md` (lista de perfis) e `tests/team.test.js` (asserção da linha 410, que confere "as nove regras gerais").
- Dev: dev-backend-1
- Depende de: nada
- Reaproveita: a lista de perfis que já existe no README.
- Atende: CA-10.
- Pronto quando: o README cita as regras e skills de frontend nos perfis `default` e `frontend`, continua dizendo que todos trazem as nove regras gerais e não promete o conteúdo de frontend para `backend` e `tooling`; a asserção do teste continua passando ou é ajustada para o texto novo sem perder o que ela confere; gate verde.
- Teste: unitário, a asserção sobre o README em `tests/team.test.js`; se for estendida para conferir a menção às regras de frontend, ela deve falhar antes da mudança no texto.
- Gate: `npm run lint` e `node --test tests/team.test.js`.
- Modelo: economico
- Status: feita (commit 669101e; README e teste; gate ok: 794 testes)

### T3 [P] Criar a nota de mudança

- O quê: adicionar a nota de mudança do tipo `patch` dizendo, em português simples, que os perfis `frontend` e `default` passam a instalar as regras e skills de frontend.
- Onde: arquivo novo em `.changeset/` (por exemplo `feat-167-perfis-de-frontend.md`), no formato com a linha `"@felipe-sant/claude-kit": patch` e um corpo de uma ou duas linhas.
- Dev: dev-backend-1
- Depende de: nada
- Reaproveita: o formato de `.changeset/feat-132-agentes-de-frontend.md`.
- Atende: RN-04 (CI de nota de mudança).
- Pronto quando: a nota existe com tipo `patch`; gate verde.
- Teste: nenhum.
- Gate: `npm run lint` e `node --test tests/changeset-check-workflow.test.js`.
- Modelo: economico
- Status: feita (commit fc83a20; nota de mudança patch; gate de fase completo ok: lint, testes, --check e npm pack)

## Dúvidas

Nenhuma. Decisões do usuário registradas na aprovação:

- PO-1: só o conteúdo de React (cinco regras e três skills). TypeScript, tradução, Vitest, Playwright e Redux Toolkit ficam fora.
- PO-2: perfis `frontend` e `default`, ou seja, todo perfil com o dev frontend. `backend` e `tooling` ficam fora.
- PO-3: opção (a). Os itens são listados nos perfis, com um teste de guarda que tira do catálogo todo item que se aplica a React. A ferramenta de instalação não muda, e a nota é `patch`.
- US-1: o time atualiza a página "Perfis" da wiki depois do merge, e a descrição do pull request avisa isso.
