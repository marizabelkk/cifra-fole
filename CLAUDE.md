# CifraFole

Site de cifras para violão e sanfona. Para cada acorde da cifra, mostra o desenho no braço do violão e os botões da sanfona (mão esquerda, sistema Stradella), além das notas da mão direita. Uso pessoal de um músico que toca os dois instrumentos.

Documentação completa em `docs/`: arquitetura e requisitos, telas de exemplo e design system. Em caso de dúvida, os docs mandam.

## Fases

1. **Fase 1 (pronta): só front-end.** Colar cifra, ver acordes de violão e sanfona, transpor e salvar no localStorage.
2. **Fase 2 (atual): back-end.** Java 21 + Spring Boot 4 + PostgreSQL + JWT. Login e músicas na nuvem.
3. **Fase 3: IA.** Print ou foto da cifra vira texto via Gemini, chamado só pelo back-end.

Não adiante trabalho de fases futuras sem eu pedir.

## Stack

- Front: React 18 + Vite + TypeScript + React Router + Tonal.js + Vitest + Testing Library. Deploy na Vercel.
- Back (fase 2): Spring Boot 4 (a linha 3 parou de receber correções em jun/2026), Spring Data JPA, Flyway, Spring Security com JWT, PostgreSQL.
- Diagramas em SVG feito à mão, sem imagens prontas.

## Regras de arquitetura

- Toda a lógica musical fica no front, em `frontend/src/music/`. O back-end só guarda dados e nunca interpreta cifras.
- A cifra é salva como veio, depois de remover os caracteres invisíveis. A estrutura é recalculada ao abrir a música.
- `storage/songRepository.ts` tem a mesma interface na fase 1 (localStorage) e na fase 2 (API). As telas não sabem de onde vêm os dados.
- Todas as regras da sanfona ficam só em `music/accordion.ts`. Nunca espalhe regras de sanfona por componentes.

## Sanfona

- Padrão: **80 baixos**, com 16 colunas × 5 fileiras: contrabaixo, baixo, maior, menor e sétima. Não tem fileira de diminutos.
- Só o modelo de 80 baixos é suportado. Outros layouts continuam fora do escopo.
- As regras estão na tabela "Regras da sanfona" dos docs. Quem toca revisa essa tabela, então não invente regras novas. Se um acorde não estiver coberto, mostre as notas na mão direita e me avise.
- Notas por extenso em português: Dó, Ré, Mi, Fá, Sol, Lá, Si.

## Cifra

- Formato de entrada: o do Cifra Club, com a linha de acordes em cima e a letra embaixo, e seções entre colchetes.
- Sempre remova U+200B, BOM, NBSP e similares antes de processar.
- A posição de cada acorde sobre a sílaba deve ser preservada. A cifra é exibida em fonte monoespaçada (JetBrains Mono).
- Não fazer scraping de sites de cifra nem embutir letras de terceiros no código. A música de exemplo do app é "Sanfona na Varanda", que é original.

## Visual

- Siga o design system CifraFole: tokens em `theme/tokens.css`, temas claro e escuro, fontes Plus Jakarta Sans, Inter e JetBrains Mono.
- Use só os tokens de cor. Não coloque hex soltos em componentes.
- Contraste 4.5:1 nos dois temas, alvos de toque de pelo menos 44px e `aria-label` em botões só com ícone.
- Sem emoji, gradientes ou sombras na interface (exceto a gaveta do celular).
- Interface em português do Brasil.

## Como trabalhar

- Antes de mudanças grandes, mostre um plano curto e espere aprovação.
- Escreva testes para tudo em `music/`. Rode `npm test` e `npm run build` antes de dizer que terminou.
- Segredos só em variáveis de ambiente. Mantenha o `.env.example` atualizado e nunca faça commit de `.env`.
- Faça commit ao fim de cada etapa ou funcionalidade pronta, com os testes e o build passando, sem eu precisar pedir. Confira antes que nenhum `.env` ou `.env.local` entra.
- Mudanças pequenas e focadas. Não refatore o que não foi pedido.
