# @felipe-sant/claude-kit

## 2.0.0

### Como se adaptar ao vir da 1.5

- Atualize o pacote (`npm install --save-dev @felipe-sant/claude-kit@2`) e rode `npx ai-sync`.
- Se o `ai-sync` avisar conflito em um agente ou skill que você editou, ele não o troca: junte à mão as mudanças novas, ou rode com `--force`, que sobrescreve todos os arquivos em conflito.
- Abra uma sessão nova do Claude e rode `/team-setup`.
- O que muda no uso: os achados da revisão que bloqueiam são verificados por outro agente antes de voltarem ao dev, em no máximo 3 rodadas, e depois disso a decisão é sua. Nenhum comando, opção, agente, regra ou skill foi removido ou renomeado.

### Major Changes

- [#233](https://github.com/felipe-sant/claude-kit/pull/233) [`7a36eb7`](https://github.com/felipe-sant/claude-kit/commit/7a36eb7b5321b4c8f1e3d34ecdaa0b242ba38dc3) Thanks [@felipe-sant](https://github.com/felipe-sant)! - A revisão tem níveis por risco e passada de mau uso. Muda o fluxo do time: a orchestrator manda outro agente tentar derrubar os achados que bloqueiam antes de voltarem ao dev, com no máximo 3 rodadas.

### Minor Changes

- [#238](https://github.com/felipe-sant/claude-kit/pull/238) [`ddac8a9`](https://github.com/felipe-sant/claude-kit/commit/ddac8a90fa80b803a79daebcf89cd49f4647eb8d) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Projetos de backend (NestJS, Laravel e AdonisJS) passam a receber quatro regras novas: padrão de API ([#216](https://github.com/felipe-sant/claude-kit/issues/216)), contrato REST ([#216](https://github.com/felipe-sant/claude-kit/issues/216)), observabilidade e segurança HTTP ([#217](https://github.com/felipe-sant/claude-kit/issues/217)). O padrão de testes agora exige os testes de quem não pode acessar em rota nova ou alterada ([#227](https://github.com/felipe-sant/claude-kit/issues/227)). Cada uma diz o que é obrigatório, o que é escolha do projeto e como testar. Projetos de frontend e sem stack reconhecida não as recebem.

- [#235](https://github.com/felipe-sant/claude-kit/pull/235) [`3212c69`](https://github.com/felipe-sant/claude-kit/commit/3212c694ec8f44860f3ee86fc65ab906c4762a55) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Projetos de backend (NestJS, Laravel e AdonisJS) passam a receber quatro regras novas: acesso a banco de dados ([#218](https://github.com/felipe-sant/claude-kit/issues/218)), mudança de esquema em etapas ([#224](https://github.com/felipe-sant/claude-kit/issues/224)), consultas seguras e previsíveis ([#225](https://github.com/felipe-sant/claude-kit/issues/225)) e ações repetidas, simultâneas e com efeito em outros serviços ([#226](https://github.com/felipe-sant/claude-kit/issues/226)). Projetos de frontend e sem stack reconhecida não as recebem.

- [#234](https://github.com/felipe-sant/claude-kit/pull/234) [`f320c1a`](https://github.com/felipe-sant/claude-kit/commit/f320c1a3b96db417c52854de6a725652162c64f9) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova regra de containers e entrega contínua para projetos de backend (NestJS, Laravel e AdonisJS): imagem em etapas sem privilégios, compose com migração, CI que sobe o container e atualização automática de dependências.

- [#240](https://github.com/felipe-sant/claude-kit/pull/240) [`27cb5e4`](https://github.com/felipe-sant/claude-kit/commit/27cb5e41ca8bb382bd4a27514b5698ac51ad5a1b) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Projetos de backend (NestJS, Laravel e AdonisJS) passam a receber cinco skills: `schema-migration` (migração de banco em etapas), `container-setup` (containers e ambiente local), `database-domain` (domínio com banco), `log-error-review` (revisão de logs e erros) e `backend-security-audit` (auditoria de segurança do backend). A `nestjs-module` passa a apontar o domínio com banco para a `database-domain`.

- [#241](https://github.com/felipe-sant/claude-kit/pull/241) [`da5ce7c`](https://github.com/felipe-sant/claude-kit/commit/da5ce7c9a91cadd7d670bec69f68e2186791e015) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Os agentes de backend, fullstack, banco, infraestrutura, revisão, QA e especificação agora seguem e conferem as regras de backend instaladas.

- [#236](https://github.com/felipe-sant/claude-kit/pull/236) [`82b7c10`](https://github.com/felipe-sant/claude-kit/commit/82b7c102b78de4a83930a49e6338415ebdb28645) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Gancho opcional, ligado por `ai-sync --test-filter`, que mostra ao agente só as falhas e o resumo dos testes, sem as linhas dos que passaram. Com ele ligado, os comandos de teste reconhecidos rodam sem pedir confirmação. Diverge da regra de ganchos sem arquivos no projeto (RN-02 da especificação 131): quando o comando falha, o PostToolUseFailure só aceita `additionalContext`, e o PostToolUse só troca a saída (`updatedToolOutput`) quando o comando passa; por isso é preciso reescrever o comando, e o filtro fica num arquivo.

### Patch Changes

- [#230](https://github.com/felipe-sant/claude-kit/pull/230) [`04f4748`](https://github.com/felipe-sant/claude-kit/commit/04f47487b378bd3824098ea92a5d44d0554aafd4) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - O padrão de testes e a skill de TDD agora pedem ler de volta o que foi gravado e descrevem a prova por mutação e como restaurar o arquivo sem mexer no trabalho de outros agentes. O padrão de testes também descreve as rotas só de teste para infraestrutura, e o revisor faz a prova só numa worktree descartável e aponta teste que não falharia.

- [#232](https://github.com/felipe-sant/claude-kit/pull/232) [`b461ac5`](https://github.com/felipe-sant/claude-kit/commit/b461ac5c657b9800900776d21da2febd603e2b9e) Thanks [@felipe-sant](https://github.com/felipe-sant)! - A regra de git com vários agentes agora diz como dividir a pasta de trabalho: um agente instala as dependências por vez, cada um usa portas e nomes de containers próprios e limpa só o que criou, e o `--amend` segue as condições de reescrita do histórico. A pasta de especificações continua versionada por padrão; o projeto que optar por ignorá-la assume o custo, e o `sdd` deixa de commitá-la nesse caso.

## 1.5.0

### Minor Changes

- [#215](https://github.com/felipe-sant/claude-kit/pull/215) [`899c956`](https://github.com/felipe-sant/claude-kit/commit/899c956832d28aeb6e74b9cb7f3bd0710e3efe6d) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova opção `--format` do ai-sync, que instala a regra de padrão de estilo de código (nomes em inglês, exports, imports e formatação). A escolha fica guardada e a opção `--no-format` a desliga.

### Patch Changes

- [#208](https://github.com/felipe-sant/claude-kit/pull/208) [`4a72c87`](https://github.com/felipe-sant/claude-kit/commit/4a72c87e9aa00a00073c52ae9b86c1940dd42c08) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Na primeira pergunta do time, o usuário já pode escolher nomes padrão para todos e pular as perguntas de nome.

- [#212](https://github.com/felipe-sant/claude-kit/pull/212) [`8292a44`](https://github.com/felipe-sant/claude-kit/commit/8292a44d7c5edfb8fb6d2a17e6068c9671672251) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Escolher "Sem tema" na primeira pergunta do time agora dá nomes padrão para todos os agentes, sem nenhuma pergunta de nome.

- [#214](https://github.com/felipe-sant/claude-kit/pull/214) [`233bca5`](https://github.com/felipe-sant/claude-kit/commit/233bca55fa8223213f8133fb5e2421baf9c43b37) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - A regra de git agora deixa claro que é permitido desfazer a alteração de um arquivo próprio pelo caminho exato, e que continua proibido descartar ou guardar alterações da pasta inteira ou de arquivos de outros agentes.

## 1.4.1

### Patch Changes

- [#206](https://github.com/felipe-sant/claude-kit/pull/206) [`a9984ef`](https://github.com/felipe-sant/claude-kit/commit/a9984efd5219604cced2c9c92a95f58f4faf5bff) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Quem escolhe os nomes padrão ao montar o time não recebe mais perguntas de nome a cada tarefa: a orchestrator usa o nome padrão do papel e avisa quem entrou.

- [#199](https://github.com/felipe-sant/claude-kit/pull/199) [`3e1cd8c`](https://github.com/felipe-sant/claude-kit/commit/3e1cd8cd193363e3e89817aaabbc68f069014e99) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - A regra de git com vários agentes agora diz como dois agentes editam o mesmo arquivo: dividir o trabalho para evitar isso, separar em blocos, commitar logo e reler antes de editar de novo.

- [#202](https://github.com/felipe-sant/claude-kit/pull/202) [`3cf156a`](https://github.com/felipe-sant/claude-kit/commit/3cf156a69bbd8eb43315f445fe218047dd3deae7) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - O agente de especificação agora tem como enviar o relatório final a quem o chamou e, sem isso, o entrega como resposta final da tarefa.

- [#203](https://github.com/felipe-sant/claude-kit/pull/203) [`2875830`](https://github.com/felipe-sant/claude-kit/commit/2875830262aa3699fc12962f4084530542e4b9ca) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Quando quem chamou um agente já encerrou, o agente entrega o relatório final uma única vez e para, sem repetir o mesmo aviso.

## 1.4.0

### Minor Changes

- [#195](https://github.com/felipe-sant/claude-kit/pull/195) [`e821a91`](https://github.com/felipe-sant/claude-kit/commit/e821a91ea3fcc7b2cafab45e8ebb483d28aea13d) Thanks [@felipe-sant](https://github.com/felipe-sant)! - O gancho de proteção (que barrava commit e envio direto em branch protegida, envio forçado e remoção recursiva) foi removido do kit; o gancho de formatação continua. Quem já tinha o gancho de proteção instalado continua com ele até removê-lo à mão do `.claude/settings.json`, porque o `ai-sync` nunca apaga o que já está no projeto (o passo a passo está no README).

### Patch Changes

- [#193](https://github.com/felipe-sant/claude-kit/pull/193) [`6b8fae7`](https://github.com/felipe-sant/claude-kit/commit/6b8fae7a573a97a8114b05dd68f6e795f000c4a1) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - O escritor de especificação agora sempre envia o relatório final ao dev que o chamou, com o caminho do arquivo e as dúvidas em aberto, mesmo quando tudo deu certo.

## 1.3.0

### Minor Changes

- [#181](https://github.com/felipe-sant/claude-kit/pull/181) [`47586b4`](https://github.com/felipe-sant/claude-kit/commit/47586b4ae9b69410e5d2deac02e2d499695dca85) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Novo arquivo de contribuição do GitHub, com o padrão de branches e commits, entregue pelo ai-sync para quem contribui sem o Claude. Um arquivo próprio do repositório nesse lugar não é trocado sem a opção de forçar.

- [#174](https://github.com/felipe-sant/claude-kit/pull/174) [`9468e1b`](https://github.com/felipe-sant/claude-kit/commit/9468e1b5040483409bd5d8005151107d9caaf335) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Nova skill que confere os requisitos não funcionais da entrega e devolve um relatório do que passou, do que falhou e do que não deu para verificar.

- [#182](https://github.com/felipe-sant/claude-kit/pull/182) [`1abbe5c`](https://github.com/felipe-sant/claude-kit/commit/1abbe5c9231e947a84bdcf45a1b8539ec30da464) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Novo modelo de descrição de pull request do GitHub, com as seções do padrão do time, entregue pelo ai-sync. Um modelo próprio do repositório nesse lugar não é trocado sem a opção de forçar.

- [#185](https://github.com/felipe-sant/claude-kit/pull/185) [`49226c1`](https://github.com/felipe-sant/claude-kit/commit/49226c19e1dd26dca4957a58b983bb6ee17ea6d9) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Novos modelos de issue do GitHub, de bug e de funcionalidade, com as seções e as etiquetas do padrão do time, entregues pelo ai-sync. O ai-sync também passa a recusar destinos do GitHub sobrepostos e a não gravar através de link simbólico para fora da pasta.

### Patch Changes

- [#180](https://github.com/felipe-sant/claude-kit/pull/180) [`4d40980`](https://github.com/felipe-sant/claude-kit/commit/4d409803394b66cec05f54c0eecc1d28e5021c70) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - O executor e o escritor de especificação agora sempre terminam entregando o relatório, mesmo quando param por bloqueio. Os devs passam a conferir o histórico e pedir o relatório quando ele não chega.

- [#186](https://github.com/felipe-sant/claude-kit/pull/186) [`ad786cb`](https://github.com/felipe-sant/claude-kit/commit/ad786cba1d18e73d5780a379c749c19a4c0d99a5) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - O sincronizador deixa de apagar arquivos fora das pastas que ele gerencia quando o registro de instalação traz um caminho estranho: ele ignora a entrada e avisa.

- [#188](https://github.com/felipe-sant/claude-kit/pull/188) [`cf01a7f`](https://github.com/felipe-sant/claude-kit/commit/cf01a7f11e90cbb5e0ee78fe9dad109c7fff380d) Thanks [@felipe-sant](https://github.com/felipe-sant)! - O gancho de proteção passa a aceitar a limpeza de pastas temporárias criadas várias vezes no mesmo comando e fica mais estrito com o que não é uma pasta temporária recém-criada.

## 1.2.0

### Minor Changes

- [#159](https://github.com/felipe-sant/claude-kit/pull/159) [`3e3cc83`](https://github.com/felipe-sant/claude-kit/commit/3e3cc836475715c56893063bda281fd34ce2ba8b) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova skill de TDD para todos os projetos, com o ciclo de teste primeiro, a tabela que liga cada critério a um teste e a prova de que os testes falham quando o comportamento quebra. Os devs, o executor e o revisor passam a usá-la.

- [#164](https://github.com/felipe-sant/claude-kit/pull/164) [`6f86be1`](https://github.com/felipe-sant/claude-kit/commit/6f86be17f6d49542a9fc2bb3144c0ab17facd685) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova skill de testes de unidade, de hook e de componente com Vitest e Testing Library, entregue a projetos que usam uma das duas ferramentas. A Testing Library passa a ser reconhecida pelos pacotes do projeto.

- [#162](https://github.com/felipe-sant/claude-kit/pull/162) [`6877a70`](https://github.com/felipe-sant/claude-kit/commit/6877a70239302c11083b0355acdb362f976a2647) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova skill de testes de ponta a ponta com Playwright e verificação de acessibilidade, entregue aos projetos que usam Playwright.

- [#153](https://github.com/felipe-sant/claude-kit/pull/153) [`46311b2`](https://github.com/felipe-sant/claude-kit/commit/46311b242f061335bf002b5ac41925e95d88024f) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Nova skill de QA exploratório de uma tela para projetos React, com as combinações a conferir e o relatório de falhas em formato fixo. O agente de QA passa a usá-la ao validar telas.

- [#163](https://github.com/felipe-sant/claude-kit/pull/163) [`a7b97e3`](https://github.com/felipe-sant/claude-kit/commit/a7b97e3c01fe1ff4ceecd488dad666b6314aff64) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Duas novas skills para projetos com Redux Toolkit: uma para criar fatias de estado e outra para criar endpoints de API com RTK Query. Elas chegam sozinhas aos projetos que usam a biblioteca.

- [#157](https://github.com/felipe-sant/claude-kit/pull/157) [`dccccd6`](https://github.com/felipe-sant/claude-kit/commit/dccccd62d5667ccd30b9e6c0f441978a318c58f7) Thanks [@felipe-sant](https://github.com/felipe-sant)! - O catálogo passa a reconhecer três tecnologias pelas dependências do projeto, inclusive as de desenvolvimento: Vitest, Playwright e Redux Toolkit. O conteúdo de cada uma chega nas próximas mudanças.

- [#158](https://github.com/felipe-sant/claude-kit/pull/158) [`8adab3a`](https://github.com/felipe-sant/claude-kit/commit/8adab3a1e8bcf1300958a44ac3cb89d68a1dd7b0) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Novo modelo de ganchos, aplicado a todos os projetos: barra commit e envio direto em branch protegida, envio forçado e remoção recursiva de arquivos, e formata e confere cada arquivo editado. A sincronização acrescenta os ganchos sem tirar os que o projeto já tem, e `CLAUDE_KIT_HOOKS_OFF=1` desliga tudo.

### Patch Changes

- [#165](https://github.com/felipe-sant/claude-kit/pull/165) [`854d78c`](https://github.com/felipe-sant/claude-kit/commit/854d78c745bafbc906721b765db32e0f33dd959c) Thanks [@felipe-sant](https://github.com/felipe-sant)! - O dev frontend, o revisor e o QA passam a seguir as regras e skills de frontend quando elas estão instaladas no projeto. O revisor bloqueia a entrega de tela que descumpre acessibilidade ou testes.

- [#171](https://github.com/felipe-sant/claude-kit/pull/171) [`fc83a20`](https://github.com/felipe-sant/claude-kit/commit/fc83a2040d6cabc2898ce5dc20817588b3d6b7f8) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Os perfis `frontend` e `default` passam a instalar também as regras e skills de frontend (React), para que os agentes de tela as sigam.

- [#170](https://github.com/felipe-sant/claude-kit/pull/170) [`7577c00`](https://github.com/felipe-sant/claude-kit/commit/7577c0049c3ccabf9b552a03b615212b07a3119e) Thanks [@felipe-sant](https://github.com/felipe-sant)! - O dev fullstack e o dev mobile passam a seguir as regras e skills de frontend quando elas estão instaladas no projeto. O dev mobile cita só o que vale para tela de aplicativo.

- [#169](https://github.com/felipe-sant/claude-kit/pull/169) [`1a668db`](https://github.com/felipe-sant/claude-kit/commit/1a668db9c3a1ff93f6e30ec3fcb3b9ce38d00d5e) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Quando uma nova tentativa do agente de issues abre o pull request, o aviso de falha deixado antes na issue passa a dizer que o problema foi resolvido e aponta para o pull request.

- [#156](https://github.com/felipe-sant/claude-kit/pull/156) [`bed9c6a`](https://github.com/felipe-sant/claude-kit/commit/bed9c6a6fb8f764e8818797fb819c58ae043bd60) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - Em modo time, os devs chamam o agente de especificação sem nome, e ele sempre termina com o relatório no retorno. Se o relatório não chegar, o dev confere o arquivo e o último commit.

- [#161](https://github.com/felipe-sant/claude-kit/pull/161) [`18e8631`](https://github.com/felipe-sant/claude-kit/commit/18e8631e56eff55149f6341f719355fe5bde6f4d) Thanks [@ajudante-jerry](https://github.com/apps/ajudante-jerry)! - A regra de git agora explica como fechar uma mesclagem com conflito, que não aceita commit com caminhos.

## 1.1.0

### Minor Changes

- [#134](https://github.com/felipe-sant/claude-kit/pull/134) [`2c97c5e`](https://github.com/felipe-sant/claude-kit/commit/2c97c5e9a680f907447f421839bb7facf1179579) Thanks [@github-actions](https://github.com/apps/github-actions)! - Nova regra de TypeScript, aplicada sozinha aos projetos que usam TypeScript: modo estrito, sem any, sem conversão de tipo para calar erro e tipos explícitos nas funções públicas.

- [#139](https://github.com/felipe-sant/claude-kit/pull/139) [`7aa17c8`](https://github.com/felipe-sant/claude-kit/commit/7aa17c83aa288bb187caf9baa166d8c92e1cbd43) Thanks [@github-actions](https://github.com/apps/github-actions)! - Nova regra de frontend para projetos React, com as convenções de organização de arquivos, exportações e imports.

- [#144](https://github.com/felipe-sant/claude-kit/pull/144) [`6e8f8a9`](https://github.com/felipe-sant/claude-kit/commit/6e8f8a95a6389a48437b14d55c6d8e17a5aa6398) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova regra de textos de interface e tradução, aplicada sozinha quando o projeto usa uma biblioteca de tradução.

- [#146](https://github.com/felipe-sant/claude-kit/pull/146) [`74368ed`](https://github.com/felipe-sant/claude-kit/commit/74368ed1b8b805daac86f309a4476056c3370723) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova regra de acessibilidade para telas React. O revisor passa a conferir também as regras da stack instaladas, e a conferência visual fica com o QA e o designer.

- [#147](https://github.com/felipe-sant/claude-kit/pull/147) [`2dc529b`](https://github.com/felipe-sant/claude-kit/commit/2dc529bff4f406409a009031b3d3354c3cecba23) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova regra de testes de frontend para projetos React, que complementa o padrão de testes geral.

- [#148](https://github.com/felipe-sant/claude-kit/pull/148) [`a49d733`](https://github.com/felipe-sant/claude-kit/commit/a49d7337eb7d960b9248f9f4d7994282b046508a) Thanks [@felipe-sant](https://github.com/felipe-sant)! - A regra de segurança agora traz um roteiro para conferir um pacote novo antes de adicioná-lo: se está bem mantido, sem avisos de segurança, compatível com o projeto e se vale o peso. O resultado é registrado e pacote com problema grave só entra com decisão do dono.

- [#149](https://github.com/felipe-sant/claude-kit/pull/149) [`cedfcdc`](https://github.com/felipe-sant/claude-kit/commit/cedfcdc27ac0528d0e5022603f42d6073c717117) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova skill para projetos React que audita a acessibilidade de uma tela, separa o que é verificado automaticamente do que só uma pessoa confere e termina com a lista da conferência manual.

- [#142](https://github.com/felipe-sant/claude-kit/pull/142) [`a3c58b2`](https://github.com/felipe-sant/claude-kit/commit/a3c58b29a5e6870822bf094dd102de253da4df83) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Nova regra de estilo para projetos React: estilos isolados por componente, valores vindos das variáveis de design e sem estilo escrito direto na marcação.

### Patch Changes

- [#133](https://github.com/felipe-sant/claude-kit/pull/133) [`89384cf`](https://github.com/felipe-sant/claude-kit/commit/89384cfc6dbd59656413a72c89a28a378007e109) Thanks [@github-actions](https://github.com/apps/github-actions)! - A regra de React agora exige dependências completas em todos os hooks, lógica em hooks e serviços e item de lista com mais de 3 linhas em componente próprio.

## 1.0.0

### Major Changes

- [#112](https://github.com/felipe-sant/claude-kit/pull/112) [`a649493`](https://github.com/felipe-sant/claude-kit/commit/a649493373c889c38f896289dadc17b58fa2b490) Thanks [@felipe-sant](https://github.com/felipe-sant)! - Publica o claude-kit no npm como @felipe-sant/claude-kit, com versões numeradas e lançamento automático.
