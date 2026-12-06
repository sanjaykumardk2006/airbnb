import { ModalShell } from '../common/ModalShell';
import { SmartImage } from '../common/SmartImage';

export function ShareModal({ listing, onClose, onShowToast }) {
  const shareUrl = `${window.location.origin}/rooms/${listing.id}`;

  function copyLink() {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    onShowToast('Link copied to clipboard');
    onClose();
  }

  return (
    <ModalShell title="Share this place" onClose={onClose} className="ab-auth-card">
      <div className="ab-modal-scroll">
        <div className="ab-share-preview">
          <SmartImage src={listing.images[0]} alt={listing.title} className="ab-share-thumb" />
          <div>
            <strong>{listing.fullTitle || listing.title}</strong>
            <div>
              {listing.neighborhood}, {listing.city} · ★ {listing.rating.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="ab-share-grid">
          <button type="button" className="ab-share-tile" onClick={copyLink}>
            <span>🔗</span>
            <strong>Copy link</strong>
          </button>
          <button
            type="button"
            className="ab-share-tile"
            onClick={() => {
              onShowToast(`Opened WhatsApp share for ${listing.title}`);
              onClose();
            }}
          >
            <span>💬</span>
            <strong>WhatsApp</strong>
          </button>
          <button
            type="button"
            className="ab-share-tile"
            onClick={() => {
              onShowToast(`Opened Email draft for ${listing.title}`);
              onClose();
            }}
          >
            <span>✉️</span>
            <strong>Email</strong>
          </button>
          <button
            type="button"
            className="ab-share-tile"
            onClick={() => {
              navigator.clipboard?.writeText(`<iframe src="${shareUrl}"></iframe>`).catch(() => {});
              onShowToast('Embed code copied');
              onClose();
            }}
          >
            <span>{"</>"}</span>
            <strong>Embed</strong>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
