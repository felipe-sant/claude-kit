---
name: schema-migration
description: Cria, confere e aplica uma migração de banco em etapas, com teste primeiro e conferência no próprio banco. Use quando o usuário pedir ou a tarefa exigir mudar tabela, coluna, índice ou restrição.
---

# Migração de banco

Entrega: a migração versionada, provada em banco descartável, com a etapa da mudança, a ordem de publicação e como desfazer.

Se o projeto já tem uma convenção própria, ela vence esta skill.

## Passos

1. **Leia as regras** `.claude/rules/schema-migration-standard.md` e `.claude/rules/database-access-standard.md`. Veja no projeto os comandos que geram e aplicam migração e como os testes criam o banco.
2. **Identifique a etapa** da mudança: acrescenta, migra o uso ou remove. Procure no código publicado quem usa o que vai mudar. Se o pedido junta etapas em uma entrega, separe e avise antes de continuar.
3. **Suba o banco descartável** com porta, nome e limpeza próprios, como manda `.claude/rules/git-standard.md`. Antes de gravar, confirme que o banco naquela porta é o que você subiu.
4. **Escreva primeiro o teste** que precisa do esquema novo, rodando nesse banco, criado pelas migrações do projeto, e veja-o falhar pelo motivo certo.
5. **Gere ou escreva a migração**, a partir do comando do projeto, e leia o que ficou, linha a linha. Tire o que o modelo não pediu e ajuste o que travaria uma tabela grande.
6. **Separe o preenchimento de dados**, se houver, e rode-o duas vezes no banco descartável: a segunda não pode mudar nada.
7. **Aplique** no banco descartável do zero e também sobre um banco no estado anterior, com dados de exemplo. Rode o teste do passo 4 e a suíte.
8. **Confira no banco** que a coluna, o índice ou a restrição existe e está válido, consultando o catálogo do próprio banco.
9. **Prove como desfazer** no banco descartável. Quando não der, diga que não dá e o que se perde, antes de qualquer aplicação.

## Ambiente real

Nunca aplique em ambiente real sem pedido explícito. Com o pedido, confirme qual é o ambiente, se há cópia de segurança e a ordem de publicação, aplique e repita o passo 8.

## Relatório

- Etapa da mudança e o que fica para a próxima entrega.
- Ordem de publicação: migração antes ou depois do código.
- Como desfazer, ou por que não dá.
- O que foi conferido no banco e o que não pôde ser rodado.
