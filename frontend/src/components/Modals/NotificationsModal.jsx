import { useEffect, useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { CloseIcon } from '../icons/AirbnbIcons';

const TYPE_META = {
  booking: { label: 'Booking', icon: '🧳' },
  price_drop: { label: 'Price drop', icon: '🏷️' },
  message: { label: 'Message', icon: '💬' },
  security: { label: 'Account', icon: '🛡️' },
};

function formatNotifTime(iso) {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function NotificationsModal({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onNavigate,
  onRefreshUpdates,
  onSyncUpdates,
  onClose,
}) {
  const [filter, setFilter] = useState('all'); // 'all' | 'unread' | 'booking' | 'price_drop' | 'message'
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    onRefreshUpdates?.();
  }, [onRefreshUpdates]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible = notifications.filter((n) => {
    if (filter === 'unread') return !n.read;
    if (filter !== 'all') return n.type === filter;
    return true;
  });

  async function handleSyncClick() {
    if (!onSyncUpdates) return;
    setSyncing(true);
    try {
      await onSyncUpdates();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <ModalShell
      title={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
      onClose={onClose}
      className="ab-saved-card"
      footer={
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
            </span>
            {onSyncUpdates && (
              <button
                type="button"
                className="ab-reset-link"
                disabled={syncing}
                onClick={handleSyncClick}
                style={{ fontSize: 13 }}
              >
                {syncing ? 'Checking…' : 'Check updates'}
              </button>
            )}
          </div>
          <button
            type="button"
            className="ab-clear-all-link"
            disabled={unreadCount === 0}
            onClick={onMarkAllRead}
          >
            Mark all as read
          </button>
        </>
      }
    >
      <div className="ab-modal-scroll">
        <div className="ab-notif-tabs">
          {[
            { id: 'all', label: 'All' },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'booking', label: 'Bookings' },
            { id: 'price_drop', label: 'Price drops' },
            { id: 'message', label: 'Messages' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`ab-flex-pill ${filter === t.id ? 'is-selected' : ''}`}
              onClick={() => setFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="ab-saved-empty">
            <h3>You&apos;re all caught up</h3>
            <p>Booking confirmations, host replies, and wishlist price drops will show up here.</p>
          </div>
        ) : (
          <div className="ab-notif-list">
            {visible.map((item) => {
              const meta = TYPE_META[item.type] || TYPE_META.security;
              return (
                <div
                  key={item.id}
                  className={`ab-notif-row ${!item.read ? 'is-unread' : ''}`}
                  onClick={() => {
                    onMarkRead(item.id);
                    if (item.targetListingId || item.targetPage || item.targetThreadId) {
                      onNavigate(item);
                    }
                  }}
                >
                  <span className="ab-notif-icon" aria-hidden="true">
                    {meta.icon}
                  </span>
                  <div className="ab-notif-body">
                    <div className="ab-notif-top">
                      <span className="ab-notif-kicker">{meta.label}</span>
                      <span className="ab-notif-time">{formatNotifTime(item.createdAt)}</span>
                    </div>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                  </div>
                  {!item.read && <span className="ab-notif-dot" aria-label="Unread" />}
                  <button
                    type="button"
                    className="ab-remove-saved"
                    aria-label="Delete notification"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item.id);
                    }}
                  >
                    <CloseIcon size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
