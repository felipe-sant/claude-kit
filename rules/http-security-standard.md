---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
---

# Padrão de segurança HTTP

Esta regra vale para o código de servidor (API) e pode ser ignorada em arquivos de frontend. Os itens são obrigatórios; a biblioteca que cumpre cada um é escolha do projeto. Complementa o `security-standard`.

## Cabeçalhos de segurança

- Toda resposta leva os cabeçalhos de segurança do conjunto padrão da biblioteca escolhida (política de conteúdo, `X-Content-Type-Options`, `Strict-Transport-Security`, remoção de `X-Powered-By`), inclusive resposta de erro, 404 e resposta de pré-requisição.
- A política de conteúdo só é relaxada em rotas que precisam, como a página de documentação, nunca no resto.
- Como testar: confira os cabeçalhos em uma resposta de sucesso, em um erro de validação, em um 404 e em um 500, usando para o 500 uma das rotas só de teste do `testing-standard`.

## CORS

- As origens liberadas vêm de uma lista na configuração (separada por vírgula, por exemplo). Sem a variável, nenhuma origem é liberada.
- Curinga (`*`) nunca é aceito, nem em desenvolvimento. Cada item da lista é validado como uma origem (esquema, host e porta, sem caminho), e a configuração inválida impede a subida.
- A lista é comparada por igualdade exata com o cabeçalho `Origin`. Credenciais só são liberadas por decisão explícita do projeto.
- Como testar: com a lista configurada, confira que uma origem da lista recebe os cabeçalhos de CORS e uma origem fora dela não recebe. Sem a variável, nenhuma recebe. Suba a configuração com curinga e com item inválido e confira a recusa.
