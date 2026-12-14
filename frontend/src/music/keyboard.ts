/**
 * Teclado de piano da mão direita (desenho): onde colocar as notas de um acorde.
 *
 * Só geometria do teclado. QUAIS notas entram é decidido em accordion.ts
 * (rightHandKeys); aqui só se escolhe a oitava.
 *
 * Janela de referência: 17 teclas brancas, de Dó3 a Mi5.
 *
 * Critério: a tônica começa na oitava 3, entre Dó3 e Si3.
 * - Acorde sem barra: POSIÇÃO FUNDAMENTAL. O acorde começa pela tônica; as
 *   outras notas sobem a partir dela, na ordem dos intervalos. As tensões
 *   (9ª, 11ª, 13ª) sobem a partir dela (C9 = Dó3 Mi3 Sol3 Ré4).
 *   Ex.: C = Dó3 Mi3 Sol3; Dm = Ré3 Fá3 Lá3; G = Sol3 Si3 Ré4; F = Fá3 Lá3 Dó4;
 *        Am7 = Lá3 Dó4 Mi4 Sol4.
 * - X/Y com Y no acorde X: INVERSÃO. Começa em Y e as outras notas sobem em
 *   posição fechada.
 *   Ex.: G/B = Si3 Ré4 Sol4; C/E = Mi3 Sol3 Dó4; F7M/C = Dó3 Mi3 Fá3 Lá3.
 * - X/Y com Y fora do acorde X: Y embaixo e o acorde X logo acima, em posição
 *   fundamental (D/C = Dó3 Ré3 Fá♯3 Lá3; C/D = Ré3 Dó4 Mi4 Sol4).
 * Nota que passar de Mi5 desce uma oitava; nota abaixo de Dó3 sobe uma oitava.
 */
import { Interval, Note } from 'tonal';
import { chroma } from './chords';

/** Faixa de referência: Dó3 (MIDI 48) a Mi5 (MIDI 76), 17 teclas brancas. */
export const RIGHT_HAND_RANGE = { low: 48, high: 76 } as const;
/** Dó central = Dó4. */
export const MIDDLE_C = 60;
/** A tônica fica na primeira oitava da faixa: Dó3 a Si3. */
export const ROOT_LOW = RIGHT_HAND_RANGE.low;
export const ROOT_HIGH = RIGHT_HAND_RANGE.low + 11;

export interface KeyNote {
  /** Nota com a grafia do acorde ("F#", "Bb"). */
  note: string;
  midi: number;
}

/** MIDI da tônica na oitava 3: Dó3 a Si3. */
export function rootMidi(root: string): number {
  const c = chroma(root);
  for (let m = ROOT_LOW; m <= ROOT_HIGH; m++) if (((m % 12) + 12) % 12 === c) return m;
  throw new Error(`Nota inválida: ${root}`);
}

/**
 * Acorde em posição fundamental, a partir dos intervalos (ex.: ['1P','3M','5P','9M']).
 * Notas repetidas (mesma classe de altura) entram uma vez só.
 */
export function voiceRootPosition(root: string, intervals: string[], base = rootMidi(root)): KeyNote[] {
  const seen = new Set<number>();
  const out: KeyNote[] = [];
  for (const iv of intervals) {
    const semis = Interval.semitones(iv);
    if (semis === undefined || Number.isNaN(semis)) continue;
    const note = Note.transpose(root, iv);
    const c = chroma(note);
    if (seen.has(c)) continue;
    seen.add(c);
    out.push({ note, midi: base + semis });
  }
  return out.sort((a, b) => a.midi - b.midi);
}

/**
 * Posição das teclas de um acorde, com ou sem barra. Ver o critério no topo.
 * `bass` é a nota depois da barra (null quando não há barra).
 */
export function voiceChord(root: string, intervals: string[], bass: string | null): KeyNote[] {
  if (!bass || chroma(bass) === chroma(root)) return voiceRootPosition(root, intervals);
  const tones = voiceRootPosition(root, intervals);
  const bassTone = tones.find((k) => chroma(k.note) === chroma(bass));
  const low = rootMidi(bass);

  if (bassTone) {
    // Inversão: Y embaixo, as outras notas logo acima, em posição fechada.
    const out: KeyNote[] = [{ note: bassTone.note, midi: low }];
    for (const k of tones) if (k !== bassTone) out.push(placeExtra(k.note, low + 1));
    return out.sort((a, b) => a.midi - b.midi);
  }

  // Y fora do acorde: Y embaixo e X em posição fundamental logo acima.
  return [{ note: bass, midi: low }, ...voiceRootPosition(root, intervals, placeExtra(root, low + 1).midi)];
}

/**
 * Mantém as teclas dentro da janela de referência: nota acima de Mi5 desce
 * uma oitava, abaixo de Dó3 sobe (ex.: correção salva com o teclado antigo).
 */
export function fitToRange<T extends { midi: number }>(keys: T[]): T[] {
  const { low, high } = RIGHT_HAND_RANGE;
  return keys
    .map((k) => {
      let midi = k.midi;
      while (midi > high) midi -= 12;
      while (midi < low) midi += 12;
      return { ...k, midi };
    })
    .sort((a, b) => a.midi - b.midi);
}

/**
 * Nota avulsa que não é do acorde (ex.: baixo que não existe na sanfona):
 * a oitava mais perto de cima da tônica.
 */
export function placeExtra(note: string, rootMidiValue: number): KeyNote {
  let midi = rootMidiValue;
  while (((midi % 12) + 12) % 12 !== chroma(note)) midi++;
  return { note, midi };
}

export function isBlackKey(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
}
