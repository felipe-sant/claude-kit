---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/package.json"
---

# Padrão de estilo de código

Esta regra só é instalada pela opção `--format` do `ai-sync` e vale só para JavaScript e TypeScript.

## Padrão

- Identificadores em inglês: funções, variáveis, classes, arquivos e tipos. Português só nas descrições de teste, nas mensagens de erro e na documentação.
- Exports no final do arquivo, nunca junto da declaração, como `export default`, com um único símbolo exportado por arquivo.
- Tipos exportados ficam em pasta própria, um arquivo por tipo com o nome do tipo, importados com `import type`. Tipo usado em um só arquivo fica nele, sem export.
- Imports internos pelo apelido `@/`, nunca subindo pasta (`../`). Imports nomeados, nunca `import * as`.
- Sem ponto e vírgula, aspas duplas, 4 espaços de recuo (2 no `package.json`) e linhas de até 100 caracteres.
- Funções assíncronas e handlers têm tipo de retorno explícito, e toda chamada de serviço assíncrono leva `await`.

## TypeScript

Só em projeto TypeScript, além do `strict`, o `tsconfig` liga `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride` e `noUncheckedIndexedAccess`.

Em arquivos JavaScript sem TypeScript valem só os itens gerais: inglês, formatação e um símbolo por arquivo quando fizer sentido.

## Ferramentas

- Prettier: `semi: false`, `singleQuote: false`, `tabWidth: 4`, `printWidth: 100`, com 2 espaços no `package.json`.
- oxlint: proíbe import que sobe pasta, import de namespace e, quando a ferramenta permitir, export junto da declaração.
- Os arquivos de configuração não vêm com o kit. O que a ferramenta não verifica fica com a revisão.

## Convivência

- Código novo: arquivo novo segue o padrão; código novo em arquivo antigo de outro estilo segue o estilo do arquivo; arquivo antigo não é reformatado. Continua proibido escrever comentários.
- Instalada, esta regra vence a configuração de estilo do projeto nos itens que cobre, exceção ao `code-standard`; no resto vale a convenção do projeto.
- A convenção da stack, exigida pelo framework, vence, como o export nomeado em classes do NestJS e do AdonisJS.
- Complementa `react-organization-standard`, `typescript-standard`, `nestjs-standard`, `adonisjs-standard` e `code-standard`.
