---
"@felipe-sant/claude-kit": minor
---

Gancho opcional, ligado por `ai-sync --test-filter`, que mostra ao agente só as falhas e o resumo dos testes, sem as linhas dos que passaram. Com ele ligado, os comandos de teste reconhecidos rodam sem pedir confirmação. Diverge da regra de ganchos sem arquivos no projeto (RN-02 da especificação 131): quando o comando falha, o PostToolUseFailure só aceita `additionalContext`, e o PostToolUse só troca a saída (`updatedToolOutput`) quando o comando passa; por isso é preciso reescrever o comando, e o filtro fica num arquivo.
