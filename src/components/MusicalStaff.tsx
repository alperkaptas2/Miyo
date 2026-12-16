import React from 'react';
import { ClefType, midiToStaffPosition, StaffAccidental } from '../types/music';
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
  /** Treble (Sol Anahtarı) or Bass (Fa Anahtarı) clef */
  clef?: ClefType;
  /** Display notes side-by-side (melodic) or stacked vertically (harmonic/chord) */
  mode?: 'harmonic' | 'melodic';
  caption?: string;
  hideNoteLabels?: boolean;
  /** Enlarged presentation for dedicated Note Reading questions */
  prominent?: boolean;
  className?: string;
}

/**
 * MusicalStaff
 * Crisp conservatory-engraved SVG staff renderer supporting both Treble (Sol Anahtarı)
 * and Bass (Fa Anahtarı) clefs, automatic upper/lower ledger lines across multiple octaves,
 * sharp (♯), flat (♭), and explicit natural (♮) accidentals, and Turkish solfège captions.
 */
export const MusicalStaff: React.FC<MusicalStaffProps> = ({
  notes,
  clef = 'treble',
  mode = 'harmonic',
  caption,
  hideNoteLabels = false,
  prominent = false,
  className = '',
}) => {
  // Staff vertical geometry (ample headroom for 2-3 ledger lines above & below):
  // 5 staff lines: step 8 at y=56, step 6 at y=68, step 4 at y=80, step 2 at y=92, step 0 at y=104
  const STEP_Y = 6; // 6px per diatonic step (12px between adjacent lines)
  const BOTTOM_LINE_Y = 104;
  const lineYs = [56, 68, 80, 92, 104];

  const sortedNotes = [...notes]
    .map((n) => {
      const fallbackPos = midiToStaffPosition(n.midi);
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
    })
    .sort((a, b) => a.pos.diatonicStep - b.pos.diatonicStep || a.midi - b.midi);

  // Compute X positions and collision offsets
  const renderedNotes = sortedNotes.map((item, idx) => {
    const y = BOTTOM_LINE_Y - item.pos.diatonicStep * STEP_Y;

    let x = 186;
    if (mode === 'melodic' && sortedNotes.length > 1) {
      const span = Math.min(196, (sortedNotes.length - 1) * 58);
      const startX = 186 - span / 2;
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

  const clefLabel = clef === 'bass' ? 'Fa Anahtarlı Dizek' : 'Sol Anahtarlı Dizek';

  const getAccidentalGlyph = (acc: StaffAccidental): string | null => {
    if (acc === 'sharp') return '♯';
    if (acc === 'flat') return '♭';
    if (acc === 'natural') return '♮';
    return null;
  };

  return (
    <div className={`rounded-2xl bg-[#131D33] border border-[#F8FAFC]/8 px-3 py-2.5 sm:px-4 sm:py-3 mland:px-2.5 mland:py-2 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-1 text-[11px] sm:text-xs text-[#94A3B8]">
        <span className="font-medium text-[#FCD34D] shrink-0">{clefLabel}</span>
        {caption && <span className="text-[#CBD5E1] truncate">{caption}</span>}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 340 160"
          className={`w-full select-none ${
            prominent
              ? 'h-[146px] sm:h-[184px] mland:h-[112px]'
              : 'h-[124px] sm:h-[144px] mland:h-[94px]'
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

          {/* Clef Symbol: Vector-Engraved Sol Anahtarı (Treble) or Fa Anahtarı (Bass) */}
          {clef === 'treble' ? (
            /* Precision Vector Treble Clef anchored mathematically to Line 2 (y = 92, Sol4) */
            <g transform="translate(20, 26.86) scale(0.8571)" aria-hidden="true">
              <TrebleClefStaffGlyph color="#F59E0B" opacity={0.94} />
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

          {/* Empty state subtle hint */}
          {renderedNotes.length === 0 && (
            <text
              x="186"
              y="84"
              textAnchor="middle"
              fontSize="12"
              fill="#94A3B8"
              fillOpacity="0.65"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              Sesler burada dizeğe yerleşir
            </text>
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
