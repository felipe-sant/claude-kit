---
paths:
  - "**/*.ts"
  - "**/*.js"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/*.php"
  - "**/*.sql"
  - "**/*.prisma"
---

# Padrão de mudança de esquema de banco

Vale para toda mudança de tabela, coluna, índice ou restrição de um sistema que está no ar. Se o projeto já tem uma convenção para algo abaixo, siga a do projeto.

**Em etapas, nunca em um passo só**
- Publicação do código e mudança do banco não acontecem no mesmo instante. A versão antiga e a nova da aplicação precisam funcionar com o banco durante toda a troca.
- Renomear, remover, trocar o tipo, tornar obrigatório e criar chave ou índice em tabela grande seguem três entregas: (1) só acrescenta o que é novo, sem tirar nada; (2) a aplicação passa a usar o formato novo e os dados antigos são preenchidos; (3) numa entrega posterior, remove-se o que ficou velho.
- Remover ou renomear algo que o código publicado ainda usa, em uma única entrega, é erro grave. Tornar uma coluna obrigatória só vale depois de a aplicação preenchê-la e de os dados antigos estarem preenchidos.
- Cada entrega diz em que etapa está (acrescenta, migra o uso, remove) e a ordem de publicação: migração antes ou depois do código.

**Preenchimento de dados**
- O preenchimento nunca remove nada, roda em lotes pequenos e pode ser repetido sem dano (só toca o que ainda não foi preenchido). Fica separado da mudança de esquema, para o lote não segurar uma trava.

**Sem derrubar o sistema**
- Índice e restrição em tabela grande são criados sem travar a leitura e a escrita (por exemplo, criação concorrente do índice, restrição adicionada como não validada e validada depois). Prefira o que a ferramenta e o banco do projeto oferecem para isso.
- A migração define tempo limite para esperar trava e para executar, e falha em vez de ficar esperando por tempo indefinido. Quem executa sabe que pode tentar de novo.
- Migração que muda muitos dados ou reescreve a tabela inteira é avisada na entrega, com o tempo estimado.

**Histórico e conferência**
- Migração já aplicada em qualquer ambiente nunca é editada, nem para tirar comentário ou corrigir erro: a correção vem em uma migração nova.
- Depois de aplicar, confira no banco que o objeto existe e está válido (coluna, índice, restrição), sem confiar só no registro de que a migração rodou.
- Escreva a migração para poder ser desfeita e diga como. Quando não der (remoção de dado, troca de tipo com perda), diga isso na entrega antes de aplicar.
- Nunca rode migração em ambiente real sem pedido explícito.
