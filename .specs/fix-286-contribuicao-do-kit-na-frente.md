# O arquivo de contribuição do kit não passa mais na frente do que o projeto já tem

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: fix/286-contribuicao-do-kit-na-frente
> Criada em: 2026-12-24

## Objetivo

Quando um projeto já tem o próprio arquivo de contribuição na raiz ou na pasta de documentação, o sincronizador hoje cria o do kit na pasta de configuração do GitHub sem avisar nada. O GitHub dá preferência ao arquivo dessa pasta, então o texto do kit passa a aparecer no lugar do texto do projeto, sem que ninguém perceba. O mesmo vale para o modelo de descrição de pull request, que o GitHub também procura na raiz, na pasta de documentação e na pasta de configuração do GitHub.

Esta tarefa faz o sincronizador reconhecer esses arquivos do projeto, não criar o do kit por cima deles e avisar, com um jeito de pedir a criação mesmo assim. Também define o que acontece nos projetos que já receberam os dois arquivos, sem apagar nada do usuário, e explica o caso na documentação.

Evidência do comportamento atual, lida no código e nos testes: o sincronizador só procura conflito no caminho exato onde vai entregar o arquivo. Os testes atuais chegam a exigir que um arquivo de contribuição na raiz ou na pasta de documentação não gere nenhum aviso, e o mesmo para o modelo de pull request. Isso foi decidido nas tarefas que criaram essas entregas (issues #176 e #177) e é exatamente o que esta issue muda.

## Regras

- RN-01: Antes de criar o arquivo de contribuição do kit, o sincronizador confere se o projeto já tem um arquivo de contribuição próprio na raiz ou na pasta de documentação. Se tiver, não cria o do kit. Fonte: issue #286.
- RN-02: Quando deixa de criar o arquivo por causa do arquivo do projeto, o sincronizador avisa, dizendo qual arquivo do projeto encontrou, que o do kit não foi criado para não passar na frente dele, e como pedir a criação mesmo assim. Fonte: issue #286.
- RN-03: O jeito de pedir a criação mesmo assim é a opção de forçar que já existe, sem opção nova. O aviso e a documentação lembram que forçar também sobrescreve os outros arquivos em conflito. Fonte: product-owner (D-01).
- RN-04: Contam como arquivo do projeto os nomes que o GitHub reconhece, inclusive sem extensão e em texto puro: para o arquivo de contribuição, "CONTRIBUTING.md", "CONTRIBUTING" e "CONTRIBUTING.txt", na raiz e na pasta de documentação; para o modelo de pull request, "pull_request_template.md" e "pull_request_template.txt", na raiz e na pasta de documentação. A comparação do nome não diferencia maiúsculas de minúsculas ("contributing.md" e "Contributing" também contam), inclusive em sistemas de arquivos que diferenciam maiúsculas. Fonte: product-owner (D-03) e issue #286.
- RN-05: O modelo de descrição de pull request recebe o mesmo tratamento das regras RN-01 a RN-04 e RN-06, qualquer que seja a ordem de preferência do GitHub entre os lugares, porque em qualquer ordem dois modelos disputam o lugar. Fonte: product-owner (D-05) e issue #286.
- RN-06: Nos projetos que já receberam o arquivo do kit e também têm o arquivo próprio na raiz ou na pasta de documentação, o sincronizador não apaga nada: mantém os dois e só avisa que o do kit está passando na frente do arquivo do projeto e como resolver. O aviso aparece em toda sincronização enquanto os dois existirem, inclusive quando o arquivo do kit foi criado com a opção de forçar. Fonte: product-owner (D-02 e D-04) e issue #286 ("sem apagar nada do usuário").
- RN-07: O sincronizador nunca altera, move nem apaga o arquivo do projeto na raiz ou na pasta de documentação, com ou sem a opção de forçar. Ele só confere se o arquivo existe. Fonte: garantia do sincronizador (nunca apaga nem sobrescreve arquivo do usuário).
- RN-08: O que já acontece quando não há arquivo do projeto na raiz nem na pasta de documentação continua igual: criar, atualizar, manter o que o usuário editou, avisar conflito no mesmo caminho e remover o que saiu do catálogo. Fonte: garantia do sincronizador.
- RN-09: A lista de lugares em que o GitHub procura cada arquivo fica registrada junto do item no catálogo, e a checagem do catálogo reprova uma lista mal escrita. Fonte: regra do repositório (o catálogo é o único lugar de registro de um item).
- RN-10: A documentação explica o caso: o que o sincronizador faz quando o projeto já tem os arquivos, o aviso e como pedir a criação mesmo assim. Fonte: issue #286.

## Critérios de aceite

- CA-01: QUANDO o projeto tem um arquivo de contribuição próprio na raiz e o sincronizador roda sem a opção de forçar ENTÃO ele NÃO DEVE criar o arquivo de contribuição do kit, NÃO DEVE registrá-lo como instalado e DEVE mostrar um aviso que cita o arquivo da raiz, diz que a opção de forçar cria o do kit mesmo assim e lembra que ela também sobrescreve os outros arquivos em conflito. Cobre RN-01, RN-02, RN-03.
- CA-02: QUANDO o projeto tem um arquivo de contribuição próprio só na pasta de documentação ENTÃO o sincronizador DEVE se comportar como no CA-01, citando o arquivo da pasta de documentação. Cobre RN-01, RN-02.
- CA-03: QUANDO o arquivo do projeto na raiz ou na pasta de documentação tem o nome com outra combinação de maiúsculas e minúsculas (por exemplo "contributing.md" ou "Contributing.md") ENTÃO o sincronizador DEVE se comportar como no CA-01, inclusive em sistema de arquivos que diferencia maiúsculas. Cobre RN-04.
- CA-03a: QUANDO o arquivo de contribuição do projeto, na raiz ou na pasta de documentação, se chama "CONTRIBUTING" (sem extensão) ou "CONTRIBUTING.txt", com qualquer combinação de maiúsculas ENTÃO o sincronizador DEVE se comportar como no CA-01. Cobre RN-04.
- CA-04: QUANDO o projeto tem o arquivo próprio na raiz ou na pasta de documentação e o sincronizador roda pedindo a criação mesmo assim ENTÃO ele DEVE criar o arquivo do kit, listá-lo como criado e registrá-lo, e o arquivo do projeto DEVE continuar igual. Cobre RN-03, RN-07.
- CA-05: QUANDO o projeto já recebeu o arquivo do kit em uma sincronização anterior e passa a ter também o arquivo próprio na raiz ou na pasta de documentação ENTÃO o sincronizador NÃO DEVE apagar nenhum dos dois e DEVE avisar que o arquivo do kit passa na frente do arquivo do projeto, dizendo como resolver. Cobre RN-06, RN-07.
- CA-05a: QUANDO o arquivo do kit foi criado com a opção de forçar ao lado do arquivo do projeto e o sincronizador roda de novo, com ou sem a opção de forçar ENTÃO os dois arquivos DEVEM continuar onde estão e o aviso de que o do kit passa na frente DEVE aparecer de novo. Cobre RN-03, RN-06.
- CA-06: QUANDO o sincronizador roda de novo sem nenhuma mudança, num projeto em que o arquivo do kit não foi criado por causa do arquivo do projeto ENTÃO nenhum arquivo DEVE mudar e o aviso DEVE aparecer de novo. Cobre RN-01, RN-02.
- CA-07: QUANDO o projeto tem o modelo de pull request próprio na raiz ou na pasta de documentação, com o nome "pull_request_template.md" ou "pull_request_template.txt" e qualquer combinação de maiúsculas e minúsculas ENTÃO o sincronizador DEVE tratar o modelo de pull request do kit como nos CA-01 a CA-06. Cobre RN-04, RN-05.
- CA-08: QUANDO o projeto tem o arquivo de contribuição próprio na raiz e nenhum modelo de pull request ENTÃO o sincronizador DEVE deixar de criar só o arquivo de contribuição e DEVE criar normalmente o modelo de pull request e os modelos de issue, e vice-versa. Cobre RN-01, RN-05, RN-08.
- CA-09: QUANDO o projeto tem, na raiz ou na pasta de documentação, uma pasta (e não um arquivo) com o nome do arquivo de contribuição ou do modelo, ou um arquivo com nome apenas parecido (como "CONTRIBUTING-old.md") ENTÃO o sincronizador DEVE criar o arquivo do kit normalmente, sem esse aviso. Cobre RN-01, RN-08.
- CA-10: QUANDO o sincronizador roda, com ou sem a opção de forçar, num projeto com os arquivos próprios na raiz e na pasta de documentação ENTÃO esses arquivos DEVEM continuar iguais, byte a byte. Cobre RN-07.
- CA-11: QUANDO o projeto não tem arquivo de contribuição nem modelo de pull request na raiz nem na pasta de documentação ENTÃO tudo o que o sincronizador já fazia na pasta de configuração do GitHub (criar, atualizar, manter o editado, avisar o conflito no mesmo caminho, sobrescrever com a opção de forçar, remover o que saiu do catálogo) DEVE continuar igual, e todos os testes desses casos DEVEM continuar passando sem alteração. Cobre RN-08.
- CA-12: QUANDO o projeto já tem um arquivo próprio no mesmo caminho da pasta de configuração do GitHub e também o arquivo na raiz ENTÃO o sincronizador DEVE manter o comportamento de hoje para o arquivo da pasta do GitHub (não alterar e avisar o conflito, ou sobrescrever com a opção de forçar), sem criar nada a mais. Cobre RN-07, RN-08.
- CA-13: QUANDO a checagem do catálogo roda com um item do GitHub cuja lista de lugares não é uma lista de caminhos, tem caminho absoluto, tem caminho que sai da pasta do repositório ou tem caminho dentro da pasta de configuração do GitHub ENTÃO ela DEVE reprovar e dizer qual item e qual o problema; e QUANDO roda sobre o catálogo real do claude-kit ENTÃO DEVE passar. Cobre RN-09.
- CA-14: QUANDO o claude-kit sincroniza a si mesmo ENTÃO nada DEVE mudar no que ele já gera, porque ele não tem arquivo de contribuição nem modelo de pull request na raiz nem na pasta de documentação. Cobre RN-08.
- CA-15: QUANDO alguém lê a documentação ENTÃO ela DEVE explicar que o sincronizador não cria o arquivo de contribuição nem o modelo de pull request quando o projeto já tem o seu na raiz ou na pasta de documentação (com os nomes aceitos), que ele avisa, que a opção de forçar cria mesmo assim e também sobrescreve os outros arquivos em conflito, e que em projeto que já tem os dois ele mantém os dois e avisa em toda sincronização. Cobre RN-03, RN-06, RN-10.

## Critérios de sucesso

- Num projeto que já tem o próprio arquivo de contribuição ou modelo de pull request, uma sincronização nova não faz o GitHub trocar o texto do projeto pelo do kit, e o aviso explica o porquê e a saída.
- Nenhum arquivo do usuário é apagado ou alterado, o que os testes com arquivo na raiz, na pasta de documentação, com maiúsculas trocadas e com a opção de forçar comprovam.
- Projetos sem esses arquivos continuam recebendo tudo como antes.
- `npm run lint`, `npm test` e a checagem do catálogo passam no CI.

## Fora do escopo

- Os modelos de issue: o GitHub só os procura na pasta de configuração do GitHub, então não há o mesmo problema.
- A pasta de vários modelos de pull request: o GitHub só a usa quando o link pede um modelo pelo nome, então ela não disputa com o modelo padrão.
- Arquivo do usuário com outra combinação de maiúsculas dentro da própria pasta de configuração do GitHub: é o assunto da issue #243, já na principal e nesta branch, e continua como ela definiu (os testes desse caso não mudam).
- Uma opção nova só para pedir a criação mesmo assim: o dono escolheu a opção de forçar que já existe.
- Mudar, mover ou apagar o arquivo do projeto, ou juntar o texto do kit ao do projeto.
- Mudar o texto do arquivo de contribuição ou do modelo de pull request.

## Plano de execução

Um dev de backend. Só a T4 muda fonte do conteúdo sincronizado (o catálogo). A T2 e a T3 mexem no mesmo arquivo do sincronizador, então seguem em ordem fixa de commit: a T3 só começa depois do commit da T2. A T5 só mexe em documentação e na nota de mudança e pode rodar desde o início.

- Fase 1 (paralelo): T1 [P], T5 [P]
- Fase 2 (sequencial): T2
- Fase 3 (sequencial): T3
- Fase 4 (sequencial): T4
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint` (oxlint e checagem de formato do conteúdo), `npm test` (suíte completa), `node bin/ai-sync.js --check` e `npm pack --dry-run`. Ao fim da fase 4, também `npm run sync` seguido de `git status --short` sem nenhuma mudança, e a sincronização em uma pasta temporária com um arquivo de contribuição na raiz, conferindo que o do kit não foi criado e que o aviso aparece.
- O projeto não tem typecheck, build nem formatador (JavaScript sem compilação): o gate é testes, lint e a checagem do catálogo.

## Tarefas

### T1 [P] Deixar o fixture de teste registrar a lista de lugares do GitHub

- O quê: o fixture de teste passa a gravar no catálogo de teste a lista de lugares em que o GitHub também procura o arquivo, quando o item a traz.
- Onde: `tests/helpers.js` (`makeCore`, mesma forma usada hoje para `target`; o campo novo se chama `alternatives`, lista de caminhos relativos à raiz do repositório).
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `makeCore` e a forma como ele já repassa `target`.
- Atende: base para os testes de RN-01 a RN-09.
- Pronto quando: um item `{ group: 'github', name, target, alternatives: ['CONTRIBUTING.md', 'CONTRIBUTING', 'docs/CONTRIBUTING.md'], files }` vira entrada com `alternatives` no catálogo de teste, item sem o campo continua sem ele, e os testes atuais passam sem mudança.
- Teste: nenhum próprio (estrutura de teste). Os testes atuais continuam passando.
- Gate: `node scripts/test-failures.js tests/github-files.test.js`, `node scripts/test-failures.js tests/ai-sync.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 30495fc; gate final: lint, testes com 2432 aprovados e checagem do catálogo passaram)

### T2 Não criar o arquivo do GitHub quando o projeto já tem o seu em outro lugar

- O quê: o sincronizador deixa de criar o arquivo do GitHub quando existe, num dos lugares da lista do item, um arquivo do projeto com o mesmo nome sem diferenciar maiúsculas, avisa (citando o arquivo encontrado e lembrando que forçar também sobrescreve os outros arquivos em conflito), cria mesmo assim com a opção de forçar e, quando o arquivo do kit já existe ao lado do do projeto (instalado antes ou criado com a opção de forçar), mantém os dois e avisa em toda sincronização.
- Onde: `bin/ai-sync.js` (`desiredFiles` ou `syncFiles`, no ponto em que o destino ainda não existe, e uma função nova que procura o arquivo do projeto lendo a pasta pai de cada caminho da lista e comparando os nomes em minúsculas, contando só arquivo comum ou link, nunca pasta, e sem gravar nada nesses lugares). Testes em `tests/github-files.test.js`.
- Dev: Dev Backend
- Depende de: T1
- Reaproveita: `report.warnings`, o fluxo atual de `syncFiles` (criar, adotar, atualizar, manter, forçar), `force` e `leavesSyncedRoot` para não ler através de link para fora da pasta.
- Atende: RN-01 a RN-04, RN-06 a RN-08; CA-01 a CA-06 (com CA-03a e CA-05a), CA-08 a CA-12.
- Pronto quando: os testes provam cada caso: arquivo na raiz e só na pasta de documentação (não cria, não registra, aviso com o caminho encontrado, a forma de forçar e o lembrete de que forçar sobrescreve os outros conflitos); nome com maiúsculas trocadas; nome sem extensão na lista do item; criação com a opção de forçar, com o arquivo do projeto intacto; nova execução depois de forçar (os dois ficam e o aviso volta); arquivo do kit já instalado e intocado mais o arquivo do projeto (os dois ficam, com aviso); segunda execução sem mudança de arquivo e com o aviso repetido; pasta com o mesmo nome e nome só parecido não contam; arquivo do usuário no mesmo caminho da pasta do GitHub mais o da raiz segue o comportamento atual; arquivos da raiz e da pasta de documentação iguais byte a byte com e sem a opção de forçar. O teste atual "arquivos de contribuição em outros lugares e outros arquivos do GitHub ficam intocados, com ou sem --force" é reescrito porque a regra mudou (antes exigia nenhum aviso; agora exige o aviso e o arquivo do kit não criado sem a opção de forçar), e a mudança é citada no relatório. Todos os outros testes atuais passam sem alteração.
- Teste: integração. Deve falhar primeiro "arquivo de contribuição do projeto na raiz impede a criação do do kit e gera aviso" (hoje o arquivo é criado sem aviso), seguido de "nome com maiúsculas trocadas na pasta de documentação também impede a criação".
- Gate: `node scripts/test-failures.js tests/github-files.test.js`, `node scripts/test-failures.js tests/ai-sync.test.js`, `node scripts/test-failures.js tests/symlinks.test.js` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit d15eea2, junto com a T3 por dividirem o mesmo arquivo de teste, e ajuste do aviso ao adotar o arquivo do kit em 59f561b; gate final: lint, testes com 2432 aprovados e checagem do catálogo passaram)

### T3 Conferir a lista de lugares do GitHub na checagem do catálogo

- O quê: a checagem do catálogo reprova item do GitHub cuja lista de lugares não seja uma lista de caminhos relativos, dentro do repositório e fora da pasta de configuração do GitHub.
- Onde: `bin/ai-sync.js` (`githubTargetErrors` ou função irmã chamada em `runCheck`, e a recusa antes de copiar em `refuseInvalidGithubTargets`). Testes em `tests/github-files.test.js`, junto dos testes atuais do `--check`.
- Dev: Dev Backend
- Depende de: T2 (mesmo arquivo, commit em ordem)
- Reaproveita: `isInsideGithubDir`, o formato de mensagem `github/<nome>: ...` e o `checkWith` dos testes.
- Atende: RN-09; CA-13.
- Pronto quando: os testes provam que a checagem aprova item com lista válida e item sem lista, e reprova, com a mensagem do item e do problema, lista que não é lista de textos, caminho absoluto, caminho com `..` e caminho dentro de `.github/`. Os testes atuais do `--check` continuam passando.
- Teste: integração. Deve falhar primeiro "--check reprova lista de lugares do GitHub com caminho absoluto".
- Gate: `node scripts/test-failures.js tests/github-files.test.js`, `node bin/ai-sync.js --check` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit d15eea2, junto com a T2 por dividirem o mesmo arquivo de teste; gate final: lint, testes com 2432 aprovados e checagem do catálogo passaram)

### T4 Registrar no catálogo onde o GitHub também procura cada arquivo

- O quê: o item do arquivo de contribuição passa a listar a raiz e a pasta de documentação, e o item do modelo de pull request também, com cada nome que o GitHub reconhece escrito na lista.
- Onde: `catalog.json` (`github.contributing.alternatives` com `CONTRIBUTING.md`, `CONTRIBUTING`, `CONTRIBUTING.txt`, `docs/CONTRIBUTING.md`, `docs/CONTRIBUTING` e `docs/CONTRIBUTING.txt`; `github.pull-request-template.alternatives` com `pull_request_template.md`, `pull_request_template.txt`, `docs/pull_request_template.md` e `docs/pull_request_template.txt`). Testes em `tests/contributing.test.js` e `tests/pull-request-template.test.js`. Rodar `npm run sync` e incluir no commit o que for regenerado, se algo mudar.
- Dev: Dev Backend
- Depende de: T2, T3
- Reaproveita: os testes com o catálogo real (`copyKit` e `h.repoRoot`).
- Atende: RN-01, RN-04, RN-05, RN-09; CA-01, CA-03a, CA-07, CA-08, CA-13, CA-14.
- Pronto quando: com o catálogo real, os testes provam que um arquivo de contribuição na raiz impede a criação do do kit, que um arquivo de contribuição sem extensão na pasta de documentação também impede, e que um modelo de pull request em texto puro na pasta de documentação, com nome em maiúsculas, impede a criação do modelo do kit, enquanto o outro arquivo e os modelos de issue são criados; a checagem do catálogo passa; `npm run sync` não deixa mudança. O teste atual "modelos em outros lugares e outros arquivos do GitHub ficam intocados, com ou sem --force" é reescrito porque a regra mudou, mantendo a parte da pasta de vários modelos e das automações sem aviso, e a mudança é citada no relatório. O teste de nome em maiúsculas dentro da pasta do GitHub não muda.
- Teste: integração. Deve falhar primeiro "o catálogo real não cria o arquivo de contribuição quando o projeto tem o seu na raiz".
- Gate: `node scripts/test-failures.js tests/contributing.test.js`, `node scripts/test-failures.js tests/pull-request-template.test.js`, `node scripts/test-failures.js tests/self-sync.test.js`, `node bin/ai-sync.js --check` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit a3fca30; gate final: lint, testes com 2432 aprovados e checagem do catálogo passaram)

### T5 [P] Explicar o caso na documentação e criar a nota de mudança

- O quê: a documentação diz que o sincronizador não cria o arquivo de contribuição nem o modelo de pull request quando o projeto já tem o seu na raiz ou na pasta de documentação, que ele avisa, como pedir a criação mesmo assim e o que acontece em projeto que já tem os dois; a nota de mudança registra a correção.
- Onde: `README.md` (os parágrafos do arquivo de contribuição e do modelo de pull request, que hoje dizem que arquivos em outros lugares não são tocados, com os nomes aceitos, e a linha da opção de forçar, lembrando que ela também sobrescreve os outros arquivos em conflito), `.claude/CLAUDE.md` (a linha do `bin/ai-sync.js` e a do `catalog.json`, citando o campo da lista de lugares) e um arquivo novo em `.changeset/` com `"@felipe-sant/claude-kit": patch` (correção, decisão D-01) e uma ou duas linhas em português simples.
- Dev: Dev Backend
- Depende de: nada (o comportamento está fixado nas regras e critérios)
- Reaproveita: o texto atual do README e do `CLAUDE.md`.
- Atende: RN-03, RN-06, RN-10; CA-15.
- Pronto quando: o README e o `CLAUDE.md` descrevem o comportamento novo sem contradizer o antigo texto; a nota passa nos testes de contrato.
- Teste: nenhum novo (só texto). Valem os testes de contrato existentes.
- Gate: `node scripts/test-failures.js tests/package-contract.test.js`, `node scripts/test-failures.js tests/changeset-check-workflow.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 2739c1a; gate final: lint, testes com 2432 aprovados e checagem do catálogo passaram)

## Decisões

Respostas do dono no comentário da issue #286.

- D-01: Pedir a criação mesmo assim usa a opção de forçar que já existe, sem opção nova. A nota de mudança é de correção (patch). O aviso e a documentação lembram que forçar também sobrescreve os outros arquivos em conflito. Reflete em RN-03, CA-01, CA-15 e T5.
- D-02: No projeto que já recebeu o arquivo do kit e tem o próprio, o sincronizador mantém os dois e só avisa. Reflete em RN-06 e CA-05.
- D-03: Contam também os nomes sem extensão e em texto puro que o GitHub reconhece, sem diferenciar maiúsculas: para o arquivo de contribuição, "CONTRIBUTING.md", "CONTRIBUTING" e "CONTRIBUTING.txt"; para o modelo de pull request, "pull_request_template.md" e "pull_request_template.txt"; os dois na raiz e na pasta de documentação, cada nome escrito na lista do catálogo. Reflete em RN-04, CA-03a, CA-07 e T4.
- D-04: O aviso continua em toda sincronização enquanto os dois arquivos existirem, inclusive depois de forçar. Reflete em RN-06 e CA-05a.
- D-05: O modelo de pull request é tratado igual ao arquivo de contribuição, qualquer que seja a ordem de preferência do GitHub. Reflete em RN-05.
- D-06: A diferença só de maiúsculas dentro da pasta de configuração do GitHub fica com a issue #243, já na principal e nesta branch; vale o que ela definiu. Reflete em Fora do escopo.

## Dúvidas

Nenhuma.
