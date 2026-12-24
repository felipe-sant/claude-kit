# Atualizar os agentes de backend, banco, infraestrutura, revisão, QA e especificação

> Status: implementada (aprovada pelo Reviewer 3, sem achado em aberto, conforme a orchestrator)
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/223-atualiza-agentes
> Criada em: 2026-12-23

## Objetivo

O kit ganhou regras de banco, consultas, ações simultâneas, containers, API, observabilidade e segurança HTTP, mas nenhum agente as segue nem as cobra. Esta tarefa liga os agentes a essas regras e põe nas definições deles os fluxos que funcionaram em um projeto real de backend (#223), para que aconteçam sem ninguém precisar lembrar de pedir. Completa a parte de agentes das issues #216, #217, #218, #219, #224, #225, #226 e #227.

## Regras

- RN-01: Cada agente segue ou confere só as regras instaladas no projeto. Regra que não está instalada não é exigida nem bloqueia. Fonte: pedido da orchestrator e padrão já usado nas regras de frontend.
- RN-02: O agente aponta para a regra e não repete o conteúdo dela. Fonte: padrão do kit.
- RN-03: O dev de banco segue as regras de acesso a banco, mudança de esquema e consultas. Fonte: #218, #224, #225.
- RN-04: Em mudança de esquema, o dev de banco diz em que etapa a entrega está, a ordem de publicação e como desfazer, ou que não dá para desfazer. Fonte: #224.
- RN-05: O dev de banco escreve e commita cedo o contrato de acesso aos dados e avisa onde ele está. Ele também escreve a bateria de testes de contrato, que roda contra a versão real e a falsa. O dev de backend escreve a versão falsa e os testes que a usam e trabalha em paralelo. A combinação fica descrita em um só lugar, no agente de banco. Fonte: #223, usuário (D-2) e orchestrator (bateria de testes, desdobramento da D-2 a partir da sugestão do revisor).
- RN-06: O dev de backend segue as regras de acesso a banco, consultas, ações simultâneas, API, contrato da API, observabilidade e segurança HTTP. Fonte: #216, #225, #226, pedido da orchestrator (acesso a banco) e especificação da branch da #216, que deixou para a #223 os agentes de backend (observabilidade e segurança HTTP).
- RN-07: O dev de backend testa a ação repetida quando ela se aplica e relata quais testes de acesso escreveu, ou por que não se aplicam. Fonte: #226, #227.
- RN-08: O dev de infraestrutura segue a regra de containers, mede e justifica o tamanho da imagem e prova a saúde do container. Fonte: #219, #223.
- RN-09: O revisor confere, em mudança de backend, banco ou infraestrutura, todas as regras acima, incluindo a segurança de logs, erros e configuração. Fonte: #216 a #219, #223, #225, #226.
- RN-10: O revisor bloqueia a remoção ou o renome, em um único passo, de algo que o código publicado ainda usa, só com a regra de mudança de esquema instalada. Fonte: #224 e usuário (D-5).
- RN-11: Com a regra instalada, o revisor bloqueia rota nova ou alterada sem os testes de quem não pode acessar. Aceita que eles não se aplicam quando o dev justifica. Fonte: #227 e usuário (D-5).
- RN-12: O QA confere em rota nova ou alterada os três casos de quem não pode (sem login, sem a permissão, com login de outro dono) e um perfil permitido como controle. Fonte: #227.
- RN-13: O QA tem uma lista do que o teste automático não alcança e confere à mão, com o sinal real de desligamento, a aplicação de verdade rodando contra o banco real e, quando houver containers, a subida de tudo do zero. Fonte: #217, #223 e usuário (D-6).
- RN-14: O agente de especificação inclui critérios de repetição e de concorrência quando a tarefa grava dados ou dispara avisos e a regra de ações simultâneas está instalada. Fonte: #226 e usuário (D-5).
- RN-15: Os cinco agentes da #223 usam portas e nomes próprios ao rodar coisas ao mesmo tempo, conforme a regra de git. Fonte: #223, #221.
- RN-16: O dev passa ao executor as regras instaladas que valem para a tarefa. Fonte: pedido da orchestrator.
- RN-17: O que os agentes já fazem hoje continua igual. Fonte: padrão do kit.
- RN-18: O dev fullstack segue as mesmas regras de backend que o dev de backend, incluindo o teste de ação repetida e o relato dos testes de acesso. Também usa portas e nomes próprios e, com dev de banco na mesma tarefa, segue a combinação descrita no agente de banco. O executor não muda: recebe as regras do dev que o chama. Fonte: usuário (D-3) e orchestrator (portas, nomes e combinação com o banco).
- RN-19: Os agentes usam as skills novas de backend, cada uma só quando estiver instalada: o dev de banco, as de migração e de domínio com banco; o dev de infraestrutura, a de containers; os devs de backend e fullstack, as de domínio com banco e de revisão de logs e erros; o revisor, as de auditoria de segurança e de revisão de logs e erros. A de auditoria, só quando alguém pede uma auditoria, e não para revisar uma mudança. Fonte: usuário (D-8) e orchestrator (ressalva da auditoria, confirmada pelo revisor).

## Critérios de aceite

- CA-01 (RN-01, RN-02): QUANDO uma regra citada não estiver instalada ENTÃO o agente NÃO DEVE exigi-la nem bloquear por ela, e o texto do agente DEVE dizer isso sem copiar o conteúdo da regra.
- CA-02 (RN-03, RN-04): QUANDO a tarefa mudar o esquema do banco ENTÃO o dev de banco DEVE informar etapa, ordem de publicação e como desfazer; se não der para desfazer, DEVE dizer isso antes de aplicar.
- CA-03 (RN-05): QUANDO dev de banco e dev de backend estiverem na mesma tarefa ENTÃO o dev de banco DEVE escrever e commitar cedo o contrato, avisar onde ele está e escrever a bateria de testes de contrato, que roda contra a versão real e a falsa, e o dev de backend DEVE escrever a versão falsa e os testes que a usam, sem esperar a implementação real. O passo a passo DEVE existir em um só lugar, e o outro agente só aponta para ele.
- CA-04 (RN-06, RN-18): QUANDO a tarefa mexer na API ENTÃO o dev de backend, ou o fullstack, DEVE ler as regras de backend instaladas antes de implementar.
- CA-05 (RN-07, RN-18): QUANDO a ação puder ser repetida ENTÃO o dev de backend, ou o fullstack, DEVE ter teste desse caso; e QUANDO criar ou alterar rota DEVE relatar os testes de acesso ou o motivo de não se aplicarem.
- CA-06 (RN-08): QUANDO a entrega mexer em container ENTÃO o dev de infraestrutura DEVE relatar o tamanho da imagem, com antes, depois e justificativa, e a prova de que o container ficou saudável.
- CA-07 (RN-09): QUANDO a mudança for de backend, banco ou infraestrutura ENTÃO o revisor DEVE conferi-la contra as regras instaladas e olhar logs, erros e configuração; fora dos bloqueios abaixo, segue a gravidade do achado.
- CA-08 (RN-10): QUANDO a entrega remover ou renomear em um só passo algo que o código publicado ainda usa, com a regra instalada, ENTÃO o revisor DEVE bloquear.
- CA-09 (RN-11): QUANDO a regra estiver instalada e uma rota nova ou alterada vier sem os testes de acesso ENTÃO o revisor DEVE bloquear, salvo se o dev justificar por que não se aplicam.
- CA-10 (RN-12): QUANDO validar rota nova ou alterada ENTÃO o QA DEVE conferir os três casos e o perfil permitido, e, em escrita, que o registro não mudou nos casos recusados.
- CA-11 (RN-13): QUANDO validar uma entrega de backend ENTÃO o QA DEVE percorrer a lista de conferência manual e relatar o resultado de cada item; a subida do zero só entra quando o projeto tiver containers.
- CA-12 (RN-14): QUANDO a tarefa gravar dados ou disparar avisos, com a regra instalada, ENTÃO a especificação DEVE ter critérios para a ação repetida e para duas ações ao mesmo tempo.
- CA-13 (RN-15): QUANDO um dos cinco agentes subir aplicação, banco ou container ENTÃO DEVE usar portas e nomes próprios e limpar só o que criou, com o texto apontando para a regra de git.
- CA-14 (RN-16, RN-18): QUANDO um dev de banco, backend, fullstack ou infraestrutura chamar o executor ENTÃO DEVE informar as regras instaladas que valem para a tarefa.
- CA-15 (RN-17): QUANDO a mudança terminar ENTÃO as checagens que já existiam para os textos dos agentes DEVEM continuar passando sem alteração.
- CA-16 (RN-19): QUANDO uma dessas skills estiver instalada ENTÃO o agente correspondente DEVE usá-la; sem ela, NÃO DEVE exigi-la. O revisor só DEVE usar a de auditoria quando alguém pedir uma auditoria.

## Critérios de sucesso

- As partes sobre agentes das issues citadas estão atendidas, sem contradição entre agente e regra.
- Lint, suíte completa e checagem do catálogo passam, e a cópia gerada está em dia.

## Fora do escopo

- Criar ou mudar skills: pull request da #222. Aqui os agentes só passam a citá-las (RN-19). Texto das regras: já entregue (#218, #219) ou na branch da #216.
- Prova por mutação e teste que não falharia no revisor: já na `main` pelo #230. Atende essa parte da #223 sem texto novo.
- Níveis de profundidade, verificação dos achados e rodadas no revisor: pull request #233.
- Divisão de portas pela orchestrator: #233. O detalhe de portas e containers já está na regra de git (#232).
- Perfis manuais: continuam sem as regras novas, por decisão já tomada.

## Plano de execução

Pré-requisito: a implementação só começa depois que o #238 (issue #216) entrar na `main` e a branch for atualizada com ela. O #233 já entrou. A T9 só começa depois que o pull request da #222 entrar na `main` e a branch for atualizada com ela; o gate de fase roda de novo ao fim dela.

Fase única (sequencial): T1 → T2 → T8 → T3 → T4 → T5 → T6 → T7 → T9. Sem `[P]`: todas mudam fontes do conteúdo sincronizado, e a próxima só começa depois do commit da anterior.

Gate de fase, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` sem aviso, e `npm run sync` seguido de `git status --short` vazio. O projeto não tem typecheck, build nem formatador.

## Tarefas

Vale para T1 a T6, T8 e T9:
- Teste: conteúdo, em `tests/team.test.js`, escrito primeiro e visto falhar por faltar o texto no agente. Não alterar as frases que os testes atuais conferem.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Commit atômico por caminho, com o agente, o teste e o que o `npm run sync` mudar em `.claude/` (`dev-database` não tem cópia no perfil `tooling`).
- Reaproveita: a frase "Regra que não está instalada não se aplica", do `dev-frontend`, e os testes das regras de frontend.
- `catalog.json` não deve mudar (nenhum agente novo) e não há agentes em `stacks/`.
- Sem nome de projeto ou empresa e sem comentários em código.

### T1 Dev de banco
- O quê: citar `database-access-standard`, `schema-migration-standard` e `query-standard`; exigir etapa, ordem e como desfazer; descrever a entrega antecipada do contrato, com quem escreve o quê e o aviso do caminho (RN-05); apontar para `git-standard` em portas e nomes; acrescentar as regras instaladas na chamada ao executor, depois do trecho conferido pelos testes.
- Onde: `agents/dev-database.md`, `tests/team.test.js`
- Depende de: branch atualizada com a `main` (com o #233 e o #238)
- Atende: RN-01 a RN-05, RN-15, RN-16; CA-01, CA-02, CA-03, CA-13, CA-14
- Pronto quando: o teste novo passa, a linha atual sobre migração que pode ser desfeita foi ampliada e não duplicada, e o gate passa.
- Modelo: padrao
- Status: feita (commit a907598; relatado pelo dev-doc: lint, 967 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`, "deve citar database-access-standard"; correção da revisão no commit 1375001: o agente de banco também escreve a bateria de testes de contrato; lint, 973 testes, check do catálogo e sync passando, com o teste visto falhar antes)

### T2 Dev de backend
- O quê: citar `database-access-standard`, `query-standard`, `concurrency-standard`, `api-standard`, `api-contract-standard`, `observability-standard` e `http-security-standard`; pedir o teste de ação repetida e o relato dos testes de acesso; apontar para o contrato descrito na T1; portas, nomes e executor como na T1.
- Onde: `agents/dev-backend.md`, `tests/team.test.js`
- Depende de: T1
- Atende: RN-01, RN-02, RN-05 a RN-07, RN-15, RN-16; CA-01, CA-03, CA-04, CA-05, CA-13, CA-14
- Pronto quando: o teste novo passa, o passo a passo do contrato não se repete aqui e o gate passa.
- Modelo: padrao
- Status: feita (commit c410816; relatado pelo dev-doc: lint, 968 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`)

### T8 Dev fullstack (entre a T2 e a T3)
- O quê: citar as mesmas sete regras de backend da T2, com o teste de ação repetida, o relato dos testes de acesso e as regras instaladas na chamada ao executor.
- Onde: `agents/dev-fullstack.md`, `tests/team.test.js`
- Depende de: T2
- Reaproveita: o texto da T2.
- Atende: RN-01, RN-02, RN-16, RN-18; CA-01, CA-04, CA-05, CA-14
- Pronto quando: o teste novo passa, as regras de frontend citadas hoje continuam lá e o gate passa.
- Modelo: economico
- Status: feita (commit 185a5bb; relatado pelo dev-doc: lint, 969 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`; correção da revisão no commit 778139e: portas próprias e combinação com o banco; lint, 973 testes, check do catálogo e sync passando, com o teste visto falhar antes)

### T3 Dev de infraestrutura
- O quê: citar `container-standard`; pedir tamanho medido e justificado e a prova de saúde no relato; portas, nomes e executor como na T1.
- Onde: `agents/dev-devops.md`, `tests/team.test.js`
- Depende de: T8
- Atende: RN-01, RN-02, RN-08, RN-15, RN-16; CA-01, CA-06, CA-13, CA-14
- Pronto quando: o teste novo passa e o gate passa.
- Modelo: economico
- Status: feita (commit 20a5e71; relatado pelo dev-doc: lint, 970 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`, "deve citar container-standard")

### T4 Revisor
- O quê: conferir a mudança contra as nove regras citadas em T1 a T3, com atenção a logs, erros e configuração; os dois bloqueios novos; portas e nomes próprios ao rodar provas.
- Onde: `agents/reviewer.md`, `tests/team.test.js`
- Depende de: T3
- Reaproveita: a linha das regras de frontend do próprio revisor, como modelo.
- Atende: RN-01, RN-02, RN-09 a RN-11, RN-15; CA-01, CA-07, CA-08, CA-09, CA-13
- Pronto quando: o teste novo passa, nada do #230 e do #233 foi repetido e o gate passa.
- Modelo: padrao
- Status: feita (commit f150580; relatado pelo dev-doc: lint, 971 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`)

### T5 QA
- O quê: os três casos de acesso mais o perfil permitido; a lista de conferência manual, com o sinal real de desligamento e a aplicação de verdade contra o banco real e, com containers, a subida do zero; portas e nomes próprios.
- Onde: `agents/qa.md`, `tests/team.test.js`
- Depende de: T4
- Atende: RN-01, RN-02, RN-12, RN-13, RN-15; CA-01, CA-10, CA-11, CA-13
- Pronto quando: o teste novo passa e o gate passa.
- Modelo: padrao
- Status: feita (commit 87563d5; relatado pelo dev-doc: lint, 972 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`; correção da revisão no commit f43191d: itens na seção de regras do agente; lint, 973 testes, check do catálogo e sync passando, com o teste visto falhar antes)

### T6 Agente de especificação
- O quê: critérios de repetição e concorrência quando a tarefa grava dados ou dispara avisos, citando `concurrency-standard`.
- Onde: `agents/sdd.md`, na linha dos critérios de aceite, `tests/team.test.js`
- Depende de: T5
- Atende: RN-01, RN-02, RN-14; CA-01, CA-12
- Pronto quando: o teste novo passa e o gate passa.
- Modelo: economico
- Status: feita (commit ecc0ad5; relatado pelo dev-doc: lint, 973 testes e check do catálogo passando; sem typecheck no projeto; vermelho: teste novo da tarefa em `tests/team.test.js`)

### T7 Nota de mudança
- O quê: criar a nota de mudança, do tipo minor, e rodar o gate de fase.
- Onde: arquivo novo em `.changeset/`
- Depende de: T6
- Atende: CA-15
- Pronto quando: a nota tem uma ou duas linhas em português simples e o gate de fase passa.
- Teste: nenhum (só texto).
- Gate: o gate de fase.
- Modelo: economico
- Status: feita (commit da5ce7c; relatado pelo dev-doc: gate de fase com lint, 973 testes, check do catálogo e sync sem diferença; sem typecheck no projeto; correção da revisão no commit 90a8602: a nota cita o fullstack; só texto, sem teste novo; lint, 973 testes, check do catálogo e sync passando)

### T9 Citar as skills novas de backend
- O quê: citar, com "se estiver instalada", `schema-migration` e `database-domain` no `dev-database`; `container-setup` no `dev-devops`; `database-domain` e `log-error-review` no `dev-backend` e no `dev-fullstack`; `backend-security-audit` e `log-error-review` no `reviewer`.
- Onde: `agents/dev-database.md`, `agents/dev-devops.md`, `agents/dev-backend.md`, `agents/dev-fullstack.md`, `agents/reviewer.md`, `tests/team.test.js`
- Depende de: T7, o pull request da #222 na `main` e a branch atualizada com ela
- Reaproveita: a forma como o `dev-frontend` e o `qa` citam skills, e os testes delas.
- Atende: RN-02, RN-19; CA-16
- Pronto quando: o teste novo passa, os nomes citados existem no catálogo e o gate de fase passa.
- Modelo: economico
- Status: feita (commit 563f8e9, com a `main` mesclada antes em 5f38490; relatado pelo dev-doc: lint, 1008 testes, check do catálogo e sync passando; sem typecheck no projeto; vermelho: "os agentes citam as skills de backend, cada uma se estiver instalada", com "dev-database deve citar schema-migration", e o teste da auditoria no revisor; o revisor cita `backend-security-audit` só para pedido de auditoria, como diz a RN-19; sugestões do revisor aplicadas nos commits e6cdce5 (o revisor relata os testes e descarta a worktree da revisão de logs) e c4c7140 (a combinação com o backend vale sobre os passos da skill de domínio); relatado pelo dev-doc: testes vistos falhar antes, lint, 1010 testes e check do catálogo passando)

## Dúvidas

Nenhuma. Respondidas pelo usuário:
- D-1: a implementação espera o #238 entrar na `main`.
- D-2: o dev de banco escreve e commita o contrato e avisa o caminho; o dev de backend escreve a versão falsa e os testes que a usam (RN-05).
- D-3: o dev fullstack também segue as regras de backend (RN-18, T8); o executor continua recebendo as regras do dev.
- D-4: nota minor (T7).
- D-5: os bloqueios do revisor e os critérios da especificação só valem com a regra instalada; o revisor aceita "não se aplica" quando o dev justifica (RN-10, RN-11, RN-14).
- D-6: a lista manual do QA tem o sinal real de desligamento, a aplicação contra o banco real e, com containers, a subida do zero (RN-13).
- D-7: os textos novos ganham testes de conteúdo.
- D-8: os agentes citam as cinco skills da #222 nesta tarefa, só quando instaladas (RN-19, T9).
