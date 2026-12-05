import { useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { CloseIcon, MinusIcon, PlusIcon } from '../icons/AirbnbIcons';

const AMENITY_OPTIONS = [
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'pool', label: 'Pool' },
  { id: 'ac', label: 'Air conditioning' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'parking', label: 'Free parking' },
  { id: 'workspace', label: 'Dedicated workspace' },
  { id: 'tv', label: 'TV' },
  { id: 'pets', label: 'Pets allowed' },
];

export function FiltersModal({ filters, currency, totalMatchesCount, onApply, onClose, onPreviewCount }) {
  const [draft, setDraft] = useState(filters);

  function updateDraft(patch) {
    const next = { ...draft, ...patch };
    setDraft(next);
  }

  function toggleAmenity(id) {
    const exists = draft.amenities.includes(id);
    updateDraft({
      amenities: exists ? draft.amenities.filter((x) => x !== id) : [...draft.amenities, id],
    });
  }

  const previewCount = onPreviewCount ? onPreviewCount(draft) : totalMatchesCount;

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Filters">
      <div className="ab-modal-card ab-filters-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>Filters</h2>
          <span style={{ width: 32 }} />
        </div>

        <div className="ab-modal-scroll">
          {/* Type of place */}
          <div className="ab-filter-section">
            <h3>Type of place</h3>
            <div className="ab-type-segmented">
              {['Any type', 'Room', 'Entire home'].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={draft.propertyType === t ? 'is-selected' : ''}
                  onClick={() => updateDraft({ propertyType: t })}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Price range */}
          <div className="ab-filter-section">
            <h3>Price range</h3>
            <p className="ab-filter-sub">Nightly prices before fees and taxes</p>
            <div className="ab-price-inputs tabular-nums">
              <div className="ab-price-box">
                <span>Minimum</span>
                <strong>{formatMoney(draft.minPrice, currency)}</strong>
              </div>
              <span className="ab-price-dash">–</span>
              <div className="ab-price-box">
                <span>Maximum</span>
                <strong>{formatMoney(draft.maxPrice, currency)}</strong>
              </div>
            </div>
            <div className="ab-range-sliders">
              <label>
                <span>Min: {formatMoney(draft.minPrice, currency)}</span>
                <input
                  type="range"
                  min={1500}
                  max={14000}
                  step={500}
                  value={draft.minPrice}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft({ minPrice: Math.min(val, draft.maxPrice - 1000) });
                  }}
                />
              </label>
              <label>
                <span>Max: {formatMoney(draft.maxPrice, currency)}</span>
                <input
                  type="range"
                  min={3000}
                  max={20000}
                  step={500}
                  value={draft.maxPrice}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    updateDraft({ maxPrice: Math.max(val, draft.minPrice + 1000) });
                  }}
                />
              </label>
            </div>
          </div>

          {/* Rooms and beds */}
          <div className="ab-filter-section">
            <h3>Rooms and beds</h3>
            {[
              { key: 'minBedrooms', label: 'Bedrooms' },
              { key: 'minBeds', label: 'Beds' },
            ].map((row) => (
              <div key={row.key} className="ab-filter-stepper-row">
                <span>{row.label}</span>
                <div className="ab-stepper">
                  <button
                    type="button"
                    className="ab-stepper-btn"
                    disabled={draft[row.key] <= 0}
                    onClick={() => updateDraft({ [row.key]: Math.max(0, draft[row.key] - 1) })}
                  >
                    <MinusIcon size={12} />
                  </button>
                  <span className="ab-stepper-val tabular-nums">
                    {draft[row.key] === 0 ? 'Any' : `${draft[row.key]}+`}
                  </span>
                  <button
                    type="button"
                    className="ab-stepper-btn"
                    disabled={draft[row.key] >= 6}
                    onClick={() => updateDraft({ [row.key]: Math.min(6, draft[row.key] + 1) })}
                  >
                    <PlusIcon size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Amenities */}
          <div className="ab-filter-section">
            <h3>Amenities</h3>
            <div className="ab-amenity-pills">
              {AMENITY_OPTIONS.map((opt) => {
                const selected = draft.amenities.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`ab-filter-pill ${selected ? 'is-selected' : ''}`}
                    onClick={() => toggleAmenity(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Booking options */}
          <div className="ab-filter-section is-last">
            <h3>Booking options</h3>
            <div className="ab-booking-toggles">
              {[
                { key: 'instantBook', label: 'Instant Book', sub: 'Listings you can book without waiting for Host approval' },
                { key: 'selfCheckIn', label: 'Self check-in', sub: 'Easy access to the property once you arrive' },
                { key: 'guestFavouriteOnly', label: 'Guest favourite', sub: 'The most loved homes on Airbnb according to guests' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className="ab-toggle-row"
                  onClick={() => updateDraft({ [opt.key]: !draft[opt.key] })}
                >
                  <div>
                    <strong>{opt.label}</strong>
                    <span>{opt.sub}</span>
                  </div>
                  <span className={`ab-switch-track ${draft[opt.key] ? 'is-on' : ''}`}>
                    <span className="ab-switch-thumb" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ab-modal-foot">
          <button
            type="button"
            className="ab-clear-all-link"
            onClick={() =>
              setDraft({
                propertyType: 'Any type',
                minPrice: 1500,
                maxPrice: 20000,
                minBedrooms: 0,
                minBeds: 0,
                amenities: [],
                instantBook: false,
                selfCheckIn: false,
                guestFavouriteOnly: false,
              })
            }
          >
            Clear all
          </button>
          <button type="button" className="ab-btn-dark" onClick={() => onApply(draft)}>
            Show {previewCount} place{previewCount === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
