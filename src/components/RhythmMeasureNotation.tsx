import React from 'react';
import { RhythmNoteValue, TimeSignatureQuestionData } from '../types/music';
import { TrebleClefStaffGlyph } from './TrebleClefIcon';
import { useLanguage } from '../i18n';

interface RhythmMeasureNotationProps {
  measure: TimeSignatureQuestionData;
  revealed: boolean;
  isCorrect?: boolean;
  activeNoteIndex?: number;
  headerTitle?: string;
  headerBadge?: string;
  headerRightText?: string;
  footerText?: string;
  className?: string;
}

interface PositionedNote {
  flatIndex: number;
  /** Sounding hit index for audio sync (null for rests) */
  soundIndex: number | null;
  value: RhythmNoteValue;
  beats: number;
  x: number;
  stemX: number;
}

interface PositionedGroup {
  notes: PositionedNote[];
  triplet: boolean;
  totalBeats: number;
  breakdownLabel: string;
  centerX: number;
}

function isHollowNote(val: RhythmNoteValue): boolean {
  return val === 'whole' || val === 'half' || val === 'dotted_half';
}

function hasDot(val: RhythmNoteValue): boolean {
  return val === 'dotted_half' || val === 'dotted_quarter' || val === 'dotted_eighth';
}

function beamCountOf(val: RhythmNoteValue): number {
  if (val === 'sixteenth') return 2;
  if (val === 'eighth' || val === 'dotted_eighth') return 1;
  return 0;
}

/**
 * RhythmMeasureNotation
 * Pure vector conservatory-engraved SVG measure renderer supporting whole (1'lik),
 * half (2'lik), dotted half, quarter (4'lük), dotted quarter, beamed/flagged eighth (8'lik),
 * dotted eighth, beamed/flagged sixteenth (16'lık), and bracketed eighth/quarter triplets (üçleme).
 */
export const RhythmMeasureNotation: React.FC<RhythmMeasureNotationProps> = ({
  measure,
  revealed,
  isCorrect,
  activeNoteIndex = -1,
  headerTitle,
  headerBadge,
  headerRightText,
  footerText,
  className = '',
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  // Staff geometry (5 crisp ivory lines, span = 48px, identical line spacing to MusicalStaff)
  const SVG_W = 560;
  const SVG_H = 166;
  const LINE_YS = [54, 66, 78, 90, 102]; // Line 5 (top) -> Line 1 (bottom), Line 2 (Sol) = 90
  const NOTE_Y = 78; // Middle staff line (Si4) for balanced classical rhythmic engraving
  const STEM_TOP_Y = 38; // Clean 40px upward stems

  // Compute balanced, collision-free horizontal layout across x = 132 .. 522
  const CONTENT_LEFT = 132;
  const CONTENT_RIGHT = 524;
  const CONTENT_SPAN = CONTENT_RIGHT - CONTENT_LEFT;

  // Assign visual slot weights so 16th/triplet notes stay airy while whole/half notes breathe
  const itemVisualWeight = (val: RhythmNoteValue, isTriplet: boolean): number => {
    if (isTriplet) return val === 'quarter' ? 1.45 : 1.0;
    switch (val) {
      case 'whole':
        return 3.4;
      case 'dotted_half':
        return 2.6;
      case 'half':
        return 2.15;
      case 'dotted_quarter':
        return 1.75;
      case 'quarter':
        return 1.38;
      case 'dotted_eighth':
        return 1.15;
      case 'eighth':
        return 1.02;
      case 'sixteenth':
        return 0.88;
      case 'quarter_rest':
        return 1.25;
    }
  };

  const GROUP_GAP_WEIGHT = 0.55;
  const totalWeight = measure.groups.reduce((acc, grp, gIdx) => {
    const itemsW = grp.items.reduce(
      (sum, it) => sum + itemVisualWeight(it.value, Boolean(grp.triplet)),
      0
    );
    return acc + itemsW + (gIdx > 0 ? GROUP_GAP_WEIGHT : 0);
  }, 0);

  const unitPx = CONTENT_SPAN / Math.max(totalWeight, 1);

  let cursor = 0;
  let flatCounter = 0;
  let soundCounter = 0;
  const positionedGroups: PositionedGroup[] = measure.groups.map((grp, gIdx) => {
    if (gIdx > 0) {
      cursor += GROUP_GAP_WEIGHT;
    }
    const groupStart = cursor;
    const notes: PositionedNote[] = grp.items.map((it) => {
      const w = itemVisualWeight(it.value, Boolean(grp.triplet));
      const x = CONTENT_LEFT + (cursor + w * 0.44) * unitPx;
      const stemX = x + 6.9;
      cursor += w;
      const isRest = it.value === 'quarter_rest';
      const positioned: PositionedNote = {
        flatIndex: flatCounter++,
        soundIndex: isRest ? null : soundCounter++,
        value: it.value,
        beats: it.beats,
        x,
        stemX,
      };
      return positioned;
    });
    const groupEnd = cursor;
    const centerX = CONTENT_LEFT + ((groupStart + groupEnd) / 2) * unitPx;

    return {
      notes,
      triplet: Boolean(grp.triplet),
      totalBeats: grp.totalBeats,
      breakdownLabel: grp.breakdownLabel,
      centerX,
    };
  });

  const [topNum, botNum] = measure.timeSignature.split('/');

  const difficultyTone =
    measure.difficulty === 'easy'
      ? 'text-[#34D399]'
      : measure.difficulty === 'medium'
        ? 'text-[#F2DCAC]'
        : 'text-[#FB7185]';

  return (
    <div className={`shrink-0 landscape:my-auto rounded-2xl bg-[#070B13]/55 border border-white/[0.06] px-2 py-2 sm:px-3 sm:py-2.5 space-y-1.5 text-[#F8F6F1] ${className}`}>
      {/* Unboxed Conservatory Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#94A3B8]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`font-semibold shrink-0 ${
              revealed
                ? isCorrect
                  ? 'text-[#34D399]'
                  : 'text-[#F2DCAC]'
                : 'text-[#E2C07D]'
            }`}
          >
            {headerTitle ?? (en ? 'Bar Reading' : 'Ölçü Okuma')}
          </span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className={`font-semibold truncate ${headerBadge ? 'text-[#CBD5E1]' : difficultyTone}`}>
            {headerBadge ?? (en ? `${measure.difficultyLabel} Level` : `${measure.difficultyLabel} Seviye`)}
          </span>
        </div>
        <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
          {headerRightText ?? (revealed ? measure.mathProof : en ? 'Find time signature (?)' : 'Ölçü sayısını (?) bul')}
        </span>
      </div>

      {/* Crisp Scroll-Safe Engraved Measure SVG */}
      <div className="w-full overflow-x-auto touch-pan-x">
        <svg
          viewBox={`8 14 ${SVG_W - 16} ${SVG_H - 22}`}
          className="w-full min-w-[280px] h-[clamp(124px,21vh,190px)] landscape:h-[clamp(132px,31vh,206px)] select-none"
          role="img"
          aria-label={en ? 'Rhythm bar notation' : 'Ritim ölçüsü nota gösterimi'}
        >
          {/* 5 Crisp Luminous Ivory Staff Lines */}
          {LINE_YS.map((ly) => (
            <line
              key={ly}
              x1="16"
              y1={ly}
              x2={SVG_W - 16}
              y2={ly}
              stroke="#E2E8F0"
              strokeOpacity="0.44"
              strokeWidth="1.3"
            />
          ))}

          {/* Left Opening Barline & Right Closing Double Barline */}
          <line x1="16" y1="54" x2="16" y2="102" stroke="#F8F6F1" strokeOpacity="0.68" strokeWidth="1.8" />
          <line x1={SVG_W - 22} y1="54" x2={SVG_W - 22} y2="102" stroke="#F8F6F1" strokeOpacity="0.54" strokeWidth="1.3" />
          <line x1={SVG_W - 16} y1="54" x2={SVG_W - 16} y2="102" stroke="#F8F6F1" strokeOpacity="0.9" strokeWidth="2.8" />

          {/* Clean Inline SVG Sol Anahtarı anchored mathematically to Line 2 (y = 90) */}
          <g transform="translate(20, 24.86) scale(0.8571)" aria-hidden="true">
            <TrebleClefStaffGlyph color="#F8F6F1" opacity={0.96} />
          </g>

          {/* Time Signature Slot: Mystery '?' before answer, Stacked 4/4 · 3/4 · 2/4 after answer */}
          {revealed ? (
            <g aria-label={en ? `Time signature ${measure.timeSignature}` : `Ölçü sayısı ${measure.timeSignature}`}>
              <rect
                x="72"
                y="49"
                width="36"
                height="58"
                rx="8"
                fill={isCorrect ? 'rgba(52, 211, 153, 0.14)' : 'rgba(226, 192, 125, 0.14)'}
                stroke={isCorrect ? 'rgba(52, 211, 153, 0.58)' : 'rgba(226, 192, 125, 0.58)'}
                strokeWidth="1.2"
              />
              <text
                x="90"
                y="75"
                textAnchor="middle"
                fontSize="26"
                fontWeight="700"
                fill={isCorrect ? '#34D399' : '#F2DCAC'}
                fontFamily="Fraunces, Georgia, serif"
              >
                {topNum}
              </text>
              <text
                x="90"
                y="99"
                textAnchor="middle"
                fontSize="26"
                fontWeight="700"
                fill={isCorrect ? '#34D399' : '#F2DCAC'}
                fontFamily="Fraunces, Georgia, serif"
              >
                {botNum}
              </text>
            </g>
          ) : (
            <g aria-label={en ? 'Unknown time signature' : 'Bilinmeyen ölçü sayısı'}>
              <rect
                x="72"
                y="50"
                width="36"
                height="56"
                rx="9"
                fill="rgba(226, 192, 125, 0.12)"
                stroke="#E2C07D"
                strokeOpacity="0.65"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text
                x="90"
                y="87"
                textAnchor="middle"
                fontSize="28"
                fontWeight="700"
                fill="#F2DCAC"
                fontFamily="Fraunces, Georgia, serif"
              >
                ?
              </text>
            </g>
          )}

          {/* Engraved Rhythmic Groups (Beams, Flags, Dots, Triplet Brackets & Noteheads) */}
          {positionedGroups.map((group, gIdx) => {
            const notes = group.notes;
            const isBeamedGroup =
              notes.length >= 2 && notes.every((n) => beamCountOf(n.value) >= 1);
            const firstNote = notes[0];
            const lastNote = notes[notes.length - 1];

            // Compute secondary beam segments for 16th notes inside a beamed group
            const secondaryBeams: Array<{ x1: number; x2: number }> = [];
            if (isBeamedGroup) {
              let i = 0;
              while (i < notes.length) {
                if (beamCountOf(notes[i].value) === 2) {
                  const start = i;
                  while (i + 1 < notes.length && beamCountOf(notes[i + 1].value) === 2) {
                    i++;
                  }
                  const end = i;
                  if (end > start) {
                    secondaryBeams.push({
                      x1: notes[start].stemX,
                      x2: notes[end].stemX,
                    });
                  } else {
                    // Single 16th paired with a dotted 8th: classic inward partial beamlet
                    const stubDir = start === 0 ? 1 : -1;
                    const stubLen = 11;
                    secondaryBeams.push({
                      x1: notes[start].stemX,
                      x2: notes[start].stemX + stubDir * stubLen,
                    });
                  }
                }
                i++;
              }
            }

            const isQuarterTriplet = group.triplet && !isBeamedGroup;
            const groupActive = notes.some(
              (n) => n.soundIndex !== null && n.soundIndex === activeNoteIndex
            );
            const beamStroke = groupActive ? '#F2DCAC' : '#F8F6F1';

            return (
              <g key={`grp-${gIdx}`}>
                {/* Primary & Secondary Beams */}
                {isBeamedGroup && (
                  <g>
                    <line
                      x1={firstNote.stemX - 0.8}
                      y1={STEM_TOP_Y}
                      x2={lastNote.stemX + 0.8}
                      y2={STEM_TOP_Y}
                      stroke={beamStroke}
                      strokeWidth="4.6"
                      strokeLinecap="butt"
                    />
                    {secondaryBeams.map((sb, sIdx) => (
                      <line
                        key={`sb-${sIdx}`}
                        x1={sb.x1 - 0.6}
                        y1={STEM_TOP_Y + 7.5}
                        x2={sb.x2 + 0.6}
                        y2={STEM_TOP_Y + 7.5}
                        stroke={beamStroke}
                        strokeWidth="4.2"
                        strokeLinecap="butt"
                      />
                    ))}
                  </g>
                )}

                {/* Conservatory Triplet Numeral / Bracket ('3') */}
                {group.triplet && (
                  <g aria-label={en ? 'Triplet' : 'Üçleme'}>
                    {isQuarterTriplet ? (
                      <>
                        {/* Full square bracket ┌── 3 ──┐ for quarter-note triplets */}
                        <path
                          d={`M ${firstNote.stemX - 4} ${STEM_TOP_Y - 8}
                              L ${firstNote.stemX - 4} ${STEM_TOP_Y - 17}
                              L ${(firstNote.stemX + lastNote.stemX) / 2 - 11} ${STEM_TOP_Y - 17}`}
                          fill="none"
                          stroke="#E2C07D"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${(firstNote.stemX + lastNote.stemX) / 2 + 11} ${STEM_TOP_Y - 17}
                              L ${lastNote.stemX + 4} ${STEM_TOP_Y - 17}
                              L ${lastNote.stemX + 4} ${STEM_TOP_Y - 8}`}
                          fill="none"
                          stroke="#E2C07D"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                        <text
                          x={(firstNote.stemX + lastNote.stemX) / 2}
                          y={STEM_TOP_Y - 12}
                          textAnchor="middle"
                          fontSize="14"
                          fontWeight="700"
                          fontStyle="italic"
                          fill="#F2DCAC"
                          fontFamily="Fraunces, Georgia, serif"
                        >
                          3
                        </text>
                      </>
                    ) : (
                      <>
                        {/* Clean centered italic '3' with gentle wings above beamed eighth triplet */}
                        <line
                          x1={firstNote.stemX}
                          y1={STEM_TOP_Y - 12}
                          x2={(firstNote.stemX + lastNote.stemX) / 2 - 9}
                          y2={STEM_TOP_Y - 12}
                          stroke="#E2C07D"
                          strokeOpacity="0.68"
                          strokeWidth="1.3"
                        />
                        <line
                          x1={(firstNote.stemX + lastNote.stemX) / 2 + 9}
                          y1={STEM_TOP_Y - 12}
                          x2={lastNote.stemX}
                          y2={STEM_TOP_Y - 12}
                          stroke="#E2C07D"
                          strokeOpacity="0.68"
                          strokeWidth="1.3"
                        />
                        <text
                          x={(firstNote.stemX + lastNote.stemX) / 2}
                          y={STEM_TOP_Y - 7}
                          textAnchor="middle"
                          fontSize="14"
                          fontWeight="700"
                          fontStyle="italic"
                          fill="#F2DCAC"
                          fontFamily="Fraunces, Georgia, serif"
                        >
                          3
                        </text>
                      </>
                    )}
                  </g>
                )}

                {/* Individual Noteheads, Rests, Stems, Standalone Flags & Augmentation Dots */}
                {notes.map((n) => {
                  if (n.value === 'quarter_rest') {
                    // Classic calligraphic quarter rest (Dörtlük Es) centered vertically on staff lines 2..4
                    return (
                      <g key={`n-${n.flatIndex}`} aria-label={en ? 'Crotchet rest' : 'Dörtlük es'}>
                        <path
                          d={`M ${n.x - 3} 59
                              L ${n.x + 5.5} 69.5
                              L ${n.x - 3.5} 79.5
                              L ${n.x + 5} 89.5
                              C ${n.x - 1.5} 88.5, ${n.x - 5.5} 92.5, ${n.x - 2.5} 98.5
                              C ${n.x - 1} 101.2, ${n.x + 2.5} 102, ${n.x + 4.5} 101`}
                          fill="none"
                          stroke="#F8F6F1"
                          strokeWidth="2.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    );
                  }

                  const isActive = n.soundIndex !== null && n.soundIndex === activeNoteIndex;
                  const hollow = isHollowNote(n.value);
                  const dotted = hasDot(n.value);
                  const noteColor = isActive ? '#F2DCAC' : '#F8F6F1';
                  const noteAccent = isActive ? '#E2C07D' : '#FFFFFF';
                  const standaloneFlags = !isBeamedGroup ? beamCountOf(n.value) : 0;

                  return (
                    <g key={`n-${n.flatIndex}`}>
                      {/* Soft Champagne Playback Halo */}
                      {isActive && (
                        <ellipse
                          cx={n.x}
                          cy={NOTE_Y}
                          rx="13.5"
                          ry="9.5"
                          fill="rgba(226, 192, 125, 0.44)"
                        />
                      )}

                      {/* Stem (all notes except whole note) */}
                      {n.value !== 'whole' && (
                        <line
                          x1={n.stemX}
                          y1={NOTE_Y - 1}
                          x2={n.stemX}
                          y2={STEM_TOP_Y}
                          stroke={noteColor}
                          strokeWidth="1.8"
                        />
                      )}

                      {/* Standalone Calligraphic Flag(s) for ungrouped 8th / 16th */}
                      {standaloneFlags >= 1 && (
                        <path
                          d={`M ${n.stemX} ${STEM_TOP_Y}
                              C ${n.stemX + 10} ${STEM_TOP_Y + 5}, ${n.stemX + 14} ${STEM_TOP_Y + 14}, ${n.stemX + 8} ${STEM_TOP_Y + 23}`}
                          fill="none"
                          stroke={noteColor}
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                      )}
                      {standaloneFlags >= 2 && (
                        <path
                          d={`M ${n.stemX} ${STEM_TOP_Y + 8}
                              C ${n.stemX + 10} ${STEM_TOP_Y + 13}, ${n.stemX + 14} ${STEM_TOP_Y + 21}, ${n.stemX + 8} ${STEM_TOP_Y + 29}`}
                          fill="none"
                          stroke={noteColor}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      )}

                      {/* Notehead: Whole vs Half (Hollow) vs Solid Tilted Oval */}
                      {n.value === 'whole' ? (
                        <g>
                          <ellipse
                            cx={n.x}
                            cy={NOTE_Y}
                            rx="9.4"
                            ry="6.1"
                            fill="none"
                            stroke={noteColor}
                            strokeWidth="2.7"
                          />
                          <ellipse
                            cx={n.x}
                            cy={NOTE_Y}
                            rx="4.6"
                            ry="3.8"
                            transform={`rotate(24 ${n.x} ${NOTE_Y})`}
                            fill="#090E18"
                          />
                        </g>
                      ) : hollow ? (
                        <ellipse
                          cx={n.x}
                          cy={NOTE_Y}
                          rx="7.8"
                          ry="5.5"
                          transform={`rotate(-18 ${n.x} ${NOTE_Y})`}
                          fill="#090E18"
                          stroke={noteColor}
                          strokeWidth="2.3"
                        />
                      ) : (
                        <ellipse
                          cx={n.x}
                          cy={NOTE_Y}
                          rx="7.6"
                          ry="5.4"
                          transform={`rotate(-18 ${n.x} ${NOTE_Y})`}
                          fill={noteColor}
                          stroke={noteAccent}
                          strokeWidth="0.6"
                        />
                      )}

                      {/* Augmentation Dot (Noktalı Nota: +50% duration) */}
                      {dotted && (
                        <circle
                          cx={n.x + 13.5}
                          cy={NOTE_Y - 5}
                          r="2.6"
                          fill={isActive ? '#F2DCAC' : '#F8F6F1'}
                        />
                      )}
                    </g>
                  );
                })}

                {/* Post-Answer Per-Group Beat Value Readout Underneath the Staff */}
                {revealed && (
                  <g>
                    {notes.length >= 2 && (
                      <path
                        d={`M ${firstNote.x - 5} 118 L ${firstNote.x - 5} 123 L ${lastNote.x + 5} 123 L ${lastNote.x + 5} 118`}
                        fill="none"
                        stroke="#E2C07D"
                        strokeOpacity="0.58"
                        strokeWidth="1.2"
                      />
                    )}
                    <text
                      x={group.centerX}
                      y={142}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight="600"
                      fill="#F2DCAC"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {group.breakdownLabel}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Quiet Unboxed Educational Footnote */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8 text-[11px] sm:text-xs text-[#94A3B8]">
        <span className="leading-snug">
          {footerText ??
            (revealed
              ? measure.formulaText
              : en
                ? 'Hint: Semibreve = 4 · Minim = 2 · Crotchet = 1 · Quaver = ½ · Semiquaver = ¼ · Dot adds +½'
                : 'İpucu: 1’lik = 4 · 2’lik = 2 · 4’lük = 1 · 8’lik = ½ · 16’lık = ¼ · Nokta +½ ekler')}
        </span>
      </div>
    </div>
  );
};
