# claude-kit

Pacote npm que configura o Claude Code em qualquer repositório com o time de agentes, os padrões de desenvolvimento e as skills do projeto, escolhendo sozinho o que é de cada stack.

## Instalar e usar

Requer Node 22 ou mais novo. No repositório:

```
npm install --save-dev @felipe-sant/claude-kit
npx ai-sync
```

Abra o Claude no repositório e rode `/team-setup` para montar o time.

## Atualizar

```
npm install --save-dev @felipe-sant/claude-kit@latest
npx ai-sync
```

Sem `--force`, o `ai-sync` nunca sobrescreve nem apaga o que você editou ou criou.

### Formatação automática do projeto

Se o seu projeto formata os arquivos a cada commit, isso não conta como edição: o `ai-sync` compara o conteúdo ignorando a formatação e continua atualizando esses arquivos. Contam como só formatação:

- espaços, recuo, linhas em branco e a quebra de linha no fim do arquivo;
- o tipo de fim de linha (Windows ou Linux) e a marca invisível de início de arquivo;
- o alinhamento das tabelas do markdown;
- o sinal dos marcadores de lista sem número (traço, asterisco ou mais);
- o estilo de ênfase e de negrito (asterisco ou sublinhado).

Qualquer outra diferença, como mudar uma palavra, trocar aspas, acrescentar ponto e vírgula ou mudar a numeração de uma lista, conta como edição e o arquivo é preservado, com o aviso de sempre. Um sinal trocado dentro de código, ou dentro de palavra com acento, também conta como edição. O script de gancho reformatado com ponto e vírgula ou aspas trocadas conta como edição. Uma edição sua que mexe só na formatação também é tratada como não editada e pode ser substituída por uma versão nova do kit.

Se preferir, configure o formatador do projeto para ignorar os arquivos do kit (a pasta `.claude/` e os arquivos entregues em `.github/`). É opcional.

Um arquivo instalado antes desta versão, reformatado e que o kit mudou desde então, ainda pode mostrar o aviso de edição uma vez. Confira no histórico do git se a diferença é só de formatação; se for, apague o arquivo e rode o `ai-sync` de novo para recriá-lo.

## Opções

| Opção | O que faz |
| --- | --- |
| `--profile nome` | Escolhe um perfil à mão, no lugar da detecção da stack (veja abaixo). |
| `--force` | Reinstala também os arquivos em conflito, sobrescrevendo-os, e cria o arquivo de contribuição e o modelo de pull request do GitHub mesmo quando o projeto já tem os seus na raiz ou em `docs/`. Não sobrescreve através de um atalho (link) um texto seu que está em um arquivo que o kit não entrega. |
| `--check` | Confere se o catálogo e os perfis estão consistentes. |
| `--teams` / `--no-teams` | Liga ou desliga o recurso experimental de times de agentes. |
| `--format` / `--no-format` | Liga ou desliga a regra de padrão de estilo de código (veja abaixo). |
| `--test-filter` / `--no-test-filter` | Liga ou desliga o gancho que mostra só as falhas dos testes (veja abaixo). |
| `--web-guidance` / `--no-web-guidance` | Liga ou desliga o plugin Modern Web Guidance nos projetos web (veja [Guias de tela](#guias-de-tela)). |
| `--chrome-extensions` / `--no-chrome-extensions` | Libera ou bloqueia a skill de extensões do Chrome nos projetos web (veja [Guias de tela](#guias-de-tela)). |
| `--type app\|package\|service` | Informa o tipo do repositório e guarda a escolha (veja abaixo). |

Perfis (`--profile`, detalhes na [wiki](https://github.com/felipe-sant/claude-kit/wiki/Perfis)), todos com as nove regras gerais e as skills gerais:

- `default`: o time completo, com as regras e skills de frontend.
- `frontend`: `dev-frontend`, `dev-fullstack` e `dev-doc`, com `designer` e com as regras e skills de frontend.
- `backend`: `dev-backend`, `dev-fullstack`, `dev-database`, `dev-devops` e `dev-doc`, sem `designer`.
- `tooling`: para repositórios de ferramentas, scripts e conteúdo, sem telas nem banco.

## O time

- `orchestrator`: a sessão principal depois de `/team-setup`. Fala com você e delega.
- `product-owner`: fonte das regras de negócio.
- `sdd`: escreve a especificação da tarefa.
- `executor`: ajudante dos devs nas tarefas mecânicas.
- `dev-frontend`, `dev-backend`, `dev-mobile`, `dev-devops`, `dev-database`, `dev-fullstack` e `dev-doc`: implementam.
- `reviewer`: revisa a entrega.
- `qa`: valida a entrega.
- `designer`: visual e experiência de uso.

Regras (9 gerais e as de cada stack, incluindo a `i18n-standard`, de textos de interface e tradução, aplicada quando o projeto usa uma biblioteca de tradução), copiadas para `.claude/rules/`: `commit-standard`, `code-standard`, `testing-standard`, `security-standard`, `review-standard`, `git-standard`, `feedback-standard`, `pull-request-standard` e `issue-standard`. A `pull-request-standard` define a descrição do pull request com "O que muda", "Como foi verificado" e "Observações". Problema nas instruções do próprio time vira issue no `felipe-sant/claude-kit`, pelo `feedback-standard`.

Projetos NestJS, Laravel e AdonisJS também recebem cinco regras de banco e de backend: `database-access-standard` (acesso por contrato, testes de contrato e banco em memória, migrações, conexão e erros sem dado vazado), `schema-migration-standard` (mudança de esquema em etapas, sem derrubar o sistema), `query-standard` (consultas seguras e previsíveis), `concurrency-standard` (ações repetidas, simultâneas e com efeito em outros serviços) e `container-standard` (imagem, migração, ambiente local, CI e atualização automática). Projetos sem essas stacks e os perfis escolhidos à mão não as recebem.

Repositórios do tipo pacote publicado recebem também oito regras: `package-content-standard`, `package-dependency-standard`, `package-publish-guard-standard`, `package-versioning-standard`, `package-public-api-standard`, `package-types-standard`, `package-third-party-standard` e `package-release-standard` (veja [Tipo do repositório](#tipo-do-repositório)).

Projetos de backend (NestJS, Laravel e AdonisJS) recebem também quatro regras para o código de servidor: `api-standard` (configuração validada, validação de entrada, formato único de erro, prefixo e versão das rotas e documentação), `api-contract-standard` (contrato REST: recursos, paginação, repetição segura e compatibilidade), `observability-standard` (log de requisição em JSON sem dado sensível e desligamento ordenado) e `http-security-standard` (cabeçalhos de segurança e CORS). Projetos de frontend, sem stack reconhecida e os perfis manuais não as recebem. Cada regra diz o que é obrigatório e o que é escolha do projeto, e como testar. O `testing-standard` passa a exigir, em toda rota nova ou alterada, os testes de quem não pode acessar: sem login, sem a permissão e com login de outro dono.

Esses projetos recebem também cinco skills, que dizem em que ordem fazer e como provar: `schema-migration` (migração de banco em etapas, conferida no banco), `container-setup` (imagem, etapa de migração e ambiente local com banco), `database-domain` (domínio com banco, do contrato à documentação), `log-error-review` (revisão de logs e respostas de erro por teste) e `backend-security-audit` (auditoria de segurança somente leitura, só com achados verificados). Projetos sem essas stacks e os perfis escolhidos à mão não as recebem.

O `ai-sync` também entrega o padrão de branches e commits como arquivo de contribuição do GitHub, em `.github/CONTRIBUTING.md`, para quem abre issue ou pull request direto no GitHub, sem usar o Claude. O conteúdo é o da regra `commit-standard`, sem cópia à parte. Se o repositório já tem um `.github/CONTRIBUTING.md` seu, o `ai-sync` não o altera: avisa o conflito e só o troca com `--force`. O GitHub dá preferência ao arquivo dessa pasta, então, se o repositório já tem o seu na raiz ou na pasta `docs/` (`CONTRIBUTING.md`, `CONTRIBUTING`, `CONTRIBUTING.txt` ou `CONTRIBUTING.rst`, sem diferenciar maiúsculas e minúsculas), o `ai-sync` não cria o do kit para ele não passar na frente do seu: avisa e diz como pedir a criação mesmo assim, com `--force`, que também sobrescreve os outros arquivos em conflito. Num projeto que já recebeu o do kit e passou a ter o seu, os dois ficam e o aviso aparece a cada sincronização enquanto os dois existirem; para valer o do projeto, apague o do kit. O `ai-sync` nunca altera nem apaga o seu arquivo da raiz ou da pasta `docs/`. Com `--force`, ele também não sobrescreve através de um atalho (link) o que você escreveu ou editou em um arquivo que não é um dos que ele entrega, seja qual for o nome e a pasta: avisa para onde o atalho leva e como resolver. Um arquivo do kit que continua como foi instalado segue recebendo atualizações pelo atalho.

O `ai-sync` também entrega o modelo de descrição de pull request, em `.github/pull_request_template.md`, para todo pull request abrir já com as seções "O que muda", "Como foi verificado" e "Observações" e o lembrete da linha que fecha a issue. As seções seguem as da regra `pull-request-standard`, e o projeto confere isso nos testes. Se o repositório já tem um `.github/pull_request_template.md` seu, o `ai-sync` não o altera: avisa o conflito e só o troca com `--force`. O mesmo cuidado vale para o modelo: se o repositório já tem o seu na raiz ou em `docs/` (`pull_request_template.md`, `pull_request_template` ou `pull_request_template.txt`, sem diferenciar maiúsculas e minúsculas), o `ai-sync` não cria o do kit, avisa e só o cria com `--force` (que também sobrescreve os outros arquivos em conflito); em quem já recebeu o do kit, os dois ficam, com aviso a cada sincronização. A pasta de vários modelos (`.github/PULL_REQUEST_TEMPLATE/`) não é tocada.

O `ai-sync` também entrega dois modelos de issue, um de bug e um de funcionalidade, em `.github/ISSUE_TEMPLATE/` (`bug.md` e `feature.md`), em texto markdown, com as seções da regra `issue-standard` e as etiquetas de bug e de funcionalidade (`Bug` ou `bug`, `Feat` ou `enhancement`), sem tamanho nem prioridade. Um modelo seu no mesmo caminho não é alterado: o `ai-sync` avisa o conflito e só o troca com `--force`; outros arquivos seus na mesma pasta (um modelo com outro nome, um `config.yml`) não são tocados. O `ai-sync` também recusa, antes de copiar qualquer coisa, itens do GitHub com destinos que se sobrepõem, e não grava nem apaga através de link simbólico que leve para fora da pasta sincronizada ou que esteja quebrado, com ou sem `--force`.

Vale para todos os arquivos que o `ai-sync` entrega, do GitHub e do Claude: um arquivo seu no mesmo lugar, cujo nome só difere em maiúsculas e minúsculas (como `.github/PULL_REQUEST_TEMPLATE.md`), é tratado como o mesmo arquivo. O `ai-sync` avisa o conflito e não cria o segundo. Com `--force`, o conteúdo é trocado e o nome que você deu é mantido. Se os dois já existem, ou há mais de um nome parecido, ele avisa para você ficar com um só e não apaga nenhum. Se é uma pasta que só difere em maiúsculas (como `.GitHub`), ele não grava nada dentro dela, mesmo com `--force`, e pede para renomeá-la.

### Subagentes ou time de agentes

Mais detalhes na [wiki](https://github.com/felipe-sant/claude-kit/wiki/Subagentes-ou-time-de-agentes).

Por padrão o time roda com subagentes. O time de agentes é opcional e experimental: ligue com `npx ai-sync --teams` (no clone do `claude-kit`, `node bin/ai-sync.js --teams`) e desligue com `--no-teams`. O `ai-sync` nunca o liga sozinho.

### Commits, coautoria e `.env`

- Se o Claude Code negar o commit dos agentes, libere-o no `.claude/settings.local.json`: `{ "permissions": { "allow": ["Bash(git commit *)"] } }`.
- Para um repositório que proíbe a coautoria do Claude, use `"attribution": { "commit": "", "pr": "" }` no `.claude/settings.json`.
- Os agentes podem ler e copiar o `.env`, mas nunca imprimem os valores nem o commitam.

### Padrão de estilo de código

`npx ai-sync --format` instala a regra `format-standard`, que traz o estilo de código obrigatório para JavaScript e TypeScript: identificadores em inglês, exports no final do arquivo com um símbolo por arquivo, tipos em arquivos próprios, imports pelo apelido `@/`, formatação (sem ponto e vírgula, aspas duplas, recuo de 4 espaços e linhas de até 100 caracteres) e as opções extras do TypeScript. Os devs, o executor e o dev-doc (nos exemplos de código) seguem a regra e o revisor a cobra.

Ela instala só a regra, nunca arquivos de configuração do Prettier, do oxlint nem do TypeScript: a regra descreve a configuração esperada. O gancho de formatação do kit só usa o Prettier se o projeto tiver configuração dele. Funciona com `--profile` e com as demais opções.

A escolha fica guardada em `.claude/claude-kit.lock.json` e vale nas próximas sincronizações sem repetir a opção. Só `--no-format` a desliga: retira a regra se você não a editou e, se editou, mantém a regra com um aviso. Apagar o `.claude/claude-kit.lock.json` faz perder a escolha guardada. O padrão só vale para JavaScript e TypeScript: em outro tipo de projeto a regra é instalada, mas não tem efeito.

### Gancho de formatação

O `ai-sync` acrescenta ao `.claude/settings.json` do projeto um gancho, sem alterar os que o projeto já tem: depois de cada edição de arquivo, formata com o `prettier` (só se o projeto tem configuração dele) e confere com o `oxlint`, usando o que o projeto já tem instalado. Se a conferência achar problemas, o agente é avisado e a edição é mantida.

O gancho não depende de arquivos do projeto. Para desligá-lo sem editar arquivo versionado, defina `CLAUDE_KIT_HOOKS_OFF=1` no terminal ou em `env` no `.claude/settings.local.json`. Em quem ainda tem o gancho de proteção antigo, a mesma variável desliga os dois.

### Tipo do repositório

Além das tecnologias (as stacks), o `ai-sync` guarda o que o repositório é. Cada repositório tem um só tipo:

| Tipo | O que é | O que liga hoje |
| --- | --- | --- |
| `app` | Aplicação. É o padrão. | Nada. |
| `package` | Pacote publicado. | `package-content-standard` (conteúdo publicado), `package-dependency-standard` (dependências), `package-publish-guard-standard` (proteção contra publicação acidental), `package-versioning-standard` (versionamento), `package-public-api-standard` (interface pública), `package-types-standard` (tipos e formato de entrega), `package-third-party-standard` (arquivos de terceiros) e `package-release-standard` (publicação). |
| `service` | Serviço. | Nada. |

Só o tipo `package` recebe essas oito regras, e nele a revisão de código e a skill de documentação as conferem. Pacote marcado como privado não é descoberto: informe o tipo com `--type package`. Para desligar as regras de pacote, rode com `--type app`: a regra que você editou é mantida e continua sendo cobrada até ser apagada.

Agentes, regras e skills podem ser registrados para um tipo. Um item registrado só para tipos entra apenas nos repositórios desses tipos, mesmo que o perfil escolhido o liste. Um item registrado para uma stack e para um tipo entra quando qualquer um dos dois vale; com `--profile`, em que não há detecção de stack, ele também entra quando o perfil o lista.

O tipo é decidido nesta ordem: a opção `--type` da rodada; o tipo já guardado; a descoberta; a pergunta; e, por fim, o padrão.

- **Descoberta:** só o pacote publicado é descoberto, e só no npm: o `package.json` da raiz tem `name` e `version`, não tem `"private": true` e traz pelo menos um de `publishConfig`, `files`, `bin` ou `exports`. Pacote em subpasta, Composer, outros gerenciadores e repositório com vários pacotes (`workspaces` no `package.json` ou a chave `packages` no `pnpm-workspace.yaml`; o arquivo só com ajustes não conta) não são descobertos: informe o tipo com `--type`.
- **Pergunta:** só quando há uma pessoa no terminal (entrada e saída em terminal). Enter aceita o padrão. Sem terminal, como em ganchos, ou com a variável `CI` definida (e diferente de vazio, `0` e `false`), o `ai-sync` não pergunta: usa `app` e mostra como escolher outro.
- **Onde fica:** em `.claude/claude-kit.lock.json`, em `options.type`, e vale nas próximas sincronizações. O padrão usado sem pergunta, em automação, não é guardado, para a próxima sincronização em terminal ainda perguntar. Registro sem tipo quer dizer aplicação.
- **Como mudar:** rode de novo com outro `--type`. Na mesma rodada entra o que vale para o tipo novo e sai o que valia só para o antigo; o que você editou é mantido, com aviso. Um tipo descoberto continua guardado mesmo que o repositório deixe de ser publicável.

### Gancho de testes (opcional)

`npx ai-sync --test-filter` instala um gancho que, quando o agente roda um comando de teste, entrega a ele só as falhas e o resumo, sem as linhas dos testes que passaram. Vem desligado. A escolha fica guardada e vale nas próximas sincronizações; `--no-test-filter` retira o gancho e o script.

- Só atua em comando simples que reconhece: `npm`, `pnpm` e `yarn` com `test` ou `test:<nome>`, `vitest`, `jest`, `playwright test`, `node --test`, `node ace test`, `php artisan test`, `phpunit` e `pest`. Comando encadeado, redirecionado, com aspas ou variáveis, em modo de observação, em segundo plano ou desconhecido roda sem alteração.
- O código de saída é o mesmo. Com falha, a única coisa retirada são as linhas dos testes que passaram; sem falha, aparece só o fim da saída, com o resumo.
- A saída aparece quando o comando termina, e não aos poucos.
- **Com o gancho ligado, os comandos de teste que ele reconhece e reescreve rodam sem pedir confirmação**, inclusive no modo que pergunta tudo e mesmo que você nunca os tenha liberado. Um teste roda código do projeto, inclusive o que o agente acabou de escrever. `npm test` e `npm run test:*` rodam qualquer script do `package.json`, e o `vitest` e o `jest` carregam o próprio arquivo de configuração: um agente que edite esses arquivos ganha um comando aprovado sem pergunta. Por isso o gancho vem desligado.
- Só são aprovados os argumentos de uma lista curta: arquivos de teste de dentro do projeto, por caminho relativo (nomes como `soma.test.js`, `soma.spec.ts` ou `SomaTest.php`, fora de `node_modules/` e `.claude/`), `run` logo depois de `vitest`, `--`, `--run`, `--coverage`, `--silent`, `--bail`, `--passWithNoTests` e `--reporter=` com um relatório conhecido. Com qualquer outro, o comando roda sem alteração e segue as suas permissões.
- As suas regras de bloqueio (`deny`) e de pergunta (`ask`) para `Bash` continuam valendo: antes de reescrever, o gancho lê as do usuário (`~/.claude/settings.json`, ou a pasta de `CLAUDE_CONFIG_DIR`), as do projeto e as locais (numa worktree, também as locais da cópia principal). Se alguma casar com o comando original (igual, `prefixo:*` ou `*`), ele não reescreve nem aprova. Também não age se um desses arquivos não puder ser lido como esperado, se o `.claude/settings.json` do projeto não existir ou se o `git` falhar, como numa pasta que não é repositório.
- **Ficam de fora dessa leitura** as configurações de empresa, as regras passadas na linha de comando ou por `--settings`, as que valem só na sessão e as das pastas de `--add-dir`. Se você depende de alguma delas para bloquear testes, não ligue o gancho. A comparação é pelo texto do comando e pode não ser idêntica à do Claude Code.
- `CLAUDE_KIT_HOOKS_OFF=1` desliga este gancho também.

Versões anteriores do kit também instalavam um gancho de proteção, que barrava commit e envio direto em branch protegida, envio forçado e remoção recursiva. Ele foi removido do kit, mas o `ai-sync` nunca apaga o que já está no `.claude/settings.json` do projeto, então quem o recebeu continua com ele até removê-lo à mão: abra o `.claude/settings.json`, apague de `hooks.PreToolUse` a entrada com `"matcher": "Bash"` cujo comando começa com `[ "$CLAUDE_KIT_HOOKS_OFF" = 1 ]` e, se a lista de `hooks.PreToolUse` ficar vazia, apague também a chave. Em `.claude/claude-kit.lock.json`, se quiser, apague de `settings.applied` a linha que começa com `hooks.PreToolUse`.

### Guias de tela

Em projeto web (o que usa `react-dom` ou `next`), o `ai-sync` declara o plugin Modern Web Guidance, do Google Chrome, que traz guias atuais sobre partes da tela em que é fácil errar: diálogos, menus, foco, animações, avisos de erro e suporte dos navegadores. Ele também instala a regra `web-guidance-standard`, que diz quando o agente deve consultar esses guias. Projetos que não são web, como React Native sem `react-dom`, e os perfis `backend` e `tooling` não recebem nada disso. Os perfis `default` e `frontend` recebem, mesmo sem a detecção.

O kit define a ordem de consulta: primeiro o que o projeto já decide (componentes, variáveis de design e regras do projeto), depois os guias. A regra também proíbe o agente de pedir ou gravar liberação permanente dos comandos do plugin e de instalar, atualizar ou remover o plugin.

**O que é acrescentado**

- No `.claude/settings.json`: a origem `googlechrome` (repositório `GoogleChrome/modern-web-guidance`), o plugin `modern-web-guidance@googlechrome` ligado e o bloqueio da skill de extensões do Chrome (`Skill(modern-web-guidance:chrome-extensions)`).
- Na pasta `.claude/rules/`: a regra `web-guidance-standard`.
- Na raiz do projeto: o arquivo `.mwgrc`, com o envio de dados de uso desligado (veja abaixo).

O kit só acrescenta o que falta. Nada que já estava no `.claude/settings.json` é alterado, e o que você pôs continua sendo seu.

**Instalar o plugin (uma vez por pessoa)**

O kit declara o plugin, mas não o instala e não roda nenhum comando dele. Cada pessoa precisa instalá-lo na própria máquina uma vez, por exemplo com `claude plugin install modern-web-guidance@googlechrome --scope user` (ou `--scope project`), e depois rodar `/reload-plugins` ou abrir uma sessão nova. Sem a instalação, o plugin fica declarado, mas os guias não aparecem.

**Confiança na origem e na pasta**

A origem e o plugin declarados no projeto só valem depois que você confia na pasta. Sem essa confiança, eles são ignorados sem aviso. Ao instalar o plugin, leia o aviso do Claude Code antes de confirmar, e instale só se você confia na origem `GoogleChrome/modern-web-guidance`.

**Como desligar**

- Para o projeto inteiro, rode `npx ai-sync --no-web-guidance`. Ele retira o plugin, a origem, o bloqueio e a regra, se você não a tiver editado. Não desinstala o plugin que você instalou para si, nem mexe no `.mwgrc`.
- Só para você, sem mudar a configuração do projeto, ponha `"enabledPlugins": { "modern-web-guidance@googlechrome": false }` no `.claude/settings.local.json`. Ele vence a configuração do projeto, que liga o plugin para todos. Se você desligou o plugin só na sua configuração pessoal, o `ai-sync` avisa que o projeto o liga de novo e explica como desligá-lo só para você, sem alterar essa configuração.

**Opções**

- `--web-guidance`: liga o plugin de novo e repõe a origem e o bloqueio, inclusive o que você tiver apagado. Desfaz `--no-web-guidance`.
- `--no-web-guidance`: retira o plugin, a origem, o bloqueio e a regra que o kit pôs, e guarda a escolha.
- `--chrome-extensions`: libera a skill de extensões do Chrome, retirando o bloqueio que o kit pôs, e guarda a escolha.
- `--no-chrome-extensions`: volta a bloquear a skill de extensões do Chrome, repondo o bloqueio mesmo que você o tenha apagado.

As opções não trocam um valor que você definiu, como o plugin marcado como `false`. Em projeto sem telas, elas não fazem o plugin ser instalado, mas a escolha fica guardada para quando o projeto ganhar telas. Com opções contrárias na mesma linha, vale a última. As escolhas ficam em `.claude/claude-kit.lock.json`, em `options`, e valem nas próximas sincronizações.

**Envio de dados de uso**

O plugin envia ao autor instalações, nome do agente, identificadores dos guias e textos de busca. Ele não envia o prompt bruto. O kit cria o `.mwgrc` na raiz do projeto com `"telemetry": false`, o que desliga o envio. Sem a chave, o envio fica ligado, e um arquivo com `telemetry` `true` também o mantém ligado. Se você desligou o envio no seu arquivo pessoal (`~/.mwgrc`), ele continua desligado, porque basta um dos dois arquivos desligar.

- O kit cria o `.mwgrc` só se ele não existir, e nunca o altera nem o sobrescreve, nem com `--force`. Se ele existir sem o envio desligado, o `ai-sync` avisa.
- Você pode apagar o `.mwgrc` à mão. Se o plugin continuar ligado, a próxima sincronização o cria de novo, porque sem ele o envio volta a ficar ligado. Para manter o envio ligado, escreva `"telemetry": true` no próprio arquivo.
- Commite o `.mwgrc` junto com o resto. Numa cópia de trabalho (worktree) sem ele, o envio fica ligado, a não ser que a pessoa o tenha desligado para si.

**Riscos**

O plugin roda com acesso a arquivos e terminal, e a Anthropic não verifica plugins de terceiros. A cada uso, o comando do plugin pode baixar e executar a versão mais recente publicada do pacote, com as suas permissões. Se a conta de um dos mantenedores do pacote for invadida, código malicioso pode rodar na sua máquina. Além disso, o texto dos guias entra na conversa do agente, e um guia adulterado poderia trazer instruções maliciosas.

Medidas que reduzem o risco:

- Não marque "sempre permitir" nem libere todos os comandos `npx`. Assim você vê e aprova cada uso.
- Em projeto sensível, use `--no-web-guidance`. Ele não desinstala o plugin que você tenha instalado para si.
- Rode o Claude em ambiente isolado (sandbox), se você puder configurá-lo.
- Exigir idade mínima dos pacotes no npm (`min-release-age`) evita versões publicadas há pouco. Vale para todo o npm da máquina, e a versão do npm em que a opção entrou não foi confirmada.

Fixar a versão do plugin não resolve, porque não fixa o pacote que ele executa. A regra pede que o agente não use os comandos de instalar, atualizar e remover o plugin, mas isso é só uma instrução, não um bloqueio. O comportamento em sessões na nuvem da Anthropic não foi testado.

**Quem já usa o kit**

Rode `npx ai-sync`. A saída lista o que foi acrescentado e como desligar. Depois, commite os arquivos que ela listar, incluindo o `.mwgrc`, para que o time receba a mesma configuração.

**Apagar o registro**

Se você apagar o `.claude/claude-kit.lock.json`, os itens que o kit pôs passam a contar como seus, e a escolha das opções se perde, como já acontece com `--format`. Por isso, a retirada passa a ser manual e o `ai-sync` avisa.

## Contribuir

A estrutura do repositório e o hook de commit estão na [wiki](https://github.com/felipe-sant/claude-kit/wiki/Contribuir), e o fluxo de versão, em [Versão e publicação](https://github.com/felipe-sant/claude-kit/wiki/Versao-e-publicacao).

Todo pull request traz uma nota de mudança (changeset) em `.changeset/`, com nome livre e único. Use `npm run changeset`, ou crie o arquivo à mão. Para documentação, textos, CI e testes, a nota é vazia (`npm run changeset -- --empty`).

| Tipo | Quando |
| --- | --- |
| major | Remove ou renomeia um agente, uma regra ou uma skill, muda o fluxo do time ou quebra uma opção do `ai-sync`. |
| minor | Novo agente, regra, skill, stack ou opção. |
| patch | Ajuste de texto, correção ou mudança que não quebra nada. |

Para testar uma mudança em outro repositório antes de publicar: `node bin/ai-sync.js /caminho/do/repo`.

A documentação detalhada está na [wiki do repositório](https://github.com/felipe-sant/claude-kit/wiki).
