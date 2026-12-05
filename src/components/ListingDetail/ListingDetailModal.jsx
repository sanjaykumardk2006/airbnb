import { useEffect, useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { SmartImage } from '../common/SmartImage';
import {
  AmenityIcon,
  ChevronLeftIcon,
  CloseIcon,
  HeartIcon,
  LaurelIcon,
  MinusIcon,
  PlusIcon,
  ShareIcon,
  StarIcon,
} from '../icons/AirbnbIcons';

const AMENITY_LABELS = {
  wifi: 'Fast Wi-Fi (200+ Mbps)',
  pool: 'Private / Resort Pool',
  ac: 'Air conditioning',
  kitchen: 'Fully equipped kitchen',
  parking: 'Free parking on premises',
  workspace: 'Dedicated workspace',
  tv: 'HDTV with streaming',
  pets: 'Pets allowed',
};

const RATING_CATEGORIES = [
  { label: 'Cleanliness', score: '4.9' },
  { label: 'Accuracy', score: '5.0' },
  { label: 'Check-in', score: '4.9' },
  { label: 'Communication', score: '5.0' },
  { label: 'Location', score: '4.9' },
  { label: 'Value', score: '4.8' },
];

export function ListingDetailModal({
  listing,
  currency,
  isSaved,
  onToggleSave,
  onClose,
  onProceedToReserve,
  onShare,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
}) {
  const [showGallery, setShowGallery] = useState(false);
  const [nights, setNights] = useState(() => {
    if (initialCheckIn && initialCheckOut) {
      const diff = Math.round((initialCheckOut - initialCheckIn) / (1000 * 60 * 60 * 24));
      if (diff > 0) return diff;
    }
    return listing.nights || 2;
  });
  const [guestCount, setGuestCount] = useState(
    Math.min(listing.guests || 2, Math.max(1, initialGuests || 2))
  );

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        if (showGallery) setShowGallery(false);
        else onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose, showGallery]);

  const isStay = listing.pillar === 'homes';
  const unitCount = isStay ? nights : guestCount;
  const baseSubtotal = listing.pricePerNight * unitCount;
  const cleaningFee = isStay ? 850 : 0;
  const serviceFee = Math.round(baseSubtotal * 0.14);
  const gstTax = Math.round((baseSubtotal + cleaningFee) * 0.12);
  const grandTotal = baseSubtotal + cleaningFee + serviceFee + gstTax;

  const galleryImages = [...(listing.images || [])];
  while (galleryImages.length < 5 && galleryImages.length > 0) {
    galleryImages.push(galleryImages[galleryImages.length % listing.images.length]);
  }

  return (
    <div className="ab-detail-overlay" role="dialog" aria-modal="true" aria-label={listing.fullTitle}>
      <div className="ab-detail-sheet">
        {/* Top sticky bar */}
        <div className="ab-detail-topbar">
          <button type="button" className="ab-detail-back" onClick={onClose}>
            <ChevronLeftIcon size={16} />
            <span>Back to results</span>
          </button>

          <div className="ab-detail-top-actions">
            <button type="button" className="ab-detail-action-btn" onClick={() => onShare(listing)}>
              <ShareIcon size={15} />
              <span>Share</span>
            </button>
            <button
              type="button"
              className="ab-detail-action-btn"
              onClick={() => onToggleSave(listing.id)}
            >
              <HeartIcon size={16} filled={isSaved} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        <div className="ab-detail-container">
          <h1 className="ab-detail-h1">{listing.fullTitle || listing.title}</h1>

          {/* 5-Photo Bento Gallery */}
          <div className="ab-bento-gallery">
            <button
              type="button"
              className="ab-bento-main"
              onClick={() => setShowGallery(true)}
            >
              <SmartImage src={galleryImages[0]} alt={listing.fullTitle} className="ab-bento-img" />
            </button>
            <div className="ab-bento-subgrid">
              {galleryImages.slice(1, 5).map((img, i) => (
                <button
                  key={i}
                  type="button"
                  className="ab-bento-tile"
                  onClick={() => setShowGallery(true)}
                >
                  <SmartImage src={img} alt={`${listing.title} view ${i + 2}`} className="ab-bento-img" />
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ab-show-all-photos"
              onClick={() => setShowGallery(true)}
            >
              Show all {listing.images.length} photos
            </button>
          </div>

          {/* 2-Column Content + Sticky Booking Widget */}
          <div className="ab-detail-columns">
            <div className="ab-detail-left">
              <div className="ab-detail-overview">
                <h2>
                  {isStay
                    ? `${listing.propertyType} in ${listing.neighborhood}, ${listing.city}`
                    : `${listing.propertyType} in ${listing.city}`}
                </h2>
                <p>
                  {isStay
                    ? `${listing.guests} guests · ${listing.bedrooms} bedroom${
                        listing.bedrooms > 1 ? 's' : ''
                      } · ${listing.beds} bed${listing.beds > 1 ? 's' : ''} · ${
                        listing.bathrooms
                      } bathroom${listing.bathrooms > 1 ? 's' : ''}`
                    : `${listing.dateLabel} · Up to ${listing.guests} guests`}
                </p>
              </div>

              {/* Guest Favourite Laurel Card */}
              {listing.isGuestFavourite && (
                <div className="ab-laurel-box">
                  <div className="ab-laurel-badge">
                    <LaurelIcon size={22} />
                    <span>
                      Guest
                      <br />
                      favourite
                    </span>
                    <LaurelIcon flip size={22} />
                  </div>
                  <div className="ab-laurel-copy">
                    One of the most loved {isStay ? 'homes' : 'listings'} on Airbnb based on ratings,
                    reviews and reliability
                  </div>
                  <div className="ab-laurel-metrics">
                    <div className="ab-laurel-stat tabular-nums">
                      <strong>{listing.rating.toFixed(2)}</strong>
                      <div className="ab-stars-row">
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                      </div>
                    </div>
                    <div className="ab-laurel-sep" />
                    <div className="ab-laurel-stat tabular-nums">
                      <strong>{listing.reviewsCount}</strong>
                      <span>Reviews</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Host Row */}
              <div className="ab-host-row">
                <SmartImage
                  src={listing.host.avatar}
                  alt={listing.host.name}
                  className="ab-host-avatar"
                />
                <div>
                  <div className="ab-host-name">
                    Hosted by {listing.host.name}
                  </div>
                  <div className="ab-host-meta">
                    {listing.host.isSuperhost ? 'Superhost · ' : ''}
                    {listing.host.years} years hosting
                  </div>
                </div>
              </div>

              {/* Property Highlights */}
              <div className="ab-highlights">
                {listing.selfCheckIn && (
                  <div className="ab-highlight-item">
                    <AmenityIcon name="door" size={24} />
                    <div>
                      <strong>Self check-in</strong>
                      <p>Check yourself in with the smartlock or keybox.</p>
                    </div>
                  </div>
                )}
                <div className="ab-highlight-item">
                  <AmenityIcon name="shield" size={24} />
                  <div>
                    <strong>AirCover booking protection</strong>
                    <p>Every booking includes free protection from Host cancellations and listing inaccuracies.</p>
                  </div>
                </div>
                <div className="ab-highlight-item">
                  <AmenityIcon name="calendar" size={24} />
                  <div>
                    <strong>Free cancellation before 10 Dec</strong>
                    <p>Get a full refund if you change your plans.</p>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="ab-detail-section">
                <p className="ab-detail-desc">{listing.description}</p>
              </div>

              {/* Amenities */}
              {listing.amenities && listing.amenities.length > 0 && (
                <div className="ab-detail-section">
                  <h3>What this place offers</h3>
                  <div className="ab-amenities-grid">
                    {listing.amenities.map((a) => (
                      <div key={a} className="ab-amenity-row">
                        <AmenityIcon name={a} size={22} />
                        <span>{AMENITY_LABELS[a] || a}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviews */}
              <div className="ab-detail-section ab-reviews-section">
                <div className="ab-reviews-headline tabular-nums">
                  <StarIcon size={18} />
                  <span>
                    {listing.rating.toFixed(2)} · {listing.reviewsCount} reviews
                  </span>
                </div>

                <div className="ab-rating-bars">
                  {RATING_CATEGORIES.map((cat) => (
                    <div key={cat.label} className="ab-rating-bar-row">
                      <span>{cat.label}</span>
                      <div className="ab-bar-right">
                        <div className="ab-bar-track">
                          <div className="ab-bar-fill" style={{ width: `${(parseFloat(cat.score) / 5) * 100}%` }} />
                        </div>
                        <span className="tabular-nums">{cat.score}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="ab-reviews-grid">
                  {listing.reviews.map((rev) => (
                    <div key={rev.id} className="ab-review-card">
                      <div className="ab-review-author">
                        <span className="ab-review-avatar">{rev.author.charAt(0)}</span>
                        <div>
                          <strong>{rev.author}</strong>
                          <div>{rev.city}</div>
                        </div>
                      </div>
                      <div className="ab-review-date">
                        ★★★★★ · {rev.date}
                      </div>
                      <p className="ab-review-text">{rev.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sticky Reservation Box */}
            <aside className="ab-detail-right">
              <div className="ab-reserve-card">
                <div className="ab-reserve-price-head tabular-nums">
                  <strong>{formatMoney(listing.pricePerNight, currency)}</strong>{' '}
                  <span>{listing.priceUnit ? `/ ${listing.priceUnit}` : 'night'}</span>
                </div>

                <div className="ab-reserve-box">
                  {isStay && (
                    <div className="ab-reserve-row-split">
                      <div className="ab-reserve-cell">
                        <span className="ab-reserve-label">CHECK-IN</span>
                        <span className="ab-reserve-val">12 Dec 2026</span>
                      </div>
                      <div className="ab-reserve-cell is-right">
                        <span className="ab-reserve-label">NIGHTS</span>
                        <div className="ab-mini-stepper">
                          <button
                            type="button"
                            disabled={nights <= 1}
                            onClick={() => setNights((n) => Math.max(1, n - 1))}
                            aria-label="Decrease nights"
                          >
                            <MinusIcon size={11} />
                          </button>
                          <span className="tabular-nums">{nights}</span>
                          <button
                            type="button"
                            disabled={nights >= 14}
                            onClick={() => setNights((n) => Math.min(14, n + 1))}
                            aria-label="Increase nights"
                          >
                            <PlusIcon size={11} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="ab-reserve-cell is-full">
                    <div>
                      <span className="ab-reserve-label">GUESTS</span>
                      <span className="ab-reserve-val">
                        {guestCount} guest{guestCount > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="ab-mini-stepper">
                      <button
                        type="button"
                        disabled={guestCount <= 1}
                        onClick={() => setGuestCount((g) => Math.max(1, g - 1))}
                        aria-label="Decrease guests"
                      >
                        <MinusIcon size={11} />
                      </button>
                      <span className="tabular-nums">{guestCount}</span>
                      <button
                        type="button"
                        disabled={guestCount >= (listing.guests || 8)}
                        onClick={() => setGuestCount((g) => Math.min(listing.guests || 8, g + 1))}
                        aria-label="Increase guests"
                      >
                        <PlusIcon size={11} />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="ab-rausch-cta"
                  onClick={() =>
                    onProceedToReserve({
                      listing,
                      nights: isStay ? nights : 1,
                      guests: guestCount,
                      totalInr: grandTotal,
                    })
                  }
                >
                  Reserve
                </button>

                <p className="ab-reserve-note">You won&apos;t be charged yet</p>

                <div className="ab-price-breakdown tabular-nums">
                  <div className="ab-breakdown-row">
                    <span>
                      {formatMoney(listing.pricePerNight, currency)} × {unitCount}{' '}
                      {isStay
                        ? `night${unitCount > 1 ? 's' : ''}`
                        : `${listing.priceUnit || 'guest'}${unitCount > 1 ? 's' : ''}`}
                    </span>
                    <span>{formatMoney(baseSubtotal, currency)}</span>
                  </div>
                  {cleaningFee > 0 && (
                    <div className="ab-breakdown-row">
                      <span>Cleaning fee</span>
                      <span>{formatMoney(cleaningFee, currency)}</span>
                    </div>
                  )}
                  <div className="ab-breakdown-row">
                    <span>Airbnb service fee</span>
                    <span>{formatMoney(serviceFee, currency)}</span>
                  </div>
                  <div className="ab-breakdown-row">
                    <span>Taxes (GST 12%)</span>
                    <span>{formatMoney(gstTax, currency)}</span>
                  </div>
                  <div className="ab-breakdown-total">
                    <span>Total</span>
                    <span>{formatMoney(grandTotal, currency)}</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {showGallery && (
        <div className="ab-lightbox" role="dialog" aria-label="All photos">
          <div className="ab-lightbox-head">
            <button type="button" onClick={() => setShowGallery(false)}>
              <CloseIcon size={18} />
              <span>Close photos</span>
            </button>
          </div>
          <div className="ab-lightbox-grid">
            {listing.images.map((src, idx) => (
              <SmartImage
                key={idx}
                src={src}
                alt={`${listing.title} photo ${idx + 1}`}
                className="ab-lightbox-img"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
