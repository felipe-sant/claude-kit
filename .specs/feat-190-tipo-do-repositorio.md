# Identificar o tipo do repositório, como pacote publicado

> Status: em-revisao
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/190-tipo-do-repositorio
> Criada em: 2026-12-24

## Objetivo

Hoje o kit trata todo repositório do mesmo jeito. Ele sabe quais tecnologias o projeto usa (as stacks), mas não sabe o que o repositório é: uma aplicação, um pacote publicado ou um serviço. Um pacote publicado tem preocupações que uma aplicação não tem (o que entra no arquivo publicado, compatibilidade de versões, proteção contra publicação acidental), e sem saber o tipo o kit não consegue entregar nada disso. Cada repositório precisa descobrir e repetir essas regras por conta própria.

Esta tarefa dá ao kit uma forma de saber o tipo do repositório: uma lista fechada de tipos, com um padrão para quem não informar, uma opção para escolher o tipo, a descoberta automática quando ele é óbvio (pacote publicável), a pergunta quando não é, e a escolha guardada no registro do que foi instalado, valendo nas próximas sincronizações. Agentes, regras e skills podem ser registrados para um tipo e só são instalados nos repositórios desse tipo. O primeiro conteúdo ligado a um tipo é uma regra para pacotes publicados.

## Regras

- RN-01: O kit tem uma lista fechada de tipos de repositório. A proposta inicial, tirada dos exemplos da issue, é: aplicação (`app`), pacote publicado (`package`) e serviço (`service`). A lista final depende de D-1. Fonte: issue #190.
- RN-02: Quem não informa o tipo, e cujo repositório não tem tipo descoberto, fica com o tipo padrão. A proposta é aplicação (`app`), pendente de D-2. Fonte: issue #190.
- RN-03: O tipo é informado por uma opção nova do sincronizador, `--type <tipo>`. Só os tipos da lista são aceitos; outro valor, ou a opção sem valor, é recusado com a lista dos aceitos, e nada é copiado. Fonte: issue #190 (lista fechada).
- RN-04: O tipo escolhido fica guardado no registro do que foi instalado, no mesmo lugar em que já ficam as escolhas das opções `--format` e `--test-filter`, e vale nas próximas sincronizações sem repetir a opção. Fonte: issue #190 e orientação de quem pediu a especificação (D-3 sobre se é esse o "arquivo de configuração do kit").
- RN-05: Quando o tipo ainda não foi informado nem guardado, o sincronizador tenta descobri-lo. É pacote publicado quando o repositório tem um pacote publicável. O critério proposto para "publicável" está em D-4. Fonte: issue #190.
- RN-06: Quando o tipo não foi informado, não está guardado e não foi descoberto, o sincronizador pergunta o tipo, mostrando a lista e o padrão. Ele só pergunta quando está rodando em um terminal com uma pessoa; sem terminal (automação, gancho de commit, CI), usa o padrão sem perguntar e avisa como escolher. Fonte: issue #190, com o comportamento sem terminal pendente de D-5.
- RN-07: Tipo descoberto e tipo respondido na pergunta ficam guardados como o informado pela opção. O tipo padrão usado sem terminal não é guardado, para que a próxima sincronização em terminal ainda pergunte. Proposta pendente de D-6. Fonte: issue #190 ("é registrada").
- RN-08: A ordem de decisão do tipo é: a opção da rodada, depois o tipo guardado, depois o descoberto, depois a resposta da pergunta, e por fim o padrão. Fonte: issue #190 (pergunta "quando ainda não foi informado").
- RN-09: Agentes, regras, skills, ganchos e modelos de configuração podem ser registrados para um ou mais tipos, e só são instalados quando o repositório é de um desses tipos. Isso vale com e sem a escolha de perfil. Fonte: issue #190.
- RN-10: Mudar o tipo (rodando com outro `--type`) troca o tipo guardado e, na mesma rodada, instala o que vale para o tipo novo e retira o que valia só para o antigo. O que o usuário editou não é apagado: fica, com aviso, como hoje. Fonte: issue #190 e garantia do sincronizador de nunca apagar arquivo do usuário.
- RN-11: O tipo fica legível para os agentes e skills no registro do que foi instalado. Quais agentes passam a agir de forma diferente por causa do tipo fica em D-7. Fonte: issue #190.
- RN-12: O tipo pacote publicado liga uma regra nova com os cuidados de pacote: o que entra no arquivo publicado, compatibilidade de versões e proteção contra publicação acidental. O conteúdo exato e se ela entra nesta issue estão em D-8. Aplicação e serviço não ligam nada novo nesta tarefa. Fonte: issue #190 (seção "Por que").
- RN-13: O sincronizador continua sem apagar nem sobrescrever arquivo do usuário: o que o tipo instala segue o mesmo controle do que foi instalado e a mesma opção de forçar de hoje. Fonte: garantia do sincronizador (guia do projeto).
- RN-14: Registro do que foi instalado de versão anterior, sem tipo guardado, continua válido. Projeto que não é pacote e roda sem terminal não percebe diferença: mesmos arquivos e mesmo registro. Fonte: guia do projeto (compatibilidade).
- RN-15: A opção `--type` e a lista de tipos aparecem na ajuda do sincronizador, e o tipo em uso aparece no relatório ao fim de cada sincronização. Fonte: issue #190.
- RN-16: A documentação do kit lista os tipos aceitos, o padrão, como o tipo é descoberto, como mudá-lo e o que cada tipo liga. Fonte: issue #190.
- RN-17: A mudança é uma versão minor (opção nova do sincronizador, regra nova e novo tipo de registro no catálogo), sem quebrar nenhuma opção existente. Fonte: regra de versão do projeto.

## Critérios de aceite

### Lista de tipos e opção

- CA-01: QUANDO a ajuda do sincronizador é pedida ENTÃO ela DEVE citar `--type <tipo>`, listar os tipos aceitos, dizer qual é o padrão e que a escolha fica guardada. Cobre RN-01, RN-02, RN-04, RN-15.
- CA-02: QUANDO o sincronizador roda com `--type` e um tipo da lista ENTÃO ele DEVE usar esse tipo, guardá-lo no registro e mostrar no relatório o tipo em uso e que ele foi informado. Cobre RN-03, RN-04, RN-15.
- CA-03: QUANDO o sincronizador roda com `--type` e um valor fora da lista (inclusive com letras maiúsculas, espaços ou vazio) ENTÃO ele DEVE recusar com uma mensagem que lista os tipos aceitos, terminar com erro e não copiar nem alterar nenhum arquivo, nem o registro. Cobre RN-03.
- CA-04: QUANDO o sincronizador roda com `--type` sem valor depois ENTÃO ele DEVE recusar com a mesma mensagem do CA-03, terminar com erro e não copiar nada. Cobre RN-03.
- CA-05: QUANDO o tipo foi guardado e o sincronizador roda de novo sem `--type`, com ou sem perfil ENTÃO ele DEVE usar o tipo guardado, sem perguntar e sem tentar descobrir, e mostrar que o tipo veio do registro. Cobre RN-04, RN-08.
- CA-06: QUANDO o tipo está guardado e o sincronizador roda de novo, com ou sem o mesmo `--type`, sem mudança no kit nem no projeto ENTÃO nada DEVE mudar (nem o registro) e o relatório DEVE dizer que está tudo em dia, além da linha do tipo. Cobre RN-04, RN-13.
- CA-07: QUANDO `--type` aparece mais de uma vez na mesma linha de comando ENTÃO DEVE valer a última, como nas outras opções do sincronizador. Cobre RN-03.

### Descoberta, pergunta e padrão

- CA-08: QUANDO o repositório tem um pacote publicável (critério de D-4), não há tipo guardado e a rodada não tem `--type` ENTÃO o sincronizador DEVE usar o tipo pacote publicado sem perguntar, guardá-lo e mostrar que ele foi descoberto. Cobre RN-05, RN-07.
- CA-09: QUANDO o repositório tem um pacote marcado como privado, ou um arquivo de pacote sem os sinais de publicação (critério de D-4) ENTÃO ele NÃO DEVE ser descoberto como pacote publicado. Cobre RN-05.
- CA-10: QUANDO o tipo não foi informado, não está guardado, não foi descoberto e o sincronizador roda em um terminal com uma pessoa ENTÃO ele DEVE perguntar o tipo, mostrando a lista e o padrão, e guardar a resposta. Cobre RN-06, RN-07.
- CA-11: QUANDO a pessoa responde à pergunta só com Enter ENTÃO o sincronizador DEVE usar o tipo padrão e guardá-lo. Cobre RN-02, RN-06, RN-07.
- CA-12: QUANDO a pessoa responde à pergunta com um valor fora da lista ENTÃO o sincronizador DEVE dizer que o valor não é aceito, listar os tipos e perguntar de novo, sem copiar nada antes de ter um tipo válido. Cobre RN-03, RN-06.
- CA-13: QUANDO a entrada da pergunta termina sem resposta (por exemplo, a pessoa fecha a entrada) ENTÃO o sincronizador DEVE usar o tipo padrão sem guardá-lo e seguir a sincronização. Cobre RN-06, RN-07.
- CA-14: QUANDO o tipo não foi informado, não está guardado, não foi descoberto e o sincronizador roda sem terminal ENTÃO ele NÃO DEVE perguntar nem ficar parado esperando, DEVE usar o tipo padrão sem guardá-lo e DEVE mostrar que usou o padrão e como escolher outro com `--type`. Cobre RN-02, RN-06, RN-07.
- CA-15: QUANDO o registro do que foi instalado é de uma versão anterior, sem tipo guardado, e o projeto não é pacote publicável, e o sincronizador roda sem terminal ENTÃO ele DEVE produzir os mesmos arquivos e o mesmo registro de hoje, e a única diferença no relatório DEVE ser a linha do tipo. Cobre RN-14.
- CA-16: QUANDO o tipo está guardado no registro com um valor que não existe mais na lista ENTÃO o sincronizador DEVE tratar como se não houvesse tipo guardado (descobrir, perguntar ou usar o padrão), avisar que o tipo guardado não é mais aceito, e NÃO DEVE terminar com erro. Cobre RN-03, RN-14.
- CA-17: QUANDO o registro do que foi instalado é apagado depois de escolher um tipo ENTÃO a escolha DEVE se perder e o tipo DEVE ser decidido de novo pela ordem da RN-08, sem alterar nem apagar arquivos já instalados que deixaram de ser acompanhados. Cobre RN-08, RN-13.

### O que cada tipo instala

- CA-18: QUANDO o tipo em uso é pacote publicado, com ou sem perfil ENTÃO o sincronizador DEVE instalar, além do de sempre, o que está registrado para esse tipo, uma vez só, e registrá-lo no controle do que instalou. Cobre RN-09, RN-12.
- CA-19: QUANDO o tipo em uso é aplicação ou serviço ENTÃO o sincronizador NÃO DEVE instalar o que vale só para pacote publicado. Cobre RN-09, RN-12.
- CA-20: QUANDO o tipo muda de pacote publicado para outro, e a regra de pacote não foi editada ENTÃO o sincronizador DEVE retirá-la, listá-la como removida, guardar o tipo novo e mostrar que o tipo mudou, de qual para qual. Cobre RN-10.
- CA-21: QUANDO o tipo muda de pacote publicado para outro e a regra de pacote foi editada pelo usuário ENTÃO o sincronizador NÃO DEVE apagá-la nem alterá-la e DEVE avisar que a manteve porque foi editada, guardando o tipo novo mesmo assim. Cobre RN-10, RN-13.
- CA-22: QUANDO o projeto já tem um arquivo seu com o mesmo nome da regra de pacote e o tipo é pacote publicado ENTÃO o sincronizador NÃO DEVE alterá-lo e DEVE avisar que há uma versão no kit; com a opção de forçar, DEVE substituí-lo e listá-lo como sobrescrito. Cobre RN-13.
- CA-23: QUANDO o sincronizador roda sem perfil em um projeto com stacks reconhecidas ENTÃO a lista de stacks detectadas DEVE continuar mostrando só as stacks, sem citar o tipo; e, quando não há stack mas o tipo instala algo, ele NÃO DEVE dizer que aplicou só o que vale para qualquer projeto. Cobre RN-09, RN-15.
- CA-24: QUANDO `--type` é usada junto com `--format`, `--test-filter`, `--teams` ou `--force` ENTÃO todas DEVEM ter efeito, como se usadas sozinhas. Cobre RN-09.
- CA-25: QUANDO o projeto tem uma dependência com o nome de um tipo (por exemplo, `package` ou `service`) ENTÃO isso NÃO DEVE mudar o tipo nem instalar o que vale para ele: tipo nunca vem da detecção de stacks. Cobre RN-05, RN-09.

### Catálogo, conteúdo e documentação

- CA-26: QUANDO a checagem do catálogo roda ENTÃO ela DEVE passar com os tipos registrados, e DEVE falhar com mensagem clara quando: não há exatamente um tipo padrão, um tipo tem o mesmo nome de uma stack, ou um item cita em `applies` um nome que não é stack nem tipo. Cobre RN-01, RN-02, RN-09.
- CA-27: QUANDO a regra de pacote publicado é lida ENTÃO ela DEVE tratar do que entra no arquivo publicado, da compatibilidade de versões e da proteção contra publicação acidental, e DEVE passar nas checagens de formato das regras do kit (título, lista de arquivos a que se aplica, até 60 linhas). Cobre RN-12.
- CA-28: QUANDO o kit sincroniza a si mesmo com o perfil `tooling` ENTÃO o resultado DEVE seguir a decisão de D-9, e a conferência de sincronia do próprio kit DEVE continuar passando. Cobre RN-09, RN-14.
- CA-29: QUANDO a documentação do kit é lida ENTÃO ela DEVE listar os tipos aceitos, o padrão, como o tipo é descoberto, quando o sincronizador pergunta, como mudar o tipo, onde a escolha fica guardada e o que cada tipo liga. Cobre RN-16.
- CA-30: QUANDO o pull request é aberto ENTÃO ele DEVE ter uma nota de mudança minor, com corpo em português simples. Cobre RN-17.
- CA-31: QUANDO a checagem do catálogo roda (`--check`) ENTÃO ela NÃO DEVE perguntar o tipo, nem ler ou gravar o registro de nenhum projeto. Cobre RN-06.

## Critérios de sucesso

- Um repositório que é pacote publicado recebe, na primeira sincronização e sem nenhuma opção, a regra de cuidados de pacote, e o time passa a cuidar do que é publicado sem instrução à mão.
- Quem já usa o kit em uma aplicação, sem terminal ou respondendo com o padrão, não percebe diferença nos arquivos instalados.
- Mudar o tipo com uma opção troca o que é instalado na mesma rodada, sem perder o que o usuário editou.
- A documentação deixa claro, para quem nunca usou o kit, quais tipos existem e o que cada um liga.
- A suíte de testes, o lint, a checagem do catálogo, a conferência do pacote e a conferência de sincronia do próprio kit passam.

## Fora do escopo

- Conteúdo próprio para aplicação e serviço: a issue cita o pacote como caso motivador; os outros tipos entram na lista, mas não ligam nada nesta tarefa (pode mudar com D-1 e D-8).
- Mudar os perfis existentes: o tipo se soma ao perfil, como `--format`.
- Vários tipos ao mesmo tempo no mesmo repositório (por exemplo, aplicação que também publica um pacote): um repositório tem um tipo por vez, salvo decisão diferente em D-1.
- Descobrir serviço ou aplicação automaticamente: só o pacote publicável tem sinal óbvio, como diz a issue.
- Arquivo de configuração separado do registro do que foi instalado: a proposta usa o registro, pendente de D-3.
- Mudar as automações do agente de issues por causa do tipo.

## Desenho

Esta seção é técnica e serve aos devs.

### Partes

- Catálogo: ganha um grupo novo de primeiro nível, `types`, ao lado de `stacks`. Cada tipo tem `description`, pode ter `default: true` (exatamente um) e pode ter `detect`. Proposta:

```json
{
  "types": {
    "app": { "description": "Aplicação.", "default": true },
    "package": { "description": "Pacote publicado.", "detect": { "publishable": true } },
    "service": { "description": "Serviço." }
  }
}
```

- Itens do catálogo citam tipos em `applies`, como citam stacks (`"applies": ["package"]`). Tipo e stack nunca têm o mesmo nome, então não há ambiguidade.
- Sincronizador: decide o tipo antes de montar a configuração e soma o nome do tipo à lista de nomes ativos, do mesmo jeito que já faz com `format` e `test-filter` (`optionStacks`): sem perfil, entra em `autoConfig` sem entrar em `detected`; com perfil, entra por `withStackItems`. A remoção do que deixou de valer já sai de `syncFiles`.
- Registro (`.claude/claude-kit.lock.json`): `options.type` com o nome do tipo, ao lado de `format` e `testFilter`.
- Regra nova: `rules/package-standard.md`, com `applies: ["package"]`.

### Contrato (fixo nesta especificação, usado pelas tarefas de documentação e de catálogo)

- Opção: `--type <tipo>`; a última vence; sem valor ou com valor fora da lista: `Tipo "<valor>" não é aceito. Tipos aceitos: app, package, service.` (sem valor: `Falta o tipo depois de --type. Tipos aceitos: app, package, service.`), saída com erro, nada copiado e registro intacto. A validação acontece antes de qualquer cópia.
- Ordem de decisão: `--type` da rodada; `options.type` do registro, se ainda estiver na lista; descoberta; pergunta (só com entrada e saída em terminal); padrão.
- Descoberta de `publishable` (proposta, pendente de D-4): na raiz do repositório, `package.json` com `name` e `version`, sem `"private": true` e com pelo menos um de `publishConfig`, `files`, `bin` ou `exports`. Arquivo ilegível conta como ausente.
- Pergunta: `Qual é o tipo deste repositório? (app, package, service) [app]: `. Enter vazio usa o padrão e guarda; valor inválido mostra `Tipo "<valor>" não é aceito. Tipos aceitos: app, package, service.` e pergunta de novo; fim da entrada usa o padrão sem guardar. A leitura é síncrona da entrada padrão, sem dependência nova.
- Registro: `options.type` gravado quando o tipo veio de `--type`, do registro, da descoberta ou da resposta; não gravado quando veio do padrão sem terminal ou do fim da entrada. Sem tipo gravado e sem as outras opções, a chave `options` não aparece e o registro fica byte a byte igual ao de hoje. Dentro de `options`, a ordem é `format`, `testFilter`, `type`.
- Relatório, sempre uma linha depois das linhas de `--format` e `--test-filter`: `Tipo do repositório: <tipo> (<origem>). Para mudar, use --type <tipo>.`, com origem `informado`, `guardado`, `descoberto`, `respondido` ou `padrão, sem terminal`. Quando o tipo muda em relação ao registro: `Tipo do repositório mudou de <antigo> para <novo>.` antes da linha do tipo. Tipo guardado fora da lista entra nos avisos: `.claude/claude-kit.lock.json: o tipo guardado "<valor>" não é mais aceito; usei <tipo>.`
- Ajuda: acrescenta `[--type app|package|service]` à linha de uso e a frase `--type escolhe o tipo do repositório (app, package ou service; padrão app) e guarda a escolha; sem ela, o tipo guardado vale, ou o ai-sync o descobre ou pergunta.`
- Checagem do catálogo: valida `types` (exatamente um `default: true`, `description` em todos, `detect` só com chaves conhecidas, nenhum nome repetido em `stacks`) e aceita em `applies` nomes de stacks ou de tipos. Não pergunta nem lê registro.

## Plano de execução

Dois devs: Dev Back (`dev-backend`), dono do sincronizador, do catálogo e dos testes; Dev Doc (`dev-doc`), dono da regra nova, do README e do guia do projeto. Cada arquivo tem um único dono.

O sincronizador não é fonte sincronizada, mas o gancho de commit o roda (`npm run sync`) a partir da pasta. A T1, a T2 e a T3 mexem no mesmo arquivo e vão em sequência, com o Dev Back mantendo o sincronizador sempre executável entre os passos. Elas usam um catálogo de teste próprio, então não dependem da regra nem do catálogo reais. Se um commit do Dev Doc for recusado porque o `npm run sync` falhou, ele espera o commit do Dev Back e tenta de novo.

Fontes do conteúdo sincronizado tocadas: `rules/` (T4) e `catalog.json` (T5). Elas seguem em ordem fixa de commit: T4 e depois T5, e a T5 só começa depois do commit da T4, porque o catálogo não pode apontar para uma regra que não existe. A T5 também espera a T1, a T2 e a T3, porque o sincronizador antigo recusa um `applies` com nome de tipo. A T5 regenera o `.claude/` do próprio kit, que segue D-9.

A T6 (documentação) e a T7 (nota de mudança) não tocam fonte sincronizada nem o sincronizador: rodam em paralelo com o resto. A T6 usa o contrato do Desenho e o reviewer confere que o texto bate com a saída final.

- Fase 1 (paralelo): Dev Back: T1 [P] e T7 [P]; Dev Doc: T4 [P] e T6 [P]
- Gate de fase 1, antes da Fase 2: `npm run lint`, `npm test`, `node bin/ai-sync.js --check`, `npm pack --dry-run` e `npm run sync` seguido de `git status --short` sem mudança.
- Fase 2 (sequencial, Dev Back): T2 (depois do commit da T1) → T3 (depois do commit da T2)
- Gate de fase 2: o mesmo da fase 1.
- Fase 3 (sequencial, Dev Back): T5 (depois dos commits da T3 e da T4)
- Gate de fase 3, antes do reviewer: o mesmo da fase 1, mais a conferência à mão em pasta temporária:
  `T=$(mktemp -d) && printf '{"name":"x","version":"1.0.0","files":["index.js"]}\n' > "$T/package.json" && node bin/ai-sync.js "$T" < /dev/null && ls "$T/.claude/rules" && node bin/ai-sync.js "$T" --type app < /dev/null && ls "$T/.claude/rules" && cat "$T/.claude/claude-kit.lock.json"; rm -rf "$T"` (na primeira rodada o tipo é descoberto como `package` e a regra de pacote aparece; na segunda, com `--type app`, a regra sai e o registro tem `options.type` igual a `app`).

O projeto não tem typecheck, build nem formatador (JavaScript sem compilação): o gate é testes, lint, checagem do catálogo e sincronização sem mudança. Não há `Typecheck lento`.

## Tarefas

### T1 [P] Grupo de tipos no catálogo e checagem

- O quê: o sincronizador lê o grupo `types` do catálogo, aceita nomes de tipos em `applies` e a checagem do catálogo valida os tipos como diz o contrato.
- Onde: `bin/ai-sync.js` (`runCheck` e a lista de nomes conhecidos) e arquivo novo de teste `tests/repo-type.test.js`.
- Dev: Dev Back
- Depende de: nada
- Reaproveita: `runCheck` e a validação de `applies` contra `stacks`; `makeCore`, `run` e os catálogos de teste de `tests/helpers.js`, como em `tests/format-flag.test.js`.
- Atende: RN-01, RN-02, RN-09; CA-26, CA-31.
- Pronto quando:
  - a checagem passa com um catálogo de teste com três tipos, um padrão, e um item com `applies` de tipo;
  - a checagem falha, com mensagem que diz o problema, sem tipo padrão, com dois padrões, com tipo sem descrição, com `detect` de chave desconhecida, com tipo de mesmo nome de uma stack e com `applies` que não é stack nem tipo;
  - catálogo sem `types` continua passando (compatibilidade);
  - a checagem não pergunta nem toca em registro de projeto;
  - o gate passa.
- Teste: integração com `node --test`. Deve falhar primeiro "a checagem do catálogo aceita um item com applies de tipo" (hoje acusa stack desconhecida).
- Gate: `node --test tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: pendente

### T2 Opção `--type`, tipo guardado, descoberta e troca de tipo

- O quê: o sincronizador aceita `--type`, decide o tipo pela ordem do contrato (ainda sem a pergunta), descobre o pacote publicável, soma o tipo aos nomes ativos, guarda o tipo no registro, mostra as linhas do relatório e da ajuda, e troca o que é instalado quando o tipo muda.
- Onde: `bin/ai-sync.js` (leitura dos argumentos, `--help`, decisão do tipo antes de `optionStacks`, `writeManifest`, fim do relatório) e `tests/repo-type.test.js`.
- Dev: Dev Back
- Depende de: T1 (commitada; mesmo arquivo)
- Reaproveita: `optionStacks`, `autoConfig` e `withStackItems` (como `format`); `storedManifest` e `writeManifest` com `options`; a remoção do que deixou de valer em `syncFiles`; `readJson` para ler o arquivo de pacote; `tests/format-flag.test.js` como modelo dos testes.
- Atende: RN-02 a RN-05, RN-07 a RN-10, RN-13 a RN-15; CA-01 a CA-09, CA-14 a CA-25.
- Pronto quando:
  - `--type package` instala o item de tipo do catálogo de teste, grava `options.type` e mostra a linha com `informado`; com perfil, o mesmo, uma vez só;
  - valor inválido, valor em maiúsculas e `--type` sem valor saem com erro, a mensagem do contrato e nenhum arquivo nem registro alterado;
  - a última `--type` vence;
  - rodada seguinte sem opção usa o tipo guardado (`guardado`) e, sem mudança, diz "Tudo em dia, nada mudou.";
  - pacote publicável é descoberto (`descoberto`) e guardado; pacote privado e arquivo de pacote sem sinais de publicação não são;
  - sem terminal e sem tipo, usa o padrão (`padrão, sem terminal`), não grava `options` e o registro fica igual ao de hoje;
  - tipo guardado fora da lista gera o aviso do contrato e não termina com erro;
  - trocar de `package` para `app` retira o item não editado, mantém o editado com aviso, grava o tipo novo e mostra a linha de mudança;
  - arquivo do usuário no caminho do item de tipo é mantido com aviso, e com `--force` é sobrescrito;
  - "Stacks detectadas" não cita o tipo e a frase de "só o que vale para qualquer projeto" não aparece quando o tipo instala algo;
  - dependência chamada `package` não muda o tipo;
  - `--type` junto com `--format`, `--test-filter` e `--teams` liga tudo;
  - registro apagado depois de escolher: o tipo é decidido de novo e nada já instalado é apagado;
  - `--help` traz o texto do contrato;
  - todos os testes rodam com a entrada padrão fechada, sem esperar resposta;
  - o gate passa.
- Teste: integração com `node --test`, um teste por item acima. Deve falhar primeiro "com --type package o projeto recebe o item do tipo e o registro guarda o tipo" (hoje `--type` é lido como a pasta de destino).
- Gate: `node --test tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: pendente

### T3 Pergunta do tipo no terminal

- O quê: quando o tipo não foi informado, não está guardado e não foi descoberto, e o sincronizador roda em terminal, ele pergunta o tipo como diz o contrato.
- Onde: `bin/ai-sync.js` (decisão do tipo) e `tests/repo-type.test.js`.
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
- Teste: integração com `node --test`. Deve falhar primeiro "em terminal sem tipo o sincronizador pergunta e guarda a resposta".
- Gate: `node --test tests/repo-type.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: pendente

### T4 [P] Texto da regra de pacote publicado

- O quê: criar a regra de cuidados de pacote publicado, com o que entra no arquivo publicado, a compatibilidade de versões e a proteção contra publicação acidental.
- Onde: arquivo novo `rules/package-standard.md`.
- Dev: Dev Doc
- Depende de: nada (o conteúdo depende da resposta de D-8; sem resposta, segue os três pontos da issue)
- Reaproveita: o formato das regras com cabeçalho `paths:` (como `rules/format-standard.md`) e o jeito de escrever das regras existentes.
- Atende: RN-12; CA-27.
- Pronto quando:
  - começa com o cabeçalho `paths:` (obrigatório para regra que não vale para todos) com os arquivos de pacote e de publicação (proposta: `**/package.json`, `**/.npmignore`, `**/CHANGELOG.md`, `.changeset/**` e `.github/workflows/**`), título `# Padrão de pacote publicado` e uma linha dizendo que a regra só é instalada em repositório do tipo pacote publicado;
  - trata do que entra no arquivo publicado (lista explícita do que vai, conferência do conteúdo antes de publicar, nada de segredo, teste ou arquivo local);
  - trata da compatibilidade de versões (mudança que quebra quem usa é versão maior, e as outras como o projeto já define);
  - trata da proteção contra publicação acidental (publicar só pelo caminho combinado do projeto, nunca à mão a partir da máquina de um agente, e o que fazer quando não há esse caminho);
  - tem no máximo 60 linhas e termina com quebra de linha;
  - o gate passa (a checagem do catálogo só avisa que a regra ainda não está no catálogo, até a T5).
- Teste: nenhum nesta tarefa (só texto). O conteúdo é conferido pelos testes da T5.
- Gate: `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: padrao
- Status: pendente

### T5 Registro dos tipos e da regra no catálogo, com testes do conteúdo

- O quê: registrar o grupo `types` com os tipos aceitos e o padrão, e a regra `package-standard` com `applies: ["package"]`, e testar a regra real e a escolha do tipo com o catálogo real, incluindo o próprio kit.
- Onde: `catalog.json`, `tests/standards.test.js` e, se D-9 levar a isso, o `.claude/` gerado do próprio kit (entra no mesmo commit pelo gancho).
- Dev: Dev Back
- Depende de: T3 e T4 (commitadas; a T4 pela ordem fixa de commit das fontes sincronizadas)
- Reaproveita: `sync`, `rulesOf` e `projects` de `tests/standards.test.js`; o teste "cada padrão de stack se limita aos arquivos da stack e todo padrão é curto", que passa a cobrir a regra nova.
- Atende: RN-01, RN-02, RN-09, RN-12, RN-14; CA-18, CA-19, CA-26, CA-27, CA-28.
- Pronto quando:
  - projeto com `--type package` recebe `package-standard`; com `--type app` e `--type service`, não; cada perfil com `--type package` recebe a regra;
  - pacote publicável sem opção e sem terminal recebe a regra; aplicação sem opção e sem terminal, não, e o registro fica igual ao de hoje;
  - um teste confere que a regra cita o que entra no arquivo publicado, a compatibilidade de versões e a proteção contra publicação acidental;
  - `--check` passa sem aviso de regra fora do catálogo;
  - a sincronização do próprio kit com o perfil `tooling` segue D-9 e a conferência de sincronia passa;
  - o gate passa.
- Teste: integração e conteúdo com `node --test`. Deve falhar primeiro "projeto com --type package recebe o padrão de pacote publicado" (hoje a regra não está no catálogo).
- Gate: `node --test tests/standards.test.js tests/self-sync.test.js`, `npm run lint` e `node bin/ai-sync.js --check`.
- Modelo: economico
- Status: pendente

### T6 [P] Documentação dos tipos

- O quê: documentar os tipos no README e na descrição do sincronizador no guia do projeto.
- Onde: `README.md` (tabela de opções e uma seção curta sobre o tipo do repositório) e `.claude/CLAUDE.md` (linha do `bin/ai-sync.js` na tabela de estrutura; este arquivo não é gerado).
- Dev: Dev Doc
- Depende de: nada (usa o contrato do Desenho)
- Reaproveita: a tabela de opções do README e os parágrafos de `--format` e `--test-filter`.
- Atende: RN-15, RN-16; CA-29.
- Pronto quando: o README tem `--type` na tabela de opções e uma seção com os tipos aceitos e o que cada um liga (pacote publicado: a regra de pacote; aplicação e serviço: nada a mais por enquanto), o padrão, como o pacote é descoberto, que o sincronizador pergunta só em terminal e usa o padrão sem terminal, que a escolha fica guardada no registro e como mudá-la, e que mudar retira o que valia só para o tipo antigo sem apagar o que foi editado; o guia do projeto cita a opção na descrição do sincronizador; o gate passa.
- Teste: nenhum (só texto).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: pendente

### T7 [P] Nota de mudança minor

- O quê: criar a nota de mudança minor do tipo do repositório.
- Onde: arquivo novo em `.changeset/`, com nome único.
- Dev: Dev Back
- Depende de: nada
- Reaproveita: o formato das notas existentes em `.changeset/`.
- Atende: RN-17; CA-30.
- Pronto quando: o arquivo tem o cabeçalho só com `"@felipe-sant/claude-kit": minor` e um corpo de uma ou duas linhas em português simples sobre a opção `--type` e a regra de pacote publicado; o gate passa.
- Teste: nenhum (a checagem de nota de mudança do CI confere).
- Gate: `npm run lint` e `npm test`.
- Modelo: economico
- Status: pendente

## Dúvidas

### Do product-owner (regra de negócio)

- D-1: Quais são os tipos aceitos? A proposta usa os três exemplos da issue: `app` (aplicação), `package` (pacote publicado) e `service` (serviço). Faltam outros, como biblioteca interna não publicada, aplicativo de celular ou monorepo? Um repositório pode ter mais de um tipo ao mesmo tempo?
- D-2: Qual é o tipo padrão para quem não informa? A proposta é `app`.
- D-4: Qual é o critério de "pacote publicável"? A proposta é: arquivo de pacote na raiz com nome e versão, não marcado como privado e com pelo menos um sinal de publicação (configuração de publicação, lista de arquivos publicados, comando instalável ou pontos de entrada exportados). Vale também para pacotes PHP (Composer) ou outros gerenciadores? E repositório com vários pacotes dentro?
- D-7: Além de instalar só o que vale para o tipo, algum agente precisa agir de forma diferente por causa do tipo (por exemplo, o reviewer conferir o que entra no pacote, ou o sdd perguntar sobre compatibilidade de versões)? A proposta deixa o tipo legível no registro e não muda nenhum agente nesta tarefa.
- D-8: O conteúdo da regra de pacote publicado entra nesta issue ou em outra? A proposta segue só os três pontos da issue (o que entra no arquivo publicado, compatibilidade de versões e proteção contra publicação acidental). Aplicação e serviço devem ligar algo já nesta tarefa?

### Só o usuário responde

- D-3: O "arquivo de configuração do kit" citado na issue é o registro do que foi instalado (onde já ficam as escolhas de `--format` e `--test-filter`), como propõe esta especificação, ou deve ser um arquivo novo, próprio para a pessoa editar à mão?
- D-5: O sincronizador nunca perguntou nada até hoje. Tudo bem ele passar a perguntar quando roda em terminal? Sem terminal (automação, gancho de commit, CI), a proposta é usar o padrão sem perguntar e avisar. Prefere que, sem terminal, ele recuse seguir até o tipo ser informado?
- D-6: O tipo padrão usado sem terminal deve ser guardado no registro? A proposta é não guardar, para que a próxima sincronização em terminal ainda pergunte e para não mudar o registro de quem já usa o kit. O tipo descoberto é guardado, o que significa que ele não muda sozinho se o repositório deixar de ser publicável.
- D-9: O próprio claude-kit é um pacote publicado. Ao sincronizar a si mesmo com o perfil `tooling`, ele deve ser descoberto como pacote e receber a regra de pacote publicado (mudando o `.claude/` e o registro dele), ou deve ficar de fora, como ficou a regra de estilo de código?
