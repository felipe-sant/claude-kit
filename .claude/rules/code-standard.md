# Padrão de código

Vale para todo código escrito neste projeto. Se o projeto já tem uma convenção própria (formatador, linter, nomes), ela vence este padrão.

- **Nunca escreva comentários no código** (nem de linha, nem de bloco, nem de documentação). Deixe os que já existem como estão. Quando algo pede explicação, renomeie ou extraia uma função em vez de comentar.
- Comentário que o compilador, o linter ou outra ferramenta interpreta (diretiva de supressão de erro, por exemplo) também conta como comentário e é proibido. Só é permitido quando a ferramenta não tem outro jeito: antes, tente a alternativa (em teste de tipo, uma asserção de tipo; na configuração, o ajuste da ferramenta só para os arquivos afetados). Quando usar, deixe a diretiva no menor escopo possível e registre o motivo no relatório da tarefa ou na especificação, para a revisão conferir, e leve-o à descrição do pull request.
- Dê nomes que dizem o que a coisa é ou faz. Sem abreviações obscuras e sem nomes genéricos como `data`, `item` e `temp`.
- Funções curtas, com uma responsabilidade. Se precisa de "e" para descrever, divida.
- Sem código morto, sem código comentado e sem `console.log` ou prints de depuração esquecidos.
- Sem números e textos soltos que carregam regra: dê um nome a eles.
- Trate erro na borda do sistema (entrada do usuário, rede, banco, arquivo). Dentro do sistema, confie nas garantias já dadas e não escreva defesas para o que não pode acontecer.
- Use o formatador do projeto e não misture mudança de formatação com mudança de comportamento.
- Não adicione dependência nova se a plataforma ou o que já está instalado resolve.
- Faça só o que a tarefa pede: sem refatoração ou melhoria no caminho que ninguém pediu.
