import { useMemo, useState } from 'react';
import { getStoredToken, userApi } from '../api/client';
import { formatMoney } from '../utils/currency';
import { MinusIcon, PlusIcon } from '../components/icons/AirbnbIcons';

export function CostManagerPage({
  trips,
  payments = [],
  budget,
  currency,
  onUpdateBudget,
  onSettleBalance,
  onBackExplore,
  onOpenTrips,
  onShowToast,
}) {
  const [limitDraft, setLimitDraft] = useState(budget.limitInr || 45000);
  const [gstinDraft, setGstinDraft] = useState(budget.defaultGstin || '');
  const [splitPeople, setSplitPeople] = useState(2);

  const stats = useMemo(() => {
    const active = trips.filter((t) => t.status !== 'cancelled');
    const cancelled = trips.filter((t) => t.status === 'cancelled');

    const totalCommitted = active.reduce((s, t) => s + (t.totalInr || 0), 0);
    const totalPaidNow = active.reduce((s, t) => s + (t.paidNowInr ?? t.totalInr ?? 0), 0);
    const balanceDue = Math.max(0, totalCommitted - totalPaidNow);
    const refundedTotal = cancelled.reduce((s, t) => s + (t.paidNowInr ?? t.totalInr ?? 0), 0);

    let cleaningTotal = 0;
    let serviceFeeTotal = 0;
    let gstTotal = 0;
    let baseStayTotal = 0;

    for (const t of active) {
      const nightly = t.listing?.pricePerNight || 0;
      const nights = t.nights || 1;
      const base = nightly * nights;
      const clean = t.listing?.pillar === 'homes' ? 850 : 0;
      const svc = Math.round(base * 0.14);
      const gst = Math.round((base + clean) * 0.12);
      baseStayTotal += base;
      cleaningTotal += clean;
      serviceFeeTotal += svc;
      gstTotal += gst;
    }

    return {
      active,
      totalCommitted,
      totalPaidNow,
      balanceDue,
      refundedTotal,
      baseStayTotal,
      cleaningTotal,
      serviceFeeTotal,
      gstTotal,
    };
  }, [trips]);

  const limit = budget.limitInr || 45000;
  const usedPct = Math.min(100, Math.round((stats.totalCommitted / Math.max(1, limit)) * 100));
  const remainingBudget = limit - stats.totalCommitted;
  const isOver = remainingBudget < 0;
  const isNear = !isOver && usedPct >= (budget.alertThresholdPct || 85);

  async function saveBudgetSettings(e) {
    e.preventDefault();
    try {
      await onUpdateBudget({
        limitInr: Math.max(1000, Number(limitDraft) || 45000),
        defaultGstin: gstinDraft.trim().toUpperCase(),
      });
      onShowToast('Travel budget & GST preferences saved');
    } catch (err) {
      onShowToast(err.message || 'Please log in to save travel budget settings');
    }
  }

  async function copyReceipt(trip) {
    if (getStoredToken()) {
      try {
        const { receipt } = await userApi.getReceipt(trip.id);
        if (receipt && receipt.amounts && receipt.reservation) {
          const amt = receipt.amounts;
          const resv = receipt.reservation;
          const serverLines = [
            `Airbnb India GST Tax Invoice (${receipt.invoiceNumber})`,
            `SAC Code: ${receipt.sacCode} | Confirmation: ${resv.confirmationCode}`,
            `Property: ${resv.listingTitle} (${resv.city})`,
            `Nights: ${resv.nights} | Guests: ${resv.guests} | Status: ${resv.status}`,
            `Base + Fees Subtotal: ${formatMoney(
              amt.baseSubtotalInr - amt.discountInr + amt.cleaningFeeInr + amt.serviceFeeInr,
              currency
            )}`,
            `CGST (6%): ${formatMoney(amt.cgstInr, currency)} | SGST (6%): ${formatMoney(
              amt.sgstInr,
              currency
            )}`,
            `Total Paid / Due: ${formatMoney(amt.totalInr, currency)}`,
            receipt.recipient?.gstin
              ? `Customer GSTIN: ${receipt.recipient.gstin}`
              : 'B2C Personal Stay Receipt',
          ].join('\n');
          navigator.clipboard?.writeText(serverLines).catch(() => {});
          onShowToast(`Copied GST Invoice ${receipt.invoiceNumber}`);
          return;
        }
      } catch {
        // Fallback to local summary if offline or demo guest trip
      }
    }

    const lines = [
      `Airbnb India Tax & Cost Summary (${trip.confirmationCode})`,
      `Listing: ${trip.listing.fullTitle || trip.listing.title} (${trip.listing.city})`,
      `Guests: ${trip.guests} | Nights: ${trip.nights}`,
      `Total: ${formatMoney(trip.totalInr, currency)} | Paid: ${formatMoney(
        trip.paidNowInr ?? trip.totalInr,
        currency
      )}`,
      trip.gstNumber || budget.defaultGstin
        ? `GSTIN: ${trip.gstNumber || budget.defaultGstin}`
        : 'Personal travel receipt',
    ].join('\n');
    navigator.clipboard?.writeText(lines).catch(() => {});
    onShowToast(`Copied itemized receipt for ${trip.confirmationCode}`);
  }

  return (
    <div className="ab-container ab-page-shell">
      <div className="ab-page-header-row">
        <div>
          <button type="button" className="ab-reset-link" onClick={onBackExplore}>
            ← Back to Explore
          </button>
          <h1 className="ab-page-title">Cost &amp; budget management</h1>
        </div>
        <button type="button" className="ab-btn-outline" onClick={onOpenTrips}>
          View Trips ({trips.length})
        </button>
      </div>

      {/* Top KPI Cards */}
      <div className="ab-cost-kpis tabular-nums">
        <div className="ab-cost-kpi-card">
          <span>Active trip spend</span>
          <strong>{formatMoney(stats.totalCommitted, currency)}</strong>
          <small>{stats.active.length} confirmed reservation{stats.active.length === 1 ? '' : 's'}</small>
        </div>
        <div className="ab-cost-kpi-card">
          <span>Paid to date</span>
          <strong>{formatMoney(stats.totalPaidNow, currency)}</strong>
          <small>Via UPI / Card / NetBanking</small>
        </div>
        <div className="ab-cost-kpi-card">
          <span>Upcoming balance due</span>
          <strong>{formatMoney(stats.balanceDue, currency)}</strong>
          <small>From split-payment bookings</small>
        </div>
        <div className="ab-cost-kpi-card">
          <span>Refunded / Cancelled</span>
          <strong>{formatMoney(stats.refundedTotal, currency)}</strong>
          <small>Eligible AirCover cancellations</small>
        </div>
      </div>

      <div className="ab-cost-columns">
        {/* Left: Budget Progress + Category Breakdown + Group Splitter */}
        <div className="ab-cost-left">
          <div className="ab-cost-panel">
            <div className="ab-cost-panel-head">
              <h3>Travel budget guardrail</h3>
              <span
                className={`ab-budget-pill ${
                  isOver ? 'is-over' : isNear ? 'is-near' : 'is-healthy'
                } tabular-nums`}
              >
                {isOver
                  ? `Over by ${formatMoney(Math.abs(remainingBudget), currency)}`
                  : `${formatMoney(remainingBudget, currency)} left`}
              </span>
            </div>

            <div className="ab-budget-bar-track">
              <div
                className={`ab-budget-bar-fill ${
                  isOver ? 'is-over' : isNear ? 'is-near' : ''
                }`}
                style={{ width: `${usedPct}%` }}
              />
            </div>

            <div className="ab-budget-meta tabular-nums">
              <span>{usedPct}% of {formatMoney(limit, currency)} budget used</span>
              <span>Alert at {budget.alertThresholdPct || 85}%</span>
            </div>

            <form className="ab-budget-form" onSubmit={saveBudgetSettings}>
              <div className="ab-budget-presets">
                {[25000, 50000, 100000, 200000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`ab-flex-pill tabular-nums ${
                      Number(limitDraft) === preset ? 'is-selected' : ''
                    }`}
                    onClick={() => setLimitDraft(preset)}
                  >
                    {formatMoney(preset, currency)}
                  </button>
                ))}
              </div>

              <div className="ab-budget-inputs-row">
                <label className="ab-pay-field">
                  <span>Budget limit (INR)</span>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={limitDraft}
                    onChange={(e) => setLimitDraft(e.target.value)}
                  />
                </label>
                <label className="ab-pay-field">
                  <span>Default business GSTIN</span>
                  <input
                    type="text"
                    placeholder="29ABCDE1234F1Z5"
                    value={gstinDraft}
                    onChange={(e) => setGstinDraft(e.target.value.toUpperCase())}
                  />
                </label>
              </div>

              <button type="submit" className="ab-btn-dark">
                Save budget &amp; GST settings
              </button>
            </form>
          </div>

          {/* Itemized Fee Breakdown */}
          <div className="ab-cost-panel">
            <h3>Fee &amp; tax breakdown</h3>
            <div className="ab-price-breakdown tabular-nums">
              <div className="ab-breakdown-row">
                <span>Nightly stay &amp; experience base</span>
                <span>{formatMoney(stats.baseStayTotal, currency)}</span>
              </div>
              <div className="ab-breakdown-row">
                <span>Cleaning fees</span>
                <span>{formatMoney(stats.cleaningTotal, currency)}</span>
              </div>
              <div className="ab-breakdown-row">
                <span>Airbnb service fees (14%)</span>
                <span>{formatMoney(stats.serviceFeeTotal, currency)}</span>
              </div>
              <div className="ab-breakdown-row">
                <span>GST taxes (12%)</span>
                <span>{formatMoney(stats.gstTotal, currency)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Trip Expense Ledger + Group Split Calculator */}
        <div className="ab-cost-panel">
          <div className="ab-cost-panel-head">
            <h3>Reservation cost ledger &amp; group split</h3>
            <div className="ab-mini-stepper">
              <span style={{ fontSize: 12, color: 'var(--ink-secondary)', marginRight: 4 }}>
                Split by
              </span>
              <button
                type="button"
                disabled={splitPeople <= 1}
                onClick={() => setSplitPeople((n) => Math.max(1, n - 1))}
                aria-label="Decrease people"
              >
                <MinusIcon size={11} />
              </button>
              <span className="tabular-nums">{splitPeople}</span>
              <button
                type="button"
                disabled={splitPeople >= 12}
                onClick={() => setSplitPeople((n) => Math.min(12, n + 1))}
                aria-label="Increase people"
              >
                <PlusIcon size={11} />
              </button>
            </div>
          </div>

          {trips.length === 0 ? (
            <div className="ab-saved-empty">
              <h3>No expenses recorded yet</h3>
              <p>Confirm a stay, experience, or service to track itemized fees, GST, and group splits.</p>
            </div>
          ) : (
            <div className="ab-ledger-list">
              {trips.map((trip) => {
                const perPerson = Math.round((trip.totalInr || 0) / splitPeople);
                const isCancelled = trip.status === 'cancelled';
                const remaining = Math.max(
                  0,
                  (trip.totalInr || 0) - (trip.paidNowInr ?? trip.totalInr ?? 0)
                );
                return (
                  <div key={trip.id} className={`ab-ledger-row ${isCancelled ? 'is-cancelled' : ''}`}>
                    <div>
                      <span className="ab-trip-code">
                        {isCancelled ? 'Cancelled' : trip.confirmationCode}
                      </span>
                      <strong>{trip.listing.title}</strong>
                      <div className="ab-card-sub">
                        {trip.listing.city} · {trip.nights} night{trip.nights > 1 ? 's' : ''} · Paid{' '}
                        {formatMoney(trip.paidNowInr ?? trip.totalInr, currency)}
                        {!isCancelled && remaining > 0 && ` · Due ${formatMoney(remaining, currency)}`}
                      </div>
                    </div>

                    <div className="ab-ledger-right tabular-nums">
                      <strong>{formatMoney(trip.totalInr, currency)}</strong>
                      <span>
                        {formatMoney(perPerson, currency)} / person ({splitPeople})
                      </span>
                      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                        {!isCancelled && remaining > 0 && onSettleBalance && (
                          <button
                            type="button"
                            className="ab-reset-link"
                            style={{ fontSize: 12, fontWeight: 700 }}
                            onClick={async () => {
                              try {
                                await onSettleBalance(trip.id, {
                                  paymentMethod: trip.payMethod || 'upi',
                                });
                                onShowToast('Remaining balance paid!');
                              } catch (err) {
                                onShowToast(err.message || 'Payment failed');
                              }
                            }}
                          >
                            Pay balance
                          </button>
                        )}
                        <button
                          type="button"
                          className="ab-reset-link"
                          style={{ fontSize: 12 }}
                          onClick={() => copyReceipt(trip)}
                        >
                          Copy GST receipt
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {payments.length > 0 && (
            <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-hairline)' }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Payment &amp; refund transactions</h3>
              <div className="ab-ledger-list">
                {payments.slice(0, 8).map((txn) => (
                  <div key={txn.id} className="ab-ledger-row">
                    <div>
                      <span className="ab-trip-code">
                        {txn.type === 'refund'
                          ? 'Refund'
                          : txn.type === 'balance_settlement'
                          ? 'Balance paid'
                          : 'Charge'}
                      </span>
                      <strong>{txn.listingTitle || txn.confirmationCode}</strong>
                      <div className="ab-card-sub">
                        {txn.id} · {(txn.method || 'upi').toUpperCase()}
                        {txn.methodDetail ? ` (${txn.methodDetail})` : ''}
                        {txn.provider ? ` · ${txn.provider.toUpperCase()}` : ''}
                      </div>
                    </div>
                    <div className="ab-ledger-right tabular-nums">
                      <strong style={{ color: txn.type === 'refund' ? '#008a05' : undefined }}>
                        {txn.type === 'refund' ? '+' : '−'}
                        {formatMoney(txn.amountInr, currency)}
                      </strong>
                      <span style={{ textTransform: 'capitalize' }}>{txn.status || 'succeeded'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
