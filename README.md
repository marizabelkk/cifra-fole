# CifraFole

**Cole a cifra e veja como tocar cada acorde, no violão e na sanfona.**

O CifraFole é um site de cifras para quem toca os dois instrumentos. Para cada acorde da música,
ele desenha o braço do violão, as teclas da mão direita da sanfona e os botões da mão esquerda
(80 baixos, sistema Stradella). Dá para transpor o tom, acompanhar com rolagem automática e
guardar as músicas no aparelho ou na conta.

**No ar:** <https://cifra-fole.vercel.app> (no primeiro acesso, o servidor gratuito pode levar uns 2 minutos para acordar)

![Cifra de "Sanfona na Varanda" no modo sanfona, com teclas e baixos do acorde F7M/C](docs/imagens/sanfona.png)

## Telas

| Violão | Meus acordes |
| --- | --- |
| ![Diagrama do braço do violão](docs/imagens/violao.png) | ![Lista de acordes para aprender](docs/imagens/acordes.png) |
| **Biblioteca** | **Entrar** |
| ![Biblioteca de músicas](docs/imagens/biblioteca.png) | ![Tela de entrar](docs/imagens/entrar.png) |

<img src="docs/imagens/celular.png" alt="Cifra no celular, com a gaveta do acorde atual" width="280">

<!-- TODO (opcional): GIF de transpor o tom e tocar num acorde, em docs/imagens/demo.gif -->

## O que ele faz

- **Lê cifras** no formato de acordes em cima da letra, mantendo cada acorde sobre a sílaba certa.
- **Mostra o acorde nos dois instrumentos**, em desenhos SVG feitos à mão. No caso da sanfona,
  diz qual baixo e qual botão combinar, e quais notas só a mão direita toca.
- **Transpõe** de meio em meio tom e recalcula os desenhos.
- **Aceita correções**: se você toca um acorde de outro jeito, marca a sua versão e ela vale em
  todas as músicas.
- **Ajuda a estudar**: lista os acordes que mais aparecem nas suas músicas e ainda faltam aprender.
- **Busca o vídeo da música** no YouTube e toca ao lado da cifra.
- **Funciona sem conta**, com tudo no navegador. Com conta, as músicas ficam na nuvem, e o
  cadastro leva junto o que já estava no aparelho.

## Stack

| Parte | Tecnologias |
| --- | --- |
| Front-end | React 18, TypeScript, Vite, React Router, Tonal.js |
| Back-end | Java 21, Spring Boot 4, Spring Security (JWT), Spring Data JPA, Flyway |
| Banco | PostgreSQL 17 |
| Testes | Vitest e Testing Library; JUnit e Testcontainers |
| Hospedagem | Vercel (front), Render (API, em Docker), Neon (banco) |

## Arquitetura

```mermaid
flowchart LR
  N["Navegador<br/>React + lógica musical"] -->|JSON + JWT| A["API<br/>Spring Boot"]
  N -->|sem conta| L[("localStorage")]
  A --> B[("PostgreSQL")]
  A -->|busca de vídeos| Y["YouTube Data API"]
```

```
frontend/   site; toda a lógica musical fica em src/music/
backend/    API REST: contas, músicas, correções, importação e busca de vídeos
docs/       requisitos, design system, imagens e guia de deploy
```

Algumas decisões:

- **A lógica musical fica toda no front**, em funções puras e testadas. A API só guarda dados e
  nunca interpreta cifras. Por isso o app funciona sem conta.
- **As telas não sabem de onde vêm os dados.** Os repositórios têm uma interface só, com uma
  versão para o navegador e outra para a API.
- **Login com renovação rotativa.** O token de acesso dura 15 minutos e fica só em memória. O de
  renovação é trocado a cada uso, e reapresentar um já usado derruba aquele login.
- **Importação que pode ser repetida.** Se a internet cair no meio, tentar de novo não duplica nada.
- **Cota do YouTube protegida** por cache, limite por pessoa e por IP, e a chave só no servidor.
- **Servidor gratuito que dorme.** O front percebe, avisa "Acordando o servidor…" e envia o
  pedido quando a API volta. A imagem Docker grava as classes já carregadas (AppCDS): com 0,1 CPU,
  a partida caiu de 324 para 103 segundos.

## Como rodar

Precisa de Node.js 22 ou mais novo, JDK 21 e Docker.

**Só o front**, com tudo no navegador:

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

**Completo**, com contas e nuvem. No Windows, use o Git Bash.

```bash
# 1. Banco e API
cd backend
cp .env.example .env          # preencha DATABASE_PASSWORD e JWT_SECRET
docker compose up -d          # PostgreSQL na porta 5432
./mvnw spring-boot:run        # API em http://localhost:18080

# 2. Front, em outro terminal
cd frontend
cp .env.example .env.local    # aponta para a API local
npm install
npm run dev
```

A `YOUTUBE_API_KEY` é opcional: sem ela, só a busca de vídeos fica indisponível. O
[.env.example](backend/.env.example) explica como criar cada valor.

## Testes

São mais de 700, entre front e back.

```bash
cd frontend && npm test && npm run build
cd backend && ./mvnw test     # sobe um PostgreSQL próprio; precisa do Docker ligado
```

## Mais detalhes

- [Guia de deploy](docs/DEPLOY.md)
- [API: rotas, erros, modelo de dados e segurança](backend/README.md)
- [Front-end: pastas e regras da sanfona](frontend/README.md)

<!-- TODO: seu nome e links (LinkedIn, portfólio) -->
