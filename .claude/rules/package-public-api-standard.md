---
paths:
  - "package.json"
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.mts"
  - "**/*.cts"
  - "**/*.js"
  - "**/*.jsx"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.vue"
  - "**/*.php"
---

# Padrão de interface pública de pacote

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `code-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- O pacote declara explicitamente o que exporta: no npm, no campo `exports` do `package.json` (comandos, em `bin`); no Composer, a documentação lista as classes e funções públicas.
- O que não está declarado é interno e pode mudar sem aviso. Não peça ao consumidor que importe arquivo interno.
- Ao mudar o que é exportado, abra e siga o `package-versioning-standard`: ele não é carregado em mudança só de código.
- Mude sem quebrar quando der: acrescente em vez de trocar, deixe parâmetro novo opcional e mantenha o nome antigo apontando para o novo.
- Antes de remover algo, marque-o como obsoleto e avise quem usa, dizendo o que usar no lugar e a partir de que versão.
- O aviso sai em pelo menos uma versão de novidade compatível antes da versão que remove, e a remoção só acontece em versão que quebra.

**Escolha do projeto**
- Um ou vários pontos de entrada, e quanto tempo além do mínimo o aviso fica.

**O aviso**
- Ele aparece no histórico de mudanças e onde o consumidor o veja ao usar: aviso em execução ou o recurso da linguagem que o editor mostra.
- Prefira o que não é comentário. Marca que a ferramenta só lê dentro de comentário segue a exceção do `code-standard`.
- O comando `npm deprecate` marca o pacote ou versões inteiras, e não uma função.

**Como testar**
- Um teste importa o pacote pelo nome e confere os pontos de entrada e o que cada um exporta.
- O nome obsoleto continua funcionando, com teste, até ser removido.
