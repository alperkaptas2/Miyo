import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Drum, Play, RotateCcw } from 'lucide-react';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { RhythmPatternData } from '../types/music';

export interface RhythmEvaluationResult {
  isCorrect: boolean;
  accuracyPercent: number;
  matchedCount: number;
  expectedCount: number;
  userBeats: number[];
}

interface RhythmTapStageProps {
  rhythm: RhythmPatternData;
  evaluated: boolean;
  listeningCountInBeat: number;
  listeningPatternBeat: number;
  onEvaluateRhythm: (result: RhythmEvaluationResult) => void;
}

type TapPhase = 'ready' | 'count_in' | 'recording' | 'done';

/**
 * Evaluates user-tapped beat positions against expected target hitBeats using
 * conservatory-calibrated timing tolerance (±0.24 beats).
 */
function evaluateTappedBeats(
  expectedBeats: number[],
  userBeats: number[]
): RhythmEvaluationResult {
  const tolerance = 0.24;
  const usedUserIdx = new Set<number>();
  let matched = 0;
  let totalError = 0;

  expectedBeats.forEach((target) => {
    let bestIdx = -1;
    let bestDist = Infinity;
    userBeats.forEach((ub, idx) => {
      if (usedUserIdx.has(idx)) return;
      const dist = Math.abs(ub - target);
      if (dist <= tolerance && dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    if (bestIdx !== -1) {
      usedUserIdx.add(bestIdx);
      matched++;
      totalError += bestDist;
    }
  });

  const extraTaps = Math.max(0, userBeats.length - matched);
  const recall = expectedBeats.length > 0 ? matched / expectedBeats.length : 0;
  const precision = userBeats.length > 0 ? matched / userBeats.length : 0;
  const timingBonus = matched > 0 ? Math.max(0, 1 - totalError / (matched * tolerance * 1.4)) : 0;

  const combinedScore = Math.round((recall * 0.55 + precision * 0.35 + timingBonus * 0.1) * 100);
  const isCorrect =
    matched === expectedBeats.length && extraTaps === 0
      ? combinedScore >= 72
      : combinedScore >= 82 && extraTaps <= 1;

  return {
    isCorrect,
    accuracyPercent: Math.max(0, Math.min(100, combinedScore)),
    matchedCount: matched,
    expectedCount: expectedBeats.length,
    userBeats,
  };
}

export const RhythmTapStage: React.FC<RhythmTapStageProps> = ({
  rhythm,
  evaluated,
  listeningCountInBeat,
  listeningPatternBeat,
  onEvaluateRhythm,
}) => {
  const [phase, setPhase] = useState<TapPhase>('ready');
  const [recordCountInBeat, setRecordCountInBeat] = useState<number>(-1);
  const [recordProgress, setRecordProgress] = useState<number>(0); // 0..1 across the measure
  const [tappedBeats, setTappedBeats] = useState<number[]>([]);
  const [padFlash, setPadFlash] = useState(false);

  const phaseRef = useRef<TapPhase>('ready');
  const recordStartPerfRef = useRef<number>(0);
  const tappedBeatsRef = useRef<number[]>([]);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);

  const beatMs = (60 / rhythm.bpm) * 1000;
  const measureMs = rhythm.beatsPerMeasure * beatMs;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Reset stage cleanly whenever a new rhythm question loads
  useEffect(() => {
    clearTimers();
    phaseRef.current = 'ready';
    tappedBeatsRef.current = [];
    setPhase('ready');
    setRecordCountInBeat(-1);
    setRecordProgress(0);
    setTappedBeats([]);
    return () => clearTimers();
  }, [rhythm.id, clearTimers]);

  const finishRecording = useCallback(() => {
    if (phaseRef.current !== 'recording') return;
    clearTimers();
    phaseRef.current = 'done';
    setPhase('done');
    setRecordProgress(1);
    const result = evaluateTappedBeats(rhythm.hitBeats, tappedBeatsRef.current);
    onEvaluateRhythm(result);
  }, [clearTimers, onEvaluateRhythm, rhythm.hitBeats]);

  const startRecordingSession = useCallback(() => {
    if (evaluated) return;
    pianoSynth.stopAll();
    clearTimers();

    tappedBeatsRef.current = [];
    setTappedBeats([]);
    setRecordProgress(0);
    phaseRef.current = 'count_in';
    setPhase('count_in');

    // 1-bar metronome count-in before recording opens
    for (let b = 0; b < rhythm.beatsPerMeasure; b++) {
      const tMs = Math.round(b * beatMs);
      const id = window.setTimeout(() => {
        pianoSynth.playMetronomeClick(b === 0, 0);
        setRecordCountInBeat(b);
      }, tMs);
      timersRef.current.push(id);
    }

    // Enter recording phase right on beat 1 of bar 2
    const startRecTimer = window.setTimeout(() => {
      setRecordCountInBeat(-1);
      phaseRef.current = 'recording';
      setPhase('recording');
      recordStartPerfRef.current = performance.now();

      // Subtle background metronome pulse during recording so student holds steady tempo
      for (let b = 0; b < rhythm.beatsPerMeasure; b++) {
        const pulseTimer = window.setTimeout(() => {
          if (phaseRef.current === 'recording') {
            pianoSynth.playMetronomeClick(b === 0, 0);
          }
        }, Math.round(b * beatMs));
        timersRef.current.push(pulseTimer);
      }

      const tickRaf = () => {
        if (phaseRef.current !== 'recording') return;
        const elapsed = performance.now() - recordStartPerfRef.current;
        const pct = Math.min(1, elapsed / measureMs);
        setRecordProgress(pct);
        if (elapsed < measureMs + 240) {
          rafRef.current = window.requestAnimationFrame(tickRaf);
        } else {
          finishRecording();
        }
      };
      rafRef.current = window.requestAnimationFrame(tickRaf);
    }, Math.round(measureMs));

    timersRef.current.push(startRecTimer);
  }, [beatMs, clearTimers, evaluated, finishRecording, measureMs, rhythm.beatsPerMeasure]);

  const handlePadHit = useCallback(() => {
    if (evaluated) return;

    // Immediate audio + visual tactile flash
    pianoSynth.playRhythmTap(true, 0);
    setPadFlash(true);
    window.setTimeout(() => setPadFlash(false), 120);

    if (phaseRef.current !== 'recording') {
      return;
    }

    const elapsedMs = performance.now() - recordStartPerfRef.current;
    // Allow slight anticipation before beat 0 or gentle tail after last beat
    const beatPos = Math.max(0, Math.min(rhythm.beatsPerMeasure - 0.05, elapsedMs / beatMs));
    const next = [...tappedBeatsRef.current, beatPos];
    tappedBeatsRef.current = next;
    setTappedBeats(next);
  }, [beatMs, evaluated, rhythm.beatsPerMeasure]);

  // Allow keyboard tapping (Space / J / K) during recording
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || evaluated) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (phaseRef.current === 'recording' && (e.code === 'Space' || e.key === 'j' || e.key === 'k')) {
        e.preventDefault();
        handlePadHit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [evaluated, handlePadHit]);

  const activeBeatIndicator =
    phase === 'count_in'
      ? recordCountInBeat
      : phase === 'recording'
        ? Math.min(rhythm.beatsPerMeasure - 1, Math.floor(recordProgress * rhythm.beatsPerMeasure))
        : listeningCountInBeat >= 0
          ? listeningCountInBeat
          : listeningPatternBeat;

  const beatStatusText =
    phase === 'count_in'
      ? `Hazırlan... ${recordCountInBeat + 1}`
      : phase === 'recording'
        ? 'Şimdi Vur! (Kayıt Açık)'
        : listeningCountInBeat >= 0
          ? `Sayım: ${listeningCountInBeat + 1}`
          : listeningPatternBeat >= 0
            ? 'Tartım Dinleniyor...'
            : evaluated
              ? `Tartım: ${rhythm.syllableGuide}`
              : 'Önce tartımı dinle, sonra Tekrarla’ya bas';

  return (
    <div className="space-y-3.5 sm:space-y-5 mland:space-y-2.5">
      {/* Measure Header & Live Metronome Beat Boxes */}
      <div className="card-recessed rounded-2xl p-3.5 sm:p-5 mland:p-3 space-y-3 sm:space-y-4 mland:space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2 font-mono text-[#CBD5E1]">
            <span className="text-[#F59E0B] font-semibold">{rhythm.timeSignature} Ölçü</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span>{rhythm.bpm} BPM</span>
          </div>
          <span
            className={`font-medium ${
              phase === 'recording'
                ? 'text-[#34D399]'
                : phase === 'count_in'
                  ? 'text-[#FBBF24]'
                  : 'text-[#94A3B8]'
            }`}
          >
            {beatStatusText}
          </span>
        </div>

        {/* Visual Metronome Beat Pulse Boxes */}
        <div
          className="grid gap-2 sm:gap-2.5"
          style={{ gridTemplateColumns: `repeat(${rhythm.beatsPerMeasure}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: rhythm.beatsPerMeasure }).map((_, bIdx) => {
            const isActive = activeBeatIndicator === bIdx;
            const isCountPhase = phase === 'count_in' || listeningCountInBeat >= 0;
            return (
              <div
                key={bIdx}
                className={`rounded-xl border py-2 sm:py-2.5 mland:py-1.5 text-center font-mono tabular-nums transition-all duration-100 ${
                  isActive
                    ? isCountPhase
                      ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FBBF24]'
                      : 'bg-[#10B981]/20 border-[#10B981] text-[#34D399]'
                    : 'bg-[#0F172A] border-[#F8FAFC]/8 text-[#64748B]'
                }`}
              >
                <div className="text-base sm:text-lg mland:text-sm font-semibold leading-none">{bIdx + 1}</div>
                <div className="text-[9.5px] sm:text-[10px] mt-0.5 sm:mt-1 opacity-75">
                  {bIdx === 0 ? 'Kuvvetli' : 'Vuruş'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Beat Timeline (User Taps + Post-Answer Target Comparison) */}
        <div className="space-y-2 pt-0.5">
          <div className="relative h-12 sm:h-14 mland:h-10 rounded-xl bg-[#0F172A] border border-[#F8FAFC]/8 overflow-hidden px-3">
            {/* Beat & Half-beat subtle vertical grid lines */}
            {Array.from({ length: rhythm.beatsPerMeasure * 2 }).map((_, subIdx) => {
              const pct = (subIdx / (rhythm.beatsPerMeasure * 2)) * 100;
              const isWholeBeat = subIdx % 2 === 0;
              return (
                <div
                  key={subIdx}
                  style={{ left: `${pct}%` }}
                  className={`absolute top-0 bottom-0 w-px ${
                    isWholeBeat ? 'bg-[#F8FAFC]/15' : 'bg-[#F8FAFC]/5'
                  }`}
                />
              );
            })}

            {/* Sweeping Playhead during Recording */}
            {phase === 'recording' && (
              <div
                style={{ left: `${recordProgress * 100}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-[#34D399] shadow-[0_0_10px_#34D399]"
              />
            )}

            {/* Revealed Target Beats (Top Row after evaluation) */}
            {evaluated &&
              rhythm.hitBeats.map((hb, i) => (
                <div
                  key={`target-${i}`}
                  style={{ left: `${(hb / rhythm.beatsPerMeasure) * 100}%` }}
                  title="Hedef vuruş"
                  className="absolute top-2.5 -translate-x-1/2 w-3 h-3 rounded-full bg-[#10B981] ring-2 ring-[#10B981]/30"
                />
              ))}

            {/* User Tapped Beats */}
            {tappedBeats.map((ub, i) => {
              const matched = rhythm.hitBeats.some((hb) => Math.abs(hb - ub) <= 0.24);
              return (
                <div
                  key={`user-${i}`}
                  style={{ left: `${(ub / rhythm.beatsPerMeasure) * 100}%` }}
                  className={`absolute ${
                    evaluated ? 'bottom-2.5' : 'top-1/2 -translate-y-1/2'
                  } -translate-x-1/2 w-3.5 h-3.5 rounded-full transition-transform ${
                    evaluated
                      ? matched
                        ? 'bg-[#FBBF24] ring-2 ring-[#FBBF24]/30'
                        : 'bg-[#F43F5E] ring-2 ring-[#F43F5E]/30'
                      : 'bg-[#F59E0B] ring-4 ring-[#F59E0B]/25'
                  }`}
                />
              );
            })}

            {!evaluated && tappedBeats.length === 0 && phase !== 'recording' && (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                Vuruşların zaman çizgisinde anlık görünür
              </div>
            )}
          </div>

          {evaluated && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                  <span>Hedef ({rhythm.hitBeats.length} vuruş)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24]" />
                  <span>Senin vuruşların ({tappedBeats.length})</span>
                </span>
              </div>
              <span className="font-mono text-[#F8FAFC] tracking-wider">
                {rhythm.notationSymbols.join('  ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Primary Action + Large Tactile Vuruş Pedi */}
      {!evaluated && (
        <div className="space-y-2.5 sm:space-y-3">
          {phase === 'ready' ? (
            <button
              type="button"
              onClick={startRecordingSession}
              className="btn-gold w-full min-h-[54px] sm:min-h-[64px] mland:min-h-[48px] px-4 rounded-2xl text-sm sm:text-base flex items-center justify-center gap-2.5"
            >
              <Play className="w-5 h-5 fill-current shrink-0" />
              <span>Tartımı Tekrarla (Sayım ile Başlat)</span>
            </button>
          ) : (
            <button
              type="button"
              data-sound-custom="true"
              onPointerDown={(e) => {
                e.preventDefault();
                handlePadHit();
              }}
              className={`w-full min-h-[116px] sm:min-h-[132px] mland:min-h-[78px] px-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 sm:gap-2 select-none touch-manipulation transition-all duration-75 ${
                phase === 'recording'
                  ? padFlash
                    ? 'bg-gradient-to-b from-[#FCD34D] to-[#F59E0B] border-[#FEF3C7] text-[#0B1221] scale-[0.985] shadow-[0_0_28px_-4px_rgba(245,158,11,0.75)]'
                    : 'card-atelier-active text-[#F8F6F1] hover:border-[#FBBF24]'
                  : 'card-recessed border-[#F59E0B]/40 text-[#CBD5E1]'
              }`}
            >
              <Drum className={`w-6 h-6 sm:w-7 sm:h-7 mland:w-5 mland:h-5 ${padFlash ? 'text-[#0B1221]' : 'text-[#F59E0B]'}`} />
              <span className="font-editorial text-base sm:text-xl mland:text-base font-semibold text-center">
                {phase === 'count_in'
                  ? `Hazırlan... (${recordCountInBeat + 1} / ${rhythm.beatsPerMeasure})`
                  : 'VURUŞ PEDİ — Dokun veya Boşluk’a Bas'}
              </span>
              <span className="text-[11px] sm:text-xs font-mono opacity-80">
                {phase === 'recording'
                  ? `Kaydedilen vuruş: ${tappedBeats.length}`
                  : 'Sayım biter bitmez 1. vuruşla başla'}
              </span>
            </button>
          )}

          {phase === 'recording' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={startRecordingSession}
                className="btn-surface min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs text-[#94A3B8] hover:text-[#F8F6F1] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sayımı Baştan Al</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
