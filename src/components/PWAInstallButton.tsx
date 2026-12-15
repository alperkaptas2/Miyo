import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="btn-gold-ghost min-h-[48px] px-5 py-3 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <>
            <Download className="w-4 h-4" />
            <span>Uygulamayı Kur</span>
          </>
        ) : (
          <>
            <Smartphone className="w-4 h-4" />
            <span>Telefona Kur</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/75 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl card-atelier p-6 sm:p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#FBBF24]">Çevrimdışı & Tam Ekran</div>
                <h3
                  id="pwa-guide-title"
                  className="font-editorial text-2xl font-semibold text-[#F8F6F1] mt-0.5"
                >
                  MİYO’yu Telefonuna Kur
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Kapat"
                className="btn-surface min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-[#F8F6F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-sm text-[#CBD5E1] leading-relaxed">
              {isIOS ? (
                <div className="rounded-2xl card-recessed p-4 space-y-2">
                  <div className="font-semibold text-[#F8F6F1]">iPhone / iPad (Safari)</div>
                  <p className="text-xs sm:text-sm text-[#94A3B8]">
                    1. Safari alt menüsündeki <strong className="text-[#F8F6F1]">Paylaş</strong> simgesine dokun.
                    <br />
                    2. Aşağı kaydırıp <strong className="text-[#F8F6F1]">Ana Ekrana Ekle</strong> seçeneğini seç.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl card-recessed p-4 space-y-2">
                  <div className="font-semibold text-[#F8F6F1]">Android (Chrome)</div>
                  <p className="text-xs sm:text-sm text-[#94A3B8]">
                    1. Paylaşılan uygulama bağlantısını telefonunda Chrome ile aç.
                    <br />
                    2. Sağ üstteki <strong className="text-[#F8F6F1]">⋮</strong> menüsünden{' '}
                    <strong className="text-[#F8F6F1]">Uygulamayı yükle</strong> veya{' '}
                    <strong className="text-[#F8F6F1]">Ana ekrana ekle</strong> seçeneğine dokun.
                  </p>
                </div>
              )}

              <div className="rounded-2xl card-recessed p-4 space-y-1.5">
                <div className="font-semibold text-[#F8F6F1]">APK Dosyası Olarak İndirmek İçin</div>
                <p className="text-xs sm:text-sm text-[#94A3B8]">
                  Uygulamayı herkese açık bir adrese yayınlayıp{' '}
                  <span className="font-mono text-[#FCD34D]">pwabuilder.com</span> üzerinden tek tıkla Android{' '}
                  <span className="font-mono text-[#F8F6F1]">.apk</span> paketi üretebilirsin.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="btn-gold w-full min-h-[46px] rounded-xl text-sm"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#18233B] border border-[#F59E0B]/45 px-3.5 py-2 text-xs font-medium text-[#F8FAFC] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
      <span>Çevrimdışı Mod · Piyano ve egzersizler aktif</span>
    </div>
  );
};
