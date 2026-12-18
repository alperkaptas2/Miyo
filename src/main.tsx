import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

const isCapacitorNative = Boolean(
  (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
);
const isAiStudioPreviewHost =
  typeof window !== 'undefined' && /^ais-(dev|pre)-/i.test(window.location.hostname);

if (!isCapacitorNative && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD && !isAiStudioPreviewHost) {
    let lastUpdateCheckAt = Date.now();
    void import('virtual:pwa-register').then(({registerSW}) => {
      const updateSW = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              const now = Date.now();
              if (now - lastUpdateCheckAt >= 5 * 60 * 1000) {
                lastUpdateCheckAt = now;
                registration.update().catch(() => {});
              }
            }
          });
        },
        onNeedRefresh() {
          updateSW(true);
        },
      });
    });
  } else {
    // Clean up any stale service worker on dev or AI Studio preview hosts so it never triggers precache bursts
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          void reg.unregister();
        });
      })
      .catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
