---
paths:
  - "package.json"
  - "composer.json"
  - "CHANGELOG.md"
  - ".changeset/**"
---

# Padrão de versionamento de pacote

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `commit-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Mudança que quebra quem usa**
- Remover ou renomear algo exportado, ou mudar assinatura, tipo, retorno ou comportamento com que alguém podia contar.
- Mudar o nome, o formato ou o valor padrão de opção, comando ou arquivo que o consumidor usa.
- Deixar de aceitar uma versão de dependência de pares, da linguagem ou do ambiente, ou deixar de entregar um formato.
- Passar a restringir o que pode ser importado, como acrescentar `exports` a um pacote que não tinha.

**Obrigatório: quando subir cada número da versão**
- A versão é `MAIOR.MENOR.CORREÇÃO`.
- Mudança que quebra quem usa sobe o número MAIOR.
- Novidade compatível sobe o número MENOR, e marcar algo como obsoleto também.
- Correção compatível sobe o número de CORREÇÃO.
- Antes da 1.0.0 o versionamento semântico não garante compatibilidade. Mesmo assim, deixe o MAIOR em zero, suba o MENOR no que quebra e a CORREÇÃO no restante: no npm, a faixa com `^` não traz sozinha um MENOR novo nessa fase.
- Versão publicada não é trocada: para consertar, publique outra.

**Obrigatório: histórico de mudanças**
- Toda versão publicada tem uma entrada no histórico de mudanças, dizendo o que muda para quem usa; a que quebra diz como se adaptar.
- Quando o projeto já tem uma ferramenta de notas de versão, ela vence a escrita à mão: siga o formato dela e não edite à mão o que ela gera.

**No Composer**
- A versão vem da etiqueta do git: não escreva `version` no `composer.json` e não mova uma etiqueta já publicada.

**Escolha do projeto**
- A ferramenta de notas, o arquivo do histórico e quando juntar mudanças em uma versão.

**Como testar**
- A automação recusa o pull request que muda o que é publicado sem nota de versão.
