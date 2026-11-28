# Levar o modelo de descrição de pull request para os repositórios pelo sincronizador

> Status: implementada (reviewer aprovou na conferência final, no commit e5dd7eb, sem achado bloqueante em aberto)
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/177-modelo-de-pull-request
> Criada em: 2026-11-28

## Objetivo

Hoje a estrutura da descrição de pull request existe só como regra para os agentes. Quem abre um pull request à mão no GitHub começa com a descrição em branco e costuma esquecer partes. Esta tarefa faz o sincronizador levar para cada repositório um modelo de descrição de pull request, que o GitHub usa para abrir todo pull request já preenchido com as seções do time: o que muda, como foi verificado e observações, mais o lembrete da linha que fecha a issue.

O modelo é entregue pelo mesmo caminho criado na issue #176 para o arquivo de contribuição, sem mudar o jeito de entregar. O próprio claude-kit também passa a ter o modelo, gerado e guardado como o arquivo de contribuição.

## Regras

- RN-01: O sincronizador entrega um modelo de descrição de pull request na pasta de configuração do GitHub do repositório, com o nome que o GitHub reconhece para o modelo padrão de pull request. Fonte: issue #177 e decisão do usuário.
- RN-02: O modelo traz as seções "O que muda", "Como foi verificado" e "Observações", nessa ordem, que é a ordem da regra de padrão de pull request do claude-kit. Fonte: issue #177 e decisão do usuário.
- RN-03: O modelo lembra de incluir a linha que fecha a issue quando o pull request conclui uma. Fonte: issue #177 e decisão do usuário.
- RN-04: A fonte única das seções e do lembrete é a regra de padrão de pull request. O modelo não pode divergir dela: se a regra mudar as seções, a ordem ou a linha que fecha a issue e o modelo não acompanhar, a verificação automática do projeto reprova. O modelo não copia as explicações da regra. Fonte: decisão do usuário.
- RN-05: O texto da regra de padrão de pull request não muda para servir de modelo. Fonte: decisão do usuário (fora de escopo mudar o texto das regras).
- RN-06: O modelo fica em português. Fonte: decisão do usuário.
- RN-07: O modelo vale para qualquer projeto, de qualquer stack, na sincronização sem perfil, e entra em todos os perfis: `default`, `frontend`, `backend` e `tooling`. Ele fica registrado no catálogo e nos perfis como qualquer outro item. Fonte: issue #177 e decisão do usuário.
- RN-08: Só conta como conflito um arquivo no mesmo caminho em que o sincronizador entregaria. Modelos de pull request em outros lugares (na raiz, na pasta de documentação, na pasta de vários modelos do GitHub ou com outro nome) não são tocados, não são tratados como conflito e não geram aviso. Fonte: decisão do usuário.
- RN-09: Se o repositório já tem um modelo próprio nesse caminho, o sincronizador não o apaga nem sobrescreve: avisa o conflito e só troca o arquivo com a opção de forçar. Fonte: issue #177 e decisão do usuário.
- RN-10: Um modelo entregue pelo sincronizador e não alterado é atualizado quando o claude-kit muda e removido quando o item sai do catálogo ou deixa de valer para o projeto. Fonte: issue #177 e decisão do usuário.
- RN-11: Um modelo entregue e depois editado pelo usuário é mantido e gera aviso, tanto quando há versão nova quanto quando o item sai do catálogo. Fonte: decisão do usuário.
- RN-12: O sincronizador nunca apaga a pasta de configuração do GitHub nem qualquer outro arquivo que o usuário tenha nela. Fonte: decisão do usuário (garantia inegociável).
- RN-13: O claude-kit, que sincroniza a si mesmo com o perfil `tooling`, passa a ter o modelo gerado e guardado no repositório já nesta tarefa, tratado como gerado: ninguém o edita à mão, e a conferência de sincronia (no CI e no gancho de commit) reprova quando ele falta ou está desatualizado. Fonte: decisão do usuário.
- RN-14: O que o sincronizador já entrega (a pasta do Claude e o arquivo de contribuição) continua igual. Fonte: garantia inegociável do sincronizador.

## Critérios de aceite

- CA-01: QUANDO o sincronizador roda pela primeira vez em um repositório sem modelo de pull request na pasta do GitHub ENTÃO ele DEVE criar o modelo com o conteúdo idêntico ao modelo do claude-kit, listá-lo como criado e registrá-lo no controle do que instalou. Cobre RN-01, RN-06.
- CA-02: QUANDO o sincronizador roda sem perfil em um projeto sem stack reconhecida ou em um projeto React ENTÃO ele DEVE entregar o modelo. Cobre RN-07.
- CA-03: QUANDO o sincronizador roda com qualquer um dos perfis `default`, `frontend`, `backend` ou `tooling` ENTÃO ele DEVE entregar o modelo. Cobre RN-07.
- CA-04: QUANDO o modelo é comparado com a regra de padrão de pull request ENTÃO ele DEVE ter como títulos de seção exatamente os da regra, na mesma ordem, sem nenhuma outra seção, e a comparação DEVE reprovar se a regra ganhar, perder ou reordenar uma seção sem o modelo acompanhar. Cobre RN-02, RN-04, RN-05.
- CA-05: QUANDO o modelo é lido ENTÃO ele DEVE trazer a linha que fecha a issue exatamente como a regra a escreve, junto de um texto visível que diz para trocar pelo número da issue ou apagar a linha quando o pull request não conclui uma issue, e a comparação DEVE reprovar se a regra mudar essa linha sem o modelo acompanhar. Cobre RN-03, RN-04.
- CA-06: QUANDO o modelo é lido ENTÃO ele NÃO DEVE conter as explicações de cada seção que estão na regra, nem comentários escondidos. Cobre RN-04.
- CA-07: QUANDO o repositório já tem um modelo próprio e diferente no mesmo caminho ENTÃO o sincronizador NÃO DEVE alterá-lo, DEVE listá-lo como deixado como estava e DEVE avisar que há uma versão disponível no claude-kit. Cobre RN-09.
- CA-08: QUANDO o repositório já tem um modelo próprio no mesmo caminho e o sincronizador roda com a opção de forçar ENTÃO ele DEVE substituí-lo, listá-lo como sobrescrito e passar a acompanhá-lo. Cobre RN-09.
- CA-09: QUANDO o repositório já tem no mesmo caminho um modelo idêntico ao do claude-kit ENTÃO o sincronizador DEVE passar a acompanhá-lo sem alterá-lo. Cobre RN-09, RN-10.
- CA-10: QUANDO o repositório tem modelos de pull request em outros lugares (na raiz, na pasta de documentação, na pasta de vários modelos do GitHub) ou outros arquivos na pasta do GitHub (automações, arquivo de contribuição do usuário) ENTÃO o sincronizador NÃO DEVE alterá-los nem removê-los, com ou sem a opção de forçar, e NÃO DEVE avisar conflito sobre eles. Cobre RN-08, RN-12.
- CA-11: QUANDO o modelo foi entregue, ninguém o alterou e o modelo muda no claude-kit ENTÃO o sincronizador DEVE atualizá-lo e listá-lo como atualizado. Cobre RN-10.
- CA-12: QUANDO o modelo foi entregue e depois editado pelo usuário ENTÃO o sincronizador NÃO DEVE alterá-lo e DEVE avisar que ele foi editado, dizendo se há versão nova no claude-kit. Cobre RN-11.
- CA-13: QUANDO o item do modelo sai do catálogo e o modelo entregue não foi alterado ENTÃO o sincronizador DEVE removê-lo e listá-lo como removido, e a pasta do GitHub e o arquivo de contribuição DEVEM continuar existindo. Cobre RN-10, RN-12.
- CA-14: QUANDO o item do modelo sai do catálogo e o modelo entregue foi editado pelo usuário ENTÃO o sincronizador NÃO DEVE removê-lo e DEVE avisar que o manteve. Cobre RN-11.
- CA-15: QUANDO o sincronizador roda de novo sem mudança no claude-kit nem no repositório ENTÃO nada DEVE mudar, inclusive na pasta do GitHub. Cobre RN-10.
- CA-16: QUANDO o sincronizador roda depois da mudança ENTÃO o que ele entrega na pasta do Claude e o arquivo de contribuição DEVEM continuar iguais a antes, e a suíte existente DEVE continuar passando, salvo os testes que conferem a lista de arquivos gerados do próprio claude-kit, que mudam de propósito para incluir o modelo. Cobre RN-14.
- CA-17: QUANDO a checagem do catálogo roda sobre o catálogo e os perfis do claude-kit ENTÃO ela DEVE passar. Cobre RN-07.
- CA-18: QUANDO a checagem de formato roda com o arquivo-fonte do modelo na pasta de modelos ENTÃO ela DEVE aceitá-lo, e DEVE continuar reprovando um arquivo que não seja de configuração nem de texto em formato markdown nessa pasta. Cobre RN-01.
- CA-19: QUANDO o claude-kit sincroniza a si mesmo ENTÃO ele DEVE ganhar o modelo na pasta do GitHub, idêntico ao modelo do claude-kit e registrado, e os outros arquivos da pasta do GitHub dele (arquivo de contribuição, automações e o agente de issues) DEVEM continuar iguais. Cobre RN-12, RN-13.
- CA-20: QUANDO o modelo gerado do claude-kit falta ou está diferente do que a sincronização produz ENTÃO o teste de sincronia do CI DEVE reprovar, e o gancho de commit DEVE recusar o commit por caminhos que não o inclua atualizado, com a orientação que já dá hoje. Cobre RN-13.
- CA-21: QUANDO o modelo muda no claude-kit e o commit é feito sem caminhos ENTÃO o gancho de commit DEVE regenerar e incluir no commit o modelo gerado, e nenhum outro arquivo da pasta do GitHub que não seja gerado. Cobre RN-13.
- CA-22: QUANDO o gancho de commit roda em um estado em que o modelo gerado ainda não existe nem está registrado ENTÃO ele NÃO DEVE falhar por causa disso. Cobre RN-13, RN-14.

## Critérios de sucesso

- Em um repositório novo, uma única sincronização cria o modelo, e o próximo pull request aberto à mão no GitHub já vem com as três seções e o lembrete da issue.
- Se a regra de padrão de pull request mudar as seções e ninguém atualizar o modelo, o CI do claude-kit reprova.
- Nenhum arquivo do usuário é apagado ou sobrescrito sem a opção de forçar, o que os testes de arquivo novo, editado, próprio do usuário e retirado do catálogo comprovam.
- O próprio claude-kit passa a abrir pull requests com o modelo, sempre em dia com a fonte, garantido pelo CI e pelo gancho de commit.
- O sincronizador não muda: o modelo entra só como item novo no catálogo e nos perfis.
- `npm run lint` e `npm test` passam no CI.

## Fora do escopo

- Mudar o texto de qualquer regra existente, inclusive da regra de padrão de pull request: decisão do usuário.
- Versão em inglês do modelo: decisão do usuário.
- Outros arquivos do GitHub, como dono de código e automações: decisão do usuário.
- Modelos de issue: issue #178.
- Vários modelos de pull request (a pasta de modelos do GitHub) e modelo escolhido por link: não pedido.
- Copiar para o modelo as explicações de cada seção que estão na regra: duplicaria o texto e divergiria a cada mudança da regra (RN-04).
- Tratar como conflito, ou avisar sobre, modelos de pull request em outros caminhos: decisão do usuário.
- Barrar na entrega destinos que se sobrepõem e tratar a pasta do GitHub como atalho (link simbólico) para fora do repositório: avaliados no Desenho e propostos para a issue #178.

## Desenho

### Onde fica a fonte do modelo (decidido: opção A)

A regra de padrão de pull request é um documento de regra: tem o título "# Padrão de pull request e comentários", as explicações e a seção de comentários. Entregá-la como está não serve de modelo, e mudar o texto dela está fora do escopo (RN-05). Foram avaliadas três opções:

| Opção | Como funciona | Custo e risco |
| --- | --- | --- |
| A. Arquivo-modelo próprio em `templates/` com teste de conformidade (recomendada) | `templates/pull-request.md` traz só os três títulos e o lembrete. Um teste lê a regra e prova que os títulos e a ordem do modelo são os da regra e que a linha `Closes #<número>` da regra está no modelo. | Os três títulos existem em dois arquivos, mas qualquer divergência reprova o CI. O sincronizador não muda. Só a checagem de formato precisa aceitar `.md` em `templates/`. |
| B. Modelo derivado da regra na entrega | O `ai-sync` extrai o bloco de títulos da regra e monta o modelo na hora. | Muda o mecanismo: `syncFiles` compara o hash do arquivo-fonte e copia o arquivo com `copyFileSync`, e passaria a ter de lidar com conteúdo gerado em memória, com efeito no registro, na adoção e na atualização. Depende de ler o formato da regra em tempo de execução em todos os repositórios, o que é frágil. "Conteúdo idêntico à fonte" deixa de valer como no arquivo de contribuição. |
| C. Fonte em uma pasta nova `github/` | Igual à A, mas em pasta própria do grupo. | Exige mudar a lista `files` do `package.json` e o teste de contrato do pacote, que confere a lista exata, e a lista de fontes sincronizadas citada no `agents/sdd.md`, no `CLAUDE.md` e nas mensagens do gancho. `templates/` já é publicada e já é citada em todos esses lugares. |

Decisão do usuário: opção A. A fonte única continua sendo a regra (RN-04) porque o teste de conformidade deriva os títulos e a linha de fechamento da própria regra, sem lista fixa no teste. O preço é repetir três títulos, que o CI protege. Nada fora de `syncFiles` lê `templates/` inteira (só `applySettings`, pelos nomes do grupo `settings`), então o arquivo novo não afeta a configuração do Claude.

### Conteúdo proposto do modelo

Sem comentários escondidos (a regra de não escrever comentários vale para qualquer arquivo), sem as explicações da regra e com o lembrete como texto visível dentro de "Observações", para não virar uma quarta seção:

```markdown
## O que muda

## Como foi verificado

## Observações

Se este pull request conclui uma issue, troque `<número>` pelo número dela na linha abaixo. Se não conclui, apague a linha.

Closes #<número>
```

O texto do lembrete é o padrão proposto, aprovado pelo usuário.

### Catálogo e perfis

```json
"github": {
  "contributing": { "...": "sem mudança" },
  "pull-request-template": {
    "path": "templates/pull-request.md",
    "target": ".github/pull_request_template.md",
    "applies": ["all"],
    "description": "Modelo de descrição de pull request do GitHub com as seções do padrão de pull request."
  }
}
```

- Os quatro perfis passam a ter `"github": ["contributing", "pull-request-template"]`.
- O `--check` já valida o item novo (fonte existe, `applies`, `description`, `target` dentro de `.github/`, sem repetição nem sobreposição). O aviso de arquivo não registrado só percorre as pastas dos grupos, então `templates/pull-request.md` não gera aviso.

### Teste de conformidade com a regra

- Lê a regra de padrão de pull request, pega a seção "## Descrição do pull request" e, nela, o primeiro bloco cercado por três crases. Os títulos de nível 2 desse bloco são a lista esperada.
- Os títulos de nível 1 e 2 do modelo têm de ser exatamente essa lista, na mesma ordem.
- A linha de fechamento é tirada da regra (o trecho entre crases que começa com `Closes #`) e tem de aparecer como linha própria no modelo.
- O modelo não pode ter `<!--` nem nenhuma das frases explicativas da regra.
- Nada é fixado no teste: mudar a regra sem mudar o modelo reprova.

### Caminho com outra caixa de letra

O GitHub também reconhece `.github/PULL_REQUEST_TEMPLATE.md`. No Linux, onde o CI roda, é outro caminho: pela RN-08 o sincronizador não o toca nem avisa. Em sistema de arquivos que não diferencia maiúsculas (macOS, Windows), é o mesmo arquivo: cai no tratamento de conflito normal (mantido com aviso, só troca com a opção de forçar), e a garantia de nunca sobrescrever vale igual. Os testes que conferem "sem aviso" para esse nome só rodam onde o sistema de arquivos diferencia maiúsculas, para não falhar no macOS.

### Sincronia do próprio claude-kit

- O `npm run sync` passa a gerar `.github/pull_request_template.md`, e o registro `.claude/claude-kit.lock.json` ganha essa chave. Os dois são commitados.
- `GENERATED_PATHS` em `.githooks/check-sync.js` e a lista do `git add -A --` em `.githooks/pre-commit` passam a incluir `.github/pull_request_template.md`, só o arquivo, nunca a pasta `.github`.
- No gancho, a checagem de existência que hoje vale só para o arquivo de contribuição vira um laço sobre os dois arquivos gerados do GitHub, porque `git add -A -- <caminho>` falha com o caminho inexistente e o gancho roda com `set -e`.
- `generatedPaths` em `tests/self-sync.test.js` espelha `GENERATED_PATHS`. `copiedPaths` só ganha o caminho novo na tarefa que registra o item, como aprendido na #176.
- Testes existentes de `tests/self-sync.test.js` mudam de propósito, por causa da regra nova (RN-13): o teste estático que diz que só o arquivo de contribuição é gerado do GitHub, e o que restringe quais arquivos de `.github` podem entrar no commit. Não é teste alterado para passar.
- O auxiliar que monta o repositório de teste sem o arquivo de contribuição apaga a pasta `.github` e o grupo `github` inteiro. O teste do CA-22 precisa de montagem própria, com o modelo, o item e o nome nos perfis ausentes e o arquivo de contribuição presente.

### Pendências da revisão da #176

1. Destinos que se sobrepõem só são barrados no `--check`, não na entrega. Proposta: não mudar a entrega nesta tarefa e levar a decisão para a #178. Motivos: os dois destinos desta tarefa são arquivos distintos, sem sobreposição possível; o catálogo publicado passa pelo `--check` em todo PR (o teste do arquivo de contribuição roda o `--check` no catálogo real); e a #178 traz o primeiro item de pasta (modelos de issue), que é quando a sobreposição por prefixo vira risco real. Barrar na entrega seria reaproveitar `githubTargetErrors` sobre os itens escolhidos em `desiredFiles`, poucas linhas, e cabe melhor junto do item de pasta.
2. `.github` como atalho (link simbólico) para fora do repositório não é tratado: o sincronizador escreveria pelo atalho. Proposta: fica para a #178, como já registrado na especificação da #176. A pasta `.claude` também não é tratada, então uma correção só deve cobrir as duas. Esta tarefa não cria um tipo novo de exposição: o arquivo de contribuição já é entregue no mesmo lugar.

## Plano de execução

Um único dev (Dev Backend). Fontes do conteúdo sincronizado nesta tarefa: `templates/`, `catalog.json` e `profiles/`, tocadas só pela T4 e pela T5, que seguem em ordem fixa de commit: a T5 só começa depois do commit da T4. A T1 (checagem de formato), a T2 (gancho e teste de sincronia) e a T3 (documentação e nota) não mexem em fonte sincronizada nem nos mesmos arquivos entre si.

- Fase 1 (paralelo): T1 [P], T2 [P], T3 [P]
- Fase 2 (sequencial): T4
- Fase 3 (sequencial): T5
- Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint` (oxlint e checagem de formato do conteúdo), `npm test` (suíte completa), `node bin/ai-sync.js --check` e `npm pack --dry-run`. Ao fim da fase 3, também:
  - `npm run sync` seguido de `git status --short` sem nenhuma mudança (o gerado já está commitado), e `diff .github/pull_request_template.md templates/pull-request.md` sem diferença, na própria worktree;
  - `git diff 77cbec0 --stat -- .github` mostrando só `.github/pull_request_template.md` (a branch parte da #176, ainda não mesclada; contra a `main` o `.github/CONTRIBUTING.md` também aparece, e isso é esperado);
  - a sincronização em pasta temporária com arquivos do usuário na pasta do GitHub:
  `T=$(mktemp -d) && mkdir -p "$T/.github/workflows" && echo x > "$T/.github/workflows/ci.yml" && node bin/ai-sync.js "$T" && ls -R "$T/.github" && diff "$T/.github/pull_request_template.md" templates/pull-request.md; rm -rf "$T"`
- O projeto não tem typecheck, build nem formatador (JavaScript sem compilação): o gate é testes, lint e a checagem do catálogo.

## Tarefas

### T1 [P] Aceitar o modelo em markdown na pasta de modelos

- O quê: a checagem de formato aceita arquivo `.md` em `templates/` e continua reprovando os outros tipos que não sejam `.json`.
- Onde: `lint/content.js` (laço de `templates/` em `lintContent`) e `tests/content.test.js`.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `lintContent` e o fixture de `tests/content.test.js`.
- Atende: CA-18.
- Pronto quando: um `templates/pull-request.md` no fixture passa; `templates/settings.txt` continua reprovado com a mensagem atual; os `.json` continuam passando pela checagem de configuração.
- Teste: unitário com `node --test`. Deve falhar primeiro "modelo em markdown na pasta de modelos é aceito".
- Gate: `node --test tests/content.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit c3347a8; a checagem de formato aceita .md em templates/; vermelho: "modelo em markdown na pasta de modelos é aceito" falhou com "modelo deve ser um arquivo .json"; o teste do .txt reprovado continua passando; gate da fase 1: 855 testes passando e 0 falhando, lint, --check, npm pack e sync sem mudança ok)

### T2 [P] Tratar o modelo de pull request como gerado no gancho de commit

- O quê: o gancho de commit e a conferência de sincronia passam a tratar `.github/pull_request_template.md` como gerado, sem falhar enquanto ele ainda não existe.
- Onde: `.githooks/pre-commit` (laço de existência sobre os arquivos gerados do GitHub e lista do `git add -A --`), `.githooks/check-sync.js` (`GENERATED_PATHS`) e `tests/self-sync.test.js` (`generatedPaths`, o teste estático do gancho e o teste do CA-22). `copiedPaths` fica para a T5.
- Dev: Dev Backend
- Depende de: nada
- Reaproveita: `readGenerated` e `listFiles` do `check-sync.js`, que já ignoram caminho inexistente, `makeHookedRepo` e a checagem de existência atual do arquivo de contribuição.
- Atende: RN-13, RN-14; CA-16, CA-20 (parte do gancho), CA-22.
- Pronto quando: as duas listas citam `.github/pull_request_template.md` (só o arquivo, nunca a pasta); o gancho só passa cada arquivo gerado do GitHub ao `git add` quando ele existe ou está no índice; o teste estático, renomeado para tratar os dois arquivos gerados do GitHub, confere os dois caminhos; um commit sem caminhos no repositório de teste, sem o modelo, sem o item e sem o nome nos perfis, mas com o arquivo de contribuição, passa sem erro e leva só o arquivo alterado; os demais testes de `tests/self-sync.test.js` continuam passando.
- Teste: integração com `node --test`. Deve falhar primeiro "o hook e a conferência de sincronia tratam os arquivos gerados do GitHub", seguido de "commit sem caminhos passa quando o modelo de pull request não existe nem está no catálogo".
- Gate: `node --test tests/self-sync.test.js` e `npm run lint`.
- Modelo: padrao
- Status: feita (commit cc9f176; o gancho e a conferência de sincronia tratam o modelo de PR como gerado; vermelho: "o hook e a conferência de sincronia tratam só os arquivos gerados do GitHub" falhou com AssertionError; o teste novo de commit sem o modelo falha com `git add` fixo e passa com o gancho real; gate da fase 1: 855 testes passando e 0 falhando, lint, --check, npm pack e sync sem mudança ok)

### T3 [P] Documentar o modelo e criar a nota de mudança

- O quê: o README diz que o sincronizador entrega o modelo de pull request, onde e como trata conflito; o `CLAUDE.md` passa a dizer que `templates/` também guarda o modelo de pull request e que o `.github/pull_request_template.md` deste repositório é gerado; a nota de mudança é minor.
- Onde: `README.md` (parágrafo do arquivo de contribuição), `.claude/CLAUDE.md` (linha de `templates/` e de `catalog.json` na tabela de estrutura, e a regra que diz que o `.claude/` e o `.github/CONTRIBUTING.md` são gerados) e uma nota nova em `.changeset/` com nome único (por exemplo `modelo-de-pull-request.md`), com `"@felipe-sant/claude-kit": minor` e corpo de uma ou duas linhas em português simples.
- Dev: Dev Backend
- Depende de: nada (o contrato está fixado no Desenho)
- Reaproveita: o texto atual do README e do `CLAUDE.md`.
- Atende: RN-01, RN-09, RN-13; Critérios de sucesso.
- Pronto quando: o README cita o modelo, o caminho e o comportamento em conflito; o `CLAUDE.md` descreve `templates/` com o modelo e trata o arquivo gerado; a nota passa no teste de contrato das notas.
- Teste: nenhum novo (só texto). Valem os testes de contrato existentes.
- Gate: `node --test tests/package-contract.test.js` e `npm run lint`.
- Modelo: economico
- Status: feita (commit 1abbe5c; README, CLAUDE.md e nota de mudança minor; gate da fase 1: 855 testes passando e 0 falhando, lint, --check, npm pack e sync sem mudança ok)

### T4 Criar o modelo e provar que ele segue a regra

- O quê: o arquivo-fonte do modelo é criado com o conteúdo do Desenho, e um teste prova que os títulos, a ordem e a linha de fechamento vêm da regra de padrão de pull request.
- Onde: `templates/pull-request.md` e um arquivo de teste novo, `tests/pull-request-template.test.js`.
- Dev: Dev Backend
- Depende de: T1 (a checagem de formato precisa aceitar o arquivo)
- Reaproveita: `h.repoRoot` e `h.read` de `tests/helpers.js`.
- Atende: RN-02 a RN-06; CA-04, CA-05, CA-06.
- Pronto quando: os testes provam, lendo a regra real, que os títulos do modelo são exatamente os do bloco da regra e na mesma ordem; que a linha de fechamento da regra aparece como linha própria no modelo, com o texto do lembrete; que o modelo não tem comentário escondido nem as frases explicativas da regra; e que a comparação reprova uma cópia da regra com uma seção a mais, a menos ou fora de ordem (a função de comparação recebe o texto da regra e do modelo, para o teste usar uma versão alterada sem mexer na regra real). A regra de padrão de pull request não muda.
- Teste: unitário com `node --test`. Deve falhar primeiro "o modelo de pull request tem as seções da regra na mesma ordem" (o arquivo ainda não existe).
- Gate: `node --test tests/pull-request-template.test.js tests/content.test.js`, `npm run lint` e `node bin/ai-sync.js --check` (sem aviso novo).
- Modelo: padrao
- Status: feita (commit 8957636; modelo templates/pull-request.md e teste de conformidade contra a regra real; vermelho: 8 testes de tests/pull-request-template.test.js falharam com ENOENT, o primeiro "o modelo de pull request tem as seções da regra na mesma ordem"; 4 testes de reprovação com cópia alterada da regra; correção da revisão no commit e5dd7eb: o primeiro teste confere só que a lista de títulos da regra não é vazia, e a comparação completa segue em templateErrors e nos 4 testes de reprovação; gate após a revisão: 884 testes passando e 0 falhando, lint, --check e sync sem mudança; gate final: 883 testes passando e 0 falhando, lint, --check e npm pack ok, sync sem mudança)

### T5 Registrar o modelo no catálogo e nos perfis

- O quê: o catálogo ganha o item `github.pull-request-template` com destino `.github/pull_request_template.md`, os quatro perfis passam a listá-lo e o claude-kit commita o modelo gerado.
- Onde: `catalog.json`, `profiles/default.json`, `profiles/frontend.json`, `profiles/backend.json`, `profiles/tooling.json`. Testes em `tests/pull-request-template.test.js` e em `tests/self-sync.test.js` (`copiedPaths` ganha `.github/pull_request_template.md`, mais os testes de ponta a ponta do gancho e o ajuste do teste que restringe os arquivos de `.github` no commit). Gerados: `.github/pull_request_template.md` e `.claude/claude-kit.lock.json`, regenerados com `npm run sync`.
- Dev: Dev Backend
- Depende de: T2, T4 (a T5 só começa depois do commit da T4, porque as duas mexem em fonte sincronizada)
- Reaproveita: o registro de itens no catálogo e nos perfis, `h.makeTarget`, `h.run`, `h.removeItem`, `makeHookedRepo` e os testes do arquivo de contribuição como modelo.
- Atende: RN-01, RN-07 a RN-14; CA-01 a CA-03, CA-07 a CA-17, CA-19 a CA-21.
- Pronto quando: os testes provam, com o claude-kit real, que o item aponta para `templates/pull-request.md` com destino `.github/pull_request_template.md` e `applies` `["all"]`; que a sincronização sem perfil, sem stack e com React entrega o modelo idêntico à fonte; que os quatro perfis entregam; e, com uma cópia temporária do claude-kit real (bin, catálogo, fontes, perfis e `package.json`) para poder retirar o item: modelo novo criado e registrado; modelo próprio do usuário mantido com aviso; `--force` sobrescreve; modelo idêntico adotado; modelo intocado atualizado quando a fonte muda; modelo editado mantido com aviso de versão nova; item retirado e intocado removido, com a pasta `.github` e o arquivo de contribuição preservados; item retirado e editado mantido com aviso; modelos em outros lugares (raiz, `docs/`, `.github/PULL_REQUEST_TEMPLATE/`) e automações intocados com e sem `--force`, e o `.github/PULL_REQUEST_TEMPLATE.md` intocado e sem aviso só onde o sistema de arquivos diferencia maiúsculas; segunda execução sem mudanças. Também: `node bin/ai-sync.js --check` passa; o teste de sincronia reprova quando o modelo do repositório falta ou difere; no repositório de teste do gancho, mudar o modelo e commitar sem caminhos leva o modelo gerado e nenhum outro arquivo não gerado de `.github`, e o commit por caminhos sem o modelo atualizado é recusado. O commit leva as fontes, os testes, o `.github/pull_request_template.md` e o `.claude/claude-kit.lock.json` regenerados, e nenhum outro arquivo de `.github/`.
- Teste: integração com `node --test`. Deve falhar primeiro "a sincronização sem perfil entrega o modelo de pull request igual à fonte", seguido de "o perfil tooling entrega o modelo de pull request" e "item do modelo retirado do catálogo e intocado é removido sem tirar o arquivo de contribuição".
- Gate: `node --test tests/pull-request-template.test.js tests/self-sync.test.js tests/contributing.test.js tests/github-files.test.js`, `npm run lint`, `node bin/ai-sync.js --check`, e `npm run sync` sem deixar mudança em `git status --short` depois do commit.
- Modelo: padrao
- Status: feita (commit bfe2b63; item github.pull-request-template no catálogo e nos perfis, .github/pull_request_template.md gerado e commitado; vermelho: 15 testes falharam, por exemplo "a sincronização sem perfil entrega o modelo de pull request igual à fonte" e "o perfil tooling entrega o modelo de pull request"; gate final: 883 testes passando e 0 falhando, lint, --check e npm pack ok, sync sem mudança, modelo gerado igual à fonte, só esse arquivo novo em .github, pasta temporária preservou o ci.yml do usuário; não testado: o fluxo real em outros repositórios; sobreposição de destinos e link simbólico ficam para a #178; correção da revisão no commit b1a45a9: teste novo do PULL_REQUEST_TEMPLATE.md em maiúsculas do usuário, que fica intocado e sem aviso, com e sem --force, pulado onde o sistema ignora a caixa; sem vermelho natural porque o comportamento já existia, e a mutação que troca o destino do item no catálogo faz o teste falhar; gate após a revisão: 884 testes passando e 0 falhando, lint, --check e sync sem mudança)

## Pendências não bloqueantes

Apontadas na revisão, sem bloquear a entrega, e levadas para a issue #178:

- Pendente: a sobreposição de destinos entre itens do grupo `github` só é barrada pelo `--check`, não na entrega.
- Pendente: link simbólico em `.github` que aponta para fora do repositório não é tratado; a correção deve cobrir `.claude` junto.

## Dúvidas

### Product-owner

Nenhuma.

### Usuário

- Resolvida: texto do lembrete da linha que fecha a issue. O usuário aprovou o texto padrão proposto: dentro de "Observações", a frase "Se este pull request conclui uma issue, troque `<número>` pelo número dela na linha abaixo. Se não conclui, apague a linha." seguida da linha `Closes #<número>`.
- Resolvida: o usuário confirmou a opção A do Desenho (arquivo-modelo próprio em `templates/` com teste de conformidade com a regra), em vez de derivar o modelo da regra na entrega.
- Resolvida: o usuário confirmou que as duas pendências da revisão da #176 (barrar na entrega destinos que se sobrepõem e tratar `.github` como atalho para fora do repositório) ficam para a #178.
