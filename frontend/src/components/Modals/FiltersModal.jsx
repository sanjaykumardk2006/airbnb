import { useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { CloseIcon, LaurelIcon } from '../icons/AirbnbIcons';

const RECOMMENDED_TILES = [
  { id: 'freeCancellation', kind: 'flag', label: 'Free cancellation', icon: '🗓️' },
  { id: 'ac', kind: 'amenity', label: 'Air conditioning', icon: '❄️' },
  { id: 'instantBook', kind: 'flag', label: 'Instant Book', icon: '⚡' },
  { id: 'pool', kind: 'amenity', label: 'Pool', icon: '🏊' },
  { id: 'selfCheckIn', kind: 'flag', label: 'Self check-in', icon: '🔑' },
];

const AMENITY_ESSENTIALS = [
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'washer', label: 'Washing machine' },
  { id: 'ac', label: 'Air conditioning' },
  { id: 'workspace', label: 'Dedicated workspace' },
  { id: 'tv', label: 'TV' },
];

const AMENITY_FEATURES = [
  { id: 'pool', label: 'Pool' },
  { id: 'parking', label: 'Free parking' },
  { id: 'hairdryer', label: 'Hair dryer' },
  { id: 'iron', label: 'Iron' },
  { id: 'smoke_alarm', label: 'Smoke alarm' },
  { id: 'first_aid', label: 'First aid kit' },
];

const PROPERTY_TYPE_TILES = [
  { id: 'House', label: 'House', icon: '🏠' },
  { id: 'Flat', label: 'Flat', icon: '🏢' },
  { id: 'Guest house', label: 'Guest house', icon: '🏡' },
  { id: 'Hotel', label: 'Hotel', icon: '🏨' },
];

const HOST_LANGUAGES = ['English', 'Hindi', 'Kannada', 'Marathi', 'French'];
const ACCESSIBILITY_OPTIONS = [
  { id: 'step_free', label: 'Step-free guest entrance' },
  { id: 'wide_door', label: 'Wide doorway (32+ inches)' },
];

const HISTOGRAM_BUCKETS = [12, 24, 38, 56, 72, 84, 78, 66, 52, 44, 34, 26, 20, 14, 10, 8];

export function FiltersModal({ filters, currency, totalMatchesCount, onApply, onClose, onPreviewCount }) {
  const [draft, setDraft] = useState(filters);
  const [showMoreAmenities, setShowMoreAmenities] = useState(false);

  function updateDraft(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function toggleList(key, val) {
    const list = draft[key] || [];
    const exists = list.includes(val);
    updateDraft({
      [key]: exists ? list.filter((x) => x !== val) : [...list, val],
    });
  }

  const previewCount = onPreviewCount ? onPreviewCount(draft) : totalMatchesCount;
  const minPct = ((draft.minPrice - 1500) / (20000 - 1500)) * 100;
  const maxPct = ((draft.maxPrice - 1500) / (20000 - 1500)) * 100;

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
          {/* Recommended for you */}
          <div className="ab-filter-section">
            <h3>Recommended for you</h3>
            <div className="ab-rec-grid">
              {RECOMMENDED_TILES.map((tile) => {
                const active =
                  tile.kind === 'amenity'
                    ? (draft.amenities || []).includes(tile.id)
                    : Boolean(draft[tile.id]);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    className={`ab-rec-tile ${active ? 'is-selected' : ''}`}
                    onClick={() => {
                      if (tile.kind === 'amenity') toggleList('amenities', tile.id);
                      else updateDraft({ [tile.id]: !draft[tile.id] });
                    }}
                  >
                    <span className="ab-rec-icon" aria-hidden="true">
                      {tile.icon}
                    </span>
                    <span>{tile.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Type of place */}
          <div className="ab-filter-section">
            <h3>Type of place</h3>
            <p className="ab-filter-sub">Search rooms, entire homes or any type of place</p>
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

          {/* Price range + Histogram + Dual Track */}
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

            <div className="ab-dual-slider-wrap">
              <div className="ab-dual-track" />
              <div
                className="ab-dual-track-fill"
                style={{ left: `${minPct}%`, width: `${Math.max(0, maxPct - minPct)}%` }}
              />
              <input
                type="range"
                aria-label="Minimum nightly price"
                min={1500}
                max={20000}
                step={500}
                value={draft.minPrice}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateDraft({ minPrice: Math.min(val, draft.maxPrice - 1000) });
                }}
              />
              <input
                type="range"
                aria-label="Maximum nightly price"
                min={1500}
                max={20000}
                step={500}
                value={draft.maxPrice}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateDraft({ maxPrice: Math.max(val, draft.minPrice + 1000) });
                }}
              />
            </div>

            <div className="ab-price-inputs tabular-nums" style={{ marginTop: 18 }}>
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
          </div>

          {/* Rooms and beds */}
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

          {/* Top-tier stays (Official Airbnb section) */}
          <div className="ab-filter-section">
            <h3>Top-tier stays</h3>
            <div className="ab-toptier-grid">
              <button
                type="button"
                className={`ab-toptier-card ${draft.guestFavouriteOnly ? 'is-selected' : ''}`}
                onClick={() => updateDraft({ guestFavouriteOnly: !draft.guestFavouriteOnly })}
              >
                <LaurelIcon size={20} />
                <div>
                  <strong>Guest favourite</strong>
                  <span>The most loved homes on Airbnb</span>
                </div>
              </button>

              <button
                type="button"
                className={`ab-toptier-card ${draft.isLuxeOnly ? 'is-selected' : ''}`}
                onClick={() => updateDraft({ isLuxeOnly: !draft.isLuxeOnly })}
              >
                <span style={{ fontSize: 22 }} aria-hidden="true">💎</span>
                <div>
                  <strong>Luxe</strong>
                  <span>Luxury homes with elevated design</span>
                </div>
              </button>
            </div>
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
                    onClick={() => toggleList('propertyKinds', tile.id)}
                  >
                    <span className="ab-ptype-icon" aria-hidden="true">{tile.icon}</span>
                    <strong>{tile.label}</strong>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amenities grouped */}
          <div className="ab-filter-section">
            <h3>Amenities</h3>
            <div className="ab-amenity-subhead">Essentials</div>
            <div className="ab-amenity-pills">
              {AMENITY_ESSENTIALS.map((opt) => {
                const selected = draft.amenities.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`ab-filter-pill ${selected ? 'is-selected' : ''}`}
                    onClick={() => toggleList('amenities', opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {showMoreAmenities && (
              <>
                <div className="ab-amenity-subhead" style={{ marginTop: 16 }}>
                  Features &amp; safety
                </div>
                <div className="ab-amenity-pills">
                  {AMENITY_FEATURES.map((opt) => {
                    const selected = draft.amenities.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`ab-filter-pill ${selected ? 'is-selected' : ''}`}
                        onClick={() => toggleList('amenities', opt.id)}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <button
              type="button"
              className="ab-things-more"
              style={{ marginTop: 14 }}
              onClick={() => setShowMoreAmenities((p) => !p)}
            >
              {showMoreAmenities ? 'Show less' : 'Show more'}
            </button>
          </div>

          {/* Booking options */}
          <div className="ab-filter-section">
            <h3>Booking options</h3>
            <div className="ab-booking-toggles">
              {[
                { key: 'instantBook', label: 'Instant Book', sub: 'Book without waiting for Host approval' },
                { key: 'selfCheckIn', label: 'Self check-in', sub: 'Easy access to the property once you arrive' },
                { key: 'allowsPets', label: 'Allows pets', sub: 'Bringing a service animal or pet?' },
                { key: 'freeCancellation', label: 'Free cancellation', sub: 'Only show stays that offer free cancellation' },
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

          {/* Accessibility features */}
          <div className="ab-filter-section">
            <h3>Accessibility features</h3>
            <div className="ab-check-grid">
              {ACCESSIBILITY_OPTIONS.map((opt) => {
                const checked = (draft.accessibility || []).includes(opt.id);
                return (
                  <label key={opt.id} className="ab-check-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleList('accessibility', opt.id)}
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Host language */}
          <div className="ab-filter-section is-last">
            <h3>Host language</h3>
            <div className="ab-check-grid">
              {HOST_LANGUAGES.map((lang) => {
                const checked = (draft.hostLanguages || []).includes(lang);
                return (
                  <label key={lang} className="ab-check-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleList('hostLanguages', lang)}
                    />
                    <span>{lang}</span>
                  </label>
                );
              })}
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
                allowsPets: false,
                freeCancellation: false,
                guestFavouriteOnly: false,
                isLuxeOnly: false,
                accessibility: [],
                hostLanguages: [],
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
