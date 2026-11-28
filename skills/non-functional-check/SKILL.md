---
name: non-functional-check
description: Confere se a entrega cumpre os requisitos não funcionais do projeto (desempenho, acessibilidade, compatibilidade, segurança) e devolve um relatório do que passou, do que falhou e do que não deu para verificar. Use quando o usuário pedir para conferir requisitos não funcionais ou ao validar ou revisar uma entrega.
---

# Requisitos não funcionais

Entrega: um relatório por requisito. Esta skill só lê e confere: quem corrige é quem escreveu. Não escreva comentários no código.

## Passos

1. Procure os requisitos não funcionais do projeto: a especificação em `.specs/<branch>.md`, a issue ligada, o `README.md`, a documentação e a memória do time. Se não achar nenhum, diga isso e confira só o básico das categorias abaixo.
2. Liste os requisitos encontrados, um por um, cada um com a fonte. Não invente requisito nem número que o projeto não definiu.
3. Descubra a mudança (`git diff <base>...HEAD`, `gh pr diff <número>` ou os arquivos indicados) e confira cada requisito contra ela.
4. Use o que o projeto já tem para medir (testes, lint, auditorias, ferramentas de build). Rode só o que já está instalado.
5. Para o que depende de ver a tela, de um aparelho ou de um ambiente que você não tem, marque como não verificado e diga o que falta.

## Categorias para conferir

- **Desempenho**: tempo de resposta, tamanho do pacote, consultas repetidas ou sem limite, trabalho pesado em caminho frequente.
- **Acessibilidade**: nomes para leitores de tela, uso por teclado, contraste e foco, seguindo o `accessibility-standard` e a skill `accessibility-audit`, se estiverem instalados.
- **Compatibilidade**: navegadores, sistemas, versões da linguagem e dispositivos que o projeto declara suportar.
- **Segurança**: o `security-standard` do projeto, em entrada, acesso, segredos e dependências.

## Formato da resposta

Para cada requisito: a fonte, o que foi conferido, o resultado (**passou**, **falhou** ou **não verificado**) e a evidência. Em falha, diga como reproduzir e o que mudaria. Em não verificado, diga o motivo e o que seria preciso.

Termine com o resumo: quantos passaram, quantos falharam e quantos não deu para verificar, e a lista do que falhou. Escreva em linguagem simples, como manda o `pull-request-standard`.
