import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, ListMusic, Volume2 } from 'lucide-react';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { MusicalStaff, StaffNoteHighlight } from '../components/MusicalStaff';
import { VirtualPiano } from '../components/VirtualPiano';
import {
  buildCadenceProgression,
  CADENCE_LIBRARY,
  CHORD_LIBRARY,
  INTERVAL_LIBRARY,
} from '../data/CurriculumRepository';
import { midiToFrequency, midiToSolfege, SOLFEGE_PREFERRED } from '../types/music';

type ExplorerTab = 'intervals' | 'chords' | 'cadences';

const KEYBOARD_OFFSETS: Record<string, number> = {
  a: 0, // Do
  w: 1, // Do#
  s: 2, // Re
  e: 3, // Mib
  d: 4, // Mi
  f: 5, // Fa
  t: 6, // Fa#
  g: 7, // Sol
  y: 8, // Lab
  h: 9, // La
  u: 10, // Sib
  j: 11, // Si
  k: 12, // Do (+1 oct)
  o: 13,
  l: 14,
  p: 15,
};

export const FreePianoScreen: React.FC = () => {
  const [startOctave, setStartOctave] = useState<3 | 4>(4);
  const [activeNotes, setActiveNotes] = useState<number[]>([]);
  const [staffNotes, setStaffNotes] = useState<number[]>([60]);
  const [staffMode, setStaffMode] = useState<'harmonic' | 'melodic'>('harmonic');
  const [lastInfo, setLastInfo] = useState<string>('Do4 · 261.6 Hz');

  // Kulak Kütüphanesi (Reference Listening Studio)
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>('intervals');
  const [rootPitchClass, setRootPitchClass] = useState<number>(0); // 0 = Do .. 11 = Si
  const [playStyle, setPlayStyle] = useState<'melodic' | 'harmonic'>('melodic');
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>('M3');

  const startMidi = (startOctave + 1) * 12; // 48 (C3) or 60 (C4)

  const keyboardHintMap = useMemo(() => {
    const map: Record<number, string> = {};
    Object.entries(KEYBOARD_OFFSETS).forEach(([key, offset]) => {
      map[startMidi + offset] = key.toUpperCase();
    });
    return map;
  }, [startMidi]);

  const handlePlayKey = useCallback((midi: number) => {
    pianoSynth.playNote(midi, 1.35, 0, 0.74);
    setActiveNotes([midi]);
    setStaffNotes([midi]);
    setStaffMode('harmonic');
    const freq = midiToFrequency(midi).toFixed(1);
    setLastInfo(`${midiToSolfege(midi)} · ${freq} Hz`);

    window.setTimeout(() => {
      setActiveNotes((prev) => prev.filter((n) => n !== midi));
    }, 320);
  }, []);

  // Play piano using computer keyboard keys (A-L + W/E/T/Y/U)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const offset = KEYBOARD_OFFSETS[e.key.toLowerCase()];
      if (offset !== undefined) {
        e.preventDefault();
        handlePlayKey(startMidi + offset);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayKey, startMidi]);

  const playLibraryInterval = (intervalId: string) => {
    const spec = INTERVAL_LIBRARY.find((i) => i.id === intervalId);
    if (!spec) return;
    setSelectedLibraryId(intervalId);

    const rootMidi = 60 + rootPitchClass; // C4..B4
    const notes = [rootMidi, rootMidi + spec.semitones];
    setStaffNotes(notes);
    setStaffMode(playStyle);
    setLastInfo(
      `${spec.label} · ${midiToSolfege(notes[0])} – ${midiToSolfege(notes[1])} (${spec.semitones} yarım ton)`
    );

    if (playStyle === 'melodic') {
      pianoSynth.playMelodic(notes, {
        stepSec: 0.56,
        noteDurationSec: 1.25,
        onHighlight: (midis) => setActiveNotes(midis),
      });
    } else {
      pianoSynth.playHarmonic(notes, {
        durationSec: 1.85,
        onHighlight: (midis) => setActiveNotes(midis),
      });
    }
  };

  const playLibraryChord = (chordId: string) => {
    const spec = CHORD_LIBRARY.find((c) => c.id === chordId);
    if (!spec) return;
    setSelectedLibraryId(chordId);

    const rootMidi = 60 + rootPitchClass;
    const notes = spec.intervals.map((iv) => rootMidi + iv);
    setStaffNotes(notes);
    setStaffMode(playStyle);
    setLastInfo(
      `${SOLFEGE_PREFERRED[rootPitchClass]} ${spec.label} · ${notes.map((n) => midiToSolfege(n, false)).join(' – ')}`
    );

    if (playStyle === 'melodic') {
      pianoSynth.playMelodic(notes, {
        stepSec: 0.34,
        noteDurationSec: 1.35,
        onHighlight: (midis) => setActiveNotes(midis),
      });
    } else {
      pianoSynth.playHarmonic(notes, {
        durationSec: 2.0,
        onHighlight: (midis) => setActiveNotes(midis),
      });
    }
  };

  const playLibraryCadence = (cadenceId: string) => {
    const spec = CADENCE_LIBRARY.find((c) => c.id === cadenceId);
    if (!spec) return;
    setSelectedLibraryId(cadenceId);

    const tonicMidi = 60 + rootPitchClass;
    const progression = buildCadenceProgression(tonicMidi, spec);
    setStaffMode('harmonic');
    setLastInfo(`${SOLFEGE_PREFERRED[rootPitchClass]} Majör · ${spec.label} (${spec.shortLabel})`);

    pianoSynth.playProgression(progression, {
      slowMelodic: playStyle === 'melodic',
      chordStepSec: playStyle === 'melodic' ? 1.25 : 0.92,
      onChordHighlight: (midis) => {
        setActiveNotes(midis);
        if (midis.length > 0) {
          setStaffNotes(midis.filter((m) => m >= 57));
        }
      },
    });
  };

  const staffHighlights: StaffNoteHighlight[] = staffNotes.map((midi) => ({
    midi,
    state: activeNotes.includes(midi) ? 'playing' : 'selected',
  }));

  return (
    <div className="space-y-4 sm:space-y-5 mland:space-y-3">
      {/* Compact Studio Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handlePlayKey(69)}
          className="btn-gold-ghost min-h-[40px] mland:min-h-[36px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl text-xs font-mono inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>Diyapazon La4 · 440 Hz</span>
        </button>

        <div className="segment-rail flex items-center gap-1 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setStartOctave(3)}
            className={`min-h-[34px] mland:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
              startOctave === 3
                ? 'btn-gold !shadow-none'
                : 'text-[#94A3B8] hover:text-[#F8F6F1]'
            }`}
          >
            Do3 – Do5
          </button>
          <button
            type="button"
            onClick={() => setStartOctave(4)}
            className={`min-h-[34px] mland:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
              startOctave === 4
                ? 'btn-gold !shadow-none'
                : 'text-[#94A3B8] hover:text-[#F8F6F1]'
            }`}
          >
            Do4 – Do6
          </button>
        </div>
      </div>

      {/* Live Staff + Virtual Piano Stage (fits together on screen in mobile landscape!) */}
      <section className="card-atelier rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 mland:p-3 space-y-3.5 sm:space-y-5 mland:space-y-2.5">
        <div className="grid grid-cols-1 mland:grid-cols-12 lg:grid-cols-12 gap-3 sm:gap-5 mland:gap-3 items-center">
          <div className="mland:col-span-7 lg:col-span-7">
            <MusicalStaff notes={staffHighlights} mode={staffMode} caption={lastInfo} />
          </div>
          <div className="mland:col-span-5 lg:col-span-5 space-y-1.5 sm:space-y-2.5 px-1">
            <div className="text-[11px] sm:text-xs text-[#94A3B8]">Anlık Tını Bilgisi</div>
            <div className="font-editorial text-lg sm:text-2xl mland:text-base text-[#F8F6F1] leading-snug">
              {lastInfo}
            </div>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed mland:hidden lg:block">
              Piyano tuşlarına basarak 12 tonun frekans ve dizek karşılıklarını inceleyebilir veya aşağıdaki kütüphaneden dilediğin aralığı, akoru ve kadansı melodik ya da armonik olarak dinleyebilirsin.
            </p>
          </div>
        </div>

        <VirtualPiano
          startMidi={startMidi}
          octaves={2}
          activeNotes={activeNotes}
          keyboardMap={keyboardHintMap}
          onKeyPress={handlePlayKey}
        />
      </section>

      {/* Interactive Interval / Chord / Cadence Explorer */}
      <section className="card-atelier rounded-2xl sm:rounded-3xl p-4 sm:p-7 mland:p-4 space-y-4 sm:space-y-6 mland:space-y-3.5">
        <div className="flex flex-col md:flex-row mland:flex-row md:items-center mland:items-center justify-between gap-3 sm:gap-4">
          <div className="segment-rail grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-xl w-full sm:w-fit">
            {(
              [
                { id: 'intervals', label: 'Aralıklar (12)', shortLabel: 'Aralıklar' },
                { id: 'chords', label: 'Akorlar (7)', shortLabel: 'Akorlar' },
                { id: 'cadences', label: 'Kadanslar (4)', shortLabel: 'Kadanslar' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setExplorerTab(tab.id)}
                className={`min-h-[38px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                  explorerTab === tab.id
                    ? 'btn-gold !shadow-none'
                    : 'text-[#94A3B8] hover:text-[#F8F6F1]'
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlayStyle('melodic')}
              className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                playStyle === 'melodic' ? 'btn-gold-ghost' : 'btn-surface text-[#94A3B8]'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5 shrink-0" />
              <span>Melodik / Arpej</span>
            </button>
            <button
              type="button"
              onClick={() => setPlayStyle('harmonic')}
              className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                playStyle === 'harmonic' ? 'btn-gold-ghost' : 'btn-surface text-[#94A3B8]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Armonik</span>
            </button>
          </div>
        </div>

        {/* 12 Chromatic Root Selector */}
        <div className="space-y-2">
          <div className="text-xs text-[#94A3B8]">
            Kök Ses (12 Kromatik Ton):{' '}
            <span className="text-[#F8F6F1] font-semibold">
              {SOLFEGE_PREFERRED[rootPitchClass]}
            </span>
          </div>
          <div className="grid grid-cols-6 mland:grid-cols-12 sm:grid-cols-12 gap-1.5">
            {SOLFEGE_PREFERRED.map((name, pc) => (
              <button
                key={name}
                type="button"
                onClick={() => setRootPitchClass(pc)}
                className={`min-h-[40px] mland:min-h-[34px] rounded-xl text-xs ${
                  rootPitchClass === pc ? 'btn-gold' : 'btn-surface text-[#CBD5E1]'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* Library Items Grid */}
        {explorerTab === 'intervals' && (
          <div className="grid grid-cols-1 mland:grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {INTERVAL_LIBRARY.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => playLibraryInterval(item.id)}
                className={`btn-answer rounded-2xl p-3.5 sm:p-4 text-left ${
                  selectedLibraryId === item.id ? '!border-[#F59E0B]/60 !bg-[#1D2B4A]/90' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F8F6F1]">{item.label}</span>
                  <span className="text-xs font-mono text-[#F59E0B]">{item.shortLabel}</span>
                </div>
                <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{item.characterTip}</p>
              </button>
            ))}
          </div>
        )}

        {explorerTab === 'chords' && (
          <div className="grid grid-cols-1 mland:grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {CHORD_LIBRARY.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => playLibraryChord(item.id)}
                className={`btn-answer rounded-2xl p-3.5 sm:p-4 text-left ${
                  selectedLibraryId === item.id ? '!border-[#F59E0B]/60 !bg-[#1D2B4A]/90' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F8F6F1]">
                    {SOLFEGE_PREFERRED[rootPitchClass]} {item.label}
                  </span>
                  <span className="text-xs font-mono text-[#F59E0B]">{item.shortLabel}</span>
                </div>
                <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{item.characterTip}</p>
              </button>
            ))}
          </div>
        )}

        {explorerTab === 'cadences' && (
          <div className="grid grid-cols-1 mland:grid-cols-2 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {CADENCE_LIBRARY.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => playLibraryCadence(item.id)}
                className={`btn-answer rounded-2xl p-3.5 sm:p-4 text-left ${
                  selectedLibraryId === item.id ? '!border-[#F59E0B]/60 !bg-[#1D2B4A]/90' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F8F6F1]">{item.label}</span>
                  <span className="text-xs font-mono text-[#F59E0B]">{item.shortLabel}</span>
                </div>
                <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{item.characterTip}</p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
