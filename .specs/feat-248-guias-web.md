# Guias de tela do Modern Web Guidance nos projetos web

> Status: implementada
> Tipo: funcionalidade
> Tamanho: grande
> Branch: feat/248-guias-web
> Criada em: 2026-12-24

Issue: #248 de felipe-sant/claude-kit.

## Objetivo

Fazer o kit declarar, nos projetos web, o plugin público Modern Web Guidance, do Google Chrome, que traz guias atuais sobre partes da tela em que é fácil errar (diálogos, menus, foco, animações, avisos de erro, suporte dos navegadores). O kit define a ordem: primeiro o projeto, depois os guias. O envio de dados de uso já vem desligado, a skill de extensões do Chrome vem bloqueada e tudo pode ser desligado.

Limite importante: o kit declara o plugin, mas não o instala. Cada pessoa precisa instalá-lo uma vez na própria máquina (ver RN-04 e a decisão D1).

## Risco de segurança (aceito pelo dono em D9)

O que acontece quando o plugin é usado:

- **Baixa e executa código da internet.** A cada uso, o comando do plugin pode baixar e executar a versão mais nova publicada do pacote, com as permissões da pessoa que está usando o Claude. Se a conta de um dos três mantenedores do pacote for invadida, código malicioso pode rodar na máquina.
- **Traz texto de fora para o agente.** O conteúdo dos guias entra na conversa do agente. Um guia adulterado poderia conter instruções maliciosas.
- **Os comandos de instalar, atualizar e remover chamam um segundo executor.** Eles rodam um comando `skills ...`, de outro pacote. Qual pacote é baixado não foi confirmado. A regra do kit proíbe o agente de usar esses comandos (RN-26), mas isso é só instrução, não um bloqueio.
- **Plugin roda com acesso a arquivos e terminal.** A Anthropic não verifica plugins de terceiros.

O que já ajuda: o pacote não tem dependências e é publicado com atestado de procedência, o plugin não traz ganchos nem servidores próprios, e o comando continua pedindo permissão.

O que reduz o risco:

| Medida | O que faz | Limite |
| --- | --- | --- |
| Não marcar "sempre permitir" nem liberar todos os comandos `npx` | A pessoa vê e aprova cada uso | Depende da pessoa |
| `--no-web-guidance` em projeto sensível | O kit não declara o plugin | Não desinstala o que a pessoa instalou para si |
| Exigir idade mínima dos pacotes no npm (`min-release-age`) | Evita versões recém-publicadas | Vale para todo o npm da máquina; a versão do npm em que entrou não foi confirmada |
| Rodar o Claude em ambiente isolado (sandbox) | Limita o estrago | Precisa ser configurado pela pessoa |
| Pedir versão fixa do pacote na regra do kit | O agente tende a usar uma versão conhecida | É só instrução, não garantia; ver D8 |

Fixar a origem do plugin em uma versão não resolve: isso não fixa o pacote que ele executa.

## Regras

Fontes: "issue" é a #248, com a decisão do dono registrada nela; "proposta técnica" é o que o desenvolvedor propôs e passa a valer com a aprovação desta especificação.

**Quem recebe**

- RN-01 (issue; proposta técnica): projeto web é o que usa `react-dom` ou `next`. Só ele recebe o plugin, o bloqueio, o arquivo de envio desligado e a regra de uso. Aplicativo React Native sem `react-dom` não recebe.
- RN-02 (proposta técnica): nos perfis escolhidos à mão, `default` e `frontend` recebem; `backend` e `tooling` não.
- RN-03 (issue): o repositório do próprio kit não recebe o plugin nem o bloqueio. Isso decorre da RN-02, porque ele usa o perfil `tooling`.

**O que o kit faz e não faz**

- RN-04 (proposta técnica): o kit declara a origem e o plugin na configuração do projeto, mas não roda nenhum comando. A saída e o README dizem que cada pessoa precisa instalar o plugin uma vez.
- RN-05 (issue): nada que já existe na configuração do projeto é alterado. O kit só acrescenta o que falta, inclusive dentro de uma lista de bloqueios que já exista.
- RN-06 (issue): plugin desativado no projeto continua desativado, seja por estar marcado como desligado, seja por alguém ter apagado o que o kit pôs.
- RN-07 (issue): o kit não libera a execução dos comandos do plugin nem cria pedido de permissão novo.
- RN-08 (issue): a skill de extensões do Chrome fica bloqueada; a de guias de tela continua funcionando.
- RN-09 (proposta do sdd, aprovada em D10): o kit só põe itens novos (origem, bloqueio e arquivo de envio) quando o plugin está ligado na configuração do projeto ou será ligado naquela sincronização. Plugin desligado no projeto não recebe complementos.
- RN-10 (proposta técnica): se o projeto já declara uma origem com o mesmo nome apontando para outro lugar, o kit não declara o plugin e avisa. Se o projeto já cita o mesmo plugin vindo de outra origem, o kit não acrescenta o seu.
- RN-29 (reviewer-2, confirmada pela orchestrator, conforme relato do Dev Back 3): o Claude Code aceita um nome alternativo para a lista de origens. Se o projeto só usa o alternativo, o kit grava nele. Se usa os dois, grava no principal, que é o que vale. O conflito da RN-10 é procurado nos dois. Ao desligar, sai só a entrada do kit, de onde estiver, e nenhuma lista com conteúdo da pessoa é apagada. Se a lista principal só tem a entrada do kit e a pessoa cria a alternativa depois, o kit avisa que a dela está sendo ignorada, sem mexer em nada.

**O que é do kit e o que é do usuário**

- RN-11 (proposta técnica): o kit anota cada item que pôs e o valor que pôs. Só retira ou atualiza o que está anotado e continua igual. O que a pessoa pôs nunca vira do kit, mesmo que seja igual e mesmo que o registro de instalação seja recriado.
- RN-12 (proposta técnica): lista ou grupo que ficar vazio por causa da retirada também sai, como já faz a retirada do filtro de testes. Efeito aceito: uma lista que a pessoa tinha deixado vazia antes de o kit usá-la também sai, sem mudar nada no funcionamento. Lista vazia que o kit não tocou fica.

**Opções**

- RN-13 (issue): `--no-web-guidance` retira o plugin, a origem e o bloqueio que o kit pôs, e a regra de uso, se não foi editada. A escolha fica guardada. `--web-guidance` desfaz a escolha.
- RN-14 (issue): `--chrome-extensions` retira o bloqueio que o kit pôs e guarda a escolha. `--no-chrome-extensions` a desfaz.
- RN-15 (proposta técnica): `--web-guidance` e `--no-chrome-extensions`, quando digitadas, repõem também o que a pessoa tinha apagado. Nenhuma opção troca um valor que a pessoa definiu, como o plugin marcado como desligado.
- RN-16 (proposta técnica; a guarda da escolha é proposta do sdd, aprovada em D11): as opções não fazem um projeto sem telas receber o plugin. A escolha é guardada mesmo assim. Com opções contrárias na mesma linha, vale a última.

**Envio de dados de uso**

- RN-17 (issue; proposta técnica): o kit cria na raiz do projeto o arquivo de configuração do plugin com o envio desligado, só se ele não existir. Nunca o altera nem sobrescreve, nem com `--force`. Se existir sem o envio desligado, avisa.
- RN-18 (proposta técnica): o arquivo não é removido pelo `--no-web-guidance`, porque o próprio plugin grava escolhas nele e porque deixá-lo mantém o envio desligado para quem usa o plugin por conta própria. A saída diz que ele pode ser apagado à mão.
- RN-19 (proposta técnica): se a pessoa apagar o arquivo e o plugin continuar ligado, a próxima sincronização o cria de novo, porque sem ele o envio volta a ficar ligado. Quem quer o envio ligado deve dizer isso no próprio arquivo.
- RN-30 (reviewer-2, confirmada pela orchestrator, conforme relato do Dev Back 3): se não der para gravar o arquivo de envio, a sincronização continua, avisa e guarda o registro do que instalou. Se o projeto está em uma subpasta de um repositório que já tem esse arquivo acima, o kit cria o novo e avisa que ele esconde o de cima, salvo se o de cima só desliga o envio, porque então nada se perde.

**Como os agentes usam os guias**

- RN-20 (issue): componentes, biblioteca de componentes, variáveis de design e regras do projeto vencem o guia em qualquer conflito.
- RN-21 (issue): o guia só é consultado para o comportamento que o projeto ainda não resolve (foco, fechamento, animação, desempenho da interação, suporte dos navegadores). Não é consultado em ajuste de texto ou estilo simples, mesmo que o plugin se declare obrigatório e o primeiro.
- RN-22 (issue): trocar um componente existente por elemento nativo é proposta para o usuário decidir.
- RN-23 (issue): dependência sugerida por guia segue o roteiro de "Dependência nova".
- RN-24 (issue): sem política de navegadores no projeto, só se usa sem alternativa o recurso já amplamente disponível. Recurso mais novo leva a alternativa descrita no guia.
- RN-25 (issue): sem plugin, sem internet ou com o uso recusado, o agente trabalha como hoje, sem cobrar nada.
- RN-26 (proposta técnica): o agente não pede nem grava liberação permanente do comando do plugin, mesmo que o plugin oriente a pedir. Do comando, ele só usa a busca, a leitura e a listagem de guias. Nunca instala, atualiza, remove nem muda as permissões do plugin. Aviso de atualização ou guia bloqueado vira recado ao usuário, nunca comando.
- RN-27 (issue): a orientação fica em um só lugar, e as skills de componente e de página apontam para ela.

**Transparência**

- RN-28 (issue; proposta técnica): a saída da sincronização e o README dizem o que foi acrescentado, como desligar, que é preciso instalar e confiar na origem, e que o plugin executa pela internet a versão mais recente do pacote.

## Critérios de aceite

**Quem recebe**

- CA-01 (RN-01, RN-04, RN-08, RN-17): QUANDO um projeto novo que usa `react-dom` ou `next` é sincronizado ENTÃO o sistema DEVE declarar a origem e o plugin, bloquear a skill de extensões, criar o arquivo com o envio desligado e instalar a regra de uso.
- CA-02 (RN-01): QUANDO o projeto não tem telas, ou usa só React sem `react-dom` nem `next` ENTÃO o sistema NÃO DEVE acrescentar nenhum desses itens.
- CA-03 (RN-02): QUANDO se usa o perfil `default` ou `frontend` ENTÃO o sistema DEVE entregar os itens; com `backend` ou `tooling`, NÃO DEVE.
- CA-04 (RN-03): QUANDO o repositório do kit é sincronizado ENTÃO o sistema NÃO DEVE criar plugin, origem, bloqueio, arquivo de envio nem regra de uso nele.

**Configuração que já existe**

- CA-05 (RN-05): QUANDO o projeto já tem lista de bloqueios, outros plugins ou outras origens ENTÃO o sistema DEVE acrescentar só o que falta e manter o restante com os mesmos valores e na mesma ordem.
- CA-06 (RN-06, RN-09; decidido em D10): QUANDO o plugin já está desligado na configuração do projeto antes da primeira sincronização ENTÃO o sistema DEVE mantê-lo desligado, não pôr origem, bloqueio nem arquivo, e não sugerir ligá-lo.
- CA-07 (RN-06): QUANDO a pessoa apaga ou desliga o que o kit pôs ENTÃO as sincronizações seguintes NÃO DEVEM repor nem religar.
- CA-08 (RN-10): QUANDO já existe uma origem de mesmo nome apontando para outro lugar ENTÃO o sistema NÃO DEVE declarar o plugin e DEVE avisar o motivo.
- CA-09 (RN-10): QUANDO o projeto já cita o mesmo plugin vindo de outra origem ENTÃO o sistema NÃO DEVE acrescentar a sua origem nem o seu plugin. Se o citado estiver ligado, DEVE acrescentar o bloqueio e o arquivo de envio.
- CA-10 (RN-11): QUANDO a pessoa já tinha posto um item igual ao do kit ENTÃO o sistema DEVE mantê-lo como dela, e nenhuma opção DEVE retirá-lo.
- CA-11 (RN-11): QUANDO uma versão nova do kit muda um valor ENTÃO o sistema DEVE atualizar o que o kit pôs e continua igual, e manter o que a pessoa mudou.
- CA-12 (RN-11): QUANDO o registro de instalação é apagado e recriado ENTÃO o sistema DEVE manter os itens presentes sem anotá-los como do kit; `--no-web-guidance` depois disso DEVE mantê-los e avisar como retirá-los.
- CA-13 (RN-05, RN-09): QUANDO a configuração não é um JSON válido ou é um atalho para fora da pasta ENTÃO o sistema NÃO DEVE alterá-la nem criar o arquivo de envio, e DEVE avisar. QUANDO só um grupo dela tem formato inesperado ENTÃO o sistema DEVE manter esse grupo como está e avisar.
- CA-14 (RN-11): QUANDO a sincronização roda de novo sem mudança ENTÃO o sistema NÃO DEVE alterar arquivo nenhum nem duplicar item.
- CA-36 (RN-29): QUANDO o projeto só usa o nome alternativo da lista de origens ENTÃO o sistema DEVE gravar nele, sem criar o principal. QUANDO usa os dois, DEVE gravar só no principal. QUANDO uma origem de mesmo nome aponta para outro lugar em qualquer um deles, NÃO DEVE declarar o plugin e DEVE avisar.
- CA-37 (RN-29, RN-13): QUANDO se usa `--no-web-guidance` ENTÃO o sistema DEVE retirar a entrada do kit da lista em que ela estiver, mesmo que a pessoa tenha trocado de nome ou criado a outra lista depois, e manter o que é da pessoa.
- CA-41 (RN-29): QUANDO a lista principal só tem a entrada que o kit pôs e a pessoa cria a alternativa com conteúdo ENTÃO o sistema DEVE avisar que a alternativa é ignorada e que `--no-web-guidance` desfaz isso, sem alterar a configuração. Alternativa vazia, ou principal com outras origens, NÃO DEVE gerar esse aviso.

**Opções**

- CA-15 (RN-13, RN-12): QUANDO se usa `--no-web-guidance` ENTÃO o sistema DEVE retirar só o que o kit pôs e está igual, retirar a regra não editada, guardar a escolha e dizer o que saiu. A sincronização seguinte, sem opção, NÃO DEVE trazer nada de volta.
- CA-16 (RN-13): QUANDO se usa `--no-web-guidance` já na primeira sincronização ENTÃO o sistema NÃO DEVE acrescentar nenhum dos itens.
- CA-17 (RN-13, RN-11): QUANDO a regra foi editada, ou um valor posto pelo kit foi mudado pela pessoa, e se usa `--no-web-guidance` ENTÃO o sistema DEVE manter o que foi mudado e avisar.
- CA-18 (RN-13, RN-15): QUANDO se usa `--web-guidance` ENTÃO o sistema DEVE desfazer a escolha e repor o que falta, inclusive o que a pessoa apagou, mas DEVE manter desligado o plugin que ela marcou como desligado e avisar.
- CA-19 (RN-14): QUANDO se usa `--chrome-extensions` ENTÃO o sistema DEVE retirar só o bloqueio que o kit pôs, manter o plugin e guardar a escolha. A sincronização seguinte NÃO DEVE repor o bloqueio.
- CA-20 (RN-14, RN-11): QUANDO o bloqueio foi posto pela pessoa e se usa `--chrome-extensions` ENTÃO o sistema DEVE mantê-lo e avisar que ele continua valendo.
- CA-21 (RN-14, RN-15): QUANDO se usa `--no-chrome-extensions` ENTÃO o sistema DEVE desfazer a escolha e repor o bloqueio, se o plugin estiver ligado no projeto.
- CA-22 (RN-16; decidido em D11): QUANDO uma opção é usada em projeto sem telas ENTÃO o sistema DEVE guardar a escolha, não instalar nada e dizer que ela não tem efeito nele.
- CA-23 (RN-16): QUANDO opções contrárias vão na mesma linha ENTÃO o sistema DEVE seguir a última.

**Envio de dados de uso**

- CA-24 (RN-17): QUANDO o arquivo do plugin já existe ENTÃO o sistema NÃO DEVE alterá-lo, nem com `--force`. Se for válido e o envio estiver ligado nele (sem a chave de envio, ou com ela ligada), DEVE avisar e dizer como desligar.
- CA-25 (RN-17): QUANDO o lugar do arquivo é um atalho para fora da pasta ou quebrado ENTÃO o sistema NÃO DEVE gravar por ele e DEVE avisar.
- CA-26 (RN-18): QUANDO se usa `--no-web-guidance` ENTÃO o sistema DEVE manter o arquivo e dizer que ele pode ser apagado.
- CA-27 (RN-19): QUANDO a pessoa apagou o arquivo e o plugin continua ligado no projeto ENTÃO o sistema DEVE criá-lo de novo.
- CA-38 (RN-30): QUANDO não é possível gravar o arquivo de envio ENTÃO o sistema DEVE avisar, terminar a sincronização e gravar o registro, de modo que `--no-web-guidance` continue retirando o que o kit pôs.
- CA-39 (RN-30): QUANDO o arquivo é criado em uma subpasta de repositório que já tem um acima ENTÃO o sistema DEVE avisar que o novo esconde o de cima. Se o de cima só desliga o envio, NÃO DEVE avisar. Arquivo que está fora do repositório NÃO DEVE gerar aviso.

**Permissão, avisos e documentação**

- CA-28 (RN-07): QUANDO qualquer sincronização termina ENTÃO o sistema NÃO DEVE ter criado liberação nem pedido de permissão para os comandos do plugin.
- CA-29 (RN-28, RN-04): QUANDO os itens são acrescentados, em projeto novo ou que já usava o kit, ENTÃO a saída DEVE listar o que entrou, como desligar, que cada pessoa precisa instalar o plugin uma vez e quais arquivos commitar para valer para o time. O arquivo de envio (`.mwgrc`) DEVE ser citado entre eles, com o motivo: numa cópia de trabalho (worktree) sem ele, o envio fica ligado, salvo se a pessoa o desligou para si.
- CA-40 (exceção à RN-28 e ao CA-29): QUANDO os itens são acrescentados e o plugin está ligado por outra origem ENTÃO a saída NÃO DEVE mandar instalar o plugin do kit, mas DEVE manter o aviso de que ele executa pela internet a versão mais recente do pacote.
- CA-30 (RN-28; decidido em D4): QUANDO a pessoa desligou o plugin na configuração pessoal dela e o projeto o liga ENTÃO o sistema DEVE avisar e explicar como desligá-lo só para ela, sem alterar a configuração pessoal. Se ela já o desligou na configuração local do projeto, NÃO DEVE avisar.
- CA-31 (RN-28): QUANDO alguém lê o README ou a ajuda do comando ENTÃO DEVE encontrar as quatro opções. O README DEVE trazer também o que é ativado, a instalação por pessoa, a confiança na origem, o envio desligado e o risco de executar a versão mais recente.

**Uso pelos agentes**

- CA-32 (RN-20 a RN-26): QUANDO a regra de uso é lida ENTÃO ela DEVE conter cada uma dessas orientações e dizer que vence o "obrigatório" do plugin. DEVE também citar pelo nome os comandos permitidos (`search`, `retrieve` e `list`) e os proibidos (`legacy-scan`, `install`, `update`, `uninstall` e os que começam com `set-allow-`), e mandar avisar o usuário quando houver atualização ou guia bloqueado.
- CA-33 (RN-27, RN-25): QUANDO as skills de componente e de página são lidas ENTÃO DEVEM apontar para a regra "se instalada", sem repetir o conteúdo, e continuar funcionando sem ela.

**Não regressão**

- CA-34: QUANDO o projeto não é web e nenhuma opção nova é usada ENTÃO a sincronização DEVE se comportar como antes, sem item novo no registro.
- CA-35 (decidido em D7): QUANDO o projeto deixa de ser web ou troca para um perfil sem telas ENTÃO o sistema DEVE retirar o que o kit pôs e continua igual, sem guardar escolha. Se voltar a ser web, os itens voltam, menos os que a pessoa tinha apagado.

Não há tela nesta tarefa, então os critérios de celular e computador não se aplicam.

## Critérios de sucesso

- Um projeto web sincronizado fica pronto para o plugin: depois de instalá-lo uma vez, a pessoa tem os guias disponíveis e a skill de extensões recusada.
- Quem não quer o plugin o desliga com um comando e não o vê voltar.
- Nenhum valor definido por um usuário muda em nenhum dos casos da tabela.

## Fora do escopo

- Instalar ou atualizar o plugin, ou rodar qualquer comando dele: o kit só escreve arquivos.
- Projetos Vue, Angular e Svelte (D2) e React Native (D3).
- Fixar a versão do plugin (D5) ou do pacote (D8).
- Criar skills próprias para extensões do Chrome: excluído pela issue.
- Citar a regra nova nos arquivos dos agentes: ela é instalada sem filtro de arquivos, então é carregada em toda sessão do projeto.
- Alterar o arquivo de configuração pessoal, a configuração local ou o arquivo pessoal do plugin.
- Adicionar arquivos ao git: quem sincroniza é que commita.

## Desenho

### Fatos em que o desenho se apoia

Base das páginas do Claude Code: https://code.claude.com/docs/en/

| Fato | Fonte |
| --- | --- |
| `enabledPlugins` é `{"<plugin>@<marketplace>": bool}` e `extraKnownMarketplaces` é `{nome: {source: {source: "github", repo, ref?}, autoUpdate?}}` | [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md), [settings-reference](https://code.claude.com/docs/en/settings-reference#extraknownmarketplaces) |
| A partir da 2.1.232, `additionalMarketplaces` é aceito como outro nome de `extraKnownMarketplaces`; com os dois no mesmo arquivo, vale `extraKnownMarketplaces` | [settings-reference](https://code.claude.com/docs/en/settings-reference), "Marketplace key aliases", conferida pelo Dev Back 3 |
| Plugin ligado só na configuração do projeto não carrega até ser instalado na máquina: `claude plugin install modern-web-guidance@googlechrome --scope project` (ou `--scope user`), depois `/reload-plugins` ou sessão nova | [loading](https://code.claude.com/docs/en/plugins/loading.md), "Enabled in project settings but not installed" |
| Origem e plugin do projeto só valem depois de a pessoa confiar na pasta; sem confiança, inclusive com `-p`, a origem é ignorada sem mensagem | [loading](https://code.claude.com/docs/en/plugins/loading.md) |
| Regras `deny` valem mesmo sem confiança | [permissions](https://code.claude.com/docs/en/permissions.md) |
| Por chave, a ordem é flag, local, projeto, usuário. `true` no projeto religa o que a pessoa desligou no nível dela; `false` em `.claude/settings.local.json` desliga só para ela | [loading](https://code.claude.com/docs/en/plugins/loading.md) |
| `ref` aceita tag ou SHA completo (SHA pede 2.1.324+); atualização automática vem desligada para a maioria das origens de terceiros ("off for most other marketplaces") | [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference.md), [loading](https://code.claude.com/docs/en/plugins/loading.md) |
| Com a skill atrás da versão mais recente, o CLI imprime "A new SKILL.md is available... Please update" na saída que o agente lê | código do pacote |
| Plugin instalado carrega do cache, sem rede | [loading](https://code.claude.com/docs/en/plugins/loading.md) |
| `Skill(nome)` é exato; `skillOverrides` não afeta skill de plugin | [skills](https://code.claude.com/docs/en/skills.md) |
| `Skill(modern-web-guidance:chrome-extensions)` em `deny` recusa a chamada | teste na 2.1.358 registrado na issue; não está na documentação |
| Plugins rodam com acesso a arquivos e terminal e a Anthropic não os verifica | [security](https://code.claude.com/docs/en/plugins/security.md) |
| Marketplace `googlechrome`, plugin `modern-web-guidance`, 1.0.5, tag `v1.0.5` (`f86bda736bdb4cf7391e097b74adb0c2c8b700d0`), duas skills, sem ganchos nem MCP. Há cópia parada (0.0.194) com o mesmo nome de plugin em `claude-plugins-official` | [repositório](https://github.com/GoogleChrome/modern-web-guidance) |
| O pacote envia instalações, nome do agente, ids de guias e textos de busca; não o prompt bruto. `"telemetry": false` em `.mwgrc` desliga; chave ausente é envio ligado; arquivo inválido desliga. O arquivo do projeto e o pessoal (`~/.mwgrc`) são lidos, e basta um deles desligar: "Telemetry stays off if any of them is set". O CLI sobe das pastas a partir da atual até achar `.mwgrc` ou `.git` | README do repositório e código do pacote |
| O pacote pede Node 22 ou mais novo e não tem dependências. O plugin manda rodar `npx -y modern-web-guidance@latest` antes de qualquer tarefa de tela e pedir a liberação desse comando | skill do plugin e pacote no npm |

`DISABLE_TELEMETRY` em `env` do `settings.json` não serve: atinge o próprio Claude Code.

### Partes

1. **Stack `web`** no `catalog.json`, detectada por `react-dom` ou `next`, ao lado da `react`. Itens: a regra `web-guidance-standard` e o modelo de configuração `web-guidance`. Vale a detecção de hoje (raiz e pastas de primeiro nível, dependências normais e de desenvolvimento).
2. **Modelo** `templates/settings.web-guidance.json`:

```json
{
  "extraKnownMarketplaces": {
    "googlechrome": {
      "source": { "source": "github", "repo": "GoogleChrome/modern-web-guidance" }
    }
  },
  "enabledPlugins": {
    "modern-web-guidance@googlechrome": true
  },
  "permissions": {
    "deny": ["Skill(modern-web-guidance:chrome-extensions)"]
  }
}
```

3. **Mescla própria** no `ai-sync`, como a do filtro de testes. A mescla geral não serve: trata lista como um valor só, então um projeto que já tem `permissions.deny` nunca receberia o bloqueio. O modelo `web-guidance` nunca passa pela mescla geral.
4. **Filtro das opções**: diferente de `--format` e `--test-filter`, que somam itens, `--no-web-guidance` tira a regra e o modelo da lista final, na detecção e no perfil.
5. **`.mwgrc`**: rotina própria, fora de `files` no registro, porque o `ai-sync` avisa e ignora caminho fora das pastas gerenciadas.

### Contrato do registro

Em `settings.applied`, cada item leva o identificador do valor posto (o mesmo cálculo de `hookId`), para saber se continua igual mesmo quando o modelo muda:

- `webGuidance.extraKnownMarketplaces.googlechrome.<id>`
- `webGuidance.enabledPlugins.modern-web-guidance@googlechrome.<id>`
- `webGuidance.permissions.deny.<id>`

O prefixo próprio é necessário: sem ele, `wasApplied('permissions')` e `wasApplied('permissions.deny')` dariam verdadeiro, e um modelo futuro do kit com essas chaves deixaria de ser aplicado.

Em `options`, só o que foge do padrão: `webGuidance: false` e `chromeExtensions: true`.

"Registrado e igual" quer dizer que o identificador do valor atual está no registro. "Registrado e ausente" é a marca de que a pessoa apagou.

### Tabela de casos

Vale para projeto web sem opção digitada, salvo indicação. "D", "O" e "P" são o bloqueio, a origem e o plugin.

| Situação | D: item em `permissions.deny` | O: `extraKnownMarketplaces.googlechrome` | P: `enabledPlugins["modern-web-guidance@googlechrome"]` |
| --- | --- | --- | --- |
| Ausente, sem registro | acrescenta ao fim da lista e registra, se o plugin fica ligado | acrescenta e registra, se o kit puser P ou P já for `true` | acrescenta `true` e registra, salvo conflito de origem ou plugin de outra origem |
| Posto pelo usuário, igual, sem registro | mantém, não registra; as opções não o retiram e avisam | igual | igual |
| Posto pelo kit, igual | mantém | mantém | mantém |
| Posto pelo kit, apagado pelo usuário | não volta; volta só com `--no-chrome-extensions` ou `--web-guidance` | não volta; volta só com `--web-guidance` | não volta, e nada novo é posto; volta só com `--web-guidance` |
| Trocado pelo usuário | item diferente é outro item: o do kit conta como apagado | mesmo repositório (com `ref` ou `autoUpdate`): mantém, sem sugestão. Outro lugar: conflito, avisa | `false`: mantém, sem sugestão. Outro valor: mantém e sugere |
| Registro recriado | mantém os presentes sem registrar; os ausentes contam como nunca postos e entram | igual | igual; `false` continua `false` |
| Valor do kit muda em versão nova | registrado e igual ao antigo: troca no mesmo lugar e atualiza o registro. Apagado: não volta | registrado e igual ao antigo: troca. Mudado: mantém e sugere | igual à origem |
| `--no-web-guidance` | retira se registrado e igual | retira se registrado e igual; se outro plugin do projeto usa essa origem, mantém e avisa | retira se registrado e igual; `false` do usuário fica |
| `--chrome-extensions` | retira se registrado e igual | não mexe | não mexe |
| Lista ou grupo em formato inesperado | não mexe e avisa | não mexe, não põe P e avisa | não mexe, não põe O e avisa |

Detalhes:

- A decisão sobre P é tomada antes de gravar O e D, para nunca ficar uma parte sem a outra.
- Origem equivalente: `source` igual a `github` e o mesmo `repo`, sem diferenciar maiúsculas. Qualquer outra forma conta como outro lugar.
- Nome alternativo (RN-29): a coluna O vale para `extraKnownMarketplaces` ou, se só ele existir, para `additionalMarketplaces`. O registro usa sempre o prefixo com `extraKnownMarketplaces`, seja qual for o nome em que a entrada foi gravada.
- "Plugin ligado no projeto" é qualquer chave `modern-web-guidance@<origem>` com `true` no `.claude/settings.json` ao fim da mescla.
- `false` em `.claude/settings.local.json`: o kit não toca, porque já vence.
- `false` na configuração pessoal (`CLAUDE_CONFIG_DIR` ou `~/.claude`): só leitura, para o aviso do CA-30. Arquivo ausente ou inválido é ignorado.
- O retorno antecipado de `applySettings`, quando não há modelos, não pode impedir a retirada.
- Efeito do registro recriado: os itens do kit passam a contar como do usuário e a escolha guardada se perde, como já acontece com `--format`. Isso diverge da RN-01 da especificação da #92 (ver D6).

### `.mwgrc`

| Situação | O que o kit faz |
| --- | --- |
| Não existe e o plugin está ligado no projeto | cria `{"telemetry": false}`, sem sobrescrever se surgir no meio do caminho |
| Existe com `telemetry: false` | nada |
| Existe, válido, com `telemetry` ausente ou `true` | avisa, mesmo que o arquivo pessoal desligue o envio, porque o do projeto vale para o time |
| Existe, inválido | nada; o envio já fica desligado |
| Não dá para ler (por exemplo, é uma pasta) | avisa que não conseguiu conferir |
| Atalho para fora da pasta ou quebrado | não grava e avisa |
| Falha ao gravar (por exemplo, pasta sem permissão de escrita) | avisa, segue a sincronização e grava o registro |
| Não existe na subpasta, mas existe acima no mesmo repositório | cria o novo e avisa que ele esconde o de cima, salvo se o mais próximo acima só tem `telemetry: false` |
| Plugin desligado no projeto, projeto sem telas ou `--no-web-guidance` | não cria nem remove |

### Encontro com outros trabalhos

- **PR #271 (#242, hoje só especificação):** mexe em `writeManifest`, `hashOf`, `syncFiles` e na seção "Atualizar" do README, e muda todas as entradas do registro deste repositório.
- **#243 (branch ainda sem commits próprios nem especificação):** por inferência, deve mexer em `desiredFiles`, `syncFiles` e README.
- **Ordem sugerida:** #271, #243 e depois esta, porque as duas corrigem a base que esta usa. A T1 espera a junção das duas na `main`, e a T7 fica por último. Depois da junção, esta branch mescla a `main`, resolve os conflitos e roda `npm run sync`.
- **Nome do `.mwgrc`:** a #243 trata de nomes que só diferem em maiúsculas. O `.mwgrc` fica fora das pastas gerenciadas e só é criado quando não existe, então nenhum cuidado extra é previsto. Conferir de novo quando a #243 tiver especificação.
- Esta tarefa não deve mudar nenhum arquivo gerado do `.claude/` deste repositório. Só o `.claude/CLAUDE.md`, que é escrito à mão, muda na T3.

## Não confirmado

- Se o plugin, que fica na raiz do repositório dele, pode carregar só na sessão com `/reload-plugins`, sem instalar. A documentação descreve isso para plugins de caminho relativo.
- O que acontece com uma origem declarada e ainda não baixada quando não há internet.
- Se o Claude Code avisa, ao abrir o projeto, que o plugin está ligado mas não instalado.
- Se há pedido de confiança próprio do plugin, além do da pasta e do aviso ao instalar. O README não deve prometer mais que isso.
- Se o bloqueio da skill continua funcionando em versões diferentes da 2.1.358.
- Em que versão do npm entrou a idade mínima de pacotes. A opção está na documentação do npm 11; a máquina do dono tem o 10.9.9.
- Qual pacote é baixado pelo segundo executor que os comandos de instalar, atualizar e remover do plugin chamam.
- Sessões em nuvem da Anthropic não adicionam as origens do repositório, então ali o plugin não deve estar disponível. O efeito não foi testado.

## Plano de execução

Um só desenvolvedor dono: Dev Back 3. Ele pode passar tarefas `[P]` a executores.

- Espera: a T1 só começa depois que a #242 e a #243 entrarem na `main` e a `main` for mesclada nesta branch, porque ela mexe na gravação do registro (`writeManifest`). T5, T6 e T7 dependem dela e esperam junto. A T7 é a última, depois das duas. T2, T3 e T4 não esperam.
- Fase 1 (paralelo): T1 [P] (depois da espera acima), T2 [P], T3 [P].
- Fase 2 (paralelo): T4 [P], T5 [P].
- Fase 3 (sequencial): T6.
- Fase 4 (sequencial): T7.
- Gate de fase, ao fim de cada fase e antes do reviewer: `npm run lint`, `npm test`, `node bin/ai-sync.js --check` e a sincronização em pasta temporária. Na Fase 4, também `npm pack --dry-run`.
- `T1 → T5 → T6 → T7` é uma cadeia porque tudo cai no `bin/ai-sync.js`. `T2 → T4 → T7` tem ordem fixa de commit porque são fontes sincronizadas: a próxima só começa depois do commit da anterior.
- O plugin só chega aos projetos na T7. Até lá, a mescla é testada com um catálogo de teste, e nenhum commit intermediário entrega configuração pela mescla geral.
- O gancho de commit roda o `ai-sync` da pasta. Com T1 ou T5 pela metade no `bin/ai-sync.js`, o commit de outra tarefa pode ser recusado: o executor da tarefa paralela trabalha em worktree isolada ou espera.
- Não há typecheck nem formatador no projeto. O gate de tarefa usa testes, lint e `--check`.
- Rode com `TMPDIR` em `~/.cache/devback3-248`. Nenhum teste ou verificação instala, ativa ou executa o plugin, nem acessa a rede.
- Nenhum arquivo de código leva comentário, e isso vai no prompt de cada executor.

## Tarefas

### T1 [P] Opções e escolhas guardadas

- O quê: reconhecer as quatro opções, guardar as escolhas e tirar os itens do plugin da lista quando ele está desligado.
- Onde: `bin/ai-sync.js` (leitura dos argumentos e `--help`, montagem de `config`, `writeManifest`); novo `tests/web-guidance-options.test.js`.
- Dev: Dev Back 3.
- Depende de: junção da #242 e da #243 na `main`.
- Reaproveita: o caminho de `format` e `testFilter`, `withoutOtherTypes` como exemplo de retirada, e `makeCore`, `makeTarget` e `run` dos testes.
- Atende: RN-13, RN-14, RN-16; CA-16, CA-22, CA-23 e a parte da ajuda do CA-31.
- Teste: integração pelo comando, com catálogo de teste. Falha primeiro: `--no-web-guidance` grava `options.webGuidance: false` e a regra não é instalada, na detecção e em perfil que a lista pelo nome. Cobrir também a regra editada que fica com aviso, as opções contrárias, a escolha mantida na rodada seguinte e o registro sem chave nova quando nada foi escolhido.
- Gate: `node --test tests/web-guidance-options.test.js tests/format-flag.test.js tests/repo-type.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Pronto quando: os testes novos falharam antes e passam depois, e o gate passa. Commit só com os dois arquivos.
- Modelo: padrao.
- Status: feita (commit 242a611; suíte completa 2489/2489, lint e `--check` passando, conforme relato do Dev Back 3; reviewer-2 aprovou em c0230c4, conforme relato do Dev Back 3).

### T2 [P] Stack web e regra de uso dos guias

- O quê: criar a stack `web` e a regra `web-guidance-standard`, e incluí-la nos perfis `default` e `frontend`.
- Onde: `stacks/web/rules/web-guidance-standard.md`; `catalog.json` (`stacks` e `rules`); `profiles/default.json`; `profiles/frontend.json`; `tests/standards.test.js`.
- Dev: Dev Back 3.
- Depende de: nada.
- Reaproveita: o formato das regras de `stacks/react/rules/` e o roteiro "Dependência nova", citado e não copiado.
- Atende: RN-01, RN-02, RN-20 a RN-26; CA-02, CA-03, CA-32.
- Detalhe: a regra não leva `paths`, porque a skill do plugin dispara antes de qualquer arquivo de tela ser aberto. Tem no máximo 60 linhas e não traz caminho de arquivo nem bloco de código.
- Testes atuais que mudam, porque a regra do kit mudou: o que exige `paths` em toda regra de stack ganha exceção só para esta regra, com asserção de que ela não tem `paths`; o que compara a lista exata de regras dos perfis `frontend` e `default` passa a incluí-la. Nenhuma outra asserção é afrouxada.
- Teste: integração. Falha primeiro: projeto com `react-dom` recebe a regra. Cobrir `next`, só `react`, sem telas, os quatro perfis e um padrão de texto para cada regra de RN-20 a RN-26.
- Gate: `node --test tests/standards.test.js tests/content.test.js tests/self-sync.test.js`, `npm run lint`, `node bin/ai-sync.js --check`, `npm run sync` sem mudança nos arquivos gerados.
- Pronto quando: os testes passam e um commit leva só os arquivos da tarefa.
- Modelo: padrao.
- Status: feita (commit 396ff5e; suíte completa 2489/2489, lint e `--check` passando, conforme relato do Dev Back 3; reviewer-2 aprovou em c0230c4, conforme relato do Dev Back 3).

### T3 [P] README, orientação do repositório e nota de mudança

- O quê: documentar o plugin, as opções e o risco, e criar a nota `minor`.
- Onde: `README.md` (tabela "Opções", perfis e nova seção "Guias de tela"); `.claude/CLAUDE.md` (linha do `bin/ai-sync.js` com as opções novas; esse arquivo não é gerado); `.changeset/feat-248-guias-web.md`.
- Dev: Dev Back 3.
- Depende de: nada; o comportamento está fixado nesta especificação. Se uma dúvida mudar uma regra, o texto muda junto.
- Reaproveita: o tom das seções "Padrão de estilo de código" e "Gancho de testes".
- Atende: RN-04, RN-28; CA-31.
- Detalhe: a seção diz o que é acrescentado, o comando de instalação por pessoa, a confiança na pasta, como desligar no projeto e só para si, o `.mwgrc`, as opções de extensão, o efeito de apagar o registro, o que muda para quem já usa o kit e os riscos com as medidas. Não promete nada da lista "Não confirmado".
- Teste: nenhum novo, porque é só texto.
- Gate: `node --test tests/team.test.js tests/standards.test.js tests/content.test.js tests/self-sync.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Pronto quando: o CA-31 é conferido item a item no README e o gate passa. Commit só com os três arquivos.
- Modelo: padrao.
- Status: feita (commits 14f0d3f e b8d74a2, este com a frase do README sobre os perfis; suíte completa 2489/2489, lint e `--check` passando, conforme relato do Dev Back 3; reviewer-2 aprovou em c0230c4, conforme relato do Dev Back 3).

### T4 [P] Skills de componente e de página apontam para a regra

- O quê: acrescentar às duas skills uma frase que aponta para `web-guidance-standard`, se instalada.
- Onde: `stacks/react/skills/react-component/SKILL.md` e `stacks/react/skills/react-page/SKILL.md` (passo 1 das duas); `tests/standards.test.js`.
- Dev: Dev Back 3.
- Depende de: T2, já commitada (mesmo arquivo de teste e fontes sincronizadas).
- Reaproveita: o passo 1 da `react-page`, que desde a #172 já manda procurar a solução da plataforma.
- Atende: RN-25, RN-27; CA-33.
- Detalhe: o teste atual da `react-page` recusa `//`, caminho e número de issue, então a frase cita só o nome da regra.
- Teste: conteúdo. Falha primeiro: as duas skills citam a regra com "se estiver instalada" e não citam o comando nem o nome do plugin.
- Gate: `node --test tests/standards.test.js tests/content.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Pronto quando: o gate passa e um commit leva só os três arquivos.
- Modelo: economico.
- Status: feita (commit de8e15b; suíte completa 2489/2489, lint e `--check` passando, conforme relato do Dev Back 3; reviewer-2 aprovou em c0230c4, conforme relato do Dev Back 3).

### T5 [P] Mescla própria do plugin, da origem e do bloqueio

- O quê: acrescentar, atualizar e retirar os três itens conforme a tabela de casos.
- Onde: `bin/ai-sync.js` (`applySettings` e funções novas ao lado de `syncTestFilterHooks`); novo `tests/web-guidance-settings.test.js`.
- Dev: Dev Back 3.
- Depende de: T1.
- Reaproveita: `hookId`, `isPlainObject`, `appliedSettings`, `previousSettings`, `settingsReport` e a retirada de `removeTestFilterHook`.
- Atende: RN-05, RN-06, RN-08 a RN-15, RN-29; CA-05 a CA-15, CA-17 a CA-21, CA-28, CA-34 a CA-37, CA-41.
- Detalhe: o modelo `web-guidance` sai da mescla geral, e a retirada roda mesmo sem outros modelos. Os itens usam o prefixo `webGuidance.` no registro, e um teste prova que outro modelo com chaves sob `permissions` continua sendo aplicado depois da retirada do bloqueio.
- Teste: integração, com catálogo de teste que traz o modelo do Desenho. Falha primeiro: projeto que já tem `permissions.deny` recebe o bloqueio ao lado dos seus. Depois, um teste por célula distinta da tabela, sempre lendo de volta a configuração e o registro, e uma segunda rodada sem mudança. Prova por mutação na checagem de "registrado e igual".
- Gate: `node --test tests/web-guidance-settings.test.js tests/settings.test.js tests/settings-hooks.test.js tests/hooks-test-filter.test.js tests/symlinks.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Pronto quando: toda célula da tabela tem teste, os testes atuais passam sem alteração e um commit leva só os dois arquivos.
- Modelo: padrao.
- Status: feita (commit 476d85a; extra: aff7b59 isola a configuração pessoal nos testes da mescla; 3ae2c8c respeita o nome alternativo das origens, com o teste "com só o nome alternativo das origens o kit grava nele e não cria o outro" falhando antes; depois da mesclagem da `main` em 94c74b7, suíte completa 2508/2508, lint, `--check` e pacote passando, conforme relato do Dev Back 3; commit 7f59a1e, posterior à aprovação do reviewer-2 em c0230c4, avisa sobre a lista de origens ignorada e testa a alternativa em formato inesperado, suíte completa 2514/2514, lint e `--check` passando, conforme relato do Dev Back 3).

### T6 Arquivo de envio desligado e avisos

- O quê: criar o `.mwgrc` quando faltar e mostrar os avisos de instalação, de envio ligado e de plugin desligado no nível da pessoa.
- Onde: `bin/ai-sync.js` (rotina nova depois de `applySettings` e saída final); novo `tests/web-guidance-notices.test.js`.
- Dev: Dev Back 3.
- Depende de: T5.
- Reaproveita: `leavesSyncedRoot`, `LINK_WARNING`, `report.warnings` e o modo como `hooks/test-filter.cjs` acha a pasta pessoal.
- Atende: RN-04, RN-17 a RN-19, RN-28, RN-30; CA-13, CA-24 a CA-27, CA-29, CA-30, CA-38 a CA-40.
- Teste: integração. Falha primeiro: projeto web sem o arquivo passa a tê-lo com o envio desligado. Depois, um teste por linha da tabela do `.mwgrc`, inclusive com `--force`, e os avisos. Os testes que leem a configuração pessoal usam uma pasta temporária em `CLAUDE_CONFIG_DIR` ou `HOME`, passada ao processo pelo próprio teste, porque `h.run` não aceita variáveis; nunca leem a pasta real. Conferir que a configuração pessoal fica igual byte a byte.
- Gate: `node --test tests/web-guidance-notices.test.js tests/web-guidance-settings.test.js tests/symlinks.test.js`, `npm run lint`, `node bin/ai-sync.js --check`.
- Pronto quando: o gate passa e um commit leva só os dois arquivos.
- Modelo: padrao.
- Status: feita (commit a49b4a2; extras: 7371e33 corrige o aviso, que só manda instalar o plugin do kit quando o projeto o liga pela origem do kit, e 150d4a6 dá uma configuração pessoal vazia a todos os testes que sincronizam; d33ed02 trata a falha ao gravar o `.mwgrc` e o arquivo que esconde o de cima, com os testes "falha ao gravar o .mwgrc..." e "em subpasta de um repositório..." falhando antes; 897e24a isola a pasta pessoal nos testes do gancho de filtro; c0230c4 mantém o aviso de risco com o plugin ligado por outra origem, com o teste "com o mesmo plugin ligado por outra origem entram o bloqueio e o arquivo, com o aviso de risco..." falhando antes; depois da mesclagem da `main` em 94c74b7, suíte completa 2508/2508, lint, `--check` e pacote passando, conforme relato do Dev Back 3; commit 7f59a1e, posterior à aprovação do reviewer-2 em c0230c4, dispensa o aviso quando o arquivo de cima só desliga o envio e diz que o envio "pode seguir ligado" na falha ao gravar, suíte completa 2514/2514, lint e `--check` passando, conforme relato do Dev Back 3).

### T7 Ativar nos projetos e conferir de ponta a ponta

- O quê: registrar o modelo `web-guidance` no catálogo e nos perfis, e provar o resultado com o catálogo real.
- Onde: `templates/settings.web-guidance.json`; `catalog.json` (`settings`); `profiles/default.json`; `profiles/frontend.json`; `tests/self-sync.test.js`; novo `tests/web-guidance.test.js`.
- Dev: Dev Back 3.
- Depende de: T2, T4 e T6, já commitadas, e a junção da #242 e da #243.
- Reaproveita: o modelo escrito no Desenho.
- Atende: RN-01 a RN-04, RN-07, RN-08; CA-01 a CA-04, CA-28, CA-34.
- Teste: integração com o catálogo real. Falha primeiro: projeto novo com `react-dom` recebe os itens do CA-01. Cobrir `next`, só `react`, sem telas, os quatro perfis, projeto que já usava o kit, ciclo desligar e religar, ausência de `allow` e `ask`, e o repositório do kit sem nenhum item.
- Gate: `node --test tests/web-guidance.test.js tests/self-sync.test.js tests/content.test.js tests/package-install.test.js`, `npm run lint`, `node bin/ai-sync.js --check`, `npm run sync` sem mudança nos arquivos gerados.
- Pronto quando: o gate de tarefa e o de fase passam, o pacote leva o modelo e a regra, e um commit leva só os arquivos da tarefa.
- Modelo: padrao.
- Status: feita (commit 4cc3146; suíte completa 2489/2489, lint e `--check` passando, conforme relato do Dev Back 3; reviewer-2 aprovou em c0230c4, conforme relato do Dev Back 3).

## Dúvidas

Product-owner: nenhuma.

Do dono do kit: nenhuma em aberto. O usuário aprovou a especificação em 2026-12-24, conforme relato do Dev Back 3, com todas as recomendações de D1 a D12, inclusive o risco de segurança com o plugin declarado por padrão (D9). O agente não usa o comando `legacy-scan`.

Acrescentadas depois da aprovação: RN-29, RN-30 e CA-36 a CA-39, pedidas na revisão e confirmadas pela orchestrator, conforme relato do Dev Back 3. O CA-41 e a dispensa do aviso no CA-39 vieram depois, a pedido da orchestrator, no commit 7f59a1e.

Revisão final: o reviewer-2 aprovou em 7f59a1e, sem achado que bloqueia (2514 testes, lint, `--check` e pacote passando), conforme relato da orchestrator.

Exceção também posterior à aprovação: CA-40, decidida pela orchestrator como a opção mais próxima do que foi aprovado, conforme relato do Dev Back 3. Fecha a divergência entre a RN-28, o CA-29 e o commit 7371e33.

Decisões, cada uma conforme a recomendação:

- **D1. Declarar basta?** A issue pede que o kit "ative" o plugin, mas ele só carrega depois que cada pessoa o instala. Recomendação: aceitar, avisando na saída e no README.
- **D2. Vue, Angular e Svelte ficam de fora?** O kit não tem stack para eles. Recomendação: sim, e abrir outra issue se houver interesse.
- **D3. React Native fica de fora?** Os guias são para navegador. Recomendação: sim. Projeto React Native que também usa `react-dom` (versão web) recebe.
- **D4. Avisar quem desligou o plugin só para si?** A configuração do projeto o religaria. Recomendação: sim, lendo a configuração pessoal sem alterá-la e ensinando a desligar na configuração local do projeto.
- **D5. Fixar a versão do plugin?** Recomendação: não. Não fixa o pacote executado, e fixar pelo código exato da versão exige Claude Code 2.1.324 ou mais novo. Não fixar também não mantém o plugin em dia: a atualização automática vem desligada para terceiros, então ele envelhece na máquina de cada pessoa. Nos dois casos o comando mostra ao agente um aviso para atualizar, que pela RN-26 vira recado ao usuário (ver D12).
- **D6. Registro recriado: exceção à regra da #92?** Lá você decidiu que configuração igual à do kit passa a contar como do kit. Aqui isso faria `--no-web-guidance` apagar algo que a pessoa pôs. Recomendação: abrir a exceção só para estes itens. O custo é que, depois de recriar o registro, a retirada passa a ser manual, com aviso.
- **D7. Projeto que deixa de ser web perde o plugin?** Hoje o kit retira arquivos nesse caso, mas não configurações. Recomendação: retirar o que o kit pôs e está igual, para o plugin não ficar ligado sem a regra que o controla.
- **D8. A regra do kit deve pedir uma versão fixa do pacote no comando?** Recomendação: não nesta entrega. É só instrução, exigiria atualização constante e contraria o comando do plugin.
- **D9. O risco de segurança descrito acima é aceito com o plugin ligado por padrão?** Recomendação: aceitar com as medidas propostas (permissão sempre pedida, envio desligado e opção de desligar).
- **D10. Projeto com o plugin desligado recebe o bloqueio e o arquivo de envio desligado?** Pela RN-09, não recebe nada. O efeito é que quem liga o plugin só para si nesse projeto fica com a skill de extensões liberada e o envio ligado. Recomendação: manter a RN-09, porque o projeto recusou o plugin e não deve receber arquivos dele.
- **D11. Guardar a escolha das opções em projeto sem telas?** Recomendação: sim, como já faz `--format`, para valer se o projeto ganhar telas depois.
- **D12. Ligar a atualização automática na origem que o kit declara?** A favor: as instruções do plugin ficam atuais (os guias já vêm do pacote mais recente) e o aviso de atualização aparece menos. Contra: texto novo de terceiros entraria nas instruções do agente sozinho, sem ninguém ver. Recomendação: não; cada pessoa atualiza quando quiser.
