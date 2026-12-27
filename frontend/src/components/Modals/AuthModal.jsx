import { useState } from 'react';
import { authApi, setStoredToken } from '../../api/client';
import { CloseIcon } from '../icons/AirbnbIcons';

export function AuthModal({ initialMode = 'login', onClose, onAuthSuccess }) {
  const [authTab, setAuthTab] = useState(initialMode); // 'login' | 'signup'
  const [channel, setChannel] = useState('email'); // 'email' | 'phone'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function switchTab(nextTab) {
    setAuthTab(nextTab);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (channel === 'email') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }
    } else if (phone.replace(/[^\d]/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (authTab === 'login' && !password) {
      setError('Please enter your password.');
      return;
    }

    if (authTab === 'signup') {
      if (name.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    const formattedPhone = (() => {
      const trimmed = phone.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('+')) return trimmed;
      const digits = trimmed.replace(/[^\d]/g, '');
      return digits ? `${countryCode}${digits}` : '';
    })();

    setSubmitting(true);
    try {
      let result;
      if (authTab === 'signup') {
        result = await authApi.signup({
          name: name.trim(),
          email: channel === 'email' ? email.trim() : undefined,
          phone: channel === 'phone' ? formattedPhone : undefined,
          password,
        });
      } else {
        result = await authApi.login({
          identifier: channel === 'email' ? email.trim() : formattedPhone,
          password,
        });
      }

      setStoredToken(result.token);
      onAuthSuccess(result);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Log in or sign up">
      <div className="ab-modal-card ab-auth-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>{authTab === 'login' ? 'Log in' : 'Finish signing up'}</h2>
          <span style={{ width: 32 }} />
        </div>

        <form className="ab-auth-body" onSubmit={handleSubmit} noValidate>
          <div className="ab-auth-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'login'}
              className={authTab === 'login' ? 'is-active' : ''}
              onClick={() => switchTab('login')}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'signup'}
              className={authTab === 'signup' ? 'is-active' : ''}
              onClick={() => switchTab('signup')}
            >
              Sign up
            </button>
          </div>

          <h3>Welcome to Airbnb</h3>

          {error && (
            <div className="ab-auth-error" role="alert">
              {error}
            </div>
          )}

          <div className="ab-auth-stack">
            {authTab === 'signup' && (
              <div className="ab-auth-field">
                <label htmlFor="ab-auth-name">Full name</label>
                <input
                  id="ab-auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            {channel === 'email' ? (
              <div className={`ab-auth-field ${authTab === 'signup' ? 'is-bottom' : ''}`}>
                <label htmlFor="ab-auth-email">Email address</label>
                <input
                  id="ab-auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="priya@example.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            ) : (
              <>
                <div className={`ab-auth-field ${authTab === 'signup' ? 'is-bottom' : ''}`}>
                  <label htmlFor="ab-country-code">Country/Region</label>
                  <select
                    id="ab-country-code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                  >
                    <option value="+91">India (+91)</option>
                    <option value="+1">United States (+1)</option>
                    <option value="+44">United Kingdom (+44)</option>
                  </select>
                </div>
                <div className="ab-auth-field is-bottom">
                  <label htmlFor="ab-phone-input">Phone number</label>
                  <input
                    id="ab-phone-input"
                    type="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <div className="ab-auth-field is-bottom ab-password-wrap">
              <div className="ab-password-col">
                <label htmlFor="ab-auth-password">Password</label>
                <input
                  id="ab-auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                  placeholder={authTab === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button
                type="button"
                className="ab-show-pw-btn"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            {authTab === 'signup' && (
              <div className="ab-auth-field is-bottom">
                <label htmlFor="ab-auth-confirm">Confirm password</label>
                <input
                  id="ab-auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <p className="ab-auth-legal">
            {authTab === 'signup'
              ? 'Passwords are securely salted and hashed with bcrypt on the server.'
              : 'Use your registered email or 10-digit Indian mobile number to sign in.'}
          </p>

          <button type="submit" className="ab-rausch-cta" disabled={submitting}>
            {submitting
              ? 'Please wait…'
              : authTab === 'login'
              ? 'Log in'
              : 'Create account'}
          </button>

          <div className="ab-auth-or">
            <span>or</span>
          </div>

          <div className="ab-auth-socials">
            <button
              type="button"
              className="ab-social-btn"
              onClick={() => {
                setChannel((prev) => (prev === 'email' ? 'phone' : 'email'));
                setError('');
              }}
            >
              {channel === 'email' ? 'Use phone number (+91)' : 'Use email address'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
