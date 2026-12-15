# CifraFole — front-end

React 18 + Vite + TypeScript. Toda a lógica musical roda no navegador.
Como rodar: veja o README da raiz (`npm install`, `npm run dev`, `npm test`).

```
src/
  app/         rotas, layout, preferências (tema, instrumento, tamanho da letra), hooks
  pages/       Biblioteca (/), Musica (/musica/:id), EditarMusica (/nova, /musica/:id/editar),
               Artista (/artista/:nome), Acordes (/acordes), Entrar (/entrar)
  components/  desenhos dos acordes, cifra, cabeçalho, busca de vídeo, avisos
  music/       lógica musical pura, sem React, toda com testes:
    sanitize.ts    limpa caracteres invisíveis
    chords.ts      lê acordes na notação brasileira; nomes em português
    parser.ts      seções, linhas de acordes (com coluna), letra e blocos de tablatura
    transpose.ts   transposição e tom provável (Tonal.js)
    guitar.ts      formas do violão (tabela + pestanas móveis)
    accordion.ts   REGRAS DA SANFONA (Stradella, só 80 baixos) — para revisão de quem toca
    __fixtures__/  cifras reais usadas nos testes
  storage/     repositórios (localStorage sem login, API com login), sessão, importação,
               espera do servidor (servidor.ts) e a música de exemplo
  video/       player e busca do YouTube
  theme/       tokens.css (design system, claro/escuro) e app.css
```

O ChordSheetJS não foi usado: ele não reconhece a notação brasileira (F7M, C4), nem linhas
como `( C9 C C4 )`, e não guarda a coluna exata de cada acorde. O parser é próprio.

Deploy na Vercel: `vercel.json` já redireciona as rotas para o `index.html`. Passo a passo em
[docs/DEPLOY.md](../docs/DEPLOY.md).

Para testar no celular na mesma rede Wi-Fi: `npm run dev -- --host` e abra o endereço "Network".

## Servidor dormindo

No plano gratuito a API dorme sem uso. Se ela não responde há mais de 10 minutos, `storage/servidor.ts`
pergunta antes em `/actuator/health/liveness` e só então a chamada é enviada, uma vez só (repetir uma
renovação derrubaria o login). Depois de 2 segundos de espera aparece "Acordando o servidor…", e
depois de 4 minutos a chamada desiste. Sem internet, o erro aparece logo.

## Regras da sanfona

Sanfona de 80 baixos, sistema Stradella. Esta tabela acompanha `src/music/accordion.ts`; quem toca
revisa.

| Acorde | Mão esquerda | Mão direita |
| --- | --- | --- |
| Maior (C) | Baixo da nota + botão maior | — |
| Menor (Am) | Baixo + botão menor | — |
| Sétima (G7) | Baixo + botão de sétima | — |
| Menor com sétima (Am7) | Baixo Lá + botão Dó maior | — |
| Sexta (G6) | Baixo Sol + botão Mi menor | — |
| Sétima maior (F7M) | Baixo Fá + botão Lá menor | — |
| Invertido, com o contrabaixo na coluna do botão (G/B, C/E, D/F♯) | Contrabaixo da nota depois da barra + botão do acorde, na mesma coluna (G/B: contrabaixo Si + botão Sol maior). Alternativa: o baixo comum | — |
| Invertido, nos outros casos (C/G, Am/C) | Baixo da nota depois da barra + botão do acorde. Alternativa: o contrabaixo da mesma nota, quando existir | — |
| Sétima maior invertida (F7M/C) | Baixo Dó + botão Fá maior | Mi |
| Quarta (C4) | Baixo Dó, sem botão de acorde | Dó, Fá, Sol |
| Nona (C9) | Baixo Dó + botão Dó maior | Ré |
| Diminuto (Cdim) | Baixo Dó + botão Ré com sétima | Mi♭ |

O contrabaixo de cada coluna é a terça maior da nota (coluna Dó → contrabaixo Mi).

## Pendências para revisar

- **Outros modelos de sanfona não são suportados.** O app está configurado para a sanfona
  de 80 baixos do músico.
- **Conferir a tabela da sanfona.** Todas as regras estão em
  `src/music/accordion.ts` (com comentário no topo) e cada uma tem um teste em
  `accordion.test.ts`. Pontos que merecem atenção especial:
  - **Lista de notas dos baixos:** 80 baixos Dó♭ … Sol♯ (Dó na 8ª posição), em `LAYOUTS` em `src/music/accordion.ts`.
  - **Botões marcados, conferidos na sanfona:** furinho no Dó; ✕ no Mi (4 botões acima do Dó) e no Mi♭ (3 abaixo). Ficam em `FURINHO` e `MARCADOS`, em `src/components/BaixosSanfona.tsx`, e valem para o desenho completo e para o trecho.
  - Diminuto em 80 baixos: baixo + botão de sétima um tom acima (Cdim → Ré7) e Mi♭ na mão direita.
  - Botão de sétima tratado como acorde completo (com a quinta). Em algumas sanfonas
    ele não tem a quinta; se for o caso, ajustar `BUTTON_INTERVALS`.
  - Acordes sem regra na tabela (meio-diminuto como Bm7(b5), aumentado, sus2, 7(4), 5):
    o app mostra só o baixo, todas as notas na mão direita e um aviso. Falta definir a regra.
  - "A quinta justa pode faltar" quando há botão: é o que faz G6 = baixo Sol + Mi menor
    sem o Ré na mão direita, como na tabela dos docs.
- **Convenções de cifra adotadas:** C4 = sus4; C9 e C2 = add9 (sem sétima); C° e Cdim =
  diminuto com sétima diminuta; 7M, M7, maj7 e 7+ = sétima maior.
