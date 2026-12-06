import { useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { AmenityIcon } from '../icons/AirbnbIcons';

export function ThingsToKnow({ listing, onOpenReport }) {
  const [detailTopic, setDetailTopic] = useState(null); // 'rules' | 'safety' | 'cancel' | null

  const rules = listing.houseRules || {
    checkIn: 'After 2:00 pm',
    checkOut: '11:00 am',
    maxGuests: listing.guests,
    pets: listing.allowsPets ? 'Pets allowed' : 'No pets',
    parties: 'No parties or events',
    smoking: 'No smoking indoors',
  };

  const safety = listing.safetyItems || [
    'Smoke alarm installed',
    'Carbon monoxide alarm',
  ];

  const cancellation =
    listing.cancellationPolicy ||
    'Free cancellation before 10 Dec. Review this host’s full cancellation policy for details.';

  return (
    <div className="ab-detail-section ab-things-section">
      <h3>Things to know</h3>

      <div className="ab-things-grid">
        <div className="ab-things-col">
          <h4>House rules</h4>
          <p>Check-in: {rules.checkIn}</p>
          <p>Checkout before {rules.checkOut}</p>
          <p>{rules.maxGuests} guests maximum</p>
          <button type="button" className="ab-things-more" onClick={() => setDetailTopic('rules')}>
            Show more ›
          </button>
        </div>

        <div className="ab-things-col">
          <h4>Safety &amp; property</h4>
          {safety.map((s) => (
            <p key={s}>{s}</p>
          ))}
          <button type="button" className="ab-things-more" onClick={() => setDetailTopic('safety')}>
            Show more ›
          </button>
        </div>

        <div className="ab-things-col">
          <h4>Cancellation policy</h4>
          <p>{cancellation}</p>
          <button type="button" className="ab-things-more" onClick={() => setDetailTopic('cancel')}>
            Show more ›
          </button>
        </div>
      </div>

      <div className="ab-report-row">
        <button type="button" className="ab-report-btn" onClick={onOpenReport}>
          <AmenityIcon name="flag" size={16} />
          <span>Report this listing</span>
        </button>
      </div>

      {detailTopic && (
        <ModalShell
          title={
            detailTopic === 'rules'
              ? 'House rules'
              : detailTopic === 'safety'
              ? 'Safety & property'
              : 'Cancellation policy'
          }
          onClose={() => setDetailTopic(null)}
          className="ab-auth-card"
        >
          <div className="ab-modal-scroll">
            {detailTopic === 'rules' && (
              <div className="ab-things-modal-list">
                <p>Check-in: {rules.checkIn}</p>
                <p>Checkout: {rules.checkOut}</p>
                <p>Maximum guests: {rules.maxGuests}</p>
                <p>{rules.pets}</p>
                <p>{rules.parties}</p>
                <p>{rules.smoking}</p>
              </div>
            )}
            {detailTopic === 'safety' && (
              <div className="ab-things-modal-list">
                {safety.map((s) => (
                  <p key={s}>{s}</p>
                ))}
                <p>24×7 AirCover emergency assistance included with your stay.</p>
              </div>
            )}
            {detailTopic === 'cancel' && (
              <div className="ab-things-modal-list">
                <p>{cancellation}</p>
                <p>Refunds are issued automatically to your original UPI, card, or bank account within 5–7 business days.</p>
              </div>
            )}
          </div>
        </ModalShell>
      )}
    </div>
  );
}
