---
paths:
  - "package.json"
  - "composer.json"
---

# Padrão de proteção contra publicação acidental

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `security-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- Enquanto o pacote não estiver pronto para publicar, ele é marcado de forma que a publicação seja recusada. No npm é `"private": true` no `package.json`: o npm recusa publicar.
- No Composer não há marca que recuse a publicação: não registre o pacote no registro público nem crie etiqueta de versão.
- A marca só sai por decisão explícita do dono do pacote, no mesmo pull request que prepara a primeira versão. Um agente nunca a tira por conta própria para fazer um comando passar.
- Com a marca ligada, o `ai-sync` não descobre que o repositório é um pacote publicado: informe o tipo à mão, com `--type package`.

**Cuidados**
- O ensaio `npm publish --dry-run` pode terminar sem erro mesmo com o pacote marcado: não o use como prova da proteção.
- Em repositório com vários pacotes, cada pacote que não está pronto leva a própria marca.

**Escolha do projeto**
- Onde registrar o que falta para o pacote ficar pronto e tirar a marca.

**Como testar**
- Um teste confere que o pacote que ainda não está pronto tem a marca, e é retirado pelo mesmo pull request que a tira.
