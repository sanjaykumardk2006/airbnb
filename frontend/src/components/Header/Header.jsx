import { useCallback, useRef, useState } from 'react';
import { useOutsideClick } from '../../hooks/useOutsideClick';
import {
  AirbnbLogo,
  CloseIcon,
  ExperiencesIcon3D,
  GlobeIcon,
  HamburgerIcon,
  HomesIcon3D,
  SearchIcon,
  ServicesIcon3D,
} from '../icons/AirbnbIcons';
import { DestinationPopover } from './DestinationPopover';
import { CalendarPopover } from './CalendarPopover';
import { GuestsPopover } from './GuestsPopover';
import './Header.css';

function formatShortDate(date) {
  if (!date) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getUpcomingWeekends() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const daysUntilFri = (5 - now.getDay() + 7) % 7 || 7;
  return [0, 7, 14].map((offset) => {
    const inD = new Date(now);
    inD.setDate(now.getDate() + daysUntilFri + offset);
    const outD = new Date(inD);
    outD.setDate(inD.getDate() + 2);
    return {
      label: `${formatShortDate(inD)} – ${formatShortDate(outD)}`,
      inD,
      outD,
    };
  });
}

export function Header({
  activePillar,
  onChangePillar,
  searchState,
  suggestedDestinations = [],
  onUpdateSearch,
  onSubmitSearch,
  onResetHome,
  isCompact,
  wishlistCount,
  tripsCount,
  messagesCount = 0,
  unreadNotificationsCount = 0,
  currentUser,
  onOpenAuth,
  onLogout,
  onOpenHost,
  onOpenLanguage,
  onOpenSaved,
  onOpenTrips,
  onOpenMessages,
  onOpenNotifications,
  onOpenCostManager,
  onOpenAccountSettings,
  onOpenHelp,
}) {
  const [activeField, setActiveField] = useState(null); // null | 'where' | 'checkin' | 'checkout' | 'who'
  const [menuOpen, setMenuOpen] = useState(false);
  const [forceExpanded, setForceExpanded] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const wrapperRef = useRef(null);
  const menuRef = useRef(null);

  const showExpandedSearch = !isCompact || forceExpanded || activeField !== null;

  const closeSearch = useCallback(() => {
    setActiveField(null);
    setForceExpanded(false);
  }, []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useOutsideClick(wrapperRef, closeSearch, activeField !== null || forceExpanded);
  useOutsideClick(menuRef, closeMenu, menuOpen);

  const totalGuests = (searchState.guests.adults || 0) + (searchState.guests.children || 0);
  const guestLabel = (() => {
    if (totalGuests === 0 && !searchState.guests.infants && !searchState.guests.pets) {
      return '';
    }
    const parts = [];
    if (totalGuests > 0) parts.push(`${totalGuests} guest${totalGuests > 1 ? 's' : ''}`);
    if (searchState.guests.infants > 0) {
      parts.push(`${searchState.guests.infants} infant${searchState.guests.infants > 1 ? 's' : ''}`);
    }
    if (searchState.guests.pets > 0) {
      parts.push(`${searchState.guests.pets} pet${searchState.guests.pets > 1 ? 's' : ''}`);
    }
    return parts.join(', ');
  })();

  const isHomes = activePillar === 'homes';

  function handleSearchClick(e) {
    e.stopPropagation();
    setActiveField(null);
    setForceExpanded(false);
    onSubmitSearch();
  }

  return (
    <>
      {forceExpanded && isCompact && (
        <div
          className="ab-header-backdrop"
          onClick={() => {
            setActiveField(null);
            setForceExpanded(false);
          }}
        />
      )}
      <header
        ref={wrapperRef}
        className={`ab-header ${showExpandedSearch ? 'is-expanded' : 'is-compact'}`}
      >
        <div className="ab-container ab-header-inner">
          {/* Desktop Top Navigation Row */}
          <div className="ab-header-top">
            <button
              type="button"
              className="ab-logo-btn"
              aria-label="Airbnb homepage"
              onClick={() => {
                setActiveField(null);
                setForceExpanded(false);
                onResetHome();
              }}
            >
              <AirbnbLogo showWordmark />
            </button>

            {/* Center: Compact pill when scrolled OR 3 Pillar Tabs when expanded */}
            {!showExpandedSearch ? (
              <div className="ab-compact-pill" role="search">
                <button
                  type="button"
                  className="ab-compact-seg"
                  onClick={() => {
                    setForceExpanded(true);
                    setActiveField('where');
                  }}
                >
                  <span className="ab-compact-home-dot" aria-hidden="true">
                    <HomesIcon3D size={22} />
                  </span>
                  <span>{searchState.where || 'Anywhere'}</span>
                </button>
                <span className="ab-compact-sep" />
                <button
                  type="button"
                  className="ab-compact-seg"
                  onClick={() => {
                    setForceExpanded(true);
                    setActiveField('checkin');
                  }}
                >
                  <span>
                    {searchState.checkIn && searchState.checkOut
                      ? `${formatShortDate(searchState.checkIn)} – ${formatShortDate(searchState.checkOut)}`
                      : 'Any week'}
                  </span>
                </button>
                <span className="ab-compact-sep" />
                <button
                  type="button"
                  className="ab-compact-seg is-muted"
                  onClick={() => {
                    setForceExpanded(true);
                    setActiveField('who');
                  }}
                >
                  <span>{guestLabel || 'Add guests'}</span>
                  <span className="ab-compact-search-circle" aria-hidden="true">
                    <SearchIcon size={12} strokeWidth={3} />
                  </span>
                </button>
              </div>
            ) : (
              <nav className="ab-pillar-tabs" aria-label="Primary categories">
                <button
                  type="button"
                  className={`ab-pillar-tab ${activePillar === 'homes' ? 'is-active' : ''}`}
                  onClick={() => onChangePillar('homes')}
                >
                  <span className="ab-pillar-icon">
                    <HomesIcon3D size={34} />
                  </span>
                  <span className="ab-pillar-label">Homes</span>
                </button>

                <button
                  type="button"
                  className={`ab-pillar-tab ${activePillar === 'experiences' ? 'is-active' : ''}`}
                  onClick={() => onChangePillar('experiences')}
                >
                  <span className="ab-pillar-icon">
                    <ExperiencesIcon3D size={34} />
                    <span className="ab-new-badge">NEW</span>
                  </span>
                  <span className="ab-pillar-label">Experiences</span>
                </button>

                <button
                  type="button"
                  className={`ab-pillar-tab ${activePillar === 'services' ? 'is-active' : ''}`}
                  onClick={() => onChangePillar('services')}
                >
                  <span className="ab-pillar-icon">
                    <ServicesIcon3D size={34} />
                    <span className="ab-new-badge">NEW</span>
                  </span>
                  <span className="ab-pillar-label">Services</span>
                </button>
              </nav>
            )}

            {/* Right Actions */}
            <div className="ab-header-right">
              <button type="button" className="ab-host-link" onClick={onOpenHost}>
                {currentUser?.role === 'host' ? 'Host Dashboard' : 'Become a host'}
              </button>

              <button
                type="button"
                className="ab-circle-icon-btn ab-bell-btn"
                aria-label="Notifications"
                onClick={onOpenNotifications}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadNotificationsCount > 0 && (
                  <span className="ab-bell-badge tabular-nums">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className="ab-circle-icon-btn"
                aria-label="Choose language and currency"
                onClick={onOpenLanguage}
              >
                <GlobeIcon size={16} />
              </button>

              <div className="ab-menu-wrap" ref={menuRef}>
                <button
                  type="button"
                  className={`ab-user-menu-btn ${currentUser ? '' : 'is-circle'}`}
                  aria-label="Account menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                >
                  <HamburgerIcon size={16} />
                  {currentUser ? (
                    <span className="ab-user-initial">{currentUser.name.charAt(0).toUpperCase()}</span>
                  ) : null}
                </button>

                {menuOpen && (
                  <div className="ab-account-dropdown" role="menu">
                    {currentUser ? (
                      <>
                        <div className="ab-dropdown-user">
                          <strong>{currentUser.name}</strong>
                          <span>{currentUser.contact}</span>
                        </div>
                        <div className="ab-dropdown-divider" />
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="ab-dropdown-item is-bold"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenAuth('login');
                          }}
                        >
                          Log in
                        </button>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenAuth('signup');
                          }}
                        >
                          Sign up
                        </button>
                        <div className="ab-dropdown-divider" />
                      </>
                    )}
                    {currentUser && (
                      <>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenSaved();
                          }}
                        >
                          <span>Wishlists</span>
                          {wishlistCount > 0 && <span className="ab-count-pill">{wishlistCount}</span>}
                        </button>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenTrips();
                          }}
                        >
                          <span>Trips</span>
                          {tripsCount > 0 && <span className="ab-count-pill">{tripsCount}</span>}
                        </button>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenMessages();
                          }}
                        >
                          <span>Messages</span>
                          {messagesCount > 0 && <span className="ab-count-pill">{messagesCount}</span>}
                        </button>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenNotifications();
                          }}
                        >
                          <span>Notifications</span>
                          {unreadNotificationsCount > 0 && (
                            <span className="ab-count-pill">{unreadNotificationsCount}</span>
                          )}
                        </button>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenCostManager();
                          }}
                        >
                          <span>Cost &amp; budget</span>
                        </button>
                        <div className="ab-dropdown-divider" />
                      </>
                    )}
                    <button
                      type="button"
                      className="ab-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenHost();
                      }}
                    >
                      Airbnb your home
                    </button>
                    <button
                      type="button"
                      className="ab-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenLanguage();
                      }}
                    >
                      Language &amp; currency (₹ INR)
                    </button>
                    <button
                      type="button"
                      className="ab-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenHelp();
                      }}
                    >
                      Help Centre
                    </button>
                    {currentUser && (
                      <>
                        <div className="ab-dropdown-divider" />
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenAccountSettings();
                          }}
                        >
                          Account &amp; security
                        </button>
                        <button
                          type="button"
                          className="ab-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onLogout();
                          }}
                        >
                          Log out
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Desktop Expanded Segmented Search Pill */}
          {showExpandedSearch && (
            <div className="ab-search-row">
              <div className={`ab-search-pill ${activeField ? 'has-active' : ''}`}>
                {/* WHERE */}
                <div
                  className={`ab-seg ab-seg-where ${activeField === 'where' ? 'is-focused' : ''}`}
                  onClick={() => setActiveField('where')}
                >
                  <label htmlFor="ab-where-input" className="ab-seg-label">
                    Where
                  </label>
                  <div className="ab-where-input-row">
                    <input
                      id="ab-where-input"
                      type="text"
                      className="ab-where-input"
                      placeholder="Search destinations"
                      value={searchState.where}
                      onFocus={() => setActiveField('where')}
                      onChange={(e) => onUpdateSearch({ where: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setActiveField(null);
                          setForceExpanded(false);
                          onSubmitSearch();
                        }
                      }}
                    />
                    {searchState.where && (
                      <button
                        type="button"
                        className="ab-clear-btn"
                        aria-label="Clear destination"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateSearch({ where: '' });
                        }}
                      >
                        <CloseIcon size={12} />
                      </button>
                    )}
                  </div>
                </div>

                <span className="ab-pill-divider" />

                {isHomes ? (
                  <>
                    {/* CHECK IN */}
                    <div
                      role="button"
                      tabIndex={0}
                      className={`ab-seg ab-seg-date ${activeField === 'checkin' ? 'is-focused' : ''}`}
                      onClick={() => setActiveField(activeField === 'checkin' ? null : 'checkin')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveField(activeField === 'checkin' ? null : 'checkin');
                        }
                      }}
                    >
                      <span className="ab-seg-label">Check in</span>
                      <div className="ab-date-val-row">
                        <span className={`ab-seg-val ${searchState.checkIn ? 'is-filled' : ''}`}>
                          {searchState.checkIn ? formatShortDate(searchState.checkIn) : 'Add dates'}
                        </span>
                        {searchState.checkIn && activeField === 'checkin' && (
                          <button
                            type="button"
                            className="ab-clear-btn"
                            aria-label="Clear dates"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateSearch({ checkIn: null, checkOut: null });
                            }}
                          >
                            <CloseIcon size={11} />
                          </button>
                        )}
                      </div>
                    </div>

                    <span className="ab-pill-divider" />

                    {/* CHECK OUT */}
                    <div
                      role="button"
                      tabIndex={0}
                      className={`ab-seg ab-seg-date ${activeField === 'checkout' ? 'is-focused' : ''}`}
                      onClick={() => setActiveField(activeField === 'checkout' ? null : 'checkout')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveField(activeField === 'checkout' ? null : 'checkout');
                        }
                      }}
                    >
                      <span className="ab-seg-label">Check out</span>
                      <div className="ab-date-val-row">
                        <span className={`ab-seg-val ${searchState.checkOut ? 'is-filled' : ''}`}>
                          {searchState.checkOut ? formatShortDate(searchState.checkOut) : 'Add dates'}
                        </span>
                        {searchState.checkOut && activeField === 'checkout' && (
                          <button
                            type="button"
                            className="ab-clear-btn"
                            aria-label="Clear checkout date"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateSearch({ checkOut: null });
                            }}
                          >
                            <CloseIcon size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    className={`ab-seg ab-seg-date-wide ${activeField === 'checkin' ? 'is-focused' : ''}`}
                    onClick={() => setActiveField(activeField === 'checkin' ? null : 'checkin')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveField(activeField === 'checkin' ? null : 'checkin');
                      }
                    }}
                  >
                    <span className="ab-seg-label">Date</span>
                    <div className="ab-date-val-row">
                      <span className={`ab-seg-val ${searchState.checkIn ? 'is-filled' : ''}`}>
                        {searchState.checkIn
                          ? searchState.checkOut
                            ? `${formatShortDate(searchState.checkIn)} – ${formatShortDate(searchState.checkOut)}`
                            : formatShortDate(searchState.checkIn)
                          : 'Add dates'}
                      </span>
                      {searchState.checkIn && activeField === 'checkin' && (
                        <button
                          type="button"
                          className="ab-clear-btn"
                          aria-label="Clear dates"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateSearch({ checkIn: null, checkOut: null });
                          }}
                        >
                          <CloseIcon size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <span className="ab-pill-divider" />

                {/* WHO + SEARCH BUTTON */}
                <div
                  className={`ab-seg ab-seg-who ${activeField === 'who' ? 'is-focused' : ''}`}
                  onClick={() => setActiveField(activeField === 'who' ? null : 'who')}
                >
                  <div className="ab-who-text">
                    <span className="ab-seg-label">Who</span>
                    <span className={`ab-seg-val ${guestLabel ? 'is-filled' : ''}`}>
                      {guestLabel || 'Add guests'}
                    </span>
                  </div>

                  {guestLabel && activeField === 'who' && (
                    <button
                      type="button"
                      className="ab-clear-btn"
                      aria-label="Clear guests"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateSearch({
                          guests: { adults: 0, children: 0, infants: 0, pets: 0 },
                        });
                      }}
                    >
                      <CloseIcon size={11} />
                    </button>
                  )}

                  <button
                    type="button"
                    className={`ab-search-submit ${activeField ? 'is-wide' : ''}`}
                    aria-label="Search"
                    onClick={handleSearchClick}
                  >
                    <SearchIcon size={16} strokeWidth={2.6} />
                    {activeField && <span className="ab-search-submit-text">Search</span>}
                  </button>
                </div>

                {/* Popovers anchored directly to search pill */}
                {activeField === 'where' && (
                  <DestinationPopover
                    destinations={suggestedDestinations}
                    searchText={searchState.where}
                    onSelect={(dest) => {
                      onUpdateSearch({ where: dest.query });
                      setActiveField('checkin');
                    }}
                  />
                )}

                {(activeField === 'checkin' || activeField === 'checkout') && (
                  <CalendarPopover
                    checkIn={searchState.checkIn}
                    checkOut={searchState.checkOut}
                    flexibility={searchState.flexibility}
                    onChangeDates={(inDate, outDate) => {
                      onUpdateSearch({ checkIn: inDate, checkOut: outDate });
                      if (inDate && !outDate) {
                        setActiveField('checkout');
                      }
                    }}
                    onChangeFlex={(flex) => onUpdateSearch({ flexibility: flex })}
                  />
                )}

                {activeField === 'who' && (
                  <GuestsPopover
                    guests={searchState.guests}
                    onChange={(guests) => onUpdateSearch({ guests })}
                  />
                )}
              </div>
            </div>
          )}

          {/* Mobile Search Pill + Actions + Pillar Strip (<744px) */}
          <div className="ab-mobile-header">
            <div className="ab-mobile-top-row">
              <button
                type="button"
                className="ab-mobile-search-pill"
                onClick={() => setMobileSearchOpen(true)}
              >
                <SearchIcon size={18} strokeWidth={2.4} />
                <div className="ab-mobile-search-copy">
                  <span className="ab-mobile-search-title">
                    {searchState.where ? searchState.where : 'Start your search'}
                  </span>
                  <span className="ab-mobile-search-sub">
                    {searchState.where || 'Anywhere'} ·{' '}
                    {searchState.checkIn ? formatShortDate(searchState.checkIn) : 'Any week'} ·{' '}
                    {guestLabel || 'Add guests'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="ab-circle-icon-btn ab-bell-btn ab-mobile-action-btn"
                aria-label="Notifications"
                onClick={onOpenNotifications}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadNotificationsCount > 0 && (
                  <span className="ab-bell-badge tabular-nums">
                    {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                className="ab-circle-icon-btn ab-mobile-action-btn"
                aria-label="Open menu"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen(true)}
              >
                <HamburgerIcon size={18} />
              </button>
            </div>

            <div className="ab-mobile-pillars">
              {[
                { id: 'homes', label: 'Homes', Icon: HomesIcon3D, isNew: false },
                { id: 'experiences', label: 'Experiences', Icon: ExperiencesIcon3D, isNew: true },
                { id: 'services', label: 'Services', Icon: ServicesIcon3D, isNew: true },
              ].map(({ id, label, Icon, isNew }) => (
                <button
                  key={id}
                  type="button"
                  className={`ab-mobile-pillar-btn ${activePillar === id ? 'is-active' : ''}`}
                  onClick={() => onChangePillar(id)}
                >
                  <span className="ab-mobile-pillar-icon">
                    <Icon size={28} />
                    {isNew && <span className="ab-new-badge is-sm">NEW</span>}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Full-Screen Search Sheet */}
      {mobileSearchOpen && (
        <div className="ab-mobile-search-sheet" role="dialog" aria-modal="true" aria-label="Search">
          <div className="ab-mobile-sheet-head">
            <button
              type="button"
              className="ab-modal-close"
              aria-label="Close search"
              onClick={() => setMobileSearchOpen(false)}
            >
              <CloseIcon size={16} />
            </button>
            <div className="ab-mobile-sheet-tabs">
              {['homes', 'experiences', 'services'].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={activePillar === p ? 'is-active' : ''}
                  onClick={() => onChangePillar(p)}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
            <span style={{ width: 32 }} />
          </div>

          <div className="ab-mobile-sheet-body">
            <div className="ab-mobile-sheet-card">
              <h3>Where to?</h3>
              <div className="ab-mobile-sheet-input-wrap">
                <SearchIcon size={16} strokeWidth={2.2} />
                <input
                  type="text"
                  placeholder="Search destinations"
                  value={searchState.where}
                  onChange={(e) => onUpdateSearch({ where: e.target.value })}
                />
              </div>
              <div className="ab-mobile-dest-pills">
                {['Bengaluru', 'North Goa', 'Lonavala', 'Manali', 'Jaipur', 'Udaipur', 'Mumbai'].map(
                  (city) => (
                    <button
                      key={city}
                      type="button"
                      className={`ab-flex-pill ${searchState.where === city ? 'is-selected' : ''}`}
                      onClick={() => onUpdateSearch({ where: city })}
                    >
                      {city}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="ab-mobile-sheet-card">
              <h3>When&apos;s your trip?</h3>
              <div className="ab-mobile-dest-pills">
                {[...getUpcomingWeekends(), { label: 'Any week', inD: null, outD: null }].map(
                  (opt) => {
                  const selected =
                    (!opt.inD && !searchState.checkIn) ||
                    (opt.inD &&
                      searchState.checkIn &&
                      opt.inD.getTime() === searchState.checkIn.getTime());
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      className={`ab-flex-pill ${selected ? 'is-selected' : ''}`}
                      onClick={() => onUpdateSearch({ checkIn: opt.inD, checkOut: opt.outD })}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ab-mobile-sheet-card">
              <h3>Who&apos;s coming?</h3>
              <GuestsPopover
                guests={searchState.guests}
                onChange={(guests) => onUpdateSearch({ guests })}
              />
            </div>
          </div>

          <div className="ab-mobile-sheet-foot">
            <button
              type="button"
              className="ab-clear-all-link"
              onClick={() => {
                onUpdateSearch({
                  where: '',
                  checkIn: null,
                  checkOut: null,
                  guests: { adults: 0, children: 0, infants: 0, pets: 0 },
                });
              }}
            >
              Clear all
            </button>
            <button
              type="button"
              className="ab-search-submit is-wide"
              onClick={() => {
                setMobileSearchOpen(false);
                onSubmitSearch();
              }}
            >
              <SearchIcon size={15} strokeWidth={2.6} />
              <span>Search</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Menu Sheet */}
      {mobileMenuOpen && (
        <div
          className="ab-mobile-search-sheet ab-mobile-menu-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Account and tools menu"
        >
          <div className="ab-mobile-sheet-head">
            <button
              type="button"
              className="ab-modal-close"
              aria-label="Close menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <CloseIcon size={18} />
            </button>
            <strong style={{ fontSize: 16 }}>
              {currentUser ? `Hi, ${currentUser.name.split(' ')[0]}` : 'Menu'}
            </strong>
            <span style={{ width: 32 }} />
          </div>

          <div className="ab-mobile-sheet-body">
            <div className="ab-mobile-sheet-card" style={{ padding: 12 }}>
              {currentUser ? (
                <div className="ab-dropdown-user" style={{ padding: '6px 10px 10px' }}>
                  <strong>{currentUser.name}</strong>
                  <span>{currentUser.contact}</span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="ab-dropdown-item is-bold"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('login');
                    }}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    className="ab-dropdown-item"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('signup');
                    }}
                  >
                    Sign up
                  </button>
                </>
              )}
              <div className="ab-dropdown-divider" />
              <button
                type="button"
                className="ab-dropdown-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenMessages();
                }}
              >
                <span>Messages</span>
                {messagesCount > 0 && <span className="ab-count-pill">{messagesCount}</span>}
              </button>
              <button
                type="button"
                className="ab-dropdown-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenNotifications();
                }}
              >
                <span>Notifications</span>
                {unreadNotificationsCount > 0 && (
                  <span className="ab-count-pill">{unreadNotificationsCount}</span>
                )}
              </button>
              <button
                type="button"
                className="ab-dropdown-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenCostManager();
                }}
              >
                <span>Cost &amp; budget manager</span>
              </button>
              <button
                type="button"
                className="ab-dropdown-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenHost();
                }}
              >
                <span>Airbnb your home</span>
              </button>
              <button
                type="button"
                className="ab-dropdown-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLanguage();
                }}
              >
                <span>Language &amp; currency</span>
              </button>
              <button
                type="button"
                className="ab-dropdown-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenHelp();
                }}
              >
                <span>Help Centre</span>
              </button>
              {currentUser && (
                <>
                  <div className="ab-dropdown-divider" />
                  <button
                    type="button"
                    className="ab-dropdown-item"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAccountSettings();
                    }}
                  >
                    <span>Account &amp; security</span>
                  </button>
                  <button
                    type="button"
                    className="ab-dropdown-item"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <span>Log out</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
