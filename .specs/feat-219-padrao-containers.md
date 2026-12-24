# Padrão de containers e entrega contínua para backend

> Status: implementada (aprovada pelo usuário em 2026-12-23; código aprovado pelo reviewer, relatado pelo dev-devops)
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/219-padrao-containers
> Criada em: 2026-12-23

## Objetivo

Criar uma regra única de containers e entrega contínua, entregue sozinha aos projetos de backend. O conjunto se repete em todo backend e tem armadilhas conhecidas (geração de código que falha na instalação só de produção, imagem que cresce sem ninguém notar). Com a regra, o time não redescobre isso a cada projeto.

## Regras

Fonte de RN-01 a RN-10: issue #219 e pedido da orchestrator. Fonte de RN-11 e RN-12: convenções do kit, conferidas no repositório.

- RN-01 (imagem): construída em várias etapas, com base de versão fixada. A etapa final leva só o compilado e as dependências de produção e roda sem privilégios. O tamanho é medido e justificado, com antes e depois.
- RN-02 (instalação só de produção): código gerado na instalação é gerado na etapa de construção e provado na imagem final. Dependências opcionais que sobram são avaliadas, e a retirada só vale com prova de que a aplicação sobe.
- RN-03 (migração): etapa ou imagem própria, sem privilégios, com a ferramenta instalada a partir das versões travadas e das correções fixadas do projeto, nunca avulsa. A auditoria de vulnerabilidades roda dentro da imagem.
- RN-04 (ambiente local): um único comando sobe aplicação e banco, na ordem banco saudável, migração concluída com sucesso, aplicação. A configuração vem do mesmo arquivo usado fora do container, e só o endereço do banco muda. Nenhuma senha fica nos arquivos versionados, as portas só aceitam a própria máquina e os dados ficam em volume nomeado.
- RN-05 (saúde e desligamento): a verificação de saúde usa o próprio ambiente de execução. A aplicação recebe direto o sinal de desligamento, e o prazo de parada do container combina com o dela.
- RN-06 (CI): prova as imagens com um banco de verdade, sem segredos e sem publicar, e sempre mostra os registros e limpa o que criou.
- RN-07 (atualização automática): cobre dependências, ações do CI, imagens e arquivo de composição, toda semana em dia fixo. Há um PR por pacote, exceto os que precisam subir juntos, que vêm agrupados e sem versões instáveis nem majors. Nada é mesclado sozinho. Os alertas e as correções automáticas de segurança são conferidos à parte, nas configurações do repositório.
- RN-08 (versões fixadas por segurança): cada uma é registrada no README com o motivo, revista periodicamente e removida quando a dependência corrigir.
- RN-09 (prova real): a entrega é provada rodando com Docker de verdade, e só o que foi criado é removido, pelo nome.
- RN-10 (alcance): uma única regra, genérica, sem citar projeto, empresa nem repositório, entregue a projetos NestJS, Laravel e AdonisJS.
- RN-11 (formato): curta, em tópicos, em português, com no máximo 60 linhas e com a lista de arquivos a que se aplica.
- RN-12 (convenção local): convenção já existente no projeto vence a regra, como nos outros padrões de stack.

## Critérios de aceite

Os CA-01 a CA-09 são conferidos lendo a regra e pelo teste de conteúdo da T1.

- CA-01 (RN-01): QUANDO o dev ler a parte de imagem ENTÃO a regra DEVE exigir várias etapas, base com versão fixada, etapa final só com o compilado e as dependências de produção, usuário sem privilégios e tamanho medido e justificado com antes e depois.
- CA-02 (RN-02): QUANDO o projeto gerar código na instalação ou tiver dependências opcionais ENTÃO a regra DEVE explicar por que a instalação só de produção falha ou deixa sobras, mandar gerar na construção, avaliar a retirada das opcionais e provar as duas coisas na imagem final.
- CA-03 (RN-03): QUANDO houver migração ENTÃO a regra DEVE exigir etapa ou imagem própria sem privilégios, proibir a instalação avulsa da ferramenta, dizer o motivo (ignora as versões travadas e reabre vulnerabilidades) e pedir a auditoria dentro da imagem.
- CA-04 (RN-04): QUANDO o dev montar o ambiente local ENTÃO a regra DEVE trazer a ordem de subida e todos os itens da RN-04, e avisar que a senha entra crua no endereço do banco: precisa ser segura para URL e, ao trocá-la, o endereço muda junto.
- CA-05 (RN-05): QUANDO o dev configurar saúde e desligamento ENTÃO a regra DEVE proibir instalar ferramenta só para a verificação, avisar que a rota de saúde não prova o banco se a aplicação sobe sem ele, exigir a aplicação como processo principal, sem intermediário, e alinhar os prazos de parada.
- CA-06 (RN-06): QUANDO o CI rodar ENTÃO a regra DEVE exigir, nesta ordem, construir as imagens, subir o banco, migrar com sucesso, subir a aplicação, esperar ficar saudável e conferir que não roda como administrador; e, mesmo com falha, mostrar os registros e remover os containers.
- CA-07 (RN-07): QUANDO o dev configurar a atualização automática ENTÃO a regra DEVE trazer todos os itens da RN-07 e avisar que: imagens e arquivo de composição são configurados em separado; a mensagem segue o padrão de commits do projeto; sem o rótulo no repositório, a lista de rótulos fica vazia; por padrão, só dependências declaradas recebem atualização de versão; é preciso conferir, nas configurações do repositório, se os alertas e as atualizações automáticas de segurança estão ligados, porque o arquivo de atualização automática não os liga.
- CA-08 (RN-07): QUANDO a regra tratar de ignorar majors ENTÃO DEVE dizer que ignorar por tipo de atualização (major, por exemplo) não barra correção de segurança, e que ignorar o pacote inteiro ou versões específicas pode barrar, sem afirmar além disso.
- CA-09 (RN-08, RN-09): QUANDO houver versão fixada por segurança ou entrega de container ENTÃO a regra DEVE exigir o registro, a revisão e a remoção da RN-08 e uma prova real que cubra subida do zero, migração, rota de saúde, usuário sem privilégios, tamanho e limpeza pelo nome.
- CA-10 (RN-10): QUANDO um projeto NestJS, Laravel ou AdonisJS sincronizar ENTÃO o sistema DEVE entregar a regra uma única vez, mesmo com mais de uma dessas stacks.
- CA-11 (RN-10): QUANDO um projeto sem nenhuma dessas stacks sincronizar (só React, por exemplo) ENTÃO o sistema NÃO DEVE entregar a regra.
- CA-12 (RN-10, RN-11, RN-12): QUANDO a regra for conferida ENTÃO DEVE ter até 60 linhas, listar os arquivos a que se aplica, dizer que a convenção do projeto vence e não citar projeto, empresa nem repositório.

## Critérios de sucesso

- Lint, suíte completa e checagem do catálogo passam, e a cópia gerada está em dia.
- Um projeto de cada stack de backend recebe a regra em uma pasta temporária.

## Fora do escopo

- Agentes de infraestrutura e revisor passarem a citar e cobrar a regra: PR da issue #223. O segundo critério de aceite da #219 só se cumpre lá.
- Skill de imagem e ambiente local: PR da issue #222.
- Perfis escolhidos à mão: o perfil `backend` não recebe regra de stack hoje (nem a do NestJS) e continua assim.
- Arquivos prontos de container ou de CI: a regra orienta, não entrega modelos.

## Decisões técnicas

- Arquivo em `rules/container-standard.md`, com `applies` `["nestjs", "laravel", "adonisjs"]`. `stacks/<stack>/` é para o que vale só para uma stack, e `rules/` é para regras compartilhadas.
- Há suporte sem mudar código: o `ai-sync` escolhe pelo `applies` (basta uma stack bater) e copia do `path`; o lint lê `rules/` e `stacks/*/rules/`; o `--check` só exige que as stacks existam.
- Precedentes: `format-standard` está em `rules/` sem ser `["all"]`; `unit-component-testing` tem duas stacks no `applies`.
- `tests/standards.test.js` exige `paths:` e até 60 linhas, e compara a lista exata de regras por stack. Por isso o registro no catálogo muda esse teste no mesmo commit.
- D-01, efeito do `ignore` na segurança: `update-types` não barra atualização de segurança; `dependency-name` sem filtro ou `versions` pode barrar. Fonte: [documentação do GitHub](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/controlling-dependencies-updated).
  - A frase da página sobre `update-types` ("Security updates will always be created regardless of the `update-types` setting") está na seção do `allow`. Para o `ignore`, o código do Dependabot (`ignore_condition.rb`) confirma o mesmo efeito.
  - A página diz que o `ignore` alcança versão e segurança em geral, mas não detalha o `versions` em atualização de segurança. A regra não deve afirmar além de "pode barrar".
- D-02, projetos sem npm: princípio genérico, com os comandos de npm marcados como exemplo e sem equivalentes do Composer. Fonte: decisão do usuário, relatada pelo dev-devops.

## Plano de execução

Fase única (sequencial): T1 → T2 → T3 → T4. Sem `[P]`: a T1 e a T2 alimentam a mesma cópia gerada, então a T2 só começa depois do commit da T1.

Gate de fase (antes do reviewer): é a T4. O projeto não tem typecheck, build nem formatador.

Os PRs das outras regras de backend devem mexer no `catalog.json` e nas mesmas listas de `tests/standards.test.js`: espere conflito simples ao mesclar.

## Tarefas

### T1: Regra de containers
- O quê: escrever a regra com o conteúdo de RN-01 a RN-12.
- Onde: `rules/container-standard.md` e `tests/standards.test.js`.
- Dev: dev-devops. Modelo: padrao.
- Depende de: nada.
- Reaproveita: formato de `stacks/nestjs/rules/nestjs-standard.md` e o teste de termos obrigatórios da `format-standard`.
- Atende: CA-01 a CA-09 e CA-12.
- Pronto quando:
  - `paths:` cobre Dockerfile, `.dockerignore`, arquivos de compose, workflows, `dependabot.yml` e `package.json`.
  - O texto traz `--ignore-scripts`, `--omit=dev`, `--omit=optional`, `overrides`, `audit`, `service_completed_successfully`, `service_healthy`, `127.0.0.1`, `curl`, PID 1, `if: always()`, `docker`, `docker-compose`, `labels: []`, `commit-message.prefix`, `update-types` e `versions`.
  - Os comandos de npm aparecem marcados como exemplo, sem equivalentes do Composer.
- Teste: conteúdo, escrito primeiro e falhando porque o arquivo não existe. Lê a regra pelo caminho, pois ela ainda não está no catálogo.
- Gate: `node --test tests/standards.test.js`, `npm run lint` e `node bin/ai-sync.js --check` (o aviso de item fora do catálogo é esperado só aqui).
- Status: feita (b0925f4, com ajustes pedidos pelo reviewer em 3ba10d3: dependência opcional e de desenvolvimento ao mesmo tempo, PID 1 sem tratador de sinal e `dependabot.yaml`). Vermelho: os dois testes de conteúdo falharam com ENOENT antes da regra. Gate: passou, conferido na T4.

### T2: Registro no catálogo
- O quê: registrar `container-standard` para as três stacks e atualizar as listas esperadas nos testes.
- Onde: `catalog.json` e `tests/standards.test.js` (`stackRules` e o caso Laravel com pacote de idiomas).
- Dev: dev-devops. Modelo: economico.
- Depende de: T1.
- Reaproveita: testes por stack existentes; o de React já cobre a não entrega.
- Atende: CA-10 e CA-11.
- Pronto quando: cada stack de backend recebe a regra, um projeto com duas delas a recebe uma vez e o `--check` não avisa nada.
- Teste: integração. As listas esperadas e o caso de duas stacks de backend falham antes do registro.
- Gate: `node --test tests/standards.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Status: feita (cd112b2). Vermelho: 6 testes, das listas de regras por stack e do caso NestJS com Laravel, falharam antes do registro. Gate: passou, conferido na T4.

### T3: Nota de mudança
- O quê: criar a nota `minor`, em uma ou duas linhas de português simples.
- Onde: `.changeset/feat-219-padrao-containers.md`.
- Dev: dev-devops. Modelo: economico.
- Depende de: T2.
- Reaproveita: formato descrito no `.claude/CLAUDE.md`.
- Atende: convenção de versão do kit.
- Pronto quando: a nota tem só a linha do pacote com `minor` e o corpo.
- Teste: nenhum.
- Gate: `npm run lint` e `npm test`.
- Status: feita (f320c1a). Gate: passou, conferido na T4.

### T4: Conferência final
- O quê: rodar o gate de fase e relatar o resultado, sem commit.
- Onde: worktree da tarefa e uma pasta temporária.
- Dev: dev-devops. Modelo: economico.
- Depende de: T3.
- Reaproveita: roteiro "Verificar uma mudança" do `.claude/CLAUDE.md`.
- Atende: critérios de sucesso.
- Pronto quando: passam `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm pack --dry-run` (com a regra no pacote); `npm run sync` não deixa mudança; e a sincronização em pasta temporária entrega a regra em cada stack de backend e não em um projeto só React.
- Teste: nenhum novo.
- Gate: os comandos acima.
- Status: feita (sem commit). Lint ok, 913 testes, `ai-sync --check` ok, pacote com a regra, `npm run sync` sem mudança e, em pasta temporária, a regra chega a NestJS, Laravel e AdonisJS e não a React.

## Dúvidas

Nenhuma.
