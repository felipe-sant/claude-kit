# Padrão de testes

Vale para toda lógica e todo comportamento novo ou alterado. Dispensa quem só mexe em texto, estilo ou configuração sem efeito no comportamento.

- Escreva o teste primeiro (TDD): veja-o falhar pelo motivo certo, faça passar com o mínimo e então melhore o código.
- Corrigiu um bug? Primeiro um teste que reproduz o bug e falha, depois a correção.
- Nunca altere ou apague um teste só para ele passar. Se o teste está errado, diga por quê e confirme a regra antes de mudá-lo.
- Teste o comportamento visível (o que entra e o que sai), não os detalhes internos de como foi feito.
- Um teste, um comportamento. O nome diz o que acontece e em que situação.
- Cada teste é independente: não depende da ordem, de outro teste, de rede externa nem de dados que ele não criou.
- Use dublês (mocks) só nas fronteiras, como serviços externos, relógio e envio de e-mail. Não substitua o que você está testando.
- Rode a suíte inteira antes de cada commit. Não faça commit com teste quebrado.
- Cubra o caminho feliz, os limites (vazio, zero, máximo) e os erros que o usuário pode causar.
- Em gravação, o teste lê de volta o que ficou salvo. Conferir só que o dublê foi chamado deixa passar campo descartado em silêncio.
- Comportamento de infraestrutura (cabeçalhos, tratamento de erro, desligamento) pede rotas que a aplicação não tem: crie-as só dentro do teste, em uma instância de teste da aplicação, e nunca as registre na aplicação real.
- Prova por mutação: para saber se o teste protege o comportamento, estrague-o de propósito (inverta uma condição, troque um limite, remova uma validação), rode os testes e confira que algum falha. Sem falha, falta teste.
- Ao fim da prova, devolva o arquivo ao estado original, só o que você alterou: desfaça a sua edição ou rode `git restore caminho/arquivo` pelo caminho exato, depois de conferir com `git status --short` que o arquivo não tem alteração de outro agente. Nunca use `git stash`, `git checkout -- .` nem `git restore .`. Se o arquivo já tiver alteração de outro agente, faça a prova em uma worktree própria. Confira com `git diff` que nada da prova ficou.

## Rota nova ou alterada

Vale quando o projeto tem rotas. Toda rota nova ou alterada tem, além do caminho feliz, os testes de quem não pode: sem login, sem a permissão e com login de outro dono.

- Sem login: a rota recusa quem não está autenticado.
- Sem a permissão: quem está logado, mas sem o perfil exigido, é recusado.
- Com login de outro dono: quem tenta chegar ao registro de outra pessoa pelo identificador é recusado.
- Em escrita (criar, alterar, apagar), o teste lê de volta e confere que o registro não mudou.
- Compare a proteção com a das rotas irmãs do mesmo recurso: alterar ou apagar nunca exige menos que ler.
- Com o item pai bloqueado (aprovado, encerrado), criar, alterar e apagar os filhos também fica bloqueado.
- Outros caminhos para a mesma ação, como tempo real e envio de arquivo, têm as mesmas checagens, e o arquivo não é guardado antes da autorização.
- Inclua um perfil permitido como controle, para provar que a recusa vem da regra e não de a rota estar quebrada.
- Quem relata a tarefa diz quais testes de acesso escreveu ou por que não se aplicam.
