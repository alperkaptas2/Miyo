import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Minus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BeatAccentLevel,
  getItalianTempoMarking,
  getSoundKitOptions,
  getSubdivisionOptions,
  getTimeSignaturePresets,
  metronomeEngine,
  MetronomeSoundKit,
  MetronomeSubdivision,
  SOUND_KIT_OPTIONS,
  SUBDIVISION_OPTIONS,
  TIME_SIGNATURE_PRESETS,
  TimeSignaturePreset,
} from '../audio/MetronomeEngine';
import { MetronomeJogWheel } from '../components/MetronomeJogWheel';
import { SubdivisionIcon } from '../components/MetronomeNoteIcons';
import { formatPercent, Language, useLanguage } from '../i18n';

interface MetronomeScreenProps {
  isGlobalMuted: boolean;
  onClose: () => void;
}

interface StoredMetronomePrefs {
  bpm: number;
  timeSigId: string;
  accents: BeatAccentLevel[];
  subdivision: MetronomeSubdivision;
  soundKit: MetronomeSoundKit;
  volume: number;
  flashOnDownbeat: boolean;
}

const PREFS_STORAGE_KEY = 'miyo_metronome_prefs_v1';
const MIN_BPM = 20;
const MAX_BPM = 300;

function getAccentLabels(lang: Language): Record<BeatAccentLevel, string> {
  return lang === 'en'
    ? { 0: 'Muted', 1: 'Low', 2: 'Medium', 3: 'High' }
    : { 0: 'Sessiz', 1: 'Düşük', 2: 'Orta', 3: 'Yüksek' };
}

function getQuickTempoPresets(lang: Language): Array<{ name: string; bpm: number; hint: string }> {
  const en = lang === 'en';
  return [
    { name: 'Lento', bpm: 50, hint: en ? 'Slow study' : 'Yavaş çalışma' },
    { name: 'Adagio', bpm: 68, hint: en ? 'Calm & broad' : 'Ağır ve dingin' },
    { name: 'Andante', bpm: 84, hint: en ? 'Walking pace' : 'Yürüyüş temposu' },
    { name: 'Moderato', bpm: 108, hint: en ? 'Moderate' : 'Orta karar' },
    { name: 'Allegro', bpm: 128, hint: en ? 'Lively concert' : 'Canlı konser' },
    { name: 'Vivace', bpm: 164, hint: en ? 'High energy' : 'Yüksek enerji' },
    { name: 'Presto', bpm: 184, hint: en ? 'Very fast etude' : 'Çok hızlı etüt' },
    { name: 'Prestissimo', bpm: 212, hint: en ? 'Virtuoso speed' : 'Virtüöz hızı' },
  ];
}

type ActiveSheet = 'timeSig' | 'subdivision' | 'settings' | null;

function loadStoredPrefs(): StoredMetronomePrefs {
  const fallback: StoredMetronomePrefs = {
    bpm: 100,
    timeSigId: '4/4',
    accents: [3, 1, 2, 1],
    subdivision: 'quarter',
    soundKit: 'woodblock',
    volume: 0.85,
    flashOnDownbeat: true,
  };

  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredMetronomePrefs>;
    const timeSig =
      TIME_SIGNATURE_PRESETS.find((t) => t.id === parsed.timeSigId) ?? TIME_SIGNATURE_PRESETS[2];
    const bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(Number(parsed.bpm ?? 100))));
    const validAccents =
      Array.isArray(parsed.accents) && parsed.accents.length === timeSig.numerator
        ? (parsed.accents.map((a) => Math.max(0, Math.min(3, Number(a)))) as BeatAccentLevel[])
        : [...timeSig.defaultAccents];

    return {
      bpm,
      timeSigId: timeSig.id,
      accents: validAccents,
      subdivision: SUBDIVISION_OPTIONS.some((s) => s.id === parsed.subdivision)
        ? (parsed.subdivision as MetronomeSubdivision)
        : 'quarter',
      soundKit: SOUND_KIT_OPTIONS.some((k) => k.id === parsed.soundKit)
        ? (parsed.soundKit as MetronomeSoundKit)
        : 'woodblock',
      volume: Math.max(0.1, Math.min(1, Number(parsed.volume ?? 0.85))),
      flashOnDownbeat: parsed.flashOnDownbeat ?? true,
    };
  } catch {
    return fallback;
  }
}

export const MetronomeScreen: React.FC<MetronomeScreenProps> = ({ isGlobalMuted, onClose }) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const timeSignaturePresets = getTimeSignaturePresets(lang);
  const subdivisionOptions = getSubdivisionOptions(lang);
  const soundKitOptions = getSoundKitOptions(lang);
  const accentLabels = getAccentLabels(lang);
  const quickTempoPresets = getQuickTempoPresets(lang);

  const initial = useRef<StoredMetronomePrefs>(loadStoredPrefs()).current;

  const [pageIndex, setPageIndex] = useState<0 | 1>(0);
  const [bpm, setBpm] = useState<number>(initial.bpm);
  const [timeSigId, setTimeSigId] = useState<string>(initial.timeSigId);
  const [accents, setAccents] = useState<BeatAccentLevel[]>(initial.accents);
  const [subdivision, setSubdivision] = useState<MetronomeSubdivision>(initial.subdivision);
  const [soundKit, setSoundKit] = useState<MetronomeSoundKit>(initial.soundKit);
  const [volume, setVolume] = useState<number>(initial.volume);
  const [flashOnDownbeat, setFlashOnDownbeat] = useState<boolean>(initial.flashOnDownbeat);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeBeatIndex, setActiveBeatIndex] = useState<number>(-1);
  const [activeSubIndex, setActiveSubIndex] = useState<number>(0);
  const [beatPulseKey, setBeatPulseKey] = useState<number>(0);
  const [downbeatFlash, setDownbeatFlash] = useState<boolean>(false);

  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [isEditingBpm, setIsEditingBpm] = useState<boolean>(false);
  const [bpmDraft, setBpmDraft] = useState<string>(String(initial.bpm));

  // Tap Tempo state
  const tapTimesRef = useRef<number[]>([]);
  const [tapActivePulse, setTapActivePulse] = useState<boolean>(false);
  const tapResetTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const currentTimeSig: TimeSignaturePreset =
    timeSignaturePresets.find((t) => t.id === timeSigId) ?? timeSignaturePresets[2];

  const tempoMarking = getItalianTempoMarking(bpm, lang);

  // Persist user preferences cleanly
  useEffect(() => {
    try {
      const payload: StoredMetronomePrefs = {
        bpm,
        timeSigId,
        accents,
        subdivision,
        soundKit,
        volume,
        flashOnDownbeat,
      };
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [bpm, timeSigId, accents, subdivision, soundKit, volume, flashOnDownbeat]);

  // Synchronize live settings with the drift-free Web Audio scheduler
  useEffect(() => {
    metronomeEngine.updateConfig({
      bpm,
      accents,
      subdivision,
      soundKit,
      volume,
      muted: isGlobalMuted,
    });
  }, [bpm, accents, subdivision, soundKit, volume, isGlobalMuted]);

  // Subscribe to hardware-clock-synced visual beat callbacks & clean up on unmount
  useEffect(() => {
    metronomeEngine.setOnBeat((evt) => {
      setActiveBeatIndex(evt.beatIndex);
      setActiveSubIndex(evt.subIndex);
      if (evt.subIndex === 0) {
        setBeatPulseKey((k) => k + 1);
        if (evt.beatIndex === 0 && evt.accent > 0 && flashOnDownbeat) {
          setDownbeatFlash(true);
          if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
          flashTimerRef.current = window.setTimeout(() => setDownbeatFlash(false), 140);
        }
      }
    });

    return () => {
      metronomeEngine.setOnBeat(null);
      metronomeEngine.stop();
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (tapResetTimerRef.current !== null) window.clearTimeout(tapResetTimerRef.current);
    };
  }, [flashOnDownbeat]);

  const updateBpm = useCallback((next: number, fromDial = false) => {
    const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(next)));
    setBpm((prev) => {
      if (prev === clamped) return prev;
      if (fromDial) {
        metronomeEngine.playDialTick();
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(4);
        }
      }
      return clamped;
    });
  }, []);

  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      metronomeEngine.stop();
      setIsPlaying(false);
      setActiveBeatIndex(-1);
      setActiveSubIndex(0);
    } else {
      metronomeEngine.updateConfig({
        bpm,
        accents,
        subdivision,
        soundKit,
        volume,
        muted: isGlobalMuted,
      });
      metronomeEngine.start();
      setIsPlaying(true);
    }
  }, [accents, bpm, isGlobalMuted, isPlaying, soundKit, subdivision, volume]);

  // Spacebar toggles Play/Pause on desktop when not typing in BPM input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isEditingBpm && !activeSheet) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        togglePlayback();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSheet, isEditingBpm, togglePlayback]);

  // Cycle beat accent: 0 (Sessiz) -> 1 (Düşük) -> 2 (Orta) -> 3 (Yüksek) -> 0
  const handleCycleBeatAccent = useCallback(
    (index: number) => {
      setAccents((prev) => {
        const next = [...prev];
        const nextVal = ((prev[index] + 1) % 4) as BeatAccentLevel;
        next[index] = nextVal;
        if (!isPlaying && nextVal > 0) {
          metronomeEngine.playPreviewClick(nextVal);
        }
        return next;
      });
    },
    [isPlaying]
  );

  const handleSelectTimeSignature = useCallback((preset: TimeSignaturePreset) => {
    setTimeSigId(preset.id);
    setAccents([...preset.defaultAccents]);
    setActiveBeatIndex((prev) => (prev >= preset.numerator ? 0 : prev));
    setActiveSheet(null);
  }, []);

  const handleTapTempo = useCallback(() => {
    const now = performance.now();
    const history = tapTimesRef.current;

    // Reset sequence if user pauses longer than 2.2 seconds
    if (history.length > 0 && now - history[history.length - 1] > 2200) {
      history.length = 0;
    }

    history.push(now);
    if (history.length > 6) {
      history.shift();
    }

    if (!isPlaying) {
      metronomeEngine.playPreviewClick(2);
    }

    setTapActivePulse(true);
    if (tapResetTimerRef.current !== null) window.clearTimeout(tapResetTimerRef.current);
    tapResetTimerRef.current = window.setTimeout(() => setTapActivePulse(false), 160);

    if (history.length >= 2) {
      let totalInterval = 0;
      for (let i = 1; i < history.length; i++) {
        totalInterval += history[i] - history[i - 1];
      }
      const avgMs = totalInterval / (history.length - 1);
      if (avgMs > 0) {
        const computedBpm = Math.round(60000 / avgMs);
        updateBpm(computedBpm, false);
      }
    }
  }, [isPlaying, updateBpm]);

  const commitBpmDraft = useCallback(() => {
    const parsed = Number(bpmDraft);
    if (!Number.isNaN(parsed) && parsed > 0) {
      updateBpm(parsed, false);
    }
    setIsEditingBpm(false);
  }, [bpmDraft, updateBpm]);

  const handleClose = useCallback(() => {
    metronomeEngine.stop();
    setIsPlaying(false);
    onClose();
  }, [onClose]);

  const activeAccentLevel: BeatAccentLevel =
    activeBeatIndex >= 0 ? (accents[activeBeatIndex] ?? 1) : 0;

  return (
    <div className="w-full max-w-2xl landscape:max-w-4xl mx-auto flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Main Conservatory Metronome Console */}
      <section
        className={`relative flex-1 min-h-0 flex flex-col justify-between card-atelier rounded-[20px] sm:rounded-[26px] p-[clamp(0.55rem,1.4vh,1.25rem)] overflow-hidden transition-shadow duration-150 ${
          downbeatFlash
            ? 'border-[#E2C07D]/55 shadow-[0_0_40px_-10px_rgba(226,192,125,0.32)]'
            : ''
        }`}
      >
        {/* Top Bar: Circular Close (X) Button on Left + 2-Dot Page Indicator in Center */}
        <div className="shrink-0 flex items-center justify-between mb-[clamp(0.25rem,0.9vh,0.75rem)]">
          <button
            type="button"
            onClick={handleClose}
            aria-label={en ? 'Close metronome and return to levels' : 'Metronomu kapat ve seviyelere dön'}
            className="w-9 h-9 rounded-full bg-[#181F2E] border border-white/10 text-[#CBD5E1] hover:text-[#F8F6F1] hover:border-[#E2C07D]/40 flex items-center justify-center active:scale-95 transition-all shrink-0"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Interactive 2-Dot Page Switcher */}
          <div
            role="tablist"
            aria-label={en ? 'Metronome views' : 'Metronom görünüm sayfaları'}
            className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#080C15]/70 border border-white/8"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pageIndex === 0}
              aria-label={en ? 'Main metronome screen' : 'Ana metronom ekranı'}
              onClick={() => setPageIndex(0)}
              className="min-w-[22px] min-h-[22px] flex items-center justify-center"
            >
              <span
                className={`block rounded-full transition-all duration-200 ${
                  pageIndex === 0
                    ? 'w-2.5 h-2.5 bg-[#E2C07D] shadow-[0_0_10px_rgba(226,192,125,0.72)]'
                    : 'w-2 h-2 bg-[#64748B]/70 hover:bg-[#94A3B8]'
                }`}
              />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pageIndex === 1}
              aria-label={en ? 'Quick tempos and sound settings' : 'Hızlı tempolar ve ses ayarları'}
              onClick={() => setPageIndex(1)}
              className="min-w-[22px] min-h-[22px] flex items-center justify-center"
            >
              <span
                className={`block rounded-full transition-all duration-200 ${
                  pageIndex === 1
                    ? 'w-2.5 h-2.5 bg-[#E2C07D] shadow-[0_0_10px_rgba(226,192,125,0.72)]'
                    : 'w-2 h-2 bg-[#64748B]/70 hover:bg-[#94A3B8]'
                }`}
              />
            </button>
          </div>

          <div className="w-9 h-9 flex items-center justify-end shrink-0">
            {isGlobalMuted && (
              <span
                title={en ? 'App audio is muted' : 'Uygulama sesi kapalı'}
                className="w-8 h-8 rounded-full bg-[#F43F5E]/14 border border-[#F43F5E]/35 text-[#FB7185] flex items-center justify-center"
              >
                <VolumeX className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </div>

        {/* PAGE 0: SOUNDBRENNER-INSPIRED METRONOME CONSOLE */}
        {pageIndex === 0 ? (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-[clamp(0.25rem,1vh,0.75rem)] landscape:grid landscape:grid-cols-2 landscape:gap-[clamp(0.75rem,2vw,1.5rem)] landscape:items-center">
            {/* Portrait Top / Landscape Left Column: Beat Accent Columns + 3 Control Buttons (+ Landscape Play/Vur) */}
            <div className="flex flex-col justify-center gap-[clamp(0.35rem,1.2vh,0.9rem)] min-h-0">
              {/* Beat Accent Columns */}
              <div className="space-y-1">
                <div
                  className="grid gap-1.5 sm:gap-2 mx-auto w-full max-w-[340px]"
                  style={{
                    gridTemplateColumns: `repeat(${accents.length}, minmax(0, 1fr))`,
                  }}
                >
                  {accents.map((level, beatIdx) => {
                    const isCurrentBeat = isPlaying && activeBeatIndex === beatIdx;
                    const isPrimaryFlash = isCurrentBeat && activeSubIndex === 0;
                    const isMutedBeat = level === 0;

                    return (
                      <button
                        key={beatIdx}
                        type="button"
                        data-sound-custom="true"
                        onClick={() => handleCycleBeatAccent(beatIdx)}
                        aria-label={
                          en
                            ? `Beat ${beatIdx + 1} accent: ${accentLabels[level]}. Tap to change.`
                            : `${beatIdx + 1}. vuruş şiddeti: ${accentLabels[level]}. Değiştirmek için dokunun.`
                        }
                        className={`group relative flex flex-col gap-1 p-1.5 rounded-[14px] border transition-all duration-100 active:scale-[0.97] ${
                          isPrimaryFlash
                            ? 'bg-[#E2C07D]/16 border-[#E2C07D] shadow-[0_0_20px_-4px_rgba(226,192,125,0.62)] -translate-y-0.5'
                            : isCurrentBeat
                              ? 'bg-[#E2C07D]/10 border-[#E2C07D]/52'
                              : isMutedBeat
                                ? 'bg-[#080C15]/65 border-white/7 opacity-75 hover:opacity-100 hover:border-white/18'
                                : 'bg-[#0C111C]/88 border-white/10 hover:border-[#E2C07D]/35'
                        }`}
                      >
                        {[3, 2, 1].map((threshold) => {
                          const isFilled = level >= threshold;
                          const segActiveGlow = isPrimaryFlash && isFilled;

                          return (
                            <span
                              key={threshold}
                              className={`block w-full h-[clamp(0.6rem,1.65vh,1.1rem)] rounded-[6px] transition-all duration-100 ${
                                segActiveGlow
                                  ? 'bg-gradient-to-b from-[#FAF0D7] via-[#E2C07D] to-[#C8A45D] shadow-[0_0_12px_rgba(226,192,125,0.78)]'
                                  : isFilled
                                    ? threshold === 3
                                      ? 'bg-gradient-to-b from-[#F2DCAC] to-[#C8A45D]'
                                      : threshold === 2
                                        ? 'bg-[#E2C07D]/74'
                                        : 'bg-[#A68342]/70'
                                    : isPrimaryFlash && isMutedBeat
                                      ? 'bg-[#E2C07D]/20'
                                      : 'bg-[#181F2E]/90 group-hover:bg-[#232B3D]'
                              }`}
                            />
                          );
                        })}

                        <span
                          className={`text-[10px] font-mono tabular-nums text-center leading-none pt-0.5 transition-colors ${
                            isPrimaryFlash
                              ? 'text-[#FAF0D7] font-bold'
                              : isMutedBeat
                                ? 'text-[#475569]'
                                : 'text-[#94A3B8]'
                          }`}
                        >
                          {beatIdx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[clamp(0.625rem,1.4vh,0.72rem)] text-[#94A3B8]">
                  <span>{en ? 'Tap beats to set accent' : 'Vurgu için vuruşlara dokun'}</span>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span className="font-mono tabular-nums text-[#CBD5E1]">{currentTimeSig.id}</span>
                </div>
              </div>

              {/* 3 Middle Control Rounded-Square Buttons */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSheet('timeSig')}
                  aria-label={
                    en
                      ? `Time signature ${currentTimeSig.id}, tap to change`
                      : `Ölçü birimi ${currentTimeSig.id}, değiştirmek için dokunun`
                  }
                  className="btn-surface w-[clamp(2.85rem,7vh,3.75rem)] h-[clamp(2.85rem,7vh,3.75rem)] rounded-[16px] flex flex-col items-center justify-center relative"
                >
                  <span className="font-mono font-semibold text-[clamp(0.95rem,2.2vh,1.2rem)] leading-none text-[#F8F6F1] tabular-nums tracking-tighter">
                    {currentTimeSig.numerator}
                    <span className="text-[#E2C07D] font-normal ml-0.5">/</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#94A3B8] leading-none mt-0.5 tabular-nums">
                    {currentTimeSig.denominator}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSheet('subdivision')}
                  aria-label={en ? 'Note subdivision selector' : 'Nota bölünmesi seçici'}
                  className={`btn-surface w-[clamp(2.85rem,7vh,3.75rem)] h-[clamp(2.85rem,7vh,3.75rem)] rounded-[16px] flex flex-col items-center justify-center ${
                    subdivision !== 'quarter' ? 'border-[#E2C07D]/45 text-[#F2DCAC]' : 'text-[#F8F6F1]'
                  }`}
                >
                  <SubdivisionIcon
                    subdivision={subdivision}
                    className="w-[clamp(1.35rem,3.2vh,1.8rem)] h-[clamp(1.35rem,3.2vh,1.8rem)]"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSheet('settings')}
                  aria-label={en ? 'Metronome sound and settings' : 'Metronom ses ve ayar menüsü'}
                  className="btn-surface w-[clamp(2.85rem,7vh,3.75rem)] h-[clamp(2.85rem,7vh,3.75rem)] rounded-[16px] flex items-center justify-center text-[#CBD5E1] hover:text-[#F8F6F1]"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>
              </div>

              {/* Landscape-Only Play & Tap Bar inside Left Column */}
              <div className="hidden landscape:flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={togglePlayback}
                  aria-label={
                    isPlaying
                      ? en
                        ? 'Stop metronome'
                        : 'Metronomu durdur'
                      : en
                        ? 'Start metronome'
                        : 'Metronomu başlat'
                  }
                  className={`w-[clamp(3.4rem,9vh,4.2rem)] h-[clamp(2.8rem,7.5vh,3.5rem)] rounded-[16px] flex items-center justify-center transition-all active:scale-95 ${
                    isPlaying ? 'btn-gold' : 'btn-surface border-[#E2C07D]/35 text-[#E2C07D]'
                  }`}
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={handleTapTempo}
                  aria-label={en ? 'Tap in rhythm to set tempo' : 'Tempo belirlemek için ritme göre vurun'}
                  className={`w-[clamp(4rem,10.5vh,4.8rem)] h-[clamp(2.8rem,7.5vh,3.5rem)] rounded-[16px] text-[clamp(0.8rem,2vh,0.95rem)] font-semibold tracking-wide flex items-center justify-center transition-all active:scale-95 ${
                    tapActivePulse
                      ? 'bg-[#E2C07D]/20 border border-[#E2C07D] text-[#FAF0D7]'
                      : 'btn-surface text-[#F8F6F1]'
                  }`}
                >
                  {en ? 'Tap' : 'Vur'}
                </button>
              </div>
            </div>

            {/* Portrait Bottom / Landscape Right Column: Tempo Display + Jog Wheel + Portrait Bottom Bar */}
            <div className="flex-1 min-h-0 flex flex-col items-center justify-between landscape:justify-center gap-[clamp(0.25rem,0.9vh,0.65rem)]">
              {/* Centered Tempo Display */}
              <div className="flex flex-col items-center text-center shrink-0">
                <div className="font-editorial text-[clamp(0.875rem,2.1vh,1.2rem)] font-medium text-[#F2DCAC] tracking-tight leading-tight">
                  {tempoMarking.name}
                </div>

                <div className="flex items-center justify-center gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    data-sound-custom="true"
                    onClick={() => updateBpm(bpm - 1, true)}
                    aria-label={en ? 'Decrease tempo by 1 BPM' : 'Temoyu 1 BPM azalt'}
                    className="w-8 h-8 rounded-full bg-[#151C2B]/85 border border-white/10 text-[#94A3B8] hover:text-[#F8F6F1] hover:border-[#E2C07D]/35 flex items-center justify-center active:scale-90 transition-all"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  {isEditingBpm ? (
                    <input
                      type="number"
                      min={MIN_BPM}
                      max={MAX_BPM}
                      autoFocus
                      value={bpmDraft}
                      onChange={(e) => setBpmDraft(e.target.value)}
                      onBlur={commitBpmDraft}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitBpmDraft();
                        if (e.key === 'Escape') setIsEditingBpm(false);
                      }}
                      className="w-[112px] bg-[#080C15] border border-[#E2C07D] rounded-xl text-center font-mono tabular-nums font-bold text-[clamp(1.85rem,5vh,3rem)] text-[#F8F6F1] py-0.5 outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setBpmDraft(String(bpm));
                        setIsEditingBpm(true);
                      }}
                      title={en ? 'Click to enter BPM directly' : 'Doğrudan BPM girmek için tıklayın'}
                      className="font-mono tabular-nums font-bold text-[clamp(2.1rem,5.8vh,3.4rem)] leading-none tracking-tight text-[#F8F6F1] hover:text-[#F2DCAC] transition-colors px-1"
                    >
                      {bpm}
                    </button>
                  )}

                  <button
                    type="button"
                    data-sound-custom="true"
                    onClick={() => updateBpm(bpm + 1, true)}
                    aria-label={en ? 'Increase tempo by 1 BPM' : 'Temoyu 1 BPM artır'}
                    className="w-8 h-8 rounded-full bg-[#151C2B]/85 border border-white/10 text-[#94A3B8] hover:text-[#F8F6F1] hover:border-[#E2C07D]/35 flex items-center justify-center active:scale-90 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span className="text-[clamp(0.6rem,1.35vh,0.7rem)] font-medium tracking-[0.26em] text-[#94A3B8] mt-0.5">
                  BPM
                </span>
              </div>

              {/* Tactile Circular Jog Wheel */}
              <MetronomeJogWheel
                bpm={bpm}
                minBpm={MIN_BPM}
                maxBpm={MAX_BPM}
                isPlaying={isPlaying}
                beatPulseKey={beatPulseKey}
                isStrongBeat={activeAccentLevel === 3}
                onChangeBpm={updateBpm}
              />

              {/* Portrait-Only Bottom Control Bar: Play/Pause (Left) + Tap Tempo (Right) */}
              <div className="landscape:hidden shrink-0 w-full max-w-[340px] flex items-center justify-between gap-3">
                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={togglePlayback}
                  aria-label={
                    isPlaying
                      ? en
                        ? 'Stop metronome'
                        : 'Metronomu durdur'
                      : en
                        ? 'Start metronome'
                        : 'Metronomu başlat'
                  }
                  className={`relative w-[clamp(3.5rem,8.5vh,4.4rem)] h-[clamp(2.9rem,6.8vh,3.75rem)] rounded-[18px] flex items-center justify-center transition-all active:scale-95 ${
                    isPlaying
                      ? 'btn-gold shadow-[0_10px_24px_-8px_rgba(226,192,125,0.62)]'
                      : 'btn-surface border-[#E2C07D]/35 text-[#E2C07D] hover:border-[#F2DCAC]/70'
                  }`}
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
                  )}
                </button>

                <div className="flex flex-col items-center text-center min-w-0">
                  <span className="text-[clamp(0.65rem,1.45vh,0.75rem)] text-[#94A3B8] truncate">
                    {soundKitOptions.find((k) => k.id === soundKit)?.label}
                  </span>
                  <span className="text-[clamp(0.625rem,1.35vh,0.72rem)] font-mono text-[#64748B] tabular-nums">
                    {isPlaying
                      ? `${en ? 'Beat' : 'Vuruş'} ${Math.max(1, activeBeatIndex + 1)} / ${accents.length}`
                      : tempoMarking.trHint}
                  </span>
                </div>

                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={handleTapTempo}
                  aria-label={en ? 'Tap Tempo: Tap in rhythm to set tempo' : 'Tap Tempo: Ritme göre vurarak tempo belirleyin'}
                  className={`w-[clamp(3.5rem,8.5vh,4.4rem)] h-[clamp(2.9rem,6.8vh,3.75rem)] rounded-[18px] text-[clamp(0.82rem,1.9vh,0.95rem)] font-semibold tracking-wide flex items-center justify-center transition-all active:scale-95 ${
                    tapActivePulse
                      ? 'bg-[#E2C07D]/20 border border-[#E2C07D] text-[#FAF0D7] shadow-[0_0_20px_-4px_rgba(226,192,125,0.5)]'
                      : 'btn-surface text-[#F8F6F1]'
                  }`}
                >
                  {en ? 'Tap' : 'Vur'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* PAGE 1: QUICK TEMPOS & STUDIO MIXER (compact zero-scroll fit) */
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-[clamp(0.45rem,1.2vh,0.9rem)] overflow-hidden">
            {/* Compact Live Playback Header */}
            <div className="shrink-0 card-recessed rounded-2xl p-2.5 sm:p-3.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[clamp(0.7rem,1.6vh,0.82rem)] text-[#E2C07D] font-editorial font-medium truncate">
                  {tempoMarking.name} · {tempoMarking.trHint}
                </div>
                <div className="font-mono tabular-nums text-[clamp(1.25rem,3vh,1.75rem)] font-bold text-[#F8F6F1] leading-tight">
                  {bpm} <span className="text-[11px] font-normal tracking-widest text-[#94A3B8]">BPM</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={() => updateBpm(bpm - 5, true)}
                  className="btn-surface min-h-[36px] px-2.5 rounded-xl text-xs font-mono tabular-nums"
                >
                  -5
                </button>
                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={() => updateBpm(bpm + 5, true)}
                  className="btn-surface min-h-[36px] px-2.5 rounded-xl text-xs font-mono tabular-nums"
                >
                  +5
                </button>
                <button
                  type="button"
                  data-sound-custom="true"
                  onClick={togglePlayback}
                  aria-label={isPlaying ? (en ? 'Stop' : 'Durdur') : en ? 'Start' : 'Başlat'}
                  className={`min-w-[40px] min-h-[36px] rounded-xl flex items-center justify-center ${
                    isPlaying ? 'btn-gold' : 'btn-gold-ghost'
                  }`}
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Classical Tempo Presets */}
            <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
              <div className="flex items-center justify-between px-0.5 shrink-0">
                <h2 className="text-[clamp(0.68rem,1.5vh,0.78rem)] font-semibold uppercase tracking-wider text-[#CBD5E1]">
                  {en ? 'Quick Conservatory Tempos' : 'Hızlı Konservatuvar Tempoları'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPageIndex(0)}
                  className="text-xs text-[#E2C07D] hover:text-[#F2DCAC] font-medium"
                >
                  {en ? 'Back to Dial' : 'Kadrana Dön'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 landscape:grid-cols-4 gap-1.5 sm:gap-2">
                {quickTempoPresets.map((preset) => {
                  const isSelected = bpm === preset.bpm;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        updateBpm(preset.bpm, false);
                        setPageIndex(0);
                      }}
                      className={`m3-card-press rounded-xl p-[clamp(0.4rem,1vh,0.7rem)] text-left border transition-all ${
                        isSelected
                          ? 'bg-[#E2C07D]/15 border-[#E2C07D]/55'
                          : 'bg-[#111622]/90 border-white/9 hover:border-[#E2C07D]/35'
                      }`}
                    >
                      <div className="font-editorial text-[clamp(0.75rem,1.7vh,0.88rem)] font-semibold text-[#F8F6F1] truncate">
                        {preset.name}
                      </div>
                      <div className="font-mono tabular-nums text-[clamp(0.95rem,2.2vh,1.15rem)] font-bold text-[#F2DCAC]">
                        {preset.bpm}
                      </div>
                      <div className="text-[10px] text-[#94A3B8] truncate hidden sm:block">
                        {preset.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sound Kit Quick Picker */}
            <div className="shrink-0 space-y-1.5">
              <h2 className="text-[clamp(0.68rem,1.5vh,0.78rem)] font-semibold uppercase tracking-wider text-[#CBD5E1] px-0.5">
                {en ? 'Metronome Sound' : 'Metronom Tınısı'}
              </h2>
              <div className="grid grid-cols-2 landscape:grid-cols-4 gap-1.5 sm:gap-2">
                {soundKitOptions.map((kit) => {
                  const selected = soundKit === kit.id;
                  return (
                    <button
                      key={kit.id}
                      type="button"
                      data-sound-custom="true"
                      onClick={() => {
                        setSoundKit(kit.id);
                        metronomeEngine.updateConfig({ soundKit: kit.id });
                        if (!isPlaying) metronomeEngine.playPreviewClick(3);
                      }}
                      className={`rounded-xl p-[clamp(0.4rem,1vh,0.7rem)] text-left border transition-all flex items-center justify-between gap-1.5 ${
                        selected
                          ? 'bg-[#E2C07D]/15 border-[#E2C07D]/55'
                          : 'bg-[#111622]/90 border-white/9 hover:border-[#E2C07D]/35'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[clamp(0.72rem,1.6vh,0.85rem)] font-semibold text-[#F8F6F1] truncate">
                          {kit.label}
                        </div>
                        <div className="text-[10px] text-[#94A3B8] truncate hidden sm:block">
                          {kit.description}
                        </div>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-[#E2C07D] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Adaptive Modal Bottom Sheets for Time Signature, Subdivision, and Sound/Settings */}
      {activeSheet &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center mland:items-center justify-center bg-[#04060B]/78 backdrop-blur-sm sm:p-4 mland:p-3 pl-safe pr-safe"
            role="dialog"
            aria-modal="true"
            onClick={() => setActiveSheet(null)}
          >
            <div
              className="animate-sheet-up w-full sm:max-w-md max-h-[86dvh] overflow-y-auto bg-[#111622]/96 backdrop-blur-2xl border-t sm:border mland:border border-white/12 rounded-t-[26px] sm:rounded-[28px] mland:rounded-[24px] p-5 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-[0_-18px_48px_rgba(2,4,10,0.92)] space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto sm:hidden mland:hidden" />

              <div className="flex items-center justify-between gap-3">
                <h3 className="font-editorial text-xl font-semibold text-[#F8F6F1]">
                  {activeSheet === 'timeSig'
                    ? en
                      ? 'Select Time Signature'
                      : 'Ölçü Birimi Seç'
                    : activeSheet === 'subdivision'
                      ? en
                        ? 'Note Subdivision'
                        : 'Nota Bölünmesi'
                      : en
                        ? 'Metronome Sound & Settings'
                        : 'Metronom Ses ve Ayarları'}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSheet(null)}
                  aria-label={en ? 'Close' : 'Kapat'}
                  className="min-w-[40px] min-h-[40px] rounded-full bg-[#181F2E] border border-white/10 text-[#CBD5E1] flex items-center justify-center active:scale-90 transition-transform"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* TIME SIGNATURE SHEET */}
              {activeSheet === 'timeSig' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {timeSignaturePresets.map((preset) => {
                    const selected = preset.id === timeSigId;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectTimeSignature(preset)}
                        className={`rounded-2xl p-3.5 text-left border transition-all flex items-center justify-between ${
                          selected
                            ? 'bg-[#E2C07D]/15 border-[#E2C07D]/55 text-[#FAF0D7]'
                            : 'bg-[#0A0F1A]/85 border-white/10 text-[#F8F6F1] hover:border-[#E2C07D]/35'
                        }`}
                      >
                        <div>
                          <div className="font-mono tabular-nums text-lg font-bold">
                            {preset.id}
                          </div>
                          <div className="text-xs text-[#94A3B8]">
                            {preset.label.split('·')[1]?.trim()}
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#E2C07D]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* SUBDIVISION SHEET */}
              {activeSheet === 'subdivision' && (
                <div className="space-y-2">
                  {subdivisionOptions.map((opt) => {
                    const selected = opt.id === subdivision;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSubdivision(opt.id);
                          setActiveSheet(null);
                        }}
                        className={`w-full rounded-2xl px-4 py-3 border transition-all flex items-center justify-between gap-3 ${
                          selected
                            ? 'bg-[#E2C07D]/15 border-[#E2C07D]/55 text-[#FAF0D7]'
                            : 'bg-[#0A0F1A]/85 border-white/10 text-[#F8F6F1] hover:border-[#E2C07D]/35'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <span className="w-10 h-10 rounded-xl bg-[#181F2E] border border-white/10 flex items-center justify-center text-[#F2DCAC]">
                            <SubdivisionIcon subdivision={opt.id} className="w-6 h-6" />
                          </span>
                          <span className="text-sm font-medium">{opt.label}</span>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#E2C07D]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* SOUND & SETTINGS SHEET */}
              {activeSheet === 'settings' && (
                <div className="space-y-5">
                  {/* Click Sound Kits */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                      {en ? 'Click Sound' : 'Klik Sesi'}
                    </div>
                    <div className="space-y-2">
                      {soundKitOptions.map((kit) => {
                        const selected = soundKit === kit.id;
                        return (
                          <button
                            key={kit.id}
                            type="button"
                            data-sound-custom="true"
                            onClick={() => {
                              setSoundKit(kit.id);
                              metronomeEngine.updateConfig({ soundKit: kit.id });
                              if (!isPlaying) metronomeEngine.playPreviewClick(3);
                            }}
                            className={`w-full rounded-2xl px-3.5 py-3 text-left border transition-all flex items-center justify-between gap-3 ${
                              selected
                                ? 'bg-[#E2C07D]/15 border-[#E2C07D]/55'
                                : 'bg-[#0A0F1A]/85 border-white/10 hover:border-[#E2C07D]/35'
                            }`}
                          >
                            <div>
                              <div className="text-sm font-semibold text-[#F8F6F1]">
                                {kit.label}
                              </div>
                              <div className="text-xs text-[#94A3B8]">{kit.description}</div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-[#E2C07D] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Volume Slider */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5 text-[#E2C07D]" />
                        {en ? 'Metronome Volume' : 'Metronom Ses Düzeyi'}
                      </span>
                      <span className="font-mono tabular-nums text-[#F2DCAC]">
                        {formatPercent(Math.round(volume * 100), lang)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={Math.round(volume * 100)}
                      onChange={(e) => setVolume(Number(e.target.value) / 100)}
                      aria-label={en ? 'Metronome volume' : 'Metronom ses düzeyi'}
                      className="w-full accent-[#E2C07D] cursor-pointer h-2 rounded-lg bg-[#080C15]"
                    />
                  </div>

                  {/* Downbeat Visual Flash Toggle */}
                  <button
                    type="button"
                    onClick={() => setFlashOnDownbeat((v) => !v)}
                    className="w-full rounded-2xl px-4 py-3 bg-[#0A0F1A]/85 border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <Sparkles className="w-4 h-4 text-[#E2C07D] shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-[#F8F6F1]">
                          {en ? 'Downbeat Frame Flash' : '1. Vuruş Çerçeve Parlaması'}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {en ? 'Champagne highlight glow on beat 1' : 'Ölçü başında şampanya ışık vurgusu'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                        flashOnDownbeat ? 'bg-[#E2C07D] justify-end' : 'bg-[#232B3D] justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-[#F8F6F1] shadow-sm" />
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
