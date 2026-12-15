import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Glasses,
  Info,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { MiyoMRScene } from '../mr/MiyoMRScene';
import { MRGameMode, MRSceneStateSnapshot } from '../mr/mrMusicData';

const MODE_LABELS: Array<{ id: MRGameMode; label: string }> = [
  { id: 'interval', label: 'Aralık' },
  { id: 'dictation', label: 'Ezgi' },
  { id: 'free', label: 'Serbest' },
];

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

  return (
    <section
      ref={overlayRef}
      aria-label="MİYO Quest 3S MR Masası"
      className="relative w-full h-[calc(100dvh-136px)] min-h-[480px] rounded-2xl overflow-hidden border border-[#F8F6F1]/10 bg-[#0B1221]"
    >
      {/* Isolated WebGL / WebXR Canvas Container (zero sibling DOM mutations) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top-Left Header Bar (solid/translucent rgba, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0B1221]/92 border border-[#F8F6F1]/12">
          <Glasses className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <div className="text-xs leading-tight">
            <span className="font-semibold text-[#F8F6F1]">MİYO MR Masası</span>
            <span className="text-[#94A3B8]">
              {' '}
              · {snapshot?.isXRSessionActive ? 'Quest 3S Passthrough' : '3D Masa Önizleme'}
            </span>
            {snapshot && snapshot.solvedCount > 0 && (
              <span className="text-[#34D399] font-mono"> · {snapshot.solvedCount} doğru</span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleQuestMR()}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
              snapshot?.isXRSessionActive
                ? 'bg-[#F43F5E]/90 border-[#FB7185] text-white'
                : snapshot?.isXRSupported
                  ? 'bg-[#F59E0B] border-[#FCD34D] text-[#0F172A]'
                  : 'bg-[#152036]/95 border-[#F59E0B]/40 text-[#FCD34D]'
            }`}
          >
            <Glasses className="w-4 h-4" />
            <span>
              {snapshot?.isXRSessionActive
                ? "MR'dan Çık"
                : snapshot?.isXRSupported
                  ? "Quest 3S MR'a Gir"
                  : 'Quest 3S Rehberi'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuestGuide((v) => !v)}
            aria-label="Quest 3S kullanım bilgisi"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0B1221]/92 border border-[#F8F6F1]/12 text-[#CBD5E1] flex items-center justify-center"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Placement Mode Banner */}
      {snapshot?.isPlacementMode && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#78350F]/95 border border-[#F59E0B] text-xs font-medium text-[#FEF3C7] whitespace-nowrap">
          {snapshot.isXRSessionActive
            ? 'Masana bak · Altın halka görününce parmağını birleştir'
            : 'Masanın üstünde sabitlemek istediğin noktaya tıkla'}
        </div>
      )}

      {/* Optional Quest 3S Usage Info Card (dismissible) */}
      {showQuestGuide && (
        <div className="absolute top-16 right-3 z-30 w-[min(340px,90vw)] p-4 rounded-2xl bg-[#0F172A]/96 border border-[#F59E0B]/35 text-xs text-[#E2E8F0] space-y-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[#FCD34D]">
              <Sparkles className="w-4 h-4" />
              <span>Quest 3S MR Nasıl Kullanılır?</span>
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
            <strong>Meta Quest 3S</strong> gözlükteki tarayıcıdan bu sayfayı açıp{' '}
            <strong>&ldquo;Quest 3S MR&apos;a Gir&rdquo;</strong> tuşuna bastığında gerçek masanı
            renkli passthrough ile görürsün.
          </p>
          <ul className="space-y-1 text-[#CBD5E1] list-disc pl-4">
            <li>Altın halka masana oturunca parmağını birleştirip dizeği ve Miyo&apos;yu sabitle.</li>
            <li>Öndeki tepsiden notaları elinle tutup (pinch) 3D dizekteki çizgilere bırak.</li>
            <li>Miyo&apos;ya dokunursan sevinir; tüm ipuçları üstündeki konuşma balonundan çıkar.</li>
          </ul>
          <p className="text-[#94A3B8]">
            Şu an bilgisayar/telefonda 3D önizlemedesin: notaları fareyle veya parmakla sürükleyip
            dizeğe bırakarak hemen deneyebilirsin.
          </p>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Mid-Screen Occlusion) */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(780px,94vw)] flex flex-col items-center">
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1.5 px-3 py-1 rounded-t-xl bg-[#0B1221]/92 border border-b-0 border-[#F8F6F1]/14 text-[11px] font-medium text-[#CBD5E1] flex items-center gap-1"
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
          <div className="pointer-events-auto w-full p-2.5 rounded-2xl bg-[#0B1221]/94 border border-[#F8F6F1]/14 flex flex-wrap items-center justify-between gap-2">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#152036] border border-[#F8F6F1]/8">
              {MODE_LABELS.map((m) => {
                const active = (snapshot?.mode ?? 'interval') === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => sceneRef.current?.setMode(m.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#F59E0B] text-[#0F172A]'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Primary Ear-Training & Tabletop Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => sceneRef.current?.playChallengeAudio()}
                className="min-h-[36px] px-3 rounded-xl bg-[#F59E0B] text-[#0F172A] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Dinle</span>
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.playUserPlacedNotes()}
                className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#38BDF8]/35 text-[#E0F2FE] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Çal</span>
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.checkAnswer()}
                className="min-h-[36px] px-2.5 rounded-xl bg-[#065F46] border border-[#34D399]/50 text-[#ECFDF5] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Kontrol</span>
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.clearPlacedNotes()}
                aria-label="Dizeği temizle"
                className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/12 text-[#CBD5E1] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sil</span>
              </button>

              <button
                type="button"
                onClick={() => sceneRef.current?.nextChallenge()}
                className="min-h-[36px] px-2.5 rounded-xl bg-[#152036] border border-[#F8F6F1]/12 text-[#F8F6F1] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>Yeni</span>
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
        )}
      </div>
    </section>
  );
};
