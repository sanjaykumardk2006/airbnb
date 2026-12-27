import { useRef, useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { SmartImage } from '../common/SmartImage';
import { ChevronLeftIcon, ChevronRightIcon, HeartIcon, StarIcon } from '../icons/AirbnbIcons';

export function ListingCard({
  item,
  currency,
  isSaved,
  onToggleSave,
  onSelect,
  onHover,
  variant = 'carousel', // 'carousel' | 'grid'
  showTotalWithTaxes = false,
}) {
  const [imgIdx, setImgIdx] = useState(0);
  const [popping, setPopping] = useState(false);
  const touchStartX = useRef(null);

  const images = item.images || [];
  const totalImages = images.length;

  function stepImage(e, delta) {
    if (e) e.stopPropagation();
    if (totalImages <= 1) return;
    setImgIdx((prev) => (prev + delta + totalImages) % totalImages);
  }

  function handleHeart(e) {
    e.stopPropagation();
    setPopping(true);
    setTimeout(() => setPopping(false), 280);
    onToggleSave(item.id);
  }

  function handleTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 36) {
      stepImage(null, dx < 0 ? 1 : -1);
    }
  }

  const baseNights = item.nights || 1;
  const rawTotal = item.pricePerNight * baseNights;
  const displayAmount = showTotalWithTaxes ? Math.round(rawTotal * 1.12) : rawTotal;
  const badgeText = item.badge || (item.isGuestFavourite ? 'Guest favourite' : null);

  return (
    <article
      className={`ab-card ${variant === 'grid' ? 'is-grid' : 'is-carousel'}`}
      onClick={() => onSelect(item)}
      onMouseEnter={() => onHover && onHover(item.id)}
      onMouseLeave={() => onHover && onHover(null)}
    >
      <div
        className="ab-card-media"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <SmartImage
          src={images[imgIdx]}
          alt={item.fullTitle || item.title}
          className="ab-card-img"
          maxWidth={600}
        />

        {badgeText && <span className="ab-card-badge">{badgeText}</span>}

        <button
          type="button"
          className={`ab-heart-btn ${popping ? 'is-popping' : ''}`}
          aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isSaved}
          onClick={handleHeart}
        >
          <HeartIcon size={22} filled={isSaved} />
        </button>

        {totalImages > 1 && (
          <>
            <button
              type="button"
              className="ab-card-img-nav is-prev"
              aria-label="Previous photo"
              onClick={(e) => stepImage(e, -1)}
            >
              <ChevronLeftIcon size={12} />
            </button>
            <button
              type="button"
              className="ab-card-img-nav is-next"
              aria-label="Next photo"
              onClick={(e) => stepImage(e, 1)}
            >
              <ChevronRightIcon size={12} />
            </button>

            <div className="ab-card-dots" role="tablist" aria-label="Listing photos">
              {images.slice(0, 5).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Photo ${idx + 1}`}
                  className={`ab-card-dot ${idx === imgIdx ? 'is-active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgIdx(idx);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="ab-card-body">
        <div className="ab-card-row-top">
          <h3 className="ab-card-title">{item.title}</h3>
          {variant === 'grid' && (
            <span className="ab-card-rating tabular-nums">
              <StarIcon size={11} />
              <span>{item.rating.toFixed(2)}</span>
              <span className="ab-card-reviews">({item.reviewsCount})</span>
            </span>
          )}
        </div>

        {variant === 'grid' ? (
          <>
            <div className="ab-card-sub">{item.fullTitle}</div>
            <div className="ab-card-sub">
              {item.pillar === 'homes'
                ? `${item.beds} bed${item.beds > 1 ? 's' : ''} · ${item.neighborhood}, ${item.city}`
                : `${item.neighborhood}, ${item.city}`}
            </div>
          </>
        ) : (
          <div className="ab-card-sub">
            {item.dateLabel}
            {item.pillar === 'homes' && item.host?.isSuperhost ? ' · Superhost' : ''}
          </div>
        )}

        <div className="ab-card-price-line">
          <span className="ab-card-price-wrap tabular-nums">
            <strong>{formatMoney(displayAmount, currency)}</strong>{' '}
            <span>
              {item.priceUnit
                ? `/ ${item.priceUnit}`
                : `for ${baseNights} night${baseNights > 1 ? 's' : ''}`}
            </span>
          </span>

          {variant === 'carousel' && (
            <span className="ab-card-rating tabular-nums">
              <span aria-hidden="true">·</span>
              <StarIcon size={10} />
              <span>{item.rating.toFixed(2)}</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
