import { useEffect, useState } from 'react';
import { getStoredToken, supportApi } from '../../api/client';
import { ModalShell } from '../common/ModalShell';
import { AmenityIcon } from '../icons/AirbnbIcons';

const FALLBACK_TOPICS = [
  {
    id: 'aircover',
    title: 'AirCover for guests',
    summary: 'Every stay includes Booking Protection Guarantee, Check-in Guarantee, and 24-hour Safety Line.',
  },
  {
    id: 'cancellations',
    title: 'Cancelling or changing a reservation',
    summary: 'Eligible bookings made via UPI, card, or NetBanking are refunded automatically within 5–7 business days.',
  },
  {
    id: 'upi-payments',
    title: 'GST invoices for business travel',
    summary: 'Enter your company GSTIN during Confirm & Pay to generate compliant tax invoices.',
  },
];

export function HelpCentreModal({ onClose, onShowToast }) {
  const [topics, setTopics] = useState(FALLBACK_TOPICS);
  const [helpline, setHelpline] = useState('+91 1800-102-2472 (24×7 Toll-Free India)');
  const [tickets, setTickets] = useState([]);
  const [showTicketForm, setShowTicketForm] = useState(false);
  const [topic, setTopic] = useState('aircover');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    supportApi
      .getTopics()
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.topics) && res.topics.length > 0) {
          setTopics(res.topics);
        }
        if (res.helpline) setHelpline(res.helpline);
      })
      .catch(() => {});

    if (getStoredToken()) {
      supportApi
        .getTickets()
        .then((res) => {
          if (!cancelled && Array.isArray(res.tickets)) {
            setTickets(res.tickets);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmitTicket(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await supportApi.createTicket({
        topic,
        subject,
        description,
        contactEmail,
      });
      if (res.ticket) {
        setTickets((prev) => [res.ticket, ...prev]);
      }
      setSubject('');
      setDescription('');
      setShowTicketForm(false);
      onShowToast?.('Support ticket created — our India team will respond shortly.');
    } catch (err) {
      setError(err.message || 'Could not submit support ticket');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell title="Airbnb India Help Centre" onClose={onClose} className="ab-auth-card">
      <div className="ab-modal-scroll">
        <div className="ab-help-banner">
          <AmenityIcon name="shield" size={26} />
          <div>
            <strong>24×7 India Support &amp; AirCover</strong>
            <div>{helpline}</div>
          </div>
        </div>

        <div className="ab-help-topics">
          {topics.map((t) => (
            <div key={t.id || t.title} className="ab-help-topic">
              <strong>{t.title}</strong>
              <p>{t.summary || t.body}</p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 16, borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
          {!showTicketForm ? (
            <button
              type="button"
              className="ab-btn-outline"
              style={{ width: '100%' }}
              onClick={() => setShowTicketForm(true)}
            >
              Contact AirCover India Support
            </button>
          ) : (
            <form onSubmit={handleSubmitTicket}>
              {error && (
                <div className="ab-auth-error" role="alert">
                  {error}
                </div>
              )}
              <div className="ab-pay-field" style={{ marginBottom: 10 }}>
                <label htmlFor="ab-sup-topic">Topic</label>
                <select id="ab-sup-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {topics.map((t) => (
                    <option key={t.id || t.title} value={t.id || 'general'}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ab-pay-field" style={{ marginBottom: 10 }}>
                <label htmlFor="ab-sup-subject">Subject</label>
                <input
                  id="ab-sup-subject"
                  type="text"
                  placeholder="Need help with check-in or GST invoice"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>
              <div className="ab-pay-field" style={{ marginBottom: 10 }}>
                <label htmlFor="ab-sup-email">Contact email (optional if logged in)</label>
                <input
                  id="ab-sup-email"
                  type="email"
                  placeholder="you@example.com"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
              <div className="ab-pay-field" style={{ marginBottom: 12 }}>
                <label htmlFor="ab-sup-desc">How can we help?</label>
                <textarea
                  id="ab-sup-desc"
                  rows={3}
                  placeholder="Share reservation code or details..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  style={{
                    border: '1px solid var(--border-medium)',
                    borderRadius: 8,
                    padding: '10px 12px',
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="ab-btn-outline"
                  onClick={() => setShowTicketForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="ab-btn-dark" style={{ flex: 1 }} disabled={submitting}>
                  {submitting ? 'Sending…' : 'Send ticket'}
                </button>
              </div>
            </form>
          )}

          {tickets.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <strong style={{ fontSize: 13 }}>Your recent support tickets</strong>
              <div className="ab-help-topics" style={{ marginTop: 8 }}>
                {tickets.slice(0, 3).map((tk) => (
                  <div key={tk.id} className="ab-help-topic">
                    <strong>{tk.subject}</strong>
                    <p>
                      Status: {tk.status} · Topic: {tk.topic}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
