import { useEffect } from 'react';
import { CloseIcon } from '../icons/AirbnbIcons';

export function ModalShell({ title, onClose, className = '', children, footer = null }) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="ab-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`ab-modal-card ${className}`}>
        <div className="ab-modal-head">
          <button type="button" className="ab-modal-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h2>{title}</h2>
          <span style={{ width: 32 }} />
        </div>
        {children}
        {footer && <div className="ab-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
