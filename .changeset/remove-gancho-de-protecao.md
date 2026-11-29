---
"@felipe-sant/claude-kit": minor
---

O gancho de proteção (que barrava commit e envio direto em branch protegida, envio forçado e remoção recursiva) foi removido do kit; o gancho de formatação continua. Quem já tinha o gancho de proteção instalado continua com ele até removê-lo à mão do `.claude/settings.json`, porque o `ai-sync` nunca apaga o que já está no projeto (o passo a passo está no README).
