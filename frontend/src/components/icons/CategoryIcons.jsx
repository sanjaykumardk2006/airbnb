export function CategoryIcon({ id, size = 24 }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (id) {
    case 'all':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'Beachfront':
      return (
        <svg {...props}>
          <path d="M12 20V9" />
          <path d="M6 9c1.8-3.5 4.2-5 6-5s4.2 1.5 6 5" />
          <path d="M4 11c2.5-1.8 5.2-1.8 8-1.8s5.5 0 8 1.8" />
          <path d="M3 20c2.2 0 2.2-1.4 4.5-1.4s2.3 1.4 4.5 1.4 2.3-1.4 4.5-1.4 2.3 1.4 4.5 1.4" />
        </svg>
      );
    case 'Amazing pools':
      return (
        <svg {...props}>
          <path d="M2 16c2.2 0 2.2-1.6 4.4-1.6S8.6 16 10.8 16s2.2-1.6 4.4-1.6S17.4 16 19.6 16c1.1 0 1.7-.4 2.4-.8" />
          <path d="M2 20c2.2 0 2.2-1.6 4.4-1.6S8.6 20 10.8 20s2.2-1.6 4.4-1.6S17.4 20 19.6 20c1.1 0 1.7-.4 2.4-.8" />
          <path d="M8 14V6a2 2 0 0 1 2-2h1" />
          <path d="M16 14V6a2 2 0 0 1 2-2h1" />
          <line x1="8" y1="9" x2="16" y2="9" />
        </svg>
      );
    case 'Mountains':
      return (
        <svg {...props}>
          <path d="m3 20 6.5-11 4 6.5 2.5-3.5L21 20H3Z" />
          <path d="m7.5 12.5 2 1.5 2-1.5" />
        </svg>
      );
    case 'Heritage':
      return (
        <svg {...props}>
          <path d="M3 21h18" />
          <path d="M5 21V11l7-6 7 6v10" />
          <path d="M9 21v-5a3 3 0 0 1 6 0v5" />
          <circle cx="12" cy="9" r="1" />
        </svg>
      );
    case 'Design':
      return (
        <svg {...props}>
          <path d="M3 20h18" />
          <path d="M4 13h16v7H4z" />
          <path d="M7 13V7l10-3v9" />
          <path d="M11 20v-4h3v4" />
        </svg>
      );
    case 'Cabins':
      return (
        <svg {...props}>
          <path d="M3 11 12 4l9 7" />
          <path d="M5 10v10h14V10" />
          <path d="M10 20v-6h4v6" />
          <path d="M5 14h14" />
        </svg>
      );
    case 'Farms':
      return (
        <svg {...props}>
          <path d="M4 20V11l8-6 8 6v9" />
          <path d="M2 20h20" />
          <path d="M9 20v-6h6v6" />
          <path d="M9 14l6 6M15 14l-6 6" />
        </svg>
      );
    case 'Luxe':
    case 'Luxury':
      return (
        <svg {...props}>
          <path d="M6 4h12l4 5-10 11L2 9l4-5Z" />
          <path d="M2 9h20" />
          <path d="m8 4 4 5 4-5" />
        </svg>
      );
    case 'Lakefront':
      return (
        <svg {...props}>
          <path d="M3 15c2.2 0 2.2-1.5 4.5-1.5S9.8 15 12 15s2.2-1.5 4.5-1.5S18.8 15 21 15" />
          <path d="M3 19c2.2 0 2.2-1.5 4.5-1.5S9.8 19 12 19s2.2-1.5 4.5-1.5S18.8 19 21 19" />
          <path d="M7 12V7l5-3 5 3v5" />
        </svg>
      );
    case 'Rooms':
      return (
        <svg {...props}>
          <path d="M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5" />
          <path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4" />
          <path d="M2 18h20" />
        </svg>
      );
    case 'Trending':
      return (
        <svg {...props}>
          <path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-2.5-1.5-4.5-3-6.5" />
          <path d="M8.5 14.5C7 13 6.5 10.5 7 8.5 4.5 10 3.5 13 4.5 16a7.5 7.5 0 0 0 15 0" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
        </svg>
      );
  }
}
