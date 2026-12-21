# Opção para instalar um padrão de estilo de código obrigatório na sincronização

> Status: em-andamento
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/210-padrao-de-estilo-de-codigo
> Criada em: 2026-12-20

## Objetivo

Hoje as preferências de estilo de código (nomes em inglês, um export por arquivo, formatação, opções extras do TypeScript) só existem em instruções escritas à mão dentro de cada projeto. Um projeto novo que recebe o kit não as conhece, e o primeiro código escrito pelos agentes sai fora do padrão e precisa ser descartado.

Esta tarefa cria uma opção nova no sincronizador que, quando usada, instala no projeto uma regra de estilo de código obrigatório, válida para qualquer projeto JavaScript ou TypeScript (frontend, backend ou ferramentas). A escolha fica guardada no registro do que foi instalado e vale nas sincronizações seguintes, até ser desligada com `--no-format`. Os agentes que escrevem e revisam código passam a seguir e cobrar essa regra quando ela estiver instalada. Sem a opção, nada muda para quem já usa o kit.

## Regras

- RN-01: O sincronizador ganha uma opção nova, `--format`. Sem ela e sem a escolha guardada (RN-24), o resultado da sincronização é o mesmo de hoje. Fonte: issue #210 e product-owner.
- RN-02: A opção instala só uma regra nova, o padrão de estilo de código. Ela não grava no projeto arquivo de configuração de formatador, de linter nem do TypeScript. Fonte: product-owner e usuário.
- RN-03: A opção funciona com e sem a escolha de perfil, e com as demais opções do sincronizador (forçar, times de agentes). Fonte: product-owner.
- RN-04: As opções `--format` e `--no-format` aparecem na ajuda do sincronizador, no README e no relatório que o sincronizador mostra ao terminar. Fonte: product-owner e usuário (D-1).
- RN-05: O sincronizador continua sem apagar nem sobrescrever arquivo do usuário: a regra instalada segue o mesmo controle do que foi instalado e a mesma opção de forçar de hoje. Fonte: product-owner (garantia inegociável do sincronizador).
- RN-06: A regra traz o padrão: identificadores em inglês (funções, variáveis, classes, arquivos e tipos), com português só nas descrições de teste, nas mensagens de erro e na documentação. Fonte: issue #210.
- RN-07: A regra traz o padrão de exports: no final do arquivo, nunca junto da declaração, como export padrão, e um único símbolo exportado por arquivo. Fonte: issue #210.
- RN-08: A regra traz o padrão de tipos: tipos exportados em pasta própria, um arquivo por tipo com o nome do tipo, importados como tipo; tipo usado em um só arquivo fica nele, sem export. Fonte: issue #210.
- RN-09: A regra traz o padrão de imports: imports internos pelo apelido `@/`, nunca subindo pasta; imports nomeados, nunca o pacote inteiro como objeto. Fonte: issue #210.
- RN-10: A regra traz o padrão de formatação: sem ponto e vírgula, aspas duplas, recuo de 4 espaços (2 no arquivo de pacote do projeto) e linhas de até 100 caracteres. Fonte: issue #210.
- RN-11: A regra traz as opções do TypeScript além do modo estrito: `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride` e `noUncheckedIndexedAccess`. Fonte: issue #210.
- RN-12: A regra pede tipo de retorno explícito em funções assíncronas e em handlers, e sempre esperar (`await`) a chamada de um serviço assíncrono. Fonte: issue #210.
- RN-13: As ferramentas são o Prettier para formatar e o oxlint para o lint. A regra descreve a configuração esperada de cada um (o que dá para verificar por ferramenta) e deixa o resto descrito para a revisão. Os arquivos de configuração não são instalados. Fonte: product-owner e usuário.
- RN-14: Quando a stack exige outra forma (por exemplo, export nomeado em classes do NestJS e do AdonisJS), vence a convenção da stack; no resto, vale o padrão. A regra diz isso e diz como se relaciona com as regras já existentes de organização do frontend, de TypeScript, de NestJS, de AdonisJS e com o padrão geral de código. Fonte: product-owner.
- RN-15: Em arquivos JavaScript sem TypeScript, valem só os itens gerais: nomes em inglês, formatação e um símbolo por arquivo quando fizer sentido. Os itens próprios do TypeScript valem só em projeto TypeScript. Fonte: product-owner e usuário (D-2).
- RN-20: A regra vale só para arquivos JavaScript e TypeScript e para o arquivo de pacote do projeto; não vale para PHP nem para outras linguagens. Fonte: usuário (D-2).
- RN-21: A regra cabe no limite de 60 linhas das regras do kit, sem exceção no teste. Fonte: usuário (D-2).
- RN-16: O padrão vale para código novo. Arquivo novo segue o padrão; código novo dentro de um arquivo antigo de outro estilo segue o estilo desse arquivo; arquivo antigo não é reformatado. A regra de não escrever comentários continua valendo. Fonte: product-owner (D-4).
- RN-17: Os agentes que escrevem código (os devs e o executor) seguem o padrão, e o revisor o cobra, sempre que a regra estiver instalada. O `dev-doc` também segue o padrão nos exemplos de código da documentação; o texto em português continua liberado. Sem a regra instalada, ninguém a exige. Fonte: issue #210 e product-owner (D-5).
- RN-18: O README documenta a opção. Fonte: issue #210 e product-owner.
- RN-19: A mudança é uma versão minor (nova opção do sincronizador e nova regra). Fonte: product-owner, pela regra de versão do projeto.
- RN-22: Com a regra instalada, ela vence a configuração de estilo que o projeto já tem nos itens que cobre; no resto, continua valendo a convenção do projeto. É a exceção ao padrão geral de código (que diz que a convenção do projeto vence), porque a regra foi ligada de propósito. Onde o framework exige outra forma, continua vencendo a convenção da stack (RN-14). Fonte: usuário (D-3).
- RN-23: Em projeto sem JavaScript nem TypeScript, o sincronizador instala a regra normalmente com a opção, sem aviso; o README diz que o padrão só vale para JavaScript e TypeScript. Fonte: usuário.
- RN-24: Ao usar `--format`, o sincronizador guarda a escolha no registro do que foi instalado e mantém a regra nas sincronizações seguintes, mesmo sem a opção. Fonte: usuário (D-1).
- RN-25: A regra só deixa de ser instalada com a opção nova `--no-format`, no mesmo modelo de `--teams` e `--no-teams`: ela apaga a escolha guardada e retira a regra que não foi editada; a regra editada pelo usuário fica, com aviso. Fonte: usuário (D-1).

## Critérios de aceite

### Opção no sincronizador

- CA-01: QUANDO o sincronizador roda sem `--format` e sem `--no-format`, com ou sem perfil, em um projeto que nunca ligou o padrão ENTÃO ele DEVE produzir os mesmos arquivos, o mesmo controle do que instalou e o mesmo relatório de hoje, sem a regra de estilo. Cobre RN-01.
- CA-02: QUANDO o sincronizador roda com a opção nova, sem perfil, em um projeto sem stack reconhecida ENTÃO ele DEVE instalar o que vale para qualquer projeto mais a regra de estilo, registrá-la no controle do que instalou, listá-la como criada e mostrar uma linha própria dizendo que o padrão de estilo de código foi ligado; e NÃO DEVE dizer que aplicou só o que vale para qualquer projeto. Cobre RN-01, RN-02, RN-04.
- CA-03: QUANDO o sincronizador roda com a opção nova, sem perfil, em um projeto React ENTÃO ele DEVE instalar o conteúdo geral, o de React e a regra de estilo, e a lista de stacks detectadas DEVE continuar mostrando só as stacks do projeto, sem citar o padrão de estilo como stack. Cobre RN-01, RN-04.
- CA-04: QUANDO o sincronizador roda com a opção nova e com qualquer perfil ENTÃO ele DEVE instalar o que o perfil traz mais a regra de estilo, uma única vez, e mostrar a mesma linha do CA-02. Cobre RN-03, RN-04.
- CA-05: QUANDO o sincronizador roda com a opção nova ENTÃO ele NÃO DEVE criar nem alterar no projeto arquivo de configuração do Prettier, do oxlint nem do TypeScript; só a regra e o que já é entregue hoje. Cobre RN-02, RN-13.
- CA-06: QUANDO o projeto já tem um arquivo seu com o mesmo nome da regra de estilo e o sincronizador roda com a opção nova ENTÃO ele NÃO DEVE alterá-lo, DEVE listá-lo como deixado como estava e avisar que há uma versão no claude-kit; com a opção de forçar, DEVE substituí-lo e listá-lo como sobrescrito. Cobre RN-05.
- CA-07: QUANDO a regra de estilo foi instalada, depois editada pelo usuário, e o sincronizador roda de novo com a opção nova ENTÃO ele NÃO DEVE alterá-la e DEVE avisar que ela foi editada. Cobre RN-05.
- CA-08: QUANDO o padrão foi ligado com `--format` e o sincronizador roda de novo sem nenhuma das duas opções, com ou sem perfil ENTÃO ele DEVE manter a regra instalada e acompanhada, manter a escolha guardada no registro e mostrar a linha de padrão ligado do relatório. Cobre RN-24.
- CA-09: QUANDO o padrão está ligado e o sincronizador roda de novo, com ou sem `--format`, sem mudança no kit nem no projeto ENTÃO nada DEVE mudar (nem o registro) e o relatório DEVE dizer que está tudo em dia, além da linha de padrão ligado. Cobre RN-05, RN-24.
- CA-10: QUANDO a opção nova é usada junto com a de times de agentes ENTÃO as duas DEVEM ter efeito, como se usadas sozinhas. Cobre RN-03.
- CA-11: QUANDO o projeto tem um pacote qualquer instalado (inclusive um chamado `format`) e o sincronizador roda sem a opção nova ENTÃO a regra de estilo NÃO DEVE ser instalada: ela nunca é ligada pela detecção de stack. Cobre RN-01.
- CA-12: QUANDO a ajuda do sincronizador é pedida ENTÃO ela DEVE citar `--format` e `--no-format` e dizer, em uma frase, que a primeira instala a regra de estilo e guarda a escolha, e que a segunda a desliga. Cobre RN-04, RN-24, RN-25.
- CA-13: QUANDO a checagem do catálogo roda sobre o catálogo e os perfis do claude-kit ENTÃO ela DEVE passar, com o padrão de estilo registrado como stack que só a opção liga, sem regra de detecção. Cobre RN-01.
- CA-14: QUANDO o claude-kit sincroniza a si mesmo com o perfil `tooling` ENTÃO ele NÃO DEVE receber a regra de estilo, o registro dele NÃO DEVE ganhar a escolha guardada, e a conferência de sincronia DEVE continuar passando. Cobre RN-01.
- CA-25: QUANDO o padrão está ligado e o sincronizador roda com `--no-format`, e a regra não foi editada ENTÃO ele DEVE remover a regra, listá-la como removida, apagar a escolha guardada do registro e mostrar uma linha dizendo que o padrão foi desligado; e na sincronização seguinte, sem opção, a regra NÃO DEVE voltar. Cobre RN-25.
- CA-26: QUANDO o padrão está ligado, a regra foi editada pelo usuário e o sincronizador roda com `--no-format` ENTÃO ele NÃO DEVE apagar nem alterar a regra, DEVE avisar que a manteve porque foi editada e DEVE apagar a escolha guardada. Cobre RN-05, RN-25.
- CA-27: QUANDO o sincronizador roda com `--no-format` em projeto que nunca ligou o padrão ENTÃO nada DEVE mudar. Cobre RN-01, RN-25.
- CA-28: QUANDO o registro do que foi instalado é de uma versão anterior, sem a escolha guardada ENTÃO o sincronizador DEVE aceitá-lo como válido e tratar o padrão como desligado. Cobre RN-01, RN-24.
- CA-29: QUANDO `--format` e `--no-format` são passadas juntas ENTÃO vale a última da linha de comando, como em `--teams` e `--no-teams`. Cobre RN-24, RN-25.
- CA-30: QUANDO o registro do que foi instalado é apagado depois de ligar o padrão e o sincronizador roda sem opção ENTÃO a escolha guardada se perde, e a regra já instalada NÃO DEVE ser alterada nem apagada (passa a ser tratada como arquivo do usuário, como qualquer arquivo sem registro hoje); rodando de novo com `--format`, ela volta a ser acompanhada sem ser alterada. Cobre RN-05, RN-24.

### Conteúdo da regra

- CA-15: QUANDO a regra de estilo é lida ENTÃO ela DEVE trazer todos os itens das RN-06 a RN-12, cada um em linguagem direta. Cobre RN-06 a RN-12.
- CA-16: QUANDO a regra de estilo é lida ENTÃO ela DEVE descrever a configuração esperada do Prettier (ponto e vírgula, aspas, recuo, largura da linha e a exceção do arquivo de pacote) e do oxlint (o que dá para verificar dos imports e dos exports), DEVE dizer que os arquivos de configuração não vêm com o kit e DEVE dizer que o que a ferramenta não verifica fica com a revisão. Cobre RN-13.
- CA-17: QUANDO a regra de estilo é lida ENTÃO ela DEVE dizer que, em conflito com o que a stack exige, vence a convenção da stack, com o exemplo do export nomeado em classes do NestJS e do AdonisJS, e DEVE citar como se relaciona com as regras de organização do frontend, de TypeScript, de NestJS, de AdonisJS e com o padrão geral de código. Cobre RN-14.
- CA-18: QUANDO a regra de estilo é lida ENTÃO ela DEVE dizer que, em arquivos JavaScript sem TypeScript, valem só os itens gerais, e que os itens próprios do TypeScript valem só em projeto TypeScript. Cobre RN-15.
- CA-19: QUANDO a regra de estilo é lida ENTÃO ela DEVE dizer que arquivo novo segue o padrão, que código novo em arquivo antigo de outro estilo segue o estilo do arquivo, que arquivo antigo não é reformatado e que a regra de não escrever comentários continua valendo. Cobre RN-16.
- CA-31: QUANDO a regra de estilo é lida ENTÃO ela DEVE dizer que, instalada, vence a configuração de estilo do projeto nos itens que cobre, que no resto vale a convenção do projeto, que isso é a exceção ao padrão geral de código e que a convenção exigida pelo framework continua vencendo. Cobre RN-22, RN-14.
- CA-20: QUANDO a checagem de formato do conteúdo e os testes de padrões rodam ENTÃO a regra de estilo DEVE passar como qualquer regra do kit: título, quebra de linha final, cabeçalho só com arquivos JavaScript, TypeScript e o arquivo de pacote (sem PHP), e no máximo 60 linhas, sem exceção no teste. Cobre RN-14, RN-15, RN-20, RN-21.

### Agentes e documentação

- CA-21: QUANDO a definição de cada dev que escreve código e a do executor são lidas ENTÃO cada uma DEVE mandar seguir a regra de estilo quando ela estiver instalada, e não exigi-la quando não estiver. Cobre RN-17.
- CA-32: QUANDO a definição do `dev-doc` é lida ENTÃO ela DEVE mandar seguir a regra de estilo nos exemplos de código da documentação quando ela estiver instalada, deixando claro que o texto em português continua liberado. Cobre RN-17.
- CA-22: QUANDO a definição do revisor é lida ENTÃO ela DEVE mandar cobrar a regra de estilo quando ela estiver instalada, e não cobrá-la quando não estiver. Cobre RN-17.
- CA-23: QUANDO o README é lido ENTÃO ele DEVE trazer `--format` e `--no-format` na tabela de opções e dizer o que a regra instala, que não instala arquivos de configuração, que funciona com perfil, que a escolha fica guardada e vale nas próximas sincronizações sem repetir a opção, que só `--no-format` a desliga (mantendo a regra editada) e que o padrão só vale para JavaScript e TypeScript. Cobre RN-04, RN-18, RN-23, RN-24, RN-25.
- CA-24: QUANDO o pull request é aberto ENTÃO ele DEVE ter uma nota de mudança minor, com corpo em português simples. Cobre RN-19.

## Critérios de sucesso

- Um projeto novo sincronizado com a opção nova recebe a regra de estilo, e o primeiro código escrito por um dev do time já sai com nomes em inglês, export padrão no final, um símbolo por arquivo e a formatação pedida, sem precisar de instrução à mão.
- Quem já usa o kit e não passa a opção nova não percebe nenhuma diferença.
- Quem ligou o padrão não precisa repetir a opção nas próximas sincronizações, e consegue desligá-lo sem perder uma regra que editou.
- A suíte de testes, o lint, a checagem do catálogo e a conferência de sincronia do próprio kit passam.

## Fora do escopo

- Gravar no projeto arquivos de configuração do Prettier, do oxlint ou do TypeScript: decisão do product-owner e do usuário; a regra só descreve a configuração esperada.
- Reformatar código que já existe no projeto: o padrão vale para código novo.
- Mudar a organização de arquivos e imports só do frontend: já tratada na #118.
- Criar um perfil novo ou incluir a regra nos perfis existentes: a regra só entra pela opção.
- Ligar o padrão no próprio claude-kit, cujo código segue outro estilo.
- Aplicar o padrão a PHP (Laravel) ou a outras linguagens: decisão do usuário em D-2.
- Avisar, na sincronização, que o projeto não tem JavaScript nem TypeScript: decisão do usuário; só o README explica.

## Plano de execução

Dois devs: Dev Back (`dev-backend`) e Dev Doc (`dev-doc`). Cada arquivo tem um único dono.

Fontes do conteúdo sincronizado tocadas nesta tarefa: `rules/` (T2), `agents/` (T5) e `catalog.json` (T3). Elas seguem em ordem fixa de commit, nunca em paralelo entre si: T2, depois T5, depois T3. A próxima só começa depois do commit da anterior. A T2 vem antes da T3 por obrigação: o catálogo não pode apontar para uma regra que ainda não existe, senão a checagem do catálogo e o `npm run sync` do gancho falham. Por isso, "regra, opção e catálogo em paralelo" na Fase 1 não é possível. A T5 não depende do catálogo (o texto dos agentes vale "quando a regra estiver instalada"), então vai logo depois da T2, com o Dev Doc, enquanto o Dev Back faz a T1.

A opção ficou em duas tarefas do Dev Back no mesmo arquivo, em sequência: a T1 liga a seleção da regra pela opção e a T7 guarda a escolha no registro e cria `--no-format`. Assim cada commit fica atômico e a T1 continua do tamanho de antes. A T7 não roda junto da T1 (mesmo arquivo). A T3 não depende da T7: os testes dela usam só `--format`.

A T1 e a T7 mexem no sincronizador, que não é fonte sincronizada, mas é o que o gancho de commit roda (`npm run sync`) a partir da pasta de trabalho. Conferido no gancho: a conferência de sincronia compara os arquivos gerados com o que o perfil `tooling` produz a partir do que vai no commit, e a regra nova e o sincronizador alterado sem a opção não mudam esse resultado. Então a T1 e a T7 ficam em paralelo com a T2 e a T5, com uma condição: o Dev Back mantém o sincronizador sempre executável enquanto edita (passos pequenos, sem deixá-lo quebrado na pasta), porque o gancho do commit do Dev Doc roda o sincronizador da pasta. Se um commit do Dev Doc for recusado porque o `npm run sync` falhou, ele espera o commit do Dev Back e tenta de novo, sem mexer no arquivo do Dev Back.

A T4 (README e guia do projeto) e a T6 (nota de mudança) não tocam fonte sincronizada nem o sincronizador, e rodam em paralelo com o que estiver em andamento. Os textos da ajuda e do relatório e o lugar da escolha no registro ficam fixados na T7 desta especificação, que é o contrato: por isso a T4 pode começar depois da T1, sem esperar a T7, e o reviewer confere que o README bate com a saída final.

- Fase 1 (paralelo): Dev Back: T1 [P] e T6 [P]; Dev Doc: T2 [P] e, depois do commit da T2, T5 [P]
- Gate de fase 1: passou (Dev Back, antes da Fase 2): lint, checagem do catálogo, suíte 884 passando e 0 falhando, conferência do pacote e sincronização sem mudança.
- Fase 2 (paralelo): Dev Back: T7 (depois do commit da T1) e T3 [P] (depois dos commits da T1, da T2 e da T5; pode ir a um executor enquanto o Dev Back faz a T7, porque mexe em outros arquivos); Dev Doc: T4 [P] (depois do commit da T1)
- Gate de fase 2, antes do reviewer: passou (Dev Back, no commit 2edbc5d): lint, checagem do catálogo sem aviso, suíte 906 passando e 0 falhando em duas rodadas, pacote com a regra, sincronização sem mudança e conferência em pasta temporária ok (com `--format`, depois sem opção, depois `--no-format`, com a regra editada mantida intacta).

Gate de fase (ao fim de cada fase e antes do reviewer): `npm run lint` (oxlint e checagem de formato do conteúdo), `npm test` (suíte completa), `node bin/ai-sync.js --check`, `npm pack --dry-run` e `npm run sync` seguido de `git status --short` sem mudança. Ao fim da fase 2, também a conferência à mão em pasta temporária:
`T=$(mktemp -d) && node bin/ai-sync.js "$T" --format && ls -A "$T" "$T/.claude/rules" && node bin/ai-sync.js "$T" && ls "$T/.claude/rules" && node bin/ai-sync.js "$T" --no-format && ls "$T/.claude/rules" && cat "$T/.claude/claude-kit.lock.json"; rm -rf "$T"` (na primeira rodada a regra aparece e não há arquivo de configuração de formatador, linter ou TypeScript na raiz; na segunda, sem opção, a regra continua; na terceira, a regra sai e o registro não tem mais `options`).

O projeto não tem typecheck, build nem formatador (JavaScript sem compilação): o gate é testes, lint, checagem do catálogo e sincronização sem mudança. Não há `Typecheck lento`.

## Tarefas

### T1 [P] Opção `--format` no sincronizador

- O quê: o sincronizador aceita `--format` e, com ela, seleciona os itens do catálogo cujo `applies` inclui `format`, com e sem perfil, cita a opção na ajuda e mostra no relatório uma linha própria sobre o padrão de estilo.
- Onde: `bin/ai-sync.js` (leitura dos argumentos, texto do `--help`, montagem da configuração com e sem perfil, fim do relatório) e um arquivo novo de teste, `tests/format-flag.test.js`.
- Dev: Dev Back
- Depende de: nada
- Reaproveita: `autoConfig` (sem perfil, passar `[...detected, 'format']` só ao `autoConfig`, sem mexer em `detected`, que é o que o relatório imprime); a configuração lida do perfil (com perfil, acrescentar em cada grupo os nomes cujo `applies` inclui `format`, sem repetir); `detectStacks` já ignora stack sem `detect`; `makeCore`, `makeTarget`, `run`, `read`, `exists` e `snapshot` de `tests/helpers.js`, com um catálogo de teste próprio que registra a stack `format` sem `detect` e uma regra de teste com `applies: ["format"]` (não depende da regra real nem do catálogo real).
- Atende: RN-01, RN-02, RN-03, RN-04, RN-05; CA-01 a CA-07, CA-10, CA-11.
- Pronto quando:
  - sem `--format`, com e sem perfil, o resultado (arquivos, controle do que instalou e saída) é igual ao de hoje;
  - com `--format` sem perfil e sem stack, a regra de teste é criada e registrada, a saída diz `Stacks detectadas: nenhuma`, não diz "foi aplicado só o que vale para qualquer projeto" e traz a linha `Padrão de estilo de código ligado (--format).`;
  - com `--format` em projeto React do catálogo de teste, `Stacks detectadas: react` sem `format`;
  - com `--profile` e `--format`, os itens do perfil mais a regra de teste, uma vez só, e a mesma linha do padrão de estilo;
  - nenhum arquivo de configuração de Prettier, oxlint ou TypeScript é criado na pasta sincronizada;
  - arquivo do usuário no mesmo caminho é mantido com aviso, e com `--force` é sobrescrito; regra editada é mantida com aviso;
  - rodar de novo com `--format` sem mudança dá "Tudo em dia, nada mudou.";
  - `--format --teams` liga as duas coisas;
  - projeto com dependência chamada `format` e sem a opção não recebe a regra;
  - `--help` cita `--format` e o que ela instala (o texto final, com `--no-format`, vem na T7);
  - o gate passa.
- Teste: integração com `node --test`. Deve falhar primeiro "com --format sem perfil o projeto recebe a regra de estilo e o relatório diz que o padrão foi ligado" (hoje `--format` é lido como a pasta de destino). Depois os demais casos acima, um teste por comportamento.
- Gate: `node --test tests/format-flag.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 45c8d55; 12 testes da opção escritos antes, 8 falhando pelo motivo certo, depois 12 de 12; lint e checagem do catálogo ok; suíte 884 passando e 0 falhando; reforço do teste de perfil com `--format` no commit e5ab42c, suíte 907 passando e 0 falhando; aprovada pelo reviewer)

### T2 [P] Texto da regra de padrão de estilo de código

- O quê: criar a regra de estilo de código com todos os itens do padrão, a configuração esperada do Prettier e do oxlint, a relação com as regras da stack e o alcance fora do TypeScript.
- Onde: arquivo novo `rules/format-standard.md`.
- Dev: Dev Doc
- Depende de: nada
- Reaproveita: o formato das regras com cabeçalho `paths:` (como `stacks/react/rules/react-organization-standard.md` e `stacks/typescript/rules/typescript-standard.md`); o texto da `react-organization-standard`, que já traz parte dos itens, para manter a mesma forma de dizer.
- Atende: RN-06 a RN-16, RN-20, RN-21, RN-22; CA-15 a CA-20, CA-31.
- Pronto quando:
  - começa com o cabeçalho `paths:` (obrigatório para regra que não vale para todos, pelo teste de padrões) exatamente com `**/*.ts`, `**/*.tsx`, `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs` e `**/package.json`, sem PHP (decisão do usuário em D-2);
  - depois do cabeçalho, título `# Padrão de estilo de código` e uma linha dizendo que a regra só é instalada pela opção `--format`;
  - traz os itens das RN-06 a RN-12, a configuração esperada do Prettier (`semi: false`, aspas duplas, `tabWidth: 4`, `printWidth: 100`, exceção de 2 espaços no `package.json`) e do oxlint (o que é verificável: imports que sobem pasta, import de namespace, export junto da declaração quando a ferramenta permitir), que os arquivos de configuração não vêm com o kit e que o resto fica com a revisão;
  - diz que a convenção da stack vence em conflito (exemplo: export nomeado em classes do NestJS e do AdonisJS) e cita a relação com `react-organization-standard`, `typescript-standard`, `nestjs-standard`, `adonisjs-standard` e `code-standard`;
  - diz que em arquivos JavaScript sem TypeScript valem só os itens gerais e que os itens de TypeScript valem só em projeto TypeScript;
  - diz que arquivo novo segue o padrão, que código novo em arquivo antigo de outro estilo segue o estilo do arquivo, que arquivo antigo não é reformatado e que não se escrevem comentários (D-4);
  - diz que, instalada, a regra vence a configuração de estilo do projeto nos itens que cobre, que no resto vale a convenção do projeto, que isso é a exceção ao `code-standard` e que a convenção exigida pelo framework continua vencendo (D-3);
  - tem no máximo 60 linhas no total, cabeçalho incluído, sem exceção no teste de padrões (decisão do usuário em D-2), já com os itens de D-3 e D-4: se não couber, o texto é enxugado (itens curtos, um por linha, sem repetir o que as regras da stack já dizem);
  - termina com quebra de linha;
  - o gate passa (a checagem do catálogo só avisa que a regra ainda não está no catálogo, até a T3).
- Teste: nenhum nesta tarefa (só texto). O conteúdo é conferido pelos testes da T3.
- Gate: `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 086fdaa; gate: lint e checagem do catálogo ok, só com o aviso esperado de regra fora do catálogo até a T3; aprovada pelo reviewer)

### T3 [P] Registro da regra e da stack `format` no catálogo, com testes do conteúdo

- O quê: registrar a stack `format` (sem `detect`, com descrição dizendo que só a opção `--format` a liga) e o item `format-standard` em `rules` com `applies: ["format"]`, e testar a regra real e a opção com o catálogo real.
- Onde: `catalog.json` e `tests/standards.test.js`.
- Dev: Dev Back
- Depende de: T1, T2 e T5 (commitadas; a T5 pela ordem fixa de commit das fontes sincronizadas)
- Reaproveita: `sync`, `rulesOf` e `projects` de `tests/standards.test.js`; o teste "cada padrão de stack se limita aos arquivos da stack e todo padrão é curto", que passa a cobrir a regra nova sem mudança.
- Atende: RN-01, RN-02, RN-06 a RN-16, RN-20, RN-21, RN-22; CA-31, CA-02, CA-03, CA-04, CA-11, CA-13, CA-14, CA-15 a CA-20.
- Pronto quando:
  - projeto sem stack com `--format` recebe os padrões gerais mais `format-standard`, e sem a opção não recebe;
  - projeto React com `--format` recebe os de React mais `format-standard`;
  - cada perfil com `--format` recebe `format-standard`, e sem a opção não recebe;
  - um teste confere que a regra cita os itens obrigatórios (inglês, `export default`, um símbolo por arquivo, `import type`, `@/`, `import * as`, ponto e vírgula, aspas duplas, 4 e 2 espaços, 100 caracteres, as seis opções do TypeScript, `await`, Prettier, oxlint, que a convenção da stack vence, que em JavaScript sem TypeScript valem só os itens gerais, que o cabeçalho tem só os tipos de arquivo JavaScript, TypeScript e o arquivo de pacote, que arquivo novo segue o padrão e arquivo antigo mantém o próprio estilo, que a regra vence a configuração do projeto nos itens que cobre e que não se escrevem comentários);
  - a stack `format` não tem `detect` e a descrição cita `--format`;
  - `--check` passa sem o aviso de regra fora do catálogo;
  - o `.claude/` do próprio kit continua igual (o perfil `tooling` não recebe a regra);
  - o gate passa.
- Teste: integração e conteúdo com `node --test`. Deve falhar primeiro "projeto sem stack com --format recebe o padrão de estilo de código" (hoje a regra não está no catálogo).
- Gate: `node --test tests/standards.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: economico
- Status: feita (commits 7b525eb e e88e503; a correção do bloqueio do reviewer cobre CA-17, CA-19, CA-20 e CA-31, e com as mutações do reviewer há 1 falha em cada; 77 testes do conteúdo; sugestões do reviewer nos testes da opção no commit 08dbb67, com 26 testes; suíte 909 passando e 0 falhando; lint ok; aprovação do reviewer pendente)

### T4 [P] README e guia do projeto citam a opção `--format`

- O quê: documentar `--format` e `--no-format` no README e na descrição do sincronizador no guia do projeto.
- Onde: `README.md` (tabela de opções e um parágrafo curto) e `.claude/CLAUDE.md` (linha do `bin/ai-sync.js` na tabela de estrutura; este arquivo não é gerado).
- Dev: Dev Doc
- Depende de: T1 (os textos de `--no-format` e da escolha guardada vêm do contrato da T7 nesta especificação)
- Reaproveita: a tabela de opções do README e os parágrafos sobre o que o sincronizador entrega.
- Atende: RN-04, RN-18, RN-23, RN-24, RN-25; CA-23.
- Pronto quando: o README tem `--format` na tabela de opções e um parágrafo dizendo o que ela instala, que não instala arquivos de configuração (com o lembrete de que o gancho de formatação do kit só usa o Prettier se o projeto tiver configuração dele), que funciona com perfil, que a escolha fica guardada e vale nas próximas sincronizações sem repetir a opção, que só `--no-format` desliga (retirando a regra não editada e mantendo a editada com aviso), que apagar o registro do que foi instalado faz perder a escolha, e que o padrão só vale para JavaScript e TypeScript (em outro projeto a regra é instalada, mas não tem efeito); `--no-format` também entra na tabela; o guia do projeto cita a opção na descrição do sincronizador; o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit fe8094e; lint ok; suíte 884 passando e 0 falhando; o README foi conferido com a saída real da T7 e bate; aprovada pelo reviewer)

### T5 [P] Agentes que escrevem e revisam código seguem e cobram a regra de estilo

- O quê: os devs que escrevem código e o executor passam a seguir a regra de estilo quando instalada, o `dev-doc` a segue nos exemplos de código da documentação, e o revisor a cobra, com o teste de conteúdo dos agentes.
- Onde: `agents/dev-frontend.md`, `agents/dev-backend.md`, `agents/dev-mobile.md`, `agents/dev-devops.md`, `agents/dev-database.md`, `agents/dev-fullstack.md`, `agents/executor.md`, `agents/reviewer.md`, `agents/dev-doc.md` (D-5) e `tests/agents.test.js`. Não há agentes em `stacks/*/agents`.
- Dev: Dev Doc (o teste fica com ele para escrever o teste antes do texto sem commitar teste quebrado e manter um dono por arquivo)
- Depende de: T2 (commitada; ordem fixa de commit das fontes sincronizadas)
- Reaproveita: a lista `tddCiters` e o teste "devs que escrevem código, executor e reviewer citam a skill tdd" em `tests/agents.test.js`; a forma "regra que não está instalada não se aplica" já usada pelos devs de frontend.
- Atende: RN-17; CA-21, CA-22, CA-32.
- Pronto quando: cada agente da lista cita `format-standard` dizendo que segue (ou, no revisor, cobra) a regra quando ela estiver em `.claude/rules/`, e que sem ela não a exige; o `dev-doc` cita que segue a regra nos exemplos de código e que o texto em português continua liberado; o teste novo passa; o `.claude/agents/` gerado entra no mesmo commit pelo gancho; o gate passa.
- Teste: conteúdo com `node --test`. Deve falhar primeiro "devs que escrevem código, executor e reviewer citam a regra format-standard quando instalada".
- Gate: `node --test tests/agents.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: economico
- Status: feita (commits a4085d9 e 19cba4b; a correção do bloqueio do reviewer faz o teste exigir também seguir e cobrar a regra; com as mutações do reviewer o teste 16 falha e os outros 17 passam; lint ok; suíte 906 passando e 0 falhando; aprovada pelo reviewer)

### T6 [P] Nota de mudança minor

- O quê: criar a nota de mudança minor das opções `--format` e `--no-format`.
- Onde: arquivo novo em `.changeset/`, com nome único.
- Dev: Dev Back
- Depende de: nada
- Reaproveita: o formato das notas existentes em `.changeset/`.
- Atende: RN-19; CA-24.
- Pronto quando: o arquivo tem o cabeçalho só com `"@felipe-sant/claude-kit": minor` e um corpo de uma ou duas linhas em português simples sobre a opção nova; o gate passa.
- Teste: nenhum (a checagem de nota de mudança do CI confere).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (commit 899c956; nota de mudança minor; lint ok; suíte 884 passando e 0 falhando; aprovada pelo reviewer)

### T7 Escolha guardada no registro e opção `--no-format`

- O quê: o sincronizador guarda no registro do que foi instalado que o padrão foi ligado, mantém a regra nas sincronizações seguintes sem a opção, e ganha `--no-format` para desligar.
- Onde: `bin/ai-sync.js` (leitura dos argumentos, `--help`, montagem da configuração, `writeManifest`, fim do relatório) e `tests/format-flag.test.js`.
- Dev: Dev Back
- Depende de: T1 (commitada; mesmo arquivo)
- Reaproveita: o tratamento de `--teams` e `--no-teams` (variável que começa nula, a última opção vence) e o teste `tests/teams-flag.test.js` como modelo; `previousManifest` e `writeManifest`; a remoção de item que deixou de valer em `syncFiles`, que já remove só o arquivo não editado e mantém o editado com aviso.
- Contrato (fixo nesta especificação, usado pela T4):
  - o registro (`.claude/claude-kit.lock.json`) ganha uma chave de primeiro nível `options`, depois de `files` e de `settings`, com `{ "format": true }`, gravada só quando o padrão está ligado; desligado, a chave não aparece, e o registro fica byte a byte igual ao de hoje;
  - registro sem `options` (inclusive de versões anteriores) é válido e quer dizer padrão desligado;
  - o padrão está ligado quando a rodada tem `--format`, ou quando não tem nenhuma das duas opções e o registro anterior tem `options.format` igual a `true`; `--no-format` desliga; com as duas, vale a última;
  - linha do relatório com o padrão ligado: `Padrão de estilo de código ligado (para desligar, use --no-format).`; ao desligar um padrão que estava ligado: `Padrão de estilo de código desligado (--no-format).`; desligado e sem mudança, nenhuma linha;
  - `--help`: `--format instala a regra de padrão de estilo de código e guarda a escolha nas próximas sincronizações; --no-format a desliga e retira a regra, se você não a editou.`;
  - `--check` não lê nem grava o registro.
- Atende: RN-04, RN-05, RN-24, RN-25; CA-08, CA-09, CA-12, CA-25 a CA-30.
- Pronto quando:
  - ligar com `--format` grava `options.format` no registro;
  - rodar de novo sem opção, com e sem perfil, mantém a regra, o registro e a linha de padrão ligado, e sem mudança diz "Tudo em dia, nada mudou.";
  - `--no-format` remove a regra não editada (listada como removida), apaga `options` do registro e mostra a linha de desligado; a rodada seguinte, sem opção, não traz a regra de volta;
  - `--no-format` com a regra editada não a apaga nem altera, avisa, e apaga `options`;
  - `--no-format` em projeto que nunca ligou não muda nada (registro igual, sem linha nova);
  - registro sem `options` funciona e deixa o padrão desligado; o registro do próprio claude-kit não muda;
  - `--format --no-format` desliga e `--no-format --format` liga;
  - registro apagado depois de ligar: a rodada sem opção não toca na regra; com `--format`, ela volta a ser acompanhada sem ser alterada;
  - `--help` traz o texto do contrato;
  - o gate passa.
- Teste: integração com `node --test`. Deve falhar primeiro "depois de --format a sincronização sem opção mantém a regra e a escolha no registro" (hoje a regra é removida). Depois um teste por item acima.
- Gate: `node --test tests/format-flag.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (commit 86d4aba; 14 testes novos escritos antes, 11 falhando pelo motivo certo; 25 de 25 nos testes da opção; lint e checagem do catálogo ok; suíte 897 passando e 0 falhando; aprovada pelo reviewer)

## Dúvidas

### Do product-owner (regra de negócio)

Nenhuma em aberto.

- D-4: Resolvida pelo product-owner: arquivo novo segue o padrão; código novo em arquivo antigo de outro estilo segue o estilo do arquivo; arquivo antigo não é reformatado. Registrada em RN-16.
- D-5: Resolvida pelo product-owner: o `dev-doc` segue a regra nos exemplos de código da documentação; o texto em português continua liberado. Registrada em RN-17.

### Só o usuário responde

Nenhuma em aberto.

- D-1: Resolvida pelo usuário: a escolha fica guardada no registro do que foi instalado e só `--no-format` a desliga. Registrada em RN-24 e RN-25.
- D-3: Resolvida pelo usuário: a regra vence a configuração de estilo do projeto nos itens que cobre; no resto vale o projeto; a convenção exigida pelo framework continua vencendo. Registrada em RN-22.
- D-2: Resolvida pelo usuário: a regra vale só para JavaScript e TypeScript (cabeçalho com `**/*.ts`, `**/*.tsx`, `**/*.js`, `**/*.jsx`, `**/*.mjs`, `**/*.cjs` e `**/package.json`, sem PHP) e cabe em 60 linhas, sem exceção no teste. Com isso, a antiga D-6 (formatação em PHP) deixou de existir. Registrada em RN-15, RN-20 e RN-21.
