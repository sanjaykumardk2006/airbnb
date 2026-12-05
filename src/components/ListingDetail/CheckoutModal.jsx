import { useState } from 'react';
import { formatMoney } from '../../utils/currency';
import { SmartImage } from '../common/SmartImage';
import { CheckIcon, ChevronLeftIcon, CloseIcon, StarIcon } from '../icons/AirbnbIcons';

export function CheckoutModal({ bookingDraft, currency, onClose, onConfirmBooking }) {
  const [payMethod, setPayMethod] = useState('upi'); // 'upi' | 'card' | 'netbanking'
  const [upiId, setUpiId] = useState('');
  const [cardNum, setCardNum] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [isConfirmed, setIsConfirmed] = useState(false);

  const { listing, nights, guests, totalInr } = bookingDraft;

  function handleConfirm(e) {
    e.preventDefault();
    onConfirmBooking({
      id: `trip-${Date.now()}`,
      listing,
      nights,
      guests,
      totalInr,
      payMethod,
      bookedAt: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      confirmationCode: `HM${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    });
    setIsConfirmed(true);
  }

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm and pay">
      <div className="ab-modal-card ab-checkout-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            {isConfirmed ? <CloseIcon size={16} /> : <ChevronLeftIcon size={16} />}
          </button>
          <h2>{isConfirmed ? 'Reservation confirmed' : 'Confirm and pay'}</h2>
          <span style={{ width: 32 }} />
        </div>

        {isConfirmed ? (
          <div className="ab-confirmed-state">
            <div className="ab-confirmed-check">
              <CheckIcon size={26} />
            </div>
            <h3>You&apos;re going to {listing.city}!</h3>
            <p>
              Your stay at <strong>{listing.fullTitle || listing.title}</strong> is confirmed for{' '}
              {guests} guest{guests > 1 ? 's' : ''}. You can view your itinerary anytime under Trips.
            </p>
            <div className="ab-confirmed-summary tabular-nums">
              <div>
                <span>Total paid ({payMethod.toUpperCase()})</span>
                <strong>{formatMoney(totalInr, currency)}</strong>
              </div>
              <div>
                <span>Free cancellation</span>
                <strong>Before 10 Dec 2026</strong>
              </div>
            </div>
            <button type="button" className="ab-rausch-cta" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <form className="ab-checkout-body" onSubmit={handleConfirm}>
            <div className="ab-checkout-left">
              <div className="ab-checkout-section">
                <h3>Your trip</h3>
                <div className="ab-checkout-trip-row">
                  <div>
                    <strong>Dates</strong>
                    <p>{listing.dateLabel} ({nights} night{nights > 1 ? 's' : ''})</p>
                  </div>
                </div>
                <div className="ab-checkout-trip-row">
                  <div>
                    <strong>Guests</strong>
                    <p>{guests} guest{guests > 1 ? 's' : ''}</p>
                  </div>
                </div>
              </div>

              <div className="ab-checkout-section">
                <h3>Pay with</h3>
                <div className="ab-pay-methods">
                  {[
                    { id: 'upi', label: 'UPI (GPay, PhonePe, BHIM)' },
                    { id: 'card', label: 'Credit or debit card' },
                    { id: 'netbanking', label: 'NetBanking (India)' },
                  ].map((m) => (
                    <label key={m.id} className={`ab-pay-option ${payMethod === m.id ? 'is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="payMethod"
                        checked={payMethod === m.id}
                        onChange={() => setPayMethod(m.id)}
                      />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </div>

                {payMethod === 'upi' && (
                  <div className="ab-pay-field">
                    <label htmlFor="ab-upi">Enter your UPI ID</label>
                    <input
                      id="ab-upi"
                      type="text"
                      placeholder="name@okhdfcbank"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      required
                    />
                  </div>
                )}

                {payMethod === 'card' && (
                  <div className="ab-pay-field">
                    <label htmlFor="ab-card">Card number</label>
                    <input
                      id="ab-card"
                      type="text"
                      placeholder="4532 •••• •••• 1290"
                      value={cardNum}
                      onChange={(e) => setCardNum(e.target.value)}
                      required
                    />
                  </div>
                )}

                {payMethod === 'netbanking' && (
                  <div className="ab-pay-field">
                    <label htmlFor="ab-bank">Select bank</label>
                    <select id="ab-bank" value={bankName} onChange={(e) => setBankName(e.target.value)}>
                      <option>HDFC Bank</option>
                      <option>ICICI Bank</option>
                      <option>State Bank of India</option>
                      <option>Axis Bank</option>
                      <option>Kotak Mahindra Bank</option>
                    </select>
                  </div>
                )}
              </div>

              <button type="submit" className="ab-rausch-cta">
                Confirm and pay · {formatMoney(totalInr, currency)}
              </button>
            </div>

            <div className="ab-checkout-right">
              <div className="ab-checkout-summary-box">
                <div className="ab-checkout-listing">
                  <SmartImage
                    src={listing.images[0]}
                    alt={listing.title}
                    className="ab-checkout-thumb"
                  />
                  <div>
                    <span className="ab-checkout-kicker">{listing.propertyType}</span>
                    <strong>{listing.fullTitle || listing.title}</strong>
                    <div className="ab-card-rating tabular-nums" style={{ marginTop: 4 }}>
                      <StarIcon size={11} />
                      <span>{listing.rating.toFixed(2)}</span>
                      <span>({listing.reviewsCount} reviews)</span>
                    </div>
                  </div>
                </div>
                <div className="ab-breakdown-total tabular-nums" style={{ marginTop: 18 }}>
                  <span>Total ({currency})</span>
                  <span>{formatMoney(totalInr, currency)}</span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
