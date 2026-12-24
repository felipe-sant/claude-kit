---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
  - "**/*.sql"
---

# Padrão de consultas ao banco

Vale para toda consulta de projeto de backend com banco relacional. Se o projeto já tem uma convenção para algo abaixo, siga a do projeto.

**Desempenho previsível**
- Coluna usada em filtro, junção ou chave estrangeira tem índice. Índice novo só entra com a consulta que o justifica, citada na entrega, porque cada índice custa na escrita.
- Nada de uma consulta por item dentro de repetição (N+1): busque em lote, com junção ou com uma consulta por lista de identificadores.
- Conexões são reaproveitadas por um grupo de conexões e nunca abertas uma por requisição.
- Transação é curta e só contém leitura e gravação do banco: sem chamada a serviço externo, envio de aviso nem espera de resposta dentro dela.

**Listagens**
- Toda listagem é paginada, com tamanho padrão e máximo, e recusa valor fora dos limites.
- A ordem desempata por um valor único (por exemplo, a data e depois o identificador). Sem desempate, registros se repetem ou somem entre páginas.
- Em tabela que cresce muito, pagine por cursor (último valor visto), não por deslocamento, que fica mais lento a cada página.
- Resultado cortado por limite nunca é apresentado como se fosse completo: a resposta diz que há mais, ou traz o total quando ele é barato.

**Dados de outras pessoas**
- Todo dado que pertence a alguém é filtrado pelo dono em toda consulta, inclusive em totais, contagens, buscas, exportações e relatórios. O filtro vem da pessoa autenticada, ou de um parâmetro conferido pela autorização.
- Exclusão lógica é respeitada em todos os caminhos de leitura: listas, buscas, totais, junções e exportações. Prefira um ponto único (escopo ou visão) a repetir a condição.

**Busca por texto**
- A busca trata acento, maiúsculas e minúsculas e espaços nas pontas, do jeito que a pessoa espera.
- Caracteres curinga digitados pela pessoa (`%`, `_` e os equivalentes da ferramenta) são escapados e valem como texto comum.
- Consulta sempre parametrizada, como manda o `security-standard`.
