import { AirbnbLogo, HeartIcon, SearchIcon } from '../icons/AirbnbIcons';

export function MobileBottomNav({
  activeView,
  wishlistCount,
  tripsCount,
  currentUser,
  onExplore,
  onWishlists,
  onTrips,
  onAuth,
}) {
  return (
    <nav className="ab-mobile-nav" aria-label="Mobile navigation">
      <button
        type="button"
        className={`ab-mobile-nav-btn ${activeView === 'explore' ? 'is-active' : ''}`}
        onClick={onExplore}
      >
        <SearchIcon size={20} strokeWidth={2.2} />
        <span>Explore</span>
      </button>

      <button type="button" className="ab-mobile-nav-btn" onClick={onWishlists}>
        <HeartIcon size={20} filled={wishlistCount > 0} />
        <span>Wishlists{wishlistCount > 0 ? ` (${wishlistCount})` : ''}</span>
      </button>

      <button type="button" className="ab-mobile-nav-btn" onClick={onTrips}>
        <AirbnbLogo showWordmark={false} />
        <span>Trips{tripsCount > 0 ? ` (${tripsCount})` : ''}</span>
      </button>

      <button type="button" className="ab-mobile-nav-btn" onClick={onAuth}>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.8-3.5 5-5 8-5s6.2 1.5 8 5" strokeLinecap="round" />
        </svg>
        <span>{currentUser ? currentUser.name.split(' ')[0] : 'Log in'}</span>
      </button>
    </nav>
  );
}
