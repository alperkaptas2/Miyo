import React from 'react';
import { midiToStaffPosition } from '../types/music';

export interface StaffNoteHighlight {
  midi: number;
  state?: 'default' | 'selected' | 'playing' | 'correct' | 'wrong' | 'target';
}

interface MusicalStaffProps {
  notes: StaffNoteHighlight[];
  /** Display notes side-by-side (melodic) or stacked vertically (harmonic/chord) */
  mode?: 'harmonic' | 'melodic';
  caption?: string;
  hideNoteLabels?: boolean;
  className?: string;
}

/**
 * MusicalStaff
 * Crisp interactive SVG Treble Clef (Sol Anahtarlı Dizek) renderer with automatic ledger lines,
 * sharp/flat accidentals, Turkish solfège captions, and collision-free second-interval offsets.
 */
export const MusicalStaff: React.FC<MusicalStaffProps> = ({
  notes,
  mode = 'harmonic',
  caption,
  hideNoteLabels = false,
  className = '',
}) => {
  // Staff vertical geometry:
  // 5 staff lines: step 8 (F5) at y=48, step 6 (D5) at y=60, step 4 (B4) at y=72, step 2 (G4) at y=84, step 0 (E4) at y=96
  const STEP_Y = 6; // 6px per diatonic step (12px between lines)
  const E4_Y = 96;
  const lineYs = [48, 60, 72, 84, 96];

  const sortedNotes = [...notes]
    .map((n) => ({ ...n, pos: midiToStaffPosition(n.midi) }))
    .sort((a, b) => a.midi - b.midi);

  // Compute X positions and collision offsets
  const renderedNotes = sortedNotes.map((item, idx) => {
    const y = E4_Y - item.pos.diatonicStep * STEP_Y;

    let x = 180;
    if (mode === 'melodic' && sortedNotes.length > 1) {
      const span = Math.min(200, (sortedNotes.length - 1) * 58);
      const startX = 180 - span / 2;
      x = startX + (idx * span) / (sortedNotes.length - 1);
    } else if (mode === 'harmonic' && idx > 0) {
      // Offset right by 13px if adjacent to previous diatonic step (2nd interval)
      const prevStep = sortedNotes[idx - 1].pos.diatonicStep;
      if (Math.abs(item.pos.diatonicStep - prevStep) <= 1) {
        x = 194;
      }
    }

    // Determine ledger lines needed below E4 (step <= -2) or above F5 (step >= 10)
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

  return (
    <div className={`rounded-2xl bg-[#131D33] border border-[#F8FAFC]/8 px-4 py-3 ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-1 text-xs text-[#94A3B8]">
        <span>Sol Anahtarlı Dizek</span>
        {caption && <span className="text-[#CBD5E1] truncate">{caption}</span>}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 340 140"
          className="w-full h-[132px] select-none"
          role="img"
          aria-label="Sol anahtarlı müzik dizeği"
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
              strokeOpacity="0.22"
              strokeWidth="1.2"
            />
          ))}

          {/* Left barline & right double barline */}
          <line x1="16" y1="48" x2="16" y2="96" stroke="#F8FAFC" strokeOpacity="0.34" strokeWidth="1.6" />
          <line x1="319" y1="48" x2="319" y2="96" stroke="#F8FAFC" strokeOpacity="0.25" strokeWidth="1.2" />
          <line x1="324" y1="48" x2="324" y2="96" stroke="#F8FAFC" strokeOpacity="0.45" strokeWidth="2.4" />

          {/* Elegant Treble Clef (Sol Anahtarı) */}
          <g transform="translate(26, 20)" aria-hidden="true">
            <text
              x="0"
              y="77"
              fontSize="76"
              fill="#F59E0B"
              fillOpacity="0.88"
              fontFamily="Georgia, 'Times New Roman', serif"
            >
              𝄞
            </text>
          </g>

          {/* Empty state subtle hint */}
          {renderedNotes.length === 0 && (
            <text
              x="185"
              y="76"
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
            const accidentalX = n.x - 18;
            return (
              <g key={`${n.midi}-${i}`} style={{ transition: 'all 180ms ease-out' }}>
                {/* Ledger Lines */}
                {n.ledgerSteps.map((ls) => {
                  const ly = E4_Y - ls * STEP_Y;
                  return (
                    <line
                      key={ls}
                      x1={n.x - 13}
                      y1={ly}
                      x2={n.x + 13}
                      y2={ly}
                      stroke="#F8FAFC"
                      strokeOpacity="0.45"
                      strokeWidth="1.3"
                    />
                  );
                })}

                {/* Soft Playing/Selection Halo */}
                {(n.state === 'playing' || n.state === 'selected' || n.state === 'correct') && (
                  <ellipse
                    cx={n.x}
                    cy={n.y}
                    rx="11"
                    ry="8"
                    fill={colors.glow}
                  />
                )}

                {/* Accidental (♯ or ♭) */}
                {n.pos.accidental && (
                  <text
                    x={accidentalX}
                    y={n.y + 5}
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight="600"
                    fill={colors.fill}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {n.pos.accidental === 'sharp' ? '♯' : '♭'}
                  </text>
                )}

                {/* Classic Tilted Oval Notehead */}
                <ellipse
                  cx={n.x}
                  cy={n.y}
                  rx="7.4"
                  ry="5.3"
                  transform={`rotate(-18 ${n.x} ${n.y})`}
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth="1"
                />

                {/* Note Stem (up if below middle line B4, down if at or above B4) */}
                {n.pos.diatonicStep < 4 ? (
                  <line
                    x1={n.x + 6.5}
                    y1={n.y - 1}
                    x2={n.x + 6.5}
                    y2={n.y - 31}
                    stroke={colors.fill}
                    strokeWidth="1.5"
                  />
                ) : (
                  <line
                    x1={n.x - 6.5}
                    y1={n.y + 1}
                    x2={n.x - 6.5}
                    y2={n.y + 31}
                    stroke={colors.fill}
                    strokeWidth="1.5"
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
