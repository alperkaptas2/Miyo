import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AudioWaveform,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Drum,
  EyeOff,
  GraduationCap,
  Headphones,
  Lock,
  Play,
  X,
} from 'lucide-react';
import { MiyoCatMascot } from '../components/MiyoCatMascot';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { TrebleClefIcon } from '../components/TrebleClefIcon';
import {
  getAbrsmGradeMetas,
  setShowTheoryGuides,
  useShowTheoryGuides,
} from '../data/abrsmLessonGuides';
import { formatPercent, useLanguage } from '../i18n';
import {
  AbrsmGrade,
  ExerciseMode,
  LevelDefinition,
  LevelId,
  MiyoMood,
  UserProgress,
} from '../types/music';

interface HomeScreenProps {
  levels: LevelDefinition[];
  progress: UserProgress;
  miyoMood: MiyoMood;
  miyoSpeech: string;
  onStartLevel: (levelId: LevelId, mode: ExerciseMode, skipIntro?: boolean) => void;
}

const CircularNodeRing: React.FC<{
  percent: number;
  label: string;
  passed: boolean;
  locked: boolean;
  active: boolean;
}> = ({ percent, label, passed, locked, active }) => {
  const r = 21;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - Math.max(0, Math.min(100, percent)) / 100);

  return (
    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90">
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={locked ? 'rgba(148,163,184,0.12)' : 'rgba(248,246,241,0.12)'}
          strokeWidth="3.2"
        />
        {!locked && percent > 0 && (
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            stroke={passed ? '#34D399' : '#E2C07D'}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
          />
        )}
      </svg>

      <div
        className={`absolute inset-[6px] rounded-full flex items-center justify-center ${
          passed
            ? 'bg-[#10B981]/18 text-[#34D399]'
            : active
              ? 'bg-[#E2C07D]/16 text-[#F2DCAC]'
              : locked
                ? 'bg-[#080C15] text-[#475569]'
                : 'bg-[#131926] text-[#CBD5E1]'
        }`}
      >
        {passed ? (
          <Check className="w-4 h-4 stroke-[2.6]" />
        ) : locked ? (
          <Lock className="w-3.5 h-3.5" />
        ) : (
          <span className="font-mono text-xs font-semibold tabular-nums">{label}</span>
        )}
      </div>
    </div>
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  levels,
  progress,
  miyoMood,
  miyoSpeech,
  onStartLevel,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const showTheoryGuides = useShowTheoryGuides();
  const [selectedGrade, setSelectedGrade] = useState<AbrsmGrade | 'all'>('all');
  const [sheetLevelId, setSheetLevelId] = useState<LevelId | null>(null);
  const sheetLevel = sheetLevelId !== null ? levels.find((l) => l.id === sheetLevelId) ?? null : null;

  const gradeMetas = getAbrsmGradeMetas(lang);
  const passedLevelsCount = Object.values(progress.levels).filter((l) => l.examPassed).length;
  const sequentialLevels = levels;
  const visibleGradeMetas =
    selectedGrade === 'all' ? gradeMetas : gradeMetas.filter((g) => g.grade === selectedGrade);
  const studioLevels = levels.filter((l) => Boolean(l.quickWorkshop));
  const activeRecommendedLevel =
    sequentialLevels.find(
      (l) =>
        (Boolean(l.alwaysUnlocked) || l.id <= progress.unlockedLevel) &&
        !progress.levels[l.id].examPassed
    ) ??
    sequentialLevels.find((l) => l.id === progress.unlockedLevel) ??
    sequentialLevels[0];

  const activeLvlProgress = progress.levels[activeRecommendedLevel.id];
  const activeProgressPct =
    activeLvlProgress.bestExamScore > 0
      ? Math.round((activeLvlProgress.bestExamScore / activeRecommendedLevel.examQuestionCount) * 100)
      : Math.min(80, activeLvlProgress.practicedCount * 10);

  const handleOpenLevel = (level: LevelDefinition) => {
    const isUnlocked = Boolean(level.alwaysUnlocked) || level.id <= progress.unlockedLevel;
    if (!isUnlocked) return;
    setSheetLevelId(level.id);
  };

  return (
    <div className="space-y-4 sm:space-y-6 mland:space-y-3.5">
      {/* Top Native App Section: Miyo Coach + Continue Active Module */}
      <div className="grid grid-cols-1 mland:grid-cols-12 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch">
        {/* Compact Miyo Coach Greeting Card */}
        <section className="mland:col-span-7 lg:col-span-7 card-atelier rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-5 mland:p-3 flex flex-col justify-center gap-2">
          <div className="md:hidden text-[10.5px] font-mono tracking-wide text-[#94A3B8]">
            {en
              ? 'Musical Ear Training, Writing & Sight-Reading'
              : 'Müzikal İşitme, Yazma, Okuma'}
          </div>
          <MiyoCatMascot
            mood={miyoMood}
            speech={miyoSpeech}
            size="sm"
            layout="horizontal"
            accentLabel={en ? 'Conservatory Guide' : 'Konservatuvar Rehberi'}
            className="w-full"
          />
        </section>

        {/* Active Continue Card (One-Tap Thumb Resume) */}
        <section className="mland:col-span-5 lg:col-span-5 card-atelier-active rounded-[22px] sm:rounded-[26px] p-4 sm:p-5 mland:p-3.5 flex flex-col justify-between gap-3 sm:gap-4 mland:gap-2.5">
          <div className="flex items-start justify-between gap-2.5 sm:gap-3">
            <div className="space-y-0.5 sm:space-y-1 min-w-0">
              <div className="text-[10.5px] sm:text-[11px] font-mono uppercase tracking-[0.12em] text-[#E2C07D] font-semibold">
                {en ? 'Next Level' : 'Sıradaki Kademe'} · {activeRecommendedLevel.numberLabel}
              </div>
              <h1 className="font-editorial text-lg sm:text-2xl mland:text-lg font-semibold text-[#F8F6F1] leading-snug truncate">
                {activeRecommendedLevel.title}
              </h1>
              <p className="text-xs text-[#CBD5E1] line-clamp-1">
                {activeRecommendedLevel.subtitle}
              </p>
            </div>
            <CircularNodeRing
              percent={activeProgressPct}
              label={String(activeRecommendedLevel.id).padStart(2, '0')}
              passed={activeLvlProgress.examPassed}
              locked={false}
              active
            />
          </div>

          <button
            type="button"
            onClick={() => onStartLevel(activeRecommendedLevel.id, 'practice')}
            className="btn-gold w-full min-h-[46px] sm:min-h-[48px] mland:min-h-[42px] rounded-2xl text-sm flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{en ? 'Continue Lesson' : 'Derse Devam Et'}</span>
          </button>
        </section>
      </div>

      {/* Quick-Launch Workshop Tiles (2-Col mobile portrait, 4-Col mobile landscape & desktop) */}
      <section className="space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs sm:text-sm font-semibold text-[#CBD5E1] tracking-wide uppercase">
            {en ? 'Quick Workshops' : 'Hızlı Atölyeler'}
          </h2>
          <span className="text-[11px] font-mono text-[#E2C07D]">
            {en ? 'Open Access' : 'Doğrudan Açık'}
          </span>
        </div>

        <div className="grid grid-cols-2 mland:grid-cols-4 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {studioLevels.map((level) => {
            const lp = progress.levels[level.id];
            const isNoteReading = level.questionKind === 'note_reading';
            const isRhythm = level.questionKind === 'rhythm';
            const isConsonance = level.questionKind === 'consonance_dissonance';
            const shortTitle = isNoteReading
              ? en
                ? 'Sight-Reading'
                : 'Nota Okuma'
              : isRhythm
                ? en
                  ? 'Rhythm & Bar'
                  : 'Ritim & Ölçü'
                : isConsonance
                  ? en
                    ? 'Consonance / Dissonance'
                    : 'Konsonans / Disonans'
                  : en
                    ? 'Basic Intervals'
                    : 'Temel Aralıklar';
            const shortHint = isNoteReading
              ? en
                ? 'Treble & Bass clefs'
                : 'Sol & Fa anahtarı'
              : isRhythm
                ? en
                  ? 'Bars, time signatures & beats'
                  : 'Ölçü sayısı & vuruş'
                : isConsonance
                  ? en
                    ? 'Stable & tense sonorities'
                    : 'Uyumlu & uyumsuz tını'
                  : en
                    ? '2nds & 3rds ear training'
                    : "2'li & 3'lü kulak";

            return (
              <button
                key={level.id}
                type="button"
                onClick={() => handleOpenLevel(level)}
                className="m3-card-press card-atelier hover:border-[#E2C07D]/40 rounded-[20px] sm:rounded-[22px] p-3.5 sm:p-5 mland:p-3 text-left flex flex-col justify-between gap-2.5 sm:gap-3.5 mland:gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 sm:w-11 sm:h-11 mland:w-9 mland:h-9 rounded-xl sm:rounded-2xl bg-[#E2C07D]/12 border border-[#E2C07D]/28 flex items-center justify-center text-[#F2DCAC]">
                    {isNoteReading ? (
                      <TrebleClefIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                    ) : isRhythm ? (
                      <Drum className="w-4 h-4 sm:w-5 sm:h-5" />
                    ) : isConsonance ? (
                      <AudioWaveform className="w-4 h-4 sm:w-5 sm:h-5" />
                    ) : (
                      <Headphones className="w-4 h-4 sm:w-5 sm:h-5" />
                    )}
                  </div>
                  {lp.examPassed ? (
                    <span className="w-6 h-6 rounded-full bg-[#10B981]/20 text-[#34D399] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#64748B]" />
                  )}
                </div>

                <div>
                  <div className="text-[10.5px] sm:text-[11px] font-mono text-[#E2C07D]">{level.numberLabel}</div>
                  <div className="font-editorial text-[15px] sm:text-lg mland:text-sm font-semibold text-[#F8F6F1] leading-snug mt-0.5 truncate">
                    {shortTitle}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5 sm:mt-1 line-clamp-1">
                    {lp.bestExamScore > 0
                      ? en
                        ? `Best exam: ${lp.bestExamScore}/${level.examQuestionCount}`
                        : `En iyi test: ${lp.bestExamScore}/${level.examQuestionCount}`
                      : shortHint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Progressive ABRSM Grade 1–5 Conservatory Path */}
      <section className="space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xs sm:text-sm font-semibold text-[#CBD5E1] tracking-wide uppercase">
              {en ? 'Grade 1–5 Conservatory Path' : '1–5. Kademe Konservatuvar Yolu'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
              ({passedLevelsCount}/{levels.length})
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowTheoryGuides(!showTheoryGuides)}
            className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
              showTheoryGuides
                ? 'bg-[#E2C07D]/14 border-[#E2C07D]/35 text-[#F2DCAC]'
                : 'bg-[#111622] border-white/10 text-[#94A3B8] hover:text-[#CBD5E1]'
            }`}
            title={
              en
                ? 'Show or hide short theory explanations before each topic'
                : 'Her konu öncesi kısa teori anlatımlarını aç veya kapat'
            }
          >
            {showTheoryGuides ? (
              <BookOpen className="w-3.5 h-3.5 text-[#E2C07D]" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-[#64748B]" />
            )}
            <span>
              {en
                ? `Theory Guides: ${showTheoryGuides ? 'On' : 'Off'}`
                : `Konu Anlatımları: ${showTheoryGuides ? 'Açık' : 'Kapalı'}`}
            </span>
          </button>
        </div>

        {/* Grade 1–5 Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedGrade('all')}
            className={`shrink-0 min-h-[32px] px-3 py-1 rounded-xl text-xs font-medium border transition-colors ${
              selectedGrade === 'all'
                ? 'bg-[#E2C07D]/18 border-[#E2C07D]/45 text-[#F2DCAC]'
                : 'bg-[#111622]/80 border-white/8 text-[#94A3B8] hover:text-[#F8F6F1]'
            }`}
          >
            {en ? 'All Grades (1–5)' : 'Tümü (1–5)'}
          </button>
          {gradeMetas.map((gm) => (
            <button
              key={gm.grade}
              type="button"
              onClick={() => setSelectedGrade(gm.grade)}
              className={`shrink-0 min-h-[32px] px-3 py-1 rounded-xl text-xs font-mono font-medium border transition-colors ${
                selectedGrade === gm.grade
                  ? 'bg-[#E2C07D]/18 border-[#E2C07D]/45 text-[#F2DCAC]'
                  : 'bg-[#111622]/80 border-white/8 text-[#94A3B8] hover:text-[#F8F6F1]'
              }`}
            >
              {en ? `Grade ${gm.grade}` : `${gm.grade}. Kademe`}
            </button>
          ))}
        </div>

        <div className="space-y-4 sm:space-y-5">
          {visibleGradeMetas.map((gm) => {
            const gradeLevels = sequentialLevels.filter((l) => l.abrsmGrade === gm.grade);
            const gradePassed = gradeLevels.filter((l) => progress.levels[l.id].examPassed).length;

            return (
              <div key={gm.grade} className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-1 pt-1 border-b border-white/8 pb-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10.5px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border"
                        style={{
                          color: gm.accent,
                          borderColor: `${gm.accent}44`,
                          backgroundColor: `${gm.accent}18`,
                        }}
                      >
                        {gm.badge}
                      </span>
                      <h3 className="font-editorial text-sm sm:text-base font-semibold text-[#F8F6F1] truncate">
                        {gm.title}
                      </h3>
                    </div>
                    <p className="text-[11px] sm:text-xs text-[#94A3B8] mt-1">{gm.summary}</p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#94A3B8] shrink-0">
                    {gradePassed}/{gradeLevels.length}
                  </span>
                </div>

                <div className="relative grid grid-cols-1 mland:grid-cols-2 lg:grid-cols-1 gap-2.5 sm:gap-3">
                  {gradeLevels.map((level) => {
                    const isUnlocked =
                      Boolean(level.alwaysUnlocked) || level.id <= progress.unlockedLevel;
                    const lp = progress.levels[level.id];
                    const isPassed = lp.examPassed;
                    const isCurrent = level.id === activeRecommendedLevel.id && !isPassed;
                    const practiceAcc =
                      lp.practicedCount > 0
                        ? Math.round((lp.practiceCorrect / lp.practicedCount) * 100)
                        : null;
                    const ringPercent =
                      lp.bestExamScore > 0
                        ? Math.round((lp.bestExamScore / level.examQuestionCount) * 100)
                        : practiceAcc ?? 0;

                    return (
                      <button
                        key={level.id}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => handleOpenLevel(level)}
                        className={`relative w-full text-left rounded-[20px] sm:rounded-[22px] p-3.5 sm:p-4 mland:p-3 flex items-center gap-3 sm:gap-4 ${
                          isCurrent
                            ? 'm3-card-press card-atelier-active'
                            : isUnlocked
                              ? 'm3-card-press card-atelier hover:border-[#E2C07D]/30'
                              : 'card-recessed opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <CircularNodeRing
                          percent={ringPercent}
                          label={String(level.id).padStart(2, '0')}
                          passed={isPassed}
                          locked={!isUnlocked}
                          active={isCurrent}
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            <span
                              className={
                                isUnlocked ? 'text-[#E2C07D] font-semibold' : 'text-[#64748B]'
                              }
                            >
                              {level.numberLabel}
                            </span>
                            <span aria-hidden="true" className="text-[#475569]">
                              ·
                            </span>
                            {isPassed ? (
                              <span className="text-[#34D399] font-sans font-medium">
                                {en ? 'Passed' : 'Geçildi'} ({lp.bestExamScore}/
                                {level.examQuestionCount})
                              </span>
                            ) : isCurrent ? (
                              <span className="text-[#F2DCAC] font-sans font-medium">
                                {en ? 'Active Level' : 'Aktif Kademe'}
                              </span>
                            ) : isUnlocked ? (
                              <span className="text-[#94A3B8] font-sans">
                                {en ? 'Unlocked' : 'Açık'}
                              </span>
                            ) : (
                              <span className="text-[#64748B] font-sans">
                                {en
                                  ? `Level ${String(level.id - 1).padStart(2, '0')} Exam (${formatPercent(80, lang)})`
                                  : `Seviye ${String(level.id - 1).padStart(2, '0')} Testi (${formatPercent(80, lang)})`}
                              </span>
                            )}
                          </div>

                          <div className="font-editorial text-[17px] sm:text-lg font-semibold text-[#F8F6F1] leading-snug mt-0.5 truncate">
                            {level.title}
                          </div>
                          <div className="text-xs text-[#94A3B8] truncate mt-0.5">
                            {level.subtitle}
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-2">
                          {lp.bestExamScore > 0 && !isPassed && (
                            <span className="text-xs font-mono tabular-nums text-[#CBD5E1]">
                              {lp.bestExamScore}/{level.examQuestionCount}
                            </span>
                          )}
                          {isUnlocked ? (
                            <ChevronRight className="w-5 h-5 text-[#94A3B8]" />
                          ) : (
                            <Lock className="w-4 h-4 text-[#475569]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mobile PWA Install Action (only renders when installable / mobile) */}
      <div className="sm:hidden flex justify-center pt-1">
        <PWAInstallButton />
      </div>

      {/* Adaptive Bottom Sheet (Portrait) / Centered Dialog (Landscape & Desktop) for Level Launch */}
      {sheetLevel &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end mland:items-center sm:items-center justify-center bg-[#04060B]/78 backdrop-blur-sm sm:p-4 mland:p-3 pl-safe pr-safe"
            role="dialog"
            aria-modal="true"
            aria-labelledby="level-sheet-title"
            onClick={() => setSheetLevelId(null)}
          >
            <div
              className="animate-sheet-up w-full sm:max-w-md mland:max-w-lg max-h-[88dvh] overflow-y-auto bg-[#111622]/96 backdrop-blur-2xl border-t mland:border sm:border border-white/12 rounded-t-[26px] mland:rounded-[24px] sm:rounded-[28px] p-5 sm:p-6 mland:p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] mland:pb-4 sm:pb-6 shadow-[0_-18px_48px_rgba(2,4,10,0.92)] space-y-4 sm:space-y-5 mland:space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Material 3 Drag Handle */}
              <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto sm:hidden mland:hidden" />

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#E2C07D] font-semibold">
                    <span>{en ? `Grade ${sheetLevel.abrsmGrade}` : `${sheetLevel.abrsmGrade}. Kademe`}</span>
                    <span aria-hidden="true" className="text-[#475569]">
                      ·
                    </span>
                    <span>{sheetLevel.numberLabel}</span>
                    {progress.levels[sheetLevel.id].bestExamScore > 0 && (
                      <>
                        <span aria-hidden="true" className="text-[#475569]">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#CBD5E1] font-normal">
                          <Award className="w-3.5 h-3.5 text-[#E2C07D]" />
                          {en ? 'Best:' : 'En İyi:'} {progress.levels[sheetLevel.id].bestExamScore}/
                          {sheetLevel.examQuestionCount}
                        </span>
                      </>
                    )}
                  </div>
                  <h3
                    id="level-sheet-title"
                    className="font-editorial text-xl sm:text-2xl mland:text-lg font-semibold text-[#F8F6F1] mt-1"
                  >
                    {sheetLevel.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setSheetLevelId(null)}
                  aria-label={en ? 'Close' : 'Kapat'}
                  className="min-h-[40px] min-w-[40px] rounded-full bg-[#181F2E] border border-white/10 text-[#CBD5E1] flex items-center justify-center active:scale-90 transition-transform shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{sheetLevel.miyoFocusTip}</p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8]">
                {sheetLevel.topics.map((topic, idx) => (
                  <React.Fragment key={topic}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[#475569]">
                        ·
                      </span>
                    )}
                    <span>{topic}</span>
                  </React.Fragment>
                ))}
              </div>

              {/* Pre-lesson Theory Guide Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0A0F1A]/85 border border-white/8 px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-4 h-4 text-[#E2C07D] shrink-0" />
                  <span className="text-xs text-[#CBD5E1] truncate">
                    {en
                      ? 'Show short theory guide before starting'
                      : 'Başlamadan kısa konu anlatımını göster'}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showTheoryGuides}
                  onClick={() => setShowTheoryGuides(!showTheoryGuides)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    showTheoryGuides
                      ? 'bg-[#E2C07D]/30 border-[#E2C07D]/60'
                      : 'bg-[#181F2E] border-white/12'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform ${
                      showTheoryGuides
                        ? 'translate-x-5.5 bg-[#F2DCAC]'
                        : 'translate-x-1 bg-[#64748B]'
                    }`}
                  />
                </button>
              </div>

              {/* Thumb-Zone Full-Width Action Stack (2-col side-by-side in landscape) */}
              <div className="grid grid-cols-1 mland:grid-cols-2 gap-2.5 pt-1 sm:pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = sheetLevel.id;
                    setSheetLevelId(null);
                    onStartLevel(id, 'practice');
                  }}
                  className="btn-gold w-full min-h-[48px] sm:min-h-[52px] mland:min-h-[44px] rounded-2xl text-sm flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{en ? 'Practice (Unlimited)' : 'Pratik Yap (Sınırsız)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const id = sheetLevel.id;
                    setSheetLevelId(null);
                    onStartLevel(id, 'exam');
                  }}
                  className="btn-gold-ghost w-full min-h-[48px] sm:min-h-[50px] mland:min-h-[44px] px-3 rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {progress.levels[sheetLevel.id].examPassed
                      ? en
                        ? `Retake Level Exam (${sheetLevel.examQuestionCount} Qs)`
                        : `Bölüm Testini Tekrarla (${sheetLevel.examQuestionCount} Soru)`
                      : en
                        ? `Level Exam (${sheetLevel.examQuestionCount} Questions)`
                        : `Bölüm Sonu Testi (${sheetLevel.examQuestionCount} Soru)`}
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
