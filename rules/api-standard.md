---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
---

# Padrão de API

Esta regra vale para o código de servidor (API) e pode ser ignorada em arquivos de frontend. A biblioteca ou o recurso do framework que cumpre cada item é escolha do projeto; o comportamento é obrigatório.

## Configuração

- Obrigatório: a configuração é lida de um único lugar (variáveis de ambiente em uma camada de configuração) e validada na subida. Código de negócio não lê o ambiente direto.
- Obrigatório: variável faltando ou inválida impede a aplicação de subir. A mensagem diz a regra violada e a variável, nunca o valor recebido.
- Como testar: suba a configuração sem uma variável obrigatória e com um valor inválido, e confira a falha e que a mensagem não traz o valor.

## Validação de entrada

- Obrigatório: validação global de corpo, parâmetros e consulta, aplicada a toda rota sem depender de cada controller.
- Obrigatório: campo não descrito é recusado, o tipo é convertido (texto da consulta vira número ou booleano) e as mensagens são em português.
- Como testar: envie campo extra, tipo errado e valor ausente, e confira o erro 400 com a lista de campos.

## Formato de erro

- Obrigatório: um único formato para todo erro: código HTTP, mensagem em texto (sempre texto, nunca lista), caminho da requisição e, na validação, a lista de campos com o motivo.
- Obrigatório: o mesmo formato vale para rota inexistente e para erro de leitura do corpo (JSON inválido, corpo grande demais).
- Obrigatório: erro inesperado responde com mensagem fixa. Resposta 5xx nunca traz detalhe interno, nome de tabela ou pilha; a pilha só vai para o log.
- Como testar: provoque um erro de validação, uma rota inexistente, um JSON quebrado e uma falha interna, e confira o mesmo formato e a mensagem fixa no 5xx.

## Prefixo e versão das rotas

- Obrigatório: toda rota de negócio fica sob um prefixo com a versão (por exemplo, `/api/v1`). Saúde e documentação ficam fora do prefixo.
- Obrigatório: rota inexistente, dentro ou fora do prefixo, responde 404 no formato único de erro.
- Escolha do projeto: o texto do prefixo e a forma de versionar (caminho, cabeçalho).
- Como testar: confira que a rota responde sob o prefixo e não fora dele, que a saúde responde sem prefixo e que o 404 segue o formato.

## Documentação interativa

- Obrigatório: a documentação é gerada a partir do código (DTOs e anotações), não escrita à mão separada.
- Obrigatório: as respostas de erro padrão são descritas por um único recurso reaproveitável, aplicado às rotas, em vez de repetidas em cada uma.
- Obrigatório: a página fica desligada por padrão em produção, e ligada ou desligada por configuração. Desligada, ela e o arquivo da especificação respondem 404.
- Obrigatório: se a política de conteúdo dos cabeçalhos de segurança bloqueia a página, ela é relaxada só nas rotas da documentação, nunca no resto.
- Escolha do projeto: a ferramenta de documentação e o endereço da página.
- Como testar: confira a página ligada e desligada por configuração e que as demais rotas mantêm a política de conteúdo original.
