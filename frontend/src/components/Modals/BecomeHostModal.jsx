import { useEffect, useState } from 'react';
import { getStoredToken, hostApi } from '../../api/client';
import { formatMoney } from '../../utils/currency';
import { CloseIcon } from '../icons/AirbnbIcons';

const CITY_RATES = {
  Bengaluru: 4100,
  'North Goa': 7600,
  Mumbai: 6800,
  'New Delhi': 5100,
  Lonavala: 8400,
  Jaipur: 5400,
};

export function BecomeHostModal({
  currency,
  currentUser,
  onOpenAuth,
  onListingPublished,
  onListingUpdated,
  onListingDeleted,
  onClose,
  onShowToast,
}) {
  const [step, setStep] = useState('estimate'); // 'estimate' | 'publish' | 'manage'
  const [city, setCity] = useState('Bengaluru');
  const [nightsPerMonth, setNightsPerMonth] = useState(12);
  const [spaceType, setSpaceType] = useState('Entire place');
  const [serverEst, setServerEst] = useState(null);
  const [myListings, setMyListings] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editPrice, setEditPrice] = useState('');

  useEffect(() => {
    let cancelled = false;
    hostApi
      .estimate({ city, nights: nightsPerMonth, spaceType })
      .then((res) => {
        if (!cancelled && res.nightlyInr) {
          setServerEst(res);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [city, nightsPerMonth, spaceType]);

  useEffect(() => {
    if (!currentUser || !getStoredToken()) return undefined;
    let cancelled = false;
    Promise.all([hostApi.getMyListings(), hostApi.getEarnings()])
      .then(([listRes, earnRes]) => {
        if (cancelled) return;
        setMyListings(listRes.listings || []);
        setEarnings(earnRes.earnings || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const baseRate = CITY_RATES[city] || 4500;
  const multiplier = spaceType === 'Entire place' ? 1 : 0.58;
  const fallbackNightly = Math.round(baseRate * multiplier);
  const nightly = serverEst?.nightlyInr || fallbackNightly;
  const monthlyEstimate = serverEst?.monthlyEstimateInr || nightly * nightsPerMonth;

  const [title, setTitle] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [pricePerNight, setPricePerNight] = useState(String(nightly));
  const [bedrooms, setBedrooms] = useState(2);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handlePublish(e) {
    e.preventDefault();
    if (!currentUser || !getStoredToken()) {
      onClose();
      onOpenAuth('login');
      onShowToast('Please log in to publish your listing');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await hostApi.createListing({
        title,
        city,
        neighborhood: neighborhood || 'Central',
        pricePerNight: Number(pricePerNight),
        spaceType,
        bedrooms,
        guests: bedrooms * 2,
        description,
      });
      if (onListingPublished && res.listing) {
        onListingPublished(res.listing, res.notifications);
      }
      onClose();
      onShowToast(`Published “${res.listing.title}” in ${res.listing.city}!`);
    } catch (err) {
      setError(err.message || 'Could not publish listing');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSavePrice(listingId) {
    const nextPrice = Number(editPrice);
    if (!Number.isFinite(nextPrice) || nextPrice < 500) {
      onShowToast('Nightly price must be at least ₹500');
      return;
    }
    try {
      const res = await hostApi.updateListing(listingId, { pricePerNight: nextPrice });
      if (res.listing) {
        setMyListings((prev) => prev.map((x) => (x.id === listingId ? res.listing : x)));
        onListingUpdated?.(res.listing);
      }
      setEditingId(null);
      onShowToast('Nightly rate updated');
    } catch (err) {
      onShowToast(err.message || 'Could not update listing');
    }
  }

  async function handleDeleteListing(listingId) {
    try {
      await hostApi.deleteListing(listingId);
      setMyListings((prev) => prev.filter((item) => item.id !== listingId));
      onListingDeleted?.(listingId);
      const earnRes = await hostApi.getEarnings().catch(() => null);
      if (earnRes?.earnings) setEarnings(earnRes.earnings);
      onShowToast('Listing removed from Airbnb India');
    } catch (err) {
      onShowToast(err.message || 'Could not remove listing');
    }
  }

  return (
    <div className="ab-modal-backdrop" role="dialog" aria-modal="true" aria-label="Airbnb your home">
      <div className="ab-modal-card ab-host-card">
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>
            {step === 'estimate'
              ? 'Airbnb your home'
              : step === 'manage'
              ? 'Your hosted listings'
              : 'Publish your place'}
          </h2>
          <span style={{ width: 32 }} />
        </div>

        {step === 'manage' ? (
          <div className="ab-modal-scroll">
            {earnings && (
              <div className="ab-help-banner" style={{ marginBottom: 14 }}>
                <div>
                  <strong>Host Earnings Summary</strong>
                  <div>
                    {earnings.listingsCount} active listing{earnings.listingsCount === 1 ? '' : 's'} ·{' '}
                    {earnings.bookingsCount} bookings · Net payout {formatMoney(earnings.netPayoutInr, currency)}
                  </div>
                </div>
              </div>
            )}
            {!currentUser || !getStoredToken() ? (
              <div className="ab-saved-empty" style={{ padding: '18px 0' }}>
                <p className="ab-filter-sub">Log in to view and manage your hosted listings.</p>
                <button
                  type="button"
                  className="ab-btn-dark"
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    onClose();
                    onOpenAuth('login');
                  }}
                >
                  Log in
                </button>
              </div>
            ) : myListings.length === 0 ? (
              <p className="ab-filter-sub">You haven&apos;t published any homes yet.</p>
            ) : (
              <div className="ab-help-topics">
                {myListings.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="ab-help-topic"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong>{item.title}</strong>
                        <p>
                          {item.city} · {formatMoney(item.pricePerNight, currency)} / night
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {isEditing ? (
                          <>
                            <input
                              type="number"
                              min={500}
                              step={100}
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              style={{
                                width: 92,
                                padding: '6px 8px',
                                border: '1px solid var(--border-medium)',
                                borderRadius: 8,
                              }}
                              aria-label="New nightly price"
                            />
                            <button
                              type="button"
                              className="ab-btn-dark"
                              style={{ padding: '6px 12px', fontSize: 12 }}
                              onClick={() => handleSavePrice(item.id)}
                            >
                              Save
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="ab-btn-outline"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditPrice(String(item.pricePerNight));
                            }}
                          >
                            Edit rate
                          </button>
                        )}
                        <button
                          type="button"
                          className="ab-btn-outline"
                          onClick={() => handleDeleteListing(item.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              className="ab-btn-outline"
              style={{ marginTop: 14, width: '100%' }}
              onClick={() => setStep('estimate')}
            >
              Back to estimator
            </button>
          </div>
        ) : step === 'estimate' ? (
          <div className="ab-host-body">
            <div className="ab-host-kicker">Airbnb it.</div>
            <div className="ab-host-sub">You could earn</div>
            <div className="ab-host-amount tabular-nums">{formatMoney(monthlyEstimate, currency)}</div>
            <div className="ab-host-nights-note tabular-nums">
              <strong>{nightsPerMonth} nights</strong> at an estimated {formatMoney(nightly, currency)} a night
            </div>

            <input
              type="range"
              min={1}
              max={30}
              value={nightsPerMonth}
              onChange={(e) => setNightsPerMonth(Number(e.target.value))}
              className="ab-host-slider"
              aria-label="Nights per month"
            />

            <div className="ab-host-controls">
              <label>
                <span>City in India</span>
                <select
                  value={city}
                  onChange={(e) => {
                    const nextCity = e.target.value;
                    setCity(nextCity);
                    setPricePerNight(
                      String(Math.round((CITY_RATES[nextCity] || 4500) * multiplier))
                    );
                  }}
                >
                  {Object.keys(CITY_RATES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Space type</span>
                <select value={spaceType} onChange={(e) => setSpaceType(e.target.value)}>
                  <option>Entire place</option>
                  <option>Private room</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              className="ab-rausch-cta"
              onClick={() => {
                setPricePerNight(String(nightly));
                setStep('publish');
              }}
            >
              Airbnb Setup
            </button>
            {currentUser && (
              <button
                type="button"
                className="ab-btn-outline"
                style={{ width: '100%', marginTop: 10 }}
                onClick={() => setStep('manage')}
              >
                Manage my listings ({myListings.length})
              </button>
            )}
          </div>
        ) : (
          <form className="ab-modal-scroll" onSubmit={handlePublish}>
            {error && (
              <div className="ab-auth-error" role="alert">
                {error}
              </div>
            )}

            <div className="ab-auth-stack">
              <div className="ab-auth-field">
                <label htmlFor="ab-host-title">Listing title</label>
                <input
                  id="ab-host-title"
                  type="text"
                  placeholder="Sunlit Terrace Flat in Indiranagar"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="ab-auth-field is-bottom">
                <label htmlFor="ab-host-nb">Neighborhood ({city})</label>
                <input
                  id="ab-host-nb"
                  type="text"
                  placeholder="e.g., Indiranagar / Assagao / Bandra West"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  required
                />
              </div>
              <div className="ab-auth-field is-bottom">
                <label htmlFor="ab-host-price">Nightly price (INR ₹)</label>
                <input
                  id="ab-host-price"
                  type="number"
                  min={500}
                  step={100}
                  value={pricePerNight}
                  onChange={(e) => setPricePerNight(e.target.value)}
                  required
                />
              </div>
              <div className="ab-auth-field is-bottom">
                <label htmlFor="ab-host-beds">Bedrooms</label>
                <input
                  id="ab-host-beds"
                  type="number"
                  min={1}
                  max={8}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="ab-pay-field" style={{ marginBottom: 16 }}>
              <label htmlFor="ab-host-desc">Description</label>
              <textarea
                id="ab-host-desc"
                rows={3}
                placeholder="Describe what makes your space special…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{
                  border: '1px solid var(--border-medium)',
                  borderRadius: 8,
                  padding: '10px 12px',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="ab-btn-outline"
                onClick={() => setStep('estimate')}
              >
                Back
              </button>
              <button type="submit" className="ab-rausch-cta" disabled={submitting}>
                {submitting ? 'Publishing…' : currentUser ? 'Publish listing' : 'Log in & publish'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
