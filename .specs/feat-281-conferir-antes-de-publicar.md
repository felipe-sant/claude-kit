# Conferir o kit antes de publicar e explicar como se adaptar a uma versão que quebra

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/281-conferir-antes-de-publicar
> Criada em: 2026-12-24

Issue: #281 de felipe-sant/claude-kit.

## Objetivo

Hoje as checagens rodam só no pull request, e a publicação confia que nada mudou depois. Como uma versão publicada não pode ser refeita com o mesmo número, a publicação passa a conferir tudo antes, na mesma execução. O histórico passa a dizer como se adaptar à 2.0.0, e as orientações do projeto passam a pedir isso em toda mudança que quebra.

## Regras

RN-01 a RN-05 vêm da issue #281. As demais são proposta da orchestrator, aprovadas pelo usuário em 2026-12-24.

- RN-01: Só publica se os testes, a checagem de estilo e a conferência do conteúdo do pacote passarem na mesma execução.
- RN-02: Se uma checagem falhar, nada é publicado, nenhuma versão é marcada e dá para tentar de novo depois da correção.
- RN-03: As permissões da publicação não aumentam, e as checagens rodam sem acesso à permissão de publicar.
- RN-04: A entrada da 2.0.0 no histórico diz como se adaptar.
- RN-05: As orientações do projeto pedem que toda nota de mudança que quebra diga como se adaptar.
- RN-06: A execução tem três etapas: decidir se há versão a lançar, checar e publicar. Só a última pode publicar, e ela decide de novo antes de agir.
- RN-07: As três etapas usam o mesmo commit. O pacote é montado de novo na publicação (ver D-05).
- RN-08: A etapa que publica não instala as dependências do projeto.

## Critérios de aceite

- CA-01: QUANDO há versão nova e todas as checagens passam ENTÃO o sistema DEVE publicar e depois criar a marca da versão e o Release, como hoje. (RN-01, RN-06)
- CA-02: QUANDO os testes, o estilo ou a conferência do conteúdo falham ENTÃO o sistema NÃO DEVE publicar nem criar marca ou Release. (RN-01, RN-02)
- CA-03: QUANDO as checagens rodam ENTÃO o sistema DEVE dar a elas só leitura do repositório, sem segredos e sem a permissão de publicar. (RN-03)
- CA-04: QUANDO a etapa de publicação roda ENTÃO o sistema DEVE usar as mesmas permissões de hoje, dadas só a ela, sem instalar as dependências do projeto. (RN-03, RN-08)
- CA-05: QUANDO um envio à versão principal não traz versão a lançar ENTÃO o sistema DEVE encerrar após a decisão, com sucesso, sem checar nem publicar. (RN-06)
- CA-06: QUANDO a falha foi passageira ENTÃO reexecutar DEVE checar de novo e publicar se tudo passar. (RN-02)
- CA-07: QUANDO a correção entra por pull request depois de uma falha ENTÃO o envio seguinte DEVE publicar a mesma versão sozinho. (RN-02)
- CA-08: QUANDO a versão já foi publicada, mas ficou sem Release ENTÃO uma nova tentativa DEVE criar só a marca e o Release, sem publicar de novo. (RN-02, RN-06)
- CA-09: QUANDO duas execuções coincidem ENTÃO o sistema DEVE manter a regra atual: uma por vez, sem cancelar a que está em andamento. (RN-02)
- CA-10: QUANDO alguém lê a entrada da 2.0.0 ENTÃO o histórico DEVE dizer o que fazer ao vir da 1.5 e o que muda no uso, e as notas dessa versão DEVEM continuar sendo extraídas inteiras. (RN-04)
- CA-11: QUANDO alguém escreve uma nota de mudança que quebra ENTÃO as orientações DEVEM pedir que ela diga como se adaptar. (RN-05)

## Como tentar de novo

- **Checagem falhou por motivo passageiro:** reexecutar.
- **Checagem falhou por erro real:** corrigir por pull request. A versão sai com a correção dentro, mas a nota da correção só aparece na versão seguinte.
- **Publicada sem Release:** reexecutar as etapas que falharam da mesma execução (o GitHub permite até 30 dias), para a marca ficar no commit publicado.

## Critérios de sucesso

- A próxima versão sai pelo fluxo novo, com as checagens visíveis na mesma execução.
- Não provado até essa execução real: a publicação confiável no npm com as etapas separadas.

## Fora do escopo

- Checar automaticamente se a nota que quebra diz como se adaptar.
- Corrigir um comportamento que já existe: se outro envio chegar antes de recuperar uma versão publicada sem Release, a marca fica no commit mais novo. Com esta mudança, ela também passa a esperar as checagens desse commit.
- Mudar a regra de concorrência: uma execução em espera continua sendo cancelada quando chega outra.
- Mexer no pull request de versão #259. Segundo a orchestrator, a automação o refaz a partir da versão principal e ele passa a conter o texto novo.

## Plano de execução

Um dev só (`dev-devops`). As tarefas não dividem arquivos nem mexem em conteúdo sincronizado.

- Fase 1 (paralelo): T1 [P], T2 [P], T3 [P], T4 [P]. Todas feitas.
- Gate de fase: `npm run lint`, `npm test`, `node bin/ai-sync.js --check`, `npm pack --dry-run` e o `actionlint` 1.7.12 com as opções do CI. O projeto não tem typecheck, build nem formatador.
- Resultado do gate de fase, relatado pelo dev-devops: passou, com lint, 2235 testes, checagem do `ai-sync`, pacote com 89 arquivos e `actionlint` 1.7.12.

## Tarefas

### T1 [P] Separar decisão, checagens e publicação

- O quê: dividir a publicação em três jobs, no mesmo arquivo, porque o npm confere o nome dele na publicação confiável.
- Onde: `.github/workflows/release.yml` e `tests/release-workflow.test.js`.
- Dev: dev-devops. Modelo: padrao.
- Depende de: nada.
- Reaproveita: `scripts/prepare-release.js` (só usa Node, tags e `npm view`) e `tests/package-install.test.js` (já recusa arquivo proibido ou ausente no pacote).
- Atende: RN-01, RN-02, RN-03, RN-06, RN-07, RN-08; CA-01 a CA-09.
- Pronto quando:
  - Todos os checkouts usam `ref: ${{ github.sha }}`, e o Node é o 22.
  - Decisão: `contents: read`, checkout com tags, `prepare-release.js` sem `npm ci`, saídas `publish` e `release`.
  - Checagens: só se `release` for `true`; `contents: read`, sem `id-token` nem segredos; `npm ci`, `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm pack --dry-run`.
  - Publicação: depende das duas e tem `if` próprio por `release`, sem `always()`; só ela tem `contents: write` e `id-token: write`; refaz o `prepare-release.js` com as tags, sem `npm ci`; mantém a instalação do npm `^11.5.1`, a publicação e o Release como hoje.
  - A concorrência não muda.
- Teste: unitário, sobre o texto do workflow. Falham primeiro os testes novos de permissões por job, dependência entre jobs, condição de cada um, comandos das checagens e ausência de `npm ci` na publicação. As asserções atuais que fixam o job único mudam porque a estrutura mudou; as demais proteções ficam. CA-06 a CA-08 dependem do GitHub: aqui só se confere a estrutura e os testes já existentes da decisão.
- Gate: `node --test tests/release-workflow.test.js tests/release-scripts.test.js tests/workflow-actions-version.test.js`, `npm run lint` e `actionlint`.
- Status: feita, no commit 7777cff. Antes da mudança, 17 de 21 testes falharam (ex.: "job não encontrado: decide"); 26 mutações, todas pegas. Gate de fase passou. O reviewer aprovou em 6067bf1; os acertos sugeridos por ele vieram depois, nos commits 3a531ca (cache automático desligado na publicação; passos e gatilhos fixados nos testes) e 7d7ca23 (teste que confundia a nova opção com cache). Gate final em 7d7ca23, relatado pelo dev-devops: lint, 2266 testes, checagem do `ai-sync` e `actionlint` 1.7.12 passaram

### T2 [P] Dizer como se adaptar à 2.0.0

- O quê: completar só a entrada 2.0.0 com o texto abaixo.
- Onde: `CHANGELOG.md`.
- Dev: dev-devops. Modelo: economico.
- Depende de: nada (D-01 respondida).
- Reaproveita: a entrada existente. O título é de nível 3, porque o extrator de notas corta no de nível 2, e não começa por número, porque a ferramenta insere a versão nova antes do primeiro título numerado.
- Atende: RN-04; CA-10.
- Pronto quando: o texto está na entrada 2.0.0, nenhuma outra linha mudou e `extractChangelogSection` devolve a seção com ele.
- Teste: nenhum, é texto. Conferir a extração por comando.
- Gate: `node --test tests/release-scripts.test.js` e `npm run lint`.
- Status: feita, no commit c857ae8, com o bloco logo abaixo do título da 2.0.0. Gate de fase passou

Texto aprovado:

```
### Como se adaptar ao vir da 1.5

- Atualize o pacote (`npm install --save-dev @felipe-sant/claude-kit@2`) e rode `npx ai-sync`.
- Se o `ai-sync` avisar conflito em um agente ou skill que você editou, ele não o troca: junte à mão as mudanças novas, ou rode com `--force`, que sobrescreve todos os arquivos em conflito.
- Abra uma sessão nova do Claude e rode `/team-setup`.
- O que muda no uso: os achados da revisão que bloqueiam são verificados por outro agente antes de voltarem ao dev, em no máximo 3 rodadas, e depois disso a decisão é sua. Nenhum comando, opção, agente, regra ou skill foi removido ou renomeado.
```

### T3 [P] Pedir a adaptação nas notas que quebram

- O quê: acrescentar a frase abaixo ao item sobre o arquivo da nota de mudança.
- Onde: `.claude/CLAUDE.md`.
- Dev: dev-devops. Modelo: economico.
- Depende de: nada (autorizada em D-02).
- Reaproveita: o validador das notas, que já aceita corpo de várias linhas.
- Atende: RN-05; CA-11.
- Pronto quando: a frase está no item, sem outra mudança no arquivo.
- Teste: nenhum, é texto.
- Gate: `npm run lint` e `npm test`.
- Status: feita, no commit cc9b18a, pela orchestrator

Frase aprovada: "Na nota `major`, o corpo também diz como se adaptar: o que quem usa precisa fazer ao atualizar, ou que basta atualizar e rodar o `ai-sync`; aí ele pode passar de duas linhas."

### T4 [P] Nota de mudança vazia

- O quê: criar a nota vazia do pull request.
- Onde: `.changeset/feat-281-conferir-antes-de-publicar.md`.
- Dev: dev-devops. Modelo: economico.
- Depende de: nada.
- Reaproveita: o formato vazio, só com os dois `---`.
- Atende: a exigência do projeto de uma nota por pull request.
- Pronto quando: a checagem de notas aceita o arquivo.
- Teste: nenhum.
- Gate: `npm run lint`.
- Status: feita, no commit 5bc18f8. Gate de fase passou

## Dúvidas

Nenhuma em aberto. O usuário respondeu em 2026-12-24, ao aprovar a especificação:

- D-01: Pode editar à mão a entrada da 2.0.0 no histórico? Resposta: sim, só essa entrada.
- D-02: Autoriza acrescentar a frase da T3 às orientações do projeto? Resposta: sim. Já feito no commit cc9b18a.
- D-03: O Release v2.0.0 no GitHub não muda sozinho. Quer colar o texto lá? Resposta: o usuário cola, se quiser. Nenhum agente mexe nele.
- D-04: Esta mudança entra antes do pull request #259? Resposta: sim, para a 2.1.0 já sair conferida.
- D-05: Basta usar o mesmo commit, ou o arquivo publicado precisa ser exatamente o que foi checado? Resposta: basta o mesmo commit.
- D-06: O cache de dependências do npm pode ficar só nas checagens? Resposta: sim, só nas checagens.
- D-07: As instruções do agente de issues também devem pedir a adaptação na nota que quebra? Resposta: não, essas instruções não mudam.
