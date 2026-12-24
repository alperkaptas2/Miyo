import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  EyeOff,
  GraduationCap,
  HelpCircle,
  Layers,
  ListMusic,
  RotateCcw,
  SkipForward,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { InteractiveDictationStaff } from '../components/InteractiveDictationStaff';
import { MiyoCatMascot } from '../components/MiyoCatMascot';
import { MusicalStaff, StaffNoteHighlight } from '../components/MusicalStaff';
import { RhythmMeasureNotation } from '../components/RhythmMeasureNotation';
import { RhythmEvaluationResult, RhythmTapStage } from '../components/RhythmTapStage';
import { TrebleClefIcon } from '../components/TrebleClefIcon';
import { VirtualPiano } from '../components/VirtualPiano';
import {
  getLevelTheoryGuide,
  setShowTheoryGuides,
  useShowTheoryGuides,
} from '../data/abrsmLessonGuides';
import { formatPercent, useLanguage } from '../i18n';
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
  TimeSignatureQuestionData,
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
  questionRetryNonce: number;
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
  onStopAudio: () => void;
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
  onSkipQuestion: () => void;
  onRetryQuestion: () => void;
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
  questionRetryNonce,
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
  onStopAudio,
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
  onSkipQuestion,
  onRetryQuestion,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const showTheoryGuides = useShowTheoryGuides();
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const levelGuide = useMemo(() => getLevelTheoryGuide(level.id, lang), [level.id, lang]);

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

    if (question.kind === 'note_reading') {
      if (question.spelledNote) {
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

      // Clef recognition question (shows the clef cleanly on the 5-line staff without a note)
      return {
        notes: [],
        clef: question.clef ?? 'treble',
        staffMode: 'harmonic',
        caption: feedback ? question.answerTitle : question.presentationBadge,
        hideLabels: true,
      };
    }

    if (question.kind === 'abrsm_theory') {
      if (question.spelledNote) {
        const sn = question.spelledNote;
        return {
          notes: [
            {
              midi: sn.midi,
              state: !feedback ? 'selected' : feedback.isCorrect ? 'correct' : 'target',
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
      return {
        notes: [],
        clef: question.clef ?? 'treble',
        staffMode: 'harmonic',
        caption: feedback ? question.answerTitle : question.presentationBadge,
        hideLabels: true,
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
            ? en
              ? 'Listening · Two notes on the stave'
              : 'Dinleniyor · Dizekteki iki ses'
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
          caption: en
            ? `${selectedNotes.length} / ${question.targetNoteCount} notes selected`
            : `${selectedNotes.length} / ${question.targetNoteCount} ses seçildi`,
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
        caption: feedback.isCorrect
          ? en
            ? 'All notes correct'
            : 'Tüm sesler doğru'
          : en
            ? 'Target notes & your picks'
            : 'Doğru sesler ve seçimlerin',
        hideLabels: false,
      };
    }

    if (question.kind === 'key_signature') {
      return {
        notes: feedback
          ? question.notes.map((midi) => ({
              midi,
              state: playingNotes.includes(midi)
                ? 'playing'
                : feedback.isCorrect
                  ? 'correct'
                  : 'target',
            }))
          : [],
        clef: question.clef ?? 'treble',
        staffMode: 'harmonic',
        caption: feedback ? question.answerTitle : question.presentationBadge,
        hideLabels: !feedback,
      };
    }

    if (question.kind === 'dynamics_articulation' && question.expressivePhrase) {
      const showVisual = Boolean(question.expressivePhrase.visualOnly) || Boolean(feedback);
      return {
        notes: showVisual
          ? question.notes.map((midi) => ({
              midi,
              state: playingNotes.includes(midi)
                ? 'playing'
                : !feedback
                  ? 'selected'
                  : feedback.isCorrect
                    ? 'correct'
                    : 'target',
            }))
          : [],
        clef: question.clef ?? 'treble',
        staffMode: 'melodic',
        caption: feedback
          ? question.answerTitle
          : showVisual
            ? question.presentationBadge
            : isPlayingAudio
              ? en
                ? 'Listening to expression & dynamics...'
                : 'Dinamik ve artikülasyon dinleniyor...'
              : en
                ? 'Revealed on the stave after answering'
                : 'Cevap sonrası dizekte görünür',
        hideLabels: !feedback,
      };
    }

    if (question.kind === 'interval' && question.visualOnly && question.spelledNotes?.length) {
      return {
        notes: question.spelledNotes.map((sn) => ({
          midi: sn.midi,
          state: playingNotes.includes(sn.midi)
            ? 'playing'
            : !feedback
              ? 'selected'
              : feedback.isCorrect
                ? 'correct'
                : 'target',
          diatonicStep: sn.diatonicStep,
          accidental: sn.accidental,
          displayLabel: sn.solfege,
        })),
        clef: question.clef ?? 'treble',
        staffMode: question.defaultPlayback === 'melodic' ? 'melodic' : 'harmonic',
        caption: feedback ? question.answerTitle : question.presentationBadge,
        hideLabels: !feedback,
      };
    }

    if (!feedback) {
      return {
        notes: [],
        clef: question.clef ?? 'treble',
        staffMode:
          question.defaultPlayback === 'melodic' || question.kind === 'scale'
            ? 'melodic'
            : 'harmonic',
        caption: isPlayingAudio
          ? en
            ? 'Playing...'
            : 'Dinleniyor...'
          : en
            ? 'Revealed on the stave after answering'
            : 'Cevap sonrası dizekte görünür',
        hideLabels: true,
      };
    }

    if (question.spelledNotes && question.spelledNotes.length > 0) {
      return {
        notes: question.spelledNotes.map((sn) => ({
          midi: sn.midi,
          state: playingNotes.includes(sn.midi)
            ? 'playing'
            : feedback.isCorrect
              ? 'correct'
              : 'target',
          diatonicStep: sn.diatonicStep,
          accidental: sn.accidental,
          displayLabel: sn.solfege,
        })),
        clef: question.clef ?? 'treble',
        staffMode:
          question.defaultPlayback === 'melodic' || question.kind === 'scale'
            ? 'melodic'
            : 'harmonic',
        caption: question.answerTitle,
        hideLabels: false,
      };
    }

    const revealNotes =
      (question.kind === 'cadence' || question.kind === 'progression') && question.progression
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
      clef: question.clef ?? 'treble',
      staffMode:
        question.defaultPlayback === 'melodic' || question.kind === 'scale'
          ? 'melodic'
          : 'harmonic',
      caption: question.answerTitle,
      hideLabels: false,
    };
  }, [en, feedback, isPlayingAudio, playingNotes, question, selectedNotes]);

  const revealedRhythmMeasure = useMemo((): TimeSignatureQuestionData | null => {
    if (!question || question.kind !== 'rhythm' || !question.rhythm) {
      return null;
    }
    const r = question.rhythm;
    const groups = r.notationGroups;
    if (!groups) return null;
    return {
      id: r.id,
      timeSignature: r.timeSignature,
      beatsPerMeasure: r.beatsPerMeasure as 2 | 3 | 4,
      difficulty: 'medium',
      difficultyLabel: en ? 'Medium' : 'Orta',
      bpm: r.bpm,
      groups,
      formulaText: en ? `Pattern: ${r.syllableGuide}` : `Tartım: ${r.syllableGuide}`,
      mathProof: `${r.timeSignature} · ${r.bpm} BPM`,
      tip: r.characterTip,
    };
  }, [en, question]);

  // 1. EXAM RESULT SUMMARY VIEW
  if (examSummary) {
    const nextLevelId = examSummary.newlyUnlockedLevel;
    return (
      <div className="flex-1 min-h-0 max-w-3xl w-full mx-auto flex flex-col gap-3 overflow-hidden">
        <button
          type="button"
          onClick={onBackToMap}
          className="shrink-0 min-h-[36px] inline-flex items-center gap-2 text-xs sm:text-sm text-[#94A3B8] hover:text-[#F8F6F1] transition-colors self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{en ? 'Back to Level Map' : 'Seviye Haritasına Dön'}</span>
        </button>

        <div className="flex-1 min-h-0 card-atelier rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-7 flex flex-col gap-4 sm:gap-5 overflow-y-auto">
          <MiyoCatMascot
            mood={examSummary.passed ? 'happy' : 'hint'}
            speech={miyoSpeech}
            size="md"
            layout="horizontal"
            accentLabel={
              examSummary.passed
                ? en
                  ? 'Exam Passed'
                  : 'Sınav Başarılı'
                : en
                  ? 'Keep Going'
                  : 'Tekrar Deneyelim'
            }
          />

          <div className="divider-hairline shrink-0" />

          <div className="shrink-0 text-center space-y-1.5 py-1">
            <div className="text-xs sm:text-sm text-[#94A3B8]">
              {level.numberLabel} · {level.title} · {en ? 'Level Exam' : 'Bölüm Sonu Testi'}
            </div>
            <div className="font-mono tabular-nums text-4xl sm:text-5xl font-semibold text-[#F8F6F1] leading-none">
              {examSummary.score}
              <span className="text-xl sm:text-2xl text-[#64748B]"> / {examSummary.total}</span>
            </div>
            <div
              className={`inline-flex items-center justify-center flex-wrap gap-1.5 text-xs sm:text-sm font-semibold pt-1 ${
                examSummary.passed ? 'text-[#34D399]' : 'text-[#F2DCAC]'
              }`}
            >
              {examSummary.passed ? (
                <>
                  <Award className="w-4 h-4 shrink-0" />
                  <span>
                    {en
                      ? `${formatPercent(examSummary.percentage, lang)} Score — Passing Threshold (${formatPercent(80, lang)}) Met`
                      : `${formatPercent(examSummary.percentage, lang)} Başarı — Baraj (${formatPercent(80, lang)}) Geçildi`}
                  </span>
                </>
              ) : (
                <>
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {en
                      ? `${formatPercent(examSummary.percentage, lang)} Score — ${formatPercent(80, lang)} (${Math.ceil(examSummary.total * level.examPassThreshold)}/${examSummary.total}) needed to pass`
                      : `${formatPercent(examSummary.percentage, lang)} Başarı — Geçmek için ${formatPercent(80, lang)} (${Math.ceil(examSummary.total * level.examPassThreshold)}/${examSummary.total}) gerekli`}
                  </span>
                </>
              )}
            </div>
          </div>

          {nextLevelId && (
            <div className="card-atelier-active rounded-2xl p-3.5 sm:p-4 text-center space-y-1 shrink-0">
              <div className="inline-flex items-center justify-center gap-1.5 text-xs text-[#E2C07D] font-semibold">
                <TrebleClefIcon className="w-3.5 h-3.5 text-[#F2DCAC]" />
                <span>{en ? 'New Level Unlocked' : 'Yeni Kademe Açıldı'}</span>
              </div>
              <div className="font-editorial text-base sm:text-xl text-[#F8F6F1]">
                {en
                  ? `Level ${String(nextLevelId).padStart(2, '0')} is now unlocked!`
                  : `Seviye ${String(nextLevelId).padStart(2, '0')} artık erişime açık!`}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0 mt-auto pt-2">
            {nextLevelId ? (
              <button
                type="button"
                onClick={() => onStartMode(nextLevelId, 'practice', false)}
                className="btn-gold min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>
                  {en
                    ? `Go to Level ${String(nextLevelId).padStart(2, '0')}`
                    : `Seviye ${String(nextLevelId).padStart(2, '0')}’e Geç`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartMode(level.id, 'exam', true)}
                className="btn-gold min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{en ? 'Retake Exam' : 'Testi Tekrar Çöz'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onStartMode(level.id, 'practice', true)}
              className="btn-surface min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm whitespace-nowrap"
            >
              {en ? 'Practice This Level' : 'Bu Seviyede Pratik Yap'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. MIYO LEVEL INTRODUCTION & PRE-LESSON THEORY GUIDE VIEW
  if (showLevelIntro) {
    return (
      <div className="flex-1 min-h-0 max-w-4xl w-full mx-auto flex flex-col gap-3 overflow-hidden">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToMap}
            className="min-h-[36px] inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#94A3B8] hover:text-[#F8F6F1] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{en ? 'Level Map' : 'Seviye Haritası'}</span>
          </button>

          <div className="segment-rail flex items-center gap-1 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => onStartMode(level.id, 'practice', false)}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                mode === 'practice'
                  ? 'btn-gold !shadow-none'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              {en ? 'Practice Mode' : 'Pratik Modu'}
            </button>
            <button
              type="button"
              onClick={() => onStartMode(level.id, 'exam', false)}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                mode === 'exam'
                  ? 'btn-gold !shadow-none'
                  : 'text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              {en ? `Level Exam (${level.examQuestionCount} Qs)` : `Bölüm Testi (${level.examQuestionCount} Soru)`}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 card-atelier rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-7 flex flex-col gap-4 sm:gap-5 overflow-y-auto">
          <div className="flex flex-wrap items-start justify-between gap-3 shrink-0">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <span className="px-2 py-0.5 rounded-md bg-[#E2C07D]/16 border border-[#E2C07D]/35 font-mono text-[#F2DCAC] font-semibold">
                  {en ? `Grade ${level.abrsmGrade}` : `${level.abrsmGrade}. Kademe`}
                </span>
                <span className="font-mono text-[#E2C07D] font-semibold">{level.numberLabel}</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>
                  {mode === 'exam'
                    ? en
                      ? `Level Exam (${formatPercent(80, lang)} to Pass)`
                      : `Bölüm Sonu Testi (${formatPercent(80, lang)} Baraj)`
                    : en
                      ? 'Guided Practice'
                      : 'Rehberli Pratik'}
                </span>
              </div>
              <h1 className="font-editorial text-xl sm:text-2xl md:text-3xl font-semibold text-[#F8F6F1] leading-snug">
                {levelGuide.title}
              </h1>
              <p className="text-xs text-[#94A3B8]">{levelGuide.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowTheoryGuides(false);
                onBeginFromIntro();
              }}
              className="btn-surface min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] sm:text-xs text-[#CBD5E1] hover:text-[#F8F6F1] hover:border-[#E2C07D]/40 inline-flex items-center gap-1.5 shrink-0"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#E2C07D]" />
              <span>
                {en
                  ? 'I know this — Hide future guides'
                  : 'Konuyu biliyorum — Anlatımları kapat'}
              </span>
            </button>
          </div>

          {/* Concise ABRSM Pre-Topic Mini-Lesson Cards */}
          <div className="shrink-0 grid grid-cols-1 md:grid-cols-2 gap-3">
            {levelGuide.cards.map((card, idx) => (
              <div
                key={card.heading}
                className={`rounded-2xl bg-[#0A0F1A]/80 border border-white/10 p-3.5 sm:p-4 space-y-2 ${
                  levelGuide.cards.length === 1 || (levelGuide.cards.length === 3 && idx === 2)
                    ? 'md:col-span-2'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-sm font-semibold text-[#F2DCAC]">
                    {card.heading}
                  </h2>
                  {card.symbol && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#E2C07D]/12 border border-[#E2C07D]/25 text-[#E2C07D] shrink-0">
                      {card.symbol}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
                  {card.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <span className="text-[#E2C07D] mt-0.5 shrink-0">•</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="shrink-0 rounded-xl bg-[#E2C07D]/10 border border-[#E2C07D]/30 px-3.5 py-2.5 text-xs sm:text-sm text-[#F2DCAC] leading-relaxed">
            {levelGuide.quickRule}
          </div>

          <MiyoCatMascot
            mood="talking"
            speech={level.miyoIntroLines.join(' ')}
            size="sm"
            layout="horizontal"
            accentLabel={en ? 'Miyo’s Coach Note' : 'Miyo’nun Notu'}
            compact
          />

          <div className="shrink-0 mt-auto pt-3 border-t border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2.5 text-xs text-[#CBD5E1] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showTheoryGuides}
                onChange={(e) => setShowTheoryGuides(e.target.checked)}
                className="w-4 h-4 rounded accent-[#E2C07D]"
              />
              <span>
                {en
                  ? 'Show short theory guides before lessons (can be turned off anytime)'
                  : 'Ders öncesi kısa konu anlatımlarını göster (istediğin zaman kapatabilirsin)'}
              </span>
            </label>
            <button
              type="button"
              onClick={onBeginFromIntro}
              className="btn-gold w-full sm:w-auto min-h-[44px] sm:min-h-[48px] px-6 py-2.5 rounded-xl text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>
                {mode === 'exam'
                  ? en
                    ? 'Start Exam'
                    : 'Testi Başlat'
                  : en
                    ? 'Start Questions'
                    : 'Sorulara Başla'}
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
  const isKeySignature = question.kind === 'key_signature';
  const isScale = question.kind === 'scale';
  const isDynamics = question.kind === 'dynamics_articulation';
  const isAbrsmTheory = question.kind === 'abrsm_theory';
  const isVisualInterval = question.kind === 'interval' && Boolean(question.visualOnly);
  const isVisualExpression = isDynamics && Boolean(question.expressivePhrase?.visualOnly);
  const isClefRecognition = isNoteReading && Boolean(question.hideClefLabel);
  const canSkipQuestion =
    (isNoteReading || isKeySignature || isVisualExpression || isVisualInterval || isAbrsmTheory) &&
    mode === 'practice' &&
    !feedback;
  const isConsonanceDissonance = question.kind === 'consonance_dissonance';
  const isMultiNote = question.kind === 'multi_note';
  const isDictation = question.kind === 'dictation';
  const isRhythm = question.kind === 'rhythm';
  const isTimeSignature = question.kind === 'time_signature';
  const canRetryQuestion = (isRhythm || isTimeSignature) && mode === 'practice' && Boolean(feedback);
  const targetNoteCount = question.targetNoteCount ?? 2;
  const examTotal = level.examQuestionCount;
  const hasLongOptionText = Boolean(
    isAbrsmTheory && question.options?.some((o) => o.label.length > 26)
  );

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
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-3 overflow-hidden">
      {/* Compact Quiz Progress Top Bar (shrink-0) */}
      <div className="shrink-0 flex items-center gap-2">
        <button
          type="button"
          onClick={onBackToMap}
          aria-label={en ? 'Back to level map' : 'Seviye haritasına dön'}
          className="btn-surface min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-[#CBD5E1] hover:text-[#F8F6F1] shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-semibold text-[#F8F6F1] truncate">
              {level.numberLabel} · {level.title}
            </span>
            <span className="font-mono tabular-nums text-[#CBD5E1] shrink-0">
              {mode === 'exam' ? (
                <>
                  <span className="text-[#E2C07D] font-semibold">{questionIndex + 1}</span>/{examTotal}
                </>
              ) : (
                <>
                  <span className="text-[#34D399] font-semibold">{sessionCorrectCount}</span>{' '}
                  {en ? 'correct' : 'doğru'}
                  {liveAnswerStreak > 1 && (
                    <span className="text-[#E2C07D] ml-1">
                      · {en ? `Streak ${liveAnswerStreak}` : `Seri ${liveAnswerStreak}`}
                    </span>
                  )}
                </>
              )}
            </span>
          </div>

          {mode === 'exam' ? (
            <div className="h-1.5 w-full rounded-full bg-[#070B13] border border-white/8 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#A68342] via-[#E2C07D] to-[#F2DCAC] transition-all duration-300"
                style={{ width: `${((questionIndex + (feedback ? 1 : 0)) / examTotal) * 100}%` }}
              />
            </div>
          ) : (
            <div className="text-[11px] sm:text-xs text-[#94A3B8] truncate">
              {question.presentationBadge}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setGuideModalOpen(true)}
          aria-label={en ? 'Open short theory guide' : 'Kısa konu özetini aç'}
          className="btn-surface min-h-[34px] px-2.5 py-1 rounded-xl text-xs text-[#CBD5E1] hover:text-[#F2DCAC] hover:border-[#E2C07D]/35 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#E2C07D]" />
          <span className="hidden sm:inline">{en ? 'Guide' : 'Özet'}</span>
        </button>

        {mode === 'practice' && (
          <button
            type="button"
            onClick={() => onStartMode(level.id, 'exam', true)}
            className="btn-gold-ghost min-h-[34px] px-2.5 py-1 rounded-xl text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{en ? 'Exam' : 'Test'}</span>
          </button>
        )}
      </div>

      {/* Main Responsive Stage: Portrait = Scroll-Safe Flex Stack | Landscape = 2-Column Side-by-Side */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 sm:gap-4 pb-2 landscape:overflow-hidden landscape:grid landscape:grid-cols-2 landscape:items-stretch landscape:pb-0">
        {/* Question / Visual Monitor / Audio Playback Zone */}
        <div className="shrink-0 flex flex-col landscape:shrink landscape:min-h-0 landscape:h-full">
          <div className="card-atelier rounded-2xl p-3 sm:p-4 flex flex-col gap-3 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto">
            <MiyoCatMascot
              mood={miyoMood}
              speech={miyoSpeech}
              size="sm"
              layout="horizontal"
              compact
            />

            {/* Cadence & Harmonic Progression 4-Step Visual Indicator */}
            {(question.kind === 'cadence' || question.kind === 'progression') &&
              question.progressionLabels && (
                <div className="grid grid-cols-4 gap-1.5 shrink-0">
                  {question.progressionLabels.map((roman, idx) => {
                    const isActive = activeChordIndex === idx;
                    const showRoman = Boolean(feedback);
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border py-[clamp(0.3rem,1vh,0.65rem)] text-center transition-all duration-150 ${
                          isActive
                            ? 'bg-[#E2C07D]/16 border-[#E2C07D] text-[#F2DCAC] shadow-[0_0_16px_-6px_rgba(226,192,125,0.45)]'
                            : 'card-recessed text-[#94A3B8]'
                        }`}
                      >
                        <div className="text-[10px] font-mono opacity-70">
                          {en ? `Chord ${idx + 1}` : `Akor ${idx + 1}`}
                        </div>
                        <div className="font-editorial text-[clamp(0.85rem,2vh,1.1rem)] font-semibold text-[#F8F6F1]">
                          {showRoman ? roman : isActive ? '♪' : '•'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            {/* ABRSM Theory Card (Grade 1–5 Sample Paper Style) */}
            {isAbrsmTheory && (
              <div className="rounded-2xl bg-[#0A0F1A]/90 border border-[#E2C07D]/28 p-3.5 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#E2C07D]/16 border border-[#E2C07D]/35 text-[#F2DCAC]">
                    {en
                      ? `Grade ${question.abrsmGrade ?? level.abrsmGrade}`
                      : `${question.abrsmGrade ?? level.abrsmGrade}. Kademe`}
                  </span>
                  <span className="text-[11px] font-mono text-[#94A3B8] truncate">
                    {question.abrsmSection ?? question.presentationBadge}
                  </span>
                </div>

                {question.visualBadgeSymbol && (
                  <div className="rounded-xl bg-[#111827]/90 border border-white/8 py-3 px-4 text-center font-editorial text-xl sm:text-2xl font-semibold text-[#F2DCAC] tracking-wide">
                    {question.visualBadgeSymbol}
                  </div>
                )}

                {question.statementText && (
                  <p className="rounded-xl bg-[#111827]/75 border border-white/8 p-3 text-sm sm:text-base font-medium text-[#F8F6F1] leading-relaxed">
                    {question.statementText}
                  </p>
                )}
              </div>
            )}

            {/* Read-Only Pitch Staff Monitor */}
            {!isDictation &&
              !isRhythm &&
              !isTimeSignature &&
              (!isAbrsmTheory || Boolean(question.spelledNote) || Boolean(question.keySignature)) && (
                <MusicalStaff
                  notes={staffData.notes}
                  clef={staffData.clef}
                  hideClefLabel={Boolean(question.hideClefLabel) && !feedback}
                  keySignature={question.keySignature}
                  expressionMark={
                    isDynamics && question.expressivePhrase && (isVisualExpression || feedback)
                      ? {
                          id: question.expressivePhrase.markingId,
                          symbol: question.expressivePhrase.symbol,
                        }
                      : undefined
                  }
                  emptyHint={
                    isClefRecognition
                      ? en
                        ? 'Identify the clef on the stave'
                        : 'Dizekteki anahtarı seç'
                      : isKeySignature
                        ? en
                          ? 'Read the key signature'
                          : 'Donanıma bakıp tonu seç'
                        : undefined
                  }
                  mode={staffData.staffMode}
                  caption={staffData.caption}
                  hideNoteLabels={staffData.hideLabels}
                  prominent={
                    isNoteReading ||
                    isConsonanceDissonance ||
                    isKeySignature ||
                    isVisualExpression ||
                    isVisualInterval ||
                    isAbrsmTheory
                  }
                />
              )}

            {/* Engraved Measure Staff in Top Section for Time-Signature (always) & Rhythm Repetition (revealed on right/wrong answer) */}
            {isTimeSignature && question.timeSignatureData && (
              <RhythmMeasureNotation
                measure={question.timeSignatureData}
                revealed={Boolean(feedback)}
                isCorrect={feedback?.isCorrect}
                activeNoteIndex={activeMeasureNoteIndex}
                headerTitle={
                  feedback
                    ? en
                      ? 'Correct Answer Stave'
                      : 'Doğru Cevap Dizeği'
                    : en
                      ? 'Bar Reading'
                      : 'Ölçü Okuma'
                }
              />
            )}

            {isRhythm && feedback && revealedRhythmMeasure && question.rhythm && (
              <RhythmMeasureNotation
                measure={revealedRhythmMeasure}
                revealed={true}
                isCorrect={feedback.isCorrect}
                activeNoteIndex={activeMeasureNoteIndex}
                headerTitle={en ? 'Correct Answer Stave' : 'Doğru Cevap Dizeği'}
                headerBadge={question.rhythm.name}
                headerRightText={`${question.rhythm.timeSignature} · ${question.rhythm.bpm} BPM`}
                footerText={
                  en
                    ? `Pattern: ${question.rhythm.syllableGuide}`
                    : `Tartım: ${question.rhythm.syllableGuide}`
                }
              />
            )}

            {/* Audio Playback & Practice-Only Skip Controls */}
            {(!isAbrsmTheory || question.notes.length > 0 || canSkipQuestion) && (
              <div className="shrink-0 landscape:mt-auto space-y-1.5">
                <div
                  className={
                    canSkipQuestion && (!isAbrsmTheory || question.notes.length > 0)
                      ? 'grid grid-cols-2 gap-1.5'
                      : ''
                  }
                >
                  {(!isAbrsmTheory || question.notes.length > 0) && (
                    <button
                      type="button"
                      onClick={() => onPlayQuestion(question, 'default')}
                      className="btn-gold w-full min-h-[clamp(2.25rem,5vh,2.75rem)] px-3 py-1.5 rounded-xl text-[clamp(0.76rem,1.75vh,0.9rem)] flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {isPlayingAudio
                          ? en
                            ? 'Playing...'
                            : 'Çalınıyor...'
                          : isClefRecognition
                            ? en
                              ? 'Reference Pitch'
                              : 'Referans Sesi'
                            : isKeySignature
                              ? en
                                ? 'Play Tonic'
                                : 'Tonik Dinle'
                              : isNoteReading
                                ? en
                                  ? 'Play Note'
                                  : 'Notayı Dinle'
                                : isTimeSignature
                                  ? en
                                    ? 'Play Bar'
                                    : 'Ölçüyü Dinle'
                                  : isVisualExpression || isVisualInterval || isAbrsmTheory
                                    ? en
                                      ? 'Hear Example'
                                      : 'Örneği Dinle'
                                    : en
                                      ? 'Play Again'
                                      : 'Tekrar Dinle'}
                      </span>
                      {!isRhythm && !canSkipQuestion && (
                        <span className="text-[11px] font-mono opacity-75 hidden sm:inline landscape:hidden">
                          {en ? '(Space)' : '(Boşluk)'}
                        </span>
                      )}
                    </button>
                  )}

                  {canSkipQuestion && (
                    <button
                      type="button"
                      onClick={onSkipQuestion}
                      className="btn-surface w-full min-h-[clamp(2.25rem,5vh,2.75rem)] px-3 py-1.5 rounded-xl text-[clamp(0.76rem,1.75vh,0.88rem)] text-[#CBD5E1] hover:text-[#F8F6F1] hover:border-[#E2C07D]/40 flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <SkipForward className="w-4 h-4 text-[#E2C07D] shrink-0" />
                      <span className="truncate">{en ? 'Skip Question' : 'Bu Soruyu Atla'}</span>
                    </button>
                  )}
                </div>

                {isNoteReading || isKeySignature || isDynamics || isVisualInterval || isAbrsmTheory ? null : isRhythm ||
                  isTimeSignature ||
                  isScale ? (
                <button
                  type="button"
                  onClick={() => onPlayQuestion(question, 'slow_melodic')}
                  className="btn-surface w-full min-h-[clamp(2rem,4.4vh,2.45rem)] px-3 py-1 rounded-xl text-[clamp(0.72rem,1.65vh,0.82rem)] flex items-center justify-center gap-1.5"
                >
                  <ListMusic className="w-3.5 h-3.5 text-[#E2C07D] shrink-0" />
                  <span>
                    {isScale
                      ? en
                        ? 'Play Slow'
                        : 'Yavaş Dinle'
                      : en
                        ? `Play Slow (${formatPercent(75, lang)} Tempo)`
                        : `Yavaş Çal (${formatPercent(75, lang)} Tempo)`}
                  </span>
                </button>
              ) : isDictation ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPlayQuestion(question, 'slow_melodic')}
                    className="btn-surface min-h-[clamp(2rem,4.4vh,2.45rem)] px-2 py-1 rounded-xl text-[clamp(0.7rem,1.6vh,0.8rem)] flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                  >
                    <ListMusic className="w-3.5 h-3.5 text-[#E2C07D] shrink-0" />
                    <span className="truncate">{en ? 'Play Slow' : 'Yavaş Çal'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPlayReferencePitch(question.notes[0])}
                    className="btn-gold-ghost min-h-[clamp(2rem,4.4vh,2.45rem)] px-2 py-1 rounded-xl text-[clamp(0.7rem,1.6vh,0.8rem)] flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {en ? 'First Note:' : 'İlk Ses:'} {midiToSolfege(question.notes[0], true, lang)}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPlayQuestion(question, 'slow_melodic')}
                    className="btn-surface min-h-[clamp(2rem,4.4vh,2.45rem)] px-2 py-1 rounded-xl text-[clamp(0.7rem,1.6vh,0.8rem)] flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                  >
                    <ListMusic className="w-3.5 h-3.5 text-[#E2C07D] shrink-0" />
                    <span className="truncate">{en ? 'Slow / Melodic' : 'Yavaş / Melodik'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlayQuestion(question, 'harmonic')}
                    className="btn-surface min-h-[clamp(2rem,4.4vh,2.45rem)] px-2 py-1 rounded-xl text-[clamp(0.7rem,1.6vh,0.8rem)] flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#E2C07D] shrink-0" />
                    <span className="truncate">{en ? 'Play Harmonic' : 'Armonik Çal'}</span>
                  </button>
                </div>
              )}

                {isMultiNote && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[#F8F6F1]/8">
                    <span className="text-[11px] text-[#94A3B8]">
                      {en ? 'Reference:' : 'Referans:'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPlayReferencePitch(60)}
                        className="btn-surface min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-mono text-[#CBD5E1]"
                      >
                        {en ? 'C4' : 'Do4'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayReferencePitch(69)}
                        className="btn-gold-ghost min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-mono"
                      >
                        {en ? 'A4 (440)' : 'La4 (440)'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Interactive Answer Deck Zone */}
        <div className="shrink-0 flex flex-col landscape:shrink landscape:min-h-0 landscape:h-full">
          <div className="card-atelier rounded-2xl p-3 sm:p-4 flex flex-col gap-3 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto">
            <div className="shrink-0 flex items-center justify-between gap-2">
              <h2 className="font-editorial text-base sm:text-lg md:text-xl font-semibold text-[#F8F6F1] leading-snug">
                {question.prompt}
              </h2>
              {isMultiNote && (
                <span className="text-xs font-mono tabular-nums text-[#E2C07D] shrink-0">
                  {selectedNotes.length}/{targetNoteCount}
                </span>
              )}
            </div>

            {/* Compact Multiple Choice Options Grid */}
            {!isMultiNote && !isDictation && !isRhythm && question.options && (
              <div
                className={`shrink-0 grid gap-2 sm:gap-2.5 landscape:my-auto ${
                  isTimeSignature
                    ? 'grid-cols-3'
                    : hasLongOptionText
                      ? 'grid-cols-1'
                      : 'grid-cols-2'
                }`}
              >
                {question.options.map((opt) => {
                  const isCorrectOpt = opt.id === question.correctOptionId;
                  const isSelected = feedback?.selectedOptionId === opt.id;

                  let cardClasses = 'btn-answer text-[#F8F6F1]';

                  if (feedback) {
                    if (isCorrectOpt) {
                      cardClasses = feedback.isCorrect
                        ? 'bg-[#10B981]/16 border-[#10B981] text-[#F8F6F1] shadow-[0_6px_16px_-8px_rgba(16,185,129,0.45)]'
                        : 'bg-[#E2C07D]/16 border-[#E2C07D] text-[#F8F6F1] ring-2 ring-[#E2C07D]/70 shadow-[0_0_24px_-4px_rgba(226,192,125,0.52)] transition-all duration-300';
                    } else if (isSelected && !feedback.isCorrect) {
                      cardClasses =
                        'bg-[#F43F5E]/16 border-[#F43F5E] text-[#F8F6F1] shadow-[0_6px_16px_-8px_rgba(244,63,94,0.45)]';
                    } else {
                      cardClasses = 'bg-[#090D16]/60 border-white/6 text-[#64748B]';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => onSelectOption(opt.id)}
                      className={`m3-card-press min-h-[clamp(2.75rem,6.4vh,3.75rem)] rounded-xl sm:rounded-2xl border px-2.5 sm:px-3 py-[clamp(0.4rem,1vh,0.7rem)] text-left flex items-center justify-between gap-1.5 sm:gap-2.5 ${cardClasses}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {opt.letter && (
                          <span
                            className={`w-[clamp(1.55rem,3.6vh,2.05rem)] h-[clamp(1.55rem,3.6vh,2.05rem)] rounded-lg font-mono text-[clamp(0.7rem,1.6vh,0.82rem)] font-bold flex items-center justify-center shrink-0 border ${
                              feedback && isCorrectOpt
                                ? 'bg-[#10B981]/25 border-[#34D399]/60 text-[#34D399]'
                                : feedback && isSelected && !feedback.isCorrect
                                  ? 'bg-[#F43F5E]/25 border-[#FB7185]/60 text-[#FB7185]'
                                  : 'bg-[#0A0F1A]/85 border-[#E2C07D]/32 text-[#F2DCAC]'
                            }`}
                          >
                            {opt.letter}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-[clamp(0.76rem,1.75vh,0.92rem)] font-semibold leading-snug ${
                              isAbrsmTheory ? 'whitespace-normal' : 'truncate'
                            }`}
                          >
                            {opt.label}
                          </div>
                          {opt.sublabel && (
                            <div
                              className={`text-[clamp(0.625rem,1.35vh,0.72rem)] font-mono text-[#94A3B8] mt-0.5 ${
                                isAbrsmTheory ? 'whitespace-normal' : 'truncate'
                              }`}
                            >
                              {opt.sublabel}
                            </div>
                          )}
                        </div>
                      </div>

                      {feedback && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
                      )}
                      {feedback && isSelected && !feedback.isCorrect && (
                        <HelpCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Multi-Note Interactive Piano Picker */}
            {isMultiNote && (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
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

                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[clamp(0.7rem,1.55vh,0.82rem)] text-[#CBD5E1] truncate">
                    <span className="text-[#94A3B8] mr-1.5">
                      {en ? 'Selected:' : 'Seçim:'}
                    </span>
                    {selectedNotes.length > 0 ? (
                      <span className="font-mono font-medium text-[#F2DCAC]">
                        {selectedNotes.map((m) => midiToSolfege(m, true, lang)).join(' · ')}
                      </span>
                    ) : (
                      <span className="text-[#64748B]">
                        {en ? 'Pick keys' : 'Tuş seçin'}
                      </span>
                    )}
                  </div>

                  {!feedback && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={selectedNotes.length === 0}
                        onClick={onClearSelectedNotes}
                        className="btn-surface min-h-[36px] px-3 py-1 rounded-xl text-xs inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{en ? 'Clear' : 'Temizle'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={selectedNotes.length !== targetNoteCount}
                        onClick={onSubmitMultiNote}
                        className="btn-gold min-h-[36px] px-4 py-1 rounded-xl text-xs sm:text-sm whitespace-nowrap"
                      >
                        {en ? 'Check Answer' : 'Kontrol Et'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Interactive Clickable Dictation Staff */}
            {isDictation && (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
                <InteractiveDictationStaff
                  clef={question.clef === 'bass' ? 'bass' : 'treble'}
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
                  <div className="shrink-0 flex justify-end">
                    <button
                      type="button"
                      disabled={!dictationComplete}
                      onClick={onSubmitDictation}
                      className="btn-gold min-h-[38px] px-5 py-1.5 rounded-xl text-xs sm:text-sm whitespace-nowrap"
                    >
                      {en ? 'Check Dictation' : 'Dikteyi Kontrol Et'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Rhythm Repetition Tap Stage */}
            {isRhythm && question.rhythm && (
              <div className="flex-1 min-h-0 flex flex-col justify-center">
                <RhythmTapStage
                  key={`${question.id}-${questionRetryNonce}`}
                  rhythm={question.rhythm}
                  evaluated={Boolean(feedback)}
                  listeningCountInBeat={rhythmCountInBeat}
                  listeningPatternBeat={rhythmPatternBeat}
                  onBeforeStartRecording={onStopAudio}
                  onEvaluateRhythm={onEvaluateRhythm}
                />
              </div>
            )}

            {/* Compact Post-Answer Feedback Banner */}
            {feedback && (
              <div
                className={`shrink-0 landscape:mt-auto rounded-xl border px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                  feedback.isCorrect
                    ? 'bg-[#10B981]/12 border-[#10B981]/45'
                    : 'bg-[#E2C07D]/12 border-[#E2C07D]/42'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold ${
                      feedback.isCorrect ? 'text-[#34D399]' : 'text-[#F2DCAC]'
                    }`}
                  >
                    {feedback.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <HelpCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{feedback.headline}</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {feedback.detail}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canRetryQuestion && (
                    <button
                      type="button"
                      onClick={onRetryQuestion}
                      className="btn-surface min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-[clamp(0.7rem,1.6vh,0.82rem)] text-[#F8F6F1] hover:border-[#E2C07D]/45 inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#E2C07D]" />
                      <span>{en ? 'Try Again' : 'Tekrar Dene'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onNextQuestion}
                    className="btn-gold min-h-[38px] px-3 sm:px-4 py-1.5 rounded-xl text-[clamp(0.72rem,1.65vh,0.85rem)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>
                      {mode === 'exam' && questionIndex + 1 >= examTotal
                        ? en
                          ? 'See Results'
                          : 'Sonucu Gör'
                        : en
                          ? 'Next'
                          : 'Sonraki'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* On-Demand Short Theory Guide Modal (Accessible Anytime Mid-Session) */}
      {guideModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#04060B]/80 backdrop-blur-sm sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setGuideModalOpen(false)}
          >
            <div
              className="animate-sheet-up w-full sm:max-w-2xl max-h-[86dvh] overflow-y-auto bg-[#111622]/96 border-t sm:border border-white/12 rounded-t-[26px] sm:rounded-[26px] p-5 sm:p-6 space-y-4 shadow-[0_-18px_48px_rgba(2,4,10,0.92)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-mono text-[#E2C07D] font-semibold">
                    {en ? `Grade ${level.abrsmGrade}` : `${level.abrsmGrade}. Kademe`} · {level.numberLabel}
                  </div>
                  <h3 className="font-editorial text-lg sm:text-xl font-semibold text-[#F8F6F1] mt-0.5">
                    {levelGuide.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideModalOpen(false)}
                  aria-label={en ? 'Close' : 'Kapat'}
                  className="min-h-[38px] min-w-[38px] rounded-full bg-[#181F2E] border border-white/10 text-[#CBD5E1] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {levelGuide.cards.map((card) => (
                  <div
                    key={card.heading}
                    className="rounded-2xl bg-[#0A0F1A]/85 border border-white/10 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs sm:text-sm font-semibold text-[#F2DCAC]">
                        {card.heading}
                      </div>
                      {card.symbol && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#E2C07D]/12 border border-[#E2C07D]/25 text-[#E2C07D]">
                          {card.symbol}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-1 text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
                      {card.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <span className="text-[#E2C07D] mt-0.5 shrink-0">•</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-[#E2C07D]/10 border border-[#E2C07D]/30 px-3.5 py-2.5 text-xs text-[#F2DCAC]">
                {levelGuide.quickRule}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
                <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showTheoryGuides}
                    onChange={(e) => setShowTheoryGuides(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#E2C07D]"
                  />
                  <span>
                    {en
                      ? 'Auto-open guide before each lesson'
                      : 'Konu başında anlatımı otomatik aç'}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => setGuideModalOpen(false)}
                  className="btn-gold min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm"
                >
                  {en ? 'Back to Question' : 'Soruya Dön'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
