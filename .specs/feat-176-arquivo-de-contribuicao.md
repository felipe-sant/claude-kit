# Levar o arquivo de contribuição com o padrão de commit para os repositórios pelo sincronizador

> Status: implementada (reviewer aprovou na re-revisão, no commit 0e4bf19, sem achado bloqueante em aberto)
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/176-arquivo-de-contribuicao
> Criada em: 2026-11-28

## Objetivo

Hoje o padrão de branches e commits do time chega aos repositórios só como regra interna dos agentes, dentro da pasta do Claude. Quem contribui sem usar o Claude não vê esse padrão em lugar nenhum. Esta tarefa faz o sincronizador levar também um arquivo de contribuição para a pasta de configuração do GitHub de cada repositório. O GitHub mostra esse arquivo a quem abre uma issue ou um pull request. O conteúdo vem da mesma fonte da regra de commit, então os dois nunca ficam diferentes.

É o primeiro item entregue fora da pasta do Claude. Por isso o jeito de entregar fica genérico: o catálogo passa a dizer para onde vai cada item desse tipo. As próximas entregas (o modelo de pull request da issue #177 e os modelos de issue da #178) reaproveitam esse caminho sem mudar o sincronizador de novo.

Como o claude-kit sincroniza a si mesmo, ele também passa a ter o arquivo de contribuição, gerado e guardado junto com o resto do que o sincronizador gera para ele, e a conferência de que o gerado está em dia passa a valer também para esse arquivo.

## Regras

- RN-01: O sincronizador entrega um arquivo de contribuição, com o nome que o GitHub reconhece, na pasta de configuração do GitHub do repositório. Fonte: issue #176 e decisão do usuário.
- RN-02: Tudo o que o sincronizador entrega para o GitHub fica dentro da pasta de configuração do GitHub, nunca em outro lugar do repositório. Fonte: decisão do usuário.
- RN-03: O conteúdo do arquivo de contribuição é exatamente o da regra de padrão de branches e commits do claude-kit. Ele vem da mesma fonte, nunca é uma cópia mantida à parte. Fonte: issue #176 e decisão do usuário.
- RN-04: O texto da regra de commit não muda para servir de arquivo de contribuição: o título e o texto atuais servem como estão. Fonte: decisão do usuário (fora de escopo mudar o texto das regras).
- RN-05: O arquivo de contribuição fica em português. Fonte: decisão do usuário.
- RN-06: O arquivo de contribuição vale para qualquer projeto, de qualquer stack, na sincronização sem perfil. Fonte: issue #176.
- RN-07: O arquivo de contribuição fica registrado no catálogo e nos perfis, como qualquer outro item, e entra em todos os perfis: `default`, `frontend`, `backend` e `tooling`. Fonte: issue #176 e decisão do usuário.
- RN-16: O claude-kit, que sincroniza a si mesmo com o perfil `tooling`, passa a ter o arquivo de contribuição gerado e guardado no repositório já nesta tarefa. Esse arquivo é tratado como gerado: ninguém o edita à mão, e a conferência de sincronia (no CI e no gancho de commit) reprova quando ele falta ou está desatualizado, como já faz com a pasta do Claude. Fonte: decisão do usuário.
- RN-08: Só conta como conflito um arquivo no mesmo caminho em que o sincronizador entregaria, dentro da pasta do GitHub. Arquivos de contribuição em outros lugares do repositório (por exemplo na raiz ou na pasta de documentação) não são tocados, não são tratados como conflito e não geram aviso, mesmo que o GitHub passe a mostrar o da pasta do GitHub no lugar deles. Fonte: decisão do usuário.
- RN-09: Se o repositório já tem um arquivo próprio nesse caminho, o sincronizador não o apaga nem sobrescreve. Ele avisa o conflito e só troca o arquivo com a opção de forçar. Fonte: issue #176 e decisão do usuário.
- RN-10: Um arquivo entregue pelo sincronizador e não alterado é atualizado quando o claude-kit muda e removido quando o item sai do catálogo ou deixa de valer para o projeto. Fonte: issue #176 e decisão do usuário.
- RN-11: Um arquivo entregue e depois editado pelo usuário é mantido e gera aviso, tanto quando há versão nova quanto quando o item sai do catálogo. Fonte: issue #176 e decisão do usuário.
- RN-12: O sincronizador nunca apaga a pasta de configuração do GitHub nem qualquer coisa que o usuário tenha nela. Só remove uma pasta que ele mesmo esvaziou ao retirar um arquivo dele, e nunca a própria `.github`. Fonte: decisão do usuário (garantia inegociável).
- RN-13: A checagem do catálogo e a checagem de formato reconhecem o novo tipo de item e reprovam um item mal registrado: sem destino, com destino fora da pasta do GitHub, que tenta sair da pasta do repositório, ou com o mesmo destino de outro item. Fonte: issue #176 (o item fica registrado no catálogo como qualquer outro, e os outros itens já passam por essas checagens) e decisão do usuário (tudo dentro da pasta do GitHub).
- RN-14: Um item do novo tipo pode ser um arquivo ou uma pasta. Uma pasta é entregue arquivo por arquivo, como já acontece com as skills. Fonte: issue #176 (a mudança abre caminho para os arquivos de pull request e de issue, e os de issue são uma pasta com dois modelos).
- RN-15: O comportamento de tudo o que já é entregue dentro da pasta do Claude não muda. Fonte: garantia inegociável do sincronizador.

## Critérios de aceite

- CA-01: QUANDO o sincronizador roda pela primeira vez em um repositório sem arquivo de contribuição na pasta do GitHub ENTÃO ele DEVE criar esse arquivo com o conteúdo idêntico ao da regra de commit, listá-lo como criado e registrá-lo no controle do que instalou. Cobre RN-01, RN-03, RN-05.
- CA-02: QUANDO o sincronizador roda sem perfil em um projeto de qualquer stack, inclusive sem stack reconhecida ENTÃO ele DEVE entregar o arquivo de contribuição. Cobre RN-06.
- CA-03: QUANDO o sincronizador roda com qualquer um dos perfis `default`, `frontend`, `backend` ou `tooling` ENTÃO ele DEVE entregar o arquivo de contribuição. Cobre RN-07.
- CA-04: QUANDO o repositório já tem um arquivo próprio e diferente no mesmo caminho ENTÃO o sincronizador NÃO DEVE alterá-lo, DEVE listá-lo como deixado como estava e DEVE avisar que há uma versão disponível no claude-kit. Cobre RN-09.
- CA-05: QUANDO o repositório já tem um arquivo próprio no mesmo caminho e o sincronizador roda com a opção de forçar ENTÃO ele DEVE substituir o arquivo, listá-lo como sobrescrito e passar a acompanhá-lo. Cobre RN-09.
- CA-06: QUANDO o repositório já tem um arquivo no mesmo caminho e idêntico ao do claude-kit ENTÃO o sincronizador DEVE passar a acompanhá-lo sem alterá-lo. Cobre RN-09, RN-10.
- CA-07: QUANDO o repositório tem arquivos de contribuição em outros lugares (na raiz ou na pasta de documentação) ou outros arquivos na pasta do GitHub (como as automações) ENTÃO o sincronizador NÃO DEVE alterá-los, removê-los, avisar conflito nem emitir qualquer aviso sobre eles, com ou sem a opção de forçar. Cobre RN-08, RN-12.
- CA-08: QUANDO o arquivo foi entregue, ninguém o alterou e a regra de commit muda no claude-kit ENTÃO o sincronizador DEVE atualizá-lo e listá-lo como atualizado. Cobre RN-03, RN-10.
- CA-09: QUANDO o arquivo foi entregue e depois editado pelo usuário ENTÃO o sincronizador NÃO DEVE alterá-lo e DEVE avisar que ele foi editado, dizendo se há versão nova no claude-kit. Cobre RN-11.
- CA-10: QUANDO o item sai do catálogo (ou deixa de valer para o projeto) e o arquivo entregue não foi alterado ENTÃO o sincronizador DEVE removê-lo e listá-lo como removido. Cobre RN-10.
- CA-11: QUANDO o item sai do catálogo e o arquivo entregue foi editado pelo usuário ENTÃO o sincronizador NÃO DEVE removê-lo e DEVE avisar que o manteve. Cobre RN-11.
- CA-12: QUANDO o arquivo de contribuição é removido e a pasta do GitHub fica vazia ENTÃO a pasta do GitHub DEVE continuar existindo. Cobre RN-12.
- CA-13: QUANDO o arquivo de contribuição é removido e a pasta do GitHub tem outros arquivos do usuário ENTÃO todos eles DEVEM continuar iguais. Cobre RN-12.
- CA-14: QUANDO um item que é uma pasta (por exemplo uma pasta de modelos dentro da pasta do GitHub) é entregue ENTÃO cada arquivo dele DEVE ser criado no destino com a mesma estrutura, e QUANDO esse item sai do catálogo sem alterações ENTÃO os arquivos DEVEM ser removidos junto com as subpastas que ficaram vazias, mas nunca a própria pasta do GitHub. Cobre RN-12, RN-14.
- CA-15: QUANDO o item sai do catálogo e uma subpasta entregue ainda tem um arquivo do usuário ou um arquivo editado ENTÃO essa subpasta e esse arquivo DEVEM continuar existindo. Cobre RN-11, RN-12, RN-14.
- CA-16: QUANDO o sincronizador roda de novo sem mudança no claude-kit nem no repositório ENTÃO nada DEVE mudar, inclusive na pasta do GitHub. Cobre RN-10.
- CA-17: QUANDO a checagem do catálogo roda com um item do novo tipo sem destino, com destino fora da pasta do GitHub, com destino que sai da pasta do repositório, com destino absoluto ou com o mesmo destino de outro item ENTÃO ela DEVE reprovar e dizer qual item e qual o problema. Cobre RN-02, RN-13.
- CA-18: QUANDO a checagem do catálogo roda com um perfil que cita um item do novo tipo que não está no catálogo ENTÃO ela DEVE reprovar, como já faz com os outros tipos. Cobre RN-07, RN-13.
- CA-19: QUANDO a checagem de formato roda com um perfil que traz a lista do novo tipo ENTÃO ela DEVE aceitá-la, e DEVE reprovar a lista se não for uma lista de nomes ou tiver nomes repetidos. Cobre RN-13.
- CA-20: QUANDO a checagem do catálogo e a de formato rodam sobre o catálogo e os perfis do próprio claude-kit ENTÃO as duas DEVEM passar. Cobre RN-07, RN-13.
- CA-21: QUANDO o catálogo do claude-kit é lido ENTÃO o item do arquivo de contribuição DEVE apontar para a mesma fonte da regra de commit, e o arquivo entregue em um projeto DEVE ser idêntico, byte a byte, à regra de commit entregue na pasta do Claude. Cobre RN-03, RN-04.
- CA-22: QUANDO o sincronizador roda em um repositório depois da mudança ENTÃO o que ele entrega, atualiza, mantém e remove dentro da pasta do Claude DEVE continuar igual a antes, e toda a suíte de testes existente DEVE continuar passando sem alteração nos testes atuais. Cobre RN-15.
- CA-23: QUANDO o claude-kit sincroniza a si mesmo ENTÃO ele DEVE ganhar o arquivo de contribuição na pasta do GitHub, idêntico à regra de commit e guardado no repositório, e os outros arquivos da pasta do GitHub dele (automações e o agente de issues) DEVEM continuar iguais. Cobre RN-07, RN-12, RN-16.
- CA-24: QUANDO o arquivo de contribuição gerado do claude-kit falta ou está diferente do que a sincronização produz ENTÃO o teste de sincronia do CI DEVE reprovar, e o gancho de commit DEVE recusar o commit por caminhos que não o inclua atualizado, com a mesma orientação que já dá para a pasta do Claude. Cobre RN-16.
- CA-25: QUANDO a regra de commit muda no claude-kit e o commit é feito sem caminhos ENTÃO o gancho de commit DEVE regenerar e incluir no commit tanto a regra na pasta do Claude quanto o arquivo de contribuição, e nenhum outro arquivo da pasta do GitHub. Cobre RN-16.
- CA-26: QUANDO o gancho de commit roda em um estado em que o arquivo de contribuição ainda não existe nem está registrado ENTÃO ele NÃO DEVE falhar por causa disso. Cobre RN-15, RN-16.

## Critérios de sucesso

- Em um repositório novo, uma única sincronização cria o arquivo de contribuição na pasta do GitHub, igual à regra de commit, e o GitHub o mostra a quem abre issue ou pull request.
- Quando a regra de commit muda no claude-kit, uma nova sincronização atualiza o arquivo em todos os repositórios em que ele não foi editado.
- Nenhum arquivo do usuário é apagado ou sobrescrito sem a opção de forçar, o que os testes de arquivo novo, editado, próprio do usuário e retirado do catálogo comprovam.
- O próprio claude-kit passa a mostrar no GitHub o arquivo de contribuição, sempre em dia com a regra de commit, garantido pelo CI e pelo gancho de commit.
- As issues #177 e #178 conseguem entregar os próprios arquivos só registrando itens no catálogo e nos perfis, sem mudar o sincronizador.
- `npm run lint` e `npm test` passam no CI.

## Fora do escopo

- Mudar o texto de qualquer regra existente, inclusive o título da regra de commit: decisão do usuário.
- Versão em inglês do arquivo de contribuição: decisão do usuário.
- Outros arquivos do GitHub, como dono de código (CODEOWNERS) e automações: decisão do usuário.
- O modelo de pull request (issue #177) e os modelos de issue (issue #178): têm issues próprias, que reaproveitam o desenho desta.
- O próprio claude-kit ganhar os modelos de pull request e de issue: fica em tarefa à parte, depois das issues #177 e #178. Nesta tarefa ele ganha só o arquivo de contribuição.
- Tratar como conflito, ou avisar sobre, arquivos de contribuição em outros caminhos: decisão do usuário (só conta o mesmo caminho dentro da pasta do GitHub).
- Entregar qualquer coisa fora da pasta do Claude e da pasta do GitHub.

## Desenho

### Novo grupo no catálogo

- O catálogo ganha um grupo novo, `github`, ao lado de `agents`, `rules`, `skills` e `settings`. Cada item tem `path` (fonte no claude-kit, arquivo ou pasta), `applies`, `description` e um campo novo, `target`, com o destino relativo à raiz do repositório.
- `target` precisa ser relativo, começar com `.github/`, não ter segmento `..` e não repetir o `target` de outro item do grupo. O `--check` confere isso (RN-13).
- Item do arquivo de contribuição:

```json
"github": {
  "contributing": {
    "path": "rules/commit-standard.md",
    "target": ".github/CONTRIBUTING.md",
    "applies": ["all"],
    "description": "Arquivo de contribuição do GitHub com o padrão de branches e commits, da mesma fonte da regra de commit."
  }
}
```

- A fonte única (RN-03) vem do `path` apontar para o próprio arquivo da regra. Não existe cópia, e um teste prova que os dois caminhos do catálogo são iguais e que os dois arquivos entregues são idênticos. O título "# Padrão de branches e commits" e o texto servem a um arquivo de contribuição sem mudança (RN-04). A regra hoje não tem cabeçalho `paths:`. Se um dia ganhar, o arquivo de contribuição passaria a mostrá-lo, e o teste da T5 que confere que a fonte começa com o título pega isso.
- O pacote publicado já leva `rules/`, então nada muda na lista de arquivos do pacote.

### Perfis

- Os perfis ganham a chave opcional `github`, uma lista de nomes. `default`, `frontend`, `backend` e `tooling` recebem `["contributing"]`.
- Sem perfil, `autoConfig` escolhe os itens do grupo novo pelo `applies`, como nos outros grupos.

### Sincronia do próprio claude-kit

- Com o `tooling` levando o item, o `npm run sync` deste repositório gera `.github/CONTRIBUTING.md` e o registro `.claude/claude-kit.lock.json` ganha essa chave. Os dois são commitados.
- O teste de sincronia do CI (`tests/self-sync.test.js`) já percorre todas as chaves do registro, então passa a comparar o arquivo novo sem mudança na lógica.
- O gancho de commit tem duas listas fixas de gerados: a do `git add -A --` em `.githooks/pre-commit` e `GENERATED_PATHS` em `.githooks/check-sync.js`. As duas passam a incluir `.github/CONTRIBUTING.md`, só esse arquivo e nunca a pasta `.github` inteira, que tem as automações do usuário. O teste espelha essas listas em `generatedPaths` e `copiedPaths` de `tests/self-sync.test.js`.
- `git add -A -- <caminho>` falha com "pathspec did not match" quando o caminho não existe nem está no índice, e o gancho roda com `set -e`. Por isso o gancho só passa `.github/CONTRIBUTING.md` ao `git add` quando o arquivo existe ou está no índice (CA-26).
- `copiedPaths` só ganha `.github/CONTRIBUTING.md` junto com o item no catálogo (T5): antes disso o arquivo não existe e a cópia falha; depois, sem a cópia, o commit base do repositório de teste fica fora de sincronia.
- As mensagens do gancho podem continuar citando o `.claude/`; não é preciso reescrevê-las.
- O fluxo de versão (`changeset:version` e `sync:version`) não tem lista de caminhos e não muda.

### Entrega (`bin/ai-sync.js`)

- `groups` e `fileGroups` passam a incluir `github`, e com isso `stacksWithContent`, `autoConfig` e `runCheck` passam a considerá-lo.
- `desiredFiles` monta o destino pelo `target` do item. Para item de arquivo, o destino é o próprio `target`. Para item de pasta, cada arquivo vai para `target/<caminho relativo>`, usando o `listFiles` que já existe. Os grupos atuais continuam com `.claude/<grupo>/<nome>`.
- O mapa de desejados é indexado pelo destino. Por isso a mesma fonte entregue em `.claude/rules/commit-standard.md` e em `.github/CONTRIBUTING.md` vira duas entradas independentes, sem caso especial.
- `syncFiles` não muda: criar, adotar, atualizar, manter e avisar, forçar e remover já valem para qualquer caminho relativo. O registro continua em `.claude/claude-kit.lock.json`, com a chave `.github/CONTRIBUTING.md` (caminho relativo à raiz do repositório), ao lado das chaves de `.claude/`. Registros antigos simplesmente não têm a chave nova.
- `pruneEmptyDirs` deixa de parar fixo em `.claude`. Ela passa a parar na pasta raiz do caminho removido, tirada do primeiro segmento da chave do registro (`.claude` ou `.github`), porque a remoção lê as chaves do registro antigo, que não guardam o grupo. Essa pasta raiz nunca é removida (RN-12). Só são removidas as pastas abaixo dela que ficaram vazias.
- `runCheck` valida o `target` (presença, prefixo `.github/`, relativo, sem `..`, sem repetição) e o grupo novo nos perfis. O aviso de arquivo não registrado só procura `rules/`, `agents/` e `skills/`, então o grupo novo não precisa de pasta própria.

### Checagem de formato (`lint/content.js`)

- `GROUPS` passa a incluir `github`, para `lintProfile` aceitar a chave nova e aplicar a ela as mesmas checagens de lista de nomes e nomes repetidos.

### Contratos entre as partes

- Catálogo → sincronizador: `catalog.github.<nome> = { path, target, applies, description }`.
- Perfil → sincronizador: `profile.github = [<nome>...]`, opcional.
- Sincronizador → registro: chave = destino relativo à raiz do repositório.
- Fixture de teste: `makeCore` aceita um item `{ group: 'github', name, path?, target, files }`. `files` é texto para arquivo ou um mapa para pasta, e `path` permite apontar para a fonte de outro item.

## Plano de execução

Só um dev (Dev Backend). Só `catalog.json` e `profiles/` são fonte do conteúdo sincronizado nesta tarefa, e apenas a T5 mexe neles. `bin/ai-sync.js`, `lint/`, `.githooks/`, `tests/`, `README.md`, `.claude/CLAUDE.md` e a nota de mudança não são fonte. A T2 e a T3 mexem no mesmo arquivo do sincronizador, então seguem em ordem fixa de commit: a T3 só começa depois do commit da T2. A T7 mexe só no gancho e no teste de sincronia, então roda em paralelo com a T1, a T4 e a T6.

- Fase 1 (paralelo): T1 [P], T4 [P], T6 [P], T7 [P]
- Fase 2 (sequencial): T2
- Fase 3 (sequencial): T3
- Fase 4 (sequencial): T5
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint` (oxlint e checagem de formato do conteúdo), `npm test` (suíte completa), `node bin/ai-sync.js --check` e `npm pack --dry-run`. Ao fim da fase 4, também:
  - `npm run sync` seguido de `git status --short` sem nenhuma mudança (o gerado já está commitado), e `diff .github/CONTRIBUTING.md rules/commit-standard.md` sem diferença, na própria worktree;
  - `git diff main --stat -- .github` mostrando só `.github/CONTRIBUTING.md`;
  - a sincronização em pasta temporária com pasta do GitHub do usuário:
  `T=$(mktemp -d) && mkdir -p "$T/.github/workflows" && echo x > "$T/.github/workflows/ci.yml" && node bin/ai-sync.js "$T" && ls -R "$T/.github" && diff "$T/.github/CONTRIBUTING.md" rules/commit-standard.md; rm -rf "$T"`
- O projeto não tem typecheck, build nem formatador (é JavaScript, sem etapa de compilação): o gate é testes, lint e a checagem do catálogo.

## Tarefas

### T1 [P] Preparar o fixture de teste para o grupo novo

- O quê: o fixture de teste passa a montar um catálogo com o grupo `github`, com item de arquivo ou de pasta, destino próprio e, se pedido, a fonte de outro item.
- Onde: `tests/helpers.js` (`makeCore` e `removeItem`).
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `makeCore`, `write`, `removeItem`.
- Atende: base para os testes de RN-09 a RN-14.
- Pronto quando: `makeCore({ items: [{ group: 'github', name: 'contributing', target: '.github/CONTRIBUTING.md', files: 'x\n' }] })` grava a fonte e a entrada com `target` no catálogo, um item de pasta grava cada arquivo, `path` explícito reaproveita a fonte de outro item, e os usos atuais do fixture continuam iguais.
- Teste: nenhum teste próprio (estrutura de teste). Os testes atuais continuam passando sem mudança.
- Gate: `node --test tests/ai-sync.test.js tests/standards.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 40c3ffb; fixture de teste pronto e suíte verde; gate da fase 1: npm test com 814 passando e 0 falhando, lint e --check ok)

### T2 Entregar itens do grupo novo no destino do catálogo e podar pastas na raiz certa

- O quê: o sincronizador entrega os itens do grupo `github` no `target` (arquivo ou pasta), registra o caminho relativo e, ao remover, poda as pastas vazias até a raiz do caminho sem nunca remover a própria raiz.
- Onde: `bin/ai-sync.js` (`fileGroups`/`groups`, `desiredFiles`, `pruneEmptyDirs`). Testes em um arquivo novo, `tests/github-files.test.js`.
- Dev: Dev Backend
- Depende de: T1
- Reaproveita: `listFiles`, `syncFiles` sem mudança, `autoConfig`, `stacksWithContent`, o formato do registro.
- Atende: RN-01, RN-02, RN-06, RN-08 a RN-12, RN-14, RN-15; CA-01, CA-02, CA-04 a CA-16, CA-22.
- Pronto quando: os testes de `tests/github-files.test.js` cobrem arquivo novo criado e registrado; arquivo do usuário no mesmo caminho mantido com aviso; `--force` sobrescreve e lista; arquivo idêntico adotado; arquivo intocado atualizado; arquivo editado mantido com aviso de versão nova; item retirado sem alteração removido; item retirado e editado mantido com aviso; `.github` vazia e com arquivos do usuário preservada; arquivos de contribuição na raiz e em `docs/` e outros arquivos de `.github` intocados, inclusive com `--force`; item de pasta entregue por arquivo e removido com as subpastas vazias, sem remover `.github`; subpasta com arquivo do usuário preservada; segunda execução sem mudanças; perfil manual com a lista `github`. O teste das skills que remove `.claude/skills` continua passando.
- Teste: integração com `node --test`. Deve falhar primeiro "item do grupo github é criado no destino do catálogo e registrado" (hoje o grupo é ignorado), seguido de "remover o item não apaga a pasta .github" (hoje a poda para só em `.claude`).
- Gate: `node --test tests/github-files.test.js tests/ai-sync.test.js` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit d2284f6; itens github entregues no destino do catálogo, 13 testes novos vermelhos antes, poda de pastas vazias para na raiz do caminho, corrigido erro antigo no allowWorktrees; gate da fase 4: npm test com 849 passando e 0 falhando, lint, --check e npm pack --dry-run ok; vermelho: "item do grupo github é criado no destino do catálogo e registrado" e mais 12 testes de github-files falharam com o arquivo não criado e ausente do registro; correção da revisão no commit 0e4bf19: a entrega recusa destino fora de .github/ e .github/ sozinho, com 3 testes novos junto da T3; gate após a revisão: 852 testes passando e 0 falhando, lint, --check e sync sem mudança; link simbólico em .github não tratado, fica para a #178)

### T3 Validar o grupo novo no --check

- O quê: o `--check` passa a conferir os itens do grupo `github` (fonte existe, `applies`, `description`, `target` presente, relativo, dentro de `.github/`, sem `..` e sem repetição) e os nomes do grupo citados nos perfis.
- Onde: `bin/ai-sync.js` (`runCheck`). Testes em `tests/github-files.test.js`.
- Dev: Dev Backend
- Depende de: T2 (mesmo arquivo, commit em ordem)
- Reaproveita: o laço de validação por grupo de `runCheck` e as mensagens no mesmo formato (`github/<nome>: ...`).
- Atende: RN-02, RN-07, RN-13; CA-17, CA-18.
- Pronto quando: os testes provam que o `--check` aprova um item válido e reprova, com a mensagem do item e do problema, cada caso: sem `target`, `target` fora de `.github/`, `target` absoluto, `target` com `..`, dois itens com o mesmo `target` e perfil citando item `github` inexistente. Os testes atuais do `--check` continuam passando.
- Teste: integração com `node --test`. Deve falhar primeiro "--check reprova item github com destino fora da pasta do GitHub".
- Gate: `node --test tests/github-files.test.js tests/ai-sync.test.js` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit e49f8eb; --check valida o destino e as listas github dos perfis, 6 testes novos vermelhos antes; gate da fase 4: npm test com 849 passando e 0 falhando, lint, --check e npm pack --dry-run ok; vermelho: "--check reprova item github com destino fora da pasta do GitHub" e 5 irmãos saíam com status 0 em vez de 1; correção da revisão no commit 0e4bf19: o --check reprova destinos que se sobrepõem; gate após a revisão: 852 testes passando e 0 falhando, lint, --check e sync sem mudança)

### T4 [P] Aceitar a lista do grupo novo na checagem de formato dos perfis

- O quê: a checagem de formato aceita a chave `github` nos perfis, com as mesmas regras de lista de nomes e sem repetição.
- Onde: `lint/content.js` (`GROUPS`) e `tests/content.test.js`.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `lintProfile`.
- Atende: RN-13; CA-19.
- Pronto quando: um perfil com `"github": ["contributing"]` passa, `"github": "contributing"` e `"github": ["a", "a"]` são reprovados com a mensagem atual, e chave desconhecida continua reprovada.
- Teste: unitário com `node --test`. Deve falhar primeiro "perfil com a lista github é aceito".
- Gate: `node --test tests/content.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 1f3ea06; checagem de formato aceita o grupo github, 4 testes novos; gate da fase 1: npm test com 814 passando e 0 falhando, lint e --check ok; vermelho: o teste "perfil com a lista github é aceito" foi criado por um executor e a falha inicial dele não foi reportada, só os 4 testes passando)

### T5 Registrar o arquivo de contribuição no catálogo e nos perfis

- O quê: o catálogo ganha o item `github.contributing` apontando para a fonte da regra de commit com destino `.github/CONTRIBUTING.md`, os quatro perfis passam a listá-lo, e o claude-kit commita o arquivo de contribuição gerado.
- Onde: `catalog.json`, `profiles/default.json`, `profiles/frontend.json`, `profiles/backend.json`, `profiles/tooling.json`. Testes em um arquivo novo, `tests/contributing.test.js`, e em `tests/self-sync.test.js` (`copiedPaths` ganha `.github/CONTRIBUTING.md`, mais os testes de ponta a ponta do gancho). Gerados: `.github/CONTRIBUTING.md` e `.claude/claude-kit.lock.json`, regenerados com `npm run sync`.
- Dev: Dev Backend
- Depende de: T2, T3, T4, T7
- Reaproveita: o registro de itens no catálogo e nos perfis, os testes de repositório real (`h.repoRoot`) e `makeHookedRepo`.
- Atende: RN-01, RN-03 a RN-07, RN-16; CA-01 a CA-03, CA-20, CA-21, CA-23 a CA-25.
- Pronto quando: os testes provam, com o claude-kit real, que o caminho do item `github.contributing` é igual ao da regra `commit-standard`; que a fonte começa com o título "# " (sem cabeçalho); que a sincronização sem perfil, sem stack e com React entrega `.github/CONTRIBUTING.md` idêntico a `.claude/rules/commit-standard.md`; que `default`, `frontend`, `backend` e `tooling` entregam; que `node bin/ai-sync.js --check` passa; que o teste de sincronia reprova quando o `.github/CONTRIBUTING.md` do repositório falta ou difere; que, no repositório de teste do gancho, mudar a regra de commit e commitar sem caminhos inclui a regra da pasta do Claude e o arquivo de contribuição, e que o commit por caminhos sem o arquivo de contribuição atualizado é recusado; e que o de "cada perfil roda de novo sem mudar nada" continua passando. O commit leva as fontes, os testes, o `.github/CONTRIBUTING.md` e o `.claude/claude-kit.lock.json` regenerados, e nenhum outro arquivo de `.github/`.
- Teste: integração com `node --test`. Deve falhar primeiro "a sincronização sem perfil entrega o arquivo de contribuição igual à regra de commit", seguido de "o perfil tooling entrega o arquivo de contribuição".
- Gate: `node --test tests/contributing.test.js tests/self-sync.test.js tests/ai-sync.test.js`, `npm run lint`, `node bin/ai-sync.js --check`, e `npm run sync` sem deixar mudança em `git status --short` depois do commit.
- Modelo: padrao
- Status: feita (commit c9626ae; item github.contributing no catálogo e nos 4 perfis, .github/CONTRIBUTING.md e registro gerados e commitados, teste de ponta a ponta vermelho antes; um teste existente de self-sync passou a incluir o arquivo de contribuição nos caminhos do commit, exigido pelo CA-24; gate da fase 4: npm test com 849 passando e 0 falhando, lint, --check e npm pack --dry-run ok, npm run sync sem mudança no git status, arquivo de contribuição igual à regra de commit, só esse arquivo novo em .github, sincronização em pasta temporária preservou .github/workflows do usuário; não testado: fluxo real de PR e CI, --force com o arquivo do próprio repositório, e destino malicioso no catálogo só é barrado pelo --check; vermelho: "a sincronização sem perfil entrega o arquivo de contribuição igual à regra de commit", "o perfil tooling entrega o arquivo de contribuição" e mais 5 testes falharam com o arquivo inexistente e o catálogo sem o item)

### T6 [P] Documentar a entrega na pasta do GitHub e criar a nota de mudança

- O quê: o README diz que o sincronizador entrega o arquivo de contribuição na pasta do GitHub e como ele trata conflito. O `CLAUDE.md` do repositório cita o grupo novo e o destino próprio, e diz que o `.github/CONTRIBUTING.md` deste repositório também é gerado (nunca editado à mão, regenerado pelo gancho de commit). A nota de mudança é minor.
- Onde: `README.md` (seção de regras e o que é instalado), `.claude/CLAUDE.md` (linha do `catalog.json` na tabela de estrutura, a linha do `bin/ai-sync.js`, a regra "Item novo" e a regra que diz que o `.claude/` é gerado), e `.changeset/arquivo-de-contribuicao.md` com `"@felipe-sant/claude-kit": minor` e um corpo de uma ou duas linhas em português simples.
- Dev: Dev Backend
- Depende de: nada (o contrato está fixado no Desenho)
- Reaproveita: o texto atual do README e do `CLAUDE.md`.
- Atende: RN-01, RN-07, RN-09; Critérios de sucesso.
- Pronto quando: o README cita o arquivo de contribuição, o caminho e o comportamento em conflito; o `CLAUDE.md` cita o grupo `github` com o `target` e trata o `.github/CONTRIBUTING.md` como gerado; a nota passa no teste de contrato das notas de mudança.
- Teste: nenhum novo (só texto). Valem os testes de contrato existentes.
- Gate: `node --test tests/package-contract.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 47586b4; README, CLAUDE.md e nota de mudança minor; gate da fase 1: npm test com 814 passando e 0 falhando, lint e --check ok)

### T7 [P] Tratar o arquivo de contribuição como gerado no gancho de commit

- O quê: o gancho de commit e a conferência de sincronia passam a tratar `.github/CONTRIBUTING.md` como arquivo gerado, sem falhar enquanto ele ainda não existe.
- Onde: `.githooks/pre-commit` (lista do `git add -A --`), `.githooks/check-sync.js` (`GENERATED_PATHS`) e `tests/self-sync.test.js` (`generatedPaths` e o teste estático do gancho). `copiedPaths` fica para a T5.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `readGenerated` e `listFiles` do `check-sync.js`, que já ignoram caminho inexistente, e `makeHookedRepo`.
- Atende: RN-15, RN-16; CA-22, CA-24 (parte do gancho), CA-26.
- Pronto quando: as duas listas citam `.github/CONTRIBUTING.md` (só o arquivo, nunca a pasta `.github`); o gancho só passa esse caminho ao `git add` quando o arquivo existe ou está no índice; o teste estático do gancho confere o caminho novo; um commit no repositório de teste do gancho, ainda sem o item no catálogo, passa sem erro; e todos os testes atuais de `tests/self-sync.test.js` continuam passando. A prova de ponta a ponta (regenerar e recusar o arquivo desatualizado) fica na T5, porque depende do item no catálogo.
- Teste: integração com `node --test`. Deve falhar primeiro "o hook de pre-commit adiciona o arquivo de contribuição gerado ao commit", seguido de "o hook não falha quando o arquivo de contribuição ainda não existe".
- Gate: `node --test tests/self-sync.test.js` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit 22437bd; gancho e conferência de sincronia tratam só o arquivo de contribuição como gerado, teste vermelho antes, 17 testes de self-sync passam; o caminho copiado no teste do gancho fica para a T5; gate da fase 1: npm test com 814 passando e 0 falhando, lint e --check ok; vermelho: "o hook e a conferência de sincronia tratam só o arquivo de contribuição como gerado do GitHub" falhou com AssertionError; correção da revisão no commit 78afeae: o teste do CA-26 monta o repositório sem o arquivo, sem o item e sem a lista nos perfis, falha com a inclusão fixa no gancho e antes passava em falso; gate após a revisão: 852 testes passando e 0 falhando, lint, --check e sync sem mudança)

## Pendências não bloqueantes

Apontadas pelo reviewer na aprovação, sem bloquear a entrega:

- Resolvida no commit b507e7a: conferir o resultado da sincronização no teste auxiliar `removeContributingFromRepo`.
- Resolvida no commit 9e31c86: o último teste de `tests/github-files.test.js` gravava fora da pasta temporária se a proteção quebrasse.
- Pendente: a sobreposição de destinos entre itens do grupo `github` só é barrada pelo `--check`, não na entrega.
- Pendente: link simbólico dentro de `.github` não é tratado: fica para a issue #178.

## Dúvidas

### Product-owner

Nenhuma.

### Usuário

Nenhuma.
