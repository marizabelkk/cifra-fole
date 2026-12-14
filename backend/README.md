# CifraFole — back-end (fase 2, em construção)

API que guarda contas, músicas, repertórios e preferências. Na fase 1 o app roda só no
navegador e guarda tudo no localStorage; sem login, continua assim.

O back-end **não interpreta cifras**: parser, transposição, violão e sanfona continuam no
front-end. Ele só guarda e devolve dados, e valida formato e tamanho.

## Stack

- Java 21 + **Spring Boot 4** (a linha 3 parou de receber correções em junho de 2026)
- Spring Web MVC, Spring Security (JWT), Spring Data JPA, Bean Validation
- PostgreSQL 17, com o banco versionado pelo Flyway (`src/main/resources/db/migration`)
- Testes: JUnit 5, Spring Boot Test, Testcontainers (PostgreSQL de verdade)
- Deploy: `Dockerfile` (Render, Fly.io ou similar); banco gerenciado (Neon ou Supabase)

## Rodar localmente

Precisa de Docker e do JDK 21 (ex.: `winget install EclipseAdoptium.Temurin.21.JDK`).

```bash
cd backend
cp .env.example .env        # troque DATABASE_PASSWORD
docker compose up -d        # PostgreSQL em localhost:5432
./mvnw spring-boot:run      # API em http://localhost:8080
curl http://localhost:8080/actuator/health   # {"status":"UP",...}
```

O `.env` desta pasta é lido pelo Docker Compose e pela API. Ele nunca vai para o repositório.

Testes (sobem um PostgreSQL próprio pelo Testcontainers; só precisam do Docker ligado):

```bash
./mvnw test
```

Sem o JDK 21 instalado, dá para rodar o Maven num contêiner com Java 21 (Git Bash):

```bash
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD":/app -w /app -v cifrafole-m2:/root/.m2 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal \
  maven:3.9-eclipse-temurin-21 mvn -B test
```

Imagem de produção:

```bash
docker build -t cifrafole-api .
```

## Pacotes

```
src/main/java/br/com/cifrafole/
  config/   segurança, CORS, JWT
  common/   formato de erro {codigo, mensagem}, tratamento de exceções
  auth/     cadastro, login, renovação do token            (etapa 2)
  song/     músicas                                         (etapa 3)
  setlist/  repertórios                                     (etapa 3)
  ...       correções, acordes sabidos, configurações,
            importação                                      (etapa 4)
  ocr/      OcrController, GeminiClient                     (fase 3)
```

## Erros

Todo erro sai como `{"codigo": "...", "mensagem": "..."}`. O `codigo` é estável e é por ele
que o front decide o que fazer; a `mensagem` é em português, para mostrar na tela.
Nunca há stack trace nem detalhe interno na resposta.

| Código | HTTP | Quando |
| ------ | ---- | ------ |
| `dados_invalidos` | 400 | Campo faltando, grande demais ou fora do formato (a mensagem diz qual) |
| `json_invalido` | 400 | Corpo não é JSON válido |
| `parametro_invalido` | 400 | Parâmetro da URL inválido |
| `nao_autenticado` | 401 | Sem token, token vencido ou inválido |
| `acesso_negado` | 403 | Sem permissão |
| `nao_encontrado` | 404 | Não existe **ou é de outro usuário** (a API não confirma que existe) |
| `metodo_nao_permitido` | 405 | Método HTTP errado |
| `corpo_grande_demais` | 413 | Dados acima do limite |
| `tipo_nao_suportado` | 415 | Corpo que não é `application/json` |
| `erro_interno` | 500 | Erro inesperado (fica no log do servidor) |

## Modelo de dados

| Tabela              | Campos |
| ------------------- | ------ |
| `usuario`           | id (UUID), nome, email (único, minúsculo), senha_hash (BCrypt), criado_em |
| `musica`            | id, usuario_id, titulo, artista, estilo, tom_original, transposicao, texto_cifra, youtube_id, favorita, criado_em, atualizado_em, aberta_em, origem_id |
| `repertorio`        | id, usuario_id, nome, criado_em |
| `repertorio_musica` | repertorio_id, musica_id, posicao, tom |
| `correcao_acorde`   | usuario_id, simbolo, baixos, teclas, atualizada_em |
| `acorde_sabido`     | usuario_id, simbolo |
| `configuracao`      | usuario_id, instrumento, baixos, tema, tamanho da letra, acompanhar, velocidade |

Só `usuario` existe por enquanto; as outras entram nas etapas 2 a 4.

- `youtube_id` é `VARCHAR(11) NULL`: só o ID do vídeo (o front já extrai e valida o link).
  O JSON usa `youtubeId`, igual ao localStorage.
- O "tom escolhido" é guardado como `transposicao` (semitons, como no front). O back não
  calcula nomes de tom.
- `origem_id` é o id que a música tinha no localStorage; serve para `/api/importar` não
  duplicar músicas.
- Sanfona: só 80 baixos. O campo `baixos` das configurações só aceita `80`.

### Teclas das correções: números MIDI

As teclas da mão direita de uma correção são guardadas como **números MIDI** (0 a 127),
exatamente como o front guarda no localStorage (`teclas: number[]`). A convenção de nomes é
a mesma do front (`music/keyboard.ts`):

| MIDI | Nota |
| ---- | ---- |
| 48 | Dó3 (início do teclado de referência) |
| **60** | **Dó4 = Dó central** |
| 76 | Mi5 (fim do teclado de referência) |

Oitava = `floor(midi / 12) − 1`; nota = `midi % 12` (0 = Dó, 1 = Dó♯, …, 11 = Si).
O back não converte nem interpreta: valida só que cada tecla é um inteiro de 0 a 127.

Os botões dos baixos são guardados como no front: fileira (`contrabaixo`, `baixo`,
`maior`, `menor`, `setima`) + nota da coluna (`C`, `F#`, `Bb`…).

## Endpoints

| Método | Caminho | O que faz | Etapa |
| ------ | ------- | --------- | ----- |
| GET | `/actuator/health` | Health check (público) | 1 ✓ |
| POST | `/api/auth/cadastro` | Cria conta | 2 |
| POST | `/api/auth/login` | Devolve access token (JWT) + refresh token | 2 |
| POST | `/api/auth/renovar` | Troca o refresh token por um novo par | 2 |
| POST | `/api/auth/sair` | Revoga o refresh token | 2 |
| GET | `/api/musicas?busca=&estilo=` | Lista as músicas do usuário | 3 |
| POST | `/api/musicas` | Cria música | 3 |
| GET / PUT / DELETE | `/api/musicas/{id}` | Busca, atualiza, apaga | 3 |
| GET, POST, PUT, DELETE | `/api/repertorios`, `/api/repertorios/{id}` | Repertórios e a ordem das músicas | 3 |
| GET / PUT / DELETE | `/api/correcoes`, `/api/correcoes/{simbolo}` | Correções de acordes da sanfona | 4 |
| GET / PUT / DELETE | `/api/acordes-sabidos`, `/api/acordes-sabidos/{simbolo}` | Aba Acordes ("Já sei") | 4 |
| GET / PUT | `/api/configuracoes` | Preferências | 4 |
| POST | `/api/importar` | Recebe de uma vez o que está no localStorage, sem duplicar | 4 |
| POST | `/api/ocr` | Imagem → texto da cifra | fase 3 |

## Como o front se liga

`frontend/src/storage/` tem um repositório por tipo de dado (`songRepository`,
`correcoesRepository`, `acordesRepository`), cada um com uma interface. Com login, entra a
implementação que chama esta API (endereço em `VITE_API_URL`); sem login, continua o
localStorage. As telas não mudam.

## Variáveis de ambiente

Listadas em `.env.example`: `DATABASE_URL` (formato JDBC), `DATABASE_USER`,
`DATABASE_PASSWORD`, `CORS_ORIGIN` (um ou mais domínios, separados por vírgula), `PORT`
e, a partir da etapa 2, `JWT_SECRET`. Na fase 3, `GEMINI_API_KEY`. Nenhuma chave vai para
o repositório.

## Segurança

Senhas com BCrypt, JWT de validade curta com refresh token, HTTPS, CORS só para o domínio
do front, API sem sessão nem cookies, contêiner sem root, e cada usuário só acessa os
próprios dados (com teste automatizado).
