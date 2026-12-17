import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Glasses,
  Hand,
  Info,
  LampCeiling,
  LayoutGrid,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { MiyoMRScene } from '../mr/MiyoMRScene';
import { MR_EXERCISE_CATALOG, MRExerciseId, MRSceneStateSnapshot } from '../mr/mrMusicData';

export const MRStudioScreen: React.FC = () => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MiyoMRScene | null>(null);

  const [snapshot, setSnapshot] = useState<MRSceneStateSnapshot | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showQuestGuide, setShowQuestGuide] = useState(false);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const mrScene = new MiyoMRScene(mountEl, (next) => {
      setSnapshot(next);
    });
    sceneRef.current = mrScene;

    return () => {
      mrScene.dispose();
      sceneRef.current = null;
    };
  }, []);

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
    sceneRef.current?.selectExercise(id, true);
  };

  const showCheckButton =
    snapshot?.exerciseId === 7 ||
    snapshot?.exerciseId === 8 ||
    (snapshot?.exerciseId === 2 && snapshot?.questionKind === 'rhythm') ||
    snapshot?.exerciseId === 'free';

  const showClearButton =
    snapshot?.exerciseId === 7 ||
    snapshot?.exerciseId === 8 ||
    snapshot?.exerciseId === 'free';

  return (
    <section
      ref={overlayRef}
      aria-label="MİYO Quest 3S MR Konservatuvar Masası"
      className="relative w-full h-[calc(100dvh-124px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-136px)] mland:h-[calc(100dvh-58px-env(safe-area-inset-top))] min-h-[300px] sm:min-h-[440px] mland:min-h-[240px] rounded-2xl overflow-hidden border border-[#F8F6F1]/10 bg-[#0B1221]"
    >
      {/* Isolated WebGL / WebXR Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* Minimal Top Bar (solid rgba surface, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex items-center gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#0B1221]/92 border border-[#F8F6F1]/12 min-w-0">
          <Glasses className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F59E0B] shrink-0" />
          <div className="text-[11px] sm:text-xs leading-tight truncate">
            <span className="font-semibold text-[#F8F6F1]">
              {snapshot?.exerciseTitle ?? 'MİYO MR Masası'}
            </span>
            <span className="text-[#94A3B8] hidden xs:inline">
              {' '}
              · {snapshot?.isXRSessionActive ? 'Quest 3S MR' : '3D Masa'}
            </span>
            {snapshot?.handTrackingActive && (
              <span className="text-[#38BDF8] hidden sm:inline"> · El Takibi Açık</span>
            )}
            {snapshot && snapshot.solvedCount > 0 && (
              <span className="text-[#34D399] font-mono tabular-nums">
                {' '}
                · {snapshot.solvedCount} doğru
              </span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleToggleQuestMR()}
            className={`min-h-[36px] sm:min-h-[40px] mland:min-h-[34px] px-2.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              snapshot?.isXRSessionActive
                ? 'bg-[#F43F5E]/90 border-[#FB7185] text-white'
                : snapshot?.isXRSupported
                  ? 'bg-[#F59E0B] border-[#FCD34D] text-[#0F172A]'
                  : 'bg-[#152036]/95 border-[#F59E0B]/40 text-[#FCD34D]'
            }`}
          >
            <Glasses className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>
              {snapshot?.isXRSessionActive ? (
                "MR'dan Çık"
              ) : snapshot?.isXRSupported ? (
                <>
                  <span className="hidden xs:inline">Quest 3S </span>MR&apos;a Gir
                </>
              ) : (
                <>
                  <span className="hidden xs:inline">Quest 3S </span>Rehber
                </>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuestGuide((v) => !v)}
            aria-label="Quest 3S el takibi rehberi"
            className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] mland:min-h-[34px] mland:min-w-[34px] rounded-xl bg-[#0B1221]/92 border border-[#F8F6F1]/12 text-[#CBD5E1] flex items-center justify-center"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Placement Mode Instruction */}
      {snapshot?.isPlacementMode && (
        <div className="pointer-events-none absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#78350F]/95 border border-[#F59E0B] text-[11px] sm:text-xs font-medium text-[#FEF3C7] text-center">
          {snapshot.isXRSessionActive
            ? 'Masana bak · Altın halka görününce başparmak ve işaret parmağını birleştir'
            : 'Masanın üstünde sabitlemek istediğin noktaya dokun'}
        </div>
      )}

      {/* Optional Quest 3S Bare-Hand Guide Drawer */}
      {showQuestGuide && (
        <div className="absolute top-14 sm:top-16 right-2 sm:right-3 z-30 w-[min(360px,calc(100%-1rem))] max-h-[calc(100%-5rem)] overflow-y-auto p-3.5 sm:p-4 rounded-2xl bg-[#0F172A]/96 border border-[#F59E0B]/35 text-xs text-[#E2E8F0] space-y-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[#FCD34D]">
              <Hand className="w-4 h-4" />
              <span>Kumandasız El Takibiyle Quest 3S MR</span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuestGuide(false)}
              aria-label="Kapat"
              className="p-1 text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[#CBD5E1] leading-relaxed">
            Quest 3S kumandalarını kenara bırakabilirsin! Tüm 10 egzersiz ve 3D aletler doğrudan{' '}
            <strong>çıplak el ve parmak dokunuşuyla</strong> çalışır:
          </p>
          <ul className="space-y-1.5 text-[#CBD5E1] list-disc pl-4">
            <li>
              <strong>Parmakla Dokun:</strong> 3D <em>☰ Egzersizler</em> panosu, A/B/C/D şıkları, 3D
              piyano tuşları ve 3D ritim vuruş pedine işaret parmağınla dokun.
            </li>
            <li>
              <strong>Tut ve Bırak (Pinch):</strong> Ezgi Diktesi ve Serbest Dizek&apos;te notaları
              başparmak-işaret parmağınla tutup 3D dizeğe bırak.
            </li>
            <li>
              <strong>Kutlama Efektleri:</strong> Doğru bildiğinde Miyo miyavlar, 3D havai fişekler,
              yıldızlar ve pop-up kutlamalar patlar!
            </li>
          </ul>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div className="pointer-events-none absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(860px,calc(100%-0.75rem))] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1 px-3 py-1 rounded-t-xl bg-[#0B1221]/92 border border-b-0 border-[#F8F6F1]/14 text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Kontrolleri Göster</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Kontrolleri Gizle</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full p-2 sm:p-2.5 mland:p-1.5 rounded-2xl bg-[#0B1221]/94 border border-[#F8F6F1]/14 space-y-1.5 sm:space-y-2">
            {/* Row 1: All 9 Exercises + Serbest Quick Strip (Scrollable on small screens) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 touch-pan-x">
              <button
                type="button"
                onClick={() => sceneRef.current?.toggleExerciseMenu()}
                className={`min-h-[32px] sm:min-h-[34px] px-2.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors ${
                  snapshot?.isMenuOpen
                    ? 'bg-[#6366F1] border-[#A5B4FC] text-white'
                    : 'bg-[#1E1B4B] border-[#818CF8]/45 text-[#E0E7FF]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>3D Menü</span>
              </button>

              {MR_EXERCISE_CATALOG.map((item) => {
                const active = (snapshot?.exerciseId ?? 1) === item.id;
                return (
                  <button
                    key={String(item.id)}
                    type="button"
                    onClick={() => handleSelectExercise(item.id)}
                    className={`min-h-[32px] sm:min-h-[34px] px-2.5 rounded-lg text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#F59E0B] text-[#0F172A] font-semibold'
                        : 'bg-[#152036] text-[#CBD5E1] hover:text-white border border-[#F8F6F1]/8'
                    }`}
                  >
                    <span className="font-mono opacity-80 mr-1">{item.shortCode}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Active Exercise Audio & Tabletop Controls (single-line scrollable on mobile to preserve 3D viewport) */}
            <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap touch-pan-x">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => sceneRef.current?.playCurrentAudio('default')}
                  className="min-h-[36px] px-3 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Dinle</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    snapshot?.exerciseId === 8 || snapshot?.exerciseId === 'free'
                      ? sceneRef.current?.playUserPlacedNotes()
                      : sceneRef.current?.playCurrentAudio('slow')
                  }
                  className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#38BDF8]/35 text-[#E0F2FE] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>
                    {snapshot?.exerciseId === 8 || snapshot?.exerciseId === 'free'
                      ? 'Yazdığımı Çal'
                      : 'Yavaş'}
                  </span>
                </button>

                {showCheckButton && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.checkCurrentAnswer()}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#065F46] border border-[#34D399]/50 text-[#ECFDF5] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{snapshot?.questionKind === 'rhythm' ? 'Tekrarla' : 'Kontrol'}</span>
                  </button>
                )}

                {showClearButton && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.clearCurrentWork()}
                    aria-label="Seçimi temizle"
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/12 text-[#CBD5E1] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Sil</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => sceneRef.current?.nextQuestion()}
                  className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/12 text-[#F8F6F1] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5 text-[#C084FC]" />
                  <span>Yeni Soru</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    sceneRef.current?.triggerCelebrationShow('Miyav! Havai fişekler patladı!')
                  }
                  aria-label="Havai fişek kutlamasını dene"
                  className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#F59E0B]/35 text-[#FCD34D] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Fişek Test</span>
                </button>

                <button
                  type="button"
                  onClick={() => sceneRef.current?.toggleStageAtmosphere()}
                  aria-label="Konser salonu veya sade MR görünümü arasında geç"
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                    snapshot?.stageAtmosphere === 'concert'
                      ? 'bg-[#312E81] border-[#818CF8]/60 text-[#E0E7FF]'
                      : 'bg-[#152036] border-[#F8F6F1]/12 text-[#CBD5E1]'
                  }`}
                >
                  <LampCeiling className="w-3.5 h-3.5 text-[#FCD34D]" />
                  <span>{snapshot?.stageAtmosphere === 'concert' ? 'Konser Sahnesi' : 'Sade MR'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => sceneRef.current?.togglePlacementMode()}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-medium flex items-center gap-1 whitespace-nowrap ${
                    snapshot?.isPlacementMode
                      ? 'bg-[#78350F] border-[#F59E0B] text-[#FEF3C7]'
                      : 'bg-[#152036] border-[#F8F6F1]/12 text-[#FCD34D]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Masa Seç</span>
                </button>

                {!snapshot?.isXRSessionActive && (
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.resetCameraView()}
                    aria-label="Kamerayı sıfırla"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-[#152036] border border-[#F8F6F1]/12 text-[#CBD5E1] flex items-center justify-center"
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
