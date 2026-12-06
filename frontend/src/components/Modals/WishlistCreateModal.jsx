import { useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { SmartImage } from '../common/SmartImage';
import { PlusIcon } from '../icons/AirbnbIcons';

export function WishlistCreateModal({
  listing,
  collections,
  onSaveToCollection,
  onCreateCollection,
  onClose,
}) {
  const [newTitle, setNewTitle] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

  function handleCreate(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateCollection(newTitle.trim(), listing.id);
    onClose();
  }

  return (
    <ModalShell title="Save to wishlist" onClose={onClose} className="ab-auth-card">
      <div className="ab-modal-scroll">
        {!showNewForm ? (
          <>
            <div className="ab-wishlist-picker-grid">
              {collections.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  className="ab-wishlist-col-btn"
                  onClick={() => {
                    onSaveToCollection(col.id, listing.id);
                    onClose();
                  }}
                >
                  <SmartImage src={listing.images[0]} alt={col.name} className="ab-wishlist-col-thumb" />
                  <div className="ab-wishlist-col-meta">
                    <strong>{col.name}</strong>
                    <span>{col.listingIds.length} saved</span>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="ab-btn-dark"
              style={{ width: '100%', marginTop: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              onClick={() => setShowNewForm(true)}
            >
              <PlusIcon size={14} />
              <span>Create new wishlist</span>
            </button>
          </>
        ) : (
          <form onSubmit={handleCreate}>
            <div className="ab-pay-field" style={{ marginBottom: 16 }}>
              <label htmlFor="ab-new-wl">Name</label>
              <input
                id="ab-new-wl"
                type="text"
                maxLength={50}
                placeholder={`${listing.city} Getaway`}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="ab-rausch-cta">
              Create &amp; save
            </button>
          </form>
        )}
      </div>
    </ModalShell>
  );
}
