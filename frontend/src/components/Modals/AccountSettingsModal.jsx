import { useState } from 'react';
import { ModalShell } from '../common/ModalShell';

export function AccountSettingsModal({
  currentUser,
  onUpdateProfile,
  onChangePassword,
  onClose,
  onShowToast,
}) {
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onUpdateProfile({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      onShowToast('Profile updated');
    } catch (err) {
      setError(err.message || 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onChangePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      onShowToast('Password updated successfully');
    } catch (err) {
      setError(err.message || 'Unable to change password');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell title="Account & security" onClose={onClose} className="ab-auth-card">
      <div className="ab-modal-scroll">
        {error && (
          <div className="ab-auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSaveProfile} style={{ marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Personal info</h3>
          <div className="ab-auth-stack">
            <div className="ab-auth-field">
              <label htmlFor="ab-acc-name">Full name</label>
              <input
                id="ab-acc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="ab-auth-field is-bottom">
              <label htmlFor="ab-acc-email">Email</label>
              <input
                id="ab-acc-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="ab-auth-field is-bottom">
              <label htmlFor="ab-acc-phone">Phone</label>
              <input
                id="ab-acc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="ab-btn-dark" disabled={saving}>
            Save profile
          </button>
        </form>

        <form
          onSubmit={handlePasswordChange}
          style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 20 }}
        >
          <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Change password</h3>
          <div className="ab-auth-stack">
            <div className="ab-auth-field">
              <label htmlFor="ab-acc-cur-pw">Current password</label>
              <input
                id="ab-acc-cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="ab-auth-field is-bottom">
              <label htmlFor="ab-acc-new-pw">New password (min 8 chars)</label>
              <input
                id="ab-acc-new-pw"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
          </div>
          <button type="submit" className="ab-rausch-cta" disabled={saving}>
            Update password
          </button>
        </form>
      </div>
    </ModalShell>
  );
}
