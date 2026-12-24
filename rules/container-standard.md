---
paths:
  - "**/Dockerfile*"
  - "**/.dockerignore"
  - "**/*compose*.y*ml"
  - "**/.github/workflows/*.y*ml"
  - "**/.github/dependabot.yml"
  - "**/.github/dependabot.yaml"
  - "**/package.json"
---

# Padrão de containers e entrega contínua

Vale para backend que roda em container. Os comandos de npm são exemplos: o princípio vale para qualquer gerenciador. Se o projeto já tem uma convenção, siga a dele.

## Imagem

- Construída em várias etapas, com a base na versão fixada. A etapa final leva só o compilado e as dependências de produção e roda sem privilégios (`USER` não root).
- Meça o tamanho da imagem e justifique, com antes e depois de cada mudança relevante.
- Código gerado na instalação (cliente de ORM, por exemplo) falha numa instalação só de produção com `--ignore-scripts` ou sem as dependências de desenvolvimento: gere na etapa de construção e prove que carrega na imagem final.
- `--omit=dev` sozinho não tira as dependências marcadas como `devOptional` no lockfile (opcionais de pares que também são de desenvolvimento). Avalie `--omit=optional` e só adote com a prova de que a aplicação sobe e consulta o banco.

## Migração

- Etapa ou imagem própria, também sem privilégios, com a ferramenta instalada a partir do lockfile e dos `overrides`. Nunca instale o pacote avulso (`npm install pacote@versão` em pasta vazia): isso ignora o lockfile e reabre vulnerabilidades.
- Rode `audit` dentro da imagem e confira as versões das dependências fixadas.

## Ambiente local

- Um comando sobe tudo, nesta ordem: banco saudável (`service_healthy`), serviço de migração que termina com sucesso (`service_completed_successfully`) e só então a aplicação.
- As variáveis vêm do mesmo arquivo usado fora do container; o compose troca só o endereço do banco. Nenhuma senha fixa nos arquivos versionados.
- Publique as portas só em `127.0.0.1`, e guarde os dados em volume nomeado.
- A senha entra crua no endereço do banco: use uma senha segura para URL e, ao trocá-la, troque as duas ocorrências.

## Saúde e desligamento

- A verificação de saúde usa o próprio ambiente de execução, nunca instala `curl` só para isso. A rota de saúde não prova o banco se a aplicação sobe sem ele: registre isso.
- A aplicação é o PID 1, sem shell nem gerenciador de pacotes no meio, para receber o sinal de desligamento. O PID 1 ignora sinais sem tratador: a aplicação precisa tratar o SIGTERM ou rodar sob um init (como `--init`). O prazo de parada do container combina com o prazo de desligamento gracioso da aplicação.

## CI

- Nesta ordem: construir as imagens, subir um banco de verdade, rodar a migração (saída 0), subir a aplicação, esperar ficar saudável e conferir que não roda como administrador. Sem segredos e sem publicar em registro.
- Um passo final com `if: always()` mostra os logs e remove os containers.

## Atualização automática

- Cubra dependências, ações do CI, `docker` (Dockerfile) e `docker-compose` (compose), que são ecossistemas separados. Frequência semanal, em dia fixo, sem mesclagem automática.
- Um PR por pacote; o que precisa subir junto fica em grupo e ignora versões instáveis e majors.
- `ignore` por `update-types` não barra correção de segurança; ignorar o pacote inteiro ou `versions` específicas pode barrar.
- `labels: []` quando o repositório não tem o rótulo, e `commit-message.prefix` no padrão de commits. Só dependências declaradas recebem atualização de versão.
- Os alertas e as atualizações automáticas de segurança são configuração do repositório, não do arquivo: confira nas configurações se estão ligados.
- Versão fixada para corrigir vulnerabilidade fica registrada no README com o motivo, é revista de tempos em tempos e removida quando a dependência corrigir.

## Prova real

- Rode com Docker de verdade: compose do zero, migração, rota de saúde, usuário sem privilégios e tamanho. Remova pelo nome só o que você criou.
