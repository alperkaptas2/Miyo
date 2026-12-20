import React, { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../i18n';
import { isBlackKey, midiToOctave, midiToSolfege } from '../types/music';

interface VirtualPianoProps {
  /** Starting MIDI note (should be a C, e.g. 60 for C4 or 48 for C3) */
  startMidi?: number;
  /** Number of octaves (default 2 octaves + top C = 25 keys) */
  octaves?: number;
  /** Currently playing notes (from audio engine or key press) */
  activeNotes?: number[];
  /** Selected notes (for Level 3 multi-note identification) */
  selectedNotes?: number[];
  /** Post-submission correct highlight notes */
  correctNotes?: number[];
  /** Post-submission wrong highlight notes */
  wrongNotes?: number[];
  /** Optional computer keyboard shortcut hints shown on keys */
  keyboardMap?: Record<number, string>;
  onKeyPress: (midi: number) => void;
  disabled?: boolean;
  compact?: boolean;
}

interface PianoKeyDef {
  midi: number;
  isBlack: boolean;
  solfege: string;
  octave: number;
  whiteIndexBefore: number;
}

/**
 * VirtualPiano
 * Luxury 2-octave touch- and mouse-playable piano keyboard with warm ivory white keys,
 * satin obsidian black keys, and crisp Turkish solfège labels (Do–Si).
 */
export const VirtualPiano: React.FC<VirtualPianoProps> = ({
  startMidi = 60,
  octaves = 2,
  activeNotes = [],
  selectedNotes = [],
  correctNotes = [],
  wrongNotes = [],
  keyboardMap,
  onKeyPress,
  disabled = false,
  compact = false,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';

  const { whiteKeys, blackKeys } = useMemo(() => {
    const endMidi = startMidi + octaves * 12; // inclusive top C
    const whites: PianoKeyDef[] = [];
    const blacks: PianoKeyDef[] = [];

    let whiteCount = 0;
    for (let midi = startMidi; midi <= endMidi; midi++) {
      const black = isBlackKey(midi);
      const def: PianoKeyDef = {
        midi,
        isBlack: black,
        solfege: midiToSolfege(midi, false, lang),
        octave: midiToOctave(midi),
        whiteIndexBefore: whiteCount,
      };
      if (black) {
        blacks.push(def);
      } else {
        whites.push(def);
        whiteCount++;
      }
    }
    return { whiteKeys: whites, blackKeys: blacks };
  }, [startMidi, octaves, lang]);

  const activeSet = useMemo(() => new Set(activeNotes), [activeNotes]);
  const selectedSet = useMemo(() => new Set(selectedNotes), [selectedNotes]);
  const correctSet = useMemo(() => new Set(correctNotes), [correctNotes]);
  const wrongSet = useMemo(() => new Set(wrongNotes), [wrongNotes]);

  const whiteWidthPercent = 100 / whiteKeys.length;
  const blackWidthPercent = whiteWidthPercent * 0.64;

  const getKeyVisualState = (midi: number) => {
    if (correctSet.has(midi)) return 'correct';
    if (wrongSet.has(midi)) return 'wrong';
    if (selectedSet.has(midi)) return 'selected';
    if (activeSet.has(midi)) return 'playing';
    return 'idle';
  };

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const startOctaveNum = midiToOctave(startMidi);

  const scrollPianoTo = (position: 'start' | 'mid' | 'end') => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const target =
      position === 'start' ? 0 : position === 'end' ? maxScroll : Math.round(maxScroll * 0.5);
    el.scrollTo({ left: target, behavior: 'smooth' });
  };

  return (
    <div className="w-full space-y-2">
      {/* Mobile Portrait Octave Quick-Glide Bar (avoids mis-tapping keys while scrolling) */}
      {octaves >= 2 && (
        <div className="flex sm:hidden mland:hidden items-center justify-between gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => scrollPianoTo('start')}
            className="btn-surface min-h-[34px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#CBD5E1]"
          >
            <ChevronLeft className="w-3.5 h-3.5 text-[#E2C07D]" />
            <span>{en ? `C${startOctaveNum}` : `Do${startOctaveNum}`}</span>
          </button>
          <button
            type="button"
            onClick={() => scrollPianoTo('mid')}
            className="text-[11px] font-mono text-[#94A3B8] px-2 py-1"
          >
            {en ? 'Scroll Keys' : 'Klavyeyi Kaydır'}
          </button>
          <button
            type="button"
            onClick={() => scrollPianoTo('end')}
            className="btn-surface min-h-[34px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[#CBD5E1]"
          >
            <span>{en ? `C${startOctaveNum + octaves}` : `Do${startOctaveNum + octaves}`}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#E2C07D]" />
          </button>
        </div>
      )}

      <div ref={scrollRef} className="w-full overflow-x-auto pb-1 touch-pan-x">
        <div
          className={`relative select-none rounded-2xl bg-[#070A11] border border-white/12 p-2 sm:p-3 mland:p-2 shadow-[inset_0_2px_12px_rgba(0,0,0,0.9),0_16px_36px_-16px_rgba(2,4,10,0.95)] ${
            compact
              ? 'min-w-[520px] mland:min-w-0 mland:w-full'
              : 'min-w-[560px] mland:min-w-0 mland:w-full'
          }`}
        >
          {/* Classic concert grand burgundy felt strip + subtle PianoVision champagne keybed light */}
          <div className="h-2 mland:h-1.5 w-full rounded-t-md bg-gradient-to-r from-[#5B1420] via-[#8F2133] to-[#5B1420] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]" />
          <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E2C07D]/55 to-transparent mb-0.5" />

          <div
            className={`relative w-full ${
              compact
                ? 'h-[clamp(88px,16vh,148px)] landscape:h-[clamp(96px,26vh,156px)] max-h-[22vh] landscape:max-h-[34vh]'
                : 'h-[clamp(116px,22vh,188px)]'
            }`}
          >
          {/* Sculpted Warm Ivory White Keys */}
          <div className="flex h-full w-full gap-[2.5px]">
            {whiteKeys.map((k) => {
              const state = getKeyVisualState(k.midi);
              const isC = k.midi % 12 === 0;
              const shortcut = keyboardMap?.[k.midi];

              let surfaceClass =
                'bg-gradient-to-b from-[#FDFBF7] via-[#F5F1E8] to-[#E6DFD2] text-[#1E293B] shadow-[inset_0_-4px_0_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.95)] hover:from-[#FFFFFF] hover:to-[#EFE9DD]';
              if (state === 'correct') {
                surfaceClass =
                  'bg-gradient-to-b from-[#6EE7B7] via-[#34D399] to-[#10B981] text-[#052E16] shadow-[inset_0_-3px_0_rgba(5,46,22,0.22)]';
              } else if (state === 'wrong') {
                surfaceClass =
                  'bg-gradient-to-b from-[#FDA4AF] via-[#FB7185] to-[#E11D48] text-white shadow-[inset_0_-3px_0_rgba(76,5,25,0.28)]';
              } else if (state === 'selected') {
                surfaceClass =
                  'bg-gradient-to-b from-[#FAF0D7] via-[#E2C07D] to-[#C8A45D] text-[#080B12] shadow-[inset_0_-3px_0_rgba(92,68,26,0.3)]';
              } else if (state === 'playing') {
                surfaceClass =
                  'bg-gradient-to-b from-[#FFF7E2] via-[#F2DCAC] to-[#E2C07D] text-[#080B12] translate-y-[2px] shadow-[inset_0_2px_4px_rgba(92,68,26,0.25),0_0_14px_rgba(226,192,125,0.4)]';
              }

              return (
                <button
                  key={k.midi}
                  type="button"
                  data-sound-custom="true"
                  disabled={disabled}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (!disabled) onKeyPress(k.midi);
                  }}
                  aria-label={`${k.solfege}${k.octave}`}
                  className={`relative flex-1 h-full rounded-b-[9px] border border-[#080B12]/25 flex flex-col items-center justify-end pb-2.5 sm:pb-3 mland:pb-1.5 transition-all duration-100 active:translate-y-[2px] ${surfaceClass} ${
                    disabled ? 'cursor-default' : ''
                  }`}
                >
                  {shortcut && (
                    <span className="text-[10px] font-mono opacity-45 mb-1 hidden sm:inline mland:hidden">
                      {shortcut}
                    </span>
                  )}
                  <span
                    className={`text-[10px] sm:text-xs mland:text-[10px] font-semibold leading-none ${
                      isC ? 'font-bold' : 'opacity-80'
                    }`}
                  >
                    {k.solfege}
                    {isC && <span className="text-[8.5px] sm:text-[9px] font-mono ml-0.5 opacity-75">{k.octave}</span>}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sculpted Satin Ebony Black Keys */}
          {blackKeys.map((k) => {
            const state = getKeyVisualState(k.midi);
            const leftPercent = k.whiteIndexBefore * whiteWidthPercent - blackWidthPercent / 2;
            const shortcut = keyboardMap?.[k.midi];

            let surfaceClass =
              'bg-gradient-to-b from-[#1E2534] via-[#0E131D] to-[#05070C] text-[#CBD5E1] border-white/12 shadow-[inset_0_-5px_0_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.14),0_8px_14px_-4px_rgba(2,4,10,0.85)] hover:from-[#273042]';
            if (state === 'correct') {
              surfaceClass =
                'bg-gradient-to-b from-[#34D399] to-[#059669] text-white border-[#6EE7B7] shadow-[inset_0_-4px_0_rgba(5,46,22,0.45)]';
            } else if (state === 'wrong') {
              surfaceClass =
                'bg-gradient-to-b from-[#FB7185] to-[#BE123C] text-white border-[#FDA4AF] shadow-[inset_0_-4px_0_rgba(76,5,25,0.5)]';
            } else if (state === 'selected') {
              surfaceClass =
                'bg-gradient-to-b from-[#E2C07D] to-[#A68342] text-[#080B12] border-[#F2DCAC] shadow-[inset_0_-4px_0_rgba(68,49,17,0.5)]';
            } else if (state === 'playing') {
              surfaceClass =
                'bg-gradient-to-b from-[#F2DCAC] to-[#C8A45D] text-[#080B12] border-[#FAF0D7] translate-y-[2px]';
            }

            return (
              <button
                key={k.midi}
                type="button"
                data-sound-custom="true"
                disabled={disabled}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (!disabled) onKeyPress(k.midi);
                }}
                aria-label={`${k.solfege}${k.octave}`}
                style={{
                  left: `${leftPercent}%`,
                  width: `${blackWidthPercent}%`,
                }}
                className={`absolute top-0 z-10 h-[60%] rounded-b-[8px] border flex flex-col items-center justify-end pb-2 sm:pb-2.5 mland:pb-1.5 transition-all duration-100 active:translate-y-[2px] ${surfaceClass} ${
                  disabled ? 'cursor-default' : ''
                }`}
              >
                {shortcut && (
                  <span className="text-[9px] font-mono opacity-55 mb-0.5 hidden sm:inline mland:hidden">
                    {shortcut}
                  </span>
                )}
                <span className="text-[8.5px] sm:text-[10px] mland:text-[8px] font-medium leading-none tracking-tight">
                  {k.solfege}
                </span>
              </button>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
