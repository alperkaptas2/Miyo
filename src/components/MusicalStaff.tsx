import React from 'react';
import { ClefType, midiToStaffPosition, StaffAccidental } from '../types/music';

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
    <div className={`rounded-2xl bg-[#131D33] border border-[#F8FAFC]/8 px-4 py-3 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-1 text-xs text-[#94A3B8]">
        <span className="font-medium text-[#FCD34D]">{clefLabel}</span>
        {caption && <span className="text-[#CBD5E1] truncate">{caption}</span>}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 340 160"
          className={`w-full select-none ${prominent ? 'h-[168px] sm:h-[184px]' : 'h-[144px]'}`}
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

          {/* Clef Symbol: Sol Anahtarı (Treble) or Vector-Engraved Fa Anahtarı (Bass) */}
          {clef === 'treble' ? (
            <g transform="translate(26, 28)" aria-hidden="true">
              <text
                x="0"
                y="77"
                fontSize="76"
                fill="#F59E0B"
                fillOpacity="0.92"
                fontFamily="Georgia, 'Times New Roman', serif"
              >
                𝄞
              </text>
            </g>
          ) : (
            /* Precision Vector Bass Clef anchored mathematically to Line 4 (y = 68, Fa3) */
            <g aria-hidden="true">
              {/* Anchor dot on Line 4 (Fa3, y = 68) */}
              <circle cx="37" cy="68" r="5.2" fill="#F59E0B" fillOpacity="0.94" />
              {/* Sweeping F-clef curve from Line 4 up to Line 5 and down toward Line 1 */}
              <path
                d="M 33.5 67.5 C 32 58.5, 42 54.5, 50.5 57.5 C 60.5 61, 62 74, 56 84.5 C 50.5 94, 40.5 100.5, 29.5 104.5"
                fill="none"
                stroke="#F59E0B"
                strokeOpacity="0.94"
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              {/* Twin Bass Clef dots straddling Line 4 (y = 62 & y = 74) */}
              <circle cx="67.5" cy="62" r="2.7" fill="#F59E0B" fillOpacity="0.94" />
              <circle cx="67.5" cy="74" r="2.7" fill="#F59E0B" fillOpacity="0.94" />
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
