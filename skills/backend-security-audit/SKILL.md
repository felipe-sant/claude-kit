---
name: backend-security-audit
description: Audita a segurança do backend do próprio projeto, sistema inteiro ou uma área, e relata só achados verificados com caminho de exploração. Use quando o usuário pedir auditoria de segurança da API, não para revisar uma mudança.
---

# Auditoria de segurança do backend

Entrega: os achados verificados, cada um com o caminho de exploração, e a lista do que não foi examinado.

Se o projeto já tem uma convenção própria, ela vence esta skill.

## Limites

A auditoria é somente leitura para os arquivos do projeto e vale só para sistemas do próprio projeto. Se o pedido for sobre sistema de terceiros ou ambiente real, ou exigir alterar arquivos do projeto, pare e avise. Para confirmar um achado, é permitido usar uma cópia local e descartável, com dados de teste, fora da pasta do projeto, com portas e containers próprios. A correção é outra tarefa, com teste primeiro.

## Passos

1. **Leia as regras** em `.claude/rules/`: `security-standard`, `http-security-standard`, `query-standard`, `testing-standard` e `git-standard`.
2. **Mapeie as entradas**: rotas, tempo real, filas, tarefas agendadas e envio de arquivo, com quem pode chamar cada uma.
3. **Acesso por rota e por dono**: rota sem login ou sem permissão, registro de outro dono por identificador, totais e exportações sem filtro, escrita menos protegida que a leitura.
4. **Entrada e injeção**: validação ausente, campo que não deveria ser aceito, consulta ou comando montado com texto do usuário e caminho de arquivo vindo da requisição.
5. **Segredos**: no código, no histórico, em exemplos e em log. Relate o local sem exibir o valor.
6. **Envio de arquivo**: tipo, tamanho, nome, destino, quem baixa e se grava antes de autorizar.
7. **Chamadas a endereços informados pelo usuário**: se alcançam a rede interna ou seguem redirecionamento. Teste só contra um servidor que você subiu.
8. **Dependências com falhas conhecidas**: rode a auditoria do gerenciador de pacotes e confira se o código usa a parte afetada.
9. **Verifique cada suspeita**: tente refutar antes de relatar, procurando a proteção em outra camada. Confirme pelo código ou na cópia descartável: se for por teste, escreva primeiro o teste da proteção esperada e veja-o falhar. Sem confirmação, não é achado.
10. **Limpe** só o que você criou.

## Formato do achado

Do mais grave para o menos grave:

- **Local**: rota ou arquivo e linha.
- **Quem explora**: anônimo, usuário comum, outro dono, administrador.
- **Passos**: a sequência concreta para explorar.
- **Impacto**: o que se lê, altera ou derruba.
- **Evidência**: a resposta obtida ou o trecho que prova, sem segredo nem dado real.
- **Correção sugerida** e o teste que deve falhar antes dela.

Feche com o que não foi examinado e o motivo.
