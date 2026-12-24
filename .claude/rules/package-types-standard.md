---
paths:
  - "package.json"
  - "tsconfig*.json"
  - "**/*.ts"
  - "**/*.d.ts"
---

# Padrão de tipos e formato de entrega

Esta regra vale para repositórios do tipo pacote publicado. Complementa o `typescript-standard`, quando instalado.

Os itens obrigatórios valem mesmo quando o projeto tem outra convenção: a do projeto decide como cumpri-los e o que é escolha.

**Obrigatório**
- Os arquivos de tipos publicados são gerados do próprio código, no build, e nunca escritos à mão em paralelo.
- Exceção: pacote escrito só em JavaScript pode ter os arquivos de tipos escritos à mão, desde que um teste confira que eles batem com o código.
- Esse teste confere que cada ponto de entrada exporta exatamente os valores que os tipos declaram (o que só existe como tipo, como uma interface, fica de fora), e que um exemplo de uso passa na checagem de tipos e, ao ser executado, dá o resultado esperado.
- O pacote declara o formato do código publicado: módulo moderno, formato antigo (CommonJS) ou os dois. No npm, no campo `type` e, para os dois, em entradas separadas de `import` e `require`.
- Cada ponto de entrada diz onde estão os seus tipos. Em `exports`, a condição `types` vem primeiro dentro de cada entrada.
- Com os dois formatos, cada um aponta para os tipos do mesmo formato.
- Todo arquivo apontado, de código e de tipos, existe no pacote publicado.

**Pacote sem código tipado**
- Pacote só de conteúdo, de configuração ou em linguagem sem arquivo de tipos à parte declara o formato e dispensa os arquivos de tipos.
- No Composer, os tipos são os do próprio código: declare a versão da linguagem em `require` e como o código é carregado em `autoload`.

**Escolha do projeto**
- Entregar um formato ou os dois. Entregar os dois pode carregar duas cópias do pacote na mesma aplicação.

**Como testar**
- Instale o pacote gerado em um projeto vazio, carregue cada ponto de entrada em cada formato declarado e rode a checagem de tipos.
