---
paths:
  - "package.json"
  - "composer.json"
---

# Padrão de dependências de pacote

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `security-standard`.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- Ferramenta de desenvolvimento (teste, lint, formatador, build, compilador e tipos usados só no desenvolvimento) nunca é dependência que o consumidor instala: no npm vai em `devDependencies`; no Composer, em `require-dev`.
- A dependência que o consumidor instala é só a que o código publicado usa para funcionar.
- Biblioteca que o consumidor já tem, como o framework ou o programa que carrega o pacote, entra como dependência de pares (no npm, `peerDependencies`), e não como dependência comum.
- Toda dependência de pares declara a faixa de versões aceitas, com as versões que o pacote de fato suporta. `*` não vale como faixa.
- Quando os arquivos de tipos publicados usam os tipos de outro pacote, esse pacote vai nas dependências do consumidor ou nas de pares, mesmo sendo um pacote só de tipos.

**Cuidados no npm**
- As dependências de pares são instaladas sozinhas, e uma faixa incompatível pode fazer a instalação do consumidor falhar: estreitar a faixa é mudança que quebra.
- Para testar o pacote, repita a dependência de pares nas de desenvolvimento.
- O par que só algumas funções usam é marcado como opcional em `peerDependenciesMeta`, e o resto do pacote funciona sem ele.

**No Composer**
- Não há dependência de pares: declare a biblioteca em `require`, com a faixa de versões aceitas.

**Escolha do projeto**
- Embutir uma biblioteca pequena no código publicado em vez de declará-la, respeitando a licença dela.

**Como testar**
- Instale o pacote gerado em um projeto vazio e use cada ponto de entrada: o que faltar aparece aí.
- Recomendado, não obrigatório: rode os testes com a menor e a maior versão aceita de cada par.
