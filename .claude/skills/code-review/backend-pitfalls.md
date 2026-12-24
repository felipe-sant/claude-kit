# Armadilhas comuns de backend

Confira só o que a mudança toca.

- Dono do registro vindo do cliente (no corpo, na URL ou no cabeçalho), em vez de vir de quem está autenticado.
- Registro buscado só pelo identificador, sem conferir se é de quem pediu.
- Campo validado que ninguém usa, ou campo usado que ninguém valida.
- Proteção escrita ou configurada, mas nunca ligada (guard, middleware, limite de requisições, validação).
- Falha de outro serviço ignorada, sem tempo limite ou tratada como sucesso.
- Conferir e depois gravar sem transação nem restrição única: duas pessoas ao mesmo tempo passam.
- Várias gravações que deveriam valer juntas, sem transação.
- Listagem sem limite de itens.
- Segredo ou dado pessoal em log ou em mensagem de erro.
- Migração que quebra dados já gravados ou a versão anterior ainda no ar.
