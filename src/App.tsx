import React, { useEffect } from 'react';
import {
  BarChart3,
  Compass,
  Flame,
  Glasses,
  Headphones,
  Piano,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { pianoSynth } from './audio/PianoSynthEngine';
import { MetronomeNavIcon } from './components/MetronomeNoteIcons';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TrebleClefIcon } from './components/TrebleClefIcon';
import { ExerciseScreen } from './screens/ExerciseScreen';
import { FreePianoScreen } from './screens/FreePianoScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MetronomeScreen } from './screens/MetronomeScreen';
import { MRStudioScreen } from './screens/MRStudioScreen';
import { StatsScreen } from './screens/StatsScreen';
import { useMiyoViewModel } from './store/useMiyoViewModel';
import { AppTab } from './types/music';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Seviyeler', icon: Compass },
  { id: 'exercise', label: 'Egzersiz', icon: Headphones },
  { id: 'metronome', label: 'Metronom', icon: MetronomeNavIcon },
  { id: 'piano', label: 'Piyano', icon: Piano },
  { id: 'mr', label: 'VR Modu', icon: Glasses },
  { id: 'stats', label: 'Gelişim', icon: BarChart3 },
];

const TAB_TITLES: Record<AppTab, string> = {
  home: 'MİYO',
  exercise: 'Egzersiz',
  metronome: 'Metronom',
  piano: 'Piyano Stüdyosu',
  mr: 'VR Modu',
  stats: 'Gelişim Karnesi',
};

export default function App() {
  const vm = useMiyoViewModel();

  // Tactile mechanical keyboard click sound ("klavye tıkı") for UI buttons
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled || btn.dataset.soundCustom === 'true') return;
      pianoSynth.playKeyClick();
    };
    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
    };
  }, []);

  const overallAccuracy =
    vm.progress.totalAnswered > 0
      ? Math.round((vm.progress.totalCorrect / vm.progress.totalAnswered) * 100)
      : null;

  // Hide bottom navigation dock during an active question so the user gets full native focus
  const isImmersiveExercise =
    vm.activeTab === 'exercise' && !vm.showLevelIntro && !vm.examSummary && Boolean(vm.currentQuestion);

  return (
    <div className="min-h-[100dvh] bg-[#0F172A] text-[#F8F6F1] flex flex-col select-none">
      {/* Compact Adaptive Top App Bar (48px mobile portrait, 44px mobile landscape, 56px tablet/desktop) */}
      <header
        className={`sticky top-0 z-30 pt-safe border-b border-[#F8F6F1]/8 transition-[padding] duration-200 ${
          vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/92 backdrop-blur-xl'
        } ${!isImmersiveExercise ? 'mland:pl-[calc(70px+env(safe-area-inset-left))]' : 'mland:pl-safe'} mland:pr-safe`}
      >
        <div className="max-w-5xl mx-auto h-12 sm:h-14 mland:h-11 px-3 sm:px-6 mland:px-3 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand / Current App Screen Title */}
          <button
            type="button"
            onClick={() => vm.navigateTab('home')}
            className="flex items-center gap-2 sm:gap-2.5 min-h-[44px] mland:min-h-[40px] pr-1.5 text-left active:opacity-75 transition-opacity whitespace-nowrap shrink-0 min-w-0"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 mland:w-7 mland:h-7 rounded-xl bg-[#F59E0B]/14 border border-[#F59E0B]/30 flex items-center justify-center text-[#FBBF24] shrink-0">
              <TrebleClefIcon className="w-3.5 h-5 sm:w-4 sm:h-6 mland:w-3.5 mland:h-5" />
            </span>
            <div className="leading-tight min-w-0">
              <div className="font-editorial text-[15px] sm:text-[17px] mland:text-[15px] font-semibold tracking-tight text-[#F8F6F1] truncate">
                {TAB_TITLES[vm.activeTab]}
              </div>
            </div>
          </button>

          {/* Compact App Status Counters + Audio Action */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Non-overlapping Top Bar Offline Status Indicator */}
            <OfflineIndicator />

            {/* Streak Counter */}
            <button
              type="button"
              onClick={() => vm.navigateTab('stats')}
              aria-label={`Çalışma serisi ${vm.progress.currentStreakDays} gün`}
              className="min-h-[38px] sm:min-h-[40px] mland:min-h-[34px] px-2 sm:px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 flex items-center gap-1 text-xs font-mono tabular-nums text-[#FCD34D] active:scale-95 transition-transform"
            >
              <Flame className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
              <span>{vm.progress.currentStreakDays}</span>
            </button>

            {overallAccuracy !== null && (
              <button
                type="button"
                onClick={() => vm.navigateTab('stats')}
                aria-label={`Genel doğruluk yüzde ${overallAccuracy}`}
                className="hidden xs:flex sm:flex min-h-[38px] sm:min-h-[40px] mland:min-h-[34px] px-2 sm:px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 items-center gap-1 text-xs font-mono tabular-nums text-[#CBD5E1] active:scale-95 transition-transform"
              >
                <span className="text-[#34D399]">%{overallAccuracy}</span>
              </button>
            )}

            {/* Install App Action (compact on tablet/desktop, hidden in tight mobile landscape) */}
            <div className="hidden sm:block mland:hidden">
              <PWAInstallButton compact />
            </div>

            {/* Native Icon Toggle for Sound */}
            <button
              type="button"
              onClick={vm.toggleMute}
              aria-label={vm.isMuted ? 'Sesi aç' : 'Sesi kapat'}
              className={`min-h-[40px] min-w-[40px] mland:min-h-[36px] mland:min-w-[36px] px-2 sm:px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs transition-all active:scale-95 ${
                vm.isMuted
                  ? 'bg-[#F43F5E]/14 border-[#F43F5E]/35 text-[#FB7185]'
                  : 'bg-[#152036] border-[#F8F6F1]/10 text-[#F59E0B] hover:border-[#F59E0B]/35'
              }`}
            >
              {vm.isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span className="hidden sm:inline mland:hidden text-[#F8F6F1] font-medium">
                {vm.isMuted ? 'Sessiz' : 'Ses'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable App Viewport (adapts to portrait bottom bar & landscape left rail + safe areas) */}
      <main
        key={vm.activeTab}
        className={`animate-screen-in flex-1 w-full max-w-5xl mx-auto ${
          vm.activeTab === 'mr'
            ? `px-2 sm:px-4 pt-2 pb-[calc(5.2rem+env(safe-area-inset-bottom))] mland:pt-1.5 mland:pb-2 ${
                !isImmersiveExercise
                  ? 'mland:pl-[calc(76px+env(safe-area-inset-left))]'
                  : 'mland:pl-[max(0.5rem,env(safe-area-inset-left))]'
              } mland:pr-[max(0.5rem,env(safe-area-inset-right))]`
            : `px-3 sm:px-6 pt-3 sm:pt-6 mland:pt-2.5 ${
                isImmersiveExercise
                  ? 'pb-28 mland:pb-4 lg:pb-12 mland:pl-[max(0.75rem,env(safe-area-inset-left))]'
                  : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] mland:pb-4 mland:pl-[calc(80px+env(safe-area-inset-left))]'
              } mland:pr-[max(0.75rem,env(safe-area-inset-right))]`
        }`}
      >
        {vm.activeTab === 'home' && (
          <HomeScreen
            levels={vm.levels}
            progress={vm.progress}
            miyoMood={vm.miyoMood}
            miyoSpeech={vm.miyoSpeech}
            onStartLevel={vm.startLevel}
          />
        )}

        {vm.activeTab === 'exercise' && (
          <ExerciseScreen
            level={vm.activeLevel}
            mode={vm.exerciseMode}
            showLevelIntro={vm.showLevelIntro}
            question={vm.currentQuestion}
            questionIndex={vm.questionIndex}
            sessionCorrectCount={vm.sessionCorrectCount}
            liveAnswerStreak={vm.liveAnswerStreak}
            selectedNotes={vm.selectedNotes}
            dictationNotes={vm.dictationNotes}
            feedback={vm.feedback}
            examSummary={vm.examSummary}
            miyoMood={vm.miyoMood}
            miyoSpeech={vm.miyoSpeech}
            playingNotes={vm.playingNotes}
            activeChordIndex={vm.activeChordIndex}
            rhythmCountInBeat={vm.rhythmCountInBeat}
            rhythmPatternBeat={vm.rhythmPatternBeat}
            activeMeasureNoteIndex={vm.activeMeasureNoteIndex}
            isPlayingAudio={vm.isPlayingAudio}
            onBackToMap={() => vm.navigateTab('home')}
            onStartMode={vm.startLevel}
            onBeginFromIntro={vm.beginQuestionsFromIntro}
            onPlayQuestion={vm.playQuestionAudio}
            onPlayReferencePitch={vm.playReferencePitch}
            onSelectOption={vm.submitMultipleChoice}
            onTogglePianoNote={vm.togglePianoSelectionNote}
            onClearSelectedNotes={vm.clearSelectedNotes}
            onSubmitMultiNote={vm.submitMultiNoteAnswer}
            onPlaceDictationNote={vm.placeDictationNote}
            onClearDictationNotes={vm.clearDictationNotes}
            onPlayUserDictation={vm.playUserDictation}
            onSubmitDictation={vm.submitDictationAnswer}
            onEvaluateRhythm={vm.submitRhythmEvaluation}
            onNextQuestion={vm.goToNextQuestion}
          />
        )}

        {vm.activeTab === 'metronome' && (
          <MetronomeScreen
            isGlobalMuted={vm.isMuted}
            onClose={() => vm.navigateTab('home')}
          />
        )}

        {vm.activeTab === 'piano' && <FreePianoScreen />}

        {vm.activeTab === 'mr' && <MRStudioScreen />}

        {vm.activeTab === 'stats' && (
          <StatsScreen
            levels={vm.levels}
            progress={vm.progress}
            onResetProgress={vm.resetProgress}
          />
        )}
      </main>

      {/* Adaptive Navigation: Bottom Tab Bar in Portrait/Desktop, Compact Left Rail in Mobile Landscape */}
      {!isImmersiveExercise && (
        <nav
          aria-label="Ana gezinme menüsü"
          className={`fixed z-40 bottom-0 left-0 right-0 border-t border-[#F8F6F1]/10 pb-safe mland:top-0 mland:bottom-0 mland:left-0 mland:right-auto mland:w-[calc(70px+env(safe-area-inset-left))] mland:border-t-0 mland:border-r mland:pb-0 mland:pl-safe ${
            vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/95 backdrop-blur-xl'
          }`}
        >
          <div className="max-w-xl mx-auto grid grid-cols-6 h-[58px] sm:h-[64px] px-0.5 sm:px-1 mland:max-w-none mland:h-full mland:flex mland:flex-col mland:justify-evenly mland:items-center mland:py-1 mland:px-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = vm.activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => vm.navigateTab(item.id)}
                  className="min-h-[44px] mland:min-h-[42px] mland:w-full flex flex-col items-center justify-center gap-0.5 sm:gap-1 active:scale-95 transition-transform"
                >
                  {/* Signature Material 3 Active Pill Indicator behind Icon */}
                  <span
                    className={`w-10 sm:w-13 mland:w-11 h-7 sm:h-8 mland:h-6 rounded-full flex items-center justify-center transition-all duration-200 ${
                      active
                        ? 'bg-[#F59E0B]/22 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                        : 'bg-transparent text-[#94A3B8]'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] mland:w-[17px] mland:h-[17px]" />
                  </span>
                  <span
                    className={`text-[9.5px] sm:text-[11px] mland:text-[9px] leading-none whitespace-nowrap transition-colors ${
                      active ? 'text-[#F8F6F1] font-semibold' : 'text-[#94A3B8] font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
