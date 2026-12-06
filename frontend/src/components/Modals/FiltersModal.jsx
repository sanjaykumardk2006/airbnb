import { useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { CloseIcon } from '../icons/AirbnbIcons';

const AMENITY_OPTIONS = [
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'pool', label: 'Pool' },
  { id: 'ac', label: 'Air conditioning' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'parking', label: 'Free parking' },
  { id: 'workspace', label: 'Dedicated workspace' },
  { id: 'tv', label: 'TV' },
  { id: 'washer', label: 'Washing machine' },
  { id: 'pets', label: 'Pets allowed' },
];

const PROPERTY_TYPE_TILES = [
  { id: 'House', label: 'House', icon: '🏠' },
  { id: 'Flat', label: 'Flat', icon: '🏢' },
  { id: 'Guest house', label: 'Guest house', icon: '🏡' },
  { id: 'Hotel', label: 'Hotel', icon: '🏨' },
];

const HISTOGRAM_BUCKETS = [12, 24, 38, 56, 72, 84, 78, 66, 52, 44, 34, 26, 20, 14, 10, 8];

export function FiltersModal({ filters, currency, totalMatchesCount, onApply, onClose, onPreviewCount }) {
  const [draft, setDraft] = useState(filters);

  function updateDraft(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function toggleAmenity(id) {
    const exists = draft.amenities.includes(id);
    updateDraft({
      amenities: exists ? draft.amenities.filter((x) => x !== id) : [...draft.amenities, id],
    });
  }

  function togglePropertyKind(kind) {
    const list = draft.propertyKinds || [];
    const exists = list.includes(kind);
    updateDraft({
      propertyKinds: exists ? list.filter((x) => x !== kind) : [...list, kind],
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

          {/* Price range + Histogram */}
          <div className="ab-filter-section">
            <h3>Price range</h3>
            <p className="ab-filter-sub">Nightly prices before fees and taxes</p>

            <div className="ab-histogram" aria-hidden="true">
              {HISTOGRAM_BUCKETS.map((heightPct, i) => {
                const bucketPrice = 1500 + i * 1150;
                const active = bucketPrice >= draft.minPrice && bucketPrice <= draft.maxPrice;
                return (
                  <span
                    key={i}
                    className={`ab-hist-bar ${active ? 'is-active' : ''}`}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>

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

          {/* Rooms and beds button rows */}
          <div className="ab-filter-section">
            <h3>Rooms and beds</h3>
            {[
              { key: 'minBedrooms', label: 'Bedrooms' },
              { key: 'minBeds', label: 'Beds' },
              { key: 'minBathrooms', label: 'Bathrooms' },
            ].map((row) => (
              <div key={row.key} className="ab-rooms-row">
                <div className="ab-rooms-label">{row.label}</div>
                <div className="ab-rooms-pills">
                  {[0, 1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`ab-room-num-pill ${(draft[row.key] || 0) === num ? 'is-selected' : ''}`}
                      onClick={() => updateDraft({ [row.key]: num })}
                    >
                      {num === 0 ? 'Any' : num === 5 ? '5+' : num}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Property type tiles */}
          <div className="ab-filter-section">
            <h3>Property type</h3>
            <div className="ab-ptype-grid">
              {PROPERTY_TYPE_TILES.map((tile) => {
                const selected = (draft.propertyKinds || []).includes(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    className={`ab-ptype-tile ${selected ? 'is-selected' : ''}`}
                    onClick={() => togglePropertyKind(tile.id)}
                  >
                    <span className="ab-ptype-icon" aria-hidden="true">{tile.icon}</span>
                    <strong>{tile.label}</strong>
                  </button>
                );
              })}
            </div>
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
                { key: 'instantBook', label: 'Instant Book', sub: 'Book without waiting for Host approval' },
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
                propertyKinds: [],
                minPrice: 1500,
                maxPrice: 20000,
                minBedrooms: 0,
                minBeds: 0,
                minBathrooms: 0,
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
