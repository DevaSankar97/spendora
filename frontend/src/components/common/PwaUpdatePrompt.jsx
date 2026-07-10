import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from 'react-toastify';

// Mounted once at the app root. Handles two things the service worker can
// tell us about: the app is now cached and usable offline (one-time,
// quiet toast), and a new version has been deployed and is waiting to
// take over (a persistent toast with a manual "Reload" button - we never
// force-reload out from under someone mid-edit).
export default function PwaUpdatePrompt() {
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        // Re-check for a new deploy periodically while the tab stays open,
        // since a service worker otherwise only updates on next full load.
        setInterval(() => registration.update(), 60 * 60 * 1000);
      }
    },
  });

  useEffect(() => {
    if (offlineReady) {
      toast.info('Ledger is ready to work offline.');
    }
  }, [offlineReady]);

  useEffect(() => {
    if (!needRefresh) return;
    toast.info(
      <div className="d-flex align-items-center justify-content-between gap-3">
        <span>A new version is available.</span>
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => updateServiceWorker(true)}>
          Reload
        </button>
      </div>,
      { autoClose: false, closeOnClick: false }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needRefresh]);

  return null;
}
