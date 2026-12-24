---
"@felipe-sant/claude-kit": patch
---

A sincronização deixa de criar um segundo arquivo quando o seu só difere em maiúsculas e minúsculas: ela avisa o conflito e, com a opção de forçar, mantém o nome que você deu.
Uma pasta no lugar de um arquivo do kit, ou um arquivo no lugar de uma pasta, agora gera um aviso em vez de interromper a sincronização.
