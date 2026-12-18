import React from 'react';
import { useLanguage } from '../i18n';
import { ClefType, midiToClefStaffPosition, StaffAccidental } from '../types/music';
import { TrebleClefStaffGlyph } from './TrebleClefIcon';

export interface StaffNoteHighlight {
  midi: number;
  state?: 'default' | 'selected' | 'playing' | 'correct' | 'wrong' | 'target';
  /** Optional explicit spelling overrides (used for Sol/Fa clef Note Reading with ♯ / ♭ / ♮) */
  diatonicStep?: number;
  accidental?: StaffAccidental;
  displayLabel?: string;
}

interface MusicalStaffProps {
  notes: StaffNoteHighlight[];
  /** Treble (Sol), Alto Do, Tenor Do, or Bass (Fa) clef */
  clef?: ClefType;
  /** When true, conceals the clef name in the header (used for Clef Recognition questions before answering) */
  hideClefLabel?: boolean;
  /** Optional empty-state label when no notes are rendered */
  emptyHint?: string;
  /** Display notes side-by-side (melodic) or stacked vertically (harmonic/chord) */
  mode?: 'harmonic' | 'melodic';
  caption?: string;
  hideNoteLabels?: boolean;
  /** Engraved key signature (0–7 sharps or flats) rendered immediately after the clef */
  keySignature?: {
    accidentals: 'sharp' | 'flat' | 'none';
    count: number;
  };
  /** Optional conservatory dynamics/articulation marking rendered on/below the staff */
  expressionMark?: {
    id: string;
    symbol: string;
  };
  /** Enlarged presentation for dedicated Note Reading questions */
  prominent?: boolean;
  className?: string;
}

/**
 * MusicalStaff
 * Crisp conservatory-engraved SVG staff renderer supporting Treble (Sol),
 * Alto C-clef (Alto Do, Line 3 = Do4), Tenor C-clef (Tenor Do, Line 4 = Do4),
 * and Bass (Fa) clefs, automatic ledger lines, accidentals (♯, ♭, ♮), and solfège captions.
 */
export const MusicalStaff: React.FC<MusicalStaffProps> = ({
  notes,
  clef = 'treble',
  hideClefLabel = false,
  emptyHint,
  mode = 'harmonic',
  caption,
  hideNoteLabels = false,
  keySignature,
  expressionMark,
  prominent = false,
  className = '',
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  // Staff vertical geometry (ample headroom for 2-3 ledger lines above & below):
  // 5 staff lines: step 8 at y=56, step 6 at y=68, step 4 at y=80, step 2 at y=92, step 0 at y=104
  const STEP_Y = 6; // 6px per diatonic step (12px between adjacent lines)
  const BOTTOM_LINE_Y = 104;
  const lineYs = [56, 68, 80, 92, 104];

  // Standard conservatory key signature diatonic steps (F♯ C♯ G♯ D♯ A♯ E♯ B♯ / B♭ E♭ A♭ D♭ G♭ C♭ F♭)
  const TREBLE_SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4];
  const TREBLE_FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1];
  const BASS_SHARP_STEPS = [6, 3, 7, 4, 1, 5, 2];
  const BASS_FLAT_STEPS = [2, 5, 1, 4, 0, 3, -1];

  const keySigCount = keySignature && keySignature.accidentals !== 'none' ? keySignature.count : 0;
  const keySigSteps =
    keySigCount > 0 && keySignature
      ? (clef === 'bass'
          ? keySignature.accidentals === 'sharp'
            ? BASS_SHARP_STEPS
            : BASS_FLAT_STEPS
          : keySignature.accidentals === 'sharp'
            ? TREBLE_SHARP_STEPS
            : TREBLE_FLAT_STEPS
        ).slice(0, keySigCount)
      : [];

  const mappedNotes = notes.map((n) => {
    const fallbackPos = midiToClefStaffPosition(n.midi, clef, lang);
    const diatonicStep = n.diatonicStep ?? fallbackPos.diatonicStep;
    const accidental = n.accidental !== undefined ? n.accidental : fallbackPos.accidental;
    const fullName = n.displayLabel ?? fallbackPos.fullName;
    return {
      ...n,
      pos: {
        ...fallbackPos,
        diatonicStep,
        accidental,
        fullName,
      },
    };
  });

  // Preserve chronological order for melodic phrases/scales; sort ascending for harmonic stacks
  const sortedNotes =
    mode === 'melodic'
      ? mappedNotes
      : [...mappedNotes].sort((a, b) => a.pos.diatonicStep - b.pos.diatonicStep || a.midi - b.midi);

  // Compute X positions and collision offsets
  const renderedNotes = sortedNotes.map((item, idx) => {
    const y = BOTTOM_LINE_Y - item.pos.diatonicStep * STEP_Y;

    let x = 186;
    if (mode === 'melodic' && sortedNotes.length > 1) {
      const leftBound = keySigCount > 0 ? Math.min(180, 96 + keySigCount * 14) : 92;
      const rightBound = 300;
      const maxSpan = rightBound - leftBound;
      const span = Math.min(maxSpan, (sortedNotes.length - 1) * 44);
      const centerX = (leftBound + rightBound) / 2;
      const startX = centerX - span / 2;
      x = startX + (idx * span) / (sortedNotes.length - 1);
    } else if (mode === 'harmonic' && idx > 0) {
      // Offset right by 14px if adjacent to previous diatonic step (2nd interval)
      const prevStep = sortedNotes[idx - 1].pos.diatonicStep;
      if (Math.abs(item.pos.diatonicStep - prevStep) <= 1) {
        x = 200;
      }
    }

    // Determine ledger lines needed below bottom line (step <= -2) or above top line (step >= 10)
    const ledgerSteps: number[] = [];
    if (item.pos.diatonicStep <= -2) {
      for (let s = -2; s >= item.pos.diatonicStep; s -= 2) {
        ledgerSteps.push(s);
      }
    }
    if (item.pos.diatonicStep >= 10) {
      for (let s = 10; s <= item.pos.diatonicStep; s += 2) {
        ledgerSteps.push(s);
      }
    }

    return { ...item, x, y, ledgerSteps };
  });

  const getNoteColors = (state: StaffNoteHighlight['state']) => {
    switch (state) {
      case 'correct':
        return { fill: '#10B981', stroke: '#34D399', glow: 'rgba(16, 185, 129, 0.35)' };
      case 'wrong':
        return { fill: '#F43F5E', stroke: '#FB7185', glow: 'rgba(244, 63, 94, 0.35)' };
      case 'playing':
        return { fill: '#FBBF24', stroke: '#FDE68A', glow: 'rgba(251, 191, 36, 0.45)' };
      case 'target':
        return { fill: '#F59E0B', stroke: '#FDE68A', glow: 'rgba(245, 158, 11, 0.32)' };
      case 'selected':
      default:
        return { fill: '#F59E0B', stroke: '#FBBF24', glow: 'rgba(245, 158, 11, 0.28)' };
    }
  };

  const clefLabel = hideClefLabel
    ? en
      ? 'Clef Recognition'
      : 'Anahtar Tanıma'
    : clef === 'bass'
      ? en
        ? 'Bass Clef Staff'
        : 'Fa Anahtarlı Dizek'
      : clef === 'alto'
        ? en
          ? 'Alto Clef Staff'
          : 'Alto Do Anahtarlı Dizek'
        : clef === 'tenor'
          ? en
            ? 'Tenor Clef Staff'
            : 'Tenor Do Anahtarlı Dizek'
          : en
            ? 'Treble Clef Staff'
            : 'Sol Anahtarlı Dizek';

  const getAccidentalGlyph = (acc: StaffAccidental): string | null => {
    if (acc === 'sharp') return '♯';
    if (acc === 'flat') return '♭';
    if (acc === 'natural') return '♮';
    return null;
  };

  return (
    <div className={`rounded-xl sm:rounded-2xl bg-[#131D33] border border-[#F8FAFC]/8 px-2.5 py-1.5 sm:px-3 sm:py-2 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-0.5 text-[clamp(0.625rem,1.4vh,0.75rem)] text-[#94A3B8]">
        <span className="font-medium text-[#FCD34D] shrink-0">{clefLabel}</span>
        {caption && <span className="text-[#CBD5E1] truncate">{caption}</span>}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 340 160"
          className={`w-full select-none ${
            prominent
              ? 'h-[clamp(86px,15.5vh,148px)] landscape:h-[clamp(92px,26vh,164px)] max-h-[20vh] landscape:max-h-[34vh]'
              : 'h-[clamp(74px,13vh,124px)] landscape:h-[clamp(82px,22vh,140px)] max-h-[17vh] landscape:max-h-[29vh]'
          }`}
          role="img"
          aria-label={clefLabel}
        >
          {/* 5 Crisp Ivory Staff Lines */}
          {lineYs.map((ly) => (
            <line
              key={ly}
              x1="16"
              y1={ly}
              x2="324"
              y2={ly}
              stroke="#F8FAFC"
              strokeOpacity="0.26"
              strokeWidth="1.25"
            />
          ))}

          {/* Left barline & right double barline */}
          <line x1="16" y1="56" x2="16" y2="104" stroke="#F8FAFC" strokeOpacity="0.38" strokeWidth="1.6" />
          <line x1="319" y1="56" x2="319" y2="104" stroke="#F8FAFC" strokeOpacity="0.28" strokeWidth="1.2" />
          <line x1="324" y1="56" x2="324" y2="104" stroke="#F8FAFC" strokeOpacity="0.48" strokeWidth="2.4" />

          {/* Clef Symbol: Vector-Engraved Sol, Alto Do, Tenor Do, or Fa Anahtarı */}
          {clef === 'treble' ? (
            /* Precision Vector Treble Clef anchored mathematically to Line 2 (y = 92, Sol4) */
            <g transform="translate(20, 26.86) scale(0.8571)" aria-hidden="true">
              <TrebleClefStaffGlyph color="#F59E0B" opacity={0.94} />
            </g>
          ) : clef === 'alto' || clef === 'tenor' ? (
            /* Precision Conservatory C-Clef (Do Anahtarı):
               - Alto:  centered on Line 3 (y = 80, Do4), spanning Line 5 (56) to Line 1 (104)
               - Tenor: shifted up 12px, centered on Line 4 (y = 68, Do4), spanning y = 44 to Line 2 (92) */
            <g transform={clef === 'tenor' ? 'translate(0, -12)' : undefined} aria-hidden="true">
              {/* Thick outer vertical pillar */}
              <rect x="26" y="56" width="5.2" height="48" rx="1" fill="#F59E0B" fillOpacity="0.95" />
              {/* Thin inner vertical bar */}
              <rect x="33.8" y="56" width="2" height="48" rx="0.6" fill="#F59E0B" fillOpacity="0.92" />
              {/* Central Do4 indent notch pointing directly to the anchor line (y = 80 / y = 68) */}
              <path
                d="M 35.8 78.6 L 42.4 76.2 L 42.4 83.8 L 35.8 81.4 Z"
                fill="#F59E0B"
                fillOpacity="0.95"
              />
              {/* Upper ornate C-scroll curving from Line 3 up to Line 5 */}
              <path
                d="M 39.2 77.6 C 42.6 74.6, 44.2 69.8, 45.2 64.2 C 46.2 58.6, 51.4 55.6, 56.6 56.8 C 61.8 58.0, 64.6 62.8, 63.4 68.4 C 62.2 73.8, 57.6 77.4, 51.6 77.2 C 48.0 77.1, 45.2 75.5, 44.6 73.2 C 46.8 74.2, 49.4 74.5, 51.8 73.6 C 55.4 72.2, 57.4 68.6, 57.2 64.6 C 57.0 60.8, 54.4 58.8, 51.2 59.6 C 48.2 60.4, 46.6 63.8, 46.2 68.4 C 45.8 72.8, 44.0 76.4, 40.4 79.4 Z"
                fill="#F59E0B"
                fillOpacity="0.95"
              />
              {/* Upper curl finial dot */}
              <circle cx="49.4" cy="65.6" r="2.7" fill="#F59E0B" fillOpacity="0.95" />
              {/* Lower symmetric ornate C-scroll curving from Line 3 down to Line 1 */}
              <path
                d="M 39.2 82.4 C 42.6 85.4, 44.2 90.2, 45.2 95.8 C 46.2 101.4, 51.4 104.4, 56.6 103.2 C 61.8 102.0, 64.6 97.2, 63.4 91.6 C 62.2 86.2, 57.6 82.6, 51.6 82.8 C 48.0 82.9, 45.2 84.5, 44.6 86.8 C 46.8 85.8, 49.4 85.5, 51.8 86.4 C 55.4 87.8, 57.4 91.4, 57.2 95.4 C 57.0 99.2, 54.4 101.2, 51.2 100.4 C 48.2 99.6, 46.6 96.2, 46.2 91.6 C 45.8 87.2, 44.0 83.6, 40.4 80.6 Z"
                fill="#F59E0B"
                fillOpacity="0.95"
              />
              {/* Lower curl finial dot */}
              <circle cx="49.4" cy="94.4" r="2.7" fill="#F59E0B" fillOpacity="0.95" />
            </g>
          ) : (
            /* Precision Calligraphic Bass Clef anchored mathematically to Line 4 (y = 68, Fa3) */
            <g aria-hidden="true">
              {/* Anchor dot on Line 4 (Fa3, y = 68) */}
              <circle cx="36.5" cy="68" r="5.1" fill="#F59E0B" fillOpacity="0.94" />
              {/* Tapered calligraphic F-clef arch from Line 4 up to Line 5 and down toward Line 1 */}
              <path
                d="M 31.8 67.6 C 31.2 57.5, 41.2 54.0, 50.2 56.2 C 60.8 58.8, 64.2 71.5, 58.6 83.4 C 53.4 94.2, 42.0 101.2, 29.2 104.8 Q 27.8 105.0 28.4 103.5 C 39.4 98.8, 48.6 91.2, 52.2 81.4 C 56.0 71.2, 53.6 61.6, 46.8 59.6 C 40.6 57.8, 35.4 61.2, 35.8 67.2 Z"
                fill="#F59E0B"
                fillOpacity="0.94"
              />
              {/* Twin Bass Clef dots straddling Line 4 (Space 4 y = 62 & Space 3 y = 74) */}
              <circle cx="67.2" cy="62" r="2.75" fill="#F59E0B" fillOpacity="0.94" />
              <circle cx="67.2" cy="74" r="2.75" fill="#F59E0B" fillOpacity="0.94" />
            </g>
          )}

          {/* Engraved Key Signature (♯ or ♭ in exact conservatory order) */}
          {keySigSteps.length > 0 && keySignature && (
            <g aria-hidden="true">
              {keySigSteps.map((step, idx) => {
                const kx = (clef === 'bass' ? 84 : 76) + idx * 17;
                const ky = BOTTOM_LINE_Y - step * STEP_Y;
                return (
                  <text
                    key={`ks-${idx}`}
                    x={kx}
                    y={ky + (keySignature.accidentals === 'flat' ? 5.5 : 6.5)}
                    textAnchor="middle"
                    fontSize="21"
                    fontWeight="600"
                    fill="#FCD34D"
                    fontFamily="Plus Jakarta Sans, Georgia, sans-serif"
                  >
                    {keySignature.accidentals === 'sharp' ? '♯' : '♭'}
                  </text>
                );
              })}
            </g>
          )}

          {/* Subtle center prompt for empty Key Signature (0 sharps/flats) or Empty Staff */}
          {renderedNotes.length === 0 && keySignature && keySigSteps.length === 0 && (
            <text
              x="196"
              y="84"
              textAnchor="middle"
              fontSize="12"
              fill="#CBD5E1"
              fillOpacity="0.82"
              fontFamily="JetBrains Mono, monospace"
            >
              {en ? 'No sharps or flats (0 ♯ / ♭)' : 'Donanımsız (0 ♯ / ♭)'}
            </text>
          )}

          {/* Empty state subtle hint */}
          {renderedNotes.length === 0 && !keySignature && !expressionMark && (
            <text
              x="196"
              y="84"
              textAnchor="middle"
              fontSize="12"
              fill="#94A3B8"
              fillOpacity="0.65"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {emptyHint ?? (en ? 'Notes will appear here on the staff' : 'Sesler burada dizeğe yerleşir')}
            </text>
          )}

          {/* Engraved Dynamics & Articulation Markings */}
          {expressionMark && (
            <g aria-hidden="true">
              {expressionMark.id === 'staccato' &&
                renderedNotes.map((n, idx) => (
                  <circle
                    key={`stac-${idx}`}
                    cx={n.x}
                    cy={n.pos.diatonicStep < 4 ? n.y + 13 : n.y - 13}
                    r="2.8"
                    fill="#FCD34D"
                  />
                ))}
              {expressionMark.id === 'legato' && renderedNotes.length >= 2 && (() => {
                const startX = renderedNotes[0].x;
                const endX = renderedNotes[renderedNotes.length - 1].x;
                const anchorY = Math.max(24, Math.min(...renderedNotes.map((n) => n.y)) - 16);
                const apexY = Math.max(8, anchorY - 22);
                return (
                  <path
                    d={`M ${startX} ${anchorY} Q ${(startX + endX) / 2} ${apexY} ${endX} ${anchorY}`}
                    fill="none"
                    stroke="#FCD34D"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                );
              })()}
              {expressionMark.id === 'crescendo' && (
                <path
                  d="M 118 134 L 266 126 M 118 134 L 266 142"
                  fill="none"
                  stroke="#FCD34D"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              )}
              {expressionMark.id === 'diminuendo' && (
                <path
                  d="M 118 126 L 266 134 M 118 142 L 266 134"
                  fill="none"
                  stroke="#FCD34D"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              )}
              {expressionMark.id === 'accent' && renderedNotes.length > 0 && (
                <path
                  d={`M ${renderedNotes[Math.min(2, renderedNotes.length - 1)].x - 9} 127 L ${renderedNotes[Math.min(2, renderedNotes.length - 1)].x + 9} 133 L ${renderedNotes[Math.min(2, renderedNotes.length - 1)].x - 9} 139`}
                  fill="none"
                  stroke="#FCD34D"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {expressionMark.id === 'fermata' && renderedNotes.length > 0 && (() => {
                const target = renderedNotes[renderedNotes.length - 1];
                const fy = Math.min(target.y - 16, 44);
                return (
                  <g>
                    <path
                      d={`M ${target.x - 14} ${fy} A 14 11 0 0 1 ${target.x + 14} ${fy}`}
                      fill="none"
                      stroke="#FCD34D"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle cx={target.x} cy={fy - 2.5} r="2.3" fill="#FCD34D" />
                  </g>
                );
              })()}
              {(expressionMark.id === 'piano' || expressionMark.id === 'forte') && (
                <text
                  x="192"
                  y="142"
                  textAnchor="middle"
                  fontSize="26"
                  fontStyle="italic"
                  fontWeight="700"
                  fill="#FCD34D"
                  fontFamily="Cormorant Garamond, Georgia, serif"
                >
                  {expressionMark.symbol}
                </text>
              )}
            </g>
          )}

          {/* Notes + Ledger lines + Accidentals */}
          {renderedNotes.map((n, i) => {
            const colors = getNoteColors(n.state);
            const accidentalX = n.x - 19;
            const accGlyph = getAccidentalGlyph(n.pos.accidental);
            return (
              <g key={`${n.midi}-${n.pos.diatonicStep}-${i}`} style={{ transition: 'all 180ms ease-out' }}>
                {/* Ledger Lines */}
                {n.ledgerSteps.map((ls) => {
                  const ly = BOTTOM_LINE_Y - ls * STEP_Y;
                  return (
                    <line
                      key={ls}
                      x1={n.x - 14}
                      y1={ly}
                      x2={n.x + 14}
                      y2={ly}
                      stroke="#F8FAFC"
                      strokeOpacity="0.55"
                      strokeWidth="1.4"
                    />
                  );
                })}

                {/* Soft Playing/Selection Halo */}
                {(n.state === 'playing' || n.state === 'selected' || n.state === 'correct') && (
                  <ellipse
                    cx={n.x}
                    cy={n.y}
                    rx="12"
                    ry="8.5"
                    fill={colors.glow}
                  />
                )}

                {/* Accidental (♯, ♭, or explicit ♮) */}
                {accGlyph && (
                  <text
                    x={accidentalX}
                    y={n.y + 6}
                    textAnchor="middle"
                    fontSize="17"
                    fontWeight="600"
                    fill={colors.fill}
                    fontFamily="Plus Jakarta Sans, Georgia, sans-serif"
                  >
                    {accGlyph}
                  </text>
                )}

                {/* Classic Tilted Oval Notehead */}
                <ellipse
                  cx={n.x}
                  cy={n.y}
                  rx="7.6"
                  ry="5.5"
                  transform={`rotate(-18 ${n.x} ${n.y})`}
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth="1"
                />

                {/* Note Stem (up if below middle line step 4, down if at or above step 4) */}
                {n.pos.diatonicStep < 4 ? (
                  <line
                    x1={n.x + 6.7}
                    y1={n.y - 1}
                    x2={n.x + 6.7}
                    y2={n.y - 32}
                    stroke={colors.fill}
                    strokeWidth="1.6"
                  />
                ) : (
                  <line
                    x1={n.x - 6.7}
                    y1={n.y + 1}
                    x2={n.x - 6.7}
                    y2={n.y + 32}
                    stroke={colors.fill}
                    strokeWidth="1.6"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Clean Unboxed Solfège Summary Line */}
      {!hideNoteLabels && renderedNotes.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-1 border-t border-[#F8FAFC]/6 text-xs font-mono tabular-nums text-[#CBD5E1]">
          {renderedNotes.map((n, idx) => (
            <React.Fragment key={`${n.midi}-lbl-${idx}`}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-[#64748B]">
                  ·
                </span>
              )}
              <span
                className={
                  n.state === 'correct'
                    ? 'text-[#34D399] font-medium'
                    : n.state === 'wrong'
                      ? 'text-[#FB7185] font-medium'
                      : 'text-[#FBBF24] font-medium'
                }
              >
                {n.pos.fullName}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};
