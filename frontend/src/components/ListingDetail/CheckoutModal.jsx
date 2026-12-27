import { useEffect, useRef, useState } from 'react';
import { bookingsApi, getStoredToken, paymentsApi } from '../../api/client';
import { formatMoney } from '../../utils/currency';
import { createConfirmationCode, createId } from '../../utils/ids';
import { openRazorpayCheckout } from '../../utils/razorpayClient';
import { getStripeClient, isValidLuhn } from '../../utils/stripeClient';
import { SmartImage } from '../common/SmartImage';
import { CheckIcon, ChevronLeftIcon, CloseIcon, StarIcon } from '../icons/AirbnbIcons';

function detectCardBrand(digits) {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

export function CheckoutModal({
  bookingDraft,
  currency,
  defaultGstin = '',
  currentUser = null,
  onOpenAuth,
  onClose,
  onConfirmBooking,
}) {
  const [paySchedule, setPaySchedule] = useState('full'); // 'full' | 'part'
  const [payMethod, setPayMethod] = useState('upi'); // 'upi' | 'card' | 'netbanking'
  const [upiId, setUpiId] = useState('');
  const [cardNum, setCardNum] = useState('');
  const [gstNumber, setGstNumber] = useState(defaultGstin);
  const [bankName, setBankName] = useState('HDFC Bank');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [serverQuote, setServerQuote] = useState(null);
  const [gatewayConfig, setGatewayConfig] = useState({ provider: 'simulator', stripeReady: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const cardMountRef = useRef(null);
  const stripeRef = useRef(null);
  const cardElementRef = useRef(null);

  const { listing, nights, guests, totalInr, checkIn, checkOut, checkInLabel, checkOutLabel } =
    bookingDraft;

  const useLiveRazorpay = Boolean(gatewayConfig.razorpayReady && gatewayConfig.razorpayKeyId);
  const useLiveStripeElement = Boolean(
    !useLiveRazorpay && gatewayConfig.stripeReady && gatewayConfig.publishableKey && payMethod === 'card'
  );

  useEffect(() => {
    let cancelled = false;
    paymentsApi
      .getConfig()
      .then((cfg) => {
        if (!cancelled && cfg?.provider) setGatewayConfig(cfg);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!useLiveStripeElement || !cardMountRef.current) return undefined;
    let active = true;
    let mountedEl = null;

    getStripeClient(gatewayConfig.publishableKey)
      .then((stripe) => {
        if (!active || !stripe || !cardMountRef.current) return;
        stripeRef.current = stripe;
        const elements = stripe.elements();
        mountedEl = elements.create('card', {
          hidePostalCode: true,
          style: {
            base: {
              fontSize: '15px',
              color: '#222222',
              '::placeholder': { color: '#717171' },
            },
          },
        });
        mountedEl.mount(cardMountRef.current);
        cardElementRef.current = mountedEl;
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load Stripe card input.');
      });

    return () => {
      active = false;
      if (mountedEl) {
        mountedEl.unmount();
        cardElementRef.current = null;
      }
    };
  }, [useLiveStripeElement, gatewayConfig.publishableKey]);

  useEffect(() => {
    let cancelled = false;
    bookingsApi
      .quote({
        listingId: listing.id,
        listing,
        checkIn,
        checkOut,
        nights,
        guests,
        paySchedule: paySchedule === 'part' ? 'split' : 'full',
      })
      .then((res) => {
        if (!cancelled && res.quote) {
          setServerQuote(res.quote);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [listing, checkIn, checkOut, nights, guests, paySchedule]);

  const effectiveTotalInr = serverQuote?.totalInr ?? totalInr;
  const dueNowInr =
    serverQuote?.dueNowInr ?? (paySchedule === 'part' ? Math.round(effectiveTotalInr * 0.5) : effectiveTotalInr);

  async function handleConfirm(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (!getStoredToken()) {
        setError('Please log in first to complete your booking and payment.');
        if (onOpenAuth) onOpenAuth('login');
        setSubmitting(false);
        return;
      }
      const cardDigits = cardNum.replace(/[^\d]/g, '');
      if (payMethod === 'card' && !useLiveStripeElement && !useLiveRazorpay) {
        if (cardDigits.length < 13 || cardDigits.length > 19 || !isValidLuhn(cardDigits)) {
          setError('Please enter a valid 13–19 digit debit/credit card number.');
          setSubmitting(false);
          return;
        }
      }
      if (useLiveStripeElement && (!stripeRef.current || !cardElementRef.current)) {
        setError('Stripe Card form is still initializing. Please wait a moment.');
        setSubmitting(false);
        return;
      }

      const tripPayload = {
        id: createId('trip'),
        listing,
        nights,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        checkInLabel,
        checkOutLabel,
        guests,
        totalInr: effectiveTotalInr,
        paidNowInr: dueNowInr,
        remainingBalanceInr: Math.max(0, effectiveTotalInr - dueNowInr),
        paymentStatus: paySchedule === 'part' ? 'partially_paid' : 'paid',
        payMethod,
        paymentMethod: payMethod,
        paySchedule: paySchedule === 'part' ? 'split' : 'full',
        upiId: payMethod === 'upi' ? upiId.trim() : undefined,
        gstin: gstNumber.trim() || undefined,
        gstNumber: gstNumber.trim() || null,
        status: 'confirmed',
        bookedAt: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        confirmationCode: createConfirmationCode(),
      };
      // PCI-DSS safe tokenization: never transmit raw PAN over our backend API
      const intentPayload = {
        listingId: listing.id,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        nights,
        guests,
        paySchedule: paySchedule === 'part' ? 'split' : 'full',
        paymentMethod: payMethod,
        razorpayCheckout: useLiveRazorpay || undefined,
        upiId: !useLiveRazorpay && payMethod === 'upi' ? upiId.trim() : undefined,
        stripeElement: useLiveStripeElement || undefined,
        cardLast4:
          !useLiveRazorpay && payMethod === 'card' && !useLiveStripeElement
            ? cardDigits.slice(-4)
            : undefined,
        cardBrand:
          !useLiveRazorpay && payMethod === 'card' && !useLiveStripeElement
            ? detectCardBrand(cardDigits)
            : undefined,
        bankName: payMethod === 'netbanking' ? bankName : undefined,
        gstin: gstNumber.trim() || undefined,
      };

      const confirmWithGateway = useLiveRazorpay
        ? async (intent) => {
            if (!intent?.providerOrderId || !intent?.razorpayKeyId) {
              throw new Error('Razorpay order details missing from server.');
            }
            return openRazorpayCheckout({
              key: intent.razorpayKeyId,
              orderId: intent.providerOrderId,
              amountPaise: intent.amountPaise || Math.round(dueNowInr * 100),
              currency: intent.currency || 'INR',
              name: 'Airbnb India',
              description: `${listing.title} · ${nights} night${nights > 1 ? 's' : ''}`,
              prefill: {
                name: currentUser?.name || undefined,
                email: currentUser?.email || undefined,
                contact: currentUser?.phone || undefined,
              },
              notes: {
                listingId: listing.id,
                confirmationCode: tripPayload.confirmationCode,
              },
            });
          }
        : useLiveStripeElement
        ? async (intent) => {
            if (!intent?.clientSecret) {
              throw new Error('Stripe client secret missing from server.');
            }
            const res = await stripeRef.current.confirmCardPayment(intent.clientSecret, {
              payment_method: {
                card: cardElementRef.current,
              },
            });
            if (res.error) {
              throw new Error(res.error.message || 'Stripe card authorization failed.');
            }
            if (res.paymentIntent?.status !== 'succeeded') {
              throw new Error(`Unexpected payment status: ${res.paymentIntent?.status}`);
            }
            return {};
          }
        : null;

      await onConfirmBooking(tripPayload, intentPayload, confirmWithGateway);
      setIsConfirmed(true);
    } catch (err) {
      setError(err.message || 'Unable to complete booking. Please review your details.');
    } finally {
      setSubmitting(false);
    }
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
                <span>Paid now ({payMethod.toUpperCase()})</span>
                <strong>{formatMoney(dueNowInr, currency)}</strong>
              </div>
              {paySchedule === 'part' && (
                <div>
                  <span>Remaining balance</span>
                  <strong>{formatMoney(Math.max(0, effectiveTotalInr - dueNowInr), currency)}</strong>
                </div>
              )}
              <div>
                <span>Free cancellation</span>
                <strong>Up to 24 hours before check-in</strong>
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
                    <strong>{listing.pillar === 'homes' ? 'Dates' : 'Schedule'}</strong>
                    <p>
                      {listing.pillar === 'homes'
                        ? `${
                            checkInLabel && checkOutLabel
                              ? `${checkInLabel} – ${checkOutLabel}`
                              : listing.dateLabel
                          } (${nights} night${nights > 1 ? 's' : ''})`
                        : `${listing.dateLabel || 'Flexible slot'} · ${guests} ${
                            listing.priceUnit || 'guest'
                          }${guests > 1 ? 's' : ''}`}
                    </p>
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
                <h3>Choose how to pay</h3>
                <div className="ab-pay-methods">
                  <label className={`ab-pay-option ${paySchedule === 'full' ? 'is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="paySchedule"
                      checked={paySchedule === 'full'}
                      onChange={() => setPaySchedule('full')}
                    />
                    <span className="tabular-nums">
                      Pay in full ({formatMoney(effectiveTotalInr, currency)})
                    </span>
                  </label>
                  <label className={`ab-pay-option ${paySchedule === 'part' ? 'is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="paySchedule"
                      checked={paySchedule === 'part'}
                      onChange={() => setPaySchedule('part')}
                    />
                    <span className="tabular-nums">
                      Pay part now, part later ({formatMoney(Math.round(effectiveTotalInr * 0.5), currency)} now)
                    </span>
                  </label>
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

                {useLiveRazorpay ? (
                  <div className="ab-api-status-banner" style={{ marginTop: 12 }}>
                    <span>
                      {getStoredToken()
                        ? 'Razorpay Checkout will open (UPI, Cards & NetBanking in INR Test Mode).'
                        : 'Sign in required to authorize payment via Razorpay Checkout.'}
                    </span>
                    {!getStoredToken() && onOpenAuth && (
                      <button
                        type="button"
                        className="ab-api-retry-btn"
                        onClick={() => onOpenAuth('login')}
                      >
                        Log in
                      </button>
                    )}
                  </div>
                ) : (
                  <>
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
                        <label htmlFor="ab-card">
                          {useLiveStripeElement
                            ? 'Card details (Stripe PCI-DSS Element)'
                            : 'Card number'}
                        </label>
                        {useLiveStripeElement ? (
                          <div
                            ref={cardMountRef}
                            style={{
                              padding: '12px 14px',
                              border: '1px solid var(--border-medium)',
                              borderRadius: 8,
                              background: '#ffffff',
                            }}
                          />
                        ) : (
                          <input
                            id="ab-card"
                            type="text"
                            placeholder="4532 •••• •••• 1290"
                            value={cardNum}
                            onChange={(e) => setCardNum(e.target.value)}
                            required
                          />
                        )}
                      </div>
                    )}

                    {payMethod === 'netbanking' && (
                      <div className="ab-pay-field">
                        <label htmlFor="ab-bank">Select bank</label>
                        <select
                          id="ab-bank"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                        >
                          <option>HDFC Bank</option>
                          <option>ICICI Bank</option>
                          <option>State Bank of India</option>
                          <option>Axis Bank</option>
                          <option>Kotak Mahindra Bank</option>
                        </select>
                      </div>
                    )}
                  </>
                )}

                <div className="ab-pay-field" style={{ marginTop: 14 }}>
                  <label htmlFor="ab-gstin">Business GSTIN (optional for tax invoice)</label>
                  <input
                    id="ab-gstin"
                    type="text"
                    placeholder="29ABCDE1234F1Z5"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                  />
                </div>
              </div>

              <div className="ab-checkout-section" style={{ borderBottom: 0, paddingBottom: 0 }}>
                <h3>Ground rules</h3>
                <p className="ab-filter-sub" style={{ margin: 0 }}>
                  Follow the house rules and treat your Host&apos;s home like your own.
                </p>
                <p className="ab-filter-sub" style={{ margin: '8px 0 0', fontSize: 12 }}>
                  🔒{' '}
                  {useLiveRazorpay
                    ? 'Razorpay Checkout Active (INR Test Mode)'
                    : gatewayConfig.stripeReady
                    ? 'Stripe Payments Live (PCI-DSS)'
                    : 'Tokenized Checkout'}{' '}
                  · Server-verified INR pricing
                </p>
              </div>

              {error && (
                <div className="ab-auth-error" role="alert" style={{ marginTop: 14 }}>
                  {error}
                </div>
              )}

              <button type="submit" className="ab-rausch-cta" style={{ marginTop: 18 }} disabled={submitting}>
                {submitting ? 'Confirming…' : `Confirm and pay · ${formatMoney(dueNowInr, currency)}`}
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
                  <span>Due now ({currency})</span>
                  <span>{formatMoney(dueNowInr, currency)}</span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
