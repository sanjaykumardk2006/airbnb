import { useState } from 'react';
import { CloseIcon } from '../icons/AirbnbIcons';

export function AuthModal({ onClose, onLogin }) {
  const [mode, setMode] = useState('phone'); // 'phone' | 'email'
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const displayName = name.trim() || (mode === 'email' ? email.split('@')[0] : 'Guest');
    const contact = mode === 'phone' ? `+91 ${phone}` : email;
    onLogin({ name: displayName, contact });
  }

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Log in or sign up">
      <div className="ab-modal-card ab-auth-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>Log in or sign up</h2>
          <span style={{ width: 32 }} />
        </div>

        <form className="ab-auth-body" onSubmit={handleSubmit}>
          <h3>Welcome to Airbnb</h3>

          {mode === 'phone' ? (
            <div className="ab-auth-stack">
              <div className="ab-auth-field is-top">
                <label htmlFor="ab-country-code">Country/Region</label>
                <select id="ab-country-code" defaultValue="+91">
                  <option value="+91">India (+91)</option>
                  <option value="+1">United States (+1)</option>
                  <option value="+44">United Kingdom (+44)</option>
                  <option value="+971">United Arab Emirates (+971)</option>
                </select>
              </div>
              <div className="ab-auth-field is-bottom">
                <label htmlFor="ab-phone-input">Phone number</label>
                <input
                  id="ab-phone-input"
                  type="tel"
                  placeholder="98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>
          ) : (
            <div className="ab-auth-stack">
              <div className="ab-auth-field is-top">
                <label htmlFor="ab-name-input">Full name</label>
                <input
                  id="ab-name-input"
                  type="text"
                  placeholder="Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="ab-auth-field is-bottom">
                <label htmlFor="ab-email-input">Email</label>
                <input
                  id="ab-email-input"
                  type="email"
                  placeholder="priya@example.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <p className="ab-auth-legal">
            We&apos;ll call or text you to confirm your number. Standard message and data rates apply.
          </p>

          <button type="submit" className="ab-rausch-cta">
            Continue
          </button>

          <div className="ab-auth-or">
            <span>or</span>
          </div>

          <div className="ab-auth-socials">
            <button
              type="button"
              className="ab-social-btn"
              onClick={() => setMode(mode === 'phone' ? 'email' : 'phone')}
            >
              {mode === 'phone' ? 'Continue with email' : 'Continue with phone'}
            </button>
            <button
              type="button"
              className="ab-social-btn"
              onClick={() => onLogin({ name: 'Aarav Mehta', contact: 'aarav.mehta@gmail.com' })}
            >
              Continue with Google
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
