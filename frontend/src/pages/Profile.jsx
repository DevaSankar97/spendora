import { useState } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { updateProfile, changePassword } from '../api/auth';
import { SUPPORTED_CURRENCIES } from '../utils/format';
import InstallAppCard from '../components/common/InstallAppCard';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    currency: user?.currency || 'INR',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileChange = (e) => setProfileForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const handlePwChange = (e) => setPwForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submitProfile = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!profileForm.name.trim()) errs.name = 'Name is required.';
    if (!/^\S+@\S+\.\S+$/.test(profileForm.email)) errs.email = 'Enter a valid email address.';
    setProfileErrors(errs);
    if (Object.keys(errs).length) return;

    setSavingProfile(true);
    try {
      const res = await updateProfile(profileForm);
      const updated = res.data?.data || res.data || profileForm;
      updateUser(updated);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pwForm.currentPassword) errs.currentPassword = 'Enter your current password.';
    if (!pwForm.newPassword || pwForm.newPassword.length < 6) errs.newPassword = 'New password must be at least 6 characters.';
    if (pwForm.confirmPassword !== pwForm.newPassword) errs.confirmPassword = 'Passwords do not match.';
    setPwErrors(errs);
    if (Object.keys(errs).length) return;

    setSavingPw(true);
    try {
      await changePassword({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      toast.success('Password changed.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not change password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="row g-4">
      <div className="col-lg-6">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">Profile details</h2>
            <form onSubmit={submitProfile} noValidate>
              <div className="mb-3">
                <label htmlFor="name" className="form-label small fw-semibold">Full name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  className={`form-control ${profileErrors.name ? 'is-invalid' : ''}`}
                  value={profileForm.name}
                  onChange={handleProfileChange}
                />
                {profileErrors.name && <div className="invalid-feedback">{profileErrors.name}</div>}
              </div>
              <div className="mb-3">
                <label htmlFor="email" className="form-label small fw-semibold">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className={`form-control ${profileErrors.email ? 'is-invalid' : ''}`}
                  value={profileForm.email}
                  onChange={handleProfileChange}
                />
                {profileErrors.email && <div className="invalid-feedback">{profileErrors.email}</div>}
              </div>
              <div className="mb-3">
                <label htmlFor="currency" className="form-label small fw-semibold">Currency</label>
                <select
                  id="currency"
                  name="currency"
                  className="form-select"
                  value={profileForm.currency}
                  onChange={handleProfileChange}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.symbol} {c.name} ({c.code})</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-secondary" disabled={savingProfile}>
                {savingProfile ? 'Saving…' : 'Save changes'}
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="col-lg-6">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">Change password</h2>
            <form onSubmit={submitPassword} noValidate>
              <div className="mb-3">
                <label htmlFor="currentPassword" className="form-label small fw-semibold">Current password</label>
                <input
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  className={`form-control ${pwErrors.currentPassword ? 'is-invalid' : ''}`}
                  value={pwForm.currentPassword}
                  onChange={handlePwChange}
                  autoComplete="current-password"
                />
                {pwErrors.currentPassword && <div className="invalid-feedback">{pwErrors.currentPassword}</div>}
              </div>
              <div className="mb-3">
                <label htmlFor="newPassword" className="form-label small fw-semibold">New password</label>
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  className={`form-control ${pwErrors.newPassword ? 'is-invalid' : ''}`}
                  value={pwForm.newPassword}
                  onChange={handlePwChange}
                  autoComplete="new-password"
                />
                {pwErrors.newPassword && <div className="invalid-feedback">{pwErrors.newPassword}</div>}
              </div>
              <div className="mb-3">
                <label htmlFor="confirmPassword" className="form-label small fw-semibold">Confirm new password</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  className={`form-control ${pwErrors.confirmPassword ? 'is-invalid' : ''}`}
                  value={pwForm.confirmPassword}
                  onChange={handlePwChange}
                  autoComplete="new-password"
                />
                {pwErrors.confirmPassword && <div className="invalid-feedback">{pwErrors.confirmPassword}</div>}
              </div>
              <button type="submit" className="btn btn-secondary" disabled={savingPw}>
                {savingPw ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="col-lg-6">
        <InstallAppCard />
      </div>
    </div>
  );
}
