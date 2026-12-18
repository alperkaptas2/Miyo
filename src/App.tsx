import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  BarChart3,
  Cloud,
  Compass,
  Flame,
  Glasses,
  Headphones,
  Loader2,
  Piano,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { pianoSynth } from './audio/PianoSynthEngine';
import { MetronomeNavIcon } from './components/MetronomeNoteIcons';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { TrebleClefIcon } from './components/TrebleClefIcon';
import { formatPercent, Language, setLanguage, useLanguage } from './i18n';
import { HomeScreen } from './screens/HomeScreen';
import { getProfileInitials } from './store/profileStore';
import { useMiyoViewModel } from './store/useMiyoViewModel';
import { AppTab } from './types/music';

const ProfileManagerModal = lazy(() =>
  import('./components/ProfileManagerModal').then((m) => ({ default: m.ProfileManagerModal }))
);
const ProfileOnboardingScreen = lazy(() =>
  import('./components/ProfileOnboardingScreen').then((m) => ({
    default: m.ProfileOnboardingScreen,
  }))
);
const ExerciseScreen = lazy(() =>
  import('./screens/ExerciseScreen').then((m) => ({ default: m.ExerciseScreen }))
);
const FreePianoScreen = lazy(() =>
  import('./screens/FreePianoScreen').then((m) => ({ default: m.FreePianoScreen }))
);
const MetronomeScreen = lazy(() =>
  import('./screens/MetronomeScreen').then((m) => ({ default: m.MetronomeScreen }))
);
const MRStudioScreen = lazy(() =>
  import('./screens/MRStudioScreen').then((m) => ({ default: m.MRStudioScreen }))
);
const StatsScreen = lazy(() =>
  import('./screens/StatsScreen').then((m) => ({ default: m.StatsScreen }))
);

function getNavItems(lang: Language): Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> {
  const en = lang === 'en';
  return [
    { id: 'home', label: en ? 'Levels' : 'Seviyeler', icon: Compass },
    { id: 'exercise', label: en ? 'Practice' : 'Egzersiz', icon: Headphones },
    { id: 'metronome', label: en ? 'Metronome' : 'Metronom', icon: MetronomeNavIcon },
    { id: 'piano', label: en ? 'Piano' : 'Piyano', icon: Piano },
    { id: 'mr', label: en ? 'VR Mode' : 'VR Modu', icon: Glasses },
    { id: 'stats', label: en ? 'Progress' : 'Gelişim', icon: BarChart3 },
  ];
}

function getTabTitles(lang: Language): Record<AppTab, string> {
  const en = lang === 'en';
  return {
    home: 'MİYO',
    exercise: en ? 'Practice' : 'Egzersiz',
    metronome: en ? 'Metronome' : 'Metronom',
    piano: en ? 'Piano Studio' : 'Piyano Stüdyosu',
    mr: en ? 'VR Studio' : 'VR Modu',
    stats: en ? 'Progress Report' : 'Gelişim Karnesi',
  };
}

export default function App() {
  const vm = useMiyoViewModel();
  const lang = useLanguage();
  const en = lang === 'en';
  const navItems = getNavItems(lang);
  const tabTitles = getTabTitles(lang);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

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

  if (!vm.authReady) {
    return (
      <div className="h-[100dvh] w-full bg-[#0F172A] text-[#F8F6F1] flex flex-col items-center justify-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-[#F59E0B]/15 border border-[#F59E0B]/35 flex items-center justify-center text-[#FBBF24]">
          <TrebleClefIcon className="w-5 h-7" />
        </span>
        <Loader2 className="w-5 h-5 animate-spin text-[#F59E0B]" />
      </div>
    );
  }

  if (!vm.profileName) {
    return (
      <Suspense
        fallback={
          <div className="h-[100dvh] w-full bg-[#0F172A] text-[#F8F6F1] flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#F59E0B]" />
          </div>
        }
      >
        <ProfileOnboardingScreen
          pendingGoogleUser={vm.pendingGoogleUser}
          authBusy={vm.authBusy}
          authError={vm.authError}
          localProfiles={vm.localProfiles}
          onCreateLocalProfile={vm.createAndActivateLocalProfile}
          onSelectLocalProfile={vm.selectLocalProfile}
          onDeleteLocalProfile={vm.removeLocalProfile}
          onGoogleSignIn={() => void vm.signInWithGoogle()}
          onCompleteGoogleProfile={(name) => void vm.completeGoogleProfileSetup(name)}
          onCancelGooglePending={() => void vm.cancelGooglePending()}
        />
      </Suspense>
    );
  }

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
        <div className="max-w-5xl mx-auto h-[clamp(2.5rem,6vh,3.15rem)] px-2.5 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Brand / Current App Screen Title */}
          <button
            type="button"
            onClick={() => vm.navigateTab('home')}
            className="flex items-center gap-2 min-h-[36px] pr-1 text-left active:opacity-75 transition-opacity whitespace-nowrap shrink-0 min-w-0"
          >
            <span className="w-7 h-7 rounded-xl bg-[#F59E0B]/14 border border-[#F59E0B]/30 flex items-center justify-center text-[#FBBF24] shrink-0">
              <TrebleClefIcon className="w-3.5 h-5" />
            </span>
            <div className="leading-tight min-w-0">
              <div className="font-editorial text-[clamp(0.875rem,2.1vh,1.05rem)] font-semibold tracking-tight text-[#F8F6F1] truncate">
                {tabTitles[vm.activeTab]}
              </div>
              {vm.activeTab === 'home' && (
                <div className="hidden md:block text-[10px] text-[#94A3B8] tracking-wide truncate">
                  {en
                    ? 'Musical Ear Training, Writing & Sight-Reading'
                    : 'Müzikal İşitme, Yazma, Okuma'}
                </div>
              )}
            </div>
          </button>

          {/* Compact App Status Counters + Profile Chip + Language Switcher + Audio Action */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <OfflineIndicator />

            {/* Active Student Profile Button */}
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              aria-label={
                en ? `Student profile: ${vm.profileName}` : `Öğrenci profili: ${vm.profileName}`
              }
              className="min-h-[34px] max-w-[118px] sm:max-w-[160px] px-1.5 sm:px-2 rounded-xl bg-[#152036] hover:bg-[#1A2942] border border-[#F59E0B]/25 flex items-center gap-1.5 text-xs text-[#F8F6F1] active:scale-95 transition-all"
            >
              <span className="w-5 h-5 rounded-lg bg-[#F59E0B]/20 text-[#FCD34D] text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                {getProfileInitials(vm.profileName)}
              </span>
              <span className="truncate font-medium text-[11px] sm:text-xs">
                {vm.profileName}
              </span>
              {vm.isCloudSynced && (
                <Cloud className="w-3 h-3 text-[#38BDF8] shrink-0 hidden sm:block" />
              )}
            </button>

            {/* Sleek TR | EN Language Switcher */}
            <div
              role="group"
              aria-label={en ? 'Language selector' : 'Dil seçici'}
              className="inline-flex items-center p-0.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/10"
            >
              <button
                type="button"
                onClick={() => setLanguage('tr')}
                aria-pressed={lang === 'tr'}
                className={`min-h-[28px] px-1.5 sm:px-2 rounded-[9px] text-[11px] font-mono font-semibold tracking-wide transition-all ${
                  lang === 'tr'
                    ? 'bg-[#F59E0B]/24 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                    : 'text-[#94A3B8] hover:text-[#F8F6F1]'
                }`}
              >
                TR
              </button>
              <span aria-hidden="true" className="text-[#475569] text-[10px] select-none px-0.5">
                |
              </span>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-[28px] px-1.5 sm:px-2 rounded-[9px] text-[11px] font-mono font-semibold tracking-wide transition-all ${
                  lang === 'en'
                    ? 'bg-[#F59E0B]/24 text-[#FCD34D] shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]'
                    : 'text-[#94A3B8] hover:text-[#F8F6F1]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Streak Counter */}
            <button
              type="button"
              onClick={() => vm.navigateTab('stats')}
              aria-label={
                en
                  ? `Study streak ${vm.progress.currentStreakDays} days`
                  : `Çalışma serisi ${vm.progress.currentStreakDays} gün`
              }
              className="min-h-[34px] px-2 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 flex items-center gap-1 text-xs font-mono tabular-nums text-[#FCD34D] active:scale-95 transition-transform"
            >
              <Flame className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
              <span>{vm.progress.currentStreakDays}</span>
            </button>

            {overallAccuracy !== null && (
              <button
                type="button"
                onClick={() => vm.navigateTab('stats')}
                aria-label={
                  en
                    ? `Overall accuracy ${overallAccuracy} percent`
                    : `Genel doğruluk yüzde ${overallAccuracy}`
                }
                className="hidden sm:flex min-h-[34px] px-2 rounded-xl bg-[#152036] border border-[#F8F6F1]/8 items-center gap-1 text-xs font-mono tabular-nums text-[#CBD5E1] active:scale-95 transition-transform"
              >
                <span className="text-[#34D399]">{formatPercent(overallAccuracy, lang)}</span>
              </button>
            )}

            <div className="hidden sm:block landscape:hidden">
              <PWAInstallButton compact />
            </div>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={vm.toggleMute}
              aria-label={
                vm.isMuted
                  ? en
                    ? 'Unmute audio'
                    : 'Sesi aç'
                  : en
                    ? 'Mute audio'
                    : 'Sesi kapat'
              }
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
                {vm.isMuted ? (en ? 'Muted' : 'Sessiz') : en ? 'Sound' : 'Ses'}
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
        <Suspense
          fallback={
            <div className="flex-1 min-h-0 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#F59E0B]" />
            </div>
          }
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
              key={vm.activeProfileKey}
              progress={vm.progress}
              onRecordAttempt={vm.recordAttempt}
              onRecordExamComplete={vm.recordExamCompletion}
            />
          )}

          {vm.activeTab === 'stats' && (
            <StatsScreen
              profileName={vm.profileName}
              levels={vm.levels}
              progress={vm.progress}
              onResetProgress={vm.resetProgress}
            />
          )}
        </Suspense>
      </main>

      {profileModalOpen && (
        <Suspense fallback={null}>
          <ProfileManagerModal
            open={profileModalOpen}
            onClose={() => setProfileModalOpen(false)}
            profileName={vm.profileName}
            isCloudSynced={vm.isCloudSynced}
            progress={vm.progress}
            localProfiles={vm.localProfiles}
            activeLocalProfileId={vm.activeLocalProfileId}
            authBusy={vm.authBusy}
            authError={vm.authError}
            onRenameProfile={vm.renameActiveProfile}
            onCreateLocalProfile={vm.createAndActivateLocalProfile}
            onSelectLocalProfile={vm.selectLocalProfile}
            onGoogleSignIn={() => void vm.signInWithGoogle()}
            onSwitchToOnboarding={() => void vm.switchToProfileSelection()}
          />
        </Suspense>
      )}

      {/* Bottom Navigation Bar (shrink-0, always cleanly docked with zero content overlap) */}
      <nav
        aria-label={en ? 'Main navigation' : 'Ana gezinme menüsü'}
        className={`shrink-0 z-40 border-t border-[#F8F6F1]/10 pb-safe pl-safe pr-safe ${
          vm.activeTab === 'mr' ? 'bg-[#0B1221]' : 'bg-[#0B1221]/95 backdrop-blur-xl'
        }`}
      >
        <div className="max-w-xl mx-auto grid grid-cols-6 h-[clamp(3rem,7.2vh,3.75rem)] px-0.5 sm:px-1">
          {navItems.map((item) => {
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
