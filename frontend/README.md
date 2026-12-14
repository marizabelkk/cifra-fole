# CifraFole — front-end

React 18 + Vite + TypeScript. Toda a lógica musical roda no navegador.
Como rodar: veja o README da raiz (`npm install`, `npm run dev`, `npm test`).

```
src/
  app/         rotas, layout, preferências (tema, nº de baixos, tamanho da letra), hooks
  pages/       Biblioteca (/), Musica (/musica/:id), EditarMusica (/nova, /musica/:id/editar)
  components/  Cifra, PainelAcorde, DiagramaViolao, BaixosSanfona, Icon
  music/       lógica musical pura, sem React, toda com testes:
    sanitize.ts    limpa caracteres invisíveis
    chords.ts      lê acordes na notação brasileira; nomes em português
    parser.ts      seções, linhas de acordes (com coluna) e letra
    transpose.ts   transposição e tom provável (Tonal.js)
    guitar.ts      formas do violão (tabela + pestanas móveis)
    accordion.ts   REGRAS DA SANFONA (Stradella 80/120 baixos) — para revisão de quem toca
    __fixtures__/  cifras reais usadas nos testes
  storage/     songRepository (localStorage na fase 1; API na fase 2) e a música de exemplo
  theme/       tokens.css (design system, claro/escuro) e app.css
```

O ChordSheetJS não foi usado: ele não reconhece a notação brasileira (F7M, C4), nem linhas
como `( C9 C C4 )`, e não guarda a coluna exata de cada acorde. O parser é próprio.

Deploy na Vercel: `vercel.json` já redireciona as rotas para o `index.html`.
