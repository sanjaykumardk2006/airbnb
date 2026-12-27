import { useState } from 'react';
import { getStoredToken, userApi } from '../api/client';
import { formatMoney } from '../utils/currency';
import { SmartImage } from '../components/common/SmartImage';

export function TripsPage({
  trips,
  currency,
  onSelectListing,
  onMessageHost,
  onCancelTrip,
  onSettleBalance,
  onBackExplore,
  onShowToast,
}) {
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  async function handleCopyInvoice(trip) {
    if (getStoredToken()) {
      try {
        const { receipt } = await userApi.getReceipt(trip.id);
        if (receipt?.amounts && receipt?.reservation) {
          const text = [
            `Airbnb India GST Invoice ${receipt.invoiceNumber} (SAC ${receipt.sacCode})`,
            `Reservation: ${receipt.reservation.confirmationCode} · ${receipt.reservation.listingTitle} (${receipt.reservation.city})`,
            `GST Total: ${formatMoney(receipt.amounts.totalInr, currency)} (CGST ${formatMoney(
              receipt.amounts.cgstInr,
              currency
            )} + SGST ${formatMoney(receipt.amounts.sgstInr, currency)})`,
            receipt.recipient?.gstin ? `Buyer GSTIN: ${receipt.recipient.gstin}` : 'Personal B2C Invoice',
          ].join('\n');
          navigator.clipboard?.writeText(text).catch(() => {});
          onShowToast?.(`Copied GST invoice ${receipt.invoiceNumber}`);
          return;
        }
      } catch {
        // Fallback when trip is local-only
      }
    }
    const localSummary = `Reservation ${trip.confirmationCode}: ${trip.listing.title} (${trip.listing.city}) — ${formatMoney(
      trip.totalInr,
      currency
    )}`;
    navigator.clipboard?.writeText(localSummary).catch(() => {});
    onShowToast?.(`Copied receipt for ${trip.confirmationCode}`);
  }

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
                <div className="ab-trip-media" onClick={() => onSelectListing(trip.listing)}>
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
                    ·{' '}
                    {trip.listing?.pillar === 'homes'
                      ? `${trip.nights} night${trip.nights > 1 ? 's' : ''}`
                      : `${trip.guests} ${trip.listing?.priceUnit || 'guest'}${
                          trip.guests > 1 ? 's' : ''
                        }`}{' '}
                    · {trip.guests} guest{trip.guests > 1 ? 's' : ''}
                  </p>

                  <div className="ab-trip-total tabular-nums">
                    Total paid ({(trip.payMethod || 'upi').toUpperCase()}):{' '}
                    <strong>{formatMoney(trip.paidNowInr ?? trip.totalInr, currency)}</strong>
                    {!isCancelled &&
                      Math.max(0, (trip.totalInr || 0) - (trip.paidNowInr ?? trip.totalInr ?? 0)) >
                        0 && (
                        <span>
                          {' '}
                          · Balance due:{' '}
                          <strong>
                            {formatMoney(
                              (trip.totalInr || 0) - (trip.paidNowInr ?? trip.totalInr ?? 0),
                              currency
                            )}
                          </strong>
                        </span>
                      )}
                  </div>

                  <div className="ab-trip-actions">
                    <button
                      type="button"
                      className="ab-btn-outline"
                      onClick={() => onMessageHost(trip.listing)}
                    >
                      Message host
                    </button>
                    <button
                      type="button"
                      className="ab-btn-outline"
                      onClick={() => handleCopyInvoice(trip)}
                    >
                      GST invoice
                    </button>
                    {!isCancelled &&
                      Math.max(0, (trip.totalInr || 0) - (trip.paidNowInr ?? trip.totalInr ?? 0)) >
                        0 &&
                      onSettleBalance && (
                        <button
                          type="button"
                          className="ab-btn-dark"
                          style={{ padding: '8px 14px', fontSize: 13 }}
                          onClick={async () => {
                            try {
                              await onSettleBalance(trip.id, {
                                paymentMethod: trip.payMethod || 'upi',
                              });
                              onShowToast?.('Remaining balance paid cleanly');
                            } catch (err) {
                              onShowToast?.(err.message || 'Unable to settle balance');
                            }
                          }}
                        >
                          Pay balance
                        </button>
                      )}
                    {!isCancelled &&
                      (confirmCancelId === trip.id ? (
                        <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="ab-btn-dark"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                            onClick={() => {
                              setConfirmCancelId(null);
                              onCancelTrip(trip.id);
                            }}
                          >
                            Confirm cancel
                          </button>
                          <button
                            type="button"
                            className="ab-reset-link"
                            onClick={() => setConfirmCancelId(null)}
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="ab-reset-link"
                          onClick={() => setConfirmCancelId(trip.id)}
                        >
                          Cancel reservation
                        </button>
                      ))}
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
