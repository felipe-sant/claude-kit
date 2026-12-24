# Conversar com o Jerry em um pull request para pedir mudanças e resolver conflitos

> Status: em-revisao
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/284-jerry-resolve-conflito
> Criada em: 2026-12-24

**Atenção:** a issue foi reescrita depois do pedido original. Os critérios abaixo seguem a issue atual, mas o desenho e as tarefas cobrem só atualizar a branch e resolver conflito. A dúvida D1 precisa de resposta antes da aprovação.

## Objetivo

Permitir que o dono chame o Jerry em um pull request já aberto e ele aja na mesma branch. Hoje o Jerry não volta a um pull request aberto, e o dono corrige ou resolve conflitos à mão, inclusive quando o merge de uma entrega deixa outra em conflito.

## Regras

Fonte "issue" é a issue #284 na versão atual; "levantamento" é o estudo do dev, a confirmar na aprovação.

- **RN-01** (issue): só o dono do repositório chama o Jerry. O que outras pessoas ou automações escrevem nunca vale como pedido.
- **RN-02** (issue): vale para pull requests do Jerry e do time neste repositório. Os que vêm de cópia ficam de fora, com aviso.
- **RN-03** (issue): o dono escreve em linguagem livre. O Jerry reconhece pedido de mudança, de atualização ou conflito, pergunta e mais de um pedido junto.
- **RN-04** (issue): o pedido vale no comentário geral, no comentário em uma linha e na revisão com vários comentários, que vira um trabalho só.
- **RN-05** (issue): pedido pouco claro, ou contrário à especificação aprovada ou a uma regra do projeto, não é adivinhado: nada é enviado e ele pergunta.
- **RN-06** (issue): arquivos gerados são refeitos a partir das fontes, nunca juntados à mão.
- **RN-07** (issue): as checagens do projeto passam antes do envio; as do GitHub rodam depois.
- **RN-08** (issue): ele nunca mescla o pull request, nunca reescreve o histórico e não perde envio de outra pessoa.
- **RN-09** (issue): o pedido não conta como tentativa da issue nem no limite de pull requests à espera do dono.
- **RN-10** (issue): pull request só de especificação continua em rascunho; nele o pedido ajusta a especificação, sem começar o código.
- **RN-11** (levantamento): um pedido por vez, na mesma fila do agente de issues, sem cancelar nenhum.
- **RN-12** (levantamento): a branch principal e a do pull request de versão nunca são alteradas pelo Jerry.

## Critérios de aceite

Atualizar e resolver conflito (com tarefas nesta versão):

- **CA-01** (RN-01): QUANDO o dono chama o Jerry em um pull request ENTÃO o sistema DEVE avisar ali que começou.
- **CA-02** (RN-01): QUANDO outra pessoa ou uma automação escreve o mesmo pedido ENTÃO o sistema DEVE ignorá-lo, sem responder nem mudar nada.
- **CA-03** (RN-02): QUANDO o pull request vem de uma cópia ENTÃO o sistema DEVE avisar que não atende e parar.
- **CA-04** (RN-12): QUANDO o pull request está fechado, ou a branch é a principal ou a de versão, ENTÃO o sistema DEVE parar sem mudar nada e dizer o motivo.
- **CA-05** (levantamento): QUANDO a branch já está em dia ENTÃO o sistema DEVE responder que não há o que fazer.
- **CA-06** (levantamento): QUANDO a branch está atrasada e sem conflito ENTÃO o sistema DEVE atualizá-la, rodar as checagens e enviar.
- **CA-07** (RN-06): QUANDO o conflito está só em arquivos gerados ENTÃO o sistema DEVE refazê-los a partir das fontes e enviar.
- **CA-08** (issue): QUANDO há conflito em texto ou código ENTÃO o sistema DEVE resolvê-lo e dizer, em linguagem simples, quais conflitos havia e como resolveu cada um.
- **CA-09** (RN-05): QUANDO os dois lados mudaram a mesma regra e não dá para saber qual vale ENTÃO o sistema NÃO DEVE enviar nada, e DEVE mostrar as duas versões e perguntar.
- **CA-10** (RN-07): QUANDO as checagens falham e o Jerry não consegue corrigir ENTÃO o sistema NÃO DEVE enviar, e DEVE explicar o que faltou.
- **CA-11** (RN-07): QUANDO o envio termina ENTÃO as checagens do GitHub DEVEM rodar no pull request; se dependerem de liberação do dono, o comentário final DEVE pedir isso.
- **CA-12** (RN-08): QUANDO alguém envia algo para a branch durante o trabalho ENTÃO o sistema DEVE recusar o próprio envio, preservar o da pessoa e avisar.
- **CA-13** (RN-08): QUANDO o Jerry envia ENTÃO o histórico anterior da branch DEVE continuar inteiro e o pull request DEVE continuar aberto, sem merge.
- **CA-14** (RN-11): QUANDO há dois pedidos ao mesmo tempo, ou um trabalho de issue em andamento, ENTÃO o sistema DEVE atender um por vez, sem perder nenhum.
- **CA-15** (RN-11): QUANDO o mesmo pedido é repetido depois de atendido ENTÃO o sistema DEVE conferir de novo e, com a branch em dia, só responder que não há o que fazer.
- **CA-16** (RN-09): QUANDO um pedido é atendido ou falha ENTÃO a contagem de tentativas, o limite de espera e as etiquetas da issue NÃO DEVEM mudar.
- **CA-17** (RN-10): QUANDO o pull request só tem a especificação ENTÃO ele DEVE continuar em rascunho depois da atualização.
- **CA-18** (levantamento): QUANDO o GitHub recusa o envio por falta de permissão ENTÃO o sistema DEVE avisar o motivo, sem deixar a branch pela metade.
- **CA-19** (levantamento): QUANDO a retomada de uma issue média encontra conflito só em gerados ENTÃO o sistema DEVE refazê-los e seguir; com outro conflito, DEVE indicar como chamar o Jerry.
- **CA-20** (levantamento): QUANDO o Jerry comenta ENTÃO o comentário NÃO DEVE acionar outro agente nem ele mesmo.

Conversar e pedir mudanças (da issue, **sem desenho e sem tarefa nesta versão; depende da D1**):

- **CA-21** (RN-03): QUANDO o dono escreve com as próprias palavras ENTÃO o sistema DEVE reconhecer os quatro sentidos da RN-03, sem comando decorado.
- **CA-22** (RN-03): QUANDO o pedido é uma pergunta ENTÃO o sistema DEVE só responder, sem mudar o código.
- **CA-23** (RN-04): QUANDO o pedido vem em uma linha do código ou em uma revisão ENTÃO o sistema DEVE atendê-lo, tratando a revisão inteira como um trabalho só.
- **CA-24** (RN-05): QUANDO o pedido não está claro ou contraria a especificação ou uma regra ENTÃO o sistema NÃO DEVE enviar nada e DEVE perguntar.
- **CA-25** (issue): QUANDO o pedido é uma mudança ENTÃO o sistema DEVE alterar a mesma branch, com teste se muda comportamento, revisar o próprio trabalho e responder, ponto a ponto, o que fez e o que não fez, com o motivo.
- **CA-26** (RN-10): QUANDO o pedido é feito em um pull request só de especificação ENTÃO o sistema DEVE ajustar a especificação, sem começar o código.

## Critérios de sucesso

- O dono atualiza um pull request em conflito com um comentário, sem usar a própria máquina.
- Nenhum envio de outra pessoa é perdido e nada é enviado com checagem falhando.
- Depois de publicado, uma execução real prova o que os testes não alcançam: início pelo comentário, envio, permissões, checagens do GitHub e fila.

## Fora do escopo

- Mudar o formato do registro de instalação, causa do conflito comum a cada versão (ver D7).
- Mudar os textos da retomada tratados na #260, que é mesclada antes desta.
- Reaproveitar a automação que responde a `@claude`.

## Desenho

1. **Porteiro** (workflow novo, comentário criado): só `GITHUB_TOKEN` com `actions: write` e o necessário para comentar; sem checkout da branch e sem agente. Um script da main lê o evento de arquivo e confere: é pull request, autor com id igual a `github.repository_owner_id` e tipo `User`, comentário inteiro igual à frase. Avisa e dispara a execução só com o número. O texto nunca vira comando nem instrução (choca com a RN-03, ver D1).
2. **Execução** (workflow novo, `workflow_dispatch`): revalida pela API (aberto, mesmo repositório, branch diferente de `main` e `changeset-release/main`) e registra os commits da ponta e da main. Concorrência `issue-agent` com `queue: max`, sem cancelar.
3. **Etapa sem agente**: `contents: read`, sem segredos. `npm ci` na main e junção da main. Conflito só nos gerados (lista de `.githooks/check-sync.js`; `.claude/CLAUDE.md` não é gerado): `git checkout origin/main` neles e `npm run sync`. Roda lint, testes e `ai-sync --check` e entrega um pacote. O dev ensaiou com o #271, sem push, e passou.
4. **Agente**, só se sobrar conflito de texto ou código, ou checagem falhar: sem `id-token: write`, `github_token` só de leitura, instruções e configuração do Claude vindas da main. Risco residual: os testes da branch rodam junto do segredo do Claude (D6).
5. **Publicação**, só com scripts da main: a nova ponta descende do commit conferido e contém a main registrada; envio sem forçar; ponta mudou, recusa. Com a etiqueta `Spec`, só envia se a diferença para a main seguir sendo especificação e nota. Comentários nunca contêm `@claude`.
6. **Contratos**: porteiro para execução, só o número; etapa sem agente para agente e publicação, um pacote com commits registrados, resultado (`em-dia`, `pronto`, `conflito`, `checagem-falhou`), arquivos em conflito e trabalho; agente para publicação, o pacote mais a explicação por conflito ou a pergunta.
7. **Permissões ainda não provadas**: com `GITHUB_TOKEN` as checagens esperam aprovação; com o token do app e `Contents: write` rodam sozinhas. O #271 sugere que o app não tem essa permissão (inferência). Sem ela, envia com `GITHUB_TOKEN` e pede "Approve workflows to run". A documentação exige `Workflows` para editar workflows; não está provado para junção que só traz os da main.

## Plano de execução

- Fase 1 (sequencial): T1
- Fase 2 (paralelo): T2 [P], T3 [P], T4 [P]
- Fase 3 (sequencial): T5 → T6 → T7
- Fase 4 (depois do merge, com o dono): T8

Começa só depois do merge da #260 e da resposta à D1. **Gate de fase** (fases 1 a 3): `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e o actionlint do CI. O projeto não tem typecheck, build nem formatador.

## Tarefas

Em todas: `Dev` dev-devops; `Gate` é o teste da tarefa (`node --test <arquivo>`) mais `npm run lint`; `Status` pendente. Nunca escrever comentários no código.

- **T1. O quê:** fixar o contrato do pacote e os textos dos comentários. **Onde:** módulo novo em `.github/issue-agent/`. **Depende de:** nada. **Reaproveita:** `issue-comment.js`, `issue-vocabulary.js`. **Atende:** CA-01, CA-05, CA-08 a CA-12, CA-18, CA-20. **Teste:** unitário; falha primeiro o que proíbe `@claude`. **Pronto quando:** cada resultado tem texto próprio e pacote inválido é recusado. **Modelo:** padrao.
- **T2 [P]. O quê:** script do porteiro e da revalidação. **Onde:** script novo em `.github/issue-agent/`. **Depende de:** T1. **Reaproveita:** `fetch-with-retry.js`. **Atende:** CA-01 a CA-04. **Teste:** unitário; falha primeiro o de comentário de quem não é dono, com o dono como controle. **Pronto quando:** só o número sai do script. **Modelo:** padrao.
- **T3 [P]. O quê:** script da etapa sem agente. **Onde:** script novo em `.github/issue-agent/`. **Depende de:** T1. **Reaproveita:** lista de gerados de `.githooks/check-sync.js`. **Atende:** CA-05 a CA-07, CA-10, CA-15. **Teste:** integração com repositório git temporário; falha primeiro o de conflito só em gerados. **Pronto quando:** em dia, atrasada, gerados e conflito real dão o resultado certo. **Modelo:** padrao.
- **T4 [P]. O quê:** script de publicação. **Onde:** script novo em `.github/issue-agent/`. **Depende de:** T1. **Reaproveita:** `package-work.js`, `update-spec-pull-request.js`. **Atende:** CA-11 a CA-13, CA-17, CA-18. **Teste:** integração com repositório remoto temporário, lendo de volta a ponta; falha primeiro o de envio de outra pessoa no meio; inclui a automação que tira a G do rascunho. **Pronto quando:** nenhuma recusa altera a branch remota. **Modelo:** padrao.
- **T5. O quê:** os dois workflows e as instruções fixas do agente. **Onde:** arquivos novos em `.github/workflows/` e `.github/issue-agent/`. **Depende de:** T2, T3, T4. **Reaproveita:** passo do agente de `issue-claude-agent.yml`. **Atende:** CA-01, CA-08 a CA-10, CA-14, CA-16. **Teste:** unitário do conteúdo; falha primeiro o das permissões de cada etapa. **Pronto quando:** o agente não tem `id-token: write`, a fila é a compartilhada e a contagem de tentativas ignora o workflow novo. **Modelo:** padrao.
- **T6. O quê:** retomada da média usa a etapa sem agente e a mensagem nova. **Onde:** só o passo da junção em `issue-claude-agent.yml`. **Depende de:** T5, D5 e merge da #260. **Reaproveita:** T3. **Atende:** CA-19. **Teste:** unitário do workflow; falha primeiro o da mensagem. **Pronto quando:** os testes de retomada existentes seguem passando. **Modelo:** padrao.
- **T7. O quê:** nota de mudança vazia e, se a D8 for sim, a linha das automações. **Onde:** `.changeset/` e `.claude/CLAUDE.md`. **Depende de:** T6. **Reaproveita:** `npm run changeset -- --empty`. **Atende:** regra do projeto. **Teste:** nenhum. **Pronto quando:** a nota existe e o gate de fase passa. **Modelo:** economico.
- **T8. O quê:** prova real em um pull request de teste. **Onde:** GitHub, com os workflows na main. **Depende de:** merge, D2 e D3. **Reaproveita:** nada. **Atende:** CA-01, CA-06, CA-07, CA-11, CA-14, CA-18. **Teste:** manual. **Gate:** execuções concluídas no GitHub. **Pronto quando:** o resultado de cada critério, com o link da execução, foi relatado. **Modelo:** padrao.

## Dúvidas

Do product-owner: nenhuma além da D1, que é do dono.

Só o usuário responde:

- **D1 (bloqueia a aprovação).** O desenho segue a primeira versão da issue e choca com a atual em cinco pontos: frase fixa em vez de linguagem livre; texto do comentário nunca usado como instrução, quando é preciso entender o pedido; só comentário geral, sem linha nem revisão; agente só em conflito ou checagem falha, sem mudança pedida nem pergunta; pull request de especificação só atualizado, sem ajustar a especificação. Esta entrega fica só com atualizar e resolver conflito, com o resto em outra issue, ou o desenho é refeito para a issue inteira?
- **D2.** Conceder ao app `Contents: write`, para as checagens rodarem sozinhas? Recomendação: sim.
- **D3.** Conceder ao app `Workflows: write`? Recomendação: não de início; se o GitHub recusar, o Jerry avisa.
- **D4.** Como responder quando o Jerry mostra os dois lados? Recomendação: o dono resolve o trecho à mão e chama de novo. A issue atual, por ser conversa, sugere responder no próprio comentário.
- **D5.** Na retomada da média, usar só a etapa sem agente e a mensagem nova? Recomendação: sim.
- **D6.** Aceitar o risco de os testes da branch rodarem junto do segredo do Claude? Recomendação: sim, com as travas do desenho.
- **D7.** Abrir issue separada para o registro não conflitar a cada versão? Recomendação: sim.
- **D8.** Autorizar atualizar a linha das automações no guia do projeto? Recomendação: sim.
- **D9.** Como chamar o Jerry? O levantamento recomendava a frase fixa "@jerry-the-helper atualiza" (ou uma etiqueta), mas a issue atual pede linguagem livre. Se a D1 mantiver só o conflito, a frase fixa é aceita nesta etapa? Marcar "@jerry" não serve: é outra pessoa.
