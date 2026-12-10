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
    case 'Originals':
      return (
        <svg {...props}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'Food & Drink':
    case 'Chefs':
      return (
        <svg {...props}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" />
        </svg>
      );
    case 'Art & Culture':
      return (
        <svg {...props}>
          <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
          <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
          <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
          <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
        </svg>
      );
    case 'Outdoors':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      );
    case 'Photography':
      return (
        <svg {...props}>
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
          <circle cx="12" cy="13" r="3" />
        </svg>
      );
    case 'Massage':
      return (
        <svg {...props}>
          <path d="M12 22c4-4 6-7.5 6-11a6 6 0 1 0-12 0c0 3.5 2 7 6 11z" />
          <path d="M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
        </svg>
      );
    case 'Styling':
      return (
        <svg {...props}>
          <circle cx="6" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <line x1="20" y1="4" x2="8.12" y2="15.88" />
          <line x1="14.47" y1="14.48" x2="20" y2="20" />
          <line x1="8.12" y1="8.12" x2="12" y2="12" />
        </svg>
      );
    case 'Training':
      return (
        <svg {...props}>
          <path d="M6.5 6.5 17.5 17.5" />
          <path d="m21 21-1-1" />
          <path d="m3 3 1 1" />
          <path d="m18 22 4-4" />
          <path d="m2 6 4-4" />
          <path d="m3 10 7-7" />
          <path d="m14 21 7-7" />
        </svg>
      );
    case 'Prepared meals':
      return (
        <svg {...props}>
          <path d="M4 16h16" />
          <path d="M5 16a7 7 0 0 1 14 0" />
          <path d="M12 6v3" />
          <circle cx="12" cy="5" r="1" />
          <path d="M2 19h20" />
        </svg>
      );
    case 'Wellness':
      return (
        <svg {...props}>
          <path d="M12 20c4.5-2.2 7-6 7-10.5C16.5 9.5 14 11 12 13.5 10 11 7.5 9.5 5 9.5 5 14 7.5 17.8 12 20Z" />
          <path d="M12 13.5C13.8 10 14 6.5 12 4c-2 2.5-1.8 6 0 9.5Z" />
        </svg>
      );
    case 'Sightseeing':
      return (
        <svg {...props}>
          <path d="M4 21h16" />
          <path d="M6 21V9h12v12" />
          <path d="M4 9l8-5 8 5" />
          <path d="M10 21v-5a2 2 0 0 1 4 0v5" />
        </svg>
      );
    case 'Workshops':
      return (
        <svg {...props}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z" />
        </svg>
      );
    case 'Nightlife':
      return (
        <svg {...props}>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
    case 'Catering':
      return (
        <svg {...props}>
          <path d="M8 22h8" />
          <path d="M12 15v7" />
          <path d="M6 3h12l-1.5 7.5a4.5 4.5 0 0 1-9 0L6 3Z" />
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
