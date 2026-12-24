---
paths:
  - "**/*.woff"
  - "**/*.woff2"
  - "**/*.ttf"
  - "**/*.otf"
  - "**/*.svg"
  - "**/*.png"
  - "**/*.jpg"
  - "**/*.jpeg"
  - "**/*.gif"
  - "**/*.webp"
  - "**/*.mp3"
  - "**/*.wav"
  - "**/*.ogg"
  - "**/*.m4a"
  - "**/*.flac"
  - "**/LICENSE*"
  - "**/NOTICE*"
---

# Padrão de arquivos de terceiros

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `security-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- Todo arquivo de terceiro publicado (fonte, imagem, ícone, som, trecho de código copiado) vai com a licença dele junto, no próprio pacote.
- A licença precisa ser compatível com a do pacote: permitir redistribuir o arquivo nos termos em que o pacote é distribuído.
- Arquivo sem licença conhecida, ou com licença incompatível, não entra no pacote. Estar disponível na internet não é licença.
- Cumpra o que a licença pede, como dar crédito ou manter o aviso do autor.
- Na dúvida se é compatível, pergunte ao dono do pacote antes de incluir.

**Escolha do projeto**
- Manter a licença ao lado de cada arquivo ou em um arquivo de avisos que diga a qual arquivo cada uma pertence.

**Como testar**
- Na lista do que será publicado, cada arquivo de terceiro aparece junto com a licença dele. A conferência é a do `package-content-standard`.
