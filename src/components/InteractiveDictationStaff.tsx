import React, { useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { useLanguage } from '../i18n';
import {
  clefDiatonicStepToMidi,
  ClefType,
  midiToClefStaffPosition,
  midiToSolfege,
} from '../types/music';
import { TrebleClefStaffGlyph } from './TrebleClefIcon';

interface InteractiveDictationStaffProps {
  clef?: 'treble' | 'bass';
  slotCount: number;
  placedNotes: Array<number | null>;
  targetNotes: number[];
  evaluated: boolean;
  playingNotes?: number[];
  onPlaceNote: (slotIndex: number, midi: number) => void;
  onClearAll: () => void;
  onPlayUserMelody: () => void;
}

// Clickable staff pitch steps from step -2 (lower ledger: Do4 in Treble / Mi2 in Bass) up to step +10 (upper ledger: La5 in Treble / Do4 in Bass)
const CLICKABLE_STEPS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2];
const STEP_Y = 8.5; // Generous 8.5px per diatonic step (17px between staff lines) for effortless clicking
const BOTTOM_LINE_Y = 132;
const STAFF_LINE_STEPS = [8, 6, 4, 2, 0];

export const InteractiveDictationStaff: React.FC<InteractiveDictationStaffProps> = ({
  clef = 'treble',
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

  const activeClef: ClefType = clef === 'bass' ? 'bass' : 'treble';
  const svgWidth = slotCount >= 5 ? 580 : 520;
  const svgHeight = 196;
  const startX = 108;
  const endX = svgWidth - 28;
  const slotWidth = (endX - startX) / slotCount;

  const getSlotCenterX = (idx: number) => startX + slotWidth * idx + slotWidth / 2;
  const getStepY = (step: number) => BOTTOM_LINE_Y - step * STEP_Y;

  const filledCount = placedNotes.filter((n) => n !== null).length;

  const handleCellClick = (slotIdx: number, step: number) => {
    if (evaluated) return;
    const midi = clefDiatonicStepToMidi(activeClef, step, accidental);
    pianoSynth.playNote(midi, 0.9, 0, 0.68);
    onPlaceNote(slotIdx, midi);
  };

  const hoverMidi =
    hoverCell !== null ? clefDiatonicStepToMidi(activeClef, hoverCell.step, accidental) : null;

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
              <strong className="text-[#F2DCAC]">{midiToSolfege(hoverMidi, true, lang)}</strong>
            </span>
          ) : (
            <span className="text-[#8E9AB0]">
              {en
                ? `Tap staff lines or spaces · ${filledCount}/${slotCount} notes`
                : `Dizekteki çizgi veya aralıklara dokun · ${filledCount}/${slotCount} nota`}
            </span>
          )}
        </div>
      </div>

      {/* Interactive Obsidian Conservatory Staff Canvas */}
      <div className="w-full overflow-x-auto touch-pan-x">
        <div className="min-w-[380px] sm:min-w-[460px] mland:min-w-0 rounded-2xl bg-[#070B13]/55 border border-white/[0.06] px-1.5 sm:px-2.5 py-2">
          <svg
            viewBox={`10 4 ${svgWidth - 20} ${svgHeight - 8}`}
            className="w-full h-[clamp(160px,27vh,248px)] landscape:h-[clamp(164px,38vh,260px)] select-none touch-manipulation"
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
                    height={142}
                    rx={12}
                    fill={
                      evaluated
                        ? isCorrectSlot
                          ? 'rgba(52, 211, 153, 0.11)'
                          : 'rgba(251, 113, 133, 0.1)'
                        : isHoveredCol
                          ? 'rgba(226, 192, 125, 0.14)'
                          : 'rgba(255, 255, 255, 0.025)'
                    }
                    stroke={
                      isHoveredCol
                        ? 'rgba(226, 192, 125, 0.5)'
                        : 'rgba(255, 255, 255, 0.08)'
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

            {/* 5 Crisp Luminous Ivory Staff Lines */}
            {STAFF_LINE_STEPS.map((step) => {
              const y = getStepY(step);
              return (
                <line
                  key={`line-${step}`}
                  x1="20"
                  y1={y}
                  x2={svgWidth - 18}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeOpacity="0.44"
                  strokeWidth="1.4"
                />
              );
            })}

            {/* Left & Right Barlines */}
            <line
              x1="20"
              y1={getStepY(8)}
              x2="20"
              y2={getStepY(0)}
              stroke="#F8F6F1"
              strokeOpacity="0.68"
              strokeWidth="1.8"
            />
            <line
              x1={svgWidth - 23}
              y1={getStepY(8)}
              x2={svgWidth - 23}
              y2={getStepY(0)}
              stroke="#F8F6F1"
              strokeOpacity="0.52"
              strokeWidth="1.3"
            />
            <line
              x1={svgWidth - 18}
              y1={getStepY(8)}
              x2={svgWidth - 18}
              y2={getStepY(0)}
              stroke="#F8F6F1"
              strokeOpacity="0.9"
              strokeWidth="2.6"
            />

            {/* Vector-Engraved Treble or Bass Clef */}
            {activeClef === 'bass' ? (
              <g transform="translate(0, -16) scale(1.4167)" aria-hidden="true">
                <circle cx="33.5" cy="68" r="5.1" fill="#F8F6F1" fillOpacity="0.96" />
                <path
                  d="M 28.8 67.6 C 28.2 57.5, 38.2 54.0, 47.2 56.2 C 57.8 58.8, 61.2 71.5, 55.6 83.4 C 50.4 94.2, 39.0 101.2, 26.2 104.8 Q 24.8 105.0 25.4 103.5 C 36.4 98.8, 45.6 91.2, 49.2 81.4 C 53.0 71.2, 50.6 61.6, 43.8 59.6 C 37.6 57.8, 32.4 61.2, 32.8 67.2 Z"
                  fill="#F8F6F1"
                  fillOpacity="0.96"
                />
                <circle cx="64.2" cy="62" r="2.75" fill="#F8F6F1" fillOpacity="0.96" />
                <circle cx="64.2" cy="74" r="2.75" fill="#F8F6F1" fillOpacity="0.96" />
              </g>
            ) : (
              <g transform="translate(26, 22.71) scale(1.2143)" aria-hidden="true">
                <TrebleClefStaffGlyph color="#F8F6F1" opacity={0.96} />
              </g>
            )}

            {/* Ghost Hover Preview Note */}
            {hoverCell && !evaluated && (
              <g pointerEvents="none" opacity="0.62">
                {(hoverCell.step === -2 || hoverCell.step === 10) && (
                  <line
                    x1={getSlotCenterX(hoverCell.slot) - 16}
                    y1={getStepY(hoverCell.step)}
                    x2={getSlotCenterX(hoverCell.slot) + 16}
                    y2={getStepY(hoverCell.step)}
                    stroke="#E2C07D"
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
                    fill="#F2DCAC"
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
                  fill="#E2C07D"
                />
              </g>
            )}

            {/* Placed User Notes + Post-Evaluation True Target Comparison */}
            {Array.from({ length: slotCount }).map((_, slotIdx) => {
              const userMidi = placedNotes[slotIdx];
              const targetMidi = targetNotes[slotIdx];
              const cx = getSlotCenterX(slotIdx);

              const userPos =
                userMidi !== null ? midiToClefStaffPosition(userMidi, activeClef, lang) : null;
              const targetPos =
                evaluated && targetMidi !== undefined
                  ? midiToClefStaffPosition(targetMidi, activeClef, lang)
                  : null;
              const isMatch = evaluated && userMidi === targetMidi;

              const userColor = evaluated
                ? isMatch
                  ? '#34D399'
                  : '#FB7185'
                : userMidi !== null && playingNotes.includes(userMidi)
                  ? '#F2DCAC'
                  : '#F8F6F1';

              return (
                <g key={`notes-${slotIdx}`} pointerEvents="none">
                  {/* Show true target note in satin champagne outline beside missed user note */}
                  {evaluated && !isMatch && targetPos && (
                    <g>
                      {(targetPos.diatonicStep <= -2 || targetPos.diatonicStep >= 10) && (
                        <line
                          x1={cx + 12 - 14}
                          y1={getStepY(targetPos.diatonicStep <= -2 ? -2 : 10)}
                          x2={cx + 12 + 14}
                          y2={getStepY(targetPos.diatonicStep <= -2 ? -2 : 10)}
                          stroke="#E2C07D"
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
                          fill="#F2DCAC"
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
                        fill="rgba(226, 192, 125, 0.24)"
                        stroke="#E2C07D"
                        strokeWidth="2"
                      />
                    </g>
                  )}

                  {/* User's placed note */}
                  {userPos && (
                    <g>
                      {(userPos.diatonicStep <= -2 || userPos.diatonicStep >= 10) && (
                        <line
                          x1={cx - (evaluated && !isMatch ? 10 : 0) - 15}
                          y1={getStepY(userPos.diatonicStep <= -2 ? -2 : 10)}
                          x2={cx - (evaluated && !isMatch ? 10 : 0) + 15}
                          y2={getStepY(userPos.diatonicStep <= -2 ? -2 : 10)}
                          stroke="#F8F6F1"
                          strokeOpacity="0.72"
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
                    y={180}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={
                      evaluated
                        ? isMatch
                          ? '#34D399'
                          : '#F2DCAC'
                        : userPos
                          ? '#F8F6F1'
                          : '#64748B'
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
          <Play className="w-3.5 h-3.5 text-[#E2C07D] fill-current" />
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
