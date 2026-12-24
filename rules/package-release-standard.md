---
paths:
  - "package.json"
  - "composer.json"
  - ".npmrc"
  - ".github/workflows/**"
---

# Padrão de publicação de pacote

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `security-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- Quem publica é a automação de publicação do repositório. Publicar da máquina de uma pessoa só em emergência, decidida pelo dono do pacote.
- A publicação sai da branch principal ou de uma etiqueta de versão dela, nunca de branch de trabalho.
- Antes de publicar, os testes, o lint e a conferência do conteúdo (`package-content-standard`) passam. Falha interrompe a publicação.
- Nenhum segredo de publicação fica no código, no repositório ou no pacote, nem no `.npmrc`. Ele fica só no cofre de segredos da automação.
- Pacote ainda marcado pelo `package-publish-guard-standard` não é publicado, e a automação não tira a marca.

**Escolha do projeto**
- O provedor da automação e se o disparo é a etiqueta de versão ou a entrada na branch principal.

**No npm**
- Quando a automação tiver suporte, prefira a publicação confiável (trusted publishing), que dispensa segredo de longa duração. Ela só se configura para pacote que já existe no registro: a primeira publicação usa um segredo no cofre.
- Publique com prova de origem (provenance) quando o repositório e o pacote forem públicos e o provedor tiver suporte. Confira as condições na documentação do npm.

**No Composer**
- Publicar é criar a etiqueta de versão de um pacote já registrado: quem a cria é a automação, depois das verificações.

**Como testar**
- Antes da primeira publicação, rode a automação até a conferência do conteúdo, sem publicar.
