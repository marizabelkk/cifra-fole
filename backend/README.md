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
cp .env.example .env        # troque DATABASE_PASSWORD e JWT_SECRET
docker compose up -d        # PostgreSQL em localhost:5432
./mvnw spring-boot:run      # API em http://localhost:18080 (PORT do .env)
curl http://localhost:18080/actuator/health   # {"status":"UP",...}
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

Imagem de produção (deploy em [docs/DEPLOY.md](../docs/DEPLOY.md)):

```bash
docker build -t cifrafole-api .
```

O build faz uma partida de treino, sem banco, e grava as classes carregadas (AppCDS). Com 0,1 CPU e
512 MB, como no plano gratuito da Render, a partida caiu de 324 s para 103 s.

`/actuator/health` confere a API e o banco. `/actuator/health/liveness` confere só a API: é o que a
hospedagem e o front consultam, para não manter o banco do Neon acordado.

## Pacotes

```
src/main/java/br/com/cifrafole/
  config/   segurança, CORS, JWT
  common/   formato de erro {codigo, mensagem}, tratamento de exceções
  auth/     cadastro, login, renovação e saída (JWT + refresh token)
  usuario/  conta, GET /api/eu, id do usuário logado
  musica/   músicas                                         (etapa 3)
  repertorio/ repertórios                                   (etapa 3)
  correcao/ acorde/ configuracao/ importacao/
            correções, acordes sabidos, preferências, importação (etapa 4)
  youtube/  busca de vídeos (YouTube Data API v3)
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
| `corpo_grande_demais` | 413 | Corpo da requisição acima de 512 KB (3 MB em `/api/importar`) |
| `tipo_nao_suportado` | 415 | Corpo que não é `application/json` |
| `muitas_tentativas` | 429 | Passou do limite de tentativas de login ou cadastro (vem com `Retry-After`) |
| `limite_buscas` | 429 | Passou do limite de buscas de vídeo em 24 horas (30 com login, 10 por IP sem login) |
| `cota_youtube` | 503 | Cota diária de buscas do YouTube esgotada |
| `youtube_indisponivel` | 503 | Sem `YOUTUBE_API_KEY`, ou o YouTube não respondeu |
| `erro_interno` | 500 | Erro inesperado (fica no log do servidor) |

## Modelo de dados

| Tabela              | Campos |
| ------------------- | ------ |
| `usuario`           | id (UUID), nome, email (único, minúsculo), senha_hash (BCrypt), criado_em |
| `musica`            | id, usuario_id, titulo, artista, estilo, tom_original, transposicao, texto_cifra, youtube_id, favorita, criado_em, atualizado_em, aberta_em, origem_id |
| `repertorio`        | id, usuario_id, nome, criado_em, atualizado_em |
| `repertorio_musica` | repertorio_id, musica_id, posicao, tom |
| `correcao_acorde`   | usuario_id, instrumento (`violao` ou `sanfona`), simbolo, dados (JSONB), atualizada_em; único por (usuario_id, instrumento, simbolo) |
| `acorde_sabido`     | usuario_id, simbolo, marcado_em |
| `configuracao`      | usuario_id, instrumento, baixos, tema, tamanho_letra, acompanhar, velocidade, repetir, espera_repetir, atualizada_em |

Todas as tabelas existem: `usuario` e `refresh_token` (etapa 2), `musica`, `repertorio` e `repertorio_musica` (etapa 3), `correcao_acorde`, `acorde_sabido` e `configuracao` (etapa 4).

- `youtube_id` é `VARCHAR(11) NULL`: só o ID do vídeo (o front já extrai e valida o link).
  O JSON usa `youtubeId`, igual ao localStorage.
- O "tom escolhido" é guardado como `transposicao` (semitons, como no front). O back não
  calcula nomes de tom.
- `origem_id` é o id que a música tinha no localStorage; serve para `/api/importar` não
  duplicar músicas.
- Sanfona: só 80 baixos. O campo `baixos` das configurações só aceita `80`.

### Correções de acordes: violão e sanfona separados

Cada usuário pode ter uma correção por acorde **e por instrumento**: corrigir o Am7 no violão
não muda o Am7 da sanfona. A tabela `correcao_acorde` tem a coluna
`instrumento VARCHAR(7) NOT NULL CHECK (instrumento IN ('violao', 'sanfona'))` e
`UNIQUE (usuario_id, instrumento, simbolo)`. O `simbolo` é o nome do acorde já normalizado
pelo front (♯/♭ viram #/b, sem espaços: `Am7`, `F#m`, `F7M/C`). O desenho da correção vai em
`dados` (JSONB), que o back só valida pelo formato, sem interpretar:

- **Sanfona**: `{"baixos": [{"row": "baixo", "note": "A"}, …], "teclas": [57, 60, 64]}`.
- **Violão**: `{"cordas": [-1, 0, 2, 2, 1, 3], "casaInicial": 1, "pestana": null}`.
  `cordas` tem 6 posições, da 6ª corda (Mi grave) para a 1ª (Mi agudo): `-1` = não tocar,
  `0` = solta, `1..24` = casa apertada. `casaInicial` vai de 1 a 12 (primeira casa do
  desenho, que mostra 5 casas). `pestana` é `null` ou `{"casa": 5, "daCorda": 0, "ateCorda": 5}`,
  com as cordas contadas como em `cordas` (0 = Mi grave, 5 = Mi agudo) e `daCorda < ateCorda`.

No localStorage do front, as correções antigas (de antes do violão, só da sanfona) são
migradas na primeira leitura para `instrumento: "sanfona"`, sem perder nada; o
`/api/importar` recebe já no formato novo.

### Teclas das correções: números MIDI

As teclas da mão direita de uma correção da sanfona são guardadas como **números MIDI** (0 a 127),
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
| POST | `/api/auth/cadastro` | Cria conta e já devolve os tokens (201) | 2 ✓ |
| POST | `/api/auth/login` | Devolve access token (JWT) + refresh token | 2 ✓ |
| POST | `/api/auth/renovar` | Troca o refresh token por um novo par | 2 ✓ |
| POST | `/api/auth/sair` | Revoga a sessão do refresh token (204) | 2 ✓ |
| GET | `/api/eu` | Dados da conta logada | 2 ✓ |
| GET | `/api/musicas?busca=&estilo=` | Lista as músicas do usuário | 3 ✓ |
| POST | `/api/musicas` | Cria música (201) | 3 ✓ |
| GET / PUT / DELETE | `/api/musicas/{id}` | Busca, altera (parcial), apaga (204) | 3 ✓ |
| GET, POST, PUT, DELETE | `/api/repertorios`, `/api/repertorios/{id}` | Repertórios e a ordem das músicas | 3 ✓ |
| GET | `/api/correcoes` | Todas as correções do usuário (violão e sanfona) | 4 ✓ |
| GET / PUT / DELETE | `/api/correcoes/{instrumento}?simbolo=` | Correção de um acorde (`instrumento` = `violao` ou `sanfona`; o símbolo vai na query porque pode ter `/` e `#`, como em `F7M/C` e `F#m`) | 4 ✓ |
| GET | `/api/acordes-sabidos` | Aba Acordes: símbolos marcados como "Já sei" | 4 ✓ |
| PUT / DELETE | `/api/acordes-sabidos?simbolo=` | Marca e desmarca (204) | 4 ✓ |
| GET / PUT | `/api/configuracoes` | Preferências (GET dá 204 se ainda não há) | 4 ✓ |
| POST | `/api/importar` | Leva o localStorage para a conta, em lotes de até 50 músicas, sem duplicar | 4 ✓ |
| GET | `/api/youtube/busca?q=` | Até 5 vídeos do YouTube para a música | ✓ |
| POST | `/api/ocr` | Imagem → texto da cifra | fase 3 |

## Músicas e repertórios

```
POST /api/musicas   {"titulo": "...", "artista": "...", "estilo": "Forró", "tom": "C",
                     "texto": "<cifra>", "youtubeId": "dQw4w9WgXcQ", "favorita": false,
                     "transposicao": 0, "abertaEm": null}
→ 201 {"id": "...", ...os mesmos campos..., "criadoEm": "...", "atualizadoEm": "..."}
```

- O JSON usa os mesmos nomes do `Song` do front. Só `titulo` e `texto` são obrigatórios;
  `artista`, `estilo` e `tom` que faltarem viram texto vazio.
- Limites: `titulo` e `artista` até 200 caracteres, `estilo` até 50, `tom` até 8,
  `texto` até **50 KB em bytes UTF-8**, `youtubeId` só o ID de 11 caracteres (ou nulo),
  `transposicao` de −11 a 11. O corpo de qualquer requisição tem no máximo **512 KB**
  (`413 corpo_grande_demais`), com ou sem `Content-Length`.
- `GET /api/musicas` lista da aberta ou editada mais recentemente para a mais antiga
  (`abertaEm`, ou `atualizadoEm` se nunca foi aberta), como no front. `busca` procura no
  título e no artista sem diferenciar maiúsculas nem acentos; `estilo` filtra pelo estilo.
- `PUT /api/musicas/{id}` é **parcial**, como o `atualizar` do front: só muda o que vier
  no JSON, e `"youtubeId": null` tira o vídeo. `atualizadoEm` só muda quando vem algum
  campo de conteúdo (`titulo`, `artista`, `estilo`, `tom`, `texto`, `youtubeId`); marcar
  favorita, transpor ou abrir não contam como edição.
- O texto da cifra é guardado como veio (o front já tira os caracteres invisíveis).

```
POST /api/repertorios   {"nome": "Festa junina",
                         "musicas": [{"musicaId": "...", "tom": "D"}, {"musicaId": "..."}]}
→ 201 {"id": "...", "nome": "...", "criadoEm": "...", "atualizadoEm": "...",
       "musicas": [{"musicaId": "...", "tom": "D"}, {"musicaId": "...", "tom": null}]}
```

- `musicas` vem na ordem do show. A mesma música pode aparecer mais de uma vez. O `tom` de
  cada item é texto livre (até 8 caracteres) ou nulo para tocar no tom da música; o back
  não interpreta.
- `PUT /api/repertorios/{id}` troca o nome e a **lista inteira**. No PUT, `musicas` é
  obrigatório (para uma troca de nome não apagar a lista); no POST pode faltar.
- Até 500 músicas por repertório. Só entram músicas do próprio usuário: uma música que não
  existe ou é de outra pessoa dá `400 dados_invalidos`, com a mesma mensagem nos dois casos.
- Apagar uma música a tira de todos os repertórios. A lista é ordenada por nome.

### Isolamento entre usuários

Toda consulta filtra pelo id do usuário do token. Música ou repertório de outra pessoa
responde exatamente como um id que não existe (`404 nao_encontrado`). `IsolamentoTest`
cobre: listas, busca, ler, alterar, apagar e usar a música de outra pessoa num repertório;
correções, acordes sabidos e configurações de cada um; e a importação, em que o mesmo id
local em duas contas não faz uma pular a música da outra.

## Correções, acordes sabidos e configurações

```
PUT /api/correcoes/sanfona?simbolo=Am7   {"baixos": [{"row": "menor", "note": "A"}], "teclas": [57, 60, 64]}
PUT /api/correcoes/violao?simbolo=F7M/C  {"cordas": [-1, 3, 3, 2, 1, 0], "casaInicial": 1, "pestana": null}
→ 200 {"instrumento": "violao", "simbolo": "F7M/C", "atualizadaEm": "...", "cordas": [...], ...}
```

- As respostas têm o mesmo formato do `Correcao` do front: os campos do desenho ficam no
  mesmo nível de `instrumento`, `simbolo` e `atualizadaEm`. `GET /api/correcoes` devolve
  todas (dos dois instrumentos).
- Salvar de novo substitui. `DELETE` (voltar ao automático) responde 204 mesmo se não havia
  correção. `GET` de uma correção que não existe dá 404.
- O back confere só o formato: fileira (`contrabaixo`, `baixo`, `maior`, `menor`,
  `setima`), nota da coluna (`A`, `F#`, `Bb`…), teclas MIDI de 0 a 127; no violão, as
  faixas descritas em "Correções de acordes" acima. Campos do outro instrumento são
  ignorados. Não aplica nenhuma regra de sanfona nem de violão.
- O `simbolo` vai na query, sem espaços e com até 40 caracteres, já normalizado pelo front.
  O back compara o texto exato: `Bb7` e `A#7` são correções diferentes (achar a enarmônica
  é lógica musical, fica no front).
- `PUT` e `DELETE /api/acordes-sabidos?simbolo=Am7` marcam e desmarcam (204, podem repetir).
  `GET /api/acordes-sabidos` devolve a lista de símbolos.
- `GET /api/configuracoes` responde **204 sem corpo** enquanto a conta não tem configuração
  salva (o front continua com as do navegador). `PUT` recebe todos os campos:

  ```
  {"instrumento": "sanfona", "baixos": 80, "tema": "light", "tamanhoLetra": 17,
   "acompanhar": false, "velocidade": 2, "repetir": true, "esperaRepetir": 5}
  ```

  `tema` é `light` ou `dark` (os valores do front), `baixos` só aceita 80, `tamanhoLetra`
  vai de 12 a 28 e `velocidade` é a posição do controle de rolagem (0 a 5).
  `repetir` (a rolagem volta ao topo no fim) e `esperaRepetir` (3, 5 ou 10 segundos) são os
  únicos opcionais: se faltarem, valem `true` e `5`.

## Importação do localStorage

O front leva o que está no navegador para a conta em **lotes**:

```
POST /api/importar
{"musicas": [<até 50 Song do localStorage, com o "id" local>],
 "correcoes": [<Correcao do localStorage>], "acordesSabidos": ["Am7", ...],
 "configuracao": {...}}
→ 200 {"musicas": {"importados": 48, "pulados": 2}, "correcoes": {...},
       "acordesSabidos": {...}, "configuracaoImportada": true}
```

- Todos os campos são opcionais. O front manda correções, acordes sabidos e configuração
  no primeiro lote e as músicas de 50 em 50.
- **Limite do corpo: 3 MB** neste endpoint (cabe um lote de 50 músicas de 50 KB). Os outros
  continuam com 512 KB.
- **Repetir não duplica**, seja o lote inteiro, seja depois de cair no meio:
  - músicas: o `id` local vira `origem_id`; quem já tem o mesmo `(usuario, origem_id)` é
    pulado. A música ganha um id novo na conta e guarda `criadoEm`, `atualizadoEm`,
    `abertaEm`, `favorita` e `transposicao` do navegador;
  - correções: fica a mais recente por `atualizadaEm` (a do navegador só substitui a da
    conta se for mais nova);
  - acordes sabidos: junta com os já marcados;
  - configuração: só grava se a conta ainda não tem.
- Cada lote é uma transação: um item inválido recusa o lote inteiro (`400`, com o item na
  mensagem, ex.: `musicas[3].titulo: é obrigatório`) e nada dele é gravado. Os lotes
  anteriores continuam gravados.
- Tudo é gravado com `INSERT … ON CONFLICT`, então dois envios ao mesmo tempo (duas abas)
  também não duplicam.

## Busca de vídeos do YouTube

```
GET /api/youtube/busca?q=Meu xote Fulano
→ 200 [{"youtubeId": "...", "titulo": "...", "canal": "...", "miniatura": "https://i.ytimg.com/...",
        "duracao": "4:12"}]
```

- Com ou sem login; `q` de 2 a 200 caracteres. Só vídeos que podem tocar fora do YouTube.
- Cada busca nova usa uma `search.list` (cota pequena, cerca de 100 por dia para o app todo) e
  uma `videos.list` para as durações dos 5 vídeos (cota geral). Se a das durações falhar, os
  vídeos vêm com `duracao: null`, e a próxima consulta igual tenta só ela de novo.
- **Cache** de 7 dias (até 500 consultas), sem diferenciar maiúsculas, acentos e espaços.
- **Limite** em 24 horas: 30 buscas novas por pessoa com login; 10 por IP sem login (no IPv6,
  por rede /64). As do cache não contam. Um token inválido dá 401, para o front renovar.
- O IP vem do cabeçalho em `CABECALHO_IP` (padrão `X-Forwarded-For`; na Render,
  `CF-Connecting-IP`).
- **Cota esgotada**: `cota_youtube`, sem chamar o YouTube até a meia-noite do Pacífico. O que
  está no cache continua funcionando.
- Cache e contagens ficam em memória e zeram quando a API reinicia.
- `titulo` e `canal` são texto puro (os códigos HTML do YouTube são convertidos); quem mostra
  deve escapar. IDs fora do formato e miniaturas de outros domínios são descartados.

## Como o front se liga

`frontend/src/storage/` tem um repositório por tipo de dado (`songRepository`,
`correcoesRepository`, `acordesRepository`, `configuracoesRepository`), cada um com uma
interface. A cada chamada, com login entra a implementação que chama esta API (endereço em
`VITE_API_URL`); sem login, continua o localStorage. As telas não mudam.

- `storage/sessao.ts`: refresh token e dados da conta no localStorage (todas as abas
  compartilham o login); access token só em memória, repassado às outras abas por
  BroadcastChannel.
- `storage/api.ts`: põe o token, renova uma vez no 401 e repete. Uma renovação por vez, também
  entre abas (Web Locks), para nunca reapresentar um refresh token já trocado. Renovação
  recusada: sai da conta e vai para `/entrar?voltar=…`.
- A tela de editar música guarda um rascunho no aparelho enquanto se digita; ele volta depois
  de entrar de novo.
- `storage/importacao.ts`: no cadastro, leva o aparelho para a conta em lotes de 50
  (`/api/importar`), com barra de progresso. Os dados do aparelho não são apagados.

## Variáveis de ambiente

Listadas em `.env.example`: `DATABASE_URL` (formato JDBC), `DATABASE_USER`,
`DATABASE_PASSWORD`, `CORS_ORIGIN` (um ou mais domínios, separados por vírgula), `PORT`
(local: 18080), `JWT_SECRET` (32+ bytes aleatórios: `openssl rand -base64 48`; sem ela a
API não sobe) e `YOUTUBE_API_KEY` (opcional; o passo a passo para criar está no
`.env.example`) e `CABECALHO_IP` (só em produção; na Render, `CF-Connecting-IP`). Na fase 3, `GEMINI_API_KEY`. Nenhuma chave vai para o repositório.

## Login e tokens

```
POST /api/auth/login   {"email": "...", "senha": "..."}
→ 200 {"token": "<JWT>", "expiraEm": "2026-...Z", "refreshToken": "<opaco>",
       "usuario": {"id": "...", "nome": "...", "email": "..."}}
```

- **Access token**: JWT HS256, 15 minutos, `sub` = id do usuário, emissor `cifrafole`. Vai
  no cabeçalho `Authorization: Bearer <token>`. O front guarda só em memória.
- **Refresh token**: aleatório (32 bytes), 30 dias, guardado no banco só como hash SHA-256.
  O front guarda no localStorage.
- **Rotação**: `/api/auth/renovar` devolve um par novo e o refresh usado deixa de valer.
  Se um refresh já usado for reapresentado, a sessão inteira daquele login é revogada
  (os outros aparelhos, com logins próprios, continuam). Por isso o front deve fazer uma
  renovação por vez, mesmo com várias abas abertas.
- Falha de renovação: `401 {"codigo": "sessao_invalida"}` → o front volta para a tela de
  entrar. Token de acesso ausente, vencido ou inválido: `401 {"codigo": "nao_autenticado"}`
  com `WWW-Authenticate: Bearer` → o front tenta renovar uma vez.
- Em `/api/auth/*` o cabeçalho `Authorization` é ignorado (um token vencido não atrapalha).
- Login com e-mail inexistente e com senha errada dá a mesma resposta
  (`credenciais_invalidas`), no mesmo tempo, para não revelar quem tem conta.
- E-mail sem espaços nas pontas e em minúsculas; senha de 8 a 72 caracteres e no máximo
  72 bytes (limite do BCrypt).
- Tokens vencidos são apagados uma vez por dia.
- **Limite de tentativas** em `/api/auth/login` e `/api/auth/cadastro`: 5 por e-mail e 20
  por IP a cada minuto (janela deslizante), cada rota contando à parte. Passou, a resposta é
  `429 {"codigo": "muitas_tentativas", "mensagem": "..."}` com o cabeçalho `Retry-After`
  (segundos). Tentativas recusadas não contam, e pedidos com dados inválidos (400) também
  não. Fica em memória (`LimiteTentativas`), o que basta para uma instância só; os valores
  estão em `cifrafole.limite` no `application.yml`. Atrás do proxy do deploy, o IP vem do
  `X-Forwarded-For` (`server.forward-headers-strategy: native`, que só aceita esse cabeçalho
  vindo de proxies da rede interna).

| Código | HTTP | Quando |
| ------ | ---- | ------ |
| `email_em_uso` | 409 | Cadastro com e-mail que já tem conta |
| `credenciais_invalidas` | 401 | E-mail ou senha incorretos |
| `sessao_invalida` | 401 | Refresh token vencido, revogado, reutilizado ou desconhecido |

## Segurança

Senhas com BCrypt, JWT de validade curta com refresh token rotativo, HTTPS, CORS só para o
domínio do front, API sem sessão nem cookies, contêiner sem root, e cada usuário só acessa
os próprios dados. Testes automatizados (`SegurancaTokenTest`) cobrem: token de outra chave,
adulterado (troca do usuário), sem assinatura (`alg: none`), vencido, de outro emissor, de
conta apagada, e refresh token usado como access token. Login e cadastro têm limite de
tentativas por e-mail e por IP (`LimiteTentativasTest`, `LimiteTentativasApiTest`).
