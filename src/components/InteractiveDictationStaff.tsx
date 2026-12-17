import React, { useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { useLanguage } from '../i18n';
import {
  diatonicStepToMidi,
  midiToSolfege,
  midiToStaffPosition,
} from '../types/music';
import { TrebleClefStaffGlyph } from './TrebleClefIcon';

interface InteractiveDictationStaffProps {
  slotCount: number;
  placedNotes: Array<number | null>;
  targetNotes: number[];
  evaluated: boolean;
  playingNotes?: number[];
  onPlaceNote: (slotIndex: number, midi: number) => void;
  onClearAll: () => void;
  onPlayUserMelody: () => void;
}

// Clickable treble staff pitch steps from Do4 (-2) up to Sol5 (+9)
const CLICKABLE_STEPS = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2];
const STEP_Y = 8.5; // Generous 8.5px per diatonic step (17px between staff lines) for effortless clicking
const E4_Y = 132;
const STAFF_LINE_STEPS = [8, 6, 4, 2, 0]; // F5, D5, B4, G4, E4

export const InteractiveDictationStaff: React.FC<InteractiveDictationStaffProps> = ({
  slotCount,
  placedNotes,
  targetNotes,
  evaluated,
  playingNotes = [],
  onPlaceNote,
  onClearAll,
  onPlayUserMelody,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const [accidental, setAccidental] = useState<'natural' | 'sharp' | 'flat'>('natural');
  const [hoverCell, setHoverCell] = useState<{ slot: number; step: number } | null>(null);

  const svgWidth = 520;
  const svgHeight = 182;
  const startX = 112;
  const endX = 480;
  const slotWidth = (endX - startX) / slotCount;

  const getSlotCenterX = (idx: number) => startX + slotWidth * idx + slotWidth / 2;
  const getStepY = (step: number) => E4_Y - step * STEP_Y;

  const filledCount = placedNotes.filter((n) => n !== null).length;

  const handleCellClick = (slotIdx: number, step: number) => {
    if (evaluated) return;
    const midi = diatonicStepToMidi(step, accidental);
    pianoSynth.playNote(midi, 0.9, 0, 0.68);
    onPlaceNote(slotIdx, midi);
  };

  const hoverMidi =
    hoverCell !== null ? diatonicStepToMidi(hoverCell.step, accidental) : null;

  return (
    <div className="space-y-3 sm:space-y-4 mland:space-y-2.5">
      {/* Accidental Selector & Live Hover Pitch Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="segment-rail grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-xl w-full sm:w-auto">
          {(
            [
              { id: 'natural', label: en ? '♮ Natural' : '♮ Doğal' },
              { id: 'sharp', label: en ? '♯ Sharp' : '♯ Diyez' },
              { id: 'flat', label: en ? '♭ Flat' : '♭ Bemol' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={evaluated}
              onClick={() => setAccidental(item.id)}
              className={`min-h-[38px] mland:min-h-[34px] px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                accidental === item.id
                  ? 'btn-gold !shadow-none'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              } disabled:opacity-50`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="text-[11px] sm:text-xs font-mono tabular-nums text-[#CBD5E1]">
          {hoverMidi !== null && !evaluated ? (
            <span>
              {en ? 'Note to place:' : 'İşaretlenecek ses:'}{' '}
              <strong className="text-[#FBBF24]">{midiToSolfege(hoverMidi, true, lang)}</strong>
            </span>
          ) : (
            <span className="text-[#94A3B8]">
              {en
                ? `Tap staff lines or spaces · ${filledCount}/${slotCount} notes`
                : `Dizekteki çizgi veya aralıklara dokun · ${filledCount}/${slotCount} nota`}
            </span>
          )}
        </div>
      </div>

      {/* Interactive SVG Staff Canvas */}
      <div className="w-full overflow-x-auto touch-pan-x">
        <div className="min-w-[380px] sm:min-w-[460px] mland:min-w-0 card-recessed rounded-2xl px-2 sm:px-3 py-1.5 sm:py-2">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-[clamp(108px,18.5vh,184px)] landscape:h-[clamp(116px,30vh,196px)] max-h-[24vh] landscape:max-h-[38vh] select-none touch-manipulation"
            role="img"
            aria-label={en ? 'Interactive melodic dictation staff' : 'Etkileşimli ezgi diktesi dizeği'}
            onMouseLeave={() => setHoverCell(null)}
          >
            {/* Column Slot Backgrounds & Number Labels */}
            {Array.from({ length: slotCount }).map((_, slotIdx) => {
              const colX = startX + slotIdx * slotWidth;
              const isHoveredCol = hoverCell?.slot === slotIdx && !evaluated;
              const isCorrectSlot =
                evaluated && placedNotes[slotIdx] === targetNotes[slotIdx];

              return (
                <g key={`col-${slotIdx}`}>
                  <rect
                    x={colX + 4}
                    y={24}
                    width={slotWidth - 8}
                    height={146}
                    rx={12}
                    fill={
                      evaluated
                        ? isCorrectSlot
                          ? 'rgba(16, 185, 129, 0.07)'
                          : 'rgba(244, 63, 94, 0.07)'
                        : isHoveredCol
                          ? 'rgba(245, 158, 11, 0.07)'
                          : 'rgba(248, 250, 252, 0.02)'
                    }
                    stroke={
                      isHoveredCol
                        ? 'rgba(245, 158, 11, 0.28)'
                        : 'rgba(248, 250, 252, 0.05)'
                    }
                    strokeWidth="1"
                  />
                  <text
                    x={getSlotCenterX(slotIdx)}
                    y={18}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#94A3B8"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {en ? `Note ${slotIdx + 1}` : `${slotIdx + 1}. Nota`}
                  </text>
                </g>
              );
            })}

            {/* 5 Crisp Ivory Treble Staff Lines */}
            {STAFF_LINE_STEPS.map((step) => {
              const y = getStepY(step);
              return (
                <line
                  key={`line-${step}`}
                  x1="20"
                  y1={y}
                  x2={svgWidth - 18}
                  y2={y}
                  stroke="#F8FAFC"
                  strokeOpacity="0.28"
                  strokeWidth="1.35"
                />
              );
            })}

            {/* Left & Right Barlines */}
            <line
              x1="20"
              y1={getStepY(8)}
              x2="20"
              y2={getStepY(0)}
              stroke="#F8FAFC"
              strokeOpacity="0.4"
              strokeWidth="1.8"
            />
            <line
              x1={svgWidth - 23}
              y1={getStepY(8)}
              x2={svgWidth - 23}
              y2={getStepY(0)}
              stroke="#F8FAFC"
              strokeOpacity="0.3"
              strokeWidth="1.3"
            />
            <line
              x1={svgWidth - 18}
              y1={getStepY(8)}
              x2={svgWidth - 18}
              y2={getStepY(0)}
              stroke="#F8FAFC"
              strokeOpacity="0.5"
              strokeWidth="2.6"
            />

            {/* Vector-Engraved Treble Clef anchored mathematically to Line 2 (y = 115, Sol4) */}
            <g transform="translate(26, 22.71) scale(1.2143)" aria-hidden="true">
              <TrebleClefStaffGlyph color="#F59E0B" opacity={0.94} />
            </g>

            {/* Ghost Hover Preview Note */}
            {hoverCell && !evaluated && (
              <g pointerEvents="none" opacity="0.55">
                {hoverCell.step === -2 && (
                  <line
                    x1={getSlotCenterX(hoverCell.slot) - 16}
                    y1={getStepY(-2)}
                    x2={getSlotCenterX(hoverCell.slot) + 16}
                    y2={getStepY(-2)}
                    stroke="#FBBF24"
                    strokeWidth="1.5"
                  />
                )}
                {accidental !== 'natural' && (
                  <text
                    x={getSlotCenterX(hoverCell.slot) - 20}
                    y={getStepY(hoverCell.step) + 5}
                    textAnchor="middle"
                    fontSize="16"
                    fontWeight="600"
                    fill="#FBBF24"
                  >
                    {accidental === 'sharp' ? '♯' : '♭'}
                  </text>
                )}
                <ellipse
                  cx={getSlotCenterX(hoverCell.slot)}
                  cy={getStepY(hoverCell.step)}
                  rx="8.5"
                  ry="6.2"
                  transform={`rotate(-18 ${getSlotCenterX(hoverCell.slot)} ${getStepY(hoverCell.step)})`}
                  fill="#F59E0B"
                />
              </g>
            )}

            {/* Placed User Notes + Post-Evaluation True Target Comparison */}
            {Array.from({ length: slotCount }).map((_, slotIdx) => {
              const userMidi = placedNotes[slotIdx];
              const targetMidi = targetNotes[slotIdx];
              const cx = getSlotCenterX(slotIdx);

              const userPos = userMidi !== null ? midiToStaffPosition(userMidi, lang) : null;
              const targetPos = evaluated && targetMidi !== undefined ? midiToStaffPosition(targetMidi, lang) : null;
              const isMatch = evaluated && userMidi === targetMidi;

              const userColor = evaluated
                ? isMatch
                  ? '#10B981'
                  : '#F43F5E'
                : userMidi !== null && playingNotes.includes(userMidi)
                  ? '#FDE68A'
                  : '#F59E0B';

              return (
                <g key={`notes-${slotIdx}`} pointerEvents="none">
                  {/* Show true target note in amber outline beside missed user note */}
                  {evaluated && !isMatch && targetPos && (
                    <g>
                      {targetPos.diatonicStep <= -2 && (
                        <line
                          x1={cx + 12 - 14}
                          y1={getStepY(-2)}
                          x2={cx + 12 + 14}
                          y2={getStepY(-2)}
                          stroke="#FBBF24"
                          strokeWidth="1.5"
                        />
                      )}
                      {targetPos.accidental && (
                        <text
                          x={cx + 12 - 17}
                          y={getStepY(targetPos.diatonicStep) + 5}
                          textAnchor="middle"
                          fontSize="14"
                          fontWeight="700"
                          fill="#FBBF24"
                        >
                          {targetPos.accidental === 'sharp' ? '♯' : '♭'}
                        </text>
                      )}
                      <ellipse
                        cx={cx + 12}
                        cy={getStepY(targetPos.diatonicStep)}
                        rx="8"
                        ry="5.8"
                        transform={`rotate(-18 ${cx + 12} ${getStepY(targetPos.diatonicStep)})`}
                        fill="rgba(245, 158, 11, 0.22)"
                        stroke="#FBBF24"
                        strokeWidth="2"
                      />
                    </g>
                  )}

                  {/* User's placed note */}
                  {userPos && (
                    <g>
                      {userPos.diatonicStep <= -2 && (
                        <line
                          x1={cx - (evaluated && !isMatch ? 10 : 0) - 15}
                          y1={getStepY(-2)}
                          x2={cx - (evaluated && !isMatch ? 10 : 0) + 15}
                          y2={getStepY(-2)}
                          stroke="#F8FAFC"
                          strokeOpacity="0.6"
                          strokeWidth="1.5"
                        />
                      )}
                      {userPos.accidental && (
                        <text
                          x={cx - (evaluated && !isMatch ? 10 : 0) - 20}
                          y={getStepY(userPos.diatonicStep) + 5}
                          textAnchor="middle"
                          fontSize="16"
                          fontWeight="700"
                          fill={userColor}
                        >
                          {userPos.accidental === 'sharp' ? '♯' : '♭'}
                        </text>
                      )}
                      <ellipse
                        cx={cx - (evaluated && !isMatch ? 10 : 0)}
                        cy={getStepY(userPos.diatonicStep)}
                        rx="8.5"
                        ry="6.2"
                        transform={`rotate(-18 ${cx - (evaluated && !isMatch ? 10 : 0)} ${getStepY(userPos.diatonicStep)})`}
                        fill={userColor}
                      />
                      {/* Stem */}
                      {userPos.diatonicStep < 4 ? (
                        <line
                          x1={cx - (evaluated && !isMatch ? 10 : 0) + 7.5}
                          y1={getStepY(userPos.diatonicStep) - 1}
                          x2={cx - (evaluated && !isMatch ? 10 : 0) + 7.5}
                          y2={getStepY(userPos.diatonicStep) - 34}
                          stroke={userColor}
                          strokeWidth="1.8"
                        />
                      ) : (
                        <line
                          x1={cx - (evaluated && !isMatch ? 10 : 0) - 7.5}
                          y1={getStepY(userPos.diatonicStep) + 1}
                          x2={cx - (evaluated && !isMatch ? 10 : 0) - 7.5}
                          y2={getStepY(userPos.diatonicStep) + 34}
                          stroke={userColor}
                          strokeWidth="1.8"
                        />
                      )}
                    </g>
                  )}

                  {/* Bottom Solfège Readout per Slot */}
                  <text
                    x={cx}
                    y={166}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={
                      evaluated
                        ? isMatch
                          ? '#34D399'
                          : '#FBBF24'
                        : userPos
                          ? '#FBBF24'
                          : '#475569'
                    }
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {evaluated && targetPos
                      ? isMatch
                        ? userPos?.fullName
                        : `${userPos?.fullName ?? '—'} → ${targetPos.fullName}`
                      : userPos
                        ? userPos.fullName
                        : en
                          ? 'Tap'
                          : 'Dokun'}
                  </text>
                </g>
              );
            })}

            {/* Invisible High-Precision Interactive Hit Bands per Slot & Pitch */}
            {!evaluated &&
              Array.from({ length: slotCount }).map((_, slotIdx) =>
                CLICKABLE_STEPS.map((step) => {
                  const colX = startX + slotIdx * slotWidth;
                  const cy = getStepY(step);
                  return (
                    <rect
                      key={`hit-${slotIdx}-${step}`}
                      x={colX + 4}
                      y={cy - STEP_Y / 2}
                      width={slotWidth - 8}
                      height={STEP_Y}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoverCell({ slot: slotIdx, step })}
                      onClick={() => handleCellClick(slotIdx, step)}
                    />
                  );
                })
              )}
          </svg>
        </div>
      </div>

      {/* Helper Controls Below Staff */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={filledCount === 0}
          onClick={onPlayUserMelody}
          className="btn-surface min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5 text-[#F59E0B] fill-current" />
          <span>{en ? 'Play My Melody' : 'Yazdığımı Dinle'}</span>
        </button>

        {!evaluated && (
          <button
            type="button"
            disabled={filledCount === 0}
            onClick={onClearAll}
            className="btn-surface min-h-[42px] px-3.5 py-2 rounded-xl text-xs text-[#94A3B8] hover:text-[#F8F6F1] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{en ? 'Clear Staff' : 'Dizeği Temizle'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
