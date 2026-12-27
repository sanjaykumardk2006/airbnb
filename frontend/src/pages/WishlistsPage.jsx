import { useState } from 'react';
import { ListingCard } from '../components/Discovery/ListingCard';
import { PlusIcon } from '../components/icons/AirbnbIcons';

export function WishlistsPage({
  allListings,
  savedIds,
  collections,
  currency,
  onToggleSave,
  onSelectListing,
  onCreateCollection,
  onOpenWishlistPicker,
  onBackExplore,
}) {
  const [selectedCollectionId, setSelectedCollectionId] = useState('all');
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const savedListings = allListings.filter((item) => savedIds.includes(item.id));
  const activeCollection = collections.find((c) => c.id === selectedCollectionId);

  const visibleListings =
    selectedCollectionId === 'all' || !activeCollection
      ? savedListings
      : allListings.filter((item) => activeCollection.listingIds.includes(item.id));

  function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    const col = onCreateCollection(newName.trim());
    if (!col) return;
    setNewName('');
    setCreating(false);
    setSelectedCollectionId(col.id);
  }

  return (
    <div className="ab-container ab-page-shell">
      <div className="ab-page-header-row">
        <div>
          <button type="button" className="ab-reset-link" onClick={onBackExplore}>
            ← Back to Explore
          </button>
          <h1 className="ab-page-title">Wishlists</h1>
        </div>

        <button type="button" className="ab-btn-outline" onClick={() => setCreating((v) => !v)}>
          <PlusIcon size={13} /> <span>Create wishlist</span>
        </button>
      </div>

      {creating && (
        <form className="ab-inline-create-form" onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="Name your wishlist (e.g., Monsoon Lonavala)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <button type="submit" className="ab-btn-dark">
            Create
          </button>
        </form>
      )}

      <div className="ab-collection-tabs">
        <button
          type="button"
          className={`ab-flex-pill ${selectedCollectionId === 'all' ? 'is-selected' : ''}`}
          onClick={() => setSelectedCollectionId('all')}
        >
          All saved ({savedListings.length})
        </button>
        {collections.map((col) => (
          <button
            key={col.id}
            type="button"
            className={`ab-flex-pill ${selectedCollectionId === col.id ? 'is-selected' : ''}`}
            onClick={() => setSelectedCollectionId(col.id)}
          >
            {col.name} ({col.listingIds.length})
          </button>
        ))}
      </div>

      {visibleListings.length === 0 ? (
        <div className="ab-empty-results" style={{ marginTop: 24 }}>
          <h3>Create your first wishlist</h3>
          <p>As you search, tap the heart icon to save your favourite places and experiences.</p>
          <button type="button" className="ab-btn-dark" onClick={onBackExplore}>
            Start exploring
          </button>
        </div>
      ) : (
        <div className="ab-results-grid" style={{ marginTop: 24 }}>
          {visibleListings.map((item) => (
            <div key={item.id}>
              <ListingCard
                item={item}
                currency={currency}
                isSaved={savedIds.includes(item.id)}
                onToggleSave={onToggleSave}
                onSelect={onSelectListing}
                variant="grid"
              />
              {onOpenWishlistPicker && (
                <button
                  type="button"
                  className="ab-reset-link"
                  style={{ marginTop: 6, fontSize: 12 }}
                  onClick={() => onOpenWishlistPicker(item)}
                >
                  Organize into wishlist
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
