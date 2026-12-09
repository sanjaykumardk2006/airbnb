import { useState } from 'react';
import { getStoredToken, listingsApi } from '../../api/client';
import { ModalShell } from '../common/ModalShell';
import { SearchIcon, StarIcon } from '../icons/AirbnbIcons';

const DIST = [
  { star: 5, pct: 88 },
  { star: 4, pct: 9 },
  { star: 3, pct: 2 },
  { star: 2, pct: 1 },
  { star: 1, pct: 0 },
];

export function ReviewSummaryModal({
  listing,
  currentUser,
  onOpenAuth,
  onListingUpdated,
  onClose,
  onShowToast,
}) {
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filtered = (listing.reviews || []).filter(
    (r) =>
      r.text.toLowerCase().includes(query.toLowerCase()) ||
      r.author.toLowerCase().includes(query.toLowerCase()) ||
      r.city.toLowerCase().includes(query.toLowerCase())
  );

  async function handleSubmitReview(e) {
    e.preventDefault();
    if (!currentUser || !getStoredToken()) {
      onClose();
      onOpenAuth('login');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await listingsApi.addReview(listing.id, {
        rating,
        text,
        city: 'India',
      });
      if (onListingUpdated && res.listing) {
        onListingUpdated(res.listing);
      }
      setText('');
      if (onShowToast) onShowToast('Review posted — thank you!');
    } catch (err) {
      setError(err.message || 'Unable to submit review');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell
      title={`${listing.rating.toFixed(2)} · ${listing.reviewsCount} reviews`}
      onClose={onClose}
      className="ab-filters-card"
    >
      <div className="ab-modal-scroll">
        <div className="ab-review-modal-grid">
          <div className="ab-review-dist">
            <h4>Overall rating</h4>
            {DIST.map((d) => (
              <div key={d.star} className="ab-dist-row tabular-nums">
                <span>{d.star}</span>
                <div className="ab-bar-track">
                  <div className="ab-bar-fill" style={{ width: `${d.pct}%` }} />
                </div>
              </div>
            ))}

            <form
              onSubmit={handleSubmitReview}
              style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border-hairline)' }}
            >
              <h4 style={{ margin: '0 0 10px' }}>Write a review</h4>
              {error && (
                <div className="ab-auth-error" role="alert">
                  {error}
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-label={`Rate ${s} stars`}
                    onClick={() => setRating(s)}
                    style={{
                      color: s <= rating ? '#222222' : '#d0d0d0',
                      fontSize: 18,
                    }}
                  >
                    ★
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                placeholder={
                  currentUser ? 'Share your stay experience…' : 'Log in to post a verified review'
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                required={Boolean(currentUser)}
                style={{
                  width: '100%',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 8,
                  padding: '8px 10px',
                  marginBottom: 10,
                }}
              />
              <button type="submit" className="ab-btn-dark" style={{ width: '100%' }} disabled={submitting}>
                {submitting ? 'Posting…' : currentUser ? 'Post review' : 'Log in to review'}
              </button>
            </form>
          </div>

          <div>
            <div className="ab-mobile-sheet-input-wrap" style={{ marginBottom: 18 }}>
              <SearchIcon size={15} strokeWidth={2.2} />
              <input
                type="text"
                placeholder="Search reviews"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="ab-review-modal-list">
              {filtered.length === 0 ? (
                <p style={{ color: 'var(--ink-secondary)' }}>No reviews match “{query}”.</p>
              ) : (
                filtered.map((rev) => (
                  <div key={rev.id} className="ab-review-card" style={{ marginBottom: 20 }}>
                    <div className="ab-review-author">
                      <span className="ab-review-avatar">{rev.author.charAt(0)}</span>
                      <div>
                        <strong>{rev.author}</strong>
                        <div>{rev.city}</div>
                      </div>
                    </div>
                    <div className="ab-review-date">
                      <StarIcon size={10} /> {rev.rating} · {rev.date}
                    </div>
                    <p className="ab-review-text">{rev.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
