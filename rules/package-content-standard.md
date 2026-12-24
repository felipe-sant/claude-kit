---
paths:
  - "package.json"
  - ".npmignore"
  - "composer.json"
  - ".gitattributes"
---

# Padrão de conteúdo publicado

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `security-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- O que é publicado está declarado em uma lista de inclusão, nunca de exclusão. No npm é o campo `files`. O Composer não tem essa lista: no `.gitattributes`, marque com `export-ignore` tudo o que está na raiz e reinclua, um a um, o que vai.
- Nenhuma configuração interna de desenvolvimento vai no pacote: testes e seus dados, ajustes de lint, formatador e build, automações de CI, arquivos de agentes (como `.claude` e `CLAUDE.md`), arquivos de ambiente e chaves. Só entra quando é o próprio produto do pacote, listado de propósito.
- Uma pasta listada leva tudo o que há dentro dela: liste o mais específico que der.
- Antes de publicar, confira a lista do que vai no pacote, arquivo por arquivo. No npm, `npm pack --dry-run`. No Composer, gere o arquivo do pacote com `git archive` e liste o conteúdo.
- Código copiado de terceiro vai com a licença dele, como manda o `package-third-party-standard`, que não é carregado só por mexer no código.

**Cuidados no npm**
- O `package.json`, o README, a licença, o arquivo de `main` e os de `bin` vão sempre, mesmo fora da lista.
- Um `.npmignore` na raiz não retira o que a lista `files` inclui.

**Escolha do projeto**
- Publicar o código já construído, o código-fonte ou os dois, e se os mapas de código vão junto.

**Como testar**
- Um teste ou um passo de CI gera a lista do pacote e falha quando aparece arquivo proibido ou falta um ponto de entrada declarado.
