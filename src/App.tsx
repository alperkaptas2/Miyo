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
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TrebleClefIcon } from './components/TrebleClefIcon';
import { ExerciseScreen } from './screens/ExerciseScreen';
import { FreePianoScreen } from './screens/FreePianoScreen';
import { HomeScreen } from './screens/HomeScreen';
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
  { id: 'piano', label: 'Piyano', icon: Piano },
  { id: 'mr', label: 'VR Modu', icon: Glasses },
  { id: 'stats', label: 'Gelişim', icon: BarChart3 },
];

const TAB_TITLES: Record<AppTab, string> = {
  home: 'MİYO',
  exercise: 'Egzersiz',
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
      {/* Compact Native Android Material 3 Top App Bar (56px) */}
      <header
        className={`sticky top-0 z-30 h-14 border-b border-[#F8F6F1]/8 ${
          vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/92 backdrop-blur-xl'
        }`}
      >
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Brand / Current App Screen Title */}
          <button
            type="button"
            onClick={() => vm.navigateTab('home')}
            className="flex items-center gap-2.5 min-h-[44px] pr-2 text-left active:opacity-75 transition-opacity whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-[#F59E0B]/14 border border-[#F59E0B]/30 flex items-center justify-center text-[#FBBF24]">
              <TrebleClefIcon className="w-4 h-6" />
            </span>
            <div className="leading-tight">
              <div className="font-editorial text-[17px] font-semibold tracking-tight text-[#F8F6F1]">
                {TAB_TITLES[vm.activeTab]}
              </div>
            </div>
          </button>

          {/* Compact Native App Status Counters + Audio Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Non-overlapping Top Bar Offline Status Indicator */}
            <OfflineIndicator />

            {/* Streak Counter */}
            <button
              type="button"
              onClick={() => vm.navigateTab('stats')}
              aria-label={`Çalışma serisi ${vm.progress.currentStreakDays} gün`}
              className="min-h-[38px] px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#FCD34D] active:scale-95 transition-transform"
            >
              <Flame className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{vm.progress.currentStreakDays}</span>
            </button>

            {overallAccuracy !== null && (
              <button
                type="button"
                onClick={() => vm.navigateTab('stats')}
                aria-label={`Genel doğruluk yüzde ${overallAccuracy}`}
                className="hidden xs:flex sm:flex min-h-[38px] px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 items-center gap-1 text-xs font-mono tabular-nums text-[#CBD5E1] active:scale-95 transition-transform"
              >
                <span className="text-[#34D399]">%{overallAccuracy}</span>
              </button>
            )}

            {/* Install App Action (compact on desktop/supported browsers) */}
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            {/* Native Icon Toggle for Sound */}
            <button
              type="button"
              onClick={vm.toggleMute}
              aria-label={vm.isMuted ? 'Sesi aç' : 'Sesi kapat'}
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs transition-all active:scale-95 ${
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
              <span className="hidden sm:inline text-[#F8F6F1] font-medium">
                {vm.isMuted ? 'Sessiz' : 'Ses'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable App Viewport */}
      <main
        key={vm.activeTab}
        className={`animate-screen-in flex-1 w-full max-w-5xl mx-auto ${
          vm.activeTab === 'mr'
            ? 'px-2 sm:px-4 pt-2 pb-28'
            : `px-4 sm:px-6 pt-4 sm:pt-6 ${isImmersiveExercise ? 'pb-32 lg:pb-14' : 'pb-36'}`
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

      {/* Native Android Material 3 Bottom Navigation Bar (hidden during immersive active quiz) */}
      {!isImmersiveExercise && (
        <nav
          aria-label="Alt gezinme menüsü"
          className={`fixed bottom-0 left-0 right-0 z-40 border-t border-[#F8F6F1]/10 pb-safe ${
            vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/95 backdrop-blur-xl'
          }`}
        >
          <div className="max-w-lg mx-auto grid grid-cols-5 h-[68px] px-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = vm.activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => vm.navigateTab(item.id)}
                  className="min-h-[48px] flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
                >
                  {/* Signature Material 3 Active Pill Indicator behind Icon */}
                  <span
                    className={`w-14 h-8 rounded-full flex items-center justify-center transition-all duration-200 ${
                      active
                        ? 'bg-[#F59E0B]/22 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                        : 'bg-transparent text-[#94A3B8]'
                    }`}
                  >
                    <Icon className="w-[20px] h-[20px]" />
                  </span>
                  <span
                    className={`text-[11px] leading-none whitespace-nowrap transition-colors ${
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
