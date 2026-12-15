# Deploy do CifraFole

Ordem: **GitHub → Neon (banco) → Render (API) → Vercel (site) → CORS_ORIGIN → testes**.
Cada passo usa um endereço que sai do anterior.

Nomes de botões e limites conferidos na documentação oficial em 15/12/2026. Os painéis mudam;
se um nome não bater, procure o mais parecido.

## Limites dos planos gratuitos

| Serviço | Limite | O que muda para o CifraFole |
| --- | --- | --- |
| [Render](https://render.com/docs/free) | 512 MB de RAM, 0,1 CPU, 750 horas por mês. Dorme após 15 min sem uso | O primeiro acesso depois de um tempo parado demora uns 2 minutos. O site mostra "Acordando o servidor…" |
| [Neon](https://neon.com/faqs/free-plan-limits-and-quotas) | 1 GB por projeto, 100 horas de processamento por mês (cerca de 400 h no tamanho mínimo). Dorme após 5 min | Sobra para uso pessoal. Acorda sozinho |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | 100 GB de tráfego e 100 deploys por dia | Só para uso pessoal, sem fins comerciais |
| [YouTube](https://developers.google.com/youtube/v3/determine_quota_cost) | Cerca de 100 buscas por dia | Vale para o site inteiro, com e sem login |

Não use o PostgreSQL gratuito da Render: ele expira em 30 dias. Por isso o banco fica no Neon.

## 1. GitHub

1. Em <https://github.com/new>, crie o repositório `cifrafole` **vazio**: sem README, `.gitignore`
   nem licença.
2. Na pasta do projeto, no Git Bash:

   ```bash
   git remote add origin https://github.com/SEU-USUARIO/cifrafole.git
   git push -u origin master
   ```

Se o repositório for público, ficam públicos também o e-mail dos commits e os PDFs de `docs/`.

## 2. Neon: o banco

1. Em <https://console.neon.tech>, clique em **New Project**.
2. **Project name**: `cifrafole`. **Region**: **AWS US East (N. Virginia)**. A região não pode ser
   trocada depois, e a API precisa ficar perto do banco.
3. Clique em **Create project** e depois em **Connect**.
4. Na janela **Connect to your branch**, **desligue Connection pooling**. O endereço não pode
   ter `-pooler`, porque as migrações usam travas que o pooler não mantém.
5. Copie a URL e separe em três partes:

   ```
   postgresql://neondb_owner:SENHA@ep-abc-123.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
                └── usuário ─┘ └senha┘ └──────────── host ────────────┘ └banco┘
   ```

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL` | `jdbc:postgresql://ep-abc-123.us-east-1.aws.neon.tech/neondb?sslmode=require` |
   | `DATABASE_USER` | `neondb_owner` |
   | `DATABASE_PASSWORD` | a senha |

   Na `DATABASE_URL`, o começo vira `jdbc:postgresql://`, o trecho `usuario:senha@` sai e o final
   fica só com `?sslmode=require`.

As tabelas são criadas sozinhas quando a API sobe.

## 3. Render: a API

1. Gere uma chave **nova** para produção, diferente da local, no Git Bash:

   ```bash
   openssl rand -base64 48
   ```

2. Em <https://dashboard.render.com>, clique em **New > Web Service**, conecte o GitHub e escolha
   o repositório.
3. Preencha:

   | Campo | Valor |
   | --- | --- |
   | Name | `cifrafole-api` |
   | Region | **Virginia, USA** (também não muda depois) |
   | Branch | `master` |
   | Language | **Docker** |
   | Root Directory | `backend` |
   | Plano | **Free** |

   Se **Root Directory** não aparecer no formulário, use **Dockerfile Path** `backend/Dockerfile` e
   **Docker Build Context Directory** `backend`.
4. Em **Advanced**, ponha **Health Check Path** = `/actuator/health/liveness`.
5. Adicione as variáveis de ambiente:

   | Variável | Valor |
   | --- | --- |
   | `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD` | as do passo 2 |
   | `JWT_SECRET` | a chave que você acabou de gerar |
   | `CORS_ORIGIN` | `https://provisorio.invalid`, trocado no passo 5 |
   | `YOUTUBE_API_KEY` | a chave do Google Cloud |
   | `CABECALHO_IP` | `CF-Connecting-IP` |

   `PORT` não precisa: a Render define a dela. `CABECALHO_IP` é necessária porque a Render fica
   atrás da Cloudflare. Sem ela, pessoas diferentes dividem o mesmo limite de buscas e de login.
6. Clique em **Deploy web service** e espere o log mostrar `Started CifrafoleApplication`.
7. Abra `https://SEU-SERVICO.onrender.com/actuator/health`. Deve aparecer `"status":"UP"`. Esse
   endereço confere também o banco.

## 4. Vercel: o site

1. Em <https://vercel.com/dashboard>, clique em **Create New > Project** e em **Import** ao lado do
   repositório.
2. Em **Root Directory**, clique em **Edit** e escolha `frontend`. O Vite é detectado sozinho.
3. Em **Environment Variables**, adicione `VITE_API_URL` = `https://SEU-SERVICO.onrender.com`.
4. Clique em **Deploy** e anote o endereço de produção, como `https://cifrafole.vercel.app`.

O `VITE_API_URL` entra no site durante o build e é público. Se mudar, refaça o deploy em
**Deployments > ⋯ > Redeploy**. O [vercel.json](../frontend/vercel.json) já manda todas as rotas para o
`index.html`.

## 5. Ligar os dois: CORS_ORIGIN

1. Na Render, abra o serviço e vá em **Environment**.
2. Troque `CORS_ORIGIN` pelo endereço de produção da Vercel, com `https://` e **sem barra no fim**.
3. Salve com **Save and deploy** e espere terminar.

Só esse domínio consegue usar a API pelo navegador. As prévias da Vercel têm outro endereço, então
nelas o login não funciona.

## 6. Testar

1. **API**: `/actuator/health` responde `"status":"UP"`.
2. **CORS**, no Git Bash. O primeiro comando mostra `access-control-allow-origin`; o segundo, nada:

   ```bash
   API=https://SEU-SERVICO.onrender.com
   curl -si $API/actuator/health/liveness -H "Origin: https://SEU-APP.vercel.app" | grep -i allow-origin
   curl -si $API/actuator/health/liveness -H "Origin: https://outro-site.com" | grep -i allow-origin
   ```

3. **Cadastro**: crie uma conta no site, salve uma música e recarregue a página. Ela continua lá.
4. **Outro aparelho**: entre com a mesma conta no celular. A música aparece.
5. **Busca de vídeo**: em **Nova música**, preencha título e artista e clique em **Buscar vídeo**. Saia da
   conta e teste de novo: funciona igual. Repetir a mesma busca vem do cache e não gasta cota.
6. **Rotas**: recarregue a página em `/acordes`. Não pode dar 404.
7. **Servidor dormindo**: espere uns 20 minutos sem usar e abra **Entrar**. Aparece
   "Acordando o servidor…", que some sozinho.

## Se algo der errado

| Sintoma | Causa provável |
| --- | --- |
| "Acordando o servidor…" por 4 minutos, com `/actuator/health` em `UP` | `CORS_ORIGIN` diferente do endereço do site (barra no fim, `http`, endereço de prévia) |
| A API não sobe e o log fala em `JWT_SECRET` | Variável vazia ou com menos de 32 bytes |
| A API não sobe e o log fala em conexão ou senha | `DATABASE_URL` sem `jdbc:`, com usuário e senha dentro, ou senha errada |
| Login falha na hora, sem chamar a Render | `VITE_API_URL` faltando. Corrija e refaça o deploy |
| "Não foi possível buscar vídeos agora" | `YOUTUBE_API_KEY` ausente ou chave com restrição errada. Ela deve ser restrita por **API** (YouTube Data API v3), não por site |

Evite serviços que chamam a API o dia todo para ela não dormir: eles gastam as 750 horas da Render,
que valem para todos os seus serviços gratuitos juntos.

## Segurança antes de publicar

- [ ] `git ls-files | grep .env` mostra só arquivos `.env.example`.
- [ ] O `JWT_SECRET` de produção é novo e não está em nenhum arquivo do projeto.
- [ ] A chave do YouTube está restrita à YouTube Data API v3.
- [ ] `CORS_ORIGIN` tem só o domínio da Vercel, sem `localhost`.
- [ ] O teste de CORS do passo 6 recusa o outro site.
- [ ] As contas do GitHub, Neon, Render, Vercel e Google têm verificação em duas etapas.
