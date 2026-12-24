---
name: log-error-review
description: Revisa o que a API escreve em log e devolve em erro, provando por teste que nada sensível aparece. Use quando o usuário pedir para revisar logs ou respostas de erro, ou quando houver suspeita de vazamento.
---

# Revisão de logs e respostas de erro

Entrega: os testes com valores marcados e o relatório do que vaza, onde e como corrigir.

Se o projeto já tem uma convenção própria, ela vence esta skill.

## O que nunca pode aparecer

Em log nem em resposta de erro: senha, token e chave, cabeçalho `Authorization` e `Cookie`, documento e outro dado pessoal, corpo da requisição ou da resposta, consulta da URL, endereço do banco ou parte dele e valor de variável de ambiente.

Só em resposta de erro: pilha, nome de tabela, consulta ao banco e mensagem interna.

## Passos

1. **Leia as regras** em `.claude/rules/`: `observability-standard`, `api-standard`, `database-access-standard` e `security-standard`.
2. **Mapeie as saídas**: log de requisição, log de erro, chamadas de registro espalhadas no código, tratamento de erro e o que vai para serviço externo de monitoramento.
3. **Escreva primeiro o teste** de cada item da lista e veja-o falhar quando houver vazamento. Envie valores marcados, únicos e fáceis de procurar, em corpo, cabeçalho, consulta e configuração, e capture toda a saída de log e a resposta.
4. **Cubra os três casos**: sucesso, erro do cliente (validação, rota inexistente, conflito) e erro inesperado (falha do banco simulada, em rota só de teste).
5. **Prove o teste que passou de primeira**: faça o valor marcado vazar de propósito, veja o teste falhar e desfaça só a sua alteração, como manda o `testing-standard`.
6. **Confira a pilha**: no erro inesperado ela está no log e não está na resposta.
7. **Relate.** Não corrija o código de produção: corrija só se quem chamou pedir. O teste que falha por um vazamento é entregue sem commit, para a suíte versionada não ficar quebrada.

## Relatório

- Cada vazamento com o local, o caso que o provoca e a correção sugerida, sem repetir valor real.
- Itens conferidos sem achado e o que não pôde ser testado.
- Vazamento de segredo real: avise na hora, porque ele precisa ser trocado.
