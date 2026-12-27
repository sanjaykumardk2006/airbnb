import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { getStoredToken, listingsApi } from './api/client';
import { DEFAULT_CATEGORIES, DEFAULT_SECTIONS } from './data/categories';
import { LocaleProvider } from './context/LocaleContext';
import { BookingProvider } from './context/BookingContext';
import { AuthProvider } from './context/AuthContext';
import { useAuth, useBooking, useLocale } from './context/contextObjects';
import { useScrollCompact } from './hooks/useScrollCompact';
import { Header } from './components/Header/Header';
import { CategoryIconBar } from './components/Discovery/CategoryIconBar';
import { HomePage } from './pages/HomePage';
import { Footer } from './components/Footer/Footer';
import { MobileBottomNav } from './components/Footer/MobileBottomNav';
import './components/Discovery/Discovery.css';
import './components/Modals/Modals.css';

const SearchResultsPage = lazy(() =>
  import('./pages/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage }))
);
const WishlistsPage = lazy(() =>
  import('./pages/WishlistsPage').then((m) => ({ default: m.WishlistsPage }))
);
const TripsPage = lazy(() =>
  import('./pages/TripsPage').then((m) => ({ default: m.TripsPage }))
);
const CostManagerPage = lazy(() =>
  import('./pages/CostManagerPage').then((m) => ({ default: m.CostManagerPage }))
);
const ListingDetailPage = lazy(() =>
  import('./pages/ListingDetailPage').then((m) => ({ default: m.ListingDetailPage }))
);
const CheckoutModal = lazy(() =>
  import('./components/ListingDetail/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);
const FiltersModal = lazy(() =>
  import('./components/Modals/FiltersModal').then((m) => ({ default: m.FiltersModal }))
);
const AuthModal = lazy(() =>
  import('./components/Modals/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const LanguageCurrencyModal = lazy(() =>
  import('./components/Modals/LanguageCurrencyModal').then((m) => ({
    default: m.LanguageCurrencyModal,
  }))
);
const BecomeHostModal = lazy(() =>
  import('./components/Modals/BecomeHostModal').then((m) => ({ default: m.BecomeHostModal }))
);
const WishlistCreateModal = lazy(() =>
  import('./components/Modals/WishlistCreateModal').then((m) => ({
    default: m.WishlistCreateModal,
  }))
);
const MessagesModal = lazy(() =>
  import('./components/Modals/MessagesModal').then((m) => ({ default: m.MessagesModal }))
);
const NotificationsModal = lazy(() =>
  import('./components/Modals/NotificationsModal').then((m) => ({
    default: m.NotificationsModal,
  }))
);
const AccountSettingsModal = lazy(() =>
  import('./components/Modals/AccountSettingsModal').then((m) => ({
    default: m.AccountSettingsModal,
  }))
);
const HelpCentreModal = lazy(() =>
  import('./components/Modals/HelpCentreModal').then((m) => ({ default: m.HelpCentreModal }))
);

function RouteSkeletonFallback() {
  return (
    <div className="ab-container ab-page-shell" style={{ padding: '32px 0 64px' }}>
      <div className="ab-skeleton-grid" aria-busy="true" aria-label="Loading view">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="ab-skeleton-card">
            <div className="ab-skeleton-media" />
            <div className="ab-skeleton-line" />
            <div className="ab-skeleton-line is-short" />
          </div>
        ))}
      </div>
    </div>
  );
}

const DEFAULT_FILTERS = {
  propertyType: 'Any type',
  propertyKinds: [],
  minPrice: 1500,
  maxPrice: 20000,
  minBedrooms: 0,
  minBeds: 0,
  minBathrooms: 0,
  amenities: [],
  instantBook: false,
  selfCheckIn: false,
  allowsPets: false,
  freeCancellation: false,
  guestFavouriteOnly: false,
  isLuxeOnly: false,
  accessibility: [],
  hostLanguages: [],
};

function parseRouteFromLocation() {
  if (typeof window === 'undefined') {
    return { page: 'discovery', pillar: 'homes', listingId: null };
  }
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const listingMatch = path.match(/^\/listings\/([^/]+)$/);
  if (listingMatch) {
    let listingId = listingMatch[1];
    try {
      listingId = decodeURIComponent(listingId);
    } catch {
      // Keep raw id fallback if malformed
    }
    return { page: 'discovery', pillar: 'homes', listingId };
  }
  if (path === '/experiences') return { page: 'discovery', pillar: 'experiences', listingId: null };
  if (path === '/services') return { page: 'discovery', pillar: 'services', listingId: null };
  if (path === '/search') return { page: 'results', pillar: 'homes', listingId: null };
  if (path === '/wishlists') return { page: 'wishlists', pillar: 'homes', listingId: null };
  if (path === '/trips') return { page: 'trips', pillar: 'homes', listingId: null };
  if (path === '/cost-manager') return { page: 'cost', pillar: 'homes', listingId: null };
  return { page: 'discovery', pillar: 'homes', listingId: null };
}

function buildPathForState({ selectedListing, activePage, activePillar }) {
  if (selectedListing?.id) return `/listings/${encodeURIComponent(selectedListing.id)}`;
  if (activePage === 'wishlists') return '/wishlists';
  if (activePage === 'trips') return '/trips';
  if (activePage === 'cost') return '/cost-manager';
  if (activePage === 'results') return '/search';
  if (activePillar === 'experiences') return '/experiences';
  if (activePillar === 'services') return '/services';
  return '/';
}

function AirbnbShell() {
  const {
    currency,
    setCurrency,
    language,
    setLanguage,
    showTotalWithTaxes,
    setShowTotalWithTaxes,
  } = useLocale();
  const {
    savedIds,
    collections,
    trips,
    messagesByHost,
    notifications,
    budget,
    payments,
    hydrateFromServer,
    resetSession,
    toggleSave,
    saveToCollection,
    createCollection,
    confirmTrip,
    settleTripBalance,
    cancelTrip,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    updateBudget,
    sendMessageToHost,
    refreshUpdates,
    syncPriceUpdates,
    refreshMessages,
  } = useBooking();
  const {
    currentUser,
    authModalMode,
    openAuth,
    closeAuth,
    handleAuthSuccess,
    updateUserProfile,
    updateUserRole,
    syncUser,
    changePassword,
    logout,
  } = useAuth();

  const isScrolled = useScrollCompact(120, 24);

  const initialRoute = useMemo(() => parseRouteFromLocation(), []);
  const [catalog, setCatalog] = useState([]);
  const [sectionsByPillar, setSectionsByPillar] = useState(DEFAULT_SECTIONS);
  const [categoriesByPillar, setCategoriesByPillar] = useState(DEFAULT_CATEGORIES);
  const [suggestedDestinations, setSuggestedDestinations] = useState([]);
  const [inspirationTabs, setInspirationTabs] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [activePillar, setActivePillar] = useState(initialRoute.pillar); // 'homes' | 'experiences' | 'services'
  const [activePage, setActivePage] = useState(initialRoute.page); // 'discovery' | 'results' | 'wishlists' | 'trips' | 'cost'

  const [searchState, setSearchState] = useState({
    where: '',
    checkIn: null,
    checkOut: null,
    flexibility: 'Exact dates',
    guests: { adults: 0, children: 0, infants: 0, pets: 0 },
  });

  const [activeCategory, setActiveCategory] = useState('all');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const [selectedListing, setSelectedListing] = useState(null);
  const [deepLinkLoading, setDeepLinkLoading] = useState(() => Boolean(initialRoute.listingId));
  const [deepLinkError, setDeepLinkError] = useState('');
  const [bookingDraft, setBookingDraft] = useState(null);
  const [wishlistTarget, setWishlistTarget] = useState(null);
  const [activeModal, setActiveModal] = useState(null); // 'filters' | 'language' | 'host' | 'messages' | 'notifications' | 'account' | 'help'
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [pendingAuthAction, setPendingAuthAction] = useState(null);
  const [toast, setToast] = useState(null);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const res = await listingsApi.getAll();
      if (Array.isArray(res.listings)) {
        setCatalog(res.listings);
      }
      if (res.sections) {
        setSectionsByPillar(res.sections);
      }
      if (res.categories) {
        setCategoriesByPillar(res.categories);
      }
    } catch (err) {
      setCatalogError(err.message || 'Unable to sync latest listings from the backend server.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadCatalog();
      listingsApi
        .getDestinations()
        .then((res) => {
          if (Array.isArray(res?.suggested)) setSuggestedDestinations(res.suggested);
          if (Array.isArray(res?.inspirationTabs)) setInspirationTabs(res.inspirationTabs);
        })
        .catch(() => {});
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCatalog]);

  useEffect(() => {
    if (!initialRoute.listingId) return undefined;
    let active = true;
    listingsApi
      .getById(initialRoute.listingId)
      .then((res) => {
        if (!active) return;
        if (res.listing) {
          setSelectedListing(res.listing);
          setDeepLinkError('');
        }
      })
      .catch((err) => {
        if (!active) return;
        setDeepLinkError(err.message || 'This listing could not be found.');
      })
      .finally(() => {
        if (active) setDeepLinkLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialRoute.listingId]);

  useEffect(() => {
    if (deepLinkLoading || deepLinkError) return;
    const nextPath = buildPathForState({ selectedListing, activePage, activePillar });
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
  }, [selectedListing, activePage, activePillar, deepLinkLoading, deepLinkError]);

  useEffect(() => {
    function onPopState() {
      const route = parseRouteFromLocation();
      setActivePage(route.page);
      setActivePillar(route.pillar);
      if (route.listingId) {
        const match = catalog.find((x) => x.id === route.listingId) || null;
        setSelectedListing(match);
        setDeepLinkError(match ? '' : 'Listing not found.');
      } else {
        setSelectedListing(null);
        setDeepLinkError('');
      }
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [catalog]);

  function showToast(message) {
    setToast(message);
    window.clearTimeout(window.__abToastTimer);
    window.__abToastTimer = window.setTimeout(() => setToast(null), 3200);
  }

  function ensureAuthenticated(message, nextAction = null) {
    if (currentUser && getStoredToken()) return true;
    setPendingAuthAction(nextAction);
    openAuth('login');
    showToast(message);
    return false;
  }

  function handleToggleSave(id) {
    if (!ensureAuthenticated('Please log in to save places to your wishlist', { type: 'save', id })) {
      return;
    }
    toggleSave(id, showToast);
  }

  function handleOpenWishlistPicker(item) {
    if (!ensureAuthenticated('Please log in to organize wishlists', { type: 'wishlist', item })) {
      return;
    }
    setWishlistTarget(item);
  }

  const pillarPool = useMemo(() => {
    return catalog.filter((item) => item.pillar === activePillar);
  }, [catalog, activePillar]);

  const activeSections = useMemo(() => {
    return sectionsByPillar[activePillar] || DEFAULT_SECTIONS[activePillar] || DEFAULT_SECTIONS.homes;
  }, [sectionsByPillar, activePillar]);

  const filterItems = useCallback(
    (pool, filterDraft = filters) => {
      const query = searchState.where.trim().toLowerCase();
      const minGuests = (searchState.guests.adults || 0) + (searchState.guests.children || 0);

      return pool.filter((item) => {
        if (query) {
          const hay = `${item.city} ${item.neighborhood} ${item.title} ${item.fullTitle}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        if (minGuests > 0 && item.guests < minGuests) return false;
        if ((searchState.guests.pets > 0 || filterDraft.allowsPets) && !item.allowsPets) return false;
        if (activeCategory !== 'all' && !(item.category || []).includes(activeCategory)) return false;

        if (
          filterDraft.propertyType !== 'Any type' &&
          (item.placeScope || item.propertyType) !== filterDraft.propertyType
        ) {
          return false;
        }
        if (
          Array.isArray(filterDraft.propertyKinds) &&
          filterDraft.propertyKinds.length > 0 &&
          !filterDraft.propertyKinds.includes(item.propertyType)
        ) {
          return false;
        }
        if (item.pricePerNight < filterDraft.minPrice || item.pricePerNight > filterDraft.maxPrice) {
          return false;
        }
        if (filterDraft.minBedrooms > 0 && item.bedrooms < filterDraft.minBedrooms) return false;
        if (filterDraft.minBeds > 0 && item.beds < filterDraft.minBeds) return false;
        if ((filterDraft.minBathrooms || 0) > 0 && item.bathrooms < filterDraft.minBathrooms) {
          return false;
        }
        if (filterDraft.instantBook && !item.instantBook) return false;
        if (filterDraft.selfCheckIn && !item.selfCheckIn) return false;
        if (filterDraft.freeCancellation && !item.freeCancellation) return false;
        if (filterDraft.guestFavouriteOnly && !item.isGuestFavourite) return false;
        if (filterDraft.isLuxeOnly && !(item.category || []).includes('Luxury')) return false;
        if (filterDraft.amenities.length > 0) {
          const hasAll = filterDraft.amenities.every((a) => (item.amenities || []).includes(a));
          if (!hasAll) return false;
        }
        if (Array.isArray(filterDraft.accessibility) && filterDraft.accessibility.length > 0) {
          const hasAcc = filterDraft.accessibility.every((a) =>
            (item.accessibility || []).includes(a)
          );
          if (!hasAcc) return false;
        }
        if (Array.isArray(filterDraft.hostLanguages) && filterDraft.hostLanguages.length > 0) {
          const langs = item.host?.languages || ['English'];
          const speaksAny = filterDraft.hostLanguages.some((l) => langs.includes(l));
          if (!speaksAny) return false;
        }
        return true;
      });
    },
    [searchState, activeCategory, filters]
  );

  const filteredItems = useMemo(
    () => filterItems(pillarPool, filters),
    [pillarPool, filters, filterItems]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.propertyType !== 'Any type') count += 1;
    if ((filters.propertyKinds || []).length > 0) count += filters.propertyKinds.length;
    if (filters.minPrice > 1500 || filters.maxPrice < 20000) count += 1;
    if (filters.minBedrooms > 0) count += 1;
    if (filters.minBeds > 0) count += 1;
    if ((filters.minBathrooms || 0) > 0) count += 1;
    if (filters.amenities.length > 0) count += filters.amenities.length;
    if (filters.instantBook) count += 1;
    if (filters.selfCheckIn) count += 1;
    if (filters.allowsPets) count += 1;
    if (filters.freeCancellation) count += 1;
    if (filters.guestFavouriteOnly) count += 1;
    if (filters.isLuxeOnly) count += 1;
    if ((filters.accessibility || []).length > 0) count += filters.accessibility.length;
    if ((filters.hostLanguages || []).length > 0) count += filters.hostLanguages.length;
    return count;
  }, [filters]);

  function resetToHome() {
    setSearchState({
      where: '',
      checkIn: null,
      checkOut: null,
      flexibility: 'Exact dates',
      guests: { adults: 0, children: 0, infants: 0, pets: 0 },
    });
    setActiveCategory('all');
    setFilters(DEFAULT_FILTERS);
    setActivePage('discovery');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectCategory(catId) {
    setActiveCategory(catId);
    if (catId !== 'all') {
      setActivePage('results');
    } else if (!searchState.where.trim() && activeFilterCount === 0) {
      setActivePage('discovery');
    }
  }

  function handleViewSection(section) {
    if (section.city && section.city !== 'India' && section.city !== 'Delhi & Jaipur') {
      setSearchState((prev) => ({ ...prev, where: section.city }));
    }
    setActivePage('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleMessageHost(listing) {
    if (!ensureAuthenticated('Please log in to message the host', { type: 'message', listing })) return;
    const threadId = `thread-${listing.id}`;
    if (!messagesByHost[threadId]) {
      sendMessageToHost(
        listing,
        `Hi ${listing.host?.name || 'there'}, is this available for my upcoming dates?`
      );
    }
    setSelectedListing(null);
    setActiveThreadId(threadId);
    setActiveModal('messages');
  }

  function handleNotificationNavigate(notif) {
    setActiveModal(null);
    if (notif.targetListingId) {
      const target = catalog.find((x) => x.id === notif.targetListingId);
      if (target) setSelectedListing(target);
      return;
    }
    if (notif.targetThreadId) {
      setActiveThreadId(notif.targetThreadId);
      setActiveModal('messages');
      return;
    }
    if (notif.targetPage) {
      setActivePage(notif.targetPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleListingUpdated(updated) {
    setCatalog((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    setSelectedListing((prev) => (prev && prev.id === updated.id ? updated : prev));
  }

  const isResultsRoute =
    activePage === 'results' ||
    (activePage === 'discovery' && (Boolean(searchState.where.trim()) || activeFilterCount > 0));

  const searchGuestsTotal = (searchState.guests.adults || 0) + (searchState.guests.children || 0);
  const messageThreadsCount = Object.keys(messagesByHost).length;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="ab-app">
      <Header
        activePillar={activePillar}
        onChangePillar={(pillar) => {
          setActivePillar(pillar);
          setActiveCategory('all');
          setActivePage('discovery');
        }}
        searchState={searchState}
        suggestedDestinations={suggestedDestinations}
        onUpdateSearch={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
        onSubmitSearch={() => {
          setActivePage('results');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onResetHome={resetToHome}
        isCompact={isScrolled}
        wishlistCount={savedIds.length}
        tripsCount={trips.length}
        messagesCount={messageThreadsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        currentUser={currentUser}
        onOpenAuth={(mode = 'login') => openAuth(mode)}
        onLogout={() => {
          logout();
          resetSession();
          setPendingAuthAction(null);
          setActiveModal(null);
          if (activePage === 'wishlists' || activePage === 'trips' || activePage === 'cost') {
            setActivePage('discovery');
          }
          showToast('Logged out successfully');
        }}
        onOpenHost={() => setActiveModal('host')}
        onOpenLanguage={() => setActiveModal('language')}
        onOpenSaved={() => {
          if (!ensureAuthenticated('Please log in to view your wishlists', { type: 'page', page: 'wishlists' })) {
            return;
          }
          setActivePage('wishlists');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenTrips={() => {
          if (!ensureAuthenticated('Please log in to view your trips', { type: 'page', page: 'trips' })) {
            return;
          }
          setActivePage('trips');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenMessages={() => {
          if (!ensureAuthenticated('Please log in to view messages', { type: 'modal', modal: 'messages' })) {
            return;
          }
          setActiveModal('messages');
        }}
        onOpenNotifications={() => {
          if (!ensureAuthenticated('Please log in to view notifications', { type: 'modal', modal: 'notifications' })) {
            return;
          }
          setActiveModal('notifications');
        }}
        onOpenCostManager={() => {
          if (!ensureAuthenticated('Please log in to view cost & budget management', { type: 'page', page: 'cost' })) {
            return;
          }
          setActivePage('cost');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAccountSettings={() => {
          if (!ensureAuthenticated('Please log in to manage account settings', { type: 'modal', modal: 'account' })) {
            return;
          }
          setActiveModal('account');
        }}
        onOpenHelp={() => setActiveModal('help')}
      />

      {(activePage === 'discovery' || activePage === 'results') && (
        <CategoryIconBar
          activePillar={activePillar}
          categoriesByPillar={categoriesByPillar}
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
          activeFilterCount={activeFilterCount}
          onOpenFilters={() => setActiveModal('filters')}
          showTotalWithTaxes={showTotalWithTaxes}
          onToggleTaxes={() => setShowTotalWithTaxes((prev) => !prev)}
        />
      )}

      <main>
        {(activePage === 'wishlists' || activePage === 'trips' || activePage === 'cost') &&
        (!currentUser || !getStoredToken()) ? (
          <div className="ab-container ab-page-shell" style={{ paddingTop: 48, paddingBottom: 72 }}>
            <div className="ab-empty-results">
              <h3>
                Log in to access your{' '}
                {activePage === 'wishlists'
                  ? 'Wishlists'
                  : activePage === 'trips'
                  ? 'Trips'
                  : 'Cost & budget'}
              </h3>
              <p>Sign in or create an account to save places, manage reservations, and track travel costs.</p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="ab-btn-dark"
                  onClick={() => {
                    setPendingAuthAction({ type: 'page', page: activePage });
                    openAuth('login');
                  }}
                >
                  Log in or sign up
                </button>
                <button type="button" className="ab-btn-outline" onClick={resetToHome}>
                  Back to Explore
                </button>
              </div>
            </div>
          </div>
        ) : activePage === 'wishlists' ? (
          <Suspense fallback={<RouteSkeletonFallback />}>
            <WishlistsPage
              allListings={catalog}
              savedIds={savedIds}
              collections={collections}
              currency={currency}
              onToggleSave={handleToggleSave}
              onSelectListing={setSelectedListing}
              onCreateCollection={(name) => {
                if (!ensureAuthenticated('Please log in to create a wishlist')) return null;
                const col = createCollection(name);
                showToast(`Created wishlist “${col.name}”`);
                return col;
              }}
              onOpenWishlistPicker={handleOpenWishlistPicker}
              onBackExplore={resetToHome}
            />
          </Suspense>
        ) : activePage === 'trips' ? (
          <Suspense fallback={<RouteSkeletonFallback />}>
            <TripsPage
              trips={trips}
              currency={currency}
              onSelectListing={setSelectedListing}
              onMessageHost={handleMessageHost}
              onCancelTrip={(tripId) => {
                if (!ensureAuthenticated('Please log in to manage your trips')) return;
                cancelTrip(tripId);
                showToast('Reservation cancelled — refund initiated');
              }}
              onSettleBalance={(tripId, details) => {
                if (!ensureAuthenticated('Please log in to complete payment')) {
                  return Promise.reject(new Error('Login required'));
                }
                return settleTripBalance(tripId, details);
              }}
              onBackExplore={resetToHome}
              onShowToast={showToast}
            />
          </Suspense>
        ) : activePage === 'cost' ? (
          <Suspense fallback={<RouteSkeletonFallback />}>
            <CostManagerPage
              trips={trips}
              payments={payments}
              budget={budget}
              currency={currency}
              onUpdateBudget={(nextBudget) => {
                if (!ensureAuthenticated('Please log in to save budget settings')) {
                  return Promise.reject(new Error('Login required'));
                }
                return updateBudget(nextBudget);
              }}
              onSettleBalance={(tripId, details) => {
                if (!ensureAuthenticated('Please log in to complete payment')) {
                  return Promise.reject(new Error('Login required'));
                }
                return settleTripBalance(tripId, details);
              }}
              onBackExplore={resetToHome}
              onOpenTrips={() => {
                setActivePage('trips');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onShowToast={showToast}
            />
          </Suspense>
        ) : isResultsRoute ? (
          <Suspense fallback={<RouteSkeletonFallback />}>
            <SearchResultsPage
              activePillar={activePillar}
              items={filteredItems}
              loading={catalogLoading}
              error={catalogError}
              onRetry={loadCatalog}
              locationLabel={
                searchState.where.trim() || (activeCategory !== 'all' ? activeCategory : '')
              }
              activeCategory={activeCategory}
              guests={searchGuestsTotal}
              filters={filters}
              currency={currency}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onSelectListing={setSelectedListing}
              onClearDestination={() => {
                setSearchState((prev) => ({ ...prev, where: '' }));
                if (activeCategory === 'all' && activeFilterCount === 0) setActivePage('discovery');
              }}
              onClearCategory={() => {
                setActiveCategory('all');
                if (!searchState.where.trim() && activeFilterCount === 0) setActivePage('discovery');
              }}
              onPatchFilters={(patch) => {
                setFilters((prev) => ({ ...prev, ...patch }));
              }}
              onClearAll={resetToHome}
              showTotalWithTaxes={showTotalWithTaxes}
            />
          </Suspense>
        ) : (
          <HomePage
            activePillar={activePillar}
            sections={activeSections}
            items={pillarPool}
            currency={currency}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onSelectListing={setSelectedListing}
            onViewSection={handleViewSection}
            onExploreAll={() => {
              setActivePage('results');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            showTotalWithTaxes={showTotalWithTaxes}
            loading={catalogLoading}
            error={catalogError}
            onRetry={loadCatalog}
          />
        )}
      </main>

      <Footer
        currency={currency}
        language={language}
        inspirationTabs={inspirationTabs}
        onSelectDestination={(destName) => {
          setActivePillar('homes');
          setSearchState((prev) => ({ ...prev, where: destName }));
          setActivePage('results');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenLanguage={() => setActiveModal('language')}
        onOpenHost={() => setActiveModal('host')}
        onOpenHelp={() => setActiveModal('help')}
        onShowToast={showToast}
      />

      <MobileBottomNav
        activeView={isResultsRoute ? 'results' : 'explore'}
        wishlistCount={savedIds.length}
        tripsCount={trips.length}
        currentUser={currentUser}
        onExplore={resetToHome}
        onWishlists={() => {
          if (!ensureAuthenticated('Please log in to view your wishlists', { type: 'page', page: 'wishlists' })) {
            return;
          }
          setActivePage('wishlists');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onTrips={() => {
          if (!ensureAuthenticated('Please log in to view your trips', { type: 'page', page: 'trips' })) {
            return;
          }
          setActivePage('trips');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onAuth={() => {
          if (currentUser) setActiveModal('account');
          else openAuth('login');
        }}
      />

      {(deepLinkLoading || deepLinkError) && !selectedListing && (
        <div className="ab-detail-overlay" role="dialog" aria-modal="true" aria-label="Listing lookup">
          <div className="ab-container ab-page-shell" style={{ paddingTop: 48 }}>
            {deepLinkLoading ? (
              <div className="ab-empty-results">
                <h3>Loading listing details…</h3>
                <p>Fetching verified stay details and availability from server.</p>
              </div>
            ) : (
              <div className="ab-empty-results">
                <h3>Listing not found</h3>
                <p>{deepLinkError}</p>
                <button
                  type="button"
                  className="ab-btn-dark"
                  onClick={() => {
                    setDeepLinkError('');
                    resetToHome();
                  }}
                >
                  Back to Explore
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {selectedListing && (
          <ListingDetailPage
            listing={selectedListing}
            currency={currency}
            currentUser={currentUser}
            onOpenAuth={(mode = 'login') => openAuth(mode)}
            onListingUpdated={handleListingUpdated}
            isSaved={savedIds.includes(selectedListing.id)}
            onToggleSave={handleToggleSave}
            onOpenWishlistPicker={handleOpenWishlistPicker}
            onClose={() => setSelectedListing(null)}
            onProceedToReserve={(draft) => {
              if (!ensureAuthenticated('Please log in to complete your booking & payment', { type: 'reserve', draft })) {
                return;
              }
              setSelectedListing(null);
              setBookingDraft(draft);
            }}
            onMessageHost={handleMessageHost}
            onShowToast={showToast}
            initialCheckIn={searchState.checkIn}
            initialCheckOut={searchState.checkOut}
            initialGuests={searchGuestsTotal || 2}
          />
        )}

        {bookingDraft && (
          <CheckoutModal
            bookingDraft={bookingDraft}
            currency={currency}
            defaultGstin={budget.defaultGstin}
            currentUser={currentUser}
            onOpenAuth={(mode = 'login') => openAuth(mode)}
            onClose={() => setBookingDraft(null)}
            onConfirmBooking={async (newTrip, intentPayload, onGatewayConfirm) => {
              const res = await confirmTrip(newTrip, intentPayload, onGatewayConfirm);
              showToast(`Booking & payment confirmed! Code ${newTrip.confirmationCode}`);
              return res;
            }}
          />
        )}

        {activeModal === 'filters' && (
          <FiltersModal
            filters={filters}
            currency={currency}
            totalMatchesCount={filteredItems.length}
            onPreviewCount={(draft) => filterItems(pillarPool, draft).length}
            onApply={(nextFilters) => {
              setFilters(nextFilters);
              setActiveModal(null);
              setActivePage('results');
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {authModalMode && (
          <AuthModal
            initialMode={authModalMode}
            onClose={() => {
              setPendingAuthAction(null);
              closeAuth();
            }}
            onAuthSuccess={(res) => {
              handleAuthSuccess(res);
              showToast(`Welcome, ${res.user.name}`);
              if (pendingAuthAction) {
                const action = pendingAuthAction;
                setPendingAuthAction(null);
                if (action.type === 'reserve' && action.draft) {
                  setSelectedListing(null);
                  setBookingDraft(action.draft);
                } else if (action.type === 'save' && action.id) {
                  toggleSave(action.id, showToast);
                } else if (action.type === 'wishlist' && action.item) {
                  setWishlistTarget(action.item);
                } else if (action.type === 'page' && action.page) {
                  setActivePage(action.page);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else if (action.type === 'modal' && action.modal) {
                  setActiveModal(action.modal);
                } else if (action.type === 'message' && action.listing) {
                  const threadId = `thread-${action.listing.id}`;
                  setSelectedListing(null);
                  setActiveThreadId(threadId);
                  setActiveModal('messages');
                }
              }
            }}
          />
        )}

        {activeModal === 'language' && (
          <LanguageCurrencyModal
            currency={currency}
            language={language}
            onSelectCurrency={(c) => {
              setCurrency(c);
              showToast(`Currency updated to ${c}`);
            }}
            onSelectLanguage={(l) => {
              setLanguage(l);
              showToast('Language preference updated');
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'host' && (
          <BecomeHostModal
            currency={currency}
            currentUser={currentUser}
            onOpenAuth={(mode = 'login') => openAuth(mode)}
            onUpdateRole={updateUserRole}
            onListingPublished={(newListing, nextNotifs, updatedUser) => {
              setCatalog((prev) => [newListing, ...prev]);
              if (Array.isArray(nextNotifs)) {
                hydrateFromServer({ notifications: nextNotifs });
              }
              if (updatedUser) {
                syncUser(updatedUser);
              }
            }}
            onListingUpdated={handleListingUpdated}
            onListingDeleted={(deletedId) => {
              setCatalog((prev) => prev.filter((x) => x.id !== deletedId));
              setSelectedListing((prev) => (prev && prev.id === deletedId ? null : prev));
            }}
            onClose={() => setActiveModal(null)}
            onShowToast={showToast}
          />
        )}

        {wishlistTarget && (
          <WishlistCreateModal
            listing={wishlistTarget}
            collections={collections}
            onSaveToCollection={(colId, listingId) => {
              saveToCollection(colId, listingId);
              showToast('Saved to wishlist');
            }}
            onCreateCollection={(name, listingId) => {
              const col = createCollection(name, listingId);
              showToast(`Saved to “${col.name}”`);
            }}
            onClose={() => setWishlistTarget(null)}
          />
        )}

        {activeModal === 'messages' && (
          <MessagesModal
            threads={messagesByHost}
            activeThreadId={activeThreadId}
            onSelectThread={setActiveThreadId}
            onSendMessage={sendMessageToHost}
            onRefreshMessages={refreshMessages}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'notifications' && (
          <NotificationsModal
            notifications={notifications}
            onMarkRead={markNotificationRead}
            onMarkAllRead={markAllNotificationsRead}
            onDelete={deleteNotification}
            onNavigate={handleNotificationNavigate}
            onRefreshUpdates={refreshUpdates}
            onSyncUpdates={async () => {
              const res = await syncPriceUpdates();
              showToast(
                res?.added ? 'New live rate alert received!' : 'Your alerts are already up to date'
              );
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'account' && currentUser && (
          <AccountSettingsModal
            currentUser={currentUser}
            onUpdateProfile={updateUserProfile}
            onChangePassword={changePassword}
            onClose={() => setActiveModal(null)}
            onShowToast={showToast}
          />
        )}

        {activeModal === 'help' && (
          <HelpCentreModal onClose={() => setActiveModal(null)} onShowToast={showToast} />
        )}
      </Suspense>

      {toast && (
        <div className="ab-toast" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function AppWithAuth() {
  const { hydrateFromServer } = useBooking();
  const { hydratePreferences } = useLocale();
  const handleHydrateAll = useCallback(
    (resources) => {
      hydrateFromServer(resources);
      if (resources?.preferences) {
        hydratePreferences(resources.preferences);
      }
    },
    [hydrateFromServer, hydratePreferences]
  );
  return (
    <AuthProvider onHydrateResources={handleHydrateAll}>
      <AirbnbShell />
    </AuthProvider>
  );
}

export function App() {
  return (
    <LocaleProvider>
      <BookingProvider>
        <AppWithAuth />
      </BookingProvider>
    </LocaleProvider>
  );
}

export default App;
