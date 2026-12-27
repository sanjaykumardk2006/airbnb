import { useState } from 'react';

function optimizeUnsplashUrl(src, maxWidth) {
  if (!src || !maxWidth || typeof src !== 'string') return src;
  if (!src.includes('images.unsplash.com/')) return src;
  if (/[?&]w=\d+/.test(src)) {
    return src.replace(/([?&])w=\d+/, `$1w=${maxWidth}`);
  }
  const sep = src.includes('?') ? '&' : '?';
  return `${src}${sep}w=${maxWidth}`;
}

export function SmartImage({
  src,
  alt,
  className = '',
  style = {},
  loading = 'lazy',
  decoding = 'async',
  maxWidth,
  width,
  height,
  fetchPriority,
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = optimizeUnsplashUrl(src, maxWidth);

  if (failed || !resolvedSrc) {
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
      src={resolvedSrc}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      decoding={decoding}
      width={width}
      height={height}
      fetchPriority={fetchPriority}
      onError={() => setFailed(true)}
    />
  );
}
