import { useEffect, useState } from 'react';

/**
 * Captures the browser's "beforeinstallprompt" event (Chrome/Edge/Android)
 * so a button in our own UI can trigger the install flow, instead of
 * relying on the browser's own mini-infobar. This event is never fired on
 * iOS Safari, and never fires again once the app is already installed -
 * components using this hook should handle both of those with their own
 * fallback messaging (see InstallAppCard).
 */
export default function useInstallPrompt() {
  const [deferredEvent, setDeferredEvent] = useState(null);
  const [installed, setInstalled] = useState(
    () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  );

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredEvent(e);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredEvent(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredEvent) return false;
    deferredEvent.prompt();
    const { outcome } = await deferredEvent.userChoice;
    setDeferredEvent(null);
    return outcome === 'accepted';
  };

  return { canInstall: Boolean(deferredEvent), installed, promptInstall };
}
