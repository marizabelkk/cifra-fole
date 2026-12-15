/**
 * Folha da cifra: letra e acordes em fonte monoespaçada (RF05).
 * Cada acorde é um botão posicionado na mesma coluna em que estava no texto.
 * Os acordes são numerados na ordem da música (ocorrências, ver app/acordeAtual.ts):
 * o destaque é da ocorrência atual, não de todos os acordes com o mesmo nome.
 *
 * No modo Sanfona, cada bloco de tablatura do violão vira uma linha com os acordes dele e
 * um botão para mostrar.
 */
import { Fragment, memo, useMemo, type ReactNode } from 'react';
import { chaveDoBloco, chordOccurrences, firstOccurrenceByLine } from '../app/acordeAtual';
import { labelWithoutTab, placeTokens, type ParsedSheet, type Section, type SheetLine, type TabBlock } from '../music/parser';

interface Props {
  sheet: ParsedSheet;
  /** Converte o acorde original no acorde a mostrar (transposição). */
  display: (original: string) => string;
  /** Ocorrência atual (índice na ordem da música). */
  atual: number | null;
  onSelect: (occurrence: number) => void;
}

interface CifraProps extends Props {
  /** Modo Sanfona: esconde as tablaturas do violão, menos as de `tabsAbertas`. */
  esconderTabs?: boolean;
  /** Blocos abertos pela pessoa (chaveDoBloco). */
  tabsAbertas?: ReadonlySet<string>;
  onAlternarTab?: (chave: string) => void;
  /** Acordes dos blocos escondidos contam na leitura (música que só tem tablatura). */
  lerEscondidos?: boolean;
}

const NENHUMA: ReadonlySet<string> = new Set();

/** Acordes que estavam sobre a tablatura escondida, em sequência: "G · D5 · Am7". */
function AcordesDoBloco({
  line,
  first,
  display,
  atual,
  onSelect,
  ler,
}: { line: Extract<SheetLine, { kind: 'chords' }>; first: number; ler: boolean } & Omit<Props, 'sheet'>) {
  const acordes = line.tokens.filter((t) => t.kind === 'chord');
  return (
    <div className="cifra-tab-acordes" {...(ler ? { 'data-first': first, 'data-count': acordes.length } : {})}>
      {acordes.map((t, i) => {
        const nome = display(t.text);
        const isSelected = first + i === atual;
        return (
          <Fragment key={i}>
            {i > 0 && <span className="cifra-enfeite"> · </span>}
            <button
              type="button"
              className={'cifra-acorde' + (isSelected ? ' is-selected' : '')}
              aria-pressed={isSelected}
              aria-label={`Acorde ${nome}`}
              data-acorde={nome}
              onClick={() => onSelect(first + i)}
            >
              {nome}
            </button>
          </Fragment>
        );
      })}
    </div>
  );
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

export const Cifra = memo(function Cifra({
  sheet,
  display,
  atual,
  onSelect,
  esconderTabs = false,
  tabsAbertas = NENHUMA,
  onAlternarTab,
  lerEscondidos = false,
}: CifraProps) {
  const firstByLine = useMemo(() => firstOccurrenceByLine(chordOccurrences(sheet)), [sheet]);

  const linha = (line: SheetLine, si: number, li: number): ReactNode => {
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
  };

  const bloco = (section: Section, si: number, { start, end }: TabBlock): ReactNode => {
    const chave = chaveDoBloco(si, start);
    const aberto = tabsAbertas.has(chave);
    const linhas = section.lines.slice(start, end + 1);
    const iAcordes = linhas.findIndex((l) => l.kind === 'chords');
    const acordes = linhas[iAcordes];
    return (
      <div className="cifra-tab-bloco" key={`bloco-${start}`}>
        {!aberto && acordes?.kind === 'chords' && (
          <AcordesDoBloco
            line={acordes}
            first={firstByLine.get(`${si}:${start + iAcordes}`) ?? 0}
            display={display}
            atual={atual}
            onSelect={onSelect}
            ler={lerEscondidos}
          />
        )}
        <button
          type="button"
          className="link-botao cifra-tab-botao"
          aria-expanded={aberto}
          onClick={() => onAlternarTab?.(chave)}
        >
          {aberto ? 'Esconder tablatura do violão' : 'Mostrar tablatura do violão'}
        </button>
        {aberto && linhas.map((l, i) => linha(l, si, start + i))}
      </div>
    );
  };

  return (
    <div className="cifra" translate="no">
      {sheet.sections.map((section, si) => {
        const label = esconderTabs ? labelWithoutTab(section) : section.label;
        const blocoEm = (li: number) =>
          esconderTabs ? section.tabBlocks.find((b) => li >= b.start && li <= b.end) : undefined;
        return (
          <section className="cifra-secao" key={si}>
            {label && <h3 className="overline cifra-titulo-secao">{label}</h3>}
            {section.lines.map((line, li) => {
              const b = blocoEm(li);
              if (!b) return linha(line, si, li);
              return li === b.start ? bloco(section, si, b) : null;
            })}
          </section>
        );
      })}
    </div>
  );
});
