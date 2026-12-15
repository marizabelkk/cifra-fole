/**
 * ============================================================================
 *  REGRAS DA SANFONA — MÃO ESQUERDA, SISTEMA STRADELLA
 * ============================================================================
 *
 * Todas as decisões sobre "que botões apertar" estão NESTE arquivo, para
 * quem toca poder revisar. Os testes em accordion.test.ts mostram cada regra
 * com um exemplo (Am7, G6, F7M, G/B, C4, C9, Cdim...).
 *
 * Teclado:
 * - 80 baixos: 16 colunas × 5 fileiras (contrabaixo, baixo, maior, menor, sétima).
 *   NÃO tem fileira de diminutos.
 * - Este app usa exclusivamente a sanfona de 80 baixos.
 * - As colunas seguem o ciclo de quintas (… Si♭ Fá Dó Sol Ré …).
 * - O contrabaixo de cada coluna é a terça maior da nota (coluna Dó → Mi).
 *
 * Regras (R = tônica do acorde):
 *   Maior (C)          baixo R + botão maior R
 *   Menor (Am)         baixo R + botão menor R
 *   Sétima (G7)        baixo R + botão de sétima R
 *   Menor c/ 7 (Am7)   baixo R + botão maior da terça menor   (Am7 → Dó maior)
 *   Sexta (G6)         baixo R + botão menor da sexta         (G6 → Mi menor)
 *   7M (F7M)           baixo R + botão menor da terça maior   (F7M → Lá menor)
 *   Diminuto, 80       baixo R + botão de sétima um tom acima (Cdim → Ré7)
 *   Quarta (C4)        só o baixo R, sem botão; notas na mão direita
 *   Invertido (X/Y)    baixo Y + botão do acorde X. Quando o contrabaixo da MESMA
 *                      coluna do botão toca a nota Y, usa o contrabaixo, que fica
 *                      vizinho (G/B → contrabaixo Si + Sol maior; C/E → contrabaixo
 *                      Mi + Dó maior), e o baixo comum vira a alternativa.
 *                      Se o botão escolhido
 *                      dependia do baixo para soar a tônica de X (Am7, G6,
 *                      F7M...), usa o botão maior/menor/sétima de X e o resto
 *                      vai para a mão direita (F7M/C → baixo Dó + Fá maior; mão direita Mi).
 *                      Nos outros casos, a alternativa é o contrabaixo da nota Y,
 *                      quando existir.
 *
 * Teclado da mão direita (desenho, rightHandKeys): todas as notas do acorde,
 * com as de "mão direita" abaixo marcadas como extras. Sem barra, posição
 * fundamental; com barra (X/Y), começa pela nota Y (ver keyboard.ts).
 *
 * Mão direita: as notas do acorde que nem o baixo nem o botão tocam
 * (assim C9 = Dó maior + Ré; D7(9) = Ré7 + Mi; Am6 = Lá menor + Fá♯).
 *   - Se não há botão de acorde, a mão direita faz o acorde inteiro (C4 → Dó, Fá, Sol).
 *   - A quinta justa pode faltar quando há botão (G6 = baixo Sol + Mi menor, sem o Ré),
 *     como na tabela dos docs.
 *
 * Correções de quem toca ("Este acorde está errado?"): quando existe uma correção
 * salva para o nome do acorde, ela vale NO LUGAR da regra automática
 * (accordionFingering e rightHandKeys recebem a correção). Ver correctedFingering.
 *
 * Acordes SEM regra na tabela (meio-diminuto, aumentado, sus2, 5...): só o baixo,
 * todas as notas na mão direita e um aviso no painel, para quem toca decidir a regra.
 *
 * Notas dos botões: aqui cada botão é tratado como o acorde completo
 * (maior: 1-3-5; menor: 1-♭3-5; sétima: 1-3-5-♭7).
 * Em muitas sanfonas os botões de sétima não têm a quinta;
 * se for o caso da sanfona dele, ajuste BUTTON_INTERVALS.
 */
import { Note } from 'tonal';
import { chordNotes, chroma, ptNote, type Chord } from './chords';
import { fitToRange, placeExtra, voiceChord } from './keyboard';

export type BassCount = 80;
export const DEFAULT_BASS_COUNT: BassCount = 80;

export type ButtonRow = 'maior' | 'menor' | 'setima';
export type Row = 'contrabaixo' | 'baixo' | ButtonRow;

export const ROW_LABEL: Record<Row, string> = {
  contrabaixo: 'Contrabaixo',
  baixo: 'Baixo',
  maior: 'Maior',
  menor: 'Menor',
  setima: 'Sétima',
};

/** Colunas da sanfona de 80 baixos, de cima para baixo (ciclo de quintas). */
const COLUMNS_80 = [
  'Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#',
];

export interface AccordionLayout {
  basses: BassCount;
  rows: Row[];
  /** Nota de cada coluna (fileira "baixo"). */
  columns: string[];
}

export const LAYOUTS: Record<BassCount, AccordionLayout> = {
  80: {
    basses: 80,
    rows: ['contrabaixo', 'baixo', 'maior', 'menor', 'setima'],
    columns: COLUMNS_80, // Dó♭ … Sol♯ (16 colunas; Dó na 8ª posição)
  },
};

/** Intervalos que cada botão de acorde toca, a partir da nota da coluna. */
export const BUTTON_INTERVALS: Record<ButtonRow, string[]> = {
  maior: ['1P', '3M', '5P'],
  menor: ['1P', '3m', '5P'],
  setima: ['1P', '3M', '5P', '7m'],
};

/** O contrabaixo de cada coluna é a terça maior da nota da coluna. */
export const COUNTERBASS_INTERVAL = '3M';
export interface Press {
  row: Row;
  /** Índice da coluna no layout. */
  column: number;
  /** Nota da coluna (fileira "baixo"), como está no teclado. */
  columnNote: string;
  /** Nota que o botão toca (para contrabaixo, a terça da coluna). */
  note: string;
}

export interface AccordionFingering {
  symbol: string;
  bass: Press | null;
  /** Alternativa para baixo invertido: a mesma nota na outra fileira (baixo ou contrabaixo). */
  altBass: Press | null;
  buttons: Press[];
  /** Notas para a mão direita, na grafia do acorde. */
  rightHand: string[];
  /** Ex.: "Baixo Dó + botão Fá maior". */
  description: string;
  /** Ex.: "Ou baixo Si", "Ou contrabaixo Dó, na coluna Lá♭". */
  altDescription: string | null;
  warnings: string[];
  /** true quando vem de uma correção de quem toca ("Sua versão"). */
  corrigido?: boolean;
}

/**
 * Correção salva por quem toca: os botões dos baixos (fileira + nota da coluna,
 * para continuar valendo se a ordem das colunas mudar) e as teclas da mão
 * direita (MIDI).
 */
export interface AccordionCorrection {
  baixos: { row: Row; note: string }[];
  teclas: number[];
}

/* ------------------------------------------------------------------ */

/**
 * Coluna de uma nota. Se a nota aparece duas vezes (enarmônicos, ex.: Sol♭ e Fá♯),
 * usa a coluna com a mesma grafia; se nenhuma tiver, a mais perto do Dó.
 */
function columnFor(layout: AccordionLayout, note: string): number {
  const exact = layout.columns.indexOf(note);
  if (exact >= 0) return exact;
  const c = chroma(note);
  const center = layout.columns.indexOf('C');
  let best = -1;
  layout.columns.forEach((col, i) => {
    if (chroma(col) !== c) return;
    if (best < 0 || Math.abs(i - center) < Math.abs(best - center)) best = i;
  });
  return best;
}

function counterbassColumnFor(layout: AccordionLayout, note: string): number {
  const c = chroma(note);
  const center = layout.columns.indexOf('C');
  let best = -1;
  layout.columns.forEach((col, i) => {
    if (chroma(Note.transpose(col, COUNTERBASS_INTERVAL)) !== c) return;
    if (best < 0 || Math.abs(i - center) < Math.abs(best - center)) best = i;
  });
  return best;
}

function press(layout: AccordionLayout, row: Row, column: number): Press {
  const columnNote = layout.columns[column];
  const note = row === 'contrabaixo' ? Note.transpose(columnNote, COUNTERBASS_INTERVAL) : columnNote;
  return { row, column, columnNote, note };
}

export function buttonNotes(row: Row, columnNote: string): string[] {
  if (row === 'baixo') return [columnNote];
  if (row === 'contrabaixo') return [Note.transpose(columnNote, COUNTERBASS_INTERVAL)];
  return BUTTON_INTERVALS[row].map((iv) => Note.transpose(columnNote, iv));
}

interface ButtonChoice {
  row: ButtonRow;
  /** Nota do botão (em relação à tônica do acorde). */
  note: string;
}

const at = (root: string, iv: string) => Note.transpose(root, iv);

/** O acorde tem regra na tabela da sanfona? (sem regra: tudo na mão direita + aviso) */
export function hasRule(chord: Chord): boolean {
  if (chord.triad === 'maior' || chord.triad === 'menor') return true;
  if (chord.triad === 'diminuto') return chord.seventh !== '7m'; // meio-diminuto: sem regra
  if (chord.triad === 'sus4') return chord.seventh === null; // C4 está na tabela; C7(4) não
  return false;
}

/** Escolha do botão para o acorde em posição fundamental. */
export function chooseButton(chord: Chord): ButtonChoice | null {
  if (!hasRule(chord)) return null;
  const R = chord.root;
  switch (chord.triad) {
    case 'maior':
      if (chord.seventh === '7m') return { row: 'setima', note: R };
      if (chord.seventh === '7M') return { row: 'menor', note: at(R, '3M') };
      if (chord.sixth) return { row: 'menor', note: at(R, '6M') };
      return { row: 'maior', note: R };
    case 'menor':
      if (chord.seventh === '7m') return { row: 'maior', note: at(R, '3m') };
      return { row: 'menor', note: R };
    case 'diminuto':
      return { row: 'setima', note: at(R, '2M') }; // 80 baixos: sem fileira de diminutos
    default:
      return null; // quarta (C4): só o baixo, por regra
  }
}

/** Botão "básico" do acorde, que sempre contém a tônica (usado em inversões). */
function basicButton(chord: Chord): ButtonChoice | null {
  const R = chord.root;
  switch (chord.triad) {
    case 'maior':
      return chord.seventh === '7m' ? { row: 'setima', note: R } : { row: 'maior', note: R };
    case 'menor':
      return { row: 'menor', note: R };
    case 'diminuto':
      if (chord.seventh === '7m') return null;
      return { row: 'setima', note: at(R, '2M') };
    default:
      return null;
  }
}

const ROW_WORD: Record<ButtonRow, string> = {
  maior: 'maior',
  menor: 'menor',
  setima: 'com sétima',
};

export function accordionFingering(
  chord: Chord,
  basses: BassCount = DEFAULT_BASS_COUNT,
  correcao?: AccordionCorrection | null,
): AccordionFingering {
  if (correcao) return correctedFingering(chord, basses, correcao);
  const layout = LAYOUTS[basses];
  const warnings: string[] = [];
  const rightHand: string[] = [];
  const bassNote = chord.bass ?? chord.root;

  // Baixo
  const bassCol = columnFor(layout, bassNote);
  let bass = bassCol >= 0 ? press(layout, 'baixo', bassCol) : null;
  if (!bass) warnings.push(`O baixo ${ptNote(bassNote)} não existe nesta sanfona; toque na mão direita.`);

  // Botão
  let choice = chooseButton(chord);
  if (choice && chord.bass) {
    const covers = buttonNotes(choice.row, choice.note).some((n) => chroma(n) === chroma(chord.root));
    if (!covers) choice = basicButton(chord);
  }

  const buttons: Press[] = [];
  if (choice) {
    const col = columnFor(layout, choice.note);
    if (col >= 0) buttons.push(press(layout, choice.row, col));
    else warnings.push(`O botão ${ptNote(choice.note)} ${ROW_WORD[choice.row]} não existe nesta sanfona.`);
  }

  if (!hasRule(chord)) {
    warnings.push(
      'Este acorde ainda não tem regra na tabela da sanfona: toque o baixo e as notas na mão direita.',
    );
  }

  // Baixo invertido: o contrabaixo da coluna do botão, se tocar a nota da barra (G/B →
  // contrabaixo Si na coluna Sol), com o baixo comum como alternativa. Se não tocar, fica
  // o baixo comum e a alternativa é o contrabaixo da mesma nota, quando existir.
  let altBass: Press | null = null;
  if (chord.bass) {
    const vizinho = buttons.length ? press(layout, 'contrabaixo', buttons[0].column) : null;
    if (vizinho && chroma(vizinho.note) === chroma(chord.bass)) {
      altBass = bass;
      bass = vizinho;
    } else {
      const cb = counterbassColumnFor(layout, chord.bass);
      if (cb >= 0) altBass = press(layout, 'contrabaixo', cb);
    }
  }

  // Mão direita
  const notes = chordNotes(chord);
  if (buttons.length === 0) {
    rightHand.push(...notes);
  } else {
    const covered = new Set<number>();
    if (bass) covered.add(chroma(bass.note));
    for (const b of buttons) for (const n of buttonNotes(b.row, b.columnNote)) covered.add(chroma(n));
    const fifth = chord.fifth === '5P' ? chroma(at(chord.root, '5P')) : -1;
    for (const n of notes) {
      const c = chroma(n);
      if (covered.has(c)) continue;
      if (c === fifth) continue; // quinta justa pode faltar
      rightHand.push(n);
    }
  }
  if (!bass) rightHand.unshift(bassNote);

  // Texto
  const parts: string[] = [];
  if (bass) parts.push(`${ROW_LABEL[bass.row]} ${ptNote(bass.note)}`);
  if (buttons.length) {
    const b = buttons[0];
    parts.push(`botão ${ptNote(b.columnNote)} ${ROW_WORD[b.row as ButtonRow]}`);
  }
  let description = parts.join(' + ');
  if (bass && buttons.length === 0) description += ', sem botão de acorde';
  if (!description) description = 'Só mão direita';

  let altDescription: string | null = null;
  if (altBass?.row === 'baixo') altDescription = `Ou baixo ${ptNote(altBass.note)}`;
  else if (altBass) altDescription = `Ou contrabaixo ${ptNote(altBass.note)}, na coluna ${ptNote(altBass.columnNote)}`;

  return {
    symbol: chord.symbol,
    bass,
    altBass,
    buttons,
    rightHand: dedupe(rightHand),
    description,
    altDescription,
    warnings,
  };
}

/** Todos os botões a apertar: o baixo (ou contrabaixo) e os de acorde. */
export function pressedButtons(f: AccordionFingering): Press[] {
  return f.bass ? [f.bass, ...f.buttons] : f.buttons;
}

/**
 * Colunas do desenho compacto dos baixos: da menor à maior coluna apertada, mais uma de
 * cada lado, sem passar da borda da sanfona, e sempre até a coluna do Dó (a do furinho,
 * referência para achar os botões). Sem botão apertado, nenhuma.
 */
export function columnWindow(basses: BassCount, pressed: { column: number }[]): number[] {
  if (pressed.length === 0) return [];
  const cols = pressed.map((p) => p.column);
  const { columns } = LAYOUTS[basses];
  const c = columns.indexOf('C');
  const first = Math.min(c, Math.max(0, Math.min(...cols) - 1));
  const last = Math.max(c, Math.min(columns.length - 1, Math.max(...cols) + 1));
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** Texto curto dos baixos, para os cards: "Baixo Ré + Ré7", "Contrabaixo Si + Sol maior". */
export function shortDescription(f: AccordionFingering): string {
  const pressed = pressedButtons(f);
  if (pressed.length === 0) return 'Só mão direita';
  const isBass = (p: Press) => p.row === 'baixo' || p.row === 'contrabaixo';
  const texto = pressed
    .map((p, i) => {
      if (isBass(p)) return `${i === 0 ? ROW_LABEL[p.row] : ROW_LABEL[p.row].toLowerCase()} ${ptNote(p.note)}`;
      return p.row === 'setima' ? `${ptNote(p.columnNote)}7` : `${ptNote(p.columnNote)} ${ROW_WORD[p.row as ButtonRow]}`;
    })
    .join(' + ');
  return pressed.every(isBass) && f.rightHand.length > 0 ? `${texto} (mão direita faz o acorde)` : texto;
}

function dedupe(notes: string[]): string[] {
  const seen = new Set<number>();
  return notes.filter((n) => {
    const c = chroma(n);
    if (seen.has(c)) return false;
    seen.add(c);
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Teclado da mão direita (desenho)                                    */
/* ------------------------------------------------------------------ */

export interface RightHandKey {
  note: string;
  midi: number;
  /** Nota que só a mão direita toca (nem o baixo nem o botão têm). */
  extra: boolean;
}

/**
 * Teclas da mão direita para o desenho do teclado: as notas do ACORDE
 * (acompanhamento, não a melodia), começando pela nota da barra (X/Y),
 * mesmo quando ela não faz parte do acorde. As notas de `rightHand` vêm
 * marcadas como `extra`. A posição no teclado é escolhida em keyboard.ts.
 */
export function rightHandKeys(
  chord: Chord,
  basses: BassCount = DEFAULT_BASS_COUNT,
  correcao?: AccordionCorrection | null,
): RightHandKey[] {
  if (correcao) return correctedKeys(chord, basses, correcao);
  const rightHand = accordionFingering(chord, basses).rightHand;
  const extras = new Set(rightHand.map(chroma));
  const keys = voiceChord(chord.root, chord.intervals, chord.bass);
  // Notas extras que não são do acorde (ex.: baixo que não existe nesta sanfona).
  const base = Math.min(...keys.map((k) => k.midi));
  for (const n of rightHand) {
    if (!keys.some((k) => chroma(k.note) === chroma(n))) keys.push(placeExtra(n, base));
  }
  return fitToRange(keys.map((k) => ({ ...k, extra: extras.has(chroma(k.note)) })));
}

/* ------------------------------------------------------------------ */
/* Correções de quem toca                                              */
/* ------------------------------------------------------------------ */

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Nome de uma tecla: com a grafia do acorde se for nota dele; senão, com sustenido. */
function keyNoteName(chord: Chord, midi: number): string {
  const c = ((midi % 12) + 12) % 12;
  const tone = chordNotes(chord).find((n) => chroma(n) === c);
  return tone ?? SHARPS[c];
}

/** Botões da correção que existem nesta sanfona, e os que não existem. */
function correctionPresses(basses: BassCount, correcao: AccordionCorrection) {
  const layout = LAYOUTS[basses];
  const presses: Press[] = [];
  const faltando: string[] = [];
  for (const b of correcao.baixos) {
    const col = layout.rows.includes(b.row) ? columnFor(layout, b.note) : -1;
    if (col >= 0) presses.push(press(layout, b.row, col));
    else faltando.push(`${ROW_LABEL[b.row]} ${ptNote(b.note)}`);
  }
  return { presses, faltando };
}

/** "Baixo Dó + botão Fá maior", "Contrabaixo Mi + botão Lá menor"... */
function describePresses(presses: Press[]): string {
  const parts = presses.map((p, i) => {
    if (p.row === 'baixo') return `${i === 0 ? 'Baixo' : 'baixo'} ${ptNote(p.note)}`;
    if (p.row === 'contrabaixo') return `${i === 0 ? 'Contrabaixo' : 'contrabaixo'} ${ptNote(p.note)}`;
    return `${i === 0 ? 'Botão' : 'botão'} ${ptNote(p.columnNote)} ${ROW_WORD[p.row as ButtonRow]}`;
  });
  return parts.join(' + ') || 'Só mão direita';
}

/** Notas que os botões da correção tocam (classes de altura). */
function coveredBy(presses: Press[]): Set<number> {
  const covered = new Set<number>();
  for (const p of presses) for (const n of buttonNotes(p.row, p.columnNote)) covered.add(chroma(n));
  return covered;
}

/** Digitação a partir de uma correção: os botões e teclas que quem toca marcou. */
export function correctedFingering(chord: Chord, basses: BassCount, correcao: AccordionCorrection): AccordionFingering {
  const { presses, faltando } = correctionPresses(basses, correcao);
  const bassPresses = presses.filter((p) => p.row === 'baixo' || p.row === 'contrabaixo');
  const buttons = presses.filter((p) => p.row !== 'baixo' && p.row !== 'contrabaixo');
  const ordered = [...bassPresses, ...buttons];
  const covered = coveredBy(presses);
  const rightHand = dedupe(
    [...correcao.teclas].sort((a, b) => a - b).map((m) => keyNoteName(chord, m)).filter((n) => !covered.has(chroma(n))),
  );
  return {
    symbol: chord.symbol,
    bass: bassPresses[0] ?? null,
    altBass: null,
    // Baixos além do primeiro também ficam acesos no desenho.
    buttons: [...bassPresses.slice(1), ...buttons],
    rightHand,
    description: describePresses(ordered),
    altDescription: null,
    warnings: faltando.map((f) => `O botão ${f} da sua versão não existe nesta sanfona de ${basses} baixos.`),
    corrigido: true,
  };
}

/** Teclas da mão direita a partir de uma correção. */
function correctedKeys(chord: Chord, basses: BassCount, correcao: AccordionCorrection): RightHandKey[] {
  const covered = coveredBy(correctionPresses(basses, correcao).presses);
  // Correções antigas podem ter teclas fora da sanfona: entram na oitava mais perto.
  const teclas = fitToRange(correcao.teclas.map((midi) => ({ midi }))).map((k) => k.midi);
  return [...new Set(teclas)]
    .sort((a, b) => a - b)
    .map((midi) => {
      const note = keyNoteName(chord, midi);
      return { note, midi, extra: !covered.has(chroma(note)) };
    });
}
