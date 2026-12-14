import { useEffect, useState } from 'react';
import { ModalShell } from '../common/ModalShell';
import { SmartImage } from '../common/SmartImage';

export function MessagesModal({
  threads,
  activeThreadId,
  onSelectThread,
  onSendMessage,
  onRefreshMessages,
  onClose,
}) {
  const [draft, setDraft] = useState('');

  useEffect(() => {
    onRefreshMessages?.();
  }, [onRefreshMessages]);
  const threadList = Object.values(threads);
  const activeThread =
    threads[activeThreadId] || (threadList.length > 0 ? threadList[0] : null);

  function handleSend(e) {
    e.preventDefault();
    if (!draft.trim() || !activeThread) return;
    onSendMessage(activeThread.listing, draft);
    setDraft('');
  }

  return (
    <ModalShell title="Messages" onClose={onClose} className="ab-checkout-card">
      {threadList.length === 0 ? (
        <div className="ab-saved-empty" style={{ padding: 48 }}>
          <h3>No messages yet</h3>
          <p>When you message a host from any listing or trip, your conversation appears here.</p>
        </div>
      ) : (
        <div className="ab-messages-layout">
          <div className="ab-messages-sidebar">
            {threadList.map((t) => (
              <button
                key={t.threadId}
                type="button"
                className={`ab-thread-row ${activeThread?.threadId === t.threadId ? 'is-active' : ''}`}
                onClick={() => onSelectThread(t.threadId)}
              >
                <SmartImage
                  src={t.hostAvatar || t.listing.images[0]}
                  alt={t.hostName}
                  className="ab-thread-avatar"
                />
                <div className="ab-thread-meta">
                  <strong>{t.hostName}</strong>
                  <span>{t.listing.title}</span>
                </div>
              </button>
            ))}
          </div>

          {activeThread && (
            <div className="ab-messages-chat">
              <div className="ab-chat-head">
                <strong>{activeThread.hostName}</strong>
                <span>{activeThread.listing.fullTitle || activeThread.listing.title}</span>
              </div>

              <div className="ab-chat-stream">
                {activeThread.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`ab-chat-bubble ${m.sender === 'guest' ? 'is-guest' : 'is-host'}`}
                  >
                    <div>{m.text}</div>
                    <span>{m.time}</span>
                  </div>
                ))}
              </div>

              <form className="ab-chat-composer" onSubmit={handleSend}>
                <input
                  type="text"
                  placeholder={`Message ${activeThread.hostName}…`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" className="ab-btn-dark">
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </ModalShell>
  );
}
