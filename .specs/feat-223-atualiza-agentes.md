# Atualizar os agentes de backend, banco, infraestrutura, revisão, QA e especificação

> Status: em-revisao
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
- RN-05: O dev de banco entrega cedo o contrato de acesso aos dados, e o dev de backend trabalha com a versão falsa em paralelo. A combinação entre os dois fica descrita em um só lugar. Fonte: #223.
- RN-06: O dev de backend segue as regras de acesso a banco, consultas, ações simultâneas, API, contrato da API, observabilidade e segurança HTTP. Fonte: #216, #225, #226, pedido da orchestrator (acesso a banco) e especificação da branch da #216, que deixou para a #223 os agentes de backend (observabilidade e segurança HTTP).
- RN-07: O dev de backend testa a ação repetida quando ela se aplica e relata quais testes de acesso escreveu, ou por que não se aplicam. Fonte: #226, #227.
- RN-08: O dev de infraestrutura segue a regra de containers, mede e justifica o tamanho da imagem e prova a saúde do container. Fonte: #219, #223.
- RN-09: O revisor confere, em mudança de backend, banco ou infraestrutura, todas as regras acima, incluindo a segurança de logs, erros e configuração. Fonte: #216 a #219, #223, #225, #226.
- RN-10: O revisor bloqueia a remoção ou o renome, em um único passo, de algo que o código publicado ainda usa. Fonte: #224.
- RN-11: O revisor bloqueia rota nova ou alterada sem os testes de quem não pode acessar. Fonte: #227.
- RN-12: O QA confere em rota nova ou alterada os três casos de quem não pode (sem login, sem a permissão, com login de outro dono) e um perfil permitido como controle. Fonte: #227.
- RN-13: O QA tem uma lista do que o teste automático não alcança e confere à mão, com o sinal real de desligamento e a aplicação de verdade rodando contra o banco. Fonte: #217, #223.
- RN-14: O agente de especificação inclui critérios de repetição e de concorrência quando a tarefa grava dados ou dispara avisos. Fonte: #226.
- RN-15: Os cinco agentes da #223 usam portas e nomes próprios ao rodar coisas ao mesmo tempo, conforme a regra de git. Fonte: #223, #221.
- RN-16: O dev passa ao executor as regras instaladas que valem para a tarefa. Fonte: pedido da orchestrator.
- RN-17: O que os agentes já fazem hoje continua igual. Fonte: padrão do kit.

## Critérios de aceite

- CA-01 (RN-01, RN-02): QUANDO uma regra citada não estiver instalada ENTÃO o agente NÃO DEVE exigi-la nem bloquear por ela, e o texto do agente DEVE dizer isso sem copiar o conteúdo da regra.
- CA-02 (RN-03, RN-04): QUANDO a tarefa mudar o esquema do banco ENTÃO o dev de banco DEVE informar etapa, ordem de publicação e como desfazer; se não der para desfazer, DEVE dizer isso antes de aplicar.
- CA-03 (RN-05): QUANDO dev de banco e dev de backend estiverem na mesma tarefa ENTÃO o dev de banco DEVE entregar cedo o contrato, e o dev de backend DEVE trabalhar com a versão falsa em paralelo, sem esperar a real. O passo a passo DEVE existir em um só lugar, e o outro agente só aponta para ele.
- CA-04 (RN-06, RN-07): QUANDO a tarefa mexer na API ENTÃO o dev de backend DEVE ler as regras de backend instaladas antes de implementar.
- CA-05 (RN-07): QUANDO a ação puder ser repetida ENTÃO o dev de backend DEVE ter teste desse caso; e QUANDO criar ou alterar rota DEVE relatar os testes de acesso ou o motivo de não se aplicarem.
- CA-06 (RN-08): QUANDO a entrega mexer em container ENTÃO o dev de infraestrutura DEVE relatar o tamanho da imagem, com antes, depois e justificativa, e a prova de que o container ficou saudável.
- CA-07 (RN-09): QUANDO a mudança for de backend, banco ou infraestrutura ENTÃO o revisor DEVE conferi-la contra as regras instaladas e olhar logs, erros e configuração; fora dos bloqueios abaixo, segue a gravidade do achado.
- CA-08 (RN-10): QUANDO a entrega remover ou renomear em um só passo algo que o código publicado ainda usa ENTÃO o revisor DEVE bloquear.
- CA-09 (RN-11): QUANDO uma rota nova ou alterada vier sem os testes de acesso ENTÃO o revisor DEVE bloquear.
- CA-10 (RN-12): QUANDO validar rota nova ou alterada ENTÃO o QA DEVE conferir os três casos e o perfil permitido, e, em escrita, que o registro não mudou nos casos recusados.
- CA-11 (RN-13): QUANDO validar uma entrega de backend ENTÃO o QA DEVE percorrer a lista de conferência manual e relatar o resultado de cada item.
- CA-12 (RN-14): QUANDO a tarefa gravar dados ou disparar avisos ENTÃO a especificação DEVE ter critérios para a ação repetida e para duas ações ao mesmo tempo.
- CA-13 (RN-15): QUANDO um dos cinco agentes subir aplicação, banco ou container ENTÃO DEVE usar portas e nomes próprios e limpar só o que criou, com o texto apontando para a regra de git.
- CA-14 (RN-16): QUANDO um dev de banco, backend ou infraestrutura chamar o executor ENTÃO DEVE informar as regras instaladas que valem para a tarefa.
- CA-15 (RN-17): QUANDO a mudança terminar ENTÃO as checagens que já existiam para os textos dos agentes DEVEM continuar passando sem alteração.

## Critérios de sucesso

- As partes sobre agentes das issues citadas estão atendidas, sem contradição entre agente e regra.
- Lint, suíte completa e checagem do catálogo passam, e a cópia gerada está em dia.

## Fora do escopo

- Skills: pull request da #222. Texto das regras: já entregue (#218, #219) ou na branch da #216.
- Prova por mutação e teste que não falharia no revisor: já na `main` pelo #230. Atende essa parte da #223 sem texto novo.
- Níveis de profundidade, verificação dos achados e rodadas no revisor: pull request #233.
- Divisão de portas pela orchestrator: #233. O detalhe de portas e containers já está na regra de git (#232).
- Perfis manuais: continuam sem as regras novas, por decisão já tomada.

## Plano de execução

Pré-requisito: o #233 mexe no revisor e ainda não está na `main`. A branch será atualizada com a `main`, já com o #233, antes da implementação. A espera pela branch da #216 depende da D-1.

Fase única (sequencial): T1 → T2 → T3 → T4 → T5 → T6 → T7. Sem `[P]`: todas mudam fontes do conteúdo sincronizado, e a próxima só começa depois do commit da anterior.

Gate de fase, antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` sem aviso, e `npm run sync` seguido de `git status --short` vazio. O projeto não tem typecheck, build nem formatador.

## Tarefas

Vale para T1 a T6:
- Teste (proposta, ver D-7): conteúdo, em `tests/team.test.js`, escrito primeiro e visto falhar por faltar o texto no agente. Não alterar as frases que os testes atuais conferem.
- Gate: `npm run lint`, `npm test` e `node bin/ai-sync.js --check`.
- Commit atômico por caminho, com o agente, o teste e o que o `npm run sync` mudar em `.claude/` (`dev-database` não tem cópia no perfil `tooling`).
- Reaproveita: a frase "Regra que não está instalada não se aplica", do `dev-frontend`, e os testes das regras de frontend.
- `catalog.json` não deve mudar (nenhum agente novo) e não há agentes em `stacks/`.
- Sem nome de projeto ou empresa e sem comentários em código.

### T1 Dev de banco
- O quê: citar `database-access-standard`, `schema-migration-standard` e `query-standard`; exigir etapa, ordem e como desfazer; descrever a entrega antecipada do contrato (lugar proposto, ver D-2); apontar para `git-standard` em portas e nomes; acrescentar as regras instaladas na chamada ao executor, depois do trecho conferido pelos testes.
- Onde: `agents/dev-database.md`, `tests/team.test.js`
- Depende de: branch atualizada com a `main` (com o #233)
- Atende: RN-01 a RN-05, RN-15, RN-16; CA-01, CA-02, CA-03, CA-13, CA-14
- Pronto quando: o teste novo passa, a linha atual sobre migração que pode ser desfeita foi ampliada e não duplicada, e o gate passa.
- Modelo: padrao
- Status: pendente

### T2 Dev de backend
- O quê: citar `database-access-standard`, `query-standard`, `concurrency-standard`, `api-standard`, `api-contract-standard`, `observability-standard` e `http-security-standard`; pedir o teste de ação repetida e o relato dos testes de acesso; apontar para o contrato descrito na T1; portas, nomes e executor como na T1.
- Onde: `agents/dev-backend.md`, `tests/team.test.js`
- Depende de: T1
- Atende: RN-01, RN-02, RN-05 a RN-07, RN-15, RN-16; CA-01, CA-03, CA-04, CA-05, CA-13, CA-14
- Pronto quando: o teste novo passa, o passo a passo do contrato não se repete aqui e o gate passa.
- Modelo: padrao
- Status: pendente

### T3 Dev de infraestrutura
- O quê: citar `container-standard`; pedir tamanho medido e justificado e a prova de saúde no relato; portas, nomes e executor como na T1.
- Onde: `agents/dev-devops.md`, `tests/team.test.js`
- Depende de: T2
- Atende: RN-01, RN-02, RN-08, RN-15, RN-16; CA-01, CA-06, CA-13, CA-14
- Pronto quando: o teste novo passa e o gate passa.
- Modelo: economico
- Status: pendente

### T4 Revisor
- O quê: conferir a mudança contra as nove regras citadas em T1 a T3, com atenção a logs, erros e configuração; os dois bloqueios novos; portas e nomes próprios ao rodar provas.
- Onde: `agents/reviewer.md`, `tests/team.test.js`
- Depende de: T3
- Reaproveita: a linha das regras de frontend do próprio revisor, como modelo.
- Atende: RN-01, RN-02, RN-09 a RN-11, RN-15; CA-01, CA-07, CA-08, CA-09, CA-13
- Pronto quando: o teste novo passa, nada do #230 e do #233 foi repetido e o gate passa.
- Modelo: padrao
- Status: pendente

### T5 QA
- O quê: os três casos de acesso mais o perfil permitido; a lista de conferência manual, com o sinal real de desligamento e a aplicação de verdade contra o banco; portas e nomes próprios.
- Onde: `agents/qa.md`, `tests/team.test.js`
- Depende de: T4
- Atende: RN-01, RN-02, RN-12, RN-13, RN-15; CA-01, CA-10, CA-11, CA-13
- Pronto quando: o teste novo passa e o gate passa.
- Modelo: padrao
- Status: pendente

### T6 Agente de especificação
- O quê: critérios de repetição e concorrência quando a tarefa grava dados ou dispara avisos, citando `concurrency-standard`.
- Onde: `agents/sdd.md`, na linha dos critérios de aceite, `tests/team.test.js`
- Depende de: T5
- Atende: RN-01, RN-02, RN-14; CA-01, CA-12
- Pronto quando: o teste novo passa e o gate passa.
- Modelo: economico
- Status: pendente

### T7 Nota de mudança
- O quê: criar a nota de mudança, com o tipo decidido na D-4, e rodar o gate de fase.
- Onde: arquivo novo em `.changeset/`
- Depende de: T6
- Atende: CA-15
- Pronto quando: a nota tem uma ou duas linhas em português simples e o gate de fase passa.
- Teste: nenhum (só texto).
- Gate: o gate de fase.
- Modelo: economico
- Status: pendente

## Dúvidas

Do product-owner: nenhuma.

Só o usuário responde:
- D-1: A implementação espera a branch da #216 entrar na `main`? As regras de API, contrato da API, observabilidade e segurança HTTP e a parte dos testes de acesso ainda não estão lá. Sem esperar, os agentes citariam regras que ainda não existem no kit.
- D-2: Onde fica o "um só lugar" da combinação entre banco e backend? A proposta é o agente de banco, com o de backend apontando para ele. A regra de acesso a banco já diz como é o contrato, mas não quem entrega nem quando, e mudar regra está fora do escopo. Falta decidir também quem escreve a versão falsa e como o dev de banco avisa que o contrato está pronto.
- D-3: O dev fullstack, que também faz API, e o próprio executor passam a citar as regras de backend nesta tarefa? As issues não os mencionam, e hoje estão fora.
- D-4: A nota de mudança é patch ou major? Ligar agentes a regras de frontend foi patch, mas a entrega antecipada do contrato pode contar como mudança no fluxo do time, que é major.
- D-5: Os critérios de repetição e concorrência na especificação, o bloqueio da remoção em um passo e o bloqueio da rota sem testes de acesso valem sempre, ou só com a regra correspondente instalada? A RN-01 propõe só com a regra instalada; as issues não dizem. E o revisor aceita uma rota sem esses testes quando o dev explica por que não se aplicam?
- D-6: A lista de conferência manual do QA tem outros itens além dos dois que as issues citam (por exemplo, subir os containers do zero)?
- D-7: Os textos novos dos agentes ganham testes de conteúdo? As regras de frontend nos agentes ganharam; o #232 e o #233 mudaram agentes sem teste novo. A proposta é ter, o que acrescenta um arquivo de teste aos arquivos alterados.
