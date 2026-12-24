---
name: database-domain
description: Cria um domínio completo com acesso a banco, do contrato à documentação, com teste primeiro e acesso falso e real. Use quando o usuário pedir um recurso, módulo ou endpoint que grava ou lê dados no banco.
---

# Domínio com banco

Entrega: o domínio com contrato de acesso, implementação falsa e real, testes de contrato e de acesso, regra de negócio, rotas e documentação.

Se o projeto já tem uma convenção própria, ela vence esta skill.

## Antes de começar

Leia em `.claude/rules/`: `database-access-standard`, `query-standard`, `concurrency-standard`, `api-standard`, `api-contract-standard` e `testing-standard`. Olhe um domínio que já existe e siga a estrutura dele. Confirme a regra de negócio e quem pode fazer cada operação.

Em cada passo que leva a código, escreva o teste primeiro e veja-o falhar antes de implementar.

## Passos

1. **Contrato.** Defina as operações, entradas, saídas e erros das rotas e o contrato abstrato de acesso a dados. Se o esquema muda, use a skill `schema-migration` antes de seguir.
2. **Testes de contrato.** Escreva a mesma bateria para rodar contra qualquer implementação: não encontrado, ordem com desempate, limite, deslocamento ou cursor, nulos, conflito e filtro por dono.
3. **Acesso falso.** Implemente em memória até a bateria passar.
4. **Acesso real.** Rode a mesma bateria contra a falsa e contra a real, esta em banco descartável criado pelas migrações. Portas e containers seguem `.claude/rules/git-standard.md`.
5. **Regra de negócio.** Teste com o acesso falso, incluindo a mesma ação repetida e ao mesmo tempo e a mudança de estado proibida.
6. **Módulo e rotas.** Ligue contrato, implementação e rotas, devolvendo só os campos do tipo de saída. Em NestJS, siga nesta etapa a skill `nestjs-module`, se instalada.
7. **Testes de acesso.** Para cada rota: sem login, sem permissão e com login de outro dono, lendo de volta em toda escrita.
8. **Documentação.** Descreva as rotas na documentação gerada a partir do código e registre o que a regra pede na entrega, como o índice novo e a consulta que o justifica.

## Relatório

- O que foi criado e a ordem de publicação, se houver migração.
- Testes rodados, incluindo os de acesso, ou por que não se aplicam.
- O que ficou sem confirmar da regra de negócio.
