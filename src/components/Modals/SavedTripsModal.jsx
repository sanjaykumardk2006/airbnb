import { formatMoney } from '../../utils/currency';
import { SmartImage } from '../common/SmartImage';
import { CloseIcon } from '../icons/AirbnbIcons';

export function SavedTripsModal({
  mode, // 'wishlists' | 'trips'
  savedListings,
  trips,
  currency,
  onSelectListing,
  onRemoveSaved,
  onClose,
}) {
  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label={mode}>
      <div className="ab-modal-card ab-saved-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>{mode === 'wishlists' ? 'Wishlists' : 'Trips'}</h2>
          <span style={{ width: 32 }} />
        </div>

        <div className="ab-modal-scroll">
          {mode === 'wishlists' ? (
            savedListings.length === 0 ? (
              <div className="ab-saved-empty">
                <h3>No saved stays yet</h3>
                <p>Tap the heart icon on any home, experience, or service to save it here.</p>
              </div>
            ) : (
              <div className="ab-saved-list">
                {savedListings.map((item) => (
                  <div
                    key={item.id}
                    className="ab-saved-row"
                    onClick={() => {
                      onClose();
                      onSelectListing(item);
                    }}
                  >
                    <SmartImage src={item.images[0]} alt={item.title} className="ab-saved-thumb" />
                    <div className="ab-saved-info">
                      <strong>{item.fullTitle || item.title}</strong>
                      <span>
                        {item.neighborhood}, {item.city} · ★ {item.rating.toFixed(2)}
                      </span>
                      <span className="tabular-nums">
                        <strong>{formatMoney(item.pricePerNight, currency)}</strong> night
                      </span>
                    </div>
                    <button
                      type="button"
                      className="ab-remove-saved"
                      aria-label="Remove from wishlist"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSaved(item.id);
                      }}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : trips.length === 0 ? (
            <div className="ab-saved-empty">
              <h3>No trips booked… yet!</h3>
              <p>Time to dust off your bags and start planning your next getaway across India.</p>
            </div>
          ) : (
            <div className="ab-saved-list">
              {trips.map((trip) => (
                <div
                  key={trip.id}
                  className="ab-saved-row"
                  onClick={() => {
                    onClose();
                    onSelectListing(trip.listing);
                  }}
                >
                  <SmartImage
                    src={trip.listing.images[0]}
                    alt={trip.listing.title}
                    className="ab-saved-thumb"
                  />
                  <div className="ab-saved-info">
                    <span className="ab-trip-code">Confirmed · {trip.confirmationCode}</span>
                    <strong>{trip.listing.fullTitle || trip.listing.title}</strong>
                    <span>
                      {trip.listing.city} · {trip.nights} night{trip.nights > 1 ? 's' : ''} ·{' '}
                      {trip.guests} guest{trip.guests > 1 ? 's' : ''}
                    </span>
                    <span className="tabular-nums">
                      Total paid: <strong>{formatMoney(trip.totalInr, currency)}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
