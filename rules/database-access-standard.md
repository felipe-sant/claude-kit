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

# Padrão de acesso a banco de dados

Vale para projeto de backend que usa banco relacional. Se o projeto já tem uma convenção para algo abaixo (ferramenta de acesso, pastas, nomes), siga a do projeto.

**Ferramenta e contrato**
- A ferramenta de acesso (ORM, construtor de consultas, SQL puro) é escolhida pelo que o projeto já usa. Sem uma, escolha uma que ofereça migrações versionadas, consultas parametrizadas e tipos, e registre a escolha e o motivo na especificação ou na descrição do pull request, junto com a checagem de "Dependência nova" do `security-standard`.
- O resto do sistema acessa dados por um contrato abstrato (interface ou classe abstrata de repositório), com uma implementação real e uma falsa em memória, quando a stack não tem um jeito próprio de isolar o banco nos testes (como `RefreshDatabase` no Laravel ou o equivalente no AdonisJS). Regra de negócio depende do contrato, nunca da ferramenta de acesso.
- Registros do banco ficam dentro do contrato. A saída (resposta, evento, fila) é convertida campo a campo para um tipo próprio, e nunca devolve o registro inteiro nem colunas internas, como datas de controle ou chaves de outras tabelas.
- Identificadores expostos não permitem adivinhar a quantidade de registros nem o próximo valor: use UUID ou outro valor não sequencial.

**Testes**
- Uma única bateria de testes de contrato roda contra a implementação real e contra a falsa, provando que a falsa se comporta como a real (busca de item inexistente, ordem, limite, deslocamento, valores nulos).
- O acesso real é testado contra um banco em memória ou descartável, criado com as migrações reais do projeto, sem depender de um banco instalado na máquina. Cada teste parte de um banco limpo.
- Os testes da regra de negócio usam a implementação falsa. Banco de verdade só entra no que prova o acesso real.

**Migrações**
- Todo esquema vem de migrações versionadas no repositório, com um comando para gerar e outro para aplicar. A aplicação nunca migra sozinha ao subir, e ninguém altera o banco à mão.
- Migração gerada por ferramenta é conferida antes de commitar: sem comentários automáticos e sem mudança que o modelo não pediu. A mudança de esquema em sistema no ar segue o `schema-migration-standard`.

**Conexão e erros**
- O endereço de conexão é uma variável obrigatória da configuração, validada na subida, com mensagem que diz a regra e nunca repete o valor, nem parte dele.
- A conexão nunca aparece em mensagem de erro, log, resposta nem relatório.
- Erro do banco é traduzido por um filtro que responde com mensagem fixa, sem dado da consulta, e registra só o nome do erro, o código e a pilha, sem a mensagem, que costuma trazer valores e a consulta.
- Ao desligar, a conexão fecha depois das requisições em andamento.

**Código gerado**
- Ferramenta que gera código antes de compilar roda a geração depois da instalação, no build e no CI, sem depender de arquivo de ambiente nem de banco no ar. O código gerado fica fora do versionamento, do lint e do formatador.
- Instalação só de produção não pode quebrar por isso: a geração roda no passo de build, com a ferramenta de geração nas dependências de desenvolvimento, ou o código gerado vai pronto para a imagem.
