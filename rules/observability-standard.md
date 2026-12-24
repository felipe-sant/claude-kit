---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
---

# Padrão de observabilidade

Esta regra vale para o código de servidor (API) e pode ser ignorada em arquivos de frontend. Os itens são obrigatórios; a biblioteca de log é escolha do projeto. O que não se registra em log em geral está no `security-standard`.

## Log de requisição

- Formato JSON, uma linha por requisição, com só quatro campos: método, caminho sem a parte da consulta (o que vem depois do `?`), código de resposta e tempo em milissegundos.
- Nunca vai para o log: corpo da requisição ou da resposta, cabeçalhos (`Authorization`, `Cookie`), a consulta da URL (pode levar token), senhas, tokens, documentos e outros dados pessoais.
- O log de requisição é registrado antes do CORS, para registrar também a pré-requisição (`OPTIONS`).
- Como testar: faça uma requisição com corpo, cabeçalho de autorização e consulta com token, e confira que a linha tem só os quatro campos e nenhum desses valores.

## Nível de log

- O nível vem da configuração, com valor padrão definido e valor inválido recusado na subida. Nível mais baixo inclui os mais altos.
- Resposta 4xx é registrada em nível de aviso e 5xx em nível de erro; o resto, em nível informativo.
- Erro inesperado registra a pilha no log, e só lá, nunca na resposta.
- Como testar: com um nível mais alto configurado, confira que o log informativo some e o erro continua. Provoque um 404 e um 500 e confira o nível de cada linha; o 500 vem de uma das rotas só de teste do `testing-standard`.

## Desligamento ordenado

- Ao receber o sinal de desligamento, a aplicação para de aceitar novas conexões, espera as requisições em andamento terminarem e fecha as conexões abertas (banco, filas).
- O tempo máximo de espera vem da configuração, com valor padrão. Passado o prazo, a saída é forçada com código de erro.
- Como testar: dentro do teste, simule o desligamento com uma requisição lenta em andamento e confira que ela termina e que uma nova conexão é recusada. Simule o prazo estourado e confira a saída forçada. A requisição lenta também vem de uma rota só de teste do `testing-standard`.
- O sinal real do sistema (`SIGTERM`) não entra na suíte automática: quem valida confere à mão, subindo a aplicação e enviando o sinal.
