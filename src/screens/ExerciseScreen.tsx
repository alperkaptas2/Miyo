import React, { useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Layers,
  ListMusic,
  RotateCcw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { InteractiveDictationStaff } from '../components/InteractiveDictationStaff';
import { MiyoCatMascot } from '../components/MiyoCatMascot';
import { MusicalStaff, StaffNoteHighlight } from '../components/MusicalStaff';
import { RhythmMeasureNotation } from '../components/RhythmMeasureNotation';
import { RhythmEvaluationResult, RhythmTapStage } from '../components/RhythmTapStage';
import { TrebleClefIcon } from '../components/TrebleClefIcon';
import { VirtualPiano } from '../components/VirtualPiano';
import { AnswerFeedback } from '../store/useMiyoViewModel';
import {
  ClefType,
  EarQuestion,
  ExamResultSummary,
  ExerciseMode,
  LevelDefinition,
  LevelId,
  midiToSolfege,
  MiyoMood,
} from '../types/music';

interface ExerciseScreenProps {
  level: LevelDefinition;
  mode: ExerciseMode;
  showLevelIntro: boolean;
  question: EarQuestion | null;
  questionIndex: number;
  sessionCorrectCount: number;
  liveAnswerStreak: number;
  selectedNotes: number[];
  dictationNotes: Array<number | null>;
  feedback: AnswerFeedback | null;
  examSummary: ExamResultSummary | null;
  miyoMood: MiyoMood;
  miyoSpeech: string;
  playingNotes: number[];
  activeChordIndex: number;
  rhythmCountInBeat: number;
  rhythmPatternBeat: number;
  activeMeasureNoteIndex: number;
  isPlayingAudio: boolean;
  onBackToMap: () => void;
  onStartMode: (levelId: LevelId, mode: ExerciseMode, skipIntro?: boolean) => void;
  onBeginFromIntro: () => void;
  onPlayQuestion: (question: EarQuestion, mode: 'default' | 'slow_melodic' | 'harmonic') => void;
  onPlayReferencePitch: (midi: number) => void;
  onSelectOption: (optionId: string) => void;
  onTogglePianoNote: (midi: number) => void;
  onClearSelectedNotes: () => void;
  onSubmitMultiNote: () => void;
  onPlaceDictationNote: (slotIndex: number, midi: number) => void;
  onClearDictationNotes: () => void;
  onPlayUserDictation: () => void;
  onSubmitDictation: () => void;
  onEvaluateRhythm: (result: RhythmEvaluationResult) => void;
  onNextQuestion: () => void;
}

export const ExerciseScreen: React.FC<ExerciseScreenProps> = ({
  level,
  mode,
  showLevelIntro,
  question,
  questionIndex,
  sessionCorrectCount,
  liveAnswerStreak,
  selectedNotes,
  dictationNotes,
  feedback,
  examSummary,
  miyoMood,
  miyoSpeech,
  playingNotes,
  activeChordIndex,
  rhythmCountInBeat,
  rhythmPatternBeat,
  activeMeasureNoteIndex,
  isPlayingAudio,
  onBackToMap,
  onStartMode,
  onBeginFromIntro,
  onPlayQuestion,
  onPlayReferencePitch,
  onSelectOption,
  onTogglePianoNote,
  onClearSelectedNotes,
  onSubmitMultiNote,
  onPlaceDictationNote,
  onClearDictationNotes,
  onPlayUserDictation,
  onSubmitDictation,
  onEvaluateRhythm,
  onNextQuestion,
}) => {
  // Keyboard ergonomics: Space replays sound (except in Rhythm), A/B/C/D picks options, Enter advances
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showLevelIntro || examSummary || !question) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === 'Space' && question.kind !== 'rhythm') {
        e.preventDefault();
        onPlayQuestion(question, 'default');
      } else if (e.code === 'Enter' && feedback) {
        e.preventDefault();
        onNextQuestion();
      } else if (!feedback && question.options && question.options.some((o) => o.letter)) {
        const key = e.key.toUpperCase();
        if (key === 'A' || key === 'B' || key === 'C' || key === 'D') {
          const matched = question.options.find((o) => o.letter === key);
          if (matched) {
            e.preventDefault();
            onSelectOption(matched.id);
          }
        } else if (question.kind === 'time_signature' && (key === '2' || key === '3' || key === '4')) {
          const matched = question.options.find((o) => o.id === `${key}/4`);
          if (matched) {
            e.preventDefault();
            onSelectOption(matched.id);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [examSummary, feedback, onNextQuestion, onPlayQuestion, onSelectOption, question, showLevelIntro]);

  // Compute live staff notes for visual Note Reading & Ear Training levels
  const staffData = useMemo((): {
    notes: StaffNoteHighlight[];
    clef: ClefType;
    staffMode: 'harmonic' | 'melodic';
    caption: string;
    hideLabels: boolean;
  } => {
    if (!question) {
      return { notes: [], clef: 'treble', staffMode: 'harmonic', caption: '', hideLabels: true };
    }

    if (question.kind === 'note_reading' && question.spelledNote) {
      const sn = question.spelledNote;
      const state: StaffNoteHighlight['state'] = !feedback
        ? playingNotes.includes(sn.midi)
          ? 'playing'
          : 'selected'
        : feedback.isCorrect
          ? 'correct'
          : 'target';

      return {
        notes: [
          {
            midi: sn.midi,
            state,
            diatonicStep: sn.diatonicStep,
            accidental: sn.accidental,
            displayLabel: sn.solfege,
          },
        ],
        clef: sn.clef,
        staffMode: 'harmonic',
        caption: feedback ? question.answerTitle : question.presentationBadge,
        hideLabels: !feedback,
      };
    }

    if (question.kind === 'consonance_dissonance') {
      return {
        notes: question.notes.map((midi) => ({
          midi,
          state: playingNotes.includes(midi)
            ? 'playing'
            : !feedback
              ? 'selected'
              : feedback.isCorrect
                ? 'correct'
                : 'target',
        })),
        clef: question.clef ?? 'treble',
        staffMode: 'harmonic',
        caption: feedback
          ? question.answerTitle
          : isPlayingAudio
            ? 'Dinleniyor · Dizekteki iki ses'
            : question.presentationBadge,
        hideLabels: !feedback,
      };
    }

    if (question.kind === 'multi_note') {
      if (!feedback) {
        return {
          notes: selectedNotes.map((midi) => ({
            midi,
            state: playingNotes.includes(midi) ? 'playing' : 'selected',
          })),
          clef: 'treble',
          staffMode: 'harmonic',
          caption: `${selectedNotes.length} / ${question.targetNoteCount} ses seçildi`,
          hideLabels: false,
        };
      }

      const targetSet = new Set(question.notes);
      const selectedSet = new Set(selectedNotes);
      const highlights: StaffNoteHighlight[] = [];

      question.notes.forEach((midi) => {
        highlights.push({
          midi,
          state: selectedSet.has(midi) ? 'correct' : 'target',
        });
      });

      selectedNotes.forEach((midi) => {
        if (!targetSet.has(midi)) {
          highlights.push({ midi, state: 'wrong' });
        }
      });

      return {
        notes: highlights,
        clef: 'treble',
        staffMode: 'harmonic',
        caption: feedback.isCorrect ? 'Tüm sesler doğru' : 'Doğru sesler ve seçimlerin',
        hideLabels: false,
      };
    }

    if (!feedback) {
      return {
        notes: [],
        clef: 'treble',
        staffMode: question.defaultPlayback === 'melodic' ? 'melodic' : 'harmonic',
        caption: isPlayingAudio ? 'Dinleniyor...' : 'Cevap sonrası dizekte görünür',
        hideLabels: true,
      };
    }

    const revealNotes =
      question.kind === 'cadence' && question.progression
        ? question.progression[question.progression.length - 1].filter((n) => n >= 57)
        : question.notes;

    return {
      notes: revealNotes.map((midi) => ({
        midi,
        state: playingNotes.includes(midi)
          ? 'playing'
          : feedback.isCorrect
            ? 'correct'
            : 'target',
      })),
      clef: 'treble',
      staffMode: question.defaultPlayback === 'melodic' ? 'melodic' : 'harmonic',
      caption: question.answerTitle,
      hideLabels: false,
    };
  }, [feedback, isPlayingAudio, playingNotes, question, selectedNotes]);

  // 1. EXAM RESULT SUMMARY VIEW
  if (examSummary) {
    const nextLevelId = examSummary.newlyUnlockedLevel;
    return (
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6 mland:space-y-3">
        <button
          type="button"
          onClick={onBackToMap}
          className="min-h-[44px] mland:min-h-[36px] inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-[#F8F6F1] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Seviye Haritasına Dön</span>
        </button>

        <div className="card-atelier rounded-2xl sm:rounded-3xl p-5 sm:p-10 mland:p-4 space-y-5 sm:space-y-8 mland:space-y-4">
          <MiyoCatMascot
            mood={examSummary.passed ? 'happy' : 'hint'}
            speech={miyoSpeech}
            size="lg"
            layout="vertical"
            accentLabel={examSummary.passed ? 'Sınav Başarılı' : 'Tekrar Deneyelim'}
          />

          <div className="divider-hairline" />

          <div className="text-center space-y-2">
            <div className="text-xs text-[#94A3B8]">
              {level.numberLabel} · {level.title} · Bölüm Sonu Testi
            </div>
            <div className="font-mono tabular-nums text-4xl sm:text-5xl font-semibold text-[#F8F6F1]">
              {examSummary.score}
              <span className="text-xl text-[#64748B]"> / {examSummary.total}</span>
            </div>
            <div
              className={`inline-flex items-center gap-2 text-sm font-semibold ${
                examSummary.passed ? 'text-[#34D399]' : 'text-[#FBBF24]'
              }`}
            >
              {examSummary.passed ? (
                <>
                  <Award className="w-4 h-4" />
                  <span>%{examSummary.percentage} Başarı — Baraj (%80) Geçildi</span>
                </>
              ) : (
                <>
                  <HelpCircle className="w-4 h-4" />
                  <span>%{examSummary.percentage} Başarı — Geçmek için %80 (8/10) gerekli</span>
                </>
              )}
            </div>
          </div>

          {nextLevelId && (
            <div className="card-atelier-active rounded-2xl p-5 text-center space-y-1.5">
              <div className="inline-flex items-center justify-center gap-1.5 text-xs text-[#F59E0B] font-semibold">
                <TrebleClefIcon className="w-4 h-4 text-[#FBBF24]" />
                <span>Yeni Kademe Açıldı</span>
              </div>
              <div className="font-editorial text-xl text-[#F8F6F1]">
                Seviye {String(nextLevelId).padStart(2, '0')} artık erişime açık!
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {nextLevelId ? (
              <button
                type="button"
                onClick={() => onStartMode(nextLevelId, 'practice', false)}
                className="btn-gold min-h-[48px] px-6 py-3 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Seviye {String(nextLevelId).padStart(2, '0')}’e Geç</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartMode(level.id, 'exam', true)}
                className="btn-gold min-h-[48px] px-6 py-3 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Testi Tekrar Çöz</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onStartMode(level.id, 'practice', true)}
              className="btn-surface min-h-[48px] px-5 py-3 rounded-xl text-sm whitespace-nowrap"
            >
              Bu Seviyede Pratik Yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. MIYO LEVEL INTRODUCTION VIEW
  if (showLevelIntro) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 mland:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={onBackToMap}
            className="min-h-[44px] mland:min-h-[36px] inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-[#F8F6F1] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Seviye Haritası</span>
          </button>

          <div className="segment-rail flex items-center gap-1 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => onStartMode(level.id, 'practice', false)}
              className={`min-h-[36px] mland:min-h-[32px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                mode === 'practice'
                  ? 'btn-gold !shadow-none'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              Pratik Modu
            </button>
            <button
              type="button"
              onClick={() => onStartMode(level.id, 'exam', false)}
              className={`min-h-[36px] mland:min-h-[32px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                mode === 'exam'
                  ? 'btn-gold !shadow-none'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              Bölüm Testi (10 Soru)
            </button>
          </div>
        </div>

        <div className="card-atelier rounded-2xl sm:rounded-3xl p-4 sm:p-10 mland:p-4 space-y-5 sm:space-y-8 mland:space-y-3.5">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="font-mono text-[#F59E0B] font-semibold">{level.numberLabel}</span>
              <span aria-hidden="true" className="text-[#475569]">
                ·
              </span>
              <span>{mode === 'exam' ? 'Bölüm Sonu Testi (%80 Baraj)' : 'Rehberli Pratik'}</span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-4xl mland:text-xl font-semibold text-[#F8F6F1]">
              {level.miyoIntroTitle}
            </h1>
          </div>

          <MiyoCatMascot
            mood="talking"
            speech={level.miyoIntroLines.join(' ')}
            size="lg"
            layout="horizontal"
            accentLabel="Bölüm Açıklaması"
          />

          <div className="divider-hairline" />

          <div className="grid grid-cols-1 mland:grid-cols-2 md:grid-cols-2 gap-4 sm:gap-6 mland:gap-3.5">
            <div className="space-y-1.5 sm:space-y-2">
              <div className="text-xs font-semibold text-[#F59E0B]">
                Bu Bölümde Neye Dikkat Etmeli?
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{level.miyoFocusTip}</p>
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <div className="text-xs font-semibold text-[#CBD5E1]">Kapsanan Kavramlar</div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#94A3B8]">
                {level.topics.map((t, i) => (
                  <React.Fragment key={t}>
                    {i > 0 && (
                      <span aria-hidden="true" className="text-[#475569]">
                        ·
                      </span>
                    )}
                    <span className="text-[#F8F6F1]/90">{t}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row mland:flex-row sm:items-center mland:items-center justify-between gap-3 sm:gap-4 pt-1 sm:pt-2">
            <div className="text-xs text-[#94A3B8]">
              {mode === 'exam'
                ? '10 soruluk sınavda en az 8 doğru yaparak bölümü başarıyla tamamlayabilirsin.'
                : 'Sınırsız pratik yapabilir, istediğin an Bölüm Sonu Testine geçebilirsin.'}
            </div>
            <button
              type="button"
              onClick={onBeginFromIntro}
              className="btn-gold w-full sm:w-auto mland:w-auto min-h-[48px] mland:min-h-[42px] px-7 py-2.5 sm:py-3 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>
                {mode === 'exam'
                  ? 'Testi Başlat'
                  : level.questionKind === 'note_reading'
                    ? 'Okumaya Başla'
                    : 'Dinlemeye Başla'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. ACTIVE QUESTION STAGE
  if (!question) return null;

  const isNoteReading = question.kind === 'note_reading';
  const isConsonanceDissonance = question.kind === 'consonance_dissonance';
  const isMultiNote = question.kind === 'multi_note';
  const isDictation = question.kind === 'dictation';
  const isRhythm = question.kind === 'rhythm';
  const isTimeSignature = question.kind === 'time_signature';
  const targetNoteCount = question.targetNoteCount ?? 2;
  const examTotal = level.examQuestionCount;

  const pianoCorrectNotes =
    feedback && isMultiNote
      ? question.notes.filter((n) => selectedNotes.includes(n))
      : [];
  const pianoMissedNotes =
    feedback && isMultiNote
      ? question.notes.filter((n) => !selectedNotes.includes(n))
      : [];
  const pianoWrongNotes =
    feedback && isMultiNote
      ? selectedNotes.filter((n) => !question.notes.includes(n))
      : [];

  const dictationComplete =
    isDictation &&
    dictationNotes.length === targetNoteCount &&
    dictationNotes.every((n) => n !== null);

  return (
    <div className="space-y-3.5 sm:space-y-6 mland:space-y-2.5">
      {/* Native Quiz Progress & Top Bar */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onBackToMap}
          aria-label="Seviye haritasına dön"
          className="btn-surface min-h-[42px] min-w-[42px] mland:min-h-[36px] mland:min-w-[36px] rounded-full flex items-center justify-center text-[#CBD5E1] hover:text-[#F8F6F1] shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#F8F6F1] truncate">
              {level.numberLabel} · {level.title}
            </span>
            <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
              {mode === 'exam' ? (
                <>
                  <span className="text-[#F59E0B] font-semibold">{questionIndex + 1}</span>/{examTotal}
                </>
              ) : (
                <>
                  <span className="text-[#34D399] font-semibold">{sessionCorrectCount}</span> doğru
                  {liveAnswerStreak > 1 && (
                    <span className="text-[#F59E0B] ml-1.5">· Seri {liveAnswerStreak}</span>
                  )}
                </>
              )}
            </span>
          </div>

          {mode === 'exam' ? (
            <div className="h-2 w-full rounded-full bg-[#090F1E] border border-[#F8F6F1]/8 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FCD34D] transition-all duration-300"
                style={{ width: `${((questionIndex + (feedback ? 1 : 0)) / examTotal) * 100}%` }}
              />
            </div>
          ) : (
            <div className="text-[11px] text-[#94A3B8] truncate">{question.presentationBadge}</div>
          )}
        </div>

        {mode === 'practice' && (
          <button
            type="button"
            onClick={() => onStartMode(level.id, 'exam', false)}
            className="btn-gold-ghost min-h-[40px] mland:min-h-[36px] px-3 py-1.5 sm:py-2 rounded-xl text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Test</span>
          </button>
        )}
      </div>

      {/* Two-Zone Educational Stage (Side-by-side in BOTH mobile landscape & desktop!) */}
      <div className="grid grid-cols-1 mland:grid-cols-12 lg:grid-cols-12 gap-3.5 sm:gap-6 mland:gap-3 items-start">
        {/* Left Zone: Miyo Mascot, Visual Monitor & Audio Playback Controls */}
        <div className="mland:col-span-5 lg:col-span-5 space-y-3.5 sm:space-y-5 mland:space-y-2.5">
          <div className="card-atelier rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 mland:p-3 space-y-3.5 sm:space-y-5 mland:space-y-2.5">
            <MiyoCatMascot
              mood={miyoMood}
              speech={miyoSpeech}
              size="sm"
              layout="horizontal"
            />

            {/* Cadence 4-Step Visual Indicator (Level 5) */}
            {question.kind === 'cadence' && question.progressionLabels && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {question.progressionLabels.map((roman, idx) => {
                  const isActive = activeChordIndex === idx;
                  const showRoman = Boolean(feedback);
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border py-3 text-center transition-all duration-150 ${
                        isActive
                          ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FCD34D] shadow-[0_0_20px_-6px_rgba(245,158,11,0.5)]'
                          : 'card-recessed text-[#94A3B8]'
                      }`}
                    >
                      <div className="text-[10px] font-mono opacity-70">Akor {idx + 1}</div>
                      <div className="font-editorial text-lg font-semibold mt-0.5 text-[#F8F6F1]">
                        {showRoman ? roman : isActive ? '♪' : '•'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Read-Only Staff Monitor (prominent on Note Reading & Consonance/Dissonance) */}
            {!isDictation && !isRhythm && !isTimeSignature && (
              <MusicalStaff
                notes={staffData.notes}
                clef={staffData.clef}
                mode={staffData.staffMode}
                caption={staffData.caption}
                hideNoteLabels={staffData.hideLabels}
                prominent={isNoteReading || isConsonanceDissonance}
              />
            )}

            {/* Audio Playback Controls */}
            <div className="space-y-2 sm:space-y-2.5 mland:space-y-1.5">
              <button
                type="button"
                onClick={() => onPlayQuestion(question, 'default')}
                className="btn-gold w-full min-h-[46px] sm:min-h-[48px] mland:min-h-[40px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl text-sm flex items-center justify-center gap-2"
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>
                  {isPlayingAudio
                    ? 'Çalınıyor...'
                    : isNoteReading
                      ? 'Notayı Dinle'
                      : isTimeSignature
                        ? 'Ölçüyü Dinle'
                        : 'Tekrar Dinle'}
                </span>
                {!isRhythm && (
                  <span className="text-[11px] font-mono opacity-75 hidden sm:inline mland:hidden">
                    (Boşluk)
                  </span>
                )}
              </button>

              {isNoteReading ? null : isRhythm || isTimeSignature ? (
                <button
                  type="button"
                  onClick={() => onPlayQuestion(question, 'slow_melodic')}
                  className="btn-surface w-full min-h-[42px] sm:min-h-[44px] mland:min-h-[36px] px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  <ListMusic className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span>Yavaş Çal (%75 Tempo)</span>
                </button>
              ) : isDictation ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayQuestion(question, 'slow_melodic')}
                    className="btn-surface min-h-[42px] sm:min-h-[44px] mland:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl text-[11.5px] sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0"
                  >
                    <ListMusic className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F59E0B] shrink-0" />
                    <span className="truncate">Yavaş Çal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPlayReferencePitch(question.notes[0])}
                    className="btn-gold-ghost min-h-[42px] sm:min-h-[44px] mland:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl text-[11.5px] sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0"
                  >
                    <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="truncate">İlk Ses: {midiToSolfege(question.notes[0])}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayQuestion(question, 'slow_melodic')}
                    className="btn-surface min-h-[42px] sm:min-h-[44px] mland:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl text-[11.5px] sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0"
                  >
                    <ListMusic className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F59E0B] shrink-0" />
                    <span className="truncate">Yavaş / Melodik</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlayQuestion(question, 'harmonic')}
                    className="btn-surface min-h-[42px] sm:min-h-[44px] mland:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl text-[11.5px] sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap min-w-0"
                  >
                    <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F59E0B] shrink-0" />
                    <span className="truncate">Armonik Çal</span>
                  </button>
                </div>
              )}

              {/* Reference Pitch Buttons for Level 3 Conservatory Dictation */}
              {isMultiNote && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#F8F6F1]/8">
                  <span className="text-[11px] sm:text-xs text-[#94A3B8]">Referans Ses:</span>
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => onPlayReferencePitch(60)}
                      className="btn-surface min-h-[36px] mland:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-mono text-[#CBD5E1]"
                    >
                      Do4 (262 Hz)
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayReferencePitch(69)}
                      className="btn-gold-ghost min-h-[36px] mland:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-mono"
                    >
                      La4 (440 Hz)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Zone: Interactive Answer Deck */}
        <div className="mland:col-span-7 lg:col-span-7 space-y-3.5 sm:space-y-5">
          <div className="card-atelier rounded-2xl sm:rounded-3xl p-3.5 sm:p-7 mland:p-3 space-y-4 sm:space-y-6 mland:space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-lg sm:text-2xl mland:text-base font-semibold text-[#F8F6F1]">
                {question.prompt}
              </h2>
              {isMultiNote && (
                <span className="text-xs font-mono tabular-nums text-[#F59E0B]">
                  {selectedNotes.length} / {targetNoteCount} ses seçildi
                </span>
              )}
            </div>

            {/* Engraved Rhythm Measure Notation for Time-Signature Questions */}
            {isTimeSignature && question.timeSignatureData && (
              <RhythmMeasureNotation
                measure={question.timeSignatureData}
                revealed={Boolean(feedback)}
                isCorrect={feedback?.isCorrect}
                activeNoteIndex={activeMeasureNoteIndex}
              />
            )}

            {/* Multiple Choice Options (Levels 1, 2, 3, 4, 6, 7 & Level 9 Time Signature) */}
            {!isMultiNote && !isDictation && !isRhythm && question.options && (
              <div
                className={`grid gap-2.5 sm:gap-3 mland:gap-2 ${
                  isTimeSignature
                    ? 'grid-cols-3'
                    : 'grid-cols-1 mland:grid-cols-2 sm:grid-cols-2'
                }`}
              >
                {question.options.map((opt) => {
                  const isCorrectOpt = opt.id === question.correctOptionId;
                  const isSelected = feedback?.selectedOptionId === opt.id;

                  let cardClasses = 'btn-answer text-[#F8F6F1]';

                  if (feedback) {
                    if (isCorrectOpt) {
                      cardClasses =
                        'bg-[#10B981]/16 border-[#10B981] text-[#F8F6F1] shadow-[0_8px_20px_-10px_rgba(16,185,129,0.45)]';
                    } else if (isSelected && !feedback.isCorrect) {
                      cardClasses =
                        'bg-[#F43F5E]/16 border-[#F43F5E] text-[#F8F6F1] shadow-[0_8px_20px_-10px_rgba(244,63,94,0.45)]';
                    } else {
                      cardClasses = 'bg-[#0B1221]/60 border-[#F8F6F1]/6 text-[#64748B]';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => onSelectOption(opt.id)}
                      className={`m3-card-press min-h-[54px] sm:min-h-[64px] mland:min-h-[48px] rounded-2xl border px-3 sm:px-4 py-2.5 sm:py-3.5 mland:px-3 mland:py-2 text-left flex items-center justify-between gap-2 sm:gap-3 ${cardClasses}`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        {opt.letter && (
                          <span
                            className={`w-8 h-8 sm:w-9 sm:h-9 mland:w-7 mland:h-7 rounded-xl font-mono text-xs sm:text-sm font-bold flex items-center justify-center shrink-0 border ${
                              feedback && isCorrectOpt
                                ? 'bg-[#10B981]/25 border-[#34D399]/60 text-[#34D399]'
                                : feedback && isSelected && !feedback.isCorrect
                                  ? 'bg-[#F43F5E]/25 border-[#FB7185]/60 text-[#FB7185]'
                                  : 'bg-[#0B1221]/80 border-[#F59E0B]/30 text-[#FCD34D]'
                            }`}
                          >
                            {opt.letter}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-[13.5px] sm:text-[15px] mland:text-xs font-semibold leading-snug">
                            {opt.label}
                          </div>
                          {opt.sublabel && (
                            <div className="text-[11px] sm:text-xs font-mono text-[#94A3B8] mt-0.5 truncate">
                              {opt.sublabel}
                            </div>
                          )}
                        </div>
                      </div>

                      {feedback && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#34D399] shrink-0" />
                      )}
                      {feedback && isSelected && !feedback.isCorrect && (
                        <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#FB7185] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Level 3: Interactive Piano Multi-Note Picker */}
            {isMultiNote && (
              <div className="space-y-4">
                <VirtualPiano
                  startMidi={60}
                  octaves={2}
                  activeNotes={playingNotes}
                  selectedNotes={feedback ? pianoMissedNotes : selectedNotes}
                  correctNotes={pianoCorrectNotes}
                  wrongNotes={pianoWrongNotes}
                  onKeyPress={onTogglePianoNote}
                  disabled={Boolean(feedback)}
                  compact
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs sm:text-sm text-[#CBD5E1]">
                    <span className="text-[#94A3B8] mr-2">Seçimin:</span>
                    {selectedNotes.length > 0 ? (
                      <span className="font-mono font-medium text-[#FCD34D]">
                        {selectedNotes.map((m) => midiToSolfege(m)).join(' · ')}
                      </span>
                    ) : (
                      <span className="text-[#64748B]">Henüz tuş seçilmedi</span>
                    )}
                  </div>

                  {!feedback && (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={selectedNotes.length === 0}
                        onClick={onClearSelectedNotes}
                        className="btn-surface min-h-[44px] px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Temizle</span>
                      </button>

                      <button
                        type="button"
                        disabled={selectedNotes.length !== targetNoteCount}
                        onClick={onSubmitMultiNote}
                        className="btn-gold min-h-[44px] px-5 py-2 rounded-xl text-sm whitespace-nowrap"
                      >
                        Cevabı Kontrol Et
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Level 6: Interactive Clickable Dictation Staff */}
            {isDictation && (
              <div className="space-y-4">
                <InteractiveDictationStaff
                  slotCount={targetNoteCount}
                  placedNotes={dictationNotes}
                  targetNotes={question.notes}
                  evaluated={Boolean(feedback)}
                  playingNotes={playingNotes}
                  onPlaceNote={onPlaceDictationNote}
                  onClearAll={onClearDictationNotes}
                  onPlayUserMelody={onPlayUserDictation}
                />

                {!feedback && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={!dictationComplete}
                      onClick={onSubmitDictation}
                      className="btn-gold min-h-[46px] px-6 py-2.5 rounded-xl text-sm whitespace-nowrap"
                    >
                      Dikteyi Kontrol Et
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Level 7: Rhythm Repetition Tap Stage */}
            {isRhythm && question.rhythm && (
              <RhythmTapStage
                rhythm={question.rhythm}
                evaluated={Boolean(feedback)}
                listeningCountInBeat={rhythmCountInBeat}
                listeningPatternBeat={rhythmPatternBeat}
                onEvaluateRhythm={onEvaluateRhythm}
              />
            )}

            {/* Post-Answer Adaptive Feedback: Bottom Sheet (mobile portrait) / Inline Banner (landscape & desktop) */}
            {feedback && (
              <>
                <div className="h-28 mland:hidden lg:hidden" aria-hidden="true" />
                <div
                  className={`animate-sheet-up fixed bottom-0 left-0 right-0 z-40 max-h-[42dvh] overflow-y-auto mland:static mland:max-h-none mland:overflow-visible lg:static lg:max-h-none lg:overflow-visible rounded-t-[24px] mland:rounded-2xl lg:rounded-2xl border-t mland:border lg:border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] mland:p-3.5 lg:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-[0_-16px_40px_rgba(2,6,23,0.85)] mland:shadow-none lg:shadow-none ${
                    feedback.isCorrect
                      ? 'bg-[#0E2421] mland:bg-[#10B981]/10 lg:bg-[#10B981]/10 border-[#10B981]/45'
                      : 'bg-[#221D14] mland:bg-[#F59E0B]/10 lg:bg-[#F59E0B]/10 border-[#F59E0B]/45'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div
                      className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold ${
                        feedback.isCorrect ? 'text-[#34D399]' : 'text-[#FCD34D]'
                      }`}
                    >
                      {feedback.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <HelpCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{feedback.headline}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#CBD5E1] leading-snug">{feedback.detail}</p>
                  </div>

                  <button
                    type="button"
                    onClick={onNextQuestion}
                    className="btn-gold w-full sm:w-auto min-h-[46px] sm:min-h-[50px] mland:min-h-[42px] px-5 sm:px-6 py-2.5 rounded-2xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <span>
                      {mode === 'exam' && questionIndex + 1 >= examTotal
                        ? 'Sonucu Gör'
                        : 'Sonraki Soru'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
