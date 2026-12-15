/**
 * Folha da cifra: letra e acordes em fonte monoespaçada (RF05).
 * Cada acorde é um botão posicionado na mesma coluna em que estava no texto.
 * Os acordes são numerados na ordem da música (ocorrências, ver app/acordeAtual.ts):
 * o destaque é da ocorrência atual, não de todos os acordes com o mesmo nome.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { chordOccurrences, firstOccurrenceByLine } from '../app/acordeAtual';
import { placeTokens, type ParsedSheet, type SheetLine } from '../music/parser';

interface Props {
  sheet: ParsedSheet;
  /** Converte o acorde original no acorde a mostrar (transposição). */
  display: (original: string) => string;
  /** Ocorrência atual (índice na ordem da música). */
  atual: number | null;
  onSelect: (occurrence: number) => void;
}

function ChordLine({
  line,
  first,
  display,
  atual,
  onSelect,
}: {
  line: Extract<SheetLine, { kind: 'chords' }>;
  first: number;
} & Omit<Props, 'sheet'>) {
  const placed = placeTokens(line.tokens, (t) => (t.kind === 'chord' ? display(t.text) : t.text));
  const out: ReactNode[] = [];
  let cursor = 0;
  let occ = first;
  placed.forEach((p, i) => {
    if (p.column > cursor) out.push(' '.repeat(p.column - cursor));
    if (p.token.kind === 'chord') {
      const index = occ++;
      const isSelected = index === atual;
      out.push(
        <button
          key={i}
          type="button"
          className={'cifra-acorde' + (isSelected ? ' is-selected' : '')}
          aria-pressed={isSelected}
          aria-label={`Acorde ${p.text}`}
          data-acorde={p.text}
          onClick={() => onSelect(index)}
        >
          {/* Na folha fica "Db"/"F#" (e não ♭/♯): os símbolos podem não existir na
              fonte monoespaçada e uma fonte reserva com outra largura desalinharia a cifra. */}
          {p.text}
        </button>,
      );
    } else {
      out.push(
        <span key={i} className="cifra-enfeite">
          {p.text}
        </span>,
      );
    }
    cursor = p.column + p.text.length;
  });
  const count = occ - first;
  return (
    <div className="cifra-linha cifra-linha-acordes" data-first={first} data-count={count}>
      {out}
    </div>
  );
}

/**
 * Par linha de acordes + letra. Memorizado: quando o acorde atual muda durante a
 * rolagem, só as linhas que ganham ou perdem o destaque são desenhadas de novo
 * (antes era a cifra inteira, e isso dava trancos na rolagem).
 */
const ParAcordes = memo(function ParAcordes({
  line,
  first,
  display,
  atual,
  onSelect,
}: {
  line: Extract<SheetLine, { kind: 'chords' }>;
  first: number;
  /** Ocorrência atual, só se ela estiver nesta linha (senão null). */
  atual: number | null;
  display: Props['display'];
  onSelect: Props['onSelect'];
}) {
  return (
    <div className="cifra-par">
      <ChordLine line={line} first={first} display={display} atual={atual} onSelect={onSelect} />
      {line.lyrics !== null && (
        <div className="cifra-linha cifra-letra">{line.lyrics}</div>
      )}
    </div>
  );
});

export const Cifra = memo(function Cifra({ sheet, display, atual, onSelect }: Props) {
  const firstByLine = useMemo(() => firstOccurrenceByLine(chordOccurrences(sheet)), [sheet]);
  return (
    <div className="cifra" translate="no">
      {sheet.sections.map((section, si) => (
        <section className="cifra-secao" key={si}>
          {section.label && <h3 className="overline cifra-titulo-secao">{section.label}</h3>}
          {section.lines.map((line, li) => {
            switch (line.kind) {
              case 'chords': {
                const first = firstByLine.get(`${si}:${li}`) ?? 0;
                const count = line.tokens.filter((t) => t.kind === 'chord').length;
                const isAtual = atual !== null && atual >= first && atual < first + count;
                return (
                  <ParAcordes
                    key={li}
                    line={line}
                    first={first}
                    atual={isAtual ? atual : null}
                    display={display}
                    onSelect={onSelect}
                  />
                );
              }
              case 'lyrics':
                return (
                  <div className="cifra-linha cifra-letra" key={li}>
                    {line.text}
                  </div>
                );
              case 'tab':
                return (
                  <div className="cifra-linha cifra-tab" key={li}>
                    {line.text}
                  </div>
                );
              case 'blank':
                return <div className="cifra-branco" key={li} aria-hidden="true" />;
            }
          })}
        </section>
      ))}
    </div>
  );
});
