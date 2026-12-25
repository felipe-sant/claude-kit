---
name: react-page
description: Guia a criação de uma página React completa, com endereço próprio, do teste ao registro da rota, sem esquecer estilo, textos, título e testes. Use quando o usuário pedir uma página, tela de rota ou nova rota em um projeto React.
---

# Página React

Entrega: a página, o hook dela, o estilo, os textos, a rota, o título, os testes e a lista de conferência preenchida.

A convenção do projeto vence esta skill: estrutura, nomes e bibliotecas vêm do que já existe. Siga também as regras instaladas de organização, estilo, acessibilidade, tradução e testes de tela, sem repetir o que elas dizem.

## Passos

1. Olhe uma página existente e siga a estrutura, os nomes e as bibliotecas do projeto. Se a página tiver um comportamento que o projeto ainda não resolve (diálogo, menu, animação, aviso de erro em formulário), procure primeiro a solução recomendada pela plataforma web e pelas regras já instaladas, antes de criar uma própria, seguindo a regra `web-guidance-standard`, se estiver instalada.
2. Defina o que a pessoa vê e faz, incluindo os estados de carregando, erro e vazio.
3. Escreva primeiro o teste da tela, pelo texto que a pessoa vê, com a verificação de acessibilidade que a regra de testes de tela pede, e veja-o falhar.
4. Crie a página. Estado, efeitos e busca de dados ficam em um hook próprio dela, que devolve estado e não texto e chama o serviço de dados do projeto. Página só de apresentação dispensa o hook.
5. Crie o estilo da página e confira que toda classe usada existe nele.
6. Se o projeto tem tradução, crie os textos em todos os idiomas e registre o grupo novo onde o projeto os registra. Sem tradução, este passo não se aplica.
7. Registre a rota, mantendo por último a de página não encontrada, e siga o carregamento sob demanda do projeto, se houver. Sem biblioteca de rotas, ou quando a rota nasce do próprio arquivo, este passo não se aplica.
8. Defina o título e a descrição da página pelo recurso que o projeto usa.
9. Teste também que o endereço leva à página certa, quando houver rota.
10. Rode o lint, os testes, a checagem de tipos e o build do projeto. Diga o que foi feito e peça para o usuário conferir a página no navegador, porque o teste não prova a aparência.

## Lista de conferência

Estilo e rota esquecidos não geram erro: a página aparece sem estilo, ou existe mas ninguém chega nela. Confira cada peça:

- [ ] Página
- [ ] Hook, se houver lógica
- [ ] Estilo, com todas as classes usadas existentes
- [ ] Textos em todos os idiomas e grupo registrado
- [ ] Rota, com a de página não encontrada por último
- [ ] Título e descrição
- [ ] Testes da tela e do endereço

Ao renomear ou remover uma página, todas essas peças mudam ou saem juntas. Estilo e texto órfãos não quebram nada e por isso ficam esquecidos.
