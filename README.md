# CifraFole

App de cifras para violão e sanfona: cole a cifra (formato Cifra Club), veja os acordes
de violão e os baixos da sanfona (sistema Stradella), transponha o tom e guarde as músicas.

```
cifrafole/
├─ docs/       requisitos, telas e design system (PDF)
├─ frontend/   fase 1 — React + Vite + TypeScript (pronto)
└─ backend/    fase 2 — Java + Spring Boot + PostgreSQL (ainda não implementado)
```

## Como rodar (fase 1)

Precisa do Node.js 20 ou mais novo.

```powershell
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173. Na primeira vez aparece a música de exemplo "Sanfona na Varanda".

Outros comandos, dentro de `frontend/`:

| Comando              | O que faz                                    |
| -------------------- | -------------------------------------------- |
| `npm test`           | roda os testes (Vitest) uma vez              |
| `npm run test:watch` | roda os testes a cada alteração              |
| `npm run build`      | checa os tipos e gera o site em `dist/`      |
| `npm run preview`    | serve o `dist/` para conferir antes de publicar |

Para testar no celular na mesma rede Wi-Fi: `npm run dev -- --host` e abra o endereço
"Network" que aparece no terminal.

## O que a fase 1 faz

- Colar a cifra, limpar caracteres invisíveis (U+200B, BOM, NBSP...) e mostrar a prévia do que foi reconhecido
- Cifra com fonte monoespaçada, acordes clicáveis e na coluna certa
- Modo por instrumento (Violão | Sanfona, salvo para todas as músicas). Violão: braço do violão (SVG). Sanfona: teclado de referência da mão direita (SVG com 17 teclas brancas, de Dó3 a Mi5; acordes em posição fundamental com a tônica na oitava 3, inversões respeitam a nota depois da barra, e marcador nas notas que só a mão direita toca) e baixos da mão esquerda (SVG desenhado como a sanfona de 80 baixos: todas as notas, botões em diagonal, furinho no Dó e X em Mi♭ e Mi; no celular a área rola)
- Acorde atual ("Agora") e próximo ("Depois"). O painel muda quando você toca num acorde. Com a opção "Acompanhar acordes sozinho" (desligada por padrão), durante a rolagem o acorde da linha a 1/3 da tela vira o atual, conferido no máximo 4 vezes por segundo
- "Este acorde está errado?": no modo Sanfona, marque os botões dos baixos e as teclas certos e salve. A correção fica guardada pelo nome do acorde (ex.: Am7) e vale em todas as músicas, com o selo "Sua versão" e a opção "Voltar ao automático"
- Transpor meio tom por vez (Tonal.js), com a transposição salva na música
- Tamanho da letra, rolagem automática, tema claro/escuro
- Vídeo do YouTube na música (opcional): no computador, o player fica no canto; no celular, no topo. Play e pause só ligam e desligam a rolagem; a velocidade é a do controle, igual a sem vídeo. Rolar com o dedo não é desfeito. Se o dono não permitir o vídeo fora do YouTube, aparece "Abrir no YouTube".
- Biblioteca com busca, filtro por estilo e favoritas; editar e apagar
- Tudo guardado no navegador (localStorage), funciona sem internet depois de aberto

## Pendências para revisar

- **Outros modelos de sanfona não são suportados.** O app está configurado para a sanfona
  de 80 baixos do músico.
- **Conferir a tabela da sanfona.** Todas as regras estão em
  `frontend/src/music/accordion.ts` (com comentário no topo) e cada uma tem um teste em
  `accordion.test.ts`. Pontos que merecem atenção especial:
  - **Lista de notas dos baixos:** 80 baixos Dó♭ … Sol♯ (Dó na 8ª posição, marcas nas posições 5, 8 e 12), em `LAYOUTS` em `frontend/src/music/accordion.ts`.
  - Diminuto em 80 baixos: baixo + botão de sétima um tom acima (Cdim → Ré7) e Mi♭ na mão direita.
  - Botão de sétima tratado como acorde completo (com a quinta). Em algumas sanfonas
    ele não tem a quinta; se for o caso, ajustar `BUTTON_INTERVALS`.
  - Acordes sem regra na tabela (meio-diminuto como Bm7(b5), aumentado, sus2, 7(4), 5):
    o app mostra só o baixo, todas as notas na mão direita e um aviso. Falta definir a regra.
  - "A quinta justa pode faltar" quando há botão: é o que faz G6 = baixo Sol + Mi menor
    sem o Ré na mão direita, como na tabela dos docs.
- **Convenções de cifra adotadas:** C4 = sus4; C9 e C2 = add9 (sem sétima); C° e Cdim =
  diminuto com sétima diminuta; 7M, M7, maj7 e 7+ = sétima maior.
