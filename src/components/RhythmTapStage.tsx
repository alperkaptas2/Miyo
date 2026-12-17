import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Drum, Play, RotateCcw } from 'lucide-react';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { useLanguage } from '../i18n';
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
  onBeforeStartRecording?: () => void;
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
  onBeforeStartRecording,
  onEvaluateRhythm,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const [phase, setPhase] = useState<TapPhase>('ready');
  const [recordCountInBeat, setRecordCountInBeat] = useState<number>(-1);
  const [recordProgress, setRecordProgress] = useState<number>(0); // 0..1 across the measure
  const [tappedBeats, setTappedBeats] = useState<number[]>([]);
  const [padFlash, setPadFlash] = useState(false);

  const phaseRef = useRef<TapPhase>('ready');
  const recordStartAudioSecRef = useRef<number>(0);
  const beatSecRef = useRef<number>(60 / rhythm.bpm);
  const lastCountInBeatRef = useRef<number>(-1);
  const tappedBeatsRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);

  const beatSec = 60 / rhythm.bpm;
  const measureSec = rhythm.beatsPerMeasure * beatSec;

  const clearLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // Reset stage cleanly whenever a new rhythm question loads or component unmounts
  useEffect(() => {
    clearLoop();
    phaseRef.current = 'ready';
    lastCountInBeatRef.current = -1;
    tappedBeatsRef.current = [];
    beatSecRef.current = 60 / rhythm.bpm;
    setPhase('ready');
    setRecordCountInBeat(-1);
    setRecordProgress(0);
    setTappedBeats([]);
    return () => {
      clearLoop();
      if (phaseRef.current === 'count_in' || phaseRef.current === 'recording') {
        pianoSynth.stopAll();
      }
    };
  }, [rhythm.id, rhythm.bpm, clearLoop]);

  // If the student hits "Tekrar Dinle" while mid-count-in or recording, reset the pad stage cleanly
  useEffect(() => {
    if (
      (listeningCountInBeat >= 0 || listeningPatternBeat >= 0) &&
      (phaseRef.current === 'count_in' || phaseRef.current === 'recording')
    ) {
      clearLoop();
      phaseRef.current = 'ready';
      lastCountInBeatRef.current = -1;
      tappedBeatsRef.current = [];
      setPhase('ready');
      setRecordCountInBeat(-1);
      setRecordProgress(0);
      setTappedBeats([]);
    }
  }, [listeningCountInBeat, listeningPatternBeat, clearLoop]);

  const finishRecording = useCallback(() => {
    if (phaseRef.current !== 'recording') return;
    clearLoop();
    phaseRef.current = 'done';
    setPhase('done');
    setRecordProgress(1);
    const result = evaluateTappedBeats(rhythm.hitBeats, tappedBeatsRef.current);
    onEvaluateRhythm(result);
  }, [clearLoop, onEvaluateRhythm, rhythm.hitBeats]);

  const startRecordingSession = useCallback(() => {
    if (evaluated) return;
    onBeforeStartRecording?.();
    clearLoop();

    tappedBeatsRef.current = [];
    setTappedBeats([]);
    setRecordProgress(0);
    lastCountInBeatRef.current = 0;
    phaseRef.current = 'count_in';
    setPhase('count_in');
    setRecordCountInBeat(0);

    // Schedule BOTH count-in bar (Hazırlan) AND recording bar (Sıra Sende) on ONE
    // sample-accurate Web Audio timeline at exact rhythm.bpm (zero drift, zero gap)
    const timeline = pianoSynth.scheduleMetronomeTimeline(
      rhythm.beatsPerMeasure,
      rhythm.bpm,
      0.85,
      0.36
    );
    recordStartAudioSecRef.current = timeline.recordStartAudioSec;
    beatSecRef.current = timeline.beatSec;

    const tickRaf = () => {
      if (phaseRef.current !== 'count_in' && phaseRef.current !== 'recording') return;
      const audioNow = pianoSynth.getAudioTime();

      if (audioNow < timeline.recordStartAudioSec) {
        const elapsedCountSec = Math.max(0, audioNow - timeline.countInStartAudioSec);
        const currentBeat = Math.min(
          rhythm.beatsPerMeasure - 1,
          Math.floor(elapsedCountSec / timeline.beatSec)
        );
        if (currentBeat !== lastCountInBeatRef.current) {
          lastCountInBeatRef.current = currentBeat;
          setRecordCountInBeat(currentBeat);
        }
        rafRef.current = window.requestAnimationFrame(tickRaf);
        return;
      }

      if (phaseRef.current === 'count_in') {
        phaseRef.current = 'recording';
        lastCountInBeatRef.current = -1;
        setRecordCountInBeat(-1);
        setPhase('recording');
      }

      const elapsedRecSec = audioNow - timeline.recordStartAudioSec;
      const pct = Math.max(0, Math.min(1, elapsedRecSec / measureSec));
      setRecordProgress(pct);

      if (elapsedRecSec < measureSec + 0.24) {
        rafRef.current = window.requestAnimationFrame(tickRaf);
      } else {
        finishRecording();
      }
    };

    rafRef.current = window.requestAnimationFrame(tickRaf);
  }, [
    clearLoop,
    evaluated,
    finishRecording,
    measureSec,
    onBeforeStartRecording,
    rhythm.beatsPerMeasure,
    rhythm.bpm,
  ]);

  const handlePadHit = useCallback(() => {
    if (evaluated) return;

    // Immediate audio + visual tactile flash
    pianoSynth.playRhythmTap(true, 0);
    setPadFlash(true);
    window.setTimeout(() => setPadFlash(false), 120);

    // Also accept a slight early anticipation (~110ms before beat 1 of bar 2) as beat 0
    const audioNow = pianoSynth.getAudioTime();
    const elapsedSec = audioNow - recordStartAudioSecRef.current;
    if (phaseRef.current === 'count_in' && elapsedSec >= -0.11) {
      phaseRef.current = 'recording';
      lastCountInBeatRef.current = -1;
      setRecordCountInBeat(-1);
      setPhase('recording');
    } else if (phaseRef.current !== 'recording') {
      return;
    }

    const beatPos = Math.max(
      0,
      Math.min(rhythm.beatsPerMeasure - 0.05, elapsedSec / beatSecRef.current)
    );
    const next = [...tappedBeatsRef.current, beatPos];
    tappedBeatsRef.current = next;
    setTappedBeats(next);
  }, [evaluated, rhythm.beatsPerMeasure]);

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
      ? en
        ? `Get ready... ${recordCountInBeat + 1}`
        : `Hazırlan... ${recordCountInBeat + 1}`
      : phase === 'recording'
        ? en
          ? 'YOUR TURN! Tap Now'
          : 'SIRA SENDE! Şimdi Vur'
        : listeningCountInBeat >= 0
          ? en
            ? `Count-in: ${listeningCountInBeat + 1}`
            : `Sayım: ${listeningCountInBeat + 1}`
          : listeningPatternBeat >= 0
            ? en
              ? 'Playing rhythm...'
              : 'Tartım Dinleniyor...'
            : evaluated
              ? en
                ? `Pattern: ${rhythm.syllableGuide}`
                : `Tartım: ${rhythm.syllableGuide}`
              : en
                ? 'Listen to the rhythm first, then press Repeat'
                : 'Önce tartımı dinle, sonra Tekrarla’ya bas';

  return (
    <div className="space-y-[clamp(0.45rem,1.2vh,0.9rem)]">
      {/* Unmistakable "SIRA SENDE!" / "YOUR TURN!" Turn Alert Banner */}
      {!evaluated && (phase === 'count_in' || phase === 'recording') && (
        <div
          role="status"
          aria-live="assertive"
          className={`rounded-xl border px-3 py-[clamp(0.35rem,0.9vh,0.55rem)] flex items-center justify-between gap-2 transition-all duration-150 ${
            phase === 'recording'
              ? 'bg-[#10B981]/18 border-[#34D399] text-[#ECFDF5] shadow-[0_0_24px_-6px_rgba(16,185,129,0.75)]'
              : 'bg-[#F59E0B]/14 border-[#F59E0B]/55 text-[#FEF3C7]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 animate-pulse ${
                phase === 'recording' ? 'bg-[#34D399]' : 'bg-[#FBBF24]'
              }`}
            />
            <span className="font-editorial text-[clamp(0.85rem,2.1vh,1.08rem)] font-bold tracking-wide truncate">
              {phase === 'recording'
                ? en
                  ? 'YOUR TURN!'
                  : 'SIRA SENDE!'
                : en
                  ? `GET READY... (${Math.max(1, recordCountInBeat + 1)} / ${rhythm.beatsPerMeasure})`
                  : `HAZIRLAN... (${Math.max(1, recordCountInBeat + 1)} / ${rhythm.beatsPerMeasure})`}
            </span>
          </div>
          <span
            className={`text-[clamp(0.65rem,1.45vh,0.78rem)] font-mono shrink-0 ${
              phase === 'recording' ? 'text-[#6EE7B7]' : 'text-[#FCD34D]'
            }`}
          >
            {phase === 'recording'
              ? en
                ? 'Tap the rhythm now!'
                : 'Şimdi ritmi vur!'
              : en
                ? 'Start right after count-in'
                : 'Sayım bitince başla'}
          </span>
        </div>
      )}

      {/* Measure Header & Live Metronome Beat Boxes */}
      <div className="card-recessed rounded-2xl p-[clamp(0.55rem,1.4vh,1rem)] space-y-[clamp(0.45rem,1.1vh,0.8rem)]">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[clamp(0.66rem,1.45vh,0.78rem)]">
          <div className="flex items-center gap-1.5 font-mono text-[#CBD5E1]">
            <span className="text-[#F59E0B] font-semibold">
              {en ? `${rhythm.timeSignature} Meter` : `${rhythm.timeSignature} Ölçü`}
            </span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span>{rhythm.bpm} BPM</span>
          </div>
          <span
            className={`font-semibold ${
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
          className="grid gap-1.5 sm:gap-2"
          style={{ gridTemplateColumns: `repeat(${rhythm.beatsPerMeasure}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: rhythm.beatsPerMeasure }).map((_, bIdx) => {
            const isActive = activeBeatIndicator === bIdx;
            const isCountPhase = phase === 'count_in' || listeningCountInBeat >= 0;
            return (
              <div
                key={bIdx}
                className={`rounded-xl border py-[clamp(0.28rem,0.8vh,0.55rem)] text-center font-mono tabular-nums transition-all duration-100 ${
                  isActive
                    ? isCountPhase
                      ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FBBF24]'
                      : 'bg-[#10B981]/20 border-[#10B981] text-[#34D399]'
                    : 'bg-[#0F172A] border-[#F8FAFC]/8 text-[#64748B]'
                }`}
              >
                <div className="text-[clamp(0.82rem,1.9vh,1.05rem)] font-semibold leading-none">{bIdx + 1}</div>
                <div className="text-[clamp(0.56rem,1.2vh,0.65rem)] mt-0.5 opacity-75">
                  {bIdx === 0 ? (en ? 'Accent' : 'Kuvvetli') : en ? 'Beat' : 'Vuruş'}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Beat Timeline (User Taps + Post-Answer Target Comparison) */}
        <div className="space-y-1.5">
          <div className="relative h-[clamp(2.25rem,5.4vh,3.1rem)] rounded-xl bg-[#0F172A] border border-[#F8FAFC]/8 overflow-hidden px-3">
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
                  title={en ? 'Target beat' : 'Hedef vuruş'}
                  className="absolute top-2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#10B981] ring-2 ring-[#10B981]/30"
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
                    evaluated ? 'bottom-2' : 'top-1/2 -translate-y-1/2'
                  } -translate-x-1/2 w-3 h-3 rounded-full transition-transform ${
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
              <div className="h-full flex items-center justify-center text-[clamp(0.65rem,1.45vh,0.75rem)] text-[#64748B]">
                {en
                  ? 'Your taps appear live on the beat timeline'
                  : 'Vuruşların zaman çizgisinde anlık görünür'}
              </div>
            )}
          </div>

          {evaluated && (
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[clamp(0.65rem,1.45vh,0.75rem)] text-[#94A3B8]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  <span>{en ? 'Target' : 'Hedef'} ({rhythm.hitBeats.length})</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#FBBF24]" />
                  <span>{en ? 'Yours' : 'Senin'} ({tappedBeats.length})</span>
                </span>
              </div>
              <span className="font-mono text-[#F8FAFC] tracking-wider">
                {rhythm.notationSymbols.join('  ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Primary Action + Large Tactile Tap Pad */}
      {!evaluated && (
        <div className="space-y-1.5">
          {phase === 'ready' ? (
            <button
              type="button"
              onClick={startRecordingSession}
              className="btn-gold w-full min-h-[clamp(2.75rem,6.4vh,3.6rem)] px-4 rounded-2xl text-[clamp(0.8rem,1.85vh,0.95rem)] flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>
                {en
                  ? 'Repeat Rhythm (Start Count-In)'
                  : 'Tartımı Tekrarla (Sayım ile Başlat)'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-sound-custom="true"
              onPointerDown={(e) => {
                e.preventDefault();
                handlePadHit();
              }}
              className={`w-full min-h-[clamp(4.8rem,12.5vh,7.4rem)] px-3 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 select-none touch-manipulation transition-all duration-75 ${
                phase === 'recording'
                  ? padFlash
                    ? 'bg-gradient-to-b from-[#FCD34D] to-[#F59E0B] border-[#FEF3C7] text-[#0B1221] scale-[0.985] shadow-[0_0_28px_-4px_rgba(245,158,11,0.75)]'
                    : 'bg-[#10B981]/14 border-[#34D399] text-[#F8F6F1] shadow-[0_0_24px_-8px_rgba(16,185,129,0.55)] hover:border-[#6EE7B7]'
                  : 'card-recessed border-[#F59E0B]/40 text-[#CBD5E1]'
              }`}
            >
              <Drum
                className={`w-[clamp(1.25rem,3vh,1.7rem)] h-[clamp(1.25rem,3vh,1.7rem)] ${
                  padFlash
                    ? 'text-[#0B1221]'
                    : phase === 'recording'
                      ? 'text-[#34D399]'
                      : 'text-[#F59E0B]'
                }`}
              />
              <span className="font-editorial text-[clamp(0.9rem,2.2vh,1.2rem)] font-bold text-center leading-tight">
                {phase === 'count_in'
                  ? en
                    ? `Get ready... (${Math.max(1, recordCountInBeat + 1)} / ${rhythm.beatsPerMeasure})`
                    : `Hazırlan... (${Math.max(1, recordCountInBeat + 1)} / ${rhythm.beatsPerMeasure})`
                  : en
                    ? 'YOUR TURN! — Tap or Press Space'
                    : 'SIRA SENDE! — Dokun veya Boşluk’a Bas'}
              </span>
              <span className="text-[clamp(0.65rem,1.45vh,0.76rem)] font-mono opacity-85">
                {phase === 'recording'
                  ? en
                    ? `Taps recorded: ${tappedBeats.length}`
                    : `Kaydedilen vuruş: ${tappedBeats.length}`
                  : en
                    ? 'Begin on beat 1 right after count-in'
                    : 'Sayım biter bitmez 1. vuruşla başla'}
              </span>
            </button>
          )}

          {phase === 'recording' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={startRecordingSession}
                className="btn-surface min-h-[32px] px-3 py-1 rounded-xl text-[11px] text-[#94A3B8] hover:text-[#F8F6F1] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{en ? 'Restart Count-In' : 'Sayımı Baştan Al'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
