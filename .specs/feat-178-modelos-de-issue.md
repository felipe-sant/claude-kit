# Levar os modelos de issue de bug e de funcionalidade para os repositórios pelo sincronizador

> Status: implementada (reviewer aprovou no commit 165efdc, sem achado bloqueante em aberto)
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/178-modelos-de-issue
> Criada em: 2026-11-28

## Objetivo

Hoje a estrutura de uma issue existe só como regra para os agentes. Quem abre uma issue à mão no GitHub começa em branco e o resultado varia muito. Esta tarefa faz o sincronizador levar para cada repositório dois modelos de issue, um de bug e um de funcionalidade, com as seções do padrão de issues do time e já ligados à etiqueta certa. Quem abre uma issue escolhe o tipo e já recebe o texto com as seções.

É o primeiro item do GitHub entregue como pasta (dois arquivos). Ele usa o mesmo caminho criado na issue #176 e reaproveitado na #177. O próprio claude-kit também passa a ter os modelos, gerados e guardados como o arquivo de contribuição e o modelo de pull request.

A tarefa também fecha as duas pendências deixadas pela revisão da #176 e da #177, que ficam mais arriscadas agora que existe item de pasta: o sincronizador passa a recusar, já na entrega, destinos do GitHub que se sobrepõem, e deixa de gravar ou apagar através de link simbólico que leva para fora da pasta sincronizada, tanto na pasta do GitHub quanto na pasta do Claude.

## Regras

- RN-01: O sincronizador entrega dois modelos de issue na pasta de modelos de issue do GitHub do repositório: um de bug e um de funcionalidade. Fonte: issue #178 e decisão do usuário.
- RN-02: Os modelos são texto em formato markdown, não formulário. Fonte: decisão do usuário.
- RN-03: O modelo de bug traz as seções "O que aconteceu", "Impacto", "Causa provável" e "Sugestão", e o de funcionalidade traz "O que se quer", "Por que" e "Critérios de aceite", cada um nessa ordem, que é a ordem da regra de padrão de issues. Fonte: issue #178 e decisão do usuário.
- RN-04: Cada modelo já vem ligado a uma etiqueta: o de bug à etiqueta `bug` e o de funcionalidade à `enhancement`, como diz a regra de padrão de issues. O modelo também tem nome e descrição curta, que o GitHub mostra na tela de escolha do tipo de issue. Fonte: issue #178 e decisão do usuário.
- RN-05: Os modelos não pedem tamanho nem prioridade, porque isso é do dono do projeto. Fonte: issue #178 e regra de padrão de issues.
- RN-06: A fonte única das seções, da ordem e das etiquetas é a regra de padrão de issues. Se a regra mudar e os modelos não acompanharem, a verificação automática do projeto reprova. Os modelos não copiam as explicações da regra. Fonte: decisão do usuário.
- RN-07: O texto da regra de padrão de issues não muda para servir de modelo. Fonte: decisão do usuário (fora de escopo mudar o texto das regras).
- RN-08: Os modelos ficam em português. Fonte: decisão do usuário.
- RN-09: Os modelos valem para qualquer projeto, de qualquer stack, na sincronização sem perfil, e entram em todos os perfis: `default`, `frontend`, `backend` e `tooling`. Ficam registrados no catálogo e nos perfis como qualquer outro item. Fonte: issue #178 e decisão do usuário.
- RN-10: Só conta como conflito um arquivo no mesmo caminho de um dos dois modelos. Outros arquivos da pasta de modelos de issue (um modelo próprio com outro nome, a configuração da tela de escolha) e da pasta do GitHub não são tocados, não são tratados como conflito e não geram aviso. Fonte: decisão do usuário.
- RN-11: Se o repositório já tem um modelo próprio no mesmo caminho, o sincronizador não o apaga nem sobrescreve: avisa o conflito e só troca o arquivo com a opção de forçar. Fonte: issue #178 e decisão do usuário.
- RN-12: Um modelo entregue e não alterado é atualizado quando o claude-kit muda e removido quando o item sai do catálogo ou deixa de valer para o projeto. Fonte: issue #178 e decisão do usuário.
- RN-13: Um modelo entregue e depois editado pelo usuário é mantido e gera aviso, tanto quando há versão nova quanto quando o item sai do catálogo. Fonte: decisão do usuário.
- RN-14: O sincronizador nunca apaga a pasta do GitHub nem arquivo do usuário. A pasta de modelos de issue só é removida quando o próprio sincronizador a esvaziou ao retirar os modelos dele. Fonte: decisão do usuário (garantia inegociável).
- RN-15: O claude-kit, que sincroniza a si mesmo com o perfil `tooling`, passa a ter os dois modelos gerados e guardados no repositório já nesta tarefa, tratados como gerados: ninguém os edita à mão, e a conferência de sincronia (no CI e no gancho de commit) reprova quando faltam ou estão desatualizados. Só os dois arquivos são tratados como gerados, nunca a pasta inteira. Fonte: decisão do usuário.
- RN-16: Se dois itens do GitHub escolhidos para a sincronização têm destinos que se sobrepõem (o mesmo destino, ou um destino dentro do outro), o sincronizador para com erro antes de gravar qualquer coisa. Fonte: pendência da revisão da #176 e da #177, pedida pelo usuário; comportamento aprovado pelo usuário com esta especificação.
- RN-17: O sincronizador nunca grava nem apaga através de um link simbólico que leva para fora da pasta sincronizada, nem através de link quebrado. Vale para a pasta do GitHub, para a pasta do Claude, para qualquer subpasta do caminho e para o próprio arquivo de destino, e vale mesmo com a opção de forçar. Fonte: pendência da revisão da #176 e da #177, pedida pelo usuário; decisão do usuário: "fora" é fora da pasta em que o sincronizador roda, e com link para fora ele para com erro quando o link é a pasta `.claude` ou o registro e, nos demais casos, pula só os arquivos afetados com aviso e segue.
- RN-18: Link simbólico que leva para dentro da pasta sincronizada continua funcionando como hoje. Fonte: pedido do usuário de não quebrar quem já usa a pasta do Claude ou do GitHub como link para dentro do próprio repositório; decisão do usuário: "dentro" é dentro da pasta em que o sincronizador roda.
- RN-19: O que o sincronizador já entrega (a pasta do Claude, o arquivo de contribuição e o modelo de pull request) continua igual quando não há link simbólico para fora nem sobreposição de destinos. Fonte: garantia inegociável do sincronizador.

## Critérios de aceite

### Modelos de issue

- CA-01: QUANDO o sincronizador roda pela primeira vez em um repositório sem modelos de issue ENTÃO ele DEVE criar os dois modelos na pasta de modelos de issue do GitHub, com conteúdo idêntico aos do claude-kit, listá-los como criados e registrá-los no controle do que instalou. Cobre RN-01, RN-08.
- CA-02: QUANDO o sincronizador roda sem perfil em um projeto sem stack reconhecida ou em um projeto React ENTÃO ele DEVE entregar os dois modelos. Cobre RN-09.
- CA-03: QUANDO o sincronizador roda com qualquer um dos perfis `default`, `frontend`, `backend` ou `tooling` ENTÃO ele DEVE entregar os dois modelos. Cobre RN-09.
- CA-04: QUANDO o modelo de bug é comparado com a regra de padrão de issues ENTÃO ele DEVE ter como títulos de seção exatamente os do bloco de bug da regra, na mesma ordem e sem outra seção, e a comparação DEVE reprovar se a regra ganhar, perder ou reordenar uma seção sem o modelo acompanhar. Cobre RN-03, RN-06, RN-07.
- CA-05: QUANDO o modelo de funcionalidade é comparado com a regra ENTÃO vale o mesmo do CA-04, com o bloco de funcionalidade da regra. Cobre RN-03, RN-06, RN-07.
- CA-06: QUANDO o cabeçalho de cada modelo é lido ENTÃO ele DEVE ter exatamente nome, descrição e etiqueta, com nome e descrição não vazios, a etiqueta do bug DEVE ser a que a regra manda para bug e a da funcionalidade a que a regra manda para funcionalidade, e a comparação DEVE reprovar se a regra trocar a etiqueta sem o modelo acompanhar. Cobre RN-04, RN-06.
- CA-07: QUANDO os modelos são lidos ENTÃO eles NÃO DEVEM pedir tamanho nem prioridade, NÃO DEVEM ter as explicações da regra nem comentários escondidos, e a pasta de origem dos modelos DEVE ter só os dois arquivos. Cobre RN-05, RN-06.
- CA-08: QUANDO o repositório já tem um modelo próprio e diferente no mesmo caminho de um dos modelos ENTÃO o sincronizador NÃO DEVE alterá-lo, DEVE listá-lo como deixado como estava e avisar que há uma versão no claude-kit, e DEVE entregar normalmente o outro modelo. Cobre RN-10, RN-11.
- CA-09: QUANDO o repositório já tem um modelo próprio no mesmo caminho e o sincronizador roda com a opção de forçar ENTÃO ele DEVE substituí-lo, listá-lo como sobrescrito e passar a acompanhá-lo. Cobre RN-11.
- CA-10: QUANDO o repositório já tem no mesmo caminho um modelo idêntico ao do claude-kit ENTÃO o sincronizador DEVE passar a acompanhá-lo sem alterá-lo. Cobre RN-11, RN-12.
- CA-11: QUANDO a pasta de modelos de issue do repositório tem um modelo próprio com outro nome e a configuração da tela de escolha, e a pasta do GitHub tem automações ENTÃO o sincronizador NÃO DEVE alterá-los nem removê-los, com ou sem a opção de forçar, e NÃO DEVE avisar conflito sobre eles. Cobre RN-10, RN-14.
- CA-12: QUANDO os modelos foram entregues, ninguém os alterou e um deles muda no claude-kit ENTÃO o sincronizador DEVE atualizar só esse e listá-lo como atualizado. Cobre RN-12.
- CA-13: QUANDO um modelo foi entregue e depois editado pelo usuário ENTÃO o sincronizador NÃO DEVE alterá-lo e DEVE avisar que ele foi editado, dizendo se há versão nova no claude-kit. Cobre RN-13.
- CA-14: QUANDO o item dos modelos sai do catálogo, nenhum foi alterado e a pasta de modelos não tem outros arquivos ENTÃO o sincronizador DEVE remover os dois modelos e a pasta de modelos que ficou vazia, listar os dois como removidos, e a pasta do GitHub, o arquivo de contribuição e o modelo de pull request DEVEM continuar existindo. Cobre RN-12, RN-14.
- CA-15: QUANDO o item dos modelos sai do catálogo e a pasta de modelos tem um arquivo do usuário ENTÃO o sincronizador DEVE remover só os modelos não alterados, e a pasta e o arquivo do usuário DEVEM continuar existindo. Cobre RN-12, RN-14.
- CA-16: QUANDO o item dos modelos sai do catálogo e um modelo entregue foi editado ENTÃO o sincronizador NÃO DEVE removê-lo e DEVE avisar que o manteve, e a pasta de modelos DEVE continuar existindo. Cobre RN-13, RN-14.
- CA-17: QUANDO o sincronizador roda de novo sem mudança no claude-kit nem no repositório ENTÃO nada DEVE mudar, inclusive na pasta do GitHub. Cobre RN-12.
- CA-18: QUANDO a checagem do catálogo roda sobre o catálogo e os perfis do claude-kit ENTÃO ela DEVE passar, sem aviso novo. Cobre RN-09.
- CA-19: QUANDO a checagem de formato roda com a pasta de origem dos modelos na pasta de modelos do claude-kit ENTÃO ela DEVE aceitá-la, e DEVE reprovar um arquivo dentro dela que não seja de texto em formato markdown, sem deixar de reprovar o que já reprova hoje. Cobre RN-01, RN-02.

### Sincronia do próprio claude-kit

- CA-20: QUANDO o claude-kit sincroniza a si mesmo ENTÃO ele DEVE ganhar os dois modelos, idênticos às fontes e registrados, e os outros arquivos da pasta do GitHub dele DEVEM continuar iguais. Cobre RN-14, RN-15.
- CA-21: QUANDO um modelo gerado do claude-kit falta ou está diferente do que a sincronização produz ENTÃO o teste de sincronia do CI DEVE reprovar, e o gancho de commit DEVE recusar o commit por caminhos que não o inclua atualizado, com a orientação que já dá hoje. Cobre RN-15.
- CA-22: QUANDO um modelo muda no claude-kit e o commit é feito sem caminhos ENTÃO o gancho DEVE regenerar e incluir no commit só os modelos gerados, e nenhum outro arquivo da pasta do GitHub que não seja gerado. Cobre RN-15.
- CA-23: QUANDO o gancho de commit roda em um estado em que os modelos gerados ainda não existem nem estão registrados ENTÃO ele NÃO DEVE falhar por causa disso. Cobre RN-15, RN-19.
- CA-24: QUANDO a lista de arquivos gerados do GitHub no gancho e na conferência de sincronia é comparada com o que o perfil `tooling` entrega na pasta do GitHub ENTÃO as três DEVEM ser iguais, arquivo por arquivo, sem citar a pasta de modelos inteira. Cobre RN-15.

### Destinos que se sobrepõem

- CA-25: QUANDO dois itens do GitHub escolhidos para a sincronização têm um destino dentro do outro (por exemplo a pasta de modelos de issue e um arquivo dentro dela) ENTÃO o sincronizador DEVE parar com erro, dizer quais itens se sobrepõem e que nada foi copiado, e NÃO DEVE criar, alterar nem remover nenhum arquivo, nem o controle do que instalou. Cobre RN-16.
- CA-26: QUANDO dois itens do GitHub escolhidos têm o mesmo destino ENTÃO o sincronizador DEVE parar com erro do mesmo jeito do CA-25. Cobre RN-16.
- CA-27: QUANDO os itens que se sobrepõem estão no catálogo, mas o perfil escolhido usa só um deles ENTÃO o sincronizador DEVE seguir normalmente, e a checagem do catálogo DEVE continuar reprovando a sobreposição como hoje. Cobre RN-16, RN-19.

### Link simbólico

- CA-28: QUANDO o arquivo de destino de um item é um link simbólico quebrado ENTÃO o sincronizador NÃO DEVE criar arquivo nenhum no lugar para onde o link aponta, DEVE listá-lo como deixado como estava com aviso, e DEVE entregar normalmente os outros arquivos. Cobre RN-17.
- CA-29: QUANDO a pasta do GitHub é um link simbólico para uma pasta fora da pasta sincronizada ENTÃO o sincronizador NÃO DEVE criar, alterar nem remover nada na pasta apontada, DEVE listar cada arquivo do GitHub como deixado como estava com aviso, e DEVE entregar normalmente a pasta do Claude. Cobre RN-17, RN-19.
- CA-30: QUANDO uma subpasta do caminho de destino (por exemplo a pasta de modelos de issue, ou a pasta de regras do Claude) ou o próprio arquivo de destino é link simbólico para fora da pasta sincronizada ENTÃO vale o mesmo do CA-29 para os arquivos que passam por ele. Cobre RN-17.
- CA-31: QUANDO um arquivo que saiu do catálogo passa por um link simbólico para fora ENTÃO o sincronizador NÃO DEVE removê-lo e DEVE avisar que não removeu. Cobre RN-17.
- CA-32: QUANDO a pasta do Claude é um link simbólico para fora da pasta sincronizada (ou o controle do que instalou é um link para fora) ENTÃO o sincronizador DEVE parar com erro antes de gravar qualquer coisa, dizer que nada foi copiado e como corrigir, e NÃO DEVE alterar nada na pasta apontada. Cobre RN-17.
- CA-33: QUANDO a configuração do Claude do projeto ou a configuração local passa por um link simbólico para fora ENTÃO o sincronizador NÃO DEVE gravá-la, DEVE avisar, e NÃO DEVE registrar como aplicada nenhuma configuração que deixou de gravar. Cobre RN-17.
- CA-34: QUANDO um arquivo foi barrado por link simbólico e já estava registrado ENTÃO o registro anterior DEVE ser mantido, para que, depois de corrigido o link, a próxima sincronização retome a atualização ou a remoção normalmente. Cobre RN-17, RN-12.
- CA-35: QUANDO o sincronizador roda com a opção de forçar e há link simbólico para fora ENTÃO o comportamento DEVE ser o mesmo dos CA-28 a CA-33: forçar não libera a escrita. Cobre RN-17.
- CA-36: QUANDO a pasta do GitHub, a pasta de modelos ou a pasta do Claude é link simbólico para outra pasta dentro da pasta sincronizada ENTÃO o sincronizador DEVE entregar, atualizar e remover normalmente através dele, e, ao remover os arquivos, NÃO DEVE remover o link nem falhar ao tentar podar a pasta. Cobre RN-18.
- CA-37: QUANDO a própria pasta sincronizada é alcançada por um link simbólico (como a pasta temporária do macOS) ENTÃO o sincronizador DEVE funcionar como hoje. Cobre RN-18, RN-19.
- CA-38: QUANDO o sistema não permite criar link simbólico (por exemplo Windows sem permissão) ENTÃO os testes de link DEVEM ser pulados com o motivo, sem falhar a suíte. Cobre RN-17.

### O que já existia

- CA-39: QUANDO o sincronizador roda depois da mudança, sem link simbólico para fora nem sobreposição ENTÃO o que ele entrega na pasta do Claude, o arquivo de contribuição e o modelo de pull request DEVEM continuar iguais, e a suíte existente DEVE continuar passando, salvo os testes que conferem a lista de gerados do próprio claude-kit, que mudam de propósito. Cobre RN-19.

## Critérios de sucesso

- Em um repositório novo, uma única sincronização cria os dois modelos, e a próxima issue aberta à mão no GitHub oferece "Bug" e "Funcionalidade", cada uma com as seções do time e a etiqueta certa.
- Se a regra de padrão de issues mudar as seções, a ordem ou as etiquetas e ninguém atualizar os modelos, o CI do claude-kit reprova.
- Nenhum arquivo do usuário é apagado ou sobrescrito sem a opção de forçar, e nenhum arquivo fora da pasta sincronizada é gravado nem apagado, nem com a opção de forçar, o que os testes de arquivo novo, editado, próprio do usuário, retirado do catálogo e de link simbólico comprovam.
- Um catálogo com destinos que se sobrepõem não grava nada em nenhum repositório.
- O próprio claude-kit passa a oferecer os modelos nas issues, sempre em dia com a regra, garantido pelo CI e pelo gancho de commit.
- `npm run lint` e `npm test` passam no CI.

## Fora do escopo

- Mudar o texto de qualquer regra, inclusive a de padrão de issues: decisão do usuário.
- Versão em inglês dos modelos: decisão do usuário.
- Outros arquivos do GitHub, como a configuração da tela de escolha de modelos e o dono de código: decisão do usuário.
- Criar as etiquetas `bug` e `enhancement` nos repositórios: decisão do usuário e regra de padrão de issues ("não crie etiqueta nova"). Se o repositório não tiver a etiqueta, o GitHub abre a issue sem ela.
- Modelos em formulário: decisão do usuário (texto em markdown).
- Passar a ignorar maiúsculas e minúsculas na checagem de destinos repetidos ou sobrepostos: mudaria o comportamento da checagem do catálogo, que ninguém pediu. Decisão do usuário: fica fora desta tarefa.
- Proteger contra link simbólico a gravação na pasta interna do git (a lista local de arquivos ignorados): não é conteúdo entregue pelo catálogo e a pasta é do próprio git.
- Um arquivo comum do usuário no lugar de uma pasta de destino (por exemplo um arquivo com o nome da pasta de modelos): hoje o sincronizador falha sem apagar nada, e isso vale para qualquer grupo. Não pedido.

## Desenho

### Fonte dos modelos (opção A da #177, como pasta)

- Os dois modelos ficam em uma pasta própria dentro de `templates/`: `templates/issue/bug.md` e `templates/issue/feature.md` (nomes de arquivo em inglês, como no resto do kit). A pasta é a fonte de um único item de pasta. `templates/` já é publicada no pacote e já é citada como fonte sincronizada no gancho, no `CLAUDE.md` e no `agents/sdd.md`, então nada disso muda.
- Nada fora de `syncFiles` lê `templates/` inteira (só `applySettings`, pelos nomes do grupo `settings`), então a subpasta não afeta a configuração do Claude.
- A checagem de formato (`lint/content.js`) hoje reprova qualquer entrada de `templates/` que não termine em `.json` ou `.md`, e uma subpasta cai nessa mensagem. Ela passa a aceitar subpasta e conferir, dentro dela, que todo arquivo é `.md`.

### Conteúdo

Cabeçalho só com `name`, `about` e `labels` (o GitHub esconde da tela de escolha o modelo sem `name` ou `about`), sem `title`, sem `assignees`, sem comentário escondido e sem as explicações da regra:

```markdown
---
name: Bug
about: Algo não funciona como deveria.
labels: bug
---

## O que aconteceu

## Impacto

## Causa provável

## Sugestão
```

```markdown
---
name: Funcionalidade
about: Pedir algo novo ou uma melhoria.
labels: enhancement
---

## O que se quer

## Por que

## Critérios de aceite
```

Os textos de `name` e `about` foram aprovados pelo usuário.

### Catálogo e perfis

```json
"issue-templates": {
  "path": "templates/issue",
  "target": ".github/ISSUE_TEMPLATE",
  "applies": ["all"],
  "description": "Modelos de issue do GitHub, de bug e de funcionalidade, com as seções e as etiquetas do padrão de issues."
}
```

- Os quatro perfis passam a ter `"github": ["contributing", "pull-request-template", "issue-templates"]`.
- `desiredFiles` já entrega item de pasta arquivo por arquivo (`listFiles` e `destinationOf`), e `pruneEmptyDirs` já para na `.github`. A entrega dos modelos não muda o mecanismo; só as duas proteções abaixo mexem no sincronizador.

### Teste de conformidade com a regra

- Lê a regra real `rules/issue-standard.md`, pega a seção "## Corpo" e, nela, o bloco cercado por três crases que vem logo depois da linha que começa com "Issue de bug" e o que vem depois da linha que começa com "Issue de funcionalidade". A associação é pela frase, não pela posição.
- As etiquetas saem da frase "use `X` para bug e `Y` para funcionalidade" da seção "## Etiquetas e tamanho". Se a frase sumir ou mudar de forma, o teste reprova, o que obriga a revisar os modelos.
- Os títulos de nível 1 e 2 de cada modelo têm de ser exatamente os do bloco correspondente, na mesma ordem.
- O cabeçalho de cada modelo é lido sem biblioteca (linhas `chave: valor` entre os dois `---`) e tem de ter exatamente `name`, `about` e `labels`, com `name` e `about` não vazios e `labels` igual à etiqueta tirada da regra.
- Nenhum modelo pode ter `<!--`, as palavras "tamanho", "prioridade", "size" ou "priority", nem frases explicativas da regra. A pasta-fonte tem exatamente `bug.md` e `feature.md`.
- A função de comparação recebe o texto da regra e dos modelos, para os testes de reprovação usarem uma cópia alterada da regra (seção a mais, a menos, fora de ordem, etiqueta trocada) sem mexer na regra real. Nada é fixado no teste.

### Barrar destinos que se sobrepõem na entrega

- Hoje `desiredFiles` só confere, item por item, que o destino fica dentro de `.github/`. A sobreposição só é barrada no `--check`. Sem ela, o mapa de desejados junta destinos repetidos sem avisar (o último item vence), e um item de arquivo dentro de um item de pasta faz um sobrescrever o outro.
- `desiredFiles` passa a rodar `githubTargetErrors` sobre os itens do grupo `github` escolhidos (perfil ou detecção), antes de montar o mapa. Havendo erro, imprime cada um no formato que o `--check` já usa e sai com código 1, pelo mesmo caminho da saída que já existe para destino fora de `.github/`. Como `syncFiles` chama `desiredFiles` antes de gravar, nada é criado, alterado nem removido, nem o registro.
- Mensagem, depois das linhas de erro: "Os destinos do GitHub no catálogo se sobrepõem; nada foi copiado. Rode ai-sync --check para ver os problemas."
- Só os itens escolhidos contam (CA-27): um item com problema que o perfil não usa não trava a sincronização, e o `--check` continua barrando o catálogo publicado.
- A comparação segue diferenciando maiúsculas, como hoje, por decisão do usuário (ver Fora do escopo).

### Não gravar através de link simbólico para fora

- "Pasta sincronizada" é a pasta que o sincronizador recebe. A conferência compara caminhos reais (`fs.realpathSync`) dos dois lados, então a pasta temporária do macOS, que fica sob um link, e quem passa a pasta por um link continuam funcionando (CA-37).
- Uma função nova, por exemplo `linkOutsideReason(rel)`, percorre o caminho relativo segmento por segmento, da pasta sincronizada até o arquivo, com `fs.lstatSync` (sem seguir link). Para no primeiro segmento que não existe (o resto será criado como pasta comum). Se um segmento é link: link quebrado é recusado; link cujo caminho real fica fora do caminho real da pasta sincronizada é recusado; link para dentro é aceito e a busca segue. Segue a forma de `statWithoutFollowing` de `.github/issue-agent/apply-claude-guide.js` e o vocabulário "pasta comum" das mensagens dele, copiando o padrão sem importar o arquivo, que não vai no pacote publicado.
- Onde ela vale:
  - antes de tudo, para `.claude` e `.claude/claude-kit.lock.json`: se recusado, o sincronizador para com erro e não grava nada (CA-32). Mensagem: "A pasta .claude (ou o registro .claude/claude-kit.lock.json) é um link simbólico que leva para fora desta pasta ou está quebrado; o claude-kit não grava através dele. Troque-o por uma pasta comum, ou por um link para dentro desta pasta, e rode de novo. Nada foi copiado.";
  - em `syncFiles`, para cada arquivo desejado, antes de criar, adotar, atualizar ou sobrescrever, inclusive com `--force`: se recusado, vai para "Deixados como estavam", com o aviso "`<arquivo>`: o caminho passa por um link simbólico que leva para fora desta pasta ou está quebrado; não mexi nele.", e o registro anterior, se havia, é mantido (CA-34);
  - em `syncFiles`, para cada arquivo que saiu do catálogo, antes de remover: se recusado, fica, com o aviso "`<arquivo>`: saiu do claude-kit, mas o caminho passa por um link simbólico que leva para fora desta pasta ou está quebrado; não removi.", e o registro é mantido;
  - em `applySettings`, para `.claude/settings.json`, e em `allowWorktrees` e `setTeams`, para `.claude/settings.local.json`: se recusado, não grava e avisa no mesmo tom; as chaves que deixaram de ser gravadas não entram em `settings.applied` (CA-33).
- `pruneEmptyDirs` passa a parar ao encontrar uma pasta que é link (para dentro, já que para fora nem chega a remover): nunca remove o link e nunca chama `rmdirSync` nele, o que hoje quebra com erro de "não é uma pasta" (CA-36).
- Arquivo de destino que é link para dentro continua tratado como hoje: o conteúdo é lido através dele, a adoção, a atualização e o `--force` gravam no arquivo apontado, e a remoção apaga só o link.
- Testes de link: um auxiliar tenta criar um link em pasta temporária uma vez; se o sistema recusar (`EPERM` ou `EACCES`, comum no Windows sem permissão), os testes de link usam a opção `skip` do `node --test` com o motivo "o sistema não permite criar link simbólico" (CA-38). O CI roda em Linux, onde eles rodam.

### Sincronia do próprio claude-kit

- O `npm run sync` passa a gerar `.github/ISSUE_TEMPLATE/bug.md` e `.github/ISSUE_TEMPLATE/feature.md`, e o registro ganha as duas chaves. Tudo commitado.
- `GENERATED_PATHS` em `.githooks/check-sync.js` e o laço de existência do `.githooks/pre-commit` (que já trata `.github/CONTRIBUTING.md` e `.github/pull_request_template.md`) ganham os dois arquivos, nunca a pasta: com a pasta, um modelo ou um `config.yml` que o mantenedor pusesse ali seria tratado como gerado e recusado.
- Consequência aceita: renomear ou acrescentar um modelo na fonte pede atualizar as duas listas. Um teste novo (CA-24) lê o catálogo e o perfil `tooling`, lista os destinos do grupo `github` arquivo por arquivo e compara com as duas listas, então esquecer reprova o CI.
- `generatedPaths` em `tests/self-sync.test.js` espelha `GENERATED_PATHS`. `copiedPaths` só ganha os dois arquivos na tarefa que registra o item (lição da #176). `removeGithubItems` passa a remover com `recursive` para aceitar o item de pasta, e `makeHookedRepo` ganha a opção de montar o repositório de teste sem os modelos.
- O teste estático "o hook e a conferência de sincronia tratam só os arquivos gerados do GitHub" e o teste que restringe quais arquivos de `.github` entram no commit mudam de propósito (RN-15), não para passar.

### Contratos entre as partes

- Catálogo → sincronizador: `catalog.github["issue-templates"] = { path: "templates/issue", target: ".github/ISSUE_TEMPLATE", applies: ["all"], description }`.
- Sincronizador → registro: chaves `.github/ISSUE_TEMPLATE/bug.md` e `.github/ISSUE_TEMPLATE/feature.md`.
- Gancho e conferência de sincronia: os mesmos dois caminhos, por arquivo.

## Plano de execução

Um único dev (Dev Backend). Fontes do conteúdo sincronizado nesta tarefa: `templates/` (T6) e `catalog.json` e `profiles/` (T7), em ordem fixa de commit: a T7 só começa depois do commit da T6. A T4 e a T5 mexem no sincronizador, que o gancho de commit (`npm run sync`), os testes de sincronia (que copiam a pasta `bin`) e o `--check` rodam a partir da pasta de trabalho: uma edição pela metade nele faria falhar os commits e os gates das outras tarefas. Por isso a T4 e a T5 ficam em fases sozinhas, sem `[P]`, e a T5 só começa depois do commit da T4. A T1, a T2 e a T3 não mexem em fonte sincronizada, no sincronizador nem nos mesmos arquivos entre si.

- Fase 1 (paralelo): T1 [P], T2 [P], T3 [P]
- Fase 2 (sequencial): T4
- Fase 3 (sequencial): T5
- Fase 4 (sequencial): T6
- Fase 5 (sequencial): T7
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint` (oxlint e checagem de formato do conteúdo), `npm test` (suíte completa), `node bin/ai-sync.js --check`, `npm pack --dry-run` e `npm run sync` seguido de `git status --short` sem mudança.
- Ao fim da fase 3, também a conferência à mão de link simbólico:
  `T=$(mktemp -d) && F=$(mktemp -d) && ln -s "$F" "$T/.github" && node bin/ai-sync.js "$T"; ls -A "$F"; rm -rf "$T" "$F"` (a pasta apontada continua vazia e a saída avisa os arquivos do GitHub deixados como estavam).
- Ao fim da fase 5, também:
  - `diff .github/ISSUE_TEMPLATE/bug.md templates/issue/bug.md` e `diff .github/ISSUE_TEMPLATE/feature.md templates/issue/feature.md` sem diferença;
  - `git diff 688a9d2 --stat -- .github` mostrando só os dois modelos (a branch parte da #177, ainda não mesclada);
  - a sincronização em pasta temporária com arquivos do usuário na pasta do GitHub:
  `T=$(mktemp -d) && mkdir -p "$T/.github/workflows" "$T/.github/ISSUE_TEMPLATE" && echo x > "$T/.github/workflows/ci.yml" && echo y > "$T/.github/ISSUE_TEMPLATE/config.yml" && echo z > "$T/.github/ISSUE_TEMPLATE/meu-modelo.md" && node bin/ai-sync.js "$T" && ls -R "$T/.github" && diff "$T/.github/ISSUE_TEMPLATE/bug.md" templates/issue/bug.md && diff "$T/.github/ISSUE_TEMPLATE/feature.md" templates/issue/feature.md && cat "$T/.github/workflows/ci.yml" "$T/.github/ISSUE_TEMPLATE/config.yml" "$T/.github/ISSUE_TEMPLATE/meu-modelo.md"; rm -rf "$T"` (os três arquivos do usuário continuam com `x`, `y` e `z`).
- O projeto não tem typecheck, build nem formatador (JavaScript sem compilação): o gate é testes, lint, a checagem do catálogo e a sincronização sem mudança.

## Tarefas

### T1 [P] Aceitar a pasta de modelos de issue na checagem de formato

- O quê: a checagem de formato aceita uma subpasta em `templates/` cujos arquivos são todos `.md`, e reprova arquivo de outro tipo dentro dela.
- Onde: `lint/content.js` (laço de `templates/` em `lintContent`) e `tests/content.test.js`.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `lintContent`, `contentDirs` e o fixture de `tests/content.test.js`.
- Atende: RN-01, RN-02; CA-19.
- Pronto quando: `templates/issue/bug.md` no fixture passa; `templates/issue/notas.txt` é reprovado com mensagem que cita o arquivo; `templates/settings.txt` continua reprovado com a mensagem atual; os `.json` e o `.md` soltos continuam passando.
- Teste: unitário com `node --test`. Deve falhar primeiro "pasta com modelos .md em templates é aceita" (hoje cai em "modelo deve ser um arquivo .json").
- Gate: `node --test tests/content.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 2cfb9c6; a checagem de formato aceita a pasta de modelos de issue em templates/; vermelho: "pasta com modelos .md em templates é aceita" falhou com "templates/issue: modelo deve ser um arquivo .json", e "arquivo que não é markdown dentro da pasta de modelos é reprovado citando o arquivo"; gate da fase 1: 887 testes passando e 0 falhando, lint e --check ok)

### T2 [P] Tratar os modelos de issue como gerados no gancho de commit

- O quê: o gancho de commit e a conferência de sincronia passam a tratar `.github/ISSUE_TEMPLATE/bug.md` e `.github/ISSUE_TEMPLATE/feature.md` como gerados, arquivo por arquivo, sem falhar enquanto eles não existem.
- Onde: `.githooks/pre-commit` (laço de existência), `.githooks/check-sync.js` (`GENERATED_PATHS`) e `tests/self-sync.test.js` (`generatedPaths`, o teste estático, `removeGithubItems` com remoção recursiva, opção de `makeHookedRepo` sem os modelos e o teste do CA-23). `copiedPaths` fica para a T7.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: o laço de existência atual do gancho, `readGenerated` e `listFiles` do `check-sync.js`, `makeHookedRepo` e `removeGithubItems`.
- Atende: RN-15, RN-19; CA-21 (parte do gancho), CA-23, CA-39.
- Pronto quando: as duas listas citam os dois arquivos e nunca `.github/ISSUE_TEMPLATE` sozinha; o teste estático confere os quatro arquivos gerados do GitHub e que a pasta de modelos não aparece sozinha; um commit sem caminhos no repositório de teste sem os modelos, sem o item e sem o nome nos perfis passa e leva só o arquivo alterado; os demais testes de `tests/self-sync.test.js` continuam passando.
- Teste: integração com `node --test`. Deve falhar primeiro "o hook e a conferência de sincronia tratam só os arquivos gerados do GitHub" (com os dois caminhos novos), seguido de "commit sem caminhos passa quando os modelos de issue não existem nem estão no catálogo".
- Gate: `node --test tests/self-sync.test.js` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit a8f7583; o gancho e a conferência de sincronia tratam os modelos de issue como gerados; vermelho: "o hook e a conferência de sincronia tratam só os arquivos gerados do GitHub", ampliado com bug.md e feature.md, falhou com AssertionError; o teste novo de commit sem os modelos falha com `git add` fixo e passa com o gancho real; o auxiliar de teste aceita item de pasta; gate da fase 1: 887 testes passando e 0 falhando, lint e --check ok)

### T3 [P] Documentar os modelos, as proteções e criar a nota de mudança

- O quê: o README diz que o sincronizador entrega os dois modelos de issue, onde, como trata conflito e arquivos do usuário na mesma pasta, e que ele recusa destinos sobrepostos e não grava através de link simbólico para fora da pasta; o `CLAUDE.md` passa a dizer que `templates/` guarda os modelos de issue e que os dois arquivos gerados do GitHub deste repositório são gerados; a nota de mudança é minor.
- Onde: `README.md` (parágrafo do arquivo de contribuição e do modelo de pull request), `.claude/CLAUDE.md` (linhas de `templates/`, `catalog.json` e `bin/ai-sync.js` na tabela de estrutura e a regra que lista os gerados) e uma nota nova em `.changeset/` com nome único (por exemplo `modelos-de-issue.md`), com `"@felipe-sant/claude-kit": minor` e corpo de uma ou duas linhas em português simples.
- Dev: Dev Backend
- Depende de: nada (o contrato está fixado no Desenho)
- Reaproveita: o texto atual do README e do `CLAUDE.md`.
- Atende: RN-01, RN-10, RN-11, RN-15 a RN-18; Critérios de sucesso.
- Pronto quando: o README cita os modelos, o caminho, o conflito só no mesmo caminho, a recusa de destinos sobrepostos e de link para fora; o `CLAUDE.md` trata os dois arquivos como gerados; a nota passa no teste de contrato das notas.
- Teste: nenhum novo (só texto). Valem os testes de contrato existentes.
- Gate: `node --test tests/package-contract.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 49226c1; README, CLAUDE.md e nota de mudança minor; gate da fase 1: 887 testes passando e 0 falhando, lint e --check ok)

### T4 Barrar na entrega destinos do GitHub que se sobrepõem

- O quê: o sincronizador para com erro, antes de gravar qualquer coisa, quando os itens do GitHub escolhidos têm destino repetido ou um dentro do outro.
- Onde: `bin/ai-sync.js` (`desiredFiles`, reaproveitando `githubTargetErrors` sobre os itens escolhidos no lugar da checagem por item) e `tests/github-files.test.js`.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `githubTargetErrors`, a saída com erro que já existe em `desiredFiles`, `h.makeCore`, `h.makeTarget`, `h.run` e `h.snapshot`.
- Atende: RN-16, RN-19; CA-25, CA-26, CA-27, CA-39.
- Pronto quando: os testes provam que um item de pasta com destino `.github/ISSUE_TEMPLATE` e um item de arquivo com destino `.github/ISSUE_TEMPLATE/bug.md`, ambos escolhidos, fazem a sincronização sair com código 1, citar os dois itens e "nada foi copiado", sem criar nem alterar nada (fotografia da pasta igual antes e depois, inclusive com registro anterior e arquivos já entregues); que dois itens com o mesmo destino têm o mesmo resultado; que, com um perfil que escolhe só um dos dois, a sincronização passa; que destino fora de `.github/` continua recusado com a mensagem atual; e que os testes atuais continuam passando.
- Teste: integração com `node --test`. Deve falhar primeiro "itens do GitHub com um destino dentro do outro param a sincronização sem copiar nada" (hoje a sincronização passa e um arquivo sobrescreve o outro).
- Gate: `node --test tests/github-files.test.js tests/ai-sync.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 7a7bb54; a entrega barra destinos do GitHub que se sobrepõem ou são iguais: imprime os erros e "Os destinos do GitHub no catálogo se sobrepõem; nada foi copiado..." e sai com 1 antes de gravar; perfil que escolhe só um item passa; vermelhos: "itens do GitHub com um destino dentro do outro param a sincronização sem copiar nada", "itens do GitHub com o mesmo destino param..." e "a sobreposição não mexe em arquivos já entregues nem no registro anterior", que saíam com 0 e sobrescreviam; gate da fase 2: 891 testes passando e 0 falhando, lint, --check, sync sem mudança e npm pack ok)

### T5 Não gravar nem apagar através de link simbólico para fora

- O quê: o sincronizador confere cada caminho que vai gravar ou apagar (arquivos do catálogo, registro, configuração do Claude e configuração local) e recusa os que passam por link simbólico para fora da pasta sincronizada ou quebrado, como descrito no Desenho; e a poda de pastas vazias nunca remove um link.
- Onde: `bin/ai-sync.js` (função nova de conferência de caminho, `syncFiles`, `pruneEmptyDirs`, `applySettings`, `allowWorktrees`, `setTeams` e a conferência inicial de `.claude`) e um arquivo de teste novo, `tests/symlinks.test.js`.
- Dev: Dev Backend
- Depende de: T4 (mesmo arquivo, commit em ordem)
- Reaproveita: a forma de `statWithoutFollowing` e o vocabulário "pasta comum" de `.github/issue-agent/apply-claude-guide.js`, só copiando o padrão e nunca importando o arquivo (a pasta `.github` não vai no pacote publicado e o import quebraria o sincronizador instalado), o padrão de teste de link de `tests/issue-claude-agent-apply-claude-guide.test.js`, `report.kept` e `report.warnings`, `h.makeCore`, `h.makeTarget`, `h.run` e `h.snapshot`.
- Atende: RN-17, RN-18, RN-19; CA-28 a CA-39.
- Pronto quando: os testes provam, com pastas temporárias e sem tocar em nada fora delas: destino que é link quebrado não cria arquivo no lugar apontado e é deixado com aviso, enquanto os outros arquivos são entregues; `.github` como link para fora deixa a pasta apontada intacta, avisa cada arquivo do GitHub e entrega a pasta do Claude; o mesmo com a pasta de modelos de issue e com uma subpasta do Claude como link para fora, e com o arquivo de destino como link para fora; arquivo retirado do catálogo atrás de link para fora não é removido e avisa; `.claude` como link para fora e o registro como link para fora param com erro, sem gravar nada na pasta apontada; `.claude/settings.json` e `.claude/settings.local.json` como link para fora não são gravados, avisam e nada novo entra em `settings.applied`; com `--force`, tudo isso igual; registro anterior mantido para arquivo barrado, e, depois de trocar o link por pasta comum, a sincronização seguinte atualiza ou remove normalmente; `.github`, a pasta de modelos e `.claude` como link para dentro da pasta sincronizada funcionam, e retirar o item remove os arquivos sem remover o link nem falhar; pasta sincronizada passada por um link funciona; todos os testes pulam com motivo onde o sistema não deixa criar link; e a suíte atual continua passando.
- Teste: integração com `node --test`. Deve falhar primeiro "destino que é link simbólico quebrado não cria arquivo fora da pasta" (hoje o arquivo é criado onde o link aponta), seguido de "pasta .github como link para fora não recebe nada" (hoje a criação de pastas grava através dela) e "retirar o item com a pasta de modelos como link para dentro não remove o link nem falha" (hoje a poda falha).
- Gate: `node --test tests/symlinks.test.js tests/github-files.test.js tests/ai-sync.test.js tests/settings.test.js tests/teams-flag.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit e2a9091; o sincronizador não grava nem apaga através de link simbólico para fora da pasta sincronizada ou quebrado: 14 testes novos em tests/symlinks.test.js, 13 vermelhos em worktree isolada, por exemplo "pasta .github como link para fora não recebe nada..." falhou com a pasta apontada recebendo CONTRIBUTING.md e ISSUE_TEMPLATE/bug.md; .claude ou registro fora dá erro e nada é copiado; arquivo barrado vai para "Deixados como estavam" com aviso; item que sai do catálogo atrás de link para fora não é removido, gera aviso e mantém o registro; settings.json fora não é gravado; --force não libera; link para dentro e pasta alcançada por link funcionam; gate da fase 3: 905 testes passando e 0 falhando, lint, --check, sync sem mudança e npm pack ok)

### T6 Criar os modelos de issue e provar que eles seguem a regra

- O quê: os dois arquivos-fonte dos modelos são criados com o conteúdo do Desenho, e um teste prova, lendo a regra real, que seções, ordem e etiquetas vêm da regra de padrão de issues.
- Onde: `templates/issue/bug.md`, `templates/issue/feature.md` e um arquivo de teste novo, `tests/issue-templates.test.js`.
- Dev: Dev Backend
- Depende de: T1 (a checagem de formato precisa aceitar a pasta) e T5 (fase anterior; o commit da fonte em `templates/` passa pelo gancho, que roda o sincronizador)
- Reaproveita: `h.repoRoot` e `h.read` de `tests/helpers.js` e o desenho de `tests/pull-request-template.test.js`.
- Atende: RN-02 a RN-08; CA-04 a CA-07.
- Pronto quando: os testes provam, com a regra real, que os títulos de cada modelo são exatamente os do bloco correspondente e na mesma ordem; que o cabeçalho tem só `name`, `about` e `labels`, com nome e descrição não vazios e a etiqueta da regra; que não há comentário escondido, pedido de tamanho ou prioridade, nem frase explicativa da regra; que a pasta-fonte tem só os dois arquivos; e que a comparação reprova cópias da regra com seção a mais, a menos, fora de ordem e etiqueta trocada. A regra não muda.
- Teste: unitário com `node --test`. Deve falhar primeiro "o modelo de bug tem as seções da regra na mesma ordem" (o arquivo ainda não existe).
- Gate: `node --test tests/issue-templates.test.js tests/content.test.js`, `npm run lint` e `node bin/ai-sync.js --check` (sem aviso novo).
- Modelo: padrao
- Status: feita (commit 0bef356; modelos templates/issue/bug.md e feature.md e teste de conformidade; vermelho: 8 testes de tests/issue-templates.test.js falharam com ENOENT, o primeiro "o modelo de bug tem as seções da regra na mesma ordem"; a conformidade lê a regra real e o cabeçalho só tem name, about e labels, sem tamanho, prioridade nem comentário; 3 testes de reprovação com regra alterada; gate final: 936 testes passando e 0 falhando, lint, --check, npm pack e sync sem mudança ok)

### T7 Registrar os modelos no catálogo e nos perfis

- O quê: o catálogo ganha o item `github.issue-templates` com destino `.github/ISSUE_TEMPLATE`, os quatro perfis passam a listá-lo, e o claude-kit commita os dois modelos gerados.
- Onde: `catalog.json`, `profiles/default.json`, `profiles/frontend.json`, `profiles/backend.json`, `profiles/tooling.json`. Testes em `tests/issue-templates.test.js` e em `tests/self-sync.test.js` (`copiedPaths` ganha os dois arquivos, o teste do CA-24 que compara as listas com o que o perfil `tooling` entrega, os testes de ponta a ponta do gancho e o ajuste do teste que restringe os arquivos de `.github` no commit). Gerados: `.github/ISSUE_TEMPLATE/bug.md`, `.github/ISSUE_TEMPLATE/feature.md` e `.claude/claude-kit.lock.json`, regenerados com `npm run sync`.
- Dev: Dev Backend
- Depende de: T2, T6 (a T7 só começa depois do commit da T6, porque as duas mexem em fonte sincronizada)
- Reaproveita: o registro de itens no catálogo e nos perfis, `h.makeTarget`, `h.run`, `h.removeItem`, `makeHookedRepo` e os testes do modelo de pull request como modelo, incluindo a cópia temporária do claude-kit real para retirar o item.
- Atende: RN-01, RN-09 a RN-15, RN-19; CA-01 a CA-03, CA-08 a CA-18, CA-20 a CA-22, CA-24.
- Pronto quando: os testes provam, com o claude-kit real, que o item aponta para `templates/issue` com destino `.github/ISSUE_TEMPLATE` e `applies` `["all"]`; que a sincronização sem perfil, sem stack e com React entrega os dois modelos idênticos às fontes; que os quatro perfis entregam; e, com a cópia temporária do claude-kit: modelos novos criados e registrados; modelo próprio no mesmo caminho mantido com aviso e o outro entregue; `--force` sobrescreve; modelo idêntico adotado; só o modelo alterado na fonte é atualizado; modelo editado mantido com aviso de versão nova; item retirado e intocado removido junto com a pasta de modelos vazia, com `.github`, o arquivo de contribuição e o modelo de pull request preservados; item retirado com `config.yml` do usuário na pasta preserva a pasta e o arquivo; item retirado e editado mantido com aviso; modelo próprio com outro nome, `config.yml` e automações intocados e sem aviso, com e sem `--force`; segunda execução sem mudanças. Também: `node bin/ai-sync.js --check` passa; as listas do gancho e da conferência batem com o que o perfil `tooling` entrega no GitHub; o teste de sincronia reprova quando um modelo do repositório falta ou difere; no repositório de teste do gancho, mudar um modelo e commitar sem caminhos leva só os modelos gerados e nenhum outro arquivo não gerado de `.github`, e o commit por caminhos sem o modelo atualizado é recusado. O commit leva as fontes, os testes, os dois modelos gerados e o registro, e nenhum outro arquivo de `.github/`.
- Teste: integração com `node --test`. Deve falhar primeiro "a sincronização sem perfil entrega os modelos de issue iguais às fontes", seguido de "o perfil tooling entrega os modelos de issue" e "item dos modelos retirado do catálogo e intocado é removido sem tirar a pasta do GitHub".
- Gate: `node --test tests/issue-templates.test.js tests/self-sync.test.js tests/github-files.test.js tests/pull-request-template.test.js tests/contributing.test.js`, `npm run lint`, `node bin/ai-sync.js --check`, e `npm run sync` sem deixar mudança em `git status --short` depois do commit.
- Modelo: padrao
- Status: feita (commit 8c42a59; item github.issue-templates no catálogo e nos perfis, os dois modelos gerados e commitados; vermelho: 15 testes falharam, por exemplo "a sincronização sem perfil entrega os modelos de issue iguais às fontes", "o perfil tooling entrega os modelos de issue" e "item dos modelos retirado do catálogo e intocado é removido sem tirar a pasta do GitHub"; mais um teste que compara as listas do gancho, do check-sync e do generatedPaths com o que o tooling entrega, e o teste de ponta a ponta do gancho; gate final: 936 testes passando e 0 falhando, lint, --check, npm pack e sync sem mudança ok, os dois modelos iguais às fontes, só os 2 modelos novos em .github, pasta temporária preservou ci.yml, config.yml e meu-modelo.md do usuário; não testado: Windows e macOS (os testes de link pulam sem permissão), caixa de letras (fora da tarefa), fluxo real em outros repositórios e .claude/team-memory como link (não coberto pela guarda))

## Pendências não bloqueantes

Apontadas pelo reviewer na aprovação, sem bloquear a entrega:

- Pendente: a mensagem "se sobrepõem; nada foi copiado" também aparece quando o destino de um item está fora da pasta do GitHub, sem sobreposição. Trocar por uma frase neutra.
- Pendente: o aviso de link simbólico na configuração local sai depois do relatório, fora da lista de avisos.
- Fora desta tarefa: a janela entre conferir o caminho e gravar o arquivo (TOCTOU), o comportamento no Windows e no macOS, e destinos que só diferem em maiúsculas e minúsculas.
- Falha antiga, fora do escopo e já presente na main, que vai virar issue própria: a remoção de arquivos do registro anterior não confere o caminho que vem do registro.

## Dúvidas

### Product-owner

Nenhuma.

### Usuário

- Resolvida: texto do nome e da descrição dos modelos na tela de escolha do GitHub. O usuário aprovou o padrão: "Bug" com "Algo não funciona como deveria." e "Funcionalidade" com "Pedir algo novo ou uma melhoria.".
- Resolvida: o que conta como "fora" para o link simbólico. Decisão do usuário: fora da pasta em que o sincronizador roda (a pasta passada a ele). Efeito: quem tem a pasta `.claude` como link para fora dessa pasta passa a receber erro e nada é copiado, por exemplo um pacote de monorepo ligado ao `.claude` da raiz, ou um gerenciador de configurações pessoais que liga o `.claude` a outra pasta. Para esse caso, a saída é rodar o sincronizador na pasta para onde o link aponta. A alternativa, aceitar links para qualquer lugar dentro do mesmo repositório git, cobre o monorepo, mas faz duas sincronizações dividirem o mesmo registro e uma pode remover o que a outra entregou.
- Resolvida: comportamento para link para fora. Decisão do usuário: parar com erro quando é a pasta `.claude` ou o registro (sem eles nada pode ser acompanhado com segurança) e, nos demais casos, pular só os arquivos afetados com aviso e seguir com o resto.
- Passar a tratar como iguais destinos que só diferem em maiúsculas e minúsculas (no macOS e no Windows eles são o mesmo arquivo), tanto na checagem do catálogo quanto na entrega. Resolvida: decisão do usuário de não fazer nesta tarefa, porque muda o comportamento da checagem e nenhum item atual tem esse problema.
