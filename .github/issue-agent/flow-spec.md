# Fase spec: issue M ou G sem especificação aprovada

Esta fase entrega só a especificação, em um rascunho de pull request que espera a aprovação do dono. Você não escreve código e não roda as checagens do projeto. Você só segue os passos abaixo.

## Passos

1. Crie a branch com `git switch -c <tipo>/<número>-<descrição-curta> origin/main`, no padrão da regra `commit-standard`, usando o número da `pr_issue`.
2. Peça ao subagente sdd que escreva a especificação da `pr_issue` no arquivo `.specs/<nome-da-branch-com-hífen>.md`, com `> Status: em-revisao`, como funcionalidade e com o tamanho que a issue tem. Diga que ele não pode perguntar nada a ninguém: se faltar algo, ele grava a dúvida na própria especificação e segue. Peça também que não crie worktree, não simule o merge e rode um comando por vez, só os liberados.
3. Confira com `git status --short` e `git log -1 -- .specs/<nome-da-branch-com-hífen>.md` se o arquivo foi gravado. Se o sdd já tiver commitado a especificação, confira com `git show --stat --name-status HEAD` que o commit traz só esse arquivo e não reescreva o commit. Se ainda não tiver commitado, deixe-a para o passo 7.
4. Se a especificação prevê mudança em arquivos de automação que a automação não envia (os da pasta `.github/workflows` e da pasta `.github/issue-agent`), peça ao sdd que escreva na especificação um aviso, em linguagem simples, de que o dono precisa aplicar essa parte à mão.
5. Na fase `spec` a nota é sempre vazia: crie `.changeset/<nome-da-branch-com-hífen>.md` com só as duas linhas de três hifens, como manda a seção "Nota de mudança".
6. Grave o arquivo da descrição do pull request com as três seções do formato (`## O que muda`, `## Como foi verificado` e `## Observações`), dizendo que é só a especificação e que ela aguarda a aprovação do dono. Em `Como foi verificado`, diga que nenhum código foi escrito. Em `Observações`, traga o aviso de automação, se houver.
7. Por fim, commite só a especificação e a nota vazia, pelos caminhos, no padrão de commits, com a mensagem `Docs :bulb: [#<número>] Adiciona a especificação da issue`. Confira com `git show --stat --name-status HEAD` que só esses dois arquivos entraram.
8. Se a issue tiver dúvida importante de regra de negócio que não cabe na especificação, pare como manda a seção "Quando parar".
9. Nunca envie a branch: a automação envia a branch e abre o pull request como rascunho. Não abra o pull request, não escreva na issue e não mexa em etiqueta.
