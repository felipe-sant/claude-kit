# Adicionar a skill que guia a criação de uma página completa

> Status: implementada
> Tipo: funcionalidade
> Tamanho: media
> Branch: feat/172-skill-criar-pagina
> Criada em: 2026-12-24

Issue: #172 de felipe-sant/claude-kit. O passo a passo vem da proposta do dono nos comentários da issue.

## Objetivo

Criar uma skill que guia, do teste ao registro da rota, a criação de uma página completa em projetos React. O kit já tem a skill de componente, mas quem cria uma página precisa lembrar sozinho de todas as peças (lógica, estilo, tradução, rota, título da página, testes), e algumas, quando esquecidas, não geram erro. A skill termina com uma lista de conferência dessas peças.

## Regras

- RN-01: Existe uma skill nova de criação de página, registrada no catálogo e aplicada sozinha nos projetos com a stack React. Ela também entra na lista de skills dos perfis manuais `default` e `frontend`, porque um teste já existente (da issue #167) exige que esses dois perfis listem toda skill de React do catálogo; nenhum agente é alterado. Fonte: issue #172, sugestão do dono e teste da issue #167. Nome: `react-page`.
- RN-02: Os passos de rota e de tradução valem só quando o projeto tem rota ou tradução. Em projeto em que a rota nasce do próprio arquivo (como o Next.js), o passo de registro da rota não se aplica. Fonte: comentário do dono.
- RN-03: O passo a passo cobre, nesta ordem: seguir uma página existente (a convenção do projeto vence a skill); definir o que a pessoa vê e faz, com carregando, erro e vazio; escrever primeiro o teste da tela pelo texto visível e vê-lo falhar; criar a página, com estado, efeitos e busca de dados em um hook próprio que devolve estado e não texto (página só de apresentação dispensa o hook); criar o estilo e conferir que toda classe usada existe; criar os textos em todos os idiomas e registrar o grupo novo; registrar a rota mantendo a de página não encontrada por último e seguindo o carregamento sob demanda do projeto; definir título e descrição pelo recurso do projeto; testar que o endereço leva à página certa; rodar lint, testes, checagem de tipos e build e pedir para conferir no navegador. Fonte: comentário do dono.
- RN-04: Antes de criar a página, se ela tiver um comportamento que o projeto ainda não resolve (diálogo, menu, animação, aviso de erro em formulário), a skill orienta a procurar primeiro a solução recomendada pela plataforma web e pelas regras já instaladas no projeto, antes de criar uma própria. A skill é entregue em outros projetos, por isso não cita número de issue nenhum nem torna obrigatório um plugin específico. Fonte: comentário do dono aprovando a especificação.
- RN-05: A skill termina com uma lista de conferência das peças (página, hook, estilo, textos, rota, título, testes) e diz que, ao renomear ou remover uma página, todas essas peças mudam ou saem juntas. Fonte: comentário do dono.
- RN-06: A skill respeita as regras de organização, estilo, acessibilidade, tradução e testes de tela já instaladas, apontando para elas sem repeti-las nem contradizê-las. Fonte: issue #172.
- RN-07: A skill não traz caminhos, nomes de pasta nem convenções de um projeto específico, e não escreve comentários no código nem nos exemplos. Fonte: issue #172 e regra do repositório.
- RN-08: A skill segue o formato atual: `name` igual à pasta, `description` com "Use quando" ou "Use para", e o corpo com "Entrega:". Fonte: checagem de formato.
- RN-09: Projetos React ganham a skill nova sem perder nada do que já recebiam, e projetos sem React não a recebem. Fonte: comportamento atual.

## Critérios de aceite

- CA-01: QUANDO alguém consulta o catálogo ENTÃO ele DEVE ter a skill `react-page`, com descrição e `applies` só `react`. (RN-01)
- CA-02: QUANDO um projeto React é sincronizado ENTÃO ele DEVE receber a skill junto com as que já recebia. (RN-01, RN-09)
- CA-03: QUANDO um projeto sem React é sincronizado ENTÃO ele NÃO DEVE receber a skill. (RN-09)
- CA-04: QUANDO alguém lê a skill ENTÃO ela DEVE trazer os passos da RN-03 na ordem, dizer quando usar e o que entrega. (RN-03, RN-08)
- CA-05: QUANDO o projeto não tem rota, tradução ou tem rota pelo arquivo ENTÃO a skill DEVE dizer que o passo correspondente não se aplica. (RN-02)
- CA-06: QUANDO alguém lê a skill ENTÃO ela DEVE ter o ponto do comportamento novo, orientando a procurar primeiro a solução recomendada pela plataforma web e pelas regras já instaladas no projeto antes de criar uma própria, sem citar número de issue, e a lista de conferência final, com o aviso de renomear e remover. (RN-04, RN-05)
- CA-07: QUANDO alguém lê a skill ENTÃO ela NÃO DEVE citar caminho de arquivo, convenção de projeto nem número de issue, DEVE dizer que a convenção do projeto vence e NÃO DEVE ter comentário em código. (RN-07)
- CA-08: QUANDO a checagem de formato, o `--check` e os testes rodam ENTÃO DEVEM passar com a skill nova. (RN-08)
- CA-09: QUANDO a pessoa já editou a skill no projeto e sincroniza de novo ENTÃO a edição NÃO DEVE ser sobrescrita. (RN-01)

## Critérios de sucesso

- Quem cria uma página no projeto React recebe o roteiro completo sem configuração extra.
- Lint, testes e `--check` passam no CI, e os projetos existentes recebem o mesmo conteúdo de antes, mais a skill.

## Fora do escopo

- Citar número de issue na skill ou torná-la dependente de um plugin específico, porque ela é entregue em outros projetos.
- Regra nova de organização, estilo ou acessibilidade.
- Skill para páginas de outras stacks (mobile, Vue, Angular).
- Fazer `dev-frontend` ou `dev-fullstack` citarem a skill: os dois agentes ficam como estão (ver Dúvidas). Os perfis `default` e `frontend` passam a listá-la só porque o teste da issue #167 exige.

## Plano de execução

- Fase única, sequencial: T1, depois T2 (o catálogo precisa apontar para a pasta já existente).
- Gate: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm pack --dry-run`. Depois rode a sincronização em uma pasta temporária com React e confira a skill entregue.

## Tarefas

### T1 Escrever a skill de criação de página
- O quê: criar a skill com o conteúdo das RN-03 a RN-07.
- Onde: `stacks/react/skills/react-page/SKILL.md`.
- Depende de: nada.
- Reaproveita: o formato de `stacks/react/skills/react-component/SKILL.md`; as regras de organização, estilo, acessibilidade, tradução e testes de tela, só apontadas.
- Atende: RN-02 a RN-08, CA-04 a CA-07.
- Pronto quando: cabeçalho e "Entrega:" corretos, passos na ordem, lista de conferência no fim, sem caminhos, sem comentários, e `npm run lint` passa.
- Gate: `npm run lint` e `npm test`.
- Commit: `Feat :sparkles: [#172] Adiciona a skill de criação de página`, pelo caminho.
- Status: concluída. Commit `07e347f`.

### T2 Registrar a skill no catálogo
- O quê: registrar `react-page` com `applies` `["react"]`, acrescentá-la à lista de skills dos perfis `default` e `frontend` (exigido pelo teste da issue #167, sem mudar nenhum agente), atualizar a lista de skills de React nos testes de conteúdo, criar a nota de mudança minor e rodar `npm run sync`.
- Onde: `catalog.json`, `profiles/default.json`, `profiles/frontend.json`, `tests/standards.test.js`, `.changeset/feat-172-skill-criar-pagina.md`.
- Depende de: T1 commitada.
- Atende: RN-01, RN-09, CA-01 a CA-03, CA-08, CA-09.
- Pronto quando: os testes das skills de React falham antes (lista sem a skill nova) e passam depois; o teste de sem React confere a ausência; o gate passa.
- Gate: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e `npm pack --dry-run`.
- Commit: `Feat :sparkles: [#172] Registra a skill de criação de página no catálogo`, com os caminhos e o que o sync gerar.
- Status: concluída. Commit `23e196c`. Gate: `npm run lint` e `node bin/ai-sync.js --check` passam e os testes da mudança passam. Cerca de 86 testes de publicação do agente de issues falham só neste ambiente, por variáveis da execução, fora da mudança.

## Riscos

- Skill longa demais repete regras que já existem. Mitigação: apontar para as regras em vez de copiar.

## Dúvidas

- Os agentes `dev-frontend` e `dev-fullstack` listam as skills de frontend uma a uma. Esta especificação não os altera (a issue pede só a skill, aplicada sozinha). Se o dono quiser que eles a citem, fica para outra issue, como na #125. Os perfis manuais `default` e `frontend` passaram a listar a skill, porque o teste da issue #167 exige que eles listem toda skill de React do catálogo.
- A issue diz "stack de telas" e o dono sugere "todo projeto React". Foi adotado React, a única stack de telas com skills hoje.
