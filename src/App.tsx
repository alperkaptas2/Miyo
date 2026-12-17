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

  // Single-viewport locked screens (no vertical scroll inside main; content scales to 100dvh)
  const isSingleViewportScreen =
    vm.activeTab === 'exercise' || vm.activeTab === 'metronome' || vm.activeTab === 'mr';

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#0F172A] text-[#F8F6F1] flex flex-col select-none">
      {/* Compact Top App Bar (shrink-0) */}
      <header
        className={`shrink-0 z-30 pt-safe border-b border-[#F8F6F1]/8 pl-safe pr-safe ${
          vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/92 backdrop-blur-xl'
        }`}
      >
        <div className="max-w-5xl mx-auto h-[clamp(2.5rem,6vh,3.15rem)] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand / Current App Screen Title */}
          <button
            type="button"
            onClick={() => vm.navigateTab('home')}
            className="flex items-center gap-2 min-h-[36px] pr-1.5 text-left active:opacity-75 transition-opacity whitespace-nowrap shrink-0 min-w-0"
          >
            <span className="w-7 h-7 rounded-xl bg-[#F59E0B]/14 border border-[#F59E0B]/30 flex items-center justify-center text-[#FBBF24] shrink-0">
              <TrebleClefIcon className="w-3.5 h-5" />
            </span>
            <div className="leading-tight min-w-0">
              <div className="font-editorial text-[clamp(0.875rem,2.1vh,1.05rem)] font-semibold tracking-tight text-[#F8F6F1] truncate">
                {TAB_TITLES[vm.activeTab]}
              </div>
            </div>
          </button>

          {/* Compact App Status Counters + Audio Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <OfflineIndicator />

            {/* Streak Counter */}
            <button
              type="button"
              onClick={() => vm.navigateTab('stats')}
              aria-label={`Çalışma serisi ${vm.progress.currentStreakDays} gün`}
              className="min-h-[34px] px-2 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 flex items-center gap-1 text-xs font-mono tabular-nums text-[#FCD34D] active:scale-95 transition-transform"
            >
              <Flame className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
              <span>{vm.progress.currentStreakDays}</span>
            </button>

            {overallAccuracy !== null && (
              <button
                type="button"
                onClick={() => vm.navigateTab('stats')}
                aria-label={`Genel doğruluk yüzde ${overallAccuracy}`}
                className="hidden xs:flex sm:flex min-h-[34px] px-2 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 items-center gap-1 text-xs font-mono tabular-nums text-[#CBD5E1] active:scale-95 transition-transform"
              >
                <span className="text-[#34D399]">%{overallAccuracy}</span>
              </button>
            )}

            <div className="hidden sm:block landscape:hidden">
              <PWAInstallButton compact />
            </div>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={vm.toggleMute}
              aria-label={vm.isMuted ? 'Sesi aç' : 'Sesi kapat'}
              className={`min-h-[34px] min-w-[34px] px-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs transition-all active:scale-95 ${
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
              <span className="hidden sm:inline landscape:hidden text-[#F8F6F1] font-medium">
                {vm.isMuted ? 'Sessiz' : 'Ses'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Middle Flexible Viewport (flex-1 min-h-0 flex flex-col justify-between) */}
      <main
        key={vm.activeTab}
        className={`animate-screen-in flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col pl-safe pr-safe ${
          isSingleViewportScreen
            ? 'overflow-hidden justify-between px-2.5 sm:px-5 py-[clamp(0.35rem,1.1vh,0.85rem)]'
            : 'overflow-y-auto px-3 sm:px-6 py-3 sm:py-5'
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
            questionRetryNonce={vm.questionRetryNonce}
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
            onStopAudio={vm.stopAudioPlayback}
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
            onSkipQuestion={vm.skipCurrentQuestion}
            onRetryQuestion={vm.retryCurrentQuestion}
          />
        )}

        {vm.activeTab === 'metronome' && (
          <MetronomeScreen
            isGlobalMuted={vm.isMuted}
            onClose={() => vm.navigateTab('home')}
          />
        )}

        {vm.activeTab === 'piano' && <FreePianoScreen />}

        {vm.activeTab === 'mr' && (
          <MRStudioScreen
            progress={vm.progress}
            onRecordAttempt={vm.recordAttempt}
            onRecordExamComplete={vm.recordExamCompletion}
          />
        )}

        {vm.activeTab === 'stats' && (
          <StatsScreen
            levels={vm.levels}
            progress={vm.progress}
            onResetProgress={vm.resetProgress}
          />
        )}
      </main>

      {/* Bottom Navigation Bar (shrink-0, always cleanly docked with zero content overlap) */}
      <nav
        aria-label="Ana gezinme menüsü"
        className={`shrink-0 z-40 border-t border-[#F8F6F1]/10 pb-safe pl-safe pr-safe ${
          vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/95 backdrop-blur-xl'
        }`}
      >
        <div className="max-w-xl mx-auto grid grid-cols-6 h-[clamp(3rem,7.2vh,3.75rem)] px-0.5 sm:px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = vm.activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => vm.navigateTab(item.id)}
                className="min-h-[40px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform"
              >
                <span
                  className={`w-10 sm:w-12 h-[clamp(1.45rem,3.4vh,1.85rem)] rounded-full flex items-center justify-center transition-all duration-200 ${
                    active
                      ? 'bg-[#F59E0B]/22 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                      : 'bg-transparent text-[#94A3B8]'
                  }`}
                >
                  <Icon className="w-[17px] h-[17px] sm:w-[19px] sm:h-[19px]" />
                </span>
                <span
                  className={`text-[clamp(0.58rem,1.35vh,0.6875rem)] leading-none whitespace-nowrap transition-colors ${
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
    </div>
  );
}
