import { toast } from 'react-toastify';
import useInstallPrompt from '../../hooks/useInstallPrompt';

const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent);

export default function InstallAppCard() {
  const { canInstall, installed, promptInstall } = useInstallPrompt();

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) toast.success('Installed - look for Ledger on your home screen.');
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="h6 display-font mb-2">Install app</h2>
        {installed ? (
          <div className="text-muted small">You're already using Ledger as an installed app.</div>
        ) : canInstall ? (
          <>
            <div className="text-muted small mb-3">
              Add Ledger to your home screen for a full-screen, app-like experience - opens with no browser bar, and works offline for pages you've already visited.
            </div>
            <button type="button" className="btn btn-secondary" onClick={handleInstall}>Install Ledger</button>
          </>
        ) : isIos() ? (
          <div className="text-muted small">On iPhone/iPad: tap the Share icon in Safari, then "Add to Home Screen".</div>
        ) : (
          <div className="text-muted small">Your browser doesn't support one-click install here - look for "Add to Home Screen" or "Install app" in your browser's menu.</div>
        )}
      </div>
    </div>
  );
}
