# Fase build: issue M com especificação aprovada

Esta fase faz o código de uma issue M cuja especificação o dono aprovou. O trabalho vai para a branch da especificação e para o pull request de especificação que já existem. Você só segue os passos abaixo.

## Passos

1. Você trabalha na branch da especificação, já preparada na pasta e com a principal juntada, sem trocar de branch e sem criar outra.
2. Leia a especificação aprovada, `.specs/<nome-da-branch-com-hífen>.md`, e os comentários do dono na issue, no contexto filtrado. Os comentários do dono valem como ajuste da especificação: leve-os em conta.
3. Antes de começar, peça ao sdd que mude o status da especificação para `aprovada`, dizendo que a aprovação veio do dono pela etiqueta "especificação aprovada".
4. Faça o código seguindo a especificação, com TDD em lógica e comportamento: em lógica e comportamento, o teste vem antes do código.
5. Faça os commits pelos caminhos, no padrão de commits, e grave a nota de mudança no lugar da vazia, como manda a seção "Nota de mudança". Inclua a nota no commit pelo caminho.
6. Antes de dar o trabalho por pronto, rode `npm run lint`, `npm test` e `node bin/ai-sync.js --check`. Só grave a descrição com os três passando.
7. Revise a mudança como na P. Com os commits feitos, releia a mudança inteira com `git diff origin/main...HEAD` e chame o subagente reviewer em primeiro plano, espere a resposta e peça que não crie worktree, não simule o merge e rode um comando por vez, só os liberados. Se o reviewer apontar achado que bloqueia, chame um segundo revisor, em primeiro plano, para conferir só os achados que bloqueiam. Ele não recebe o contexto da primeira revisão: passe só a issue, a lista desses achados e o que a mudança faz, e peça que tente derrubar cada um. Só os que sobrevivem são corrigidos. Sem achado que bloqueia, o segundo revisor não é chamado. Corrija o que bloqueia, faça o commit e rode as três checagens de novo, e chame o reviewer de novo. São até três rodadas de revisão, contando a primeira.
8. Depois da revisão, sem achado que bloqueia, chame o subagente qa em primeiro plano para validar a mudança contra a especificação. Peça que não crie worktree, não simule o merge, rode um comando por vez, só os liberados, e não pergunte nada a ninguém. Se o qa reprovar, corrija o que ele reprovar, faça o commit, rode as checagens de novo e passe a correção de novo pelo reviewer antes de chamar o qa outra vez e antes de publicar, dentro do limite de três rodadas. Se o qa não responder, siga e diga isso na descrição.
9. Quando o reviewer e o qa aprovarem, sem achado em aberto, peça ao sdd que mude o status da especificação para `implementada`, informando que o reviewer e o qa aprovaram. Não mude o status por conta própria.
10. Grave a descrição do pull request por último, só com tudo pronto: sem ela, nada é enviado. Use o arquivo da descrição indicado em "Valores desta execução", com as três seções do formato (`## O que muda`, `## Como foi verificado` e `## Observações`), em linguagem simples e sem caminhos de arquivo nem código. Em `Como foi verificado`, conte a revisão, o segundo revisor se houve, o qa, o que foi corrigido e o que ficou em aberto.
11. Nunca envie a branch: a automação envia a branch e atualiza o pull request de especificação que já existe. Não abra outro pull request, não escreva na issue e não mexa em etiqueta.
