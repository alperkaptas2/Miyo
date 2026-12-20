import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Cat,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Crosshair,
  Frame,
  Glasses,
  GraduationCap,
  Hand,
  Info,
  LampCeiling,
  LayoutGrid,
  Lock,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { getLevelDefinitions } from '../data/CurriculumRepository';
import { formatPercent, useLanguage } from '../i18n';
import { MiyoMRScene } from '../mr/MiyoMRScene';
import { getMRExerciseCatalog, MRExerciseId, MRSceneStateSnapshot } from '../mr/mrMusicData';
import { ExerciseMode, LevelId, SkillCategory, UserProgress } from '../types/music';

interface MRStudioScreenProps {
  progress: UserProgress;
  onRecordAttempt: (
    levelId: LevelId,
    category: SkillCategory,
    isCorrect: boolean,
    mode: ExerciseMode
  ) => void;
  onRecordExamComplete: (
    levelId: LevelId,
    score: number,
    total: number
  ) => { passed: boolean; newlyUnlockedLevel: LevelId | null };
}

export const MRStudioScreen: React.FC<MRStudioScreenProps> = ({
  progress,
  onRecordAttempt,
  onRecordExamComplete,
}) => {
  const lang = useLanguage();
  const en = lang === 'en';
  const levels = useMemo(() => getLevelDefinitions(lang), [lang]);
  const mrCatalog = useMemo(() => getMRExerciseCatalog(lang), [lang]);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MiyoMRScene | null>(null);
  const mountedLangRef = useRef(lang);

  // Stable refs for callbacks so React progress updates never tear down the WebGL/WebXR canvas
  const recordAttemptRef = useRef(onRecordAttempt);
  const recordExamCompleteRef = useRef(onRecordExamComplete);
  const initialUnlockedRef = useRef<LevelId>(progress.unlockedLevel);

  useEffect(() => {
    recordAttemptRef.current = onRecordAttempt;
    recordExamCompleteRef.current = onRecordExamComplete;
  }, [onRecordAttempt, onRecordExamComplete]);

  const [snapshot, setSnapshot] = useState<MRSceneStateSnapshot | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showQuestGuide, setShowQuestGuide] = useState(false);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const mrScene = new MiyoMRScene(
      mountEl,
      (next) => {
        setSnapshot(next);
      },
      {
        initialUnlockedLevel: initialUnlockedRef.current,
        onRecordAttempt: (levelId, category, isCorrect, mode) =>
          recordAttemptRef.current(levelId, category, isCorrect, mode),
        onRecordExamComplete: (levelId, score, total) =>
          recordExamCompleteRef.current(levelId, score, total),
      }
    );
    sceneRef.current = mrScene;

    return () => {
      mrScene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync shared unlockedLevel into the live 3D VR scene whenever progress changes
  useEffect(() => {
    sceneRef.current?.setUnlockedLevel(progress.unlockedLevel);
  }, [progress.unlockedLevel]);

  // Live-refresh 3D canvas textures, buttons, speech bubble & active question when TR | EN toggles
  useEffect(() => {
    if (mountedLangRef.current === lang) return;
    mountedLangRef.current = lang;
    sceneRef.current?.refreshLanguage();
  }, [lang]);

  const handleToggleQuestMR = async () => {
    const scene = sceneRef.current;
    if (!scene || !snapshot) return;

    if (snapshot.isXRSessionActive) {
      await scene.endQuestMRSession();
      return;
    }

    if (!snapshot.isXRSupported) {
      setShowQuestGuide((v) => !v);
      return;
    }

    const started = await scene.startQuestMRSession(overlayRef.current);
    if (!started) {
      setShowQuestGuide(true);
    }
  };

  const handleSelectExercise = (id: MRExerciseId) => {
    sceneRef.current?.selectExercise(id, true, 'practice');
  };

  const isLevelUnlocked = (id: MRExerciseId): boolean => {
    if (id === 'free') return true;
    const def = levels.find((l) => l.id === id);
    return Boolean(def?.alwaysUnlocked) || id <= progress.unlockedLevel;
  };

  const isExamMode = snapshot?.mode === 'exam';
  const showCheckButton =
    snapshot?.questionKind === 'multi_note' ||
    snapshot?.questionKind === 'dictation' ||
    (snapshot?.exerciseId === 2 && snapshot?.questionKind === 'rhythm' && !snapshot?.answeredCurrent) ||
    snapshot?.exerciseId === 'free';

  const showClearButton =
    snapshot?.questionKind === 'multi_note' ||
    snapshot?.questionKind === 'dictation' ||
    snapshot?.exerciseId === 'free';

  const canAdvanceQuestion = !isExamMode || Boolean(snapshot?.answeredCurrent) || Boolean(snapshot?.examFinished);

  const examPct = snapshot
    ? Math.round((snapshot.examCorrectCount / Math.max(1, snapshot.examTotalQuestions)) * 100)
    : 0;

  return (
    <section
      ref={overlayRef}
      aria-label={en ? 'MİYO Quest 3S MR Conservatory Tabletop' : 'MİYO Quest 3S MR Konservatuvar Masası'}
      className="relative w-full h-[calc(100dvh-124px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-136px)] mland:h-[calc(100dvh-58px-env(safe-area-inset-top))] min-h-[300px] sm:min-h-[440px] mland:min-h-[240px] rounded-2xl overflow-hidden border border-[#F8F6F1]/10 bg-[#0B1221]"
    >
      {/* Isolated WebGL / WebXR Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* Minimal Top Bar (solid obsidian spatial surface, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex items-center gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl bg-[#0A0F1A]/90 border border-white/14 min-w-0">
          <Glasses className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E2C07D] shrink-0" />
          <div className="text-[11px] sm:text-xs leading-tight truncate">
            <span className="font-semibold text-[#F8FAFC]">
              {snapshot?.exerciseTitle ?? (en ? 'MİYO MR Studio' : 'MİYO MR Stüdyo')}
            </span>
            {isExamMode && snapshot ? (
              <span className="text-[#E2C07D] font-mono tabular-nums font-semibold">
                {' '}
                · {en ? 'Exam' : 'Test'} {snapshot.examQuestionNumber}/{snapshot.examTotalQuestions} (
                {snapshot.examCorrectCount} {en ? 'correct' : 'doğru'})
              </span>
            ) : (
              <>
                <span className="text-[#94A3B8] hidden xs:inline">
                  {' '}
                  · {snapshot?.isXRSessionActive ? 'Quest 3S MR' : en ? 'Spatial Studio' : '3D Stüdyo'}
                </span>
                {snapshot?.handTrackingActive && (
                  <span className="text-[#7DD3FC] hidden sm:inline">
                    {' '}
                    · {en ? 'Spatial Hands' : 'El Takibi'}
                  </span>
                )}
                {snapshot && snapshot.solvedCount > 0 && (
                  <span className="text-[#34D399] font-mono tabular-nums">
                    {' '}
                    · {snapshot.solvedCount} {en ? 'correct' : 'doğru'}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleToggleQuestMR()}
            className={`min-h-[36px] sm:min-h-[40px] mland:min-h-[34px] px-3 sm:px-3.5 rounded-2xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              snapshot?.isXRSessionActive
                ? 'bg-[#881337]/92 border-[#FB7185]/70 text-white'
                : snapshot?.isXRSupported
                  ? 'bg-[#E2C07D] border-[#FEF3C7]/70 text-[#090D16]'
                  : 'bg-[#0F172A]/92 border-[#E2C07D]/40 text-[#F8FAFC]'
            }`}
          >
            <Glasses className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>
              {snapshot?.isXRSessionActive ? (
                en ? 'Exit MR' : "MR'dan Çık"
              ) : snapshot?.isXRSupported ? (
                <>
                  <span className="hidden xs:inline">Quest 3S </span>
                  {en ? 'Enter MR' : "MR'a Gir"}
                </>
              ) : (
                <>
                  <span className="hidden xs:inline">Quest 3S </span>
                  {en ? 'Guide' : 'Rehber'}
                </>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuestGuide((v) => !v)}
            aria-label={en ? 'Quest 3S hand-tracking guide' : 'Quest 3S el takibi rehberi'}
            className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] mland:min-h-[34px] mland:min-w-[34px] rounded-2xl bg-[#0A0F1A]/90 border border-white/14 text-[#CBD5E1] hover:text-white flex items-center justify-center"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* VR Exam Completion Banner (unlocks next level in BOTH VR and 2D app!) */}
      {snapshot?.examFinished && (
        <div className="pointer-events-auto absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-30 w-[min(420px,calc(100%-1.5rem))] p-3.5 rounded-2xl bg-[#0B1221]/96 border border-[#F59E0B]/60 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award
                className={`w-5 h-5 ${snapshot.examPassed ? 'text-[#34D399]' : 'text-[#F59E0B]'}`}
              />
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#F59E0B]">
                  {en ? 'Level Exam Completed' : 'Bölüm Sonu Testi Tamamlandı'}
                </div>
                <div className="text-sm font-semibold text-[#F8F6F1]">
                  {snapshot.examCorrectCount} / {snapshot.examTotalQuestions}{' '}
                  {en ? 'Correct' : 'Doğru'} ({formatPercent(examPct, lang)})
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                snapshot.examPassed
                  ? 'bg-[#10B981]/20 border-[#34D399]/50 text-[#6EE7B7]'
                  : 'bg-[#F59E0B]/20 border-[#F59E0B]/50 text-[#FCD34D]'
              }`}
            >
              {snapshot.examPassed
                ? en
                  ? 'Passed!'
                  : 'Geçtin!'
                : en
                  ? 'Try Again'
                  : 'Tekrar Dene'}
            </span>
          </div>

          {snapshot.examNewlyUnlockedLevel && (
            <div className="px-2.5 py-1.5 rounded-xl bg-[#10B981]/14 border border-[#34D399]/40 text-xs text-[#A7F3D0]">
              {en ? (
                <>
                  New level unlocked:{' '}
                  <strong>Level {String(snapshot.examNewlyUnlockedLevel).padStart(2, '0')}</strong> (open in both VR and 2D!)
                </>
              ) : (
                <>
                  Yeni seviye açıldı:{' '}
                  <strong>Seviye {String(snapshot.examNewlyUnlockedLevel).padStart(2, '0')}</strong> (hem VR hem 2D haritada açık!)
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => sceneRef.current?.setMode('practice')}
              className="min-h-[34px] px-3 rounded-xl bg-[#152036] border border-[#F8F6F1]/14 text-xs text-[#CBD5E1]"
            >
              {en ? 'Back to Practice' : 'Egzersize Dön'}
            </button>
            {snapshot.examNewlyUnlockedLevel ? (
              <button
                type="button"
                onClick={() =>
                  sceneRef.current?.selectExercise(snapshot.examNewlyUnlockedLevel!, true, 'practice')
                }
                className="min-h-[34px] px-3.5 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-semibold"
              >
                {en
                  ? `Go to Level ${String(snapshot.examNewlyUnlockedLevel).padStart(2, '0')}`
                  : `Seviye ${String(snapshot.examNewlyUnlockedLevel).padStart(2, '0')}'e Geç`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => sceneRef.current?.setMode('exam')}
                className="min-h-[34px] px-3.5 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-semibold"
              >
                {en ? 'Retake Exam' : 'Testi Tekrarla'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Placement Mode Instruction (Table Desk OR Giant Wall Whiteboard) */}
      {(snapshot?.isPlacementMode || snapshot?.isBoardPlacementMode) && (
        <div className="pointer-events-none absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#78350F]/95 border border-[#F59E0B] text-[11px] sm:text-xs font-medium text-[#FEF3C7] text-center">
          {snapshot.isBoardPlacementMode
            ? snapshot.isXRSessionActive
              ? en
                ? 'Look at a room wall (or open air) · Pinch thumb and index finger once the golden whiteboard frame aligns'
                : 'Odandaki duvara (veya boşluğa) bak · Altın tahta çerçevesi yerleşince başparmak ve işaret parmağını birleştir'
              : en
                ? 'Click the spot on the rear wall where you want to mount the giant music whiteboard'
                : 'Arkadaki duvarda büyük müzik tahtasını asmak istediğin noktaya tıkla'
            : snapshot.isXRSessionActive
              ? en
                ? 'Look at your table · Pinch thumb and index finger once the golden ring appears'
                : 'Masana bak · Altın halka görününce başparmak ve işaret parmağını birleştir'
              : en
                ? 'Tap the spot on the table where you want to anchor the control desk'
                : 'Masanın üstünde kumanda ünitesini sabitlemek istediğin noktaya dokun'}
        </div>
      )}

      {/* Optional Quest 3S Bare-Hand Guide Drawer */}
      {showQuestGuide && (
        <div className="absolute top-14 sm:top-16 right-2 sm:right-3 z-30 w-[min(360px,calc(100%-1rem))] max-h-[calc(100%-5rem)] overflow-y-auto p-3.5 sm:p-4 rounded-2xl bg-[#0F172A]/96 border border-[#F59E0B]/35 text-xs text-[#E2E8F0] space-y-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[#FCD34D]">
              <Hand className="w-4 h-4" />
              <span>
                {en ? 'Controller-Free Quest 3S MR' : 'Kumandasız El Takibiyle Quest 3S MR'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuestGuide(false)}
              aria-label={en ? 'Close' : 'Kapat'}
              className="p-1 text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {en ? (
            <>
              <p className="text-[#CBD5E1] leading-relaxed">
                You can put your Quest 3S controllers aside! All 18 levels and 3D instruments work
                with <strong>bare-hand finger touch</strong>, and your progress stays synced with the main app:
              </p>
              <ul className="space-y-1.5 text-[#CBD5E1] list-disc pl-4">
                <li>
                  <strong>Unlock Levels (Exam Mode):</strong> Tap the 3D <em>🎓 Exam</em> button and pass with 80% to unlock locked levels in both VR and the 2D path.
                </li>
                <li>
                  <strong>Finger Poke:</strong> Poke the 3D <em>☰ Levels</em> board, A/B/C/D answer pads, 3D piano keys, and 3D drum pad with your index finger.
                </li>
                <li>
                  <strong>Pinch &amp; Drop:</strong> In Melodic Dictation and Free Staff, pinch notes with your thumb and index finger and drop them onto the 3D staff.
                </li>
                <li>
                  <strong>Wall or Floating Whiteboard:</strong> Keep the button desk right under your hands while the giant music whiteboard floats across the room—or tap <em>🪧 Wall</em> to mount it flush on any wall!
                </li>
                <li>
                  <strong>Celebration FX:</strong> Correct answers light up the stage with applause, 3D fireworks, and golden stars!
                </li>
              </ul>
            </>
          ) : (
            <>
              <p className="text-[#CBD5E1] leading-relaxed">
                Quest 3S kumandalarını kenara bırakabilirsin! Tüm 18 seviye ve 3D aletler doğrudan{' '}
                <strong>çıplak el ve parmak dokunuşuyla</strong> çalışır ve ilerlemen ana uygulama ile ortak senkronize olur:
              </p>
              <ul className="space-y-1.5 text-[#CBD5E1] list-disc pl-4">
                <li>
                  <strong>Kilit Açma (Test Modu):</strong> 3D masadaki <em>🎓 Test</em> tuşuyla bölüm sonu testini (%80) geç, kilitli seviyeler hem VR hem ana haritada anında açılsın.
                </li>
                <li>
                  <strong>Parmakla Dokun:</strong> 3D <em>☰ Seviyeler</em> panosu, A/B/C/D şıkları, 3D
                  piyano tuşları ve 3D ritim vuruş pedine işaret parmağınla dokun.
                </li>
                <li>
                  <strong>Tut ve Bırak (Pinch):</strong> Ezgi Diktesi ve Serbest Dizek&apos;te notaları
                  başparmak-işaret parmağınla tutup karşıdaki büyük beyaz tahtaya doğrultup bırak.
                </li>
                <li>
                  <strong>Duvar veya Havada Tahta:</strong> Kumanda masası elinin altında kalırken büyük beyaz dizek tahtası karşıda havada durur; <em>🪧 Duvar</em> tuşuyla odanın duvarına asabilirsin.
                </li>
                <li>
                  <strong>Kutlama Efektleri:</strong> Doğru bildiğinde alkışlar, 3D havai fişekler ve
                  yıldızlar sahneyi aydınlatır!
                </li>
              </ul>
            </>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Dock — PianoVision Obsidian Spatial Glass */}
      <div className="pointer-events-none absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(880px,calc(100%-0.75rem))] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1 px-3.5 py-1 rounded-t-xl bg-[#0A0F1A]/90 border border-b-0 border-white/14 text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#E2C07D]" />
              <span>{en ? 'Show Controls' : 'Kontrolleri Göster'}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#E2C07D]" />
              <span>{en ? 'Hide Controls' : 'Kontrolleri Gizle'}</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full p-2 sm:p-2.5 mland:p-1.5 rounded-2xl bg-[#0A0F1A]/92 border border-white/14 space-y-1.5 sm:space-y-2">
            {/* Row 1: All 18 Levels + Free Staff Quick Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 touch-pan-x">
              <button
                type="button"
                onClick={() => sceneRef.current?.toggleExerciseMenu()}
                className={`min-h-[32px] sm:min-h-[34px] px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors ${
                  snapshot?.isMenuOpen
                    ? 'bg-white/16 border-white/40 text-white'
                    : 'bg-[#121928] border-white/14 text-[#E2E8F0]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#E2C07D]" />
                <span>{en ? '3D Menu' : '3D Menü'}</span>
              </button>

              {mrCatalog.map((item) => {
                const active = (snapshot?.exerciseId ?? 1) === item.id;
                const unlocked = isLevelUnlocked(item.id);
                const passed =
                  item.id !== 'free' && Boolean(progress.levels[item.id]?.examPassed);
                return (
                  <button
                    key={String(item.id)}
                    type="button"
                    onClick={() => handleSelectExercise(item.id)}
                    title={
                      unlocked
                        ? `${item.shortCode} ${item.label}`
                        : en
                          ? 'Unlocks by passing the previous level exam'
                          : 'Önceki seviyenin testini geçerek açılır'
                    }
                    className={`min-h-[32px] sm:min-h-[34px] px-2.5 rounded-xl text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-colors ${
                      !unlocked
                        ? 'bg-[#0C121E] text-[#64748B] border border-white/6 opacity-70'
                        : active
                          ? 'bg-[#E2C07D] text-[#090D16] font-semibold'
                          : 'bg-[#121928] text-[#CBD5E1] hover:text-white border border-white/10'
                    }`}
                  >
                    {!unlocked ? (
                      <Lock className="w-3 h-3 text-[#64748B] shrink-0" />
                    ) : passed ? (
                      <Check
                        className={`w-3 h-3 shrink-0 ${
                          active ? 'text-[#090D16]' : 'text-[#34D399]'
                        }`}
                      />
                    ) : (
                      <span className="font-mono opacity-75">{item.shortCode}</span>
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Active Exercise Audio, Mode & Spatial Controls */}
            <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap touch-pan-x">
              <div className="flex items-center gap-1.5 shrink-0">
                {snapshot?.exerciseId !== 'free' && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.toggleMode()}
                    className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 border whitespace-nowrap ${
                      isExamMode
                        ? 'bg-[#2C2416] border-[#E2C07D]/70 text-[#FEF3C7]'
                        : 'bg-[#121928] border-white/14 text-[#E2E8F0]'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-[#E2C07D]" />
                    <span>
                      {isExamMode
                        ? en
                          ? 'Practice'
                          : 'Egzersiz'
                        : en
                          ? 'Exam'
                          : 'Test'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => sceneRef.current?.playCurrentAudio('default')}
                  className="min-h-[36px] px-3 rounded-xl bg-[#E2C07D] text-[#090D16] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{en ? 'Listen' : 'Dinle'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    snapshot?.questionKind === 'dictation' || snapshot?.exerciseId === 'free'
                      ? sceneRef.current?.playUserPlacedNotes()
                      : sceneRef.current?.playCurrentAudio('slow')
                  }
                  className="min-h-[36px] px-2.5 rounded-xl bg-[#121928] border border-white/14 text-[#E2E8F0] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 text-[#7DD3FC]" />
                  <span>
                    {snapshot?.questionKind === 'dictation' || snapshot?.exerciseId === 'free'
                      ? en
                        ? 'Play Mine'
                        : 'Yazdığımı Çal'
                      : en
                        ? 'Slow'
                        : 'Yavaş'}
                  </span>
                </button>

                {showCheckButton && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.checkCurrentAnswer()}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#0C2B26] border border-[#34D399]/55 text-[#ECFDF5] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    <span>
                      {snapshot?.questionKind === 'rhythm'
                        ? en
                          ? 'Repeat'
                          : 'Tekrarla'
                        : en
                          ? 'Check'
                          : 'Kontrol'}
                    </span>
                  </button>
                )}

                {showClearButton && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.clearCurrentWork()}
                    aria-label={en ? 'Clear selection' : 'Seçimi temizle'}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#121928] border border-white/12 text-[#CBD5E1] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{en ? 'Clear' : 'Sil'}</span>
                  </button>
                )}

                {snapshot?.canSkipQuestion && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.skipCurrentQuestion()}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#121928] border border-white/14 text-[#CBD5E1] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5 text-[#94A3B8]" />
                    <span>{en ? 'Skip' : 'Atla'}</span>
                  </button>
                )}

                {snapshot?.canRetryQuestion && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.retryCurrentQuestion()}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#121928] border border-[#E2C07D]/45 text-[#F8FAFC] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#E2C07D]" />
                    <span>{en ? 'Retry' : 'Tekrar'}</span>
                  </button>
                )}

                {canAdvanceQuestion && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.nextQuestion()}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#121928] border border-white/14 text-[#F8FAFC] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5 text-[#E2C07D]" />
                    <span>
                      {isExamMode
                        ? snapshot?.examQuestionNumber === snapshot?.examTotalQuestions
                          ? en
                            ? 'Results'
                            : 'Sonuç'
                          : en
                            ? 'Next'
                            : 'Sonraki'
                        : en
                          ? 'New'
                          : 'Yeni Soru'}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => sceneRef.current?.toggleMiyo()}
                  aria-label={en ? 'Show or hide Miyo mascot' : 'Miyo maskotunu göster veya gizle'}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                    snapshot?.showMiyo === false
                      ? 'bg-[#0C121E] border-white/10 text-[#64748B]'
                      : 'bg-[#121928] border-white/16 text-[#E2E8F0]'
                  }`}
                >
                  <Cat className="w-3.5 h-3.5 text-[#E2C07D]" />
                  <span>Miyo</span>
                </button>

                <button
                  type="button"
                  onClick={() => sceneRef.current?.toggleStageAtmosphere()}
                  aria-label={
                    en
                      ? 'Switch between studio gallery and clean MR view'
                      : 'Stüdyo sahnesi veya sade MR görünümü arasında geç'
                  }
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                    snapshot?.stageAtmosphere === 'concert'
                      ? 'bg-[#182032] border-white/22 text-[#F8FAFC]'
                      : 'bg-[#121928] border-white/12 text-[#CBD5E1]'
                  }`}
                >
                  <LampCeiling className="w-3.5 h-3.5 text-[#E2C07D]" />
                  <span>
                    {snapshot?.stageAtmosphere === 'concert'
                      ? en
                        ? 'Studio'
                        : 'Stüdyo'
                      : en
                        ? 'Clean MR'
                        : 'Sade MR'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => sceneRef.current?.toggleBoardPlacementMode()}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                    snapshot?.isBoardPlacementMode
                      ? 'bg-[#2C2416] border-[#E2C07D] text-[#FEF3C7]'
                      : snapshot?.boardMode === 'wall'
                        ? 'bg-[#0C2B26] border-[#34D399]/55 text-[#ECFDF5]'
                        : 'bg-[#121928] border-[#7DD3FC]/35 text-[#E0F2FE]'
                  }`}
                >
                  <Frame className="w-3.5 h-3.5" />
                  <span>
                    {snapshot?.isBoardPlacementMode
                      ? en
                        ? 'Cancel'
                        : 'İptal'
                      : snapshot?.boardMode === 'wall'
                        ? en
                          ? 'Move Wall'
                          : 'Duvarı Değiştir'
                        : en
                          ? 'Mount Wall'
                          : 'Duvara As'}
                  </span>
                </button>

                {snapshot?.boardMode === 'wall' && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.setBoardFloating()}
                    className="min-h-[36px] px-2.5 rounded-xl border bg-[#121928] border-white/14 text-[#E0F2FE] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#7DD3FC]" />
                    <span>{en ? 'Float' : 'Havada'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => sceneRef.current?.togglePlacementMode()}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                    snapshot?.isPlacementMode
                      ? 'bg-[#2C2416] border-[#E2C07D] text-[#FEF3C7]'
                      : 'bg-[#121928] border-white/14 text-[#E2E8F0]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5 text-[#E2C07D]" />
                  <span>{en ? 'Place Desk' : 'Masa Seç'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    sceneRef.current?.triggerCelebrationShow(
                      en
                        ? 'Awesome! Fireworks lit up the studio!'
                        : 'Harika! Kutlama ışıkları stüdyoyu aydınlattı!'
                    )
                  }
                  aria-label={en ? 'Test celebration' : 'Kutlama efekti'}
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#121928] border border-white/12 text-[#E2C07D] flex items-center justify-center"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </button>

                {!snapshot?.isXRSessionActive && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.resetCameraView()}
                    aria-label={en ? 'Reset camera' : 'Kamerayı sıfırla'}
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-[#121928] border border-white/12 text-[#CBD5E1] flex items-center justify-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
