---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
---

# Padrão de contrato REST

Esta regra vale para o código de servidor (API) e pode ser ignorada em arquivos de frontend. Os itens são obrigatórios; só a forma de implementar é escolha do projeto.

## Recursos e respostas

- Endereço nomeia um recurso, no plural e sem verbo (`/orders/{id}`), nunca uma ação (`/getOrder`).
- O método diz a operação: `GET` lê sem efeito, `POST` cria, `PUT` ou `PATCH` altera, `DELETE` apaga.
- O código diz o resultado: `200` leitura ou alteração com corpo, `201` criado, `204` sem corpo, `400` entrada inválida, `404` não encontrado, `409` conflito.
- Ação que não é criar, ler, alterar nem apagar (aprovar, cancelar, reenviar) é um sub-recurso com `POST` (`/orders/{id}/cancel`) ou uma mudança de estado em `PATCH`. O projeto escolhe uma das duas formas e usa sempre a mesma.
- Como testar: confira método e código de cada rota nova, incluindo o erro mais comum de cada uma.

## Listagem

- Toda listagem é paginada desde a primeira versão, com tamanho padrão e tamanho máximo definidos. Pedir mais que o máximo é erro de entrada ou é cortado no máximo, conforme o projeto decidir e documentar.
- A ordem é estável (com desempate por identificador), para a página não repetir nem pular registro.
- Escolha do projeto: paginação por deslocamento ou por cursor.
- Como testar: confira o tamanho padrão, o máximo, a página vazia e que duas páginas seguidas não repetem registro.

## Repetição segura

- Ação que o cliente pode repetir (reenvio por falha de rede, duplo clique) não duplica o resultado: `PUT`, `DELETE` e `GET` são idempotentes por natureza, e a criação por `POST` e as ações usam uma chave de idempotência ou uma restrição de unicidade.
- Como testar: envie a mesma requisição duas vezes e confira que existe um só registro e que a segunda resposta é coerente com a primeira.

## Compatibilidade

- Rota ou campo já publicado não é renomeado nem removido sem plano. O plano diz o que é mantido durante a transição, até quando e a ordem de publicação (primeiro o servidor aceita o novo e o antigo, depois os clientes migram, só então o antigo sai).
- Campo novo é opcional na entrada e nunca muda o sentido do que já existia. Mudança que quebra o contrato vai para uma nova versão do prefixo.

## Identificador inválido

- Identificador fora do formato esperado (texto onde se espera número ou UUID) responde erro do cliente (`400`, ou `404` se o projeto decidir assim), nunca erro do servidor.
- Como testar: peça um recurso com identificador mal formado, vazio e grande demais, e confira que nenhum devolve 5xx.
