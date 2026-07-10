import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { toast } from 'react-toastify';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { useAuth } from '../../context/AuthContext';
import { resendVerificationRequest } from '../../api/auth';

export default function AppLayout({ title, children }) {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [resending, setResending] = useState(false);

  const showVerifyBanner = user?.isEmailVerified === false && !bannerDismissed;

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await resendVerificationRequest();
      toast.success(res?.data?.message || 'Verification email sent.');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Could not resend verification email. Please try again.';
      toast.error(msg);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />
      <div className="main-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} title={title} />
        {showVerifyBanner && (
          <div className="alert alert-warning py-2 small d-flex justify-content-between align-items-center mb-0 rounded-0" role="alert">
            <span>Please verify your email address to access all features.</span>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={handleResend}
                disabled={resending}
              >
                {resending ? 'Sending…' : 'Resend verification email'}
              </button>
              <button
                type="button"
                className="btn-close"
                aria-label="Dismiss"
                onClick={() => setBannerDismissed(true)}
              />
            </div>
          </div>
        )}
        <main className="page-content">
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
}
