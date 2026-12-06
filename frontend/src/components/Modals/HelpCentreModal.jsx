import { ModalShell } from '../common/ModalShell';
import { AmenityIcon } from '../icons/AirbnbIcons';

const HELP_TOPICS = [
  {
    title: 'AirCover for guests',
    body: 'Every stay includes Booking Protection Guarantee, Check-in Guarantee, and 24-hour Safety Line.',
  },
  {
    title: 'Cancelling or changing a reservation',
    body: 'Eligible bookings made via UPI, card, or NetBanking are refunded automatically within 5–7 business days.',
  },
  {
    title: 'GST invoices for business travel',
    body: 'Enter your company GSTIN during Confirm & Pay to generate compliant tax invoices.',
  },
];

export function HelpCentreModal({ onClose }) {
  return (
    <ModalShell title="Airbnb India Help Centre" onClose={onClose} className="ab-auth-card">
      <div className="ab-modal-scroll">
        <div className="ab-help-banner">
          <AmenityIcon name="shield" size={26} />
          <div>
            <strong>24×7 India Support &amp; AirCover</strong>
            <div>Always here to help before, during, and after your trip.</div>
          </div>
        </div>

        <div className="ab-help-topics">
          {HELP_TOPICS.map((t) => (
            <div key={t.title} className="ab-help-topic">
              <strong>{t.title}</strong>
              <p>{t.body}</p>
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}
