---
name: container-setup
description: Prepara a imagem de container, a etapa de migração e o ambiente local com banco, com a prova antes e o container rodando. Use quando o usuário pedir ou a tarefa exigir criar ou mudar Dockerfile, Compose ou ambiente local.
---

# Containers e ambiente local

Entrega: a imagem da aplicação, a etapa de migração e o ambiente local com banco que sobe com um comando, com a prova do que foi rodado e do que não foi.

Se o projeto já tem uma convenção própria, ela vence esta skill.

## Passos

1. **Leia as regras** `.claude/rules/container-standard.md` e `.claude/rules/git-standard.md` (portas, Compose e limpeza). Veja o que o projeto já tem de imagem, Compose, CI, variáveis de ambiente, rota de saúde e tratamento do sinal de desligamento.
2. **Escreva primeiro a prova** e veja-a falhar: os comandos que sobem o ambiente do zero e conferem cada item do passo 7, com o resultado esperado de cada um. Antes de mudar algo, rode-os contra o que existe e guarde as falhas.
3. **Ajuste a aplicação**, se faltar saúde ou desligamento, começando pelo teste do comportamento.
4. **Monte a imagem** da aplicação como manda a regra.
5. **Monte a etapa de migração**, separada da aplicação.
6. **Monte o ambiente local** para um comando subir banco, migração e aplicação, com as variáveis vindas do arquivo de ambiente e sem segredo versionado.
7. **Prove com o container rodando**, com projeto e portas só seus:
   - o ambiente sobe do zero e a migração termina com sucesso;
   - a saúde passa e, se a rota de saúde não consulta o banco, uma requisição que consulta;
   - o processo principal é a aplicação e roda sem privilégios;
   - o desligamento termina dentro do prazo, sem ser morto à força, com o sinal de parada da imagem (`STOPSIGNAL`; no PHP-FPM, por exemplo, a parada graciosa é com SIGQUIT);
   - o tamanho da imagem foi medido, com antes e depois.
8. **Leve a prova ao CI**, se o projeto tiver CI.
9. **Limpe** o que subiu, só o que você criou.

## Relatório

- Cada item do passo 7 com o comando rodado e o resultado.
- O que não pôde ser rodado, como não verificado e com o motivo. Sem Docker disponível, nada é dado como provado.
- Decisões que o dono do projeto precisa conhecer, como porta, volume e imagem de base.
