import { useState } from 'react';

export function SmartImage({ src, alt, className = '', style = {}, loading = 'lazy' }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={className}
        style={{
          background: 'linear-gradient(135deg, #f3efe9 0%, #e5ded4 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#8c8378',
          fontSize: 12,
          fontWeight: 500,
          ...style,
        }}
        role="img"
        aria-label={alt}
      >
        <span>{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      onError={() => setFailed(true)}
    />
  );
}
