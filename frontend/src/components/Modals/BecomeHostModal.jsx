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
  onUpdateRole,
  onListingPublished,
  onListingUpdated,
  onListingDeleted,
  onClose,
  onShowToast,
}) {
  const isHost = currentUser?.role === 'host';
  const [step, setStep] = useState(isHost ? 'manage' : 'estimate'); // 'estimate' | 'publish' | 'manage'
  const [city, setCity] = useState('Bengaluru');
  const [nightsPerMonth, setNightsPerMonth] = useState(12);
  const [spaceType, setSpaceType] = useState('Entire place');
  const [serverEst, setServerEst] = useState(null);
  const [myListings, setMyListings] = useState([]);
  const [hostBookings, setHostBookings] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [roleSwitching, setRoleSwitching] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    title: '',
    pricePerNight: '',
    bedrooms: 1,
    guests: 2,
    description: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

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
    if (!currentUser || !isHost || !getStoredToken()) return undefined;
    let cancelled = false;
    Promise.all([hostApi.getMyListings(), hostApi.getEarnings(), hostApi.getBookings()])
      .then(([listRes, earnRes, bookRes]) => {
        if (cancelled) return;
        setMyListings(listRes.listings || []);
        setEarnings(earnRes.earnings || null);
        setHostBookings(bookRes.bookings || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser, isHost]);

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

  async function handleRoleChange(nextRole) {
    if (!currentUser || !getStoredToken()) {
      onClose();
      onOpenAuth('login');
      return;
    }
    if (!onUpdateRole) return;
    setRoleSwitching(true);
    try {
      await onUpdateRole(nextRole);
      if (nextRole === 'host') {
        setStep('manage');
        onShowToast?.('Switched to Host Dashboard mode');
      } else {
        setStep('estimate');
        setMyListings([]);
        setHostBookings([]);
        setEarnings(null);
        onShowToast?.('Switched to Guest account mode');
      }
    } catch (err) {
      onShowToast?.(err.message || 'Unable to change account role');
    } finally {
      setRoleSwitching(false);
    }
  }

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
        onListingPublished(res.listing, res.notifications, res.user);
      }
      onClose();
      onShowToast(`Published “${res.listing.title}” in ${res.listing.city}!`);
    } catch (err) {
      setError(err.message || 'Could not publish listing');
    } finally {
      setSubmitting(false);
    }
  }

  function startEditListing(item) {
    setEditingId(item.id);
    setEditDraft({
      title: item.title || '',
      pricePerNight: String(item.pricePerNight || ''),
      bedrooms: Number(item.bedrooms || 1),
      guests: Number(item.guests || 2),
      description: item.description || '',
    });
  }

  async function handleSaveListing(listingId) {
    const nextTitle = editDraft.title.trim();
    const nextPrice = Number(editDraft.pricePerNight);
    const nextBedrooms = Number(editDraft.bedrooms);
    const nextGuests = Number(editDraft.guests);

    if (nextTitle.length < 3) {
      onShowToast('Listing title must be at least 3 characters');
      return;
    }
    if (!Number.isFinite(nextPrice) || nextPrice < 500) {
      onShowToast('Nightly price must be at least ₹500');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await hostApi.updateListing(listingId, {
        title: nextTitle,
        pricePerNight: nextPrice,
        bedrooms: nextBedrooms,
        guests: nextGuests,
        description: editDraft.description.trim(),
      });
      if (res.listing) {
        setMyListings((prev) => prev.map((x) => (x.id === listingId ? res.listing : x)));
        onListingUpdated?.(res.listing);
      }
      setEditingId(null);
      onShowToast('Listing details updated');
    } catch (err) {
      onShowToast(err.message || 'Could not update listing');
    } finally {
      setSavingEdit(false);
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
            {step === 'manage'
              ? 'Host Dashboard'
              : step === 'publish'
              ? 'Publish your place'
              : 'Airbnb your home'}
          </h2>
          <span style={{ width: 32 }} />
        </div>

        {currentUser && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '10px 22px',
              borderBottom: '1px solid var(--border-hairline)',
              flexWrap: 'wrap',
              fontSize: 13,
            }}
          >
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {isHost && (
                <button
                  type="button"
                  className={step === 'manage' ? 'ab-btn-dark' : 'ab-btn-outline'}
                  style={{ padding: '6px 12px', fontSize: 12 }}
                  onClick={() => setStep('manage')}
                >
                  Dashboard ({myListings.length})
                </button>
              )}
              <button
                type="button"
                className={step === 'estimate' ? 'ab-btn-dark' : 'ab-btn-outline'}
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => setStep('estimate')}
              >
                Earnings estimator
              </button>
              <button
                type="button"
                className={step === 'publish' ? 'ab-btn-dark' : 'ab-btn-outline'}
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => {
                  setPricePerNight(String(nightly));
                  setStep('publish');
                }}
              >
                + Publish listing
              </button>
            </div>

            <button
              type="button"
              className="ab-reset-link"
              style={{ fontSize: 12 }}
              disabled={roleSwitching}
              onClick={() => handleRoleChange(isHost ? 'guest' : 'host')}
            >
              {roleSwitching
                ? 'Switching…'
                : isHost
                ? 'Role: Host (Switch to Guest)'
                : 'Enable Host Mode'}
            </button>
          </div>
        )}

        {step === 'manage' ? (
          <div className="ab-modal-scroll">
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
            ) : !isHost ? (
              <div className="ab-saved-empty" style={{ padding: '18px 0' }}>
                <p className="ab-filter-sub">
                  Switch to Host Mode or publish your first place to access the Host Dashboard.
                </p>
                <button
                  type="button"
                  className="ab-btn-dark"
                  style={{ marginTop: 10 }}
                  disabled={roleSwitching}
                  onClick={() => handleRoleChange('host')}
                >
                  {roleSwitching ? 'Activating…' : 'Enable Host Mode'}
                </button>
              </div>
            ) : (
              <>
                {earnings && (
                  <div className="ab-help-banner" style={{ marginBottom: 14 }}>
                    <div>
                      <strong>Host Earnings Summary</strong>
                      <div>
                        {earnings.listingsCount} active listing{earnings.listingsCount === 1 ? '' : 's'} ·{' '}
                        {earnings.bookingsCount} booking{earnings.bookingsCount === 1 ? '' : 's'} · Net payout{' '}
                        {formatMoney(earnings.netPayoutInr, currency)}
                      </div>
                    </div>
                  </div>
                )}

                <h4 style={{ margin: '10px 0 8px' }}>Your hosted listings</h4>
                {myListings.length === 0 ? (
                  <p className="ab-filter-sub">
                    You haven&apos;t published any homes yet. Click &ldquo;+ Publish listing&rdquo; above to get started.
                  </p>
                ) : (
                  <div className="ab-help-topics">
                    {myListings.map((item) => {
                      const isEditing = editingId === item.id;
                      return (
                        <div key={item.id} className="ab-help-topic">
                          {isEditing ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                              <input
                                type="text"
                                value={editDraft.title}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, title: e.target.value }))
                                }
                                placeholder="Listing title"
                                aria-label="Listing title"
                                style={{
                                  padding: '8px 10px',
                                  border: '1px solid var(--border-medium)',
                                  borderRadius: 8,
                                }}
                              />
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                                <label style={{ fontSize: 12 }}>
                                  Nightly ₹
                                  <input
                                    type="number"
                                    min={500}
                                    step={100}
                                    value={editDraft.pricePerNight}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({ ...d, pricePerNight: e.target.value }))
                                    }
                                    aria-label="New nightly price"
                                    style={{
                                      width: '100%',
                                      marginTop: 4,
                                      padding: '6px 8px',
                                      border: '1px solid var(--border-medium)',
                                      borderRadius: 8,
                                    }}
                                  />
                                </label>
                                <label style={{ fontSize: 12 }}>
                                  Bedrooms
                                  <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={editDraft.bedrooms}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({
                                        ...d,
                                        bedrooms: Number(e.target.value),
                                      }))
                                    }
                                    aria-label="Bedrooms"
                                    style={{
                                      width: '100%',
                                      marginTop: 4,
                                      padding: '6px 8px',
                                      border: '1px solid var(--border-medium)',
                                      borderRadius: 8,
                                    }}
                                  />
                                </label>
                                <label style={{ fontSize: 12 }}>
                                  Guests
                                  <input
                                    type="number"
                                    min={1}
                                    max={30}
                                    value={editDraft.guests}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({
                                        ...d,
                                        guests: Number(e.target.value),
                                      }))
                                    }
                                    aria-label="Max guests"
                                    style={{
                                      width: '100%',
                                      marginTop: 4,
                                      padding: '6px 8px',
                                      border: '1px solid var(--border-medium)',
                                      borderRadius: 8,
                                    }}
                                  />
                                </label>
                              </div>
                              <textarea
                                rows={2}
                                value={editDraft.description}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, description: e.target.value }))
                                }
                                placeholder="Description"
                                aria-label="Listing description"
                                style={{
                                  padding: '8px 10px',
                                  border: '1px solid var(--border-medium)',
                                  borderRadius: 8,
                                }}
                              />
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                  type="button"
                                  className="ab-btn-dark"
                                  style={{ padding: '7px 14px', fontSize: 12 }}
                                  disabled={savingEdit}
                                  onClick={() => handleSaveListing(item.id)}
                                >
                                  {savingEdit ? 'Saving…' : 'Save changes'}
                                </button>
                                <button
                                  type="button"
                                  className="ab-btn-outline"
                                  style={{ padding: '7px 14px', fontSize: 12 }}
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div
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
                                  {item.city} · {formatMoney(item.pricePerNight, currency)} / night ·{' '}
                                  {item.bedrooms || 1} bd · {item.guests || 2} guests
                                </p>
                              </div>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <button
                                  type="button"
                                  className="ab-btn-outline"
                                  onClick={() => startEditListing(item)}
                                >
                                  Edit listing
                                </button>
                                <button
                                  type="button"
                                  className="ab-btn-outline"
                                  onClick={() => handleDeleteListing(item.id)}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <h4 style={{ margin: '18px 0 8px' }}>
                  Incoming guest reservations ({hostBookings.length})
                </h4>
                {hostBookings.length === 0 ? (
                  <p className="ab-filter-sub">
                    No incoming guest reservations for your hosted properties yet.
                  </p>
                ) : (
                  <div className="ab-help-topics">
                    {hostBookings.map((b) => (
                      <div key={b.id} className="ab-help-topic">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 10,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <strong>{b.listingTitle || b.listingId}</strong>
                            <p>
                              Guest: {b.guestName} · {b.checkInLabel || b.checkIn} –{' '}
                              {b.checkOutLabel || b.checkOut} · {b.guests} guest
                              {b.guests === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <strong className="tabular-nums">
                              {formatMoney(b.totalInr, currency)}
                            </strong>
                            <p style={{ fontSize: 12 }}>
                              {b.confirmationCode} · {b.status}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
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
