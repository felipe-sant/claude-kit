# Levar o arquivo de contribuição com o padrão de commit para os repositórios pelo sincronizador

> Status: em-revisao
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/176-arquivo-de-contribuicao
> Criada em: 2026-11-28

## Objetivo

Hoje o padrão de branches e commits do time chega aos repositórios só como regra interna dos agentes, dentro da pasta do Claude. Quem contribui sem usar o Claude não vê esse padrão em lugar nenhum. Esta tarefa faz o sincronizador levar também um arquivo de contribuição para a pasta de configuração do GitHub de cada repositório. O GitHub mostra esse arquivo a quem abre uma issue ou um pull request. O conteúdo vem da mesma fonte da regra de commit, então os dois nunca ficam diferentes.

É o primeiro item entregue fora da pasta do Claude. Por isso o jeito de entregar fica genérico: o catálogo passa a dizer para onde vai cada item desse tipo. As próximas entregas (o modelo de pull request da issue #177 e os modelos de issue da #178) reaproveitam esse caminho sem mudar o sincronizador de novo.

## Regras

- RN-01: O sincronizador entrega um arquivo de contribuição, com o nome que o GitHub reconhece, na pasta de configuração do GitHub do repositório. Fonte: issue #176 e decisão do usuário.
- RN-02: Tudo o que o sincronizador entrega para o GitHub fica dentro da pasta de configuração do GitHub, nunca em outro lugar do repositório. Fonte: decisão do usuário.
- RN-03: O conteúdo do arquivo de contribuição é exatamente o da regra de padrão de branches e commits do claude-kit. Ele vem da mesma fonte, nunca é uma cópia mantida à parte. Fonte: issue #176 e decisão do usuário.
- RN-04: O texto da regra de commit não muda para servir de arquivo de contribuição: o título e o texto atuais servem como estão. Fonte: decisão do usuário (fora de escopo mudar o texto das regras).
- RN-05: O arquivo de contribuição fica em português. Fonte: decisão do usuário.
- RN-06: O arquivo de contribuição vale para qualquer projeto, de qualquer stack, na sincronização sem perfil. Fonte: issue #176.
- RN-07: O arquivo de contribuição fica registrado no catálogo e nos perfis, como qualquer outro item. Entra nos perfis `default`, `frontend` e `backend`, mas não no `tooling`, porque o `tooling` é o perfil que sincroniza o próprio claude-kit e o claude-kit não deve ganhar esse arquivo. Fonte: issue #176 e decisão do usuário (fora de escopo o próprio claude-kit ganhar esses arquivos).
- RN-08: Só conta como conflito um arquivo no mesmo caminho em que o sincronizador entregaria. Outros arquivos de contribuição do repositório (por exemplo na raiz ou na pasta de documentação) não são tocados nem tratados como conflito. Fonte: decisão do usuário.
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
- CA-03: QUANDO o sincronizador roda com os perfis `default`, `frontend` ou `backend` ENTÃO ele DEVE entregar o arquivo de contribuição, e QUANDO roda com o perfil `tooling` ENTÃO NÃO DEVE entregá-lo. Cobre RN-07.
- CA-04: QUANDO o repositório já tem um arquivo próprio e diferente no mesmo caminho ENTÃO o sincronizador NÃO DEVE alterá-lo, DEVE listá-lo como deixado como estava e DEVE avisar que há uma versão disponível no claude-kit. Cobre RN-09.
- CA-05: QUANDO o repositório já tem um arquivo próprio no mesmo caminho e o sincronizador roda com a opção de forçar ENTÃO ele DEVE substituir o arquivo, listá-lo como sobrescrito e passar a acompanhá-lo. Cobre RN-09.
- CA-06: QUANDO o repositório já tem um arquivo no mesmo caminho e idêntico ao do claude-kit ENTÃO o sincronizador DEVE passar a acompanhá-lo sem alterá-lo. Cobre RN-09, RN-10.
- CA-07: QUANDO o repositório tem arquivos de contribuição em outros lugares (na raiz ou na pasta de documentação) ou outros arquivos na pasta do GitHub (como as automações) ENTÃO o sincronizador NÃO DEVE alterá-los, removê-los nem avisar conflito sobre eles, com ou sem a opção de forçar. Cobre RN-08, RN-12.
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
- CA-23: QUANDO o claude-kit sincroniza a si mesmo ENTÃO ele NÃO DEVE ganhar arquivo na pasta do GitHub, e a conferência de que a pasta do Claude está em dia DEVE continuar passando. Cobre RN-07.

## Critérios de sucesso

- Em um repositório novo, uma única sincronização cria o arquivo de contribuição na pasta do GitHub, igual à regra de commit, e o GitHub o mostra a quem abre issue ou pull request.
- Quando a regra de commit muda no claude-kit, uma nova sincronização atualiza o arquivo em todos os repositórios em que ele não foi editado.
- Nenhum arquivo do usuário é apagado ou sobrescrito sem a opção de forçar, o que os testes de arquivo novo, editado, próprio do usuário e retirado do catálogo comprovam.
- As issues #177 e #178 conseguem entregar os próprios arquivos só registrando itens no catálogo e nos perfis, sem mudar o sincronizador.
- `npm run lint` e `npm test` passam no CI.

## Fora do escopo

- Mudar o texto de qualquer regra existente, inclusive o título da regra de commit: decisão do usuário.
- Versão em inglês do arquivo de contribuição: decisão do usuário.
- Outros arquivos do GitHub, como dono de código (CODEOWNERS) e automações: decisão do usuário.
- O modelo de pull request (issue #177) e os modelos de issue (issue #178): têm issues próprias, que reaproveitam o desenho desta.
- O próprio claude-kit ganhar arquivo de contribuição ou outros arquivos na pasta do GitHub: decisão do usuário.
- Tratar como conflito arquivos de contribuição em outros caminhos: decisão do usuário (só conta o mesmo caminho). Avisar que o GitHub passa a mostrar o da pasta do GitHub no lugar deles fica fora até a resposta da dúvida sobre isso.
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

- Os perfis ganham a chave opcional `github`, uma lista de nomes. `default`, `frontend` e `backend` recebem `["contributing"]`. O `tooling` fica sem a chave, porque o `npm run sync` deste repositório usa o `tooling`. A conferência de sincronia lê cada chave do registro a partir do próprio repositório, e o gancho de commit só adiciona caminhos de `.claude/`. Se o `tooling` levasse o item, o claude-kit teria de commitar o arquivo na pasta do GitHub (fora do escopo) ou o CI reprovaria.
- Sem perfil, `autoConfig` escolhe os itens do grupo novo pelo `applies`, como nos outros grupos.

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

Só um dev (Dev Backend). Só `catalog.json` e `profiles/` são fonte do conteúdo sincronizado nesta tarefa, e apenas a T5 mexe neles. `bin/ai-sync.js`, `lint/`, `tests/`, `README.md`, `.claude/CLAUDE.md` e a nota de mudança não são fonte. A T2 e a T3 mexem no mesmo arquivo do sincronizador, então seguem em ordem fixa de commit: a T3 só começa depois do commit da T2.

- Fase 1 (paralelo): T1 [P], T4 [P], T6 [P]
- Fase 2 (sequencial): T2
- Fase 3 (sequencial): T3
- Fase 4 (sequencial): T5
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint` (oxlint e checagem de formato do conteúdo), `npm test` (suíte completa), `node bin/ai-sync.js --check` e `npm pack --dry-run`. Ao fim da fase 4, também a sincronização em pasta temporária com e sem pasta do GitHub do usuário:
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
- Status: pendente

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
- Status: pendente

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
- Status: pendente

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
- Status: pendente

### T5 Registrar o arquivo de contribuição no catálogo e nos perfis

- O quê: o catálogo ganha o item `github.contributing` apontando para a fonte da regra de commit com destino `.github/CONTRIBUTING.md`, e os perfis `default`, `frontend` e `backend` passam a listá-lo. O `tooling` fica sem ele.
- Onde: `catalog.json`, `profiles/default.json`, `profiles/frontend.json`, `profiles/backend.json`. Testes em um arquivo novo, `tests/contributing.test.js`. O gancho de commit regenera o `.claude/`, que não deve mudar.
- Dev: Dev Backend
- Depende de: T2, T3, T4
- Reaproveita: o registro de itens no catálogo e nos perfis, e os testes de repositório real (`h.repoRoot`).
- Atende: RN-01, RN-03 a RN-07; CA-01 a CA-03, CA-20, CA-21, CA-23.
- Pronto quando: os testes provam, com o claude-kit real, que o caminho do item `github.contributing` é igual ao da regra `commit-standard`; que a fonte começa com o título "# " (sem cabeçalho); que a sincronização sem perfil, sem stack e com React entrega `.github/CONTRIBUTING.md` idêntico a `.claude/rules/commit-standard.md`; que `default`, `frontend` e `backend` entregam e `tooling` não entrega; que `node bin/ai-sync.js --check` passa; e que o teste de sincronia do `.claude/` e o de "cada perfil roda de novo sem mudar nada" continuam passando. O commit não leva nenhum arquivo de `.github/` do claude-kit.
- Teste: integração com `node --test`. Deve falhar primeiro "a sincronização sem perfil entrega o arquivo de contribuição igual à regra de commit".
- Gate: `node --test tests/contributing.test.js tests/self-sync.test.js tests/ai-sync.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: pendente

### T6 [P] Documentar a entrega na pasta do GitHub e criar a nota de mudança

- O quê: o README diz que o sincronizador entrega o arquivo de contribuição na pasta do GitHub e como ele trata conflito. O `CLAUDE.md` do repositório cita o grupo novo e o destino próprio. A nota de mudança é minor.
- Onde: `README.md` (seção de regras e o que é instalado), `.claude/CLAUDE.md` (linha do `catalog.json` na tabela de estrutura, a linha do `bin/ai-sync.js` e a regra "Item novo"), e `.changeset/arquivo-de-contribuicao.md` com `"@felipe-sant/claude-kit": minor` e um corpo de uma ou duas linhas em português simples.
- Dev: Dev Backend
- Depende de: nada (o contrato está fixado no Desenho)
- Reaproveita: o texto atual do README e do `CLAUDE.md`.
- Atende: RN-01, RN-07, RN-09; Critérios de sucesso.
- Pronto quando: o README cita o arquivo de contribuição, o caminho e o comportamento em conflito; o `CLAUDE.md` cita o grupo `github` com o `target`; a nota passa no teste de contrato das notas de mudança.
- Teste: nenhum novo (só texto). Valem os testes de contrato existentes.
- Gate: `node --test tests/package-contract.test.js` e `npm run lint`.
- Modelo: economico
- Status: pendente

## Dúvidas

### Product-owner

Nenhuma.

### Usuário

- Repositórios de outras pessoas que usam o perfil `tooling` também não recebem o arquivo de contribuição, porque o `tooling` é o mesmo perfil que sincroniza o próprio claude-kit. Isso está aceito, ou o `tooling` deve receber o arquivo por outro caminho em uma tarefa futura?
- Quando existe o arquivo de contribuição na pasta do GitHub, o GitHub passa a mostrá-lo no lugar de um arquivo de contribuição que o repositório tenha na raiz ou em `docs/`. Pela decisão, isso não conta como conflito e não gera aviso. Confirma?
