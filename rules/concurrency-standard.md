---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
---

# Padrão para ações repetidas, simultâneas e com efeito em outros serviços

Vale para toda ação de backend que grava dados, dispara avisos ou chama outros serviços. Se o projeto já tem uma convenção para algo abaixo, siga a do projeto.

**Simultaneidade**
- "Verificar e depois gravar" precisa ser seguro quando duas requisições, ou duas cópias da aplicação, fazem o mesmo ao mesmo tempo. Garanta isso no banco (restrição de unicidade, atualização condicional, trava de linha, versão do registro), nunca só com uma conferência no código antes de gravar.
- A conferência e a gravação ficam na mesma transação ou numa única operação atômica, e a falha por conflito vira uma resposta clara (por exemplo, 409), não um erro interno.

**Repetição**
- Ação que pode ser repetida (duplo clique, nova tentativa do cliente, mensagem entregue duas vezes) não duplica o resultado. Use uma chave de idempotência enviada pelo cliente ou uma chave natural única, e devolva o resultado da primeira execução.
- Cada ação com efeito externo ou financeiro tem teste que a executa duas vezes, e também ao mesmo tempo, e confere que o resultado aparece uma só vez.

**Estado**
- Mudança de estado confere o estado atual antes de agir: registro cancelado ou encerrado não é aprovado, pago nem alterado, e o mesmo vale para os itens ligados a ele. A transição permitida é uma regra escrita e testada, não um efeito do que o código fez antes.

**Efeitos em outros serviços**
- Aviso, e-mail e chamada a outro serviço só acontecem depois de a gravação ser confirmada. Se o efeito falhar, o dado gravado continua consistente.
- Toda chamada externa tem tempo limite e uma forma de tentar de novo (com intervalo crescente e limite de tentativas) ou de conciliar depois. Falha engolida com registro em log não basta: o que falhou fica guardado de forma que alguém, ou um processo, consiga refazer.
- Para garantir o par "gravar e avisar", grave o aviso pendente na mesma transação do dado e entregue-o por um processo à parte (caixa de saída).

**Filas e tarefas agendadas**
- Item de fila que sempre falha não trava os outros: conte as tentativas, espere mais a cada falha e, passado o limite, tire o item da frente para uma fila de falhas que alguém vigia.
- O processamento do item é seguro de repetir, porque a entrega costuma acontecer pelo menos uma vez.

**Datas e períodos**
- Cálculo de datas e períodos usa o fuso certo (guarde em UTC, converta para o fuso de quem lê ou do negócio) e trata fim de mês, ano bissexto e mudança de horário.
- Teste os limites do período (primeiro e último dia, último dia do mês) com o relógio controlado.
