export function AirbnbLogo({ showWordmark = true, className = '' }) {
  return (
    <span className={`ab-logo ${className}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <svg
        width="30"
        height="32"
        viewBox="0 0 150 161"
        fill="none"
        aria-hidden="true"
        style={{ display: 'block', flexShrink: 0 }}
      >
        <path
          fill="#FF385C"
          fillRule="evenodd"
          d="M147.508 113.996c-.72-2.022-1.562-3.978-2.363-5.79a541 541 0 0 0-3.772-8.282l-.1-.215a1853 1853 0 0 0-35.53-72.668l-.529-1.024a473 473 0 0 0-3.926-7.505A48.8 48.8 0 0 0 95.51 9.62a26.9 26.9 0 0 0-9.248-7.098a26.95 26.95 0 0 0-22.776.003a26.9 26.9 0 0 0-9.246 7.1a49 49 0 0 0-5.773 8.89a481 481 0 0 0-3.962 7.574l-.49.95A1855 1855 0 0 0 8.484 99.71l-.162.35a547 547 0 0 0-3.709 8.145c-.8 1.811-1.641 3.766-2.362 5.793a35.5 35.5 0 0 0-1.916 17.308a34.2 34.2 0 0 0 6.924 16.173a34.3 34.3 0 0 0 14.055 10.606a34.9 34.9 0 0 0 13.151 2.544q2.126 0 4.238-.247a43.2 43.2 0 0 0 16.172-5.456c6.523-3.665 12.966-9.036 20.004-16.711c7.038 7.675 13.48 13.046 20.004 16.71a43.2 43.2 0 0 0 16.172 5.457a37 37 0 0 0 4.238.247c4.507.01 8.973-.854 13.15-2.544a34.3 34.3 0 0 0 14.056-10.606a34.2 34.2 0 0 0 6.924-16.173a35.54 35.54 0 0 0-1.915-17.31m-72.629 8.367c-8.713-11.044-14.303-21.3-16.265-29.897a26.4 26.4 0 0 1-.56-9.857a16.1 16.1 0 0 1 2.593-6.739a17.95 17.95 0 0 1 6.302-5.15a18 18 0 0 1 15.862.002a17.95 17.95 0 0 1 6.301 5.15a16.1 16.1 0 0 1 2.593 6.74a26.5 26.5 0 0 1-.562 9.86c-1.964 8.597-7.553 18.85-16.264 29.891m64.368 7.489a23.9 23.9 0 0 1-4.841 11.307a23.97 23.97 0 0 1-9.828 7.416a25.05 25.05 0 0 1-12.336 1.614a32.6 32.6 0 0 1-12.317-4.207c-5.807-3.262-11.685-8.27-18.3-15.617c10.53-12.983 17.106-24.95 19.54-35.61a36.6 36.6 0 0 0 .761-13.417a26.04 26.04 0 0 0-4.137-10.74a28.7 28.7 0 0 0-10.02-8.204a28.7 28.7 0 0 0-25.298 0a28.7 28.7 0 0 0-10.02 8.204a26.04 26.04 0 0 0-4.137 10.74a36.6 36.6 0 0 0 .761 13.417c2.434 10.66 9.01 22.627 19.54 35.61c-6.615 7.347-12.493 12.355-18.3 15.617a32.6 32.6 0 0 1-12.317 4.207a25.05 25.05 0 0 1-12.336-1.614a23.97 23.97 0 0 1-9.828-7.416a23.9 23.9 0 0 1-4.841-11.307a26.8 26.8 0 0 1 1.41-12.836c.616-1.681 1.385-3.447 2.115-5.122l.275-.623c1.233-2.784 2.531-5.713 3.65-8.261l.162-.364c11.026-24.896 23.868-53.882 35.127-79.35l.487-1.111c1.171-2.673 2.302-5.289 3.329-7.659a30.8 30.8 0 0 1 3.596-5.592a17.2 17.2 0 0 1 3.256-3.23a10.9 10.9 0 0 1 3.905-1.956a11 11 0 0 1 9.324 1.956a17.2 17.2 0 0 1 3.256 3.23a30.8 30.8 0 0 1 3.596 5.592c1.027 2.37 2.158 4.986 3.329 7.659l.487 1.111c11.26 25.468 24.101 54.454 35.127 79.35l.162.364q1.91 4.316 3.65 8.261l.275.623c.73 1.675 1.5 3.441 2.115 5.122a26.8 26.8 0 0 1 1.411 12.836z"
        />
      </svg>
      {showWordmark && (
        <span
          style={{
            color: '#FF385C',
            fontWeight: 700,
            fontSize: '21px',
            letterSpacing: '-0.045em',
            lineHeight: 1,
            fontFamily: "'Outfit', var(--font-sans)",
          }}
        >
          airbnb
        </span>
      )}
    </span>
  );
}

/* Dimensional 3D-styled pillar icons inspired by Airbnb's 2025/2026 top navigation */
export function HomesIcon3D({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <ellipse cx="20" cy="35" rx="13" ry="2.6" fill="rgba(0,0,0,0.08)" />
      {/* Base walls */}
      <path d="M9 19.5V32.5C9 33.3 9.7 34 10.5 34H29.5C30.3 34 31 33.3 31 32.5V19.5L20 10.5L9 19.5Z" fill="#F4EFEA" stroke="#D7CFC7" strokeWidth="1" />
      <path d="M21 11.3L31 19.5V32.5C31 33.3 30.3 34 29.5 34H21V11.3Z" fill="#E6DDD4" />
      {/* Roof */}
      <path d="M5.8 19.8L19.1 8.5C19.6 8.1 20.4 8.1 20.9 8.5L34.2 19.8C34.8 20.3 34.9 21.2 34.4 21.8C33.9 22.4 33 22.5 32.4 22L20 11.5L7.6 22C7 22.5 6.1 22.4 5.6 21.8C5.1 21.2 5.2 20.3 5.8 19.8Z" fill="url(#homeRoof)" />
      {/* Chimney */}
      <rect x="26" y="10" width="4" height="6.5" rx="1" fill="#C94A4A" />
      {/* Door */}
      <rect x="17" y="23.5" width="6" height="10.5" rx="2.5" fill="#A05A3B" />
      <circle cx="21.4" cy="29" r="0.7" fill="#F8D481" />
      {/* Window */}
      <rect x="11.5" y="21.5" width="3.8" height="4" rx="0.8" fill="#BBD9E8" stroke="#8C7B6E" strokeWidth="0.7" />
      <defs>
        <linearGradient id="homeRoof" x1="8" y1="8" x2="32" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF5A6E" />
          <stop offset="1" stopColor="#D92344" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function ExperiencesIcon3D({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <ellipse cx="20" cy="36" rx="9" ry="2.2" fill="rgba(0,0,0,0.08)" />
      {/* Ropes */}
      <path d="M16.5 26.5L17.8 30.5M23.5 26.5L22.2 30.5" stroke="#8F7A68" strokeWidth="1" strokeLinecap="round" />
      {/* Basket */}
      <rect x="16.5" y="30" width="7" height="5" rx="1.4" fill="#C58B53" stroke="#8E5D30" strokeWidth="0.8" />
      {/* Balloon body */}
      <path d="M20 5C13.5 5 9.5 9.8 9.5 15.6C9.5 21 13.7 25.5 16.5 27H23.5C26.3 25.5 30.5 21 30.5 15.6C30.5 9.8 26.5 5 20 5Z" fill="url(#balloonGrad)" />
      {/* Stripes */}
      <path d="M20 5C16.8 5 14.8 9.8 14.8 15.6C14.8 21 16.7 25.5 18 27H22C23.3 25.5 25.2 21 25.2 15.6C25.2 9.8 23.2 5 20 5Z" fill="#FFF7F0" fillOpacity="0.88" />
      <path d="M20 5C18.7 5 18 9.8 18 15.6C18 21 18.8 25.5 19.4 27H20.6C21.2 25.5 22 21 22 15.6C22 9.8 21.3 5 20 5Z" fill="#FF385C" />
      <defs>
        <linearGradient id="balloonGrad" x1="10" y1="6" x2="30" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF6B4A" />
          <stop offset="1" stopColor="#D92344" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function ServicesIcon3D({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <ellipse cx="20" cy="34.5" rx="13.5" ry="2.5" fill="rgba(0,0,0,0.09)" />
      {/* Knob */}
      <circle cx="20" cy="12" r="2.2" fill="#9E9E9E" />
      <rect x="18.8" y="13.5" width="2.4" height="2" fill="#7D7D7D" />
      {/* Cloche dome */}
      <path d="M8 29.5C8 21.8 13.4 15.5 20 15.5C26.6 15.5 32 21.8 32 29.5H8Z" fill="url(#clocheGrad)" />
      {/* Specular highlight */}
      <path d="M12.5 26C13.2 21.6 15.8 18.4 18.5 17.6" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
      {/* Rim */}
      <rect x="5.5" y="29" width="29" height="3.6" rx="1.8" fill="#5D5D5D" />
      <rect x="6.5" y="29.3" width="27" height="1.2" rx="0.6" fill="#D4D4D4" opacity="0.7" />
      <defs>
        <linearGradient id="clocheGrad" x1="10" y1="16" x2="30" y2="29.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EAECEF" />
          <stop offset="0.55" stopColor="#C4C8CE" />
          <stop offset="1" stopColor="#8F949C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function SearchIcon({ size = 16, strokeWidth = 2.5 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7.5" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}

export function GlobeIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 .25a7.77 7.77 0 0 1 7.75 7.78 7.75 7.75 0 0 1-7.52 7.72h-.25A7.75 7.75 0 0 1 .25 8.24v-.25A7.75 7.75 0 0 1 8 .25zm1.95 8.5h-3.9c.15 2.9 1.17 5.34 1.88 5.5H8c.68 0 1.72-2.37 1.93-5.23l.02-.27zm4.25 0h-2.75c-.09 1.96-.53 3.75-1.18 5.05a6.27 6.27 0 0 0 3.93-5.05zm-12.4 0a6.27 6.27 0 0 0 3.93 5.05c-.65-1.3-1.09-3.1-1.18-5.05H1.8zm2.75-1.5H1.8a6.27 6.27 0 0 1 3.93-5.05c-.65 1.3-1.09 3.1-1.18 5.05zm5.4 0c-.15-2.9-1.17-5.34-1.88-5.5H8c-.68 0-1.72 2.37-1.93 5.23l-.02.27h3.9zm4.25 0a6.27 6.27 0 0 0-3.93-5.05c.65 1.3 1.09 3.1 1.18 5.05h2.75z" />
    </svg>
  );
}

export function HamburgerIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function HeartIcon({ size = 24, filled = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      style={{
        display: 'block',
        fill: filled ? '#FF385C' : 'rgba(0, 0, 0, 0.5)',
        stroke: '#ffffff',
        strokeWidth: 2,
        overflow: 'visible',
      }}
    >
      <path d="M16 28c7-4.73 14-10 14-17a6.98 6.98 0 0 0-7-7c-1.8 0-3.58.68-4.95 2.05L16 8.1l-2.05-2.05a6.98 6.98 0 0 0-9.9 0A6.98 6.98 0 0 0 2 11c0 7 7 12.27 14 17z" />
    </svg>
  );
}

export function StarIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="m15.094 1.579-4.124 8.885-9.86 1.27a1 1 0 0 0-.542 1.736l7.293 6.565-1.965 9.852a1 1 0 0 0 1.483 1.061L16 25.951l8.625 4.997a1 1 0 0 0 1.482-1.06l-1.965-9.853 7.293-6.565a1 1 0 0 0-.541-1.735l-9.86-1.271-4.127-8.885a1 1 0 0 0-1.814 0z" />
    </svg>
  );
}

export function ChevronLeftIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export function SlidersIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M5 8a3 3 0 0 1 2.83 2H14v1H7.83A3 3 0 1 1 5 8zm0 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM11 3a3 3 0 1 1-2.83 4H2V6h6.17A3 3 0 0 1 11 3zm0 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />
    </svg>
  );
}

export function CloseIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function ShareIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

export function PlusIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  );
}

export function CheckIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function MapIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </svg>
  );
}

export function ListIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <circle cx="4" cy="6" r="1" fill="currentColor" />
      <circle cx="4" cy="12" r="1" fill="currentColor" />
      <circle cx="4" cy="18" r="1" fill="currentColor" />
    </svg>
  );
}

export function LaurelIcon({ flip = false, size = 28 }) {
  return (
    <svg
      width={size}
      height={size * 1.4}
      viewBox="0 0 26 38"
      fill="none"
      aria-hidden="true"
      style={{ transform: flip ? 'scaleX(-1)' : undefined }}
    >
      <path
        d="M17.5 34.5C11.2 31.2 6.8 24.4 6.5 16.5C6.2 9.8 9.2 4.3 13.5 1.8"
        stroke="#222222"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse cx="9.2" cy="7.5" rx="2.6" ry="1.4" transform="rotate(-35 9.2 7.5)" fill="#222222" />
      <ellipse cx="6.8" cy="12.5" rx="2.7" ry="1.4" transform="rotate(-15 6.8 12.5)" fill="#222222" />
      <ellipse cx="6.2" cy="18.2" rx="2.8" ry="1.4" transform="rotate(8 6.2 18.2)" fill="#222222" />
      <ellipse cx="7.6" cy="23.8" rx="2.7" ry="1.4" transform="rotate(28 7.6 23.8)" fill="#222222" />
      <ellipse cx="10.8" cy="28.8" rx="2.6" ry="1.4" transform="rotate(44 10.8 28.8)" fill="#222222" />
      <ellipse cx="13.8" cy="11.2" rx="2.3" ry="1.2" transform="rotate(30 13.8 11.2)" fill="#222222" />
      <ellipse cx="12.5" cy="17.2" rx="2.4" ry="1.2" transform="rotate(40 12.5 17.2)" fill="#222222" />
      <ellipse cx="13.4" cy="23.1" rx="2.4" ry="1.2" transform="rotate(52 13.4 23.1)" fill="#222222" />
    </svg>
  );
}

export function AmenityIcon({ name, size = 22 }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (name) {
    case 'wifi':
      return (
        <svg {...props}>
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M1.42 9a16 16 0 0 1 21.16 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <line x1="12" y1="20" x2="12.01" y2="20" />
        </svg>
      );
    case 'pool':
      return (
        <svg {...props}>
          <path d="M2 16c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
          <path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
          <path d="M8 14V6a2 2 0 0 1 2-2h1" />
          <path d="M16 14V6a2 2 0 0 1 2-2h1" />
          <line x1="8" y1="9" x2="16" y2="9" />
        </svg>
      );
    case 'ac':
      return (
        <svg {...props}>
          <path d="M12 2v20M17 7l-5 5-5-5M17 17l-5-5-5 5M2 12h20M7 7l5 5 5-5" />
        </svg>
      );
    case 'kitchen':
      return (
        <svg {...props}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" />
        </svg>
      );
    case 'parking':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M9 17V7h4a3 3 0 0 1 0 6H9" />
        </svg>
      );
    case 'workspace':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M2 20h20" />
        </svg>
      );
    case 'tv':
      return (
        <svg {...props}>
          <rect x="2" y="6" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 19v2" />
        </svg>
      );
    case 'pets':
      return (
        <svg {...props}>
          <circle cx="11" cy="4" r="2" />
          <circle cx="18" cy="8" r="2" />
          <circle cx="20" cy="16" r="2" />
          <path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />
        </svg>
      );
    case 'door':
      return (
        <svg {...props}>
          <path d="M13 4h3a2 2 0 0 1 2 2v14" />
          <path d="M2 20h20" />
          <path d="M13 20V4a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16" />
          <circle cx="10" cy="12" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'washer':
    case 'dryer':
      return (
        <svg {...props}>
          <rect x="4" y="2" width="16" height="20" rx="2" />
          <circle cx="12" cy="13" r="4" />
          <line x1="7" y1="6" x2="9" y2="6" />
        </svg>
      );
    case 'hairdryer':
    case 'iron':
      return (
        <svg {...props}>
          <path d="M4 17h14l2-5c0-3-2-5-5-5H9" />
          <path d="M4 17c0-2 2-3 5-3h9" />
        </svg>
      );
    case 'smoke_alarm':
    case 'first_aid':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
    case 'bed':
      return (
        <svg {...props}>
          <path d="M2 18v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5" />
          <path d="M4 11V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4" />
          <path d="M2 18h20" />
        </svg>
      );
    case 'flag':
      return (
        <svg {...props}>
          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
          <line x1="4" y1="22" x2="4" y2="15" />
        </svg>
      );
    case 'message':
      return (
        <svg {...props}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
  }
}

export function DestinationBadgeIcon({ kind }) {
  const styles = {
    nearby: { bg: '#EEF4FA', color: '#2B6CB0' },
    goa: { bg: '#FFF1E8', color: '#D9602B' },
    lonavala: { bg: '#EDF7F1', color: '#2A7B56' },
    bengaluru: { bg: '#F4F1FA', color: '#6142A8' },
    delhi: { bg: '#FDF0F2', color: '#C5304A' },
    manali: { bg: '#ECF6F7', color: '#1F7A8C' },
    jaipur: { bg: '#FFF3ED', color: '#C05621' },
    udaipur: { bg: '#EEF5FB', color: '#2C5282' },
    mumbai: { bg: '#F5F4EE', color: '#6B5E3E' },
  };
  const s = styles[kind] || styles.nearby;
  return (
    <span
      style={{
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: s.bg,
        color: s.color,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {kind === 'nearby' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="3 11 22 2 13 21 11 13 3 11" />
        </svg>
      ) : kind === 'goa' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 21V9M8 9c1.5-3 4-4 5-4s3.5 1 5 4M4 11c2.5-2 5.5-2 9-2M20 11c-2.5-2-5.5-2-7-2" />
          <path d="M3 21h18" />
        </svg>
      ) : kind === 'manali' || kind === 'lonavala' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
        </svg>
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6" />
        </svg>
      )}
    </span>
  );
}
