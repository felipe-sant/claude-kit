---
name: code-review
description: Revisa uma mudança (branch, PR ou arquivos) e entrega os achados por gravidade, sem alterar o código. Use quando o usuário pedir revisão, review ou para conferir uma mudança antes do merge.
---

# Revisão de código

Entrega: o nível usado, uma lista de achados classificados, os cenários de teste sugeridos e o veredito. Esta skill só lê: quem corrige é quem escreveu.

## Nível de profundidade

Escolha pelo risco do que mudou, nunca por quem fez. Se a mudança mistura níveis, vale o mais alto.

| Nível | Quando | O que fazer |
| --- | --- | --- |
| leve | Só texto que não muda comportamento, documentação, testes ou estilo | Passos abaixo, sem a passada de cenários |
| padrão | O restante | Passos abaixo e a passada de cenários |
| profunda | Mexe em acesso (login, permissão, dono do registro), dinheiro, migração ou dados, ou na esteira (CI, entrega, publicação) | O do padrão, mais quem chama o que mudou e como desfazer a mudança se der errado |

O nível não dispensa o lint, os testes nem as checagens do projeto.

## Passos

1. Siga o padrão em `.claude/rules/review-standard.md`, se existir, e os demais padrões do projeto.
2. Descubra a mudança: `git diff <base>...HEAD` para uma branch, `gh pr diff <número>` para um PR, ou os arquivos que o usuário indicar. Escolha o nível.
3. Se existir uma especificação em `.specs/<branch>.md` ou uma issue ligada, leia as regras e os critérios de aceite. Confira se a mudança cumpre cada um.
4. Leia os testes: provam o comportamento pedido, incluindo erros e limites? Teste alterado só para passar é achado que bloqueia.
5. Procure bugs, caminhos sem tratamento, falhas de segurança, efeito em outras partes e desvio dos padrões (código, testes, segurança, commits). Em correção de bug, confira se a causa foi corrigida, e não só o sintoma.
6. Em pacote publicado (alguma regra `package-*-standard` instalada em `.claude/rules/`), confira a mudança contra as regras de pacote instaladas: conteúdo publicado, dependências, proteção contra publicação acidental, versionamento, interface pública, tipos e formato de entrega, arquivos de terceiros e publicação. Bloqueiam: mudança que quebra quem usa sem subir o número certo da versão (com ferramenta de notas, sem a nota do tipo certo) ou sem aviso de obsoleto, ferramenta de desenvolvimento como dependência do consumidor, arquivo de terceiro sem licença, configuração interna ou segredo indo para o pacote e segredo de publicação no repositório; o resto segue a gravidade do achado. Sem essas regras, não as exija nem bloqueie por elas.
7. No nível padrão ou profundo, faça a passada de cenários.
8. Rode o lint e os testes do projeto e registre o resultado.

## Passada de cenários

Pergunte o que uma pessoa real, uma pessoa mal-intencionada ou o ambiente fariam que o autor não imaginou. Liste as entradas que a mudança toca (rotas, telas, comandos, mensagens, tarefas agendadas) e, para cada uma, teste os cenários que fazem sentido:

- valores no limite, vazios ou grandes demais;
- quem não deveria agir;
- ações repetidas ou fora de ordem;
- duas pessoas ao mesmo tempo;
- registro pai apagado;
- fuso horário e fim de mês;
- muito volume;
- falha no meio do caminho;
- compatibilidade com dados e clientes antigos.

Em mudança de backend, leia também `backend-pitfalls.md`, na pasta desta skill. Em outra mudança, não o leia.

- Só vira **achado** o que o código demonstra tratar mal.
- O que talvez funcione, mas não tem teste, vira **cenário de teste sugerido**, fora dos achados. Cada um cita a entidade ou a rota real da mudança. Liste no máximo 5, os de maior impacto.
- Falta de teste de uma regra ou critério pedido não é sugestão: é achado que bloqueia.

## Verificação dos achados

Achado que bloqueia só é reportado como confirmado depois que outro agente, sem o contexto desta revisão, tenta provar que ele está errado, sem alterar nada além de uma prova temporária em uma worktree descartável dele. Esse agente recebe os achados e o código, nunca o raciocínio do revisor. O achado só é descartado se ele apontar o trecho do código, ou rodar algo, que mostre que o problema não acontece. Na dúvida, o achado fica.

- No time (`/team-setup`), quem chama esse agente é a orchestrator: o `reviewer` devolve os achados a ela.
- Sem time, a sessão que roda esta skill chama um agente novo, passando só a mudança e os achados, sem as suas conclusões sobre eles.
- Se não der para chamar outro agente, marque os achados como não verificados.

O relatório diz quantos achados foram descartados (no time, quem informa é a orchestrator).

## Rodadas seguintes

- Olhe só o que mudou desde a rodada anterior e se os achados abertos foram resolvidos. Não repita o que já foi dito: cite o achado aberto em uma linha.
- Achado derrubado só volta com prova nova, e a contestação conta como uma rodada.
- Falha grave de segurança é reportada sempre, mesmo fora do que mudou ou já passada a última rodada.
- Se continuam surgindo problemas novos a cada rodada, diga que o desenho precisa ser revisto.

## Formato da resposta

1. **Nível usado** e o motivo, em uma linha.
2. **Achados**: para cada um, **bloqueia** ou **sugestão**, arquivo e linha, o problema e o que mudaria. Problema do mesmo tipo em vários lugares vira um só achado, com todas as ocorrências. No máximo 5 sugestões menores.
3. **Cenários de teste sugeridos**, em parte separada.
4. **Veredito**:
    - **Aprovado**: sem achado que bloqueia.
    - **Mudanças necessárias**: lista dos que bloqueiam.

Se um problema se repete em várias revisões, proponha uma regra ou uma checagem automática.

Escreva os comentários como manda o `pull-request-standard` (`.claude/rules/pull-request-standard.md`). Não aprove com achado que bloqueia em aberto; o derrubado na verificação não está em aberto.
