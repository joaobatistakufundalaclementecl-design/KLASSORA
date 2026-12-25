import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  const isIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();
  const isDevOrPreview =
    import.meta.env.DEV ||
    window.location.hostname === 'localhost' ||
    window.location.hostname.includes('ais-dev-') ||
    isIframe;

  if (isDevOrPreview) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        if (registrations.length > 0) {
          await Promise.all(registrations.map((reg) => reg.unregister()));
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((key) => caches.delete(key)));
        }
        if (hadController) {
          const reloadKey = 'klassora_sw_flushed_v1';
          try {
            if (!window.sessionStorage.getItem(reloadKey)) {
              window.sessionStorage.setItem(reloadKey, '1');
              window.location.reload();
            }
          } catch {
            // ignore storage restriction
          }
        }
      })
      .catch(() => {
        // ignore SW cleanup errors
      });
  } else {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignorar falha de registo do Service Worker em ambientes restritos
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
