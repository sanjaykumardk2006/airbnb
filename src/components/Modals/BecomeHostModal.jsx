import { useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { CloseIcon } from '../icons/AirbnbIcons';

const CITY_RATES = {
  Bengaluru: 4100,
  'North Goa': 7600,
  Mumbai: 6800,
  'New Delhi': 5100,
  Lonavala: 8400,
  Jaipur: 5400,
};

export function BecomeHostModal({ currency, onClose, onShowToast }) {
  const [city, setCity] = useState('Bengaluru');
  const [nightsPerMonth, setNightsPerMonth] = useState(12);
  const [spaceType, setSpaceType] = useState('Entire place');

  const baseRate = CITY_RATES[city] || 4500;
  const multiplier = spaceType === 'Entire place' ? 1 : 0.58;
  const nightly = Math.round(baseRate * multiplier);
  const monthlyEstimate = nightly * nightsPerMonth;

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Airbnb your home">
      <div className="ab-modal-card ab-host-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>Airbnb your home</h2>
          <span style={{ width: 32 }} />
        </div>

        <div className="ab-host-body">
          <div className="ab-host-kicker">Airbnb it.</div>
          <div className="ab-host-sub">You could earn</div>
          <div className="ab-host-amount tabular-nums">{formatMoney(monthlyEstimate, currency)}</div>
          <div className="ab-host-nights-note tabular-nums">
            <strong>{nightsPerMonth} nights</strong> at an estimated {formatMoney(nightly, currency)} a night
          </div>

          <input
            type="range"
            min={1}
            max={30}
            value={nightsPerMonth}
            onChange={(e) => setNightsPerMonth(Number(e.target.value))}
            className="ab-host-slider"
            aria-label="Nights per month"
          />

          <div className="ab-host-controls">
            <label>
              <span>City in India</span>
              <select value={city} onChange={(e) => setCity(e.target.value)}>
                {Object.keys(CITY_RATES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Space type</span>
              <select value={spaceType} onChange={(e) => setSpaceType(e.target.value)}>
                <option>Entire place</option>
                <option>Private room</option>
              </select>
            </label>
          </div>

          <button
            type="button"
            className="ab-rausch-cta"
            onClick={() => {
              onClose();
              onShowToast(`Host setup started for ${city} — AirCover for Hosts included.`);
            }}
          >
            Airbnb Setup
          </button>
        </div>
      </div>
    </div>
  );
}
