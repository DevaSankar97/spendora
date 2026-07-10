import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { verifyEmailRequest, resendVerificationRequest } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/common/Spinner';

export default function VerifyEmail() {
  const { token } = useParams();
  const { user } = useAuth();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [resending, setResending] = useState(false);
  const calledRef = useRef(false);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    let active = true;
    (async () => {
      try {
        const res = await verifyEmailRequest(token);
        if (!active) return;
        setMessage(res?.data?.message || 'Your email has been verified successfully.');
        setStatus('success');
      } catch (err) {
        if (!active) return;
        setMessage(err?.response?.data?.message || 'This verification link is invalid or has expired.');
        setStatus('error');
      }
    })();

    return () => {
      active = false;
    };
  }, [token]);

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
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-dot" style={{ background: 'var(--accent)', width: 10, height: 10, borderRadius: 3, display: 'inline-block' }} />
          Ledger
        </div>

        {status === 'loading' && (
          <>
            <p className="text-muted mb-4">Verifying your email…</p>
            <Spinner label="Verifying…" />
          </>
        )}

        {status === 'success' && (
          <>
            <div className="alert alert-success py-2 small" role="alert">
              {message}
            </div>
            <Link to={user ? '/dashboard' : '/login'} className="btn btn-secondary w-100 mt-2">
              {user ? 'Go to dashboard' : 'Sign in'}
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="alert alert-danger py-2 small" role="alert">
              {message}
            </div>
            {user ? (
              <button
                type="button"
                className="btn btn-secondary w-100 mt-2"
                onClick={handleResend}
                disabled={resending}
              >
                {resending ? 'Sending…' : 'Resend verification email'}
              </button>
            ) : (
              <p className="text-center text-muted small mt-4 mb-0">
                <Link to="/login">Back to sign in</Link>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
