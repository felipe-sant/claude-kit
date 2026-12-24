---
"@felipe-sant/claude-kit": patch
---

A regra de git com vários agentes agora diz como dividir a pasta de trabalho: um agente instala as dependências por vez, cada um usa portas e nomes de containers próprios e limpa só o que criou, e o `--amend` segue as condições de reescrita do histórico. A pasta de especificações continua versionada por padrão; o projeto que optar por ignorá-la assume o custo, e o `sdd` deixa de commitá-la nesse caso.
