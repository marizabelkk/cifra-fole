# CifraFole — back-end (fase 2, ainda não implementado)

Esta pasta vai receber a API da fase 2. Na fase 1 o app roda só no navegador e guarda
as músicas no localStorage.

O back-end **não interpreta cifras**: parser, transposição, violão e sanfona continuam no
front-end. Ele só guarda contas, músicas e repertórios.

## Stack prevista

- Java 21 + Spring Boot 3
- Spring Web, Spring Security (JWT), Spring Data JPA, Bean Validation
- PostgreSQL, com o banco versionado pelo Flyway
- Testes: JUnit 5, Spring Boot Test, Testcontainers (PostgreSQL)
- Deploy: Dockerfile (Render, Fly.io ou similar); banco gerenciado (Neon ou Supabase)

## Pacotes

```
src/main/java/.../cifrafole/
  config/   segurança, CORS, JWT
  auth/     AuthController, AuthService, JwtService
  song/     SongController, SongService, SongRepository, Song, SongDto
  setlist/  SetlistController, SetlistService, SetlistRepository, Setlist
  ocr/      OcrController, GeminiClient (fase 3)
  common/   tratamento de erros ({codigo, mensagem}), validação
```

## Modelo de dados

| Tabela              | Campos |
| ------------------- | ------ |
| `usuario`           | id (UUID), nome, email (único), senha_hash, criado_em |
| `musica`            | id, usuario_id, titulo, artista, estilo, tom_original, texto_cifra, youtube_id, favorita, criado_em, atualizado_em |
| `repertorio`        | id, usuario_id, nome, criado_em |
| `repertorio_musica` | repertorio_id, musica_id, posicao, tom |

`youtube_id` é `VARCHAR(11) NULL`: só o ID do vídeo (o front já extrai e valida o link). O JSON de `/api/musicas` usa o campo `youtubeId`, igual ao localStorage.

## Endpoints

| Método | Caminho | O que faz |
| ------ | ------- | --------- |
| POST | `/api/auth/cadastro` | Cria conta |
| POST | `/api/auth/login` | Devolve o token JWT |
| GET | `/api/musicas?busca=&estilo=` | Lista as músicas do usuário |
| POST | `/api/musicas` | Cria música |
| GET / PUT / DELETE | `/api/musicas/{id}` | Busca, atualiza, apaga |
| POST | `/api/musicas/importar` | Recebe as músicas do localStorage de uma vez |
| GET, POST, PUT, DELETE | `/api/repertorios`, `/api/repertorios/{id}` | Repertórios e a ordem das músicas |
| POST | `/api/ocr` | Imagem → texto da cifra (fase 3) |

## Como o front vai se ligar

`frontend/src/storage/songRepository.ts` define a interface `SongRepository`
(listar, buscar, criar, atualizar, apagar). Na fase 2 entra uma implementação que chama
esta API (endereço em `VITE_API_URL`) no lugar do localStorage; as telas não mudam.

## Variáveis de ambiente

`DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `JWT_SECRET`, `CORS_ORIGIN` e,
na fase 3, `GEMINI_API_KEY`. Nenhuma chave vai para o repositório; um `.env.example`
vai listar as variáveis.

## Segurança

Senhas com BCrypt, JWT de validade curta, HTTPS, CORS só para o domínio do front, e cada
usuário só acessa as próprias músicas (com teste automatizado).
