import { formatMoney } from '../utils/currency';
import { SmartImage } from '../components/common/SmartImage';

export function TripsPage({
  trips,
  currency,
  onSelectListing,
  onMessageHost,
  onCancelTrip,
  onBackExplore,
}) {
  return (
    <div className="ab-container ab-page-shell">
      <div className="ab-page-header-row">
        <div>
          <button type="button" className="ab-reset-link" onClick={onBackExplore}>
            ← Back to Explore
          </button>
          <h1 className="ab-page-title">Trips</h1>
        </div>
      </div>

      {trips.length === 0 ? (
        <div className="ab-empty-results" style={{ marginTop: 20 }}>
          <h3>No trips booked...yet!</h3>
          <p>Time to dust off your bags and start planning your next adventure across India.</p>
          <button type="button" className="ab-btn-dark" onClick={onBackExplore}>
            Start searching
          </button>
        </div>
      ) : (
        <div className="ab-trips-grid">
          {trips.map((trip) => {
            const isCancelled = trip.status === 'cancelled';
            return (
              <div key={trip.id} className={`ab-trip-card ${isCancelled ? 'is-cancelled' : ''}`}>
                <div
                  className="ab-trip-media"
                  onClick={() => onSelectListing(trip.listing)}
                >
                  <SmartImage
                    src={trip.listing.images[0]}
                    alt={trip.listing.title}
                    className="ab-trip-img"
                  />
                  <span className={`ab-trip-status-pill ${isCancelled ? 'is-cancelled' : ''}`}>
                    {isCancelled ? 'Cancelled' : `Confirmed · ${trip.confirmationCode}`}
                  </span>
                </div>

                <div className="ab-trip-body">
                  <h3>{trip.listing.fullTitle || trip.listing.title}</h3>
                  <p className="ab-trip-meta">
                    {trip.listing.neighborhood ? `${trip.listing.neighborhood}, ` : ''}
                    {trip.listing.city}
                  </p>
                  <p className="ab-trip-meta">
                    {trip.checkInLabel && trip.checkOutLabel
                      ? `${trip.checkInLabel} – ${trip.checkOutLabel}`
                      : trip.listing.dateLabel}{' '}
                    · {trip.nights} night{trip.nights > 1 ? 's' : ''} · {trip.guests} guest
                    {trip.guests > 1 ? 's' : ''}
                  </p>

                  <div className="ab-trip-total tabular-nums">
                    Total paid ({(trip.payMethod || 'upi').toUpperCase()}):{' '}
                    <strong>{formatMoney(trip.totalInr, currency)}</strong>
                  </div>

                  <div className="ab-trip-actions">
                    <button
                      type="button"
                      className="ab-btn-outline"
                      onClick={() => onMessageHost(trip.listing)}
                    >
                      Message host
                    </button>
                    {!isCancelled && (
                      <button
                        type="button"
                        className="ab-reset-link"
                        onClick={() => onCancelTrip(trip.id)}
                      >
                        Cancel reservation
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
