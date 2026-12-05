import { useState } from 'react';
import { CURRENCIES } from '../../utils/currency';
import { CloseIcon } from '../icons/AirbnbIcons';

const LANGUAGES = [
  { id: 'en-IN', lang: 'English', region: 'India' },
  { id: 'hi-IN', lang: 'हिन्दी', region: 'भारत' },
  { id: 'en-US', lang: 'English', region: 'United States' },
  { id: 'en-GB', lang: 'English', region: 'United Kingdom' },
  { id: 'fr-FR', lang: 'Français', region: 'France' },
];

export function LanguageCurrencyModal({
  currency,
  language,
  onSelectCurrency,
  onSelectLanguage,
  onClose,
}) {
  const [tab, setTab] = useState('currency'); // 'language' | 'currency'

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Language and currency">
      <div className="ab-modal-card ab-lang-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>Language and currency</h2>
          <span style={{ width: 32 }} />
        </div>

        <div className="ab-lang-tabs">
          <button
            type="button"
            className={tab === 'language' ? 'is-active' : ''}
            onClick={() => setTab('language')}
          >
            Language and region
          </button>
          <button
            type="button"
            className={tab === 'currency' ? 'is-active' : ''}
            onClick={() => setTab('currency')}
          >
            Currency
          </button>
        </div>

        <div className="ab-lang-grid">
          {tab === 'currency'
            ? Object.values(CURRENCIES).map((c) => (
                <button
                  key={c.code}
                  type="button"
                  className={`ab-lang-option ${currency === c.code ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelectCurrency(c.code);
                    onClose();
                  }}
                >
                  <strong>{c.name}</strong>
                  <span>
                    {c.code} – {c.symbol.trim()}
                  </span>
                </button>
              ))
            : LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`ab-lang-option ${language === l.id ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelectLanguage(l.id);
                    onClose();
                  }}
                >
                  <strong>{l.lang}</strong>
                  <span>{l.region}</span>
                </button>
              ))}
        </div>
      </div>
    </div>
  );
}
