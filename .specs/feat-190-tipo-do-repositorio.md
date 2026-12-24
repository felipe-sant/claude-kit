# Identificar o tipo do repositório, como pacote publicado

> Status: implementada (reviewer aprovou e5d3bd2 e qa aprovou df3eb79, sem achado em aberto; o que veio depois de df3eb79 foi conferido só pelo reviewer)
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/190-tipo-do-repositorio
> Criada em: 2026-12-24

## Objetivo

Hoje o kit trata todo repositório do mesmo jeito. Ele sabe quais tecnologias o projeto usa (as stacks), mas não sabe o que o repositório é: uma aplicação, um pacote publicado ou um serviço. Um pacote publicado tem preocupações que uma aplicação não tem (o que entra no arquivo publicado, compatibilidade de versões, proteção contra publicação acidental), e sem saber o tipo o kit não consegue entregar nada disso. Cada repositório precisa descobrir e repetir essas regras por conta própria.

Esta tarefa dá ao kit uma forma de saber o tipo do repositório: uma lista fechada de tipos, com um padrão para quem não informar, uma opção para escolher o tipo, a descoberta automática quando ele é óbvio (pacote publicável), a pergunta quando não é, e a escolha guardada no registro do que foi instalado, valendo nas próximas sincronizações. Agentes, regras e skills podem ser registrados para um tipo e só são instalados nos repositórios desse tipo. Esta tarefa entrega só o tipo e a possibilidade de ligar conteúdo a ele: as regras para pacotes publicados são a issue #191, e até lá nenhum tipo liga conteúdo.

## Regras

- RN-01: O kit tem uma lista fechada de três tipos de repositório: aplicação (`app`), pacote publicado (`package`) e serviço (`service`). Cada repositório tem um só tipo. Fonte: issue #190 e respostas do usuário na issue #190 (D-1).
- RN-02: Quem não informa o tipo, e cujo repositório não tem tipo descoberto, fica com o padrão, aplicação (`app`). Fonte: issue #190 e respostas do usuário na issue #190 (D-2).
- RN-03: O tipo é informado por uma opção nova do sincronizador, `--type <tipo>`. Só os tipos da lista são aceitos; outro valor, ou a opção sem valor, é recusado com a lista dos aceitos, e nada é copiado. Fonte: issue #190 (lista fechada).
- RN-04: O tipo escolhido fica guardado no registro do que foi instalado, no mesmo lugar em que já ficam as escolhas das opções `--format` e `--test-filter`, sem arquivo novo, e vale nas próximas sincronizações sem repetir a opção. Fonte: issue #190 e respostas do usuário na issue #190 (D-3).
- RN-05: Quando o tipo ainda não foi informado nem guardado, o sincronizador tenta descobri-lo. É pacote publicado o repositório com um pacote npm publicável na raiz: tem nome e versão, não é privado e traz ao menos um sinal de publicação (configuração de publicação, lista de arquivos publicados, comando instalável ou pontos de entrada exportados). Composer, outros gerenciadores e repositório com vários pacotes não são descobertos: a pessoa informa o tipo. Fonte: issue #190 e respostas do usuário na issue #190 (D-4); como reconhecer o repositório com vários pacotes está em D-11. A configuração do pnpm só conta quando lista pacotes ou quando não dá para lê-la; se traz só ajustes, não impede a descoberta. Fonte deste detalhe: decisão da orchestrator durante a implementação.
- RN-06: Quando o tipo não foi informado, não está guardado e não foi descoberto, o sincronizador pergunta o tipo, mostrando a lista e o padrão. Ele só pergunta quando há uma pessoa no terminal; sem terminal (automação, gancho de commit, CI), usa o padrão sem perguntar e avisa como escolher. Fonte: issue #190 e respostas do usuário na issue #190 (D-5). Quando o ambiente se identifica como automação (CI), vale como sem terminal, mesmo que haja um. Fonte deste detalhe: decisão da orchestrator durante a implementação.
- RN-07: Tipo descoberto e tipo respondido na pergunta ficam guardados como o informado pela opção. O padrão usado sem terminal não é guardado, para que a próxima sincronização em terminal ainda pergunte. Fonte: issue #190 e respostas do usuário na issue #190 (D-6). Guardar o descoberto significa que ele não muda sozinho se o repositório deixar de ser publicável.
- RN-08: A ordem de decisão do tipo é: a opção da rodada, depois o tipo guardado, depois o descoberto, depois a resposta da pergunta, e por fim o padrão. Fonte: issue #190 (pergunta "quando ainda não foi informado").
- RN-09: Agentes, regras e skills podem ser registrados para um ou mais tipos, e só são instalados quando o repositório é de um desses tipos. Isso vale com e sem a escolha de perfil. Fonte: issue #190. Ganchos, modelos de configuração e arquivos do GitHub ficam de fora (D-10). Item registrado para uma stack e também para um tipo entra quando qualquer um dos dois vale, ou quando o perfil o lista. Fonte deste detalhe: decisão da orchestrator, coerente com o que já vale entre stacks.
- RN-10: Mudar o tipo (rodando com outro `--type`) troca o tipo guardado e, na mesma rodada, instala o que vale para o tipo novo e retira o que valia só para o antigo. O que o usuário editou não é apagado: fica, com aviso, como hoje. Fonte: issue #190 e garantia do sincronizador de nunca apagar arquivo do usuário.
- RN-11: O tipo fica legível para agentes, regras e skills no registro do que foi instalado. Quando o registro não traz tipo, vale o padrão, aplicação, e a documentação diz isso. Nenhum agente muda de comportamento nesta issue. Fonte: issue #190 e respostas do usuário na issue #190 (D-6 e D-7).
- RN-12: Retirada. As regras de pacote publicado são a issue #191, e nenhum tipo liga conteúdo nesta entrega. Fonte: respostas do usuário na issue #190 (D-8).
- RN-13: O sincronizador continua sem apagar nem sobrescrever arquivo do usuário: o que o tipo instala segue o mesmo controle do que foi instalado e a mesma opção de forçar de hoje. Fonte: garantia do sincronizador (guia do projeto).
- RN-14: Registro do que foi instalado de versão anterior, sem tipo guardado, continua válido. Projeto que não é pacote e roda sem terminal não percebe diferença: mesmos arquivos e mesmo registro. Fonte: guia do projeto (compatibilidade).
- RN-15: A opção `--type` e a lista de tipos aparecem na ajuda do sincronizador, e o tipo em uso aparece no relatório ao fim de cada sincronização. Fonte: issue #190.
- RN-16: A documentação do kit lista os tipos aceitos, o padrão, como o tipo é descoberto, como mudá-lo e o que cada tipo liga, dizendo que por enquanto nenhum liga conteúdo. Fonte: issue #190.
- RN-17: A mudança é uma versão minor (opção nova do sincronizador e novo tipo de registro no catálogo), sem quebrar nenhuma opção existente. Fonte: regra de versão do projeto.
- RN-18: O próprio claude-kit é reconhecido como pacote publicado. Nele, a única mudança é o tipo guardado no registro e a linha do tipo no relatório: nenhum agente, regra ou skill entra ou sai. A conferência feita a cada commit, que sincroniza em uma pasta vazia e compara, passa a reconhecer o mesmo tipo. Fonte: respostas do usuário na issue #190 (D-9); o ajuste da conferência é consequência dela.

## Critérios de aceite

### Lista de tipos e opção

- CA-01: QUANDO a ajuda do sincronizador é pedida ENTÃO ela DEVE citar `--type <tipo>`, listar os tipos aceitos, dizer qual é o padrão e que a escolha fica guardada. Cobre RN-01, RN-02, RN-04, RN-15.
- CA-02: QUANDO o sincronizador roda com `--type` e um tipo da lista ENTÃO ele DEVE usar esse tipo, guardá-lo no registro e mostrar no relatório o tipo em uso e que ele foi informado. Cobre RN-03, RN-04, RN-15.
- CA-03: QUANDO o sincronizador roda com `--type` e um valor fora da lista (inclusive com letras maiúsculas, espaços ou vazio) ENTÃO ele DEVE recusar com uma mensagem que lista os tipos aceitos, terminar com erro e não copiar nem alterar nenhum arquivo, nem o registro. Cobre RN-03.
- CA-04: QUANDO o sincronizador roda com `--type` sem valor depois, ou seguido de outra opção ENTÃO ele DEVE recusar dizendo que falta o tipo e listando os aceitos, terminar com erro e não copiar nada. Cobre RN-03.
- CA-05: QUANDO o tipo foi guardado e o sincronizador roda de novo sem `--type`, com ou sem perfil ENTÃO ele DEVE usar o tipo guardado, sem perguntar e sem tentar descobrir, e mostrar que o tipo veio do registro. Cobre RN-04, RN-08.
- CA-06: QUANDO o tipo está guardado e o sincronizador roda de novo, com ou sem o mesmo `--type`, sem mudança no kit nem no projeto ENTÃO nada DEVE mudar (nem o registro) e o relatório DEVE dizer que está tudo em dia, além da linha do tipo. Cobre RN-04, RN-13.
- CA-07: QUANDO `--type` aparece mais de uma vez na mesma linha de comando ENTÃO DEVE valer a última, como nas outras opções do sincronizador. Cobre RN-03.

### Descoberta, pergunta e padrão

- CA-08: QUANDO o repositório tem um pacote npm publicável na raiz (RN-05), não há tipo guardado e a rodada não tem `--type` ENTÃO o sincronizador DEVE usar o tipo pacote publicado sem perguntar, guardá-lo e mostrar que ele foi descoberto. Cobre RN-05, RN-07.
- CA-09: QUANDO o pacote da raiz é privado ou não tem sinal de publicação, só há pacote em uma subpasta, o projeto é só de Composer ou outro gerenciador, ou o repositório tem vários pacotes (ou uma configuração do pnpm que não pode ser lida) ENTÃO ele NÃO DEVE ser descoberto como pacote publicado; se a configuração do pnpm traz só ajustes, sem listar pacotes, ela NÃO DEVE impedir a descoberta. Cobre RN-05.
- CA-10: QUANDO o tipo não foi informado, não está guardado, não foi descoberto e o sincronizador roda em um terminal com uma pessoa ENTÃO ele DEVE perguntar o tipo, mostrando a lista e o padrão, e guardar a resposta. Cobre RN-06, RN-07.
- CA-11: QUANDO a pessoa responde à pergunta só com Enter ENTÃO o sincronizador DEVE usar o tipo padrão e guardá-lo. Cobre RN-02, RN-06, RN-07.
- CA-12: QUANDO a pessoa responde à pergunta com um valor fora da lista ENTÃO o sincronizador DEVE dizer que o valor não é aceito, listar os tipos e perguntar de novo, sem copiar nada antes de ter um tipo válido. Cobre RN-03, RN-06.
- CA-13: QUANDO a entrada da pergunta termina sem resposta (por exemplo, a pessoa fecha a entrada) ENTÃO o sincronizador DEVE usar o tipo padrão sem guardá-lo, seguir a sincronização e mostrar que usou o padrão por falta de resposta e como escolher outro com `--type`. Cobre RN-06, RN-07.
- CA-14: QUANDO o tipo não foi informado, não está guardado, não foi descoberto e o sincronizador roda sem terminal, ou em automação (CI) mesmo com terminal, ENTÃO ele NÃO DEVE perguntar nem ficar parado esperando, DEVE usar o tipo padrão sem guardá-lo e DEVE mostrar que usou o padrão e como escolher outro com `--type`. Cobre RN-02, RN-06, RN-07.
- CA-15: QUANDO o registro do que foi instalado é de uma versão anterior, sem tipo guardado, e o projeto não é pacote publicável, e o sincronizador roda sem terminal ENTÃO ele DEVE produzir os mesmos arquivos e o mesmo registro de hoje, e a única diferença no relatório DEVE ser a linha do tipo. Cobre RN-14.
- CA-16: QUANDO o tipo está guardado no registro com um valor que não existe mais na lista ENTÃO o sincronizador DEVE tratar como se não houvesse tipo guardado (descobrir, perguntar ou usar o padrão), avisar que o tipo guardado não é mais aceito, e NÃO DEVE terminar com erro. Cobre RN-03, RN-14.
- CA-17: QUANDO o registro do que foi instalado é apagado depois de escolher um tipo ENTÃO a escolha DEVE se perder e o tipo DEVE ser decidido de novo pela ordem da RN-08, sem alterar nem apagar arquivos já instalados que deixaram de ser acompanhados. Cobre RN-08, RN-13.

### O que cada tipo instala

Estes critérios são provados com um catálogo de teste, que registra um agente, uma regra e uma skill para o tipo pacote publicado. O catálogo real não liga nada a nenhum tipo.

- CA-18: QUANDO o tipo em uso é pacote publicado, com ou sem perfil ENTÃO o sincronizador DEVE instalar, além do de sempre, o agente, a regra e a skill registrados para esse tipo, uma vez só, e registrá-los no controle do que instalou. Cobre RN-09.
- CA-19: QUANDO o tipo em uso é aplicação ou serviço ENTÃO o sincronizador NÃO DEVE instalar o que vale só para pacote publicado, mesmo que o perfil escolhido o liste, e NÃO DEVE terminar com erro por isso. Cobre RN-09.
- CA-20: QUANDO o tipo muda de pacote publicado para outro, com ou sem perfil, e o conteúdo desse tipo não foi editado ENTÃO o sincronizador DEVE retirá-lo, listá-lo como removido, guardar o tipo novo e mostrar que o tipo mudou, de qual para qual. Sempre que o tipo guardado muda, mesmo sem mudança de arquivo, o relatório NÃO DEVE dizer que está tudo em dia. Cobre RN-10, RN-15.
- CA-21: QUANDO o tipo muda de pacote publicado para outro e o conteúdo desse tipo foi editado pelo usuário ENTÃO o sincronizador NÃO DEVE apagá-lo nem alterá-lo e DEVE avisar que o manteve porque foi editado, guardando o tipo novo mesmo assim. Cobre RN-10, RN-13.
- CA-22: QUANDO o projeto já tem um arquivo seu com o mesmo nome de um conteúdo ligado ao tipo pacote publicado e o tipo é pacote publicado ENTÃO o sincronizador NÃO DEVE alterá-lo e DEVE avisar que há uma versão no kit; com a opção de forçar, DEVE substituí-lo e listá-lo como sobrescrito. Cobre RN-13.
- CA-23: QUANDO o sincronizador roda sem perfil em um projeto com stacks reconhecidas ENTÃO a lista de stacks detectadas DEVE continuar mostrando só as stacks, sem citar o tipo; e, quando não há stack mas o tipo instala algo, ele NÃO DEVE dizer que aplicou só o que vale para qualquer projeto; se o tipo não instala nada, essa frase DEVE continuar. Cobre RN-09, RN-15.
- CA-24: QUANDO `--type` é usada junto com `--format`, `--test-filter`, `--teams` ou `--force` ENTÃO todas DEVEM ter efeito, como se usadas sozinhas. Cobre RN-09.
- CA-25: QUANDO o projeto tem uma dependência com o nome de um tipo (por exemplo, `package` ou `service`) ENTÃO isso NÃO DEVE mudar o tipo nem instalar o que vale para ele: tipo nunca vem da detecção de stacks. Cobre RN-05, RN-09.

### Catálogo, conteúdo e documentação

- CA-26: QUANDO a checagem do catálogo roda ENTÃO ela DEVE passar com os tipos registrados, e DEVE falhar com mensagem clara quando: não há exatamente um tipo padrão, um tipo tem o mesmo nome de uma stack, um item cita em `applies` um nome que não é stack nem tipo, ou um gancho, modelo de configuração ou arquivo do GitHub cita um tipo. Cobre RN-01, RN-02, RN-09.
- CA-27: Retirado, com a RN-12.
- CA-28: QUANDO o kit sincroniza a si mesmo com o perfil `tooling` ENTÃO o registro DEVE ganhar o tipo pacote publicado, nenhum outro arquivo gerado DEVE mudar, e nada DEVE ser perguntado. Cobre RN-18.
- CA-32: QUANDO alguém commita no próprio kit com os arquivos gerados em dia ENTÃO a conferência de sincronia DEVE aceitar o commit, e com eles desatualizados DEVE continuar recusando. Cobre RN-18.
- CA-33: QUANDO o registro do próprio kit é apagado e refeito, como na preparação de uma versão, ENTÃO o tipo pacote publicado DEVE ser descoberto de novo. Cobre RN-18.
- CA-34: QUANDO um projeto é sincronizado com o catálogo real desta entrega ENTÃO os três tipos DEVEM instalar os mesmos arquivos, e só o tipo guardado e a linha do relatório DEVEM mudar. Cobre RN-12, RN-14.
- CA-29: QUANDO a documentação do kit é lida ENTÃO ela DEVE listar os tipos aceitos, o padrão, como o tipo é descoberto, quando o sincronizador pergunta, como mudar o tipo, onde a escolha fica guardada o que cada tipo liga (por enquanto, nada) e que registro sem tipo quer dizer aplicação. Cobre RN-11, RN-16.
- CA-30: QUANDO o pull request é aberto ENTÃO ele DEVE ter uma nota de mudança minor, com corpo em português simples. Cobre RN-17.
- CA-31: QUANDO a checagem do catálogo roda (`--check`) ENTÃO ela NÃO DEVE perguntar o tipo, nem ler ou gravar o registro de nenhum projeto. Cobre RN-06.

## Critérios de sucesso

- Um repositório que é pacote npm publicado é reconhecido na primeira sincronização, sem nenhuma opção, e guarda o tipo.
- Um agente, uma regra e uma skill de teste ligados a um tipo entram só nos repositórios desse tipo. A #191 pode ligar as regras dela sem mudar o sincronizador.
- Quem já usa o kit em uma aplicação, sem terminal ou respondendo com o padrão, não percebe diferença nos arquivos instalados.
- Mudar o tipo com uma opção troca o que é instalado na mesma rodada, sem perder o que o usuário editou.
- A documentação deixa claro, para quem nunca usou o kit, quais tipos existem e que nenhum liga conteúdo ainda.
- A suíte de testes, o lint, a checagem do catálogo, a conferência do pacote e a conferência de sincronia do próprio kit passam.

## Fora do escopo

- Regras para pacotes publicados: são a issue #191. Aplicação e serviço também não ligam nada.
- Mudar o comportamento de algum agente por causa do tipo.
- Ligar ganchos, modelos de configuração ou arquivos do GitHub a um tipo (D-10).
- Mudar os perfis existentes: o tipo se soma ao perfil, como `--format`.
- Vários tipos ao mesmo tempo no mesmo repositório (por exemplo, aplicação que também publica um pacote): um repositório tem um tipo por vez.
- Descobrir serviço ou aplicação, pacote de Composer ou de outro gerenciador, e repositório com vários pacotes: o tipo é informado à mão.
- Arquivo de configuração separado do registro do que foi instalado.
- Mudar as automações do agente de issues por causa do tipo.
- Tratar o erro técnico que aparece quando o arquivo de pacote do projeto contém só `null`: já existia antes desta tarefa.

## Limites aceitos

Sem código para tratar, por decisão da orchestrator:

- O arquivo de pacote gravado com marca de ordem de bytes no início não é descoberto: o tipo é informado à mão.
- A forma `--type=package` não é aceita: use `--type package`.
- Configuração do pnpm escrita de forma fora do comum, a marca de pacote privado escrita como texto e repositório com vários pacotes declarado só pelo Lerna podem levar a uma descoberta errada: a pessoa corrige com `--type`.

## Desenho

Esta seção é técnica e serve aos devs.

### Partes

- Catálogo: ganha um grupo novo de primeiro nível, `types`, ao lado de `stacks`. Cada tipo tem `description`, pode ter `default: true` (exatamente um) e pode ter `detect`:

```json
{
  "types": {
    "app": { "description": "Aplicação.", "default": true },
    "package": { "description": "Pacote publicado.", "detect": { "publishable": true } },
    "service": { "description": "Serviço." }
  }
}
```

- Agentes, regras e skills citam tipos em `applies`, como citam stacks (`"applies": ["package"]`). Tipo e stack nunca têm o mesmo nome, então não há ambiguidade.
- Sincronizador: decide o tipo antes de montar a configuração e soma o nome do tipo à lista de nomes ativos, do mesmo jeito que já faz com `format` e `test-filter` (`optionStacks`): sem perfil, entra em `autoConfig` sem entrar em `detected`; com perfil, entra por `withStackItems`, e depois `withoutOtherTypes` tira da configuração os itens cujos `applies` são só de outros tipos, mesmo listados no perfil. Item com stack e tipo em `applies` não é tirado. A remoção do que deixou de valer já sai de `syncFiles`.
- Registro (`.claude/claude-kit.lock.json`): `options.type` com o nome do tipo, ao lado de `format` e `testFilter`.
- Conteúdo: nenhum item do catálogo real cita um tipo nesta entrega. A prova de que o tipo liga conteúdo fica nos testes, com o catálogo de `makeCore` (que passa a aceitar `types`) e itens de teste com `applies: ["package"]`.
- O próprio kit: `.githooks/check-sync.js` e `tests/self-sync.test.js` sincronizam em uma pasta vazia e comparam o registro com o do kit. Sem ajuste, o tipo descoberto só no kit faria todo commit ser recusado e o teste falhar. A pasta de comparação passa a receber antes uma cópia do `package.json` do kit, para o tipo ser descoberto do mesmo jeito. Isso funciona também com o sincronizador do commit anterior, que não conhece `--type`.

### Contrato (fixo nesta especificação, usado pelas tarefas de documentação e de catálogo)

- Opção: `--type <tipo>`; a última vence; sem valor ou com valor fora da lista: `Tipo "<valor>" não é aceito. Tipos aceitos: app, package, service.` (sem valor, ou seguida de outra opção: `Falta o tipo depois de --type. Tipos aceitos: app, package, service.`), saída com erro, nada copiado e registro intacto. A validação acontece antes de qualquer cópia.
- Ordem de decisão: `--type` da rodada; `options.type` do registro, se ainda estiver na lista; descoberta; pergunta (só com entrada e saída em terminal e fora de CI); padrão. Está em CI quando a variável `CI` está definida com valor diferente de vazio, `0` e `false`; sem terminal ou em CI, a origem é `padrão, sem pergunta em automação`.
- Descoberta de `publishable`: só na raiz do repositório, `package.json` com `name` e `version`, sem `"private": true` e com pelo menos um de `publishConfig`, `files`, `bin` ou `exports`. Não é descoberto se a raiz declara vários pacotes: `workspaces` no `package.json` ou um `pnpm-workspace.yaml` com a chave `packages` no primeiro nível, escrito entre chaves ou que não pode ser lido (D-11); só com ajustes, não conta. `package.json` ilegível conta como ausente.
- Pergunta: `Qual é o tipo deste repositório? (app, package, service) [app]: `. Enter vazio usa o padrão e guarda; valor inválido mostra `Tipo "<valor>" não é aceito. Tipos aceitos: app, package, service.` e pergunta de novo; fim da entrada usa o padrão sem guardar. A leitura é síncrona da entrada padrão, sem dependência nova.
- Registro: `options.type` gravado quando o tipo veio de `--type`, do registro, da descoberta ou da resposta; não gravado quando veio do padrão sem terminal ou do fim da entrada. Sem tipo gravado e sem as outras opções, a chave `options` não aparece e o registro fica byte a byte igual ao de hoje. Dentro de `options`, a ordem é `format`, `testFilter`, `type`.
- Catálogo sem `types`: a opção `--type` é recusada, com `Tipos aceitos: nenhum.` no fim da mensagem, nada é descoberto nem perguntado e a linha do tipo não aparece.
- Relatório, sempre uma linha depois das linhas de `--format` e `--test-filter`: `Tipo do repositório: <tipo> (<origem>). Para mudar, use --type <tipo>.`, com origem `informado`, `guardado`, `descoberto`, `respondido`, `padrão, sem pergunta em automação` ou `padrão, sem resposta` (entrada da pergunta encerrada em terminal). Só quando havia tipo guardado e ele muda: `Tipo do repositório mudou de <antigo> para <novo>.` antes da linha do tipo, e `Tudo em dia, nada mudou.` não aparece, mesmo sem mudança de arquivo. Tipo guardado fora da lista entra nos avisos: `.claude/claude-kit.lock.json: o tipo guardado "<valor>" não é mais aceito; usei <tipo>.`
- Ajuda: acrescenta `[--type app|package|service]` à linha de uso e a frase `--type escolhe o tipo do repositório (app, package ou service; padrão app) e guarda a escolha; sem ela, o tipo guardado vale, ou o ai-sync o descobre ou pergunta. Sem pergunta em automação (sem terminal ou com a variável CI definida), usa o padrão sem guardá-lo.`
- Checagem do catálogo: valida `types` (exatamente um `default: true`, `description` em todos, `detect` só com chaves conhecidas, nenhum nome repetido em `stacks`) e aceita em `applies` nomes de stacks ou, só em `agents`, `rules` e `skills`, de tipos. Não pergunta nem lê registro.

## Plano de execução

Um só dev: Dev Back (`dev-backend`), dono de todos os arquivos da tarefa, inclusive o README e o guia do projeto. Ele executa também a T5, que antes era do Dev Doc.

A T1, a T2 e a T3 mexem no mesmo arquivo e vão em sequência, com o sincronizador sempre executável entre os passos, porque o gancho de commit o roda.

A única fonte sincronizada tocada é o `catalog.json`, na T4. Ela vai por último porque é o que liga os tipos de verdade: a partir dela o próprio kit é reconhecido como pacote, e o ajuste da conferência e o registro regenerado precisam ir no mesmo commit.

- Fase 1 (paralelo): T1 [P], T5 [P] e T6 [P]
- Fase 2 (sequencial, Dev Back): T2 → T3
- Fase 3 (sequencial, Dev Back): T4
- Gate de fase, em cada uma: `npm run lint`, `npm test`, `node bin/ai-sync.js --check`, `npm pack --dry-run` e `npm run sync` seguido de `git status --short` sem mudança.
- Na fase 3, antes do reviewer, também a conferência à mão em pasta temporária:
  `T=$(mktemp -d) && printf '{"name":"x","version":"1.0.0","files":["index.js"]}\n' > "$T/package.json" && node bin/ai-sync.js "$T" < /dev/null && cp -r "$T/.claude" "$T/antes" && node bin/ai-sync.js "$T" --type app < /dev/null && diff -r "$T/antes" "$T/.claude"; rm -rf "$T"` (na primeira rodada o tipo é descoberto como `package`; na segunda, a única diferença é `options.type` no registro). Feita em d18083b, sem problema, segundo o relato do Dev Back.

O projeto não tem typecheck, build nem formatador: o gate é testes, lint, checagem do catálogo e sincronização sem mudança.

## Tarefas

### T1 [P] Grupo de tipos no catálogo e checagem

- O quê: o sincronizador lê o grupo `types` do catálogo, aceita nomes de tipos em `applies` e a checagem do catálogo valida os tipos como diz o contrato.
- Onde: `bin/ai-sync.js` (`runCheck` e a lista de nomes conhecidos), `tests/helpers.js` (`makeCore` aceita `types`) e arquivo novo de teste `tests/repo-type.test.js`.
- Dev: Dev Back
- Depende de: nada
- Reaproveita: `runCheck` e a validação de `applies` contra `stacks`; `makeCore`, `run` e os catálogos de teste de `tests/helpers.js`, como em `tests/format-flag.test.js`.
- Atende: RN-01, RN-02, RN-09; CA-26, CA-31.
- Pronto quando:
  - a checagem passa com um catálogo de teste com três tipos, um padrão, e um item com `applies` de tipo;
  - a checagem falha, com mensagem que diz o problema, sem tipo padrão, com dois padrões, com tipo sem descrição, com `detect` de chave desconhecida, com tipo de mesmo nome de uma stack, com `applies` que não é stack nem tipo e com gancho, modelo de configuração ou arquivo do GitHub ligado a um tipo;
  - catálogo sem `types` continua passando (compatibilidade);
  - a checagem não pergunta nem toca em registro de projeto;
  - o gate passa.
- Teste: integração com `node --test`. Deve falhar primeiro "a checagem do catálogo aceita um item com applies de tipo" (hoje acusa stack desconhecida). Vermelho visto: `agents/publisher: stack "package" não está em "stacks"`, com todos os testes da T1 escritos antes do código.
- Gate: `node --test tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (28de7af; gate completo em d18083b: 2001 de 2001 testes, lint, checagem do catálogo, sincronização sem diferença e conferência do pacote)

### T2 Opção `--type`, tipo guardado, descoberta e troca de tipo

- O quê: o sincronizador aceita `--type`, decide o tipo pela ordem do contrato (ainda sem a pergunta), descobre o pacote publicável, soma o tipo aos nomes ativos, guarda o tipo no registro, mostra as linhas do relatório e da ajuda, e troca o que é instalado quando o tipo muda.
- Onde: `bin/ai-sync.js` (leitura dos argumentos, `--help`, decisão do tipo antes de `optionStacks`, `writeManifest`, fim do relatório) e `tests/repo-type.test.js`.
- Dev: Dev Back
- Depende de: T1 (commitada; mesmo arquivo)
- Reaproveita: `optionStacks`, `autoConfig` e `withStackItems` (como `format`); `storedManifest` e `writeManifest` com `options`; a remoção do que deixou de valer em `syncFiles`; `readJson` para ler o arquivo de pacote; `tests/format-flag.test.js` como modelo dos testes.
- Atende: RN-02 a RN-05, RN-07 a RN-11, RN-13 a RN-15; CA-01 a CA-09, CA-14 a CA-25.
- Pronto quando:
  - `--type package` instala o agente, a regra e a skill ligados ao tipo no catálogo de teste, e `app` e `service` não os instalam; grava `options.type` e mostra a linha com `informado`; com perfil, o mesmo, uma vez só;
  - valor inválido, valor em maiúsculas e `--type` sem valor saem com erro, a mensagem do contrato e nenhum arquivo nem registro alterado;
  - a última `--type` vence;
  - rodada seguinte sem opção usa o tipo guardado (`guardado`) e, sem mudança, diz "Tudo em dia, nada mudou.";
  - pacote publicável é descoberto (`descoberto`) e guardado; pacote privado, sem sinais de publicação, só em subpasta, só de Composer ou em raiz com vários pacotes não são;
  - sem terminal e sem tipo, usa o padrão (`padrão, sem pergunta em automação`), não grava `options` e o registro fica igual ao de hoje;
  - tipo guardado fora da lista gera o aviso do contrato e não termina com erro;
  - trocar de `package` para `app` retira o item não editado, mantém o editado com aviso, grava o tipo novo e mostra a linha de mudança;
  - arquivo do usuário no caminho do item de tipo é mantido com aviso, e com `--force` é sobrescrito;
  - "Stacks detectadas" não cita o tipo e a frase de "só o que vale para qualquer projeto" não aparece quando o tipo instala algo, e continua quando ele não instala nada;
  - dependência chamada `package` não muda o tipo;
  - `--type` junto com `--format`, `--test-filter` e `--teams` liga tudo;
  - registro apagado depois de escolher: o tipo é decidido de novo e nada já instalado é apagado;
  - `--help` traz o texto do contrato;
  - todos os testes rodam com a entrada padrão fechada, sem esperar resposta;
  - o gate passa.
- Teste: integração com `node --test`, um teste por item acima. Deve falhar primeiro "com --type package o projeto recebe o item do tipo e o registro guarda o tipo" (hoje `--type` é lido como a pasta de destino). Vermelho visto: `Pasta não encontrada`; com todos escritos, 42 de 55 falhavam. Na correção 082af85, 5 testes falhavam antes, entre eles "com o perfil que lista um item só de pacote publicado o tipo app não o recebe".
- Gate: `node --test tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (360d0bb, ajustes em e672e13, 9bc0617, f164801 e 082af85; gate completo em d18083b: 2001 de 2001 testes, lint, checagem do catálogo, sincronização sem diferença e conferência do pacote)

### T3 Pergunta do tipo no terminal

- O quê: quando o tipo não foi informado, não está guardado e não foi descoberto, e o sincronizador roda em terminal, ele pergunta o tipo como diz o contrato.
- Onde: `bin/ai-sync.js` (decisão do tipo), `tests/repo-type.test.js` e `tests/fake-terminal.js` (criado na execução; simula o terminal, só nos testes).
- Dev: Dev Back
- Depende de: T2 (commitada; mesmo arquivo)
- Reaproveita: a decisão do tipo da T2; leitura síncrona da entrada padrão do próprio Node, sem dependência nova. Para testar sem terminal real, a decisão de "está em terminal" fica em um ponto só, que o teste consegue ligar por variável de ambiente usada apenas nos testes, ou o teste usa um pseudoterminal do sistema se houver; a escolha é do dev e precisa ser justificada no relato.
- Atende: RN-06, RN-07, RN-08; CA-10 a CA-13, CA-31.
- Pronto quando:
  - em terminal, sem tipo, a pergunta aparece com a lista e o padrão e a resposta válida é usada e guardada (`respondido`);
  - Enter vazio usa e guarda o padrão;
  - resposta inválida mostra a mensagem do contrato e pergunta de novo; nada é copiado antes do tipo válido;
  - fim da entrada usa o padrão sem guardar;
  - com `--type`, tipo guardado ou tipo descoberto, não pergunta;
  - sem terminal, nunca pergunta nem espera;
  - `--check` não pergunta;
  - o gancho de commit do próprio kit continua sem esperar resposta;
  - o gate passa.
- Teste: integração com `node --test`. Deve falhar primeiro "em terminal sem tipo o sincronizador pergunta e guarda a resposta". Vermelho visto: nenhuma pergunta feita, quando se esperava uma; só este teste foi visto falhar antes do código. Em b711700, dois testes de guarda, um para só a entrada e outro para só a saída fora do terminal: cada um falha ao retirar a checagem correspondente.
- Gate: `node --test tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (3dbf3de, ajustes em e672e13, e0d33c1, f164801 e b711700; gate completo em d18083b: 2001 de 2001 testes, lint, checagem do catálogo, sincronização sem diferença e conferência do pacote)

### T4 Tipos no catálogo real e o próprio kit como pacote

- O quê: registrar os três tipos e o padrão no catálogo e fazer a conferência de sincronia do kit reconhecer o mesmo tipo.
- Onde: `catalog.json`, `.githooks/check-sync.js`, `tests/self-sync.test.js`, `tests/version-sync.test.js` (só a preparação da pasta de comparação), `tests/repo-type.test.js` e o `.claude/claude-kit.lock.json` regenerado, tudo no mesmo commit.
- Dev: Dev Back
- Depende de: T3 (commitada)
- Reaproveita: `syncSucceeds` de `.githooks/check-sync.js`; `makeHookedRepo` e `headIsInSync` de `tests/self-sync.test.js`.
- Atende: RN-01, RN-02, RN-12, RN-14, RN-18; CA-26, CA-28, CA-32 a CA-34.
- Pronto quando:
  - o registro do kit ganha só `options.type` igual a `package`, e nenhum outro arquivo gerado muda;
  - commit com os gerados em dia passa e com eles desatualizados é recusado, inclusive quando o commit anterior ainda não tem os tipos;
  - apagar o registro do kit e sincronizar de novo traz o mesmo tipo;
  - um projeto de teste recebe os mesmos arquivos com `--type app`, `package` e `service`;
  - aplicação sem opção e sem terminal fica com o registro igual ao de hoje;
  - o gate passa.
- Teste: integração com `node --test`. Deve falhar primeiro "o registro do próprio kit guarda o tipo pacote publicado". Os testes de sincronia mudam só na preparação da pasta de comparação, por causa da RN-18; o que eles exigem continua igual. Vermelho visto: tipo ausente no registro, quando se esperava `package`; só este teste foi visto falhar antes do código.
- Gate: `node --test tests/self-sync.test.js tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: feita (343e8a3; gate completo em d18083b: 2001 de 2001 testes, lint, checagem do catálogo, sincronização sem diferença e conferência do pacote)

### T5 [P] Documentação dos tipos

- O quê: documentar os tipos no README e na descrição do sincronizador no guia do projeto.
- Onde: `README.md` (tabela de opções e uma seção curta sobre o tipo do repositório) e `.claude/CLAUDE.md` (linhas do `catalog.json` e do `bin/ai-sync.js` na tabela de estrutura e as regras sobre `applies`, que passa a aceitar tipo; este arquivo não é gerado).
- Dev: Dev Back
- Depende de: nada (usa o contrato do Desenho)
- Reaproveita: a tabela de opções do README e os parágrafos de `--format` e `--test-filter`.
- Atende: RN-11, RN-15, RN-16; CA-29.
- Pronto quando: o README tem `--type` na tabela de opções e uma seção com os tipos aceitos e o que cada um liga (por enquanto, nada; as regras de pacote publicado virão depois), o padrão, como o pacote é descoberto e quando é preciso informar o tipo à mão, que o sincronizador pergunta só em terminal e usa o padrão sem terminal, que a escolha fica guardada no registro, que registro sem tipo quer dizer aplicação e como mudá-la, e que mudar retira o que valia só para o tipo antigo sem apagar o que foi editado; o guia do projeto cita a opção na descrição do sincronizador; o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (ed3d0dc, ajuste em d18083b; gate completo em d18083b: 2001 de 2001 testes, lint, checagem do catálogo, sincronização sem diferença e conferência do pacote)

### T6 [P] Nota de mudança minor

- O quê: trocar a nota vazia, criada com esta especificação, pela nota minor do tipo do repositório.
- Onde: `.changeset/feat-190-tipo-do-repositorio.md`.
- Dev: Dev Back
- Depende de: nada
- Reaproveita: o formato das notas existentes em `.changeset/`.
- Atende: RN-17; CA-30.
- Pronto quando: o arquivo tem o cabeçalho só com `"@felipe-sant/claude-kit": minor` e um corpo de uma ou duas linhas em português simples sobre a opção `--type`; o gate passa.
- Teste: nenhum (a checagem de nota de mudança do CI confere).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: feita (2133f74; gate completo em d18083b: 2001 de 2001 testes, lint, checagem do catálogo, sincronização sem diferença e conferência do pacote)

## Dúvidas

### Respondidas pelo usuário na issue #190, em 24/12

- D-1: aplicação, pacote publicado e serviço. Um tipo por repositório (RN-01).
- D-2: o padrão é aplicação (RN-02).
- D-3: fica no registro do que foi instalado, sem arquivo novo (RN-04).
- D-4: vale o critério proposto, só para npm e um pacote na raiz. Os outros casos informam o tipo à mão (RN-05).
- D-5: pergunta só com uma pessoa no terminal. Sem terminal, usa o padrão e avisa como escolher (RN-06).
- D-6: o padrão usado sem terminal não é guardado (RN-07).
- D-7: nenhum agente muda de comportamento (RN-11).
- D-8: a regra de pacote publicado sai daqui e fica na #191 (RN-12).
- D-9: o claude-kit conta como pacote publicado (RN-18).

### Respondidas pelo usuário na aprovação da especificação, em 24/12

- D-10: recomendação aceita. Só agentes, regras e skills podem ser ligados a um tipo, e a checagem do catálogo recusa os outros. O sincronizador nunca retira o que já pôs na configuração do projeto, então a troca de tipo não desfaria ganchos nem modelos de configuração (RN-09).
- D-11: recomendação aceita. O repositório com vários pacotes, declarado na raiz pela configuração do npm ou do pnpm, não é descoberto (RN-05).

### Só o usuário responde

Nenhuma.

### Do product-owner

Nenhuma.

### Avisos

- Até a #191, quem sincronizar em terminal uma aplicação ou um serviço responde à pergunta uma vez e não vê diferença nos arquivos.
- Quando a #191 ligar regras ao tipo pacote publicado, o próprio claude-kit passa a recebê-las na sincronização seguinte.
