import { useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { SmartImage } from '../common/SmartImage';
import { CloseIcon, HeartIcon, MinusIcon, PlusIcon, StarIcon } from '../icons/AirbnbIcons';

export function InteractiveMap({
  items,
  currency,
  hoveredId,
  onHoverId,
  savedIds,
  onToggleSave,
  onSelectListing,
  locationLabel,
}) {
  const [zoom, setZoom] = useState(1);
  const [pinnedId, setPinnedId] = useState(null);

  const pinnedItem = items.find((x) => x.id === pinnedId) || null;

  return (
    <div className="ab-map-box" aria-label={`Map of ${locationLabel || 'India'}`}>
      {/* Stylized vector map canvas */}
      <div
        className="ab-map-canvas"
        style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        onClick={() => setPinnedId(null)}
      >
        {/* Subtle terrain, parks, and water bodies */}
        <svg className="ab-map-svg" viewBox="0 0 800 720" preserveAspectRatio="xMidYMid slice">
          <rect width="800" height="720" fill="#EAE6DC" />
          {/* Parks */}
          <path d="M90 120 Q160 80 230 140 T260 270 Q150 280 90 190 Z" fill="#D5E8C8" />
          <path d="M510 420 Q620 390 690 480 T650 610 Q520 580 510 420 Z" fill="#D5E8C8" />
          {/* River / Coastline */}
          <path
            d="M0 540 C160 520 260 440 420 470 C580 500 680 420 800 450 L800 720 L0 720 Z"
            fill="#C7E3F4"
            opacity="0.72"
          />
          {/* Arterial Roads */}
          <g stroke="#FFFFFF" strokeWidth="6" fill="none" strokeLinecap="round">
            <path d="M0 180 L800 220" />
            <path d="M180 0 L240 720" />
            <path d="M520 0 L470 720" />
            <path d="M0 370 Q400 320 800 360" />
          </g>
          <g stroke="#F7F5F0" strokeWidth="2.5" fill="none">
            <path d="M60 80 L740 80" />
            <path d="M80 280 L760 280" />
            <path d="M350 0 L360 720" />
            <path d="M650 0 L630 720" />
          </g>
        </svg>

        {/* Neighborhood watermarks */}
        <div className="ab-map-region-label" style={{ left: '18%', top: '20%' }}>
          {locationLabel || 'India'} North
        </div>
        <div className="ab-map-region-label" style={{ left: '58%', top: '52%' }}>
          Central District
        </div>

        {/* Interactive INR Price Markers */}
        {items.map((item, index) => {
          const isHovered = hoveredId === item.id;
          const isPinned = pinnedId === item.id;
          const pos = item.mapPos || {
            x: 18 + ((index * 19) % 64),
            y: 16 + ((index * 23) % 64),
          };
          return (
            <button
              key={item.id}
              type="button"
              className={`ab-map-pin tabular-nums ${isHovered ? 'is-hovered' : ''} ${
                isPinned ? 'is-pinned' : ''
              }`}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              onMouseEnter={() => onHoverId(item.id)}
              onMouseLeave={() => onHoverId(null)}
              onClick={(e) => {
                e.stopPropagation();
                setPinnedId(item.id === pinnedId ? null : item.id);
              }}
            >
              {formatMoney(item.pricePerNight, currency)}
            </button>
          );
        })}
      </div>

      {/* Top map label */}
      <div className="ab-map-top-pill">
        <span>Showing {items.length} stays on map</span>
      </div>

      {/* Zoom controls */}
      <div className="ab-map-zoom-controls">
        <button
          type="button"
          aria-label="Zoom in map"
          onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
        >
          <PlusIcon size={15} />
        </button>
        <div className="ab-map-zoom-divider" />
        <button
          type="button"
          aria-label="Zoom out map"
          onClick={() => setZoom((z) => Math.max(0.9, +(z - 0.15).toFixed(2)))}
        >
          <MinusIcon size={15} />
        </button>
      </div>

      {/* Floating Preview Card when pin clicked */}
      {pinnedItem && (
        <div className="ab-map-preview-card" onClick={() => onSelectListing(pinnedItem)}>
          <div className="ab-map-preview-media">
            <SmartImage
              src={pinnedItem.images[0]}
              alt={pinnedItem.title}
              className="ab-map-preview-img"
            />
            <button
              type="button"
              className="ab-map-preview-close"
              aria-label="Close map preview"
              onClick={(e) => {
                e.stopPropagation();
                setPinnedId(null);
              }}
            >
              <CloseIcon size={12} />
            </button>
            <button
              type="button"
              className="ab-map-preview-heart"
              aria-label="Save listing"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(pinnedItem.id);
              }}
            >
              <HeartIcon size={18} filled={savedIds.includes(pinnedItem.id)} />
            </button>
          </div>
          <div className="ab-map-preview-info">
            <div className="ab-map-preview-row">
              <strong>{pinnedItem.title}</strong>
              <span className="ab-card-rating tabular-nums">
                <StarIcon size={11} />
                {pinnedItem.rating.toFixed(2)}
              </span>
            </div>
            <div className="ab-card-sub">{pinnedItem.fullTitle}</div>
            <div className="ab-map-preview-price tabular-nums">
              <strong>{formatMoney(pinnedItem.pricePerNight, currency)}</strong> night
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
