import { useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { SearchIcon, StarIcon } from '../icons/AirbnbIcons';

const DIST = [
  { star: 5, pct: 88 },
  { star: 4, pct: 9 },
  { star: 3, pct: 2 },
  { star: 2, pct: 1 },
  { star: 1, pct: 0 },
];

export function ReviewSummaryModal({ listing, onClose }) {
  const [query, setQuery] = useState('');

  const filtered = (listing.reviews || []).filter(
    (r) =>
      r.text.toLowerCase().includes(query.toLowerCase()) ||
      r.author.toLowerCase().includes(query.toLowerCase()) ||
      r.city.toLowerCase().includes(query.toLowerCase())
  );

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
