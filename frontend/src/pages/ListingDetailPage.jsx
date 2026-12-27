import { useEffect, useState } from 'react';
import { bookingsApi, getStoredToken, listingsApi } from '../api/client';
import { formatMoney } from '../utils/currency';
import { computeNights, formatShortDate } from '../utils/dates';
import { SmartImage } from '../components/common/SmartImage';
import {
  AmenityIcon,
  CheckIcon,
  ChevronLeftIcon,
  CloseIcon,
  HeartIcon,
  LaurelIcon,
  MinusIcon,
  PlusIcon,
  ShareIcon,
  StarIcon,
} from '../components/icons/AirbnbIcons';
import { SleepArrangements } from '../components/ListingDetail/SleepArrangements';
import { MiniLocationMap } from '../components/Discovery/InteractiveMap';
import { AmenitiesModal } from '../components/ListingDetail/AmenitiesModal';
import { InlineAvailabilityCalendar } from '../components/ListingDetail/InlineAvailabilityCalendar';
import { MeetYourHost } from '../components/ListingDetail/MeetYourHost';
import { ThingsToKnow } from '../components/ListingDetail/ThingsToKnow';
import { ShareModal } from '../components/ListingDetail/ShareModal';
import { ReportListingModal } from '../components/ListingDetail/ReportListingModal';
import { ReviewSummaryModal } from '../components/ListingDetail/ReviewSummaryModal';

const AMENITY_LABELS = {
  wifi: 'Fast Wi-Fi (200+ Mbps)',
  pool: 'Private / Resort Pool',
  ac: 'Air conditioning',
  kitchen: 'Fully equipped kitchen',
  parking: 'Free parking on premises',
  workspace: 'Dedicated workspace',
  tv: '4K HDTV with streaming',
  pets: 'Pets allowed',
  washer: 'Washing machine',
  dryer: 'Dryer',
  hairdryer: 'Hair dryer',
  iron: 'Iron',
  smoke_alarm: 'Smoke alarm',
  first_aid: 'First aid kit',
};

const RATING_CATEGORIES = [
  { label: 'Cleanliness', score: '4.9' },
  { label: 'Accuracy', score: '5.0' },
  { label: 'Check-in', score: '4.9' },
  { label: 'Communication', score: '5.0' },
  { label: 'Location', score: '4.9' },
  { label: 'Value', score: '4.8' },
];

export function ListingDetailPage({
  listing,
  currency,
  currentUser,
  onOpenAuth,
  onListingUpdated,
  isSaved,
  onToggleSave,
  onOpenWishlistPicker,
  onClose,
  onProceedToReserve,
  onMessageHost,
  onShowToast,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
}) {
  const [showGallery, setShowGallery] = useState(false);
  const [activeTourFilter, setActiveTourFilter] = useState('All');
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showReserveCal, setShowReserveCal] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [bookedRanges, setBookedRanges] = useState([]);
  const [serverQuote, setServerQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteRetryNonce, setQuoteRetryNonce] = useState(0);

  const [checkIn, setCheckIn] = useState(() => {
    if (initialCheckIn) return initialCheckIn;
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 1);
    return d;
  });
  const [checkOut, setCheckOut] = useState(() => {
    if (initialCheckOut) return initialCheckOut;
    const base = initialCheckIn ? new Date(initialCheckIn) : new Date();
    base.setHours(0, 0, 0, 0);
    base.setDate(base.getDate() + (initialCheckIn ? 0 : 1) + (listing.nights || 2));
    return base;
  });
  const [guestCount, setGuestCount] = useState(
    Math.min(listing.guests || 2, Math.max(1, initialGuests || 2))
  );

  function toIsoYmd(d) {
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  const checkInIso = toIsoYmd(checkIn);
  const checkOutIso = toIsoYmd(checkOut);

  useEffect(() => {
    let cancelled = false;
    const stayCheck = listing.pillar === 'homes';
    const nightCount = stayCheck ? computeNights(checkIn, checkOut, listing.nights || 2) : 1;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setQuoteLoading(true);
      setQuoteError('');

      bookingsApi
        .quote({
          listingId: listing.id,
          listing,
          checkIn: stayCheck ? checkInIso : undefined,
          checkOut: stayCheck ? checkOutIso : undefined,
          nights: nightCount,
          guests: guestCount,
          paySchedule: 'full',
        })
        .then((res) => {
          if (cancelled) return;
          if (res.quote) setServerQuote(res.quote);
          if (res.availability) {
            setIsAvailable(Boolean(res.availability.available));
            setBookedRanges(
              Array.isArray(res.availability.bookedRanges) ? res.availability.bookedRanges : []
            );
          }
        })
        .catch((err) => {
          if (stayCheck && checkInIso && checkOutIso) {
            listingsApi
              .checkAvailability(listing.id, { checkIn: checkInIso, checkOut: checkOutIso })
              .then((av) => {
                if (!cancelled) {
                  setIsAvailable(Boolean(av.available));
                  setBookedRanges(Array.isArray(av.bookedRanges) ? av.bookedRanges : []);
                }
              })
              .catch(() => {
                if (!cancelled) {
                  setQuoteError(err.message || 'Could not refresh live pricing from server.');
                }
              });
          } else if (!cancelled) {
            setQuoteError(err.message || 'Could not refresh live pricing from server.');
          }
        })
        .finally(() => {
          if (!cancelled) setQuoteLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [listing, checkIn, checkOut, checkInIso, checkOutIso, guestCount, quoteRetryNonce]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape' && !showAllAmenities && !showAllReviews && !showShare && !showReport) {
        if (showGallery) setShowGallery(false);
        else if (showReserveCal) setShowReserveCal(false);
        else onClose();
      }
    }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose, showGallery, showReserveCal, showAllAmenities, showAllReviews, showShare, showReport]);

  const isStay = listing.pillar === 'homes';
  const nights = isStay ? computeNights(checkIn, checkOut, listing.nights || 2) : 1;
  const unitCount = isStay ? nights : guestCount;
  const baseSubtotal = serverQuote?.baseSubtotalInr ?? listing.pricePerNight * unitCount;
  const discountInr = serverQuote?.discountInr ?? (isStay && nights >= 7 ? Math.round(baseSubtotal * 0.1) : 0);
  const cleaningFee = serverQuote?.cleaningFeeInr ?? (isStay ? 850 : 0);
  const serviceFee = serverQuote?.serviceFeeInr ?? Math.round((baseSubtotal - discountInr) * 0.14);
  const gstTax = serverQuote?.gstInr ?? Math.round((baseSubtotal - discountInr + cleaningFee) * 0.12);
  const grandTotal = serverQuote?.totalInr ?? baseSubtotal - discountInr + cleaningFee + serviceFee + gstTax;

  const galleryImages = [...(listing.images || [])];
  while (galleryImages.length < 5 && galleryImages.length > 0) {
    galleryImages.push(galleryImages[galleryImages.length % listing.images.length]);
  }

  const photoTour = listing.photoTour || galleryImages.map((url, idx) => ({
    label: `Photo ${idx + 1}`,
    url,
  }));
  const tourTabs = ['All', ...Array.from(new Set(photoTour.map((p) => p.label)))];
  const visibleTourPhotos =
    activeTourFilter === 'All'
      ? photoTour
      : photoTour.filter((p) => p.label === activeTourFilter);

  return (
    <div className="ab-detail-overlay" role="dialog" aria-modal="true" aria-label={listing.fullTitle}>
      <div className="ab-detail-sheet">
        <div className="ab-detail-topbar">
          <button type="button" className="ab-detail-back" onClick={onClose}>
            <ChevronLeftIcon size={16} />
            <span>Back to results</span>
          </button>

          <div className="ab-detail-top-actions">
            <button type="button" className="ab-detail-action-btn" onClick={() => setShowShare(true)}>
              <ShareIcon size={15} />
              <span>Share</span>
            </button>
            <button
              type="button"
              className="ab-detail-action-btn"
              onClick={() => {
                if (isSaved) onToggleSave(listing.id);
                else onOpenWishlistPicker(listing);
              }}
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
            <button type="button" className="ab-bento-main" onClick={() => setShowGallery(true)}>
              <SmartImage src={galleryImages[0]} alt={listing.fullTitle} className="ab-bento-img" loading="eager" />
            </button>
            <div className="ab-bento-subgrid">
              {galleryImages.slice(1, 5).map((img, i) => (
                <button
                  key={i}
                  type="button"
                  className="ab-bento-tile"
                  onClick={() => setShowGallery(true)}
                >
                  <SmartImage src={img} alt={`${listing.title} view ${i + 2}`} className="ab-bento-img" loading="eager" />
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ab-show-all-photos"
              onClick={() => setShowGallery(true)}
            >
              Show all {photoTour.length} photos
            </button>
          </div>

          <div className="ab-detail-columns">
            <div className="ab-detail-left">
              <div className="ab-detail-overview">
                <h2>
                  {isStay
                    ? `${listing.placeScope || listing.propertyType} in ${listing.neighborhood}, ${listing.city}`
                    : `${listing.propertyType} in ${listing.neighborhood}, ${listing.city}`}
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
                    <button
                      type="button"
                      className="ab-laurel-stat tabular-nums"
                      onClick={() => setShowAllReviews(true)}
                    >
                      <strong>{listing.rating.toFixed(2)}</strong>
                      <div className="ab-stars-row">
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                        <StarIcon size={10} />
                      </div>
                    </button>
                    <div className="ab-laurel-sep" />
                    <button
                      type="button"
                      className="ab-laurel-stat tabular-nums"
                      onClick={() => setShowAllReviews(true)}
                    >
                      <strong>{listing.reviewsCount}</strong>
                      <span>Reviews</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="ab-host-row">
                <SmartImage
                  src={listing.host.avatar}
                  alt={listing.host.name}
                  className="ab-host-avatar"
                />
                <div>
                  <div className="ab-host-name">Hosted by {listing.host.name}</div>
                  <div className="ab-host-meta">
                    {listing.host.isSuperhost ? 'Superhost · ' : ''}
                    {listing.host.years} years hosting
                  </div>
                </div>
                <button
                  type="button"
                  className="ab-btn-dark ab-btn-small"
                  onClick={() => {
                    if (currentUser && getStoredToken()) {
                      if (isSaved) onToggleSave(listing.id);
                      else onOpenWishlistPicker(listing);
                    } else {
                      onOpenAuth('login');
                      onShowToast?.('Please log in to save places to your wishlist');
                    }
                  }}
                  style={{ marginLeft: 12, fontSize: 12 }}
                >
                  {currentUser && getStoredToken() ? (isSaved ? 'Saved' : 'Save') : 'Login to save'}
                </button>
              </div>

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
                    <strong>Free cancellation up to 24h before check-in</strong>
                    <p>Get a full refund if you change your plans early.</p>
                  </div>
                </div>
              </div>

              <div className="ab-detail-section">
                <p className="ab-detail-desc">{listing.description}</p>
              </div>

              {/* Experience / Service Specific Sections */}
              {!isStay && listing.includedItems && listing.includedItems.length > 0 && (
                <div className="ab-detail-section">
                  <h3>What&apos;s included</h3>
                  <div className="ab-included-list">
                    {listing.includedItems.map((inc) => (
                      <div key={inc} className="ab-included-item">
                        <CheckIcon size={16} />
                        <span>{inc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!isStay && listing.itinerary && listing.itinerary.length > 0 && (
                <div className="ab-detail-section">
                  <h3>{listing.pillar === 'experiences' ? "What you'll do" : 'How it works'}</h3>
                  <ol className="ab-itinerary-list">
                    {listing.itinerary.map((step, i) => (
                      <li key={i}>
                        <span className="ab-itinerary-step-num">{i + 1}</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {isStay && <SleepArrangements sleepRooms={listing.sleepRooms} />}

              {isStay && listing.amenities && listing.amenities.length > 0 && (
                <div className="ab-detail-section">
                  <h3>What this place offers</h3>
                  <div className="ab-amenities-grid">
                    {listing.amenities.slice(0, 8).map((a) => (
                      <div key={a} className="ab-amenity-row">
                        <AmenityIcon name={a} size={22} />
                        <span>{AMENITY_LABELS[a] || a}</span>
                      </div>
                    ))}
                    {listing.amenities.length > 8 && (
                      <div className="ab-amenity-row">
                        <span className="ab-amenity-count">
                          +{listing.amenities.length - 8} more
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ab-btn-outline"
                    style={{ marginTop: 22 }}
                    onClick={() => setShowAllAmenities(true)}
                  >
                    Show all {listing.amenities.length} amenities
                  </button>
                </div>
              )}

              {isStay && (
                <InlineAvailabilityCalendar
                  city={listing.city}
                  checkIn={checkIn}
                  checkOut={checkOut}
                  nights={nights}
                  bookedRanges={bookedRanges}
                  onChangeDates={(inD, outD) => {
                    setCheckIn(inD);
                    setCheckOut(outD);
                  }}
                />
              )}

              {/* Reviews */}
              <div className="ab-detail-section">
                <div className="ab-reviews-headline tabular-nums">
                  <StarIcon size={18} />
                  <span>
                    {listing.rating.toFixed(2)} · {listing.reviewsCount} reviews
                  </span>
                </div>

                <div className="ab-rating-bars">
                  {(Array.isArray(listing.categoryRatings) && listing.categoryRatings.length > 0
                    ? listing.categoryRatings
                    : RATING_CATEGORIES
                  ).map((cat) => (
                    <div key={cat.label} className="ab-rating-bar-row">
                      <span>{cat.label}</span>
                      <div className="ab-bar-right">
                        <div className="ab-bar-track">
                          <div
                            className="ab-bar-fill"
                            style={{ width: `${(parseFloat(cat.score) / 5) * 100}%` }}
                          />
                        </div>
                        <span className="tabular-nums">{cat.score}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="ab-reviews-grid">
                  {listing.reviews.slice(0, 4).map((rev) => (
                    <div key={rev.id} className="ab-review-card">
                      <div className="ab-review-author">
                        <span className="ab-review-avatar">{rev.author.charAt(0)}</span>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong>{rev.author}</strong>
                            {rev.verifiedBooking && (
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: '#008a05',
                                  background: '#eef8ef',
                                  padding: '1px 6px',
                                  borderRadius: 999,
                                }}
                              >
                                Verified stay
                              </span>
                            )}
                          </div>
                          <div>{rev.city}</div>
                        </div>
                      </div>
                      <div className="ab-review-date">★★★★★ · {rev.date}</div>
                      <p className="ab-review-text">{rev.text}</p>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="ab-btn-outline"
                  style={{ marginTop: 24 }}
                  onClick={() => setShowAllReviews(true)}
                >
                  Show all {listing.reviewsCount} reviews
                </button>
              </div>

              {/* Where you'll be */}
              <div className="ab-detail-section">
                <h3>Where you&apos;ll be</h3>
                <p className="ab-inline-cal-sub" style={{ marginTop: 0, marginBottom: 14 }}>
                  {listing.neighborhood}, {listing.city}, India
                </p>
                <MiniLocationMap
                  coords={listing.coords}
                  label={`${listing.neighborhood}, ${listing.city}`}
                />
              </div>

              <MeetYourHost listing={listing} onMessageHost={onMessageHost} />

              <ThingsToKnow
                listing={listing}
                onOpenReport={() => {
                  if (!currentUser || !getStoredToken()) {
                    onOpenAuth('login');
                    onShowToast?.('Please log in to report a listing');
                    return;
                  }
                  setShowReport(true);
                }}
              />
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
                    <button
                      type="button"
                      className="ab-reserve-row-split ab-reserve-date-btn"
                      onClick={() => setShowReserveCal((prev) => !prev)}
                    >
                      <div className="ab-reserve-cell">
                        <span className="ab-reserve-label">CHECK-IN</span>
                        <span className="ab-reserve-val">
                          {checkIn ? formatShortDate(checkIn) : 'Add date'}
                        </span>
                      </div>
                      <div className="ab-reserve-cell is-right">
                        <span className="ab-reserve-label">CHECKOUT</span>
                        <span className="ab-reserve-val">
                          {checkOut ? formatShortDate(checkOut) : 'Add date'}
                        </span>
                      </div>
                    </button>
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

                {showReserveCal && isStay && (
                  <div className="ab-reserve-cal-drawer">
                    <InlineAvailabilityCalendar
                      city={listing.city}
                      checkIn={checkIn}
                      checkOut={checkOut}
                      nights={nights}
                      bookedRanges={bookedRanges}
                      onChangeDates={(inD, outD) => {
                        setCheckIn(inD);
                        setCheckOut(outD);
                        if (inD && outD) setShowReserveCal(false);
                      }}
                    />
                    <button
                      type="button"
                      className="ab-btn-dark"
                      style={{ width: '100%', height: 38, fontSize: 13 }}
                      onClick={() => setShowReserveCal(false)}
                    >
                      Close calendar
                    </button>
                  </div>
                )}

                {quoteLoading && (
                  <p className="ab-reserve-note" style={{ marginBottom: 8 }}>
                    Checking availability &amp; GST quote…
                  </p>
                )}

                {quoteError && (
                  <div className="ab-auth-error" role="alert" style={{ marginBottom: 10 }}>
                    <span>{quoteError} </span>
                    <button
                      type="button"
                      className="ab-reset-link"
                      onClick={() => setQuoteRetryNonce((n) => n + 1)}
                    >
                      Retry
                    </button>
                  </div>
                )}

                {!isAvailable && (
                  <div className="ab-auth-error" role="alert" style={{ marginBottom: 10 }}>
                    Those dates are already reserved. Try adjusting your check-in or check-out dates.
                  </div>
                )}

                <button
                  type="button"
                  className="ab-rausch-cta"
                  disabled={!isAvailable}
                  onClick={() => {
                    if (isStay && (!checkIn || !checkOut)) {
                      setShowReserveCal(true);
                      onShowToast?.('Please select check-in and check-out dates.');
                      return;
                    }
                    onProceedToReserve({
                      listing,
                      nights,
                      checkIn: isStay ? checkInIso : undefined,
                      checkOut: isStay ? checkOutIso : undefined,
                      checkInLabel: checkIn ? formatShortDate(checkIn) : '',
                      checkOutLabel: checkOut ? formatShortDate(checkOut) : '',
                      guests: guestCount,
                      totalInr: grandTotal,
                    });
                  }}
                >
                  {isAvailable ? 'Reserve' : 'Dates unavailable'}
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
                  {discountInr > 0 && (
                    <div className="ab-breakdown-row" style={{ color: '#008a05' }}>
                      <span>Weekly stay discount (10%)</span>
                      <span>−{formatMoney(discountInr, currency)}</span>
                    </div>
                  )}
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

              {listing.rareFind && (
                <div className="ab-rare-find-box">
                  <span className="ab-rare-diamond" aria-hidden="true">💎</span>
                  <div>
                    <strong>This is a rare find.</strong> {listing.host.name}&apos;s place is usually
                    booked.
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>

        {/* Sticky Mobile Bottom Reserve Bar */}
        <div className="ab-mobile-reserve-bar">
          <div className="ab-mobile-reserve-meta tabular-nums">
            <div>
              <strong>{formatMoney(grandTotal, currency)}</strong>{' '}
              <span>
                total · {isStay ? `${nights} night${nights > 1 ? 's' : ''}` : `${guestCount} guest${guestCount > 1 ? 's' : ''}`}
              </span>
            </div>
            <button
              type="button"
              className="ab-reset-link"
              style={{ fontSize: 12 }}
              onClick={() => {
                setShowReserveCal(true);
                document.querySelector('.ab-reserve-card')?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center',
                });
              }}
            >
              {isStay
                ? `${checkIn ? formatShortDate(checkIn) : '12 Dec'} – ${
                    checkOut ? formatShortDate(checkOut) : '14 Dec'
                  }`
                : listing.dateLabel}
            </button>
          </div>

          <button
            type="button"
            className="ab-rausch-cta ab-mobile-reserve-cta"
            disabled={!isAvailable}
            onClick={() =>
              onProceedToReserve({
                listing,
                nights,
                checkIn: isStay ? checkInIso : undefined,
                checkOut: isStay ? checkOutIso : undefined,
                checkInLabel: checkIn ? formatShortDate(checkIn) : '12 Dec',
                checkOutLabel: checkOut ? formatShortDate(checkOut) : '14 Dec',
                guests: guestCount,
                totalInr: grandTotal,
              })
            }
          >
            {isAvailable ? 'Reserve' : 'Unavailable'}
          </button>
        </div>
      </div>

      {/* Categorized Photo Tour Lightbox */}
      {showGallery && (
        <div className="ab-lightbox" role="dialog" aria-label="Photo tour">
          <div className="ab-lightbox-head">
            <button type="button" onClick={() => setShowGallery(false)}>
              <CloseIcon size={18} />
              <span>Close photo tour</span>
            </button>

            <div className="ab-lightbox-tabs no-scrollbar">
              {tourTabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`ab-flex-pill ${activeTourFilter === t ? 'is-selected' : ''}`}
                  onClick={() => setActiveTourFilter(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="ab-lightbox-grid">
            {visibleTourPhotos.map((photo, idx) => (
              <figure key={idx} className="ab-lightbox-figure">
                <SmartImage
                  src={photo.url}
                  alt={`${listing.title} — ${photo.label}`}
                  className="ab-lightbox-img"
                  loading="eager"
                />
                <figcaption>{photo.label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      {showAllAmenities && (
        <AmenitiesModal amenities={listing.amenities} onClose={() => setShowAllAmenities(false)} />
      )}
      {showAllReviews && (
        <ReviewSummaryModal
          listing={listing}
          currentUser={currentUser}
          onOpenAuth={onOpenAuth}
          onListingUpdated={onListingUpdated}
          onShowToast={onShowToast}
          onClose={() => setShowAllReviews(false)}
        />
      )}
      {showShare && (
        <ShareModal
          listing={listing}
          onClose={() => setShowShare(false)}
          onShowToast={onShowToast}
        />
      )}
      {showReport && (
        <ReportListingModal
          listing={listing}
          onClose={() => setShowReport(false)}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
}
