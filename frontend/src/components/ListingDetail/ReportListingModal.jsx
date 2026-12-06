import { useState } from 'react';
import { ModalShell } from '../common/ModalShell';

const REPORT_REASONS = [
  'It’s inaccurate or incorrect',
  'It’s not a real place to stay',
  'It’s a scam',
  'It’s offensive',
  'It’s something else',
];

export function ReportListingModal({ listing, onClose, onShowToast }) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [notes, setNotes] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    onShowToast(`Thank you — report submitted for ${listing.title}.`);
    onClose();
  }

  return (
    <ModalShell title="Why are you reporting this listing?" onClose={onClose} className="ab-auth-card">
      <form className="ab-modal-scroll" onSubmit={handleSubmit}>
        <p className="ab-filter-sub" style={{ marginTop: 0 }}>
          This won&apos;t be shared with the host.
        </p>

        <div className="ab-pay-methods">
          {REPORT_REASONS.map((r) => (
            <label key={r} className={`ab-pay-option ${reason === r ? 'is-selected' : ''}`}>
              <input
                type="radio"
                name="reportReason"
                checked={reason === r}
                onChange={() => setReason(r)}
              />
              <span>{r}</span>
            </label>
          ))}
        </div>

        <div className="ab-pay-field" style={{ marginTop: 14, marginBottom: 18 }}>
          <label htmlFor="ab-report-notes">Additional details (optional)</label>
          <textarea
            id="ab-report-notes"
            rows={3}
            placeholder="Share any context that helps our Trust & Safety team…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{
              border: '1px solid var(--border-medium)',
              borderRadius: '8px',
              padding: '10px 12px',
              resize: 'vertical',
            }}
          />
        </div>

        <button type="submit" className="ab-btn-dark" style={{ width: '100%' }}>
          Submit report
        </button>
      </form>
    </ModalShell>
  );
}
