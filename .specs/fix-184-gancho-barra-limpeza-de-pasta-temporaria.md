# O gancho de proteção barra a limpeza de pasta temporária do roteiro de verificação

> Status: resolvida (reviewer aprovou no commit a5bd615, sem achado bloqueante em aberto)
> Tipo: bug
> Tamanho: grande
> Branch: fix/184-gancho-barra-limpeza-de-pasta-temporaria
> Criada em: 2026-11-28

## Comportamento observado

O gancho de proteção barra a remoção recursiva de pastas. Ele só abre exceção quando a pasta foi criada por uma pasta temporária no mesmo comando e o nome da variável que guarda essa pasta aparece uma única vez no comando inteiro, que é a própria criação.

Quando o agente cria a pasta temporária, apaga, cria de novo com o mesmo nome e apaga de novo, tudo na mesma chamada, o nome aparece duas vezes e o gancho barra o comando inteiro. Isso vale para os passos de conferência que o escritor de especificação copia para as tarefas e para os comandos que os agentes montam a partir do roteiro de verificação do projeto.

Além disso, o gancho barra sem necessidade a criação escrita com aspas em volta e o comando em que a letra da variável aparece solta num texto (por exemplo, num nome de arquivo).

## Comportamento esperado

A limpeza que apaga só pastas temporárias recém-criadas no mesmo comando passa, mesmo quando:

- a mesma variável recebe uma pasta temporária nova várias vezes, em ciclos seguidos;
- há várias remoções na mesma chamada;
- a mesma remoção apaga várias dessas pastas de uma vez.

Tudo o que é barrado hoje continua barrado. A exceção fica mais estrita em pontos onde hoje ela deixa passar o que não deveria.

## Impacto

- Quem é afetado: todos os agentes do time que seguem o roteiro de verificação ou os passos de conferência das especificações, em qualquer projeto que recebe os ganchos do kit.
- O agente é bloqueado ao limpar a pasta temporária. Para contornar, ele roda a verificação em outro lugar ou de outro jeito, o que atrasa a revisão e a conferência e faz cada agente agir de um jeito.
- O roteiro de verificação do projeto e os passos de conferência das especificações não mudam (decisão do usuário).

## Como reproduzir

1. Num repositório com os ganchos do kit, peça ao agente um comando que cria uma pasta temporária, usa, apaga, cria outra com o mesmo nome de variável, usa e apaga, tudo numa chamada só.
2. O gancho responde "Bloqueado pelo claude-kit: remoção recursiva de arquivos (rm -r) não é permitida".

Reprodução mínima, barrada hoje (saída 2):

`T=$(mktemp -d) && ls "$T"; rm -rf "$T"; T=$(mktemp -d) && ls "$T"; rm -rf "$T"`

Caso real relatado: uma chamada que entra na pasta do projeto, cria a pasta temporária, monta subpastas, roda a sincronização, lista e compara, apaga a pasta, confere o pacote, cria duas pastas temporárias (a segunda ligada à primeira por um atalho), roda a sincronização de novo, lista a segunda pasta e apaga as duas.

## Evidência

Comportamento atual do gancho (modelo da branch, conferido em 2026-11-28 rodando o gancho com cada comando):

| Comando | Hoje |
| --- | --- |
| dois ciclos de criar e apagar com a mesma variável | barra |
| `T="$(mktemp -d)"; rm -rf "$T"` | barra |
| `T=$(mktemp -d); echo T; rm -rf "$T"` | barra |
| `T=$(mktemp -d); ls > T.txt; rm -rf "$T"` | barra |
| `T=$(mktemp -d); rm -rf "$T"; rm -rf "$T"` | passa |
| `T=$(mktemp -d) && F=$(mktemp -d) && ...; rm -rf "$T" "$F"` | passa |
| `T=$(mktemp -d); rm -rf -- "$T"` e `export T=$(mktemp -d); rm -rf "$T"` | passa |
| `T=$(mktemp -d && echo ~); rm -rf $T` | passa (brecha: apaga a pasta pessoal) |
| `T=$(mktemp -d); : ${T:=/x}; rm -rf "$T"` | passa (brecha) |
| `T=$(mktemp -d); IFS=/; rm -rf $T` | passa (brecha: a expansão sem aspas vira outros caminhos) |
| `HOME=$(mktemp -d); rm -rf "$HOME"` e `false && HOME=$(mktemp -d); rm -rf "$HOME"` | passa (o segundo apaga a pasta pessoal) |
| `T=$(mktemp); rm -rf "$T"` (arquivo, sem `-d`) | passa |
| `T=$(mktemp -d -p /home); rm -rf "$T"`, `--tmpdir=`, modelo com caminho | passa |
| `T=$(mktemp -d) rm -rf "$T"`, `(T=$(mktemp -d)); rm -rf "$T"`, `T=$(mktemp -d) \| cat; rm -rf "$T"` | passa (brecha documentada na especificação da #131) |
| `T=$(mktemp -d); xargs rm -rf`, `find / -delete`, `/bin/rm -rf /` | passa (fora do que o gancho analisa desde a #131) |

O gancho do repositório principal barrou até um texto de teste com esses comandos dentro de um heredoc, porque analisa o texto do heredoc como comando. Por isso as reproduções ficam dentro dos testes do gancho, e não em comandos soltos no terminal.

## Causa suspeita

Hipótese: a exceção conta quantas vezes o nome da variável aparece solto no comando e exige exatamente uma, para garantir que nada além da criação escreve na variável. Essa conta não distingue uma segunda criação por pasta temporária, que é segura, de uma escrita perigosa. Além disso, ela não confere o que vai dentro da criação. Por isso aceita `$(mktemp -d && echo ~)`, não enxerga escrita por `${T:=...}` e não confere nomes especiais como a pasta pessoal.

## Regras

- RN-01: A remoção recursiva continua barrada, salvo a exceção da pasta temporária da RN-02. Fonte: especificação da #131 (RN-08) e decisão do usuário nesta issue.
- RN-02: A exceção vale quando todos os alvos da remoção são a variável de uma pasta temporária recém-criada no mesmo comando, escrita só como `"$NOME"`, `"${NOME}"`, `$NOME` ou `${NOME}`. Ela passa a aceitar várias criações da mesma variável (ciclos), várias remoções e vários alvos. Fonte: usuário.
- RN-03: A variável só conta como pasta temporária quando todas as vezes em que o nome dela aparece solto no comando são criações seguras (RN-04). Qualquer outra aparição (leitura, laço, acréscimo, apagar a variável, exportar sem valor ou com outro valor, declarar, texto solto como `echo T` ou `T.txt`, expansão com operador como `${T:=...}`) faz a remoção dessa variável ser barrada no comando inteiro. Fonte: decisão técnica delegada pela orchestrator (leitura estrita), confirmada pelo usuário na aprovação.
- RN-04: A criação é segura quando:
  - é a atribuição sozinha no seu trecho, com ou sem `export` na frente;
  - tem como valor exatamente uma substituição de `mktemp`, com ou sem aspas em volta e nada antes ou depois;
  - essa chamada de `mktemp` traz obrigatoriamente a opção de pasta (`-d` ou `--directory`), só aceita também as opções de silêncio (`-q` ou `--quiet`) e `-t`, sozinhas ou juntas (como `-dt`), e no máximo um modelo de nome feito só de letras, números, ponto, sublinhado e hífen, sem barra;
  - fica fora de grupo entre parênteses e fora de encadeamento com `|`;
  - não é prefixo de outro comando.

  Fonte: decisão técnica delegada pela orchestrator (leitura estrita), confirmada pelo usuário na aprovação.
- RN-05: Pelo menos uma criação segura da variável precisa terminar antes da remoção no texto do comando. Fonte: especificação da #131.
- RN-06: Nomes que o sistema já usa ou que mudam o significado de outros comandos nunca entram na exceção, mesmo criados por pasta temporária: `HOME`, `PATH`, `PWD`, `OLDPWD`, `TMPDIR`, `IFS`, `USER`, `SHELL` e `CDPATH`. Fonte: decisão técnica delegada pela orchestrator, confirmada pelo usuário na aprovação.
- RN-07: A variável escrita sem aspas (`$T` ou `${T}`) continua aceita, para não quebrar o que passa hoje. A exceção é quando o comando cita `IFS` ou `TMPDIR` em qualquer lugar: aí só a forma com aspas passa. Fonte: decisão técnica delegada pela orchestrator, confirmada pelo usuário na aprovação (D-U1: manter aceita a variável sem aspas).
- RN-08: A criação que pode não ter rodado, por estar depois de `&&` ou `||` (por exemplo, `cd pasta && T=$(mktemp -d)`), continua aceita. Fechar esse caso barraria o próprio caso real relatado. A brecha fica registrada como limite conhecido e é reduzida pela RN-06. Fonte: decisão técnica delegada pela orchestrator, confirmada pelo usuário na aprovação.
- RN-09: Para o resto, o gancho continua do jeito que é hoje. Comando que ele não consegue ler, ausência do `node` e erro interno deixam passar, como diz a documentação. A leitura estrita ("na dúvida, barra") vale só para a exceção da pasta temporária. Fonte: especificação da #131 e documentação dos ganchos.
- RN-10: O roteiro de verificação do projeto e os passos de conferência das especificações não mudam. Fonte: usuário.

## Critérios de aceite

Correção:

- CA-01: QUANDO o comando cria a pasta temporária, usa, apaga, cria de novo com a mesma variável, usa e apaga (`T=$(mktemp -d) && ls "$T"; rm -rf "$T"; T=$(mktemp -d) && ls "$T"; rm -rf "$T"`) ENTÃO o sistema DEVE deixar passar. Cobre RN-02, RN-03.
- CA-02: QUANDO o comando é o caso real relatado, com entrada na pasta, dois ciclos, duas variáveis e a remoção das duas de uma vez ENTÃO o sistema DEVE deixar passar. Cobre RN-02, RN-08.
- CA-03: QUANDO a criação usa aspas em volta da substituição (`T="$(mktemp -d)"; rm -rf "$T"`) ENTÃO o sistema DEVE deixar passar. Cobre RN-04.
- CA-04: QUANDO o comando tem três ciclos ou mais, ou duas variáveis com vários ciclos cada, e todas as remoções apagam só essas variáveis ENTÃO o sistema DEVE deixar passar. Cobre RN-02.

O que já passa e continua passando:

- CA-05: QUANDO o comando é um destes ENTÃO o sistema DEVE continuar deixando passar. Cobre RN-02, RN-10.
  - o roteiro de verificação do projeto (`T=$(mktemp -d) && node bin/ai-sync.js "$T" && ls -R "$T/.claude"; rm -rf "$T"`);
  - `T=$(mktemp -d) && ls "$T"; rm -rf "$T"`;
  - ``DIR=`mktemp -d`; rm -r ${DIR}``;
  - `T=$(mktemp -d); rm -rf "$T"; rm -rf "$T"`;
  - `T=$(mktemp -d) && F=$(mktemp -d) && ls "$F"; rm -rf "$T" "$F"`;
  - `T=$(mktemp -d); rm -rf -- "$T"`;
  - `export T=$(mktemp -d); rm -rf "$T"`;
  - `T=$(mktemp -d); sudo rm -rf "$T"`;
  - `cd /x && T=$(mktemp -d) && rm -rf "$T"`;
  - `T=$(mktemp -dt); rm -rf "$T"`;
  - `T=$(mktemp -d tmp.XXXXXX); rm -rf "$T"`;
  - `T=$(mktemp -dq); rm -rf "$T"`.
- CA-06: QUANDO o comando é uma remoção sem recursão (`rm arquivo.txt`, `rm -f arquivo.txt`, `rm -- -r`) ENTÃO o sistema DEVE continuar deixando passar. Cobre RN-01.
- CA-07: QUANDO o comando é um commit, um envio ou qualquer outro caso já coberto pelo gancho ENTÃO o sistema DEVE responder como antes: todos os testes do gancho que existem hoje passam sem alteração. Cobre RN-09.

Continua barrado (cada item vira um teste que confere a saída de bloqueio e a mensagem de remoção recursiva):

- CA-08: QUANDO a remoção recursiva é de caminho solto (`rm -rf x`, `rm -rf /`, `rm -rf ~`, `rm -rf .`, `rm -rf ..`, `rm -rf *`) ou de variável sem criação antes (`rm -rf "$T"`, `rm -rf "$T" && T=$(mktemp -d)`) ENTÃO o sistema DEVE barrar. Cobre RN-01, RN-05.
- CA-09: QUANDO a variável recebe outro valor em qualquer ponto do comando, antes ou depois da remoção, mesmo depois de ciclos válidos ENTÃO o sistema DEVE barrar. Exemplos: `T=$(mktemp -d); T=/; rm -rf "$T"`; `T=$(mktemp -d); rm -rf "$T"; T=/; rm -rf "$T"`; dois ciclos válidos seguidos de `T=/; rm -rf "$T"`; `T=$(mktemp -d); T=/; T=$(mktemp -d); rm -rf "$T"`. Cobre RN-03.
- CA-10: QUANDO a variável é escrita de outra forma (`read T`, `for T in /; do rm -rf "$T"; done`, `T+=/`, `T[0]=/`, `unset T`, `export T=/`, `export T`, `declare T=/`, `local T=/`, `printf -v T /`, `mapfile T`, `getopts a T`, `let T=1`, `eval T=/`, `: ${T:=/x}`) ENTÃO o sistema DEVE barrar. Cobre RN-03.
- CA-11: QUANDO a criação tem algo além da substituição de `mktemp` (`T=$(mktemp -d)/..`, `T=$(mktemp -d)/../..`, `T=$(mktemp -d)$X`, `T=$(mktemp -d && echo ~)`, `T=$(mktemp -d; echo /)`), não tem a opção de pasta (`T=$(mktemp)`, `T=$(mktemp -t)`), aponta para outra pasta (`-p /home`, `--tmpdir=/home`, modelo com barra como `/home/XXXX`) ou traz modelo com caracteres especiais (`'*XXXX'`, `$X`) ENTÃO o sistema DEVE barrar. Cobre RN-04.
- CA-12: QUANDO a criação pode não valer no ponto da remoção, porque é prefixo de outro comando (`T=$(mktemp -d) rm -rf "$T"`), está dentro de parênteses (`(T=$(mktemp -d)); rm -rf "$T"`) ou dentro de encadeamento com `|` (`T=$(mktemp -d) | cat; rm -rf "$T"`) ENTÃO o sistema DEVE barrar. Cobre RN-04.
- CA-13: QUANDO o alvo não é exatamente a variável (`"$T/.."`, `"$T/x"`, `"$T"/*`, `"$T"x`, `"$T"$X`, `""`, `"$(echo /)"`) ou mistura a variável com outro alvo (`"$T" /etc`) ENTÃO o sistema DEVE barrar. Cobre RN-02.
- CA-14: QUANDO a variável é um nome reservado da RN-06 (`HOME=$(mktemp -d); rm -rf "$HOME"`, `false && HOME=$(mktemp -d); rm -rf "$HOME"`, `PATH=$(mktemp -d); rm -rf "$PATH"`) ENTÃO o sistema DEVE barrar. Cobre RN-06.
- CA-15: QUANDO o comando cita `IFS` ou `TMPDIR` e a remoção usa a variável sem aspas (`T=$(mktemp -d); IFS=/; rm -rf $T`) ENTÃO o sistema DEVE barrar. Com aspas, sem outra escrita na variável (`T=$(mktemp -d); IFS=/; rm -rf "$T"`), o sistema DEVE deixar passar. Cobre RN-07.
- CA-16: QUANDO a remoção da pasta temporária vem junto de outra remoção recursiva barrada, em qualquer encadeamento (`;`, `&&`, `||`, `|`, quebra de linha, `sudo`, `cd X &&` na frente), como `T=$(mktemp -d); rm -rf "$T" | rm -rf /` ou `T=$(mktemp -d) && rm -rf "$T" && sudo rm -rf x` ENTÃO o sistema DEVE barrar. Cobre RN-01.
- CA-17: QUANDO a remoção usa as opções em qualquer forma (`-r`, `-rf`, `-fr`, `-Rf`, `-r -f`, `--recursive`) com um alvo barrado ENTÃO o sistema DEVE barrar. Com o alvo de pasta temporária válida, nas mesmas formas, DEVE deixar passar. Cobre RN-01, RN-02.
- CA-18: QUANDO o nome da variável aparece solto dentro de um comando que roda em outro programa de terminal (`T=$(mktemp -d); bash -c 'T=/'; rm -rf "$T"`) ENTÃO o sistema DEVE barrar, como já faz hoje. Cobre RN-03.

## Critérios de sucesso

- Os agentes rodam o roteiro de verificação e os passos de conferência das especificações, inclusive com vários ciclos de pasta temporária numa chamada, sem bloqueio e sem contorno.
- Nenhum comando barrado hoje passa a ser aceito, salvo os dos CA-01 a CA-04. As brechas da tabela de evidência marcadas como brecha (`&& echo ~`, `${T:=...}`, `IFS` sem aspas, `HOME`, prefixo, parênteses e `|`) passam a ser barradas.
- A suíte de testes, o lint e a checagem do catálogo passam. A cópia gerada da configuração do Claude neste repositório fica igual ao modelo.

## Fora do escopo

- Mudar o roteiro de verificação do projeto ou os passos de conferência das especificações, por decisão do usuário (RN-10).
- Aceitar o nome da variável solto em texto (`echo T`, `> T.txt`). Continua barrado como limite conhecido, porque a leitura estrita da RN-03 não distingue texto de escrita e, na dúvida, barra. O agente pode usar outro nome de variável ou outra letra no texto.
- Remoções por outros caminhos que o gancho não analisa desde a #131: `/bin/rm` ou outro caminho completo, `xargs rm -rf`, `find -delete`, `bash -c`/`sh -c` com remoção dentro, `eval` com remoção dentro, apelidos e texto de heredoc. Hoje já passam e continuam fora. O gancho protege contra erro do agente, não contra quem quer contornar de propósito.
- Fechar a criação que pode não ter rodado por estar depois de `&&` ou `||` (RN-08). Ela barraria o caso real. Continua como limite conhecido, reduzido pela RN-06.
- Mudar o comportamento de "na dúvida, passa" do gancho fora da exceção da pasta temporária (RN-09).
- Pastas temporárias criadas por outros meios que não `mktemp -d`.

## Desenho

**Peças**

1. Guarda de terminal do modelo de ganchos: a função que decide se um alvo é variável de pasta temporária passa a seguir o contrato abaixo. A função que lê as opções da remoção não muda, salvo para passar à primeira a informação de aspas da RN-07.
2. Testes do gancho: casos novos no mesmo arquivo, com o mesmo padrão de chamar a guarda e conferir "passa" ou "barra".
3. Cópia gerada da configuração do Claude deste repositório: regenerada pela sincronização, porque traz o mesmo comando do modelo.
4. Documentação dos ganchos e nota de mudança.

**Contrato da exceção** (vale para cada alvo de uma remoção recursiva; a remoção só passa se todos os alvos cumprirem e houver pelo menos um)

1. O alvo é exatamente `$NOME` ou `${NOME}`, com ou sem aspas, sem nada antes ou depois.
2. `NOME` não está na lista reservada da RN-06.
3. Toda aparição solta de `NOME` no texto do comando é a cabeça de uma criação segura. Conta como aparição solta:
   - o nome sem letra, número ou sublinhado colado antes ou depois e sem `$` antes;
   - `${NOME` seguido de qualquer coisa que não seja `}`.

   Não conta: `$NOME` e `${NOME}`.
4. Uma criação segura é um trecho que só tem a atribuição `NOME=` (com ou sem `export` antes). O valor é exatamente `$(mktemp ...)`, `"$(mktemp ...)"` ou o equivalente com crases, e dentro da substituição só há as opções e o modelo permitidos pela RN-04. O trecho não fica entre parênteses de grupo nem ao lado de `|` e não tem palavra de comando depois da atribuição.
5. Pelo menos uma criação segura de `NOME` termina antes do início do trecho da remoção.
6. Se o alvo está sem aspas e o comando tem `IFS` ou `TMPDIR` como aparição solta, o alvo não cumpre.

**Por que esse contrato não enfraquece a proteção**

Com uma criação só, o contrato aceita um subconjunto do que é aceito hoje, porque cada item acrescenta uma exigência. O único caso novo é ter várias criações seguras da mesma variável. Como nenhuma delas pode gerar valor perigoso (o valor é sempre uma pasta nova ou vazio, quando a criação falha), o resultado é o mesmo que com uma só. O outro caso novo é a forma com aspas, que produz o mesmo valor que a forma sem aspas.

**Ponto de atenção no leitor do comando**

Hoje o leitor quebra o comando em trechos também em `(` e `)`. Assim, `T=$(mktemp -d)` vira o trecho `T=$` mais o trecho `mktemp -d`. Para conferir as regras de parênteses de grupo e de prefixo, a guarda precisa distinguir `$(` (substituição) de `(` de grupo. A decisão é do dev, dentro do comando único do modelo. Exemplos de caminho:

- conferir as criações direto no texto do comando com uma expressão que reconhece a substituição inteira e olha o que vem antes e depois;
- marcar em cada trecho se ele começou por `$(`, por `(` de grupo ou por `|`.

Seja qual for o caminho, a guarda continua sendo um único comando de `node` dentro do modelo, sem arquivo à parte (decisão da #131).

**Limites conhecidos depois desta correção**

- A criação depois de `&&` ou `||` pode não ter rodado (RN-08). Com nome reservado ela é barrada; com outro nome, passa.
- Uma `TMPDIR` herdada do ambiente com espaços ou caracteres especiais pode mudar a expansão de `$T` sem aspas. A forma com aspas é imune.
- O nome solto em texto (`echo T`) barra a remoção.
- Os caminhos não analisados listados em "Fora do escopo".
- `bash -c 'rm -rf /'` e `/bin/rm -rf /` seguem fora do alcance do gancho.
- A leitura de aspas é simples: aspas aninhadas em `$(...)` dentro de aspas duplas podem enganá-la nos dois sentidos. Ela pode negar a exceção e também pode aceitá-la indevidamente, como o reviewer provou: `x="$(echo "a; T=$(mktemp -d);")"; rm -rf "$T"` passa, e o `T` removido vem do ambiente do shell do agente quando o gancho não o enxerga (somado ao limite do ambiente menor, abaixo).
- `<<` e `<<<` em qualquer lugar do comando desligam a exceção.
- A checagem de variável que já existe no ambiente usa o ambiente do processo do gancho, que pode ser menor que o do shell do agente.
- `eval`, `source` e `.` em qualquer trecho do comando desligam a exceção.
- Ofuscação deliberada que já passava na main e continua passando: `builtin eval`, `builtin source`, `builtin .`, `$'eval'`, atribuições por nome calculado (`declare`, `export`, `typeset`, `readonly`, `printf -v`, `read`, `mapfile` e `getopts` com `"$(printf '\x54')"`) e `trap "$(printf '\x54=/')" DEBUG`. Sugestão futura do reviewer: tratar `builtin` como prefixo e recusar a exceção quando o comando tem `$'` ou quando esses comandos recebem um nome que não é literal.

## Plano de execução

Um único dev (Dev Devops), sem tarefas paralelas. T1 e T2 mexem no modelo de ganchos, que é fonte do conteúdo sincronizado: T2 só começa depois do commit de T1.

- Fase 1 (sequencial): T1 → T2 → T3.
- Gate de fase, ao fim da Fase 1 e antes do reviewer, rodado uma vez na pasta da tarefa:
  - `npm run lint`
  - `npm test`
  - `node bin/ai-sync.js --check`
  - `T=$(mktemp -d) && node bin/ai-sync.js "$T" && ls -R "$T/.claude"; rm -rf "$T"`, um ciclo só por chamada, para passar também pelo gancho antigo da sessão
  - `npm pack --dry-run`

  O projeto não tem typecheck nem formatador (JavaScript sem TypeScript; o lint é o `oxlint` mais a checagem de conteúdo), então não há typecheck a rodar.
- Ao conferir na prática, use uma chamada com um ciclo só ou rode os comandos da reprodução só pelos testes. A sessão que roda a tarefa ainda está sob o gancho antigo do repositório principal, que barra dois ciclos e qualquer heredoc com remoção dentro.
- A cópia gerada da configuração do Claude deste repositório precisa ser regenerada: ela traz hoje o mesmo comando antigo do modelo. O `npm run sync` em T1 e T2 regenera essa cópia. O commit de cada uma leva o modelo, os testes e a cópia gerada juntos, e o gancho de commit confere a coerência.

## Tarefas

### T1 Exceção aceita vários ciclos e a criação com aspas

- O quê: trocar a regra "o nome aparece uma única vez" pelos itens 1, 3 (com `${NOME` seguido de operador contando como aparição), 4 (só a forma do valor: sem nada antes ou depois, com ou sem aspas e com crases) e 5 do contrato, sem ainda restringir as opções do `mktemp`.
- Onde: `templates/settings.hooks.json` (comando do PreToolUse de Bash, função `isMktempVariable` e chamada em `checkRm`); `tests/hooks-guard.test.js`; `.claude/settings.json` (gerado, via `npm run sync`).
- Dev: Dev Devops.
- Modelo: padrao.
- Depende de: nada.
- Reaproveita: `runGuard`, `allowed`, `blocked` e `makeRepo('feat/1-x')` dos testes; o leitor de trechos e o `checkRm` atuais.
- Atende: RN-02, RN-03, RN-05, RN-10; CA-01, CA-02, CA-03, CA-04, CA-05 (menos `-dt`, `-dq` e modelo), CA-06, CA-07, CA-08, CA-09, CA-10, CA-13, CA-16, CA-17, CA-18.
- Teste: integração, no padrão dos testes que já existem.
  - Primeiro a falhar: o teste "remoção recursiva de pasta temporária criada de novo pela mesma variável passa", com `T=$(mktemp -d) && ls "$T"; rm -rf "$T"; T=$(mktemp -d) && ls "$T"; rm -rf "$T"`. Ele falha com "Expected values to be strictly equal: 2 !== 0" e a mensagem "Bloqueado pelo claude-kit: remoção recursiva".
  - Depois, também vermelhos antes da mudança: o teste do caso real (CA-02), "criação com aspas passa" (CA-03) e "variável escrita por expansão com operador é barrada" (`: ${T:=/x}`, CA-10).
  - Caso real, para usar no teste exatamente assim: `cd . && T=$(mktemp -d) && mkdir -p "$T/.github/workflows" && touch "$T/.github/workflows/ci.yml" && node bin/ai-sync.js "$T" && ls -R "$T/.github" && diff "$T/.github/workflows/ci.yml" "$T/.github/workflows/ci.yml"; rm -rf "$T"; npm pack --dry-run; T=$(mktemp -d) && F=$(mktemp -d) && ln -s "$F" "$T/.github" && node bin/ai-sync.js "$T" | grep -c x; ls -A "$F"; rm -rf "$T" "$F"`.
  - Casos que continuam barrados (CA-08 a CA-10, CA-13, CA-16 a CA-18): entram como `blocked` com a mensagem de remoção recursiva, num laço como o das remoções barradas que já existe.
  - Os testes atuais das linhas 177 a 221 ficam sem alteração.
- Pronto quando: os testes novos passam; nenhum teste existente foi alterado; o gate passa; o commit leva o modelo, os testes e a cópia gerada.
- Gate:
  - `node --test tests/hooks-guard.test.js`
  - `npm run lint`
  - `node bin/ai-sync.js --check`
  - `npm run sync`, com a cópia gerada no commit pelo caminho; o gancho de commit confere a coerência
- Status: feita (commit 452928e; modelo de ganchos, testes, .claude/settings.json e registro regenerados; vermelho: 5 testes falharam antes da mudança: "remoção recursiva de pasta temporária criada de novo pela mesma variável passa" (bloqueado, 2 !== 0), "caso real de várias pastas temporárias e vários ciclos numa chamada passa", "criação com aspas em volta da substituição passa" e os dois barrados `: ${T:=/x}` e `: ${T=/x}` (0 !== 2); gate: hooks-guard 130/130, npm test 996/996, lint e --check ok; mutações: sem a checagem de contagem 23 testes falham, sem a ordem (criação antes da remoção) 2 falham, sem a detecção de `${T:=...}` 2 falham).

### T2 Criação segura mais estrita e nomes reservados

- O quê: completar o contrato com a lista de opções e de modelo permitidos do `mktemp` (RN-04), a recusa de criação em prefixo, em parênteses de grupo e ao lado de `|`, a lista de nomes reservados (RN-06) e a regra de aspas com `IFS`/`TMPDIR` (RN-07).
- Onde: `templates/settings.hooks.json` (mesma função e o leitor de trechos, se o dev escolher marcar os trechos); `tests/hooks-guard.test.js`; `.claude/settings.json` (gerado).
- Dev: Dev Devops.
- Modelo: padrao.
- Depende de: T1 (commitada; mesma fonte do conteúdo sincronizado).
- Reaproveita: o contrato e os testes de T1.
- Atende: RN-04, RN-06, RN-07, RN-08, RN-09; CA-05 (`-dt`, `-dq`, modelo), CA-11, CA-12, CA-14, CA-15.
- Teste: integração.
  - Primeiro a falhar: o teste "criação com outro comando dentro da substituição é barrada", com `T=$(mktemp -d && echo ~); rm -rf $T`. Ele falha com "Expected values to be strictly equal: 0 !== 2".
  - Depois, também vermelhos antes da mudança:
    - `T=$(mktemp); rm -rf "$T"`, `-p /home`, `--tmpdir=/home` e modelo com barra (CA-11);
    - prefixo, parênteses e `|` (CA-12);
    - `HOME` e `false && HOME=...` (CA-14);
    - `IFS=/` com alvo sem aspas (CA-15).
  - Os casos de CA-05 com `-dt`, `-dq` e `tmp.XXXXXX` entram como `allowed` e precisam continuar verdes.
- Pronto quando: os testes novos passam; os testes de T1 e os anteriores continuam passando sem alteração; o gate passa; o commit leva o modelo, os testes e a cópia gerada.
- Gate: o mesmo de T1.
- Status: feita (commit c284d7b; a criação por `mktemp` pede `-d` ou `--directory` e aceita só `-q` e `-t`, com no máximo um modelo sem barra; recusa `-p`, `--tmpdir`, `--`, `$X` e `&& echo ~`; a criação precisa ser a atribuição sozinha no trecho, sem prefixo de outro comando, parênteses nem `|`; nomes reservados HOME, PATH, PWD, OLDPWD, TMPDIR, IFS, USER, SHELL e CDPATH recusados; com IFS ou TMPDIR no comando o alvo sem aspas é barrado; o leitor de comandos guarda se a palavra veio entre aspas; vermelho: 28 testes falharam, todos de casos que devem ser barrados, por exemplo `T=$(mktemp -d && echo ~); rm -rf $T`, `mktemp` sem `-d`, `-p /home`, `HOME=...`, parênteses e `|`, e os casos aceitos já passavam; mutações: contagem 23, nomes reservados 10, sufixo da criação 6, opções do mktemp 4, aspas com IFS/TMPDIR 2, ordem 2; gate: hooks-guard com 166 testes e suíte 1032/1032, lint, --check, ai-sync em pasta temporária e npm pack ok, testes antigos do gancho sem alteração; reversão: git revert cf01a7f c284d7b 452928e; limites conhecidos, já registrados: criação depois de `&&`/`||` pode não ter rodado e passa com nome não reservado, nome solto em texto (`echo T`) ainda barra, e `xargs rm`, `find -delete` e `bash -c` seguem fora; correções da revisão: commit 64de1ff, só vale criação por `mktemp` fora de aspas e a exceção é recusada se o comando tem `<<`, com vermelho em 7 testes, por exemplo "criação que só aparece dentro de texto entre aspas ou de heredoc é barrada", com `echo 'a; T=$(mktemp -d);'; rm -rf "$T"`, `XDG_CONFIG_HOME` entre aspas, heredoc com e sem aspas no delimitador, `<<<` e `a\; T=...`, falhando com 0 !== 2; commit e00c034, nomes reservados XDG_* por prefixo, TMP, TEMP e LOGNAME, e recusa de variável que já existe no ambiente do gancho, com vermelho em 6 testes, 5 de "variável com nome de ambiente conhecido é barrada" e "variável que já existe no ambiente do gancho é barrada" com JAVA_HOME; commit a5bd615, a exceção é recusada se algum trecho do comando é `eval`, `source` ou `.`, contando depois de atribuições e de `sudo`/`env`, com vermelho em 5 testes de "comando que executa código dinâmico desliga a exceção"; gate após a revisão: 1053/1053 testes, lint, --check, ai-sync em pasta temporária e npm pack ok, testes antigos do gancho sem alteração; mutações da revisão: aspas no separador 4 na mutação do dev e 3 na do reviewer (não muda nada), heredoc 3, XDG_ 2, TMP/TEMP 2, LOGNAME 1, ambiente 1, eval/source 5, `.` 1, `eval` 3; reversão das correções: git revert a5bd615 e00c034 64de1ff).

### T3 Documentação dos ganchos e nota de mudança

- O quê: atualizar a frase dos ganchos no README e criar a nota de mudança do tipo patch.
- Onde:
  - `README.md`, seção "Ganchos de proteção", na frase "A remoção recursiva de uma pasta criada pelo `mktemp` no mesmo comando é permitida.". Passa a dizer, em linguagem simples, que é permitida a remoção recursiva das pastas criadas por `mktemp -d` no mesmo comando, inclusive em vários ciclos, desde que a variável não receba outro valor nem seja usada de outro jeito no comando. A frase "Na dúvida, o comando passa." fica.
  - Nota nova em `.changeset/` (nome livre e único, por exemplo `gancho-limpeza-de-pasta-temporaria.md`), no formato do projeto. O cabeçalho tem só a linha `"@felipe-sant/claude-kit": patch`. O corpo, de uma ou duas linhas, diz que o gancho de proteção passa a aceitar a limpeza de pastas temporárias criadas várias vezes no mesmo comando e fica mais estrito com as que não são temporárias.
  - O catálogo não muda: a descrição dos ganchos não cita a pasta temporária.
- Dev: Dev Devops.
- Modelo: economico.
- Depende de: T2.
- Reaproveita: formato das notas que já existem em `.changeset/`.
- Atende: RN-10; critérios de sucesso.
- Teste: nenhum (só texto).
- Pronto quando: a frase do README descreve a regra nova sem código além do nome do `mktemp`; a nota existe com tipo patch; o gate passa.
- Gate: `npm run lint` e `npm test` (o README e a nota não são fonte do conteúdo sincronizado, mas a suíte confere o formato do conteúdo).
- Status: feita (commit cf01a7f; frase do README e nota de mudança patch, feita pelo dev, sem executor; gate: hooks-guard com 166 testes e suíte 1032/1032, lint, --check, ai-sync em pasta temporária e npm pack ok, testes antigos do gancho sem alteração; reversão: git revert cf01a7f c284d7b 452928e).

## Dúvidas

Product-owner:

- Nenhuma. A regra de negócio veio decidida pelo usuário.

Usuário:

- D-U1 (resolvida): a variável sem aspas (`rm -rf $T`) continua aceita, como na RN-07, e o teste que já passa com ``DIR=`mktemp -d`; rm -r ${DIR}`` não muda. Decisão do usuário.
- D-U2 (resolvida): o usuário confirmou as decisões técnicas tomadas em nome da leitura estrita:
  - a lista de nomes reservados (RN-06);
  - as opções permitidas do `mktemp`: `-d` obrigatório, sem `-p`, sem `--tmpdir` e sem modelo com barra (RN-04);
  - manter barrado o nome solto em texto (`echo T`);
  - manter aceita a criação depois de `&&`/`||` (RN-08).
- A T2 (endurecer a criação da pasta temporária) entra inteira nesta tarefa. Decisão do usuário.
