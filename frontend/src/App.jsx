import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, getStoredToken, setStoredToken, userApi } from './api/client';
import {
  ALL_LISTINGS,
  EXPERIENCES,
  EXPERIENCE_SECTIONS,
  HOMES,
  HOME_SECTIONS,
  SERVICES,
  SERVICE_SECTIONS,
} from './data/listings';
import { Header } from './components/Header/Header';
import { CategoryStrip } from './components/Discovery/CategoryStrip';
import { ListingSectionCarousel } from './components/Discovery/ListingSectionCarousel';
import { SearchResultsView } from './components/Discovery/SearchResultsView';
import { ListingDetailModal } from './components/ListingDetail/ListingDetailModal';
import { CheckoutModal } from './components/ListingDetail/CheckoutModal';
import { FiltersModal } from './components/Modals/FiltersModal';
import { AuthModal } from './components/Modals/AuthModal';
import { LanguageCurrencyModal } from './components/Modals/LanguageCurrencyModal';
import { BecomeHostModal } from './components/Modals/BecomeHostModal';
import { SavedTripsModal } from './components/Modals/SavedTripsModal';
import { Footer } from './components/Footer/Footer';
import { MobileBottomNav } from './components/Footer/MobileBottomNav';
import './components/Discovery/Discovery.css';
import './components/Modals/Modals.css';

const DEFAULT_FILTERS = {
  propertyType: 'Any type',
  minPrice: 1500,
  maxPrice: 20000,
  minBedrooms: 0,
  minBeds: 0,
  amenities: [],
  instantBook: false,
  selfCheckIn: false,
  guestFavouriteOnly: false,
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const [activePillar, setActivePillar] = useState('homes'); // 'homes' | 'experiences' | 'services'
  const [viewMode, setViewMode] = useState('discovery'); // 'discovery' | 'results'
  const [isScrolled, setIsScrolled] = useState(false);

  const [searchState, setSearchState] = useState({
    where: '',
    checkIn: null,
    checkOut: null,
    flexibility: 'Exact dates',
    guests: { adults: 0, children: 0, infants: 0, pets: 0 },
  });

  const [activeCategory, setActiveCategory] = useState('all');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [showTotalWithTaxes, setShowTotalWithTaxes] = useState(false);

  const [currency, setCurrency] = useState(() => readStorage('ab_currency', 'INR'));
  const [language, setLanguage] = useState(() => readStorage('ab_language', 'en-IN'));
  const [savedIds, setSavedIds] = useState(() => readStorage('ab_wishlist', ['blr-1', 'goa-1']));
  const [trips, setTrips] = useState(() => readStorage('ab_trips', []));
  const [currentUser, setCurrentUser] = useState(() => readStorage('ab_user', null));

  const [selectedListing, setSelectedListing] = useState(null);
  const [bookingDraft, setBookingDraft] = useState(null);
  const [activeModal, setActiveModal] = useState(null); // 'filters' | 'auth' | 'language' | 'host' | 'wishlists' | 'trips'
  const [authInitialMode, setAuthInitialMode] = useState('login');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (!active) return;
        setCurrentUser(res.user);
        if (Array.isArray(res.wishlist)) setSavedIds(res.wishlist);
        if (Array.isArray(res.trips)) setTrips(res.trips);
      })
      .catch(() => {
        if (!active) return;
        setStoredToken('');
        setCurrentUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onScroll() {
      setIsScrolled(window.scrollY > 42);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('ab_currency', JSON.stringify(currency));
      localStorage.setItem('ab_language', JSON.stringify(language));
      localStorage.setItem('ab_wishlist', JSON.stringify(savedIds));
      localStorage.setItem('ab_trips', JSON.stringify(trips));
      localStorage.setItem('ab_user', JSON.stringify(currentUser));
    } catch {
      // Ignore storage quota errors
    }
  }, [currency, language, savedIds, trips, currentUser]);

  function showToast(message) {
    setToast(message);
    window.clearTimeout(window.__abToastTimer);
    window.__abToastTimer = window.setTimeout(() => setToast(null), 3200);
  }

  function toggleSave(id) {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      showToast(exists ? 'Removed from your Wishlists' : 'Saved to your Wishlists');
      if (currentUser && getStoredToken()) {
        userApi.saveWishlist(next).catch(() => {});
      }
      return next;
    });
  }

  const pillarPool = useMemo(() => {
    if (activePillar === 'experiences') return EXPERIENCES;
    if (activePillar === 'services') return SERVICES;
    return HOMES;
  }, [activePillar]);

  const activeSections = useMemo(() => {
    if (activePillar === 'experiences') return EXPERIENCE_SECTIONS;
    if (activePillar === 'services') return SERVICE_SECTIONS;
    return HOME_SECTIONS;
  }, [activePillar]);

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
        if (searchState.guests.pets > 0 && !item.allowsPets) return false;
        if (activeCategory !== 'all' && !(item.category || []).includes(activeCategory)) return false;

        if (filterDraft.propertyType !== 'Any type' && item.propertyType !== filterDraft.propertyType) {
          return false;
        }
        if (item.pricePerNight < filterDraft.minPrice || item.pricePerNight > filterDraft.maxPrice) {
          return false;
        }
        if (filterDraft.minBedrooms > 0 && item.bedrooms < filterDraft.minBedrooms) return false;
        if (filterDraft.minBeds > 0 && item.beds < filterDraft.minBeds) return false;
        if (filterDraft.instantBook && !item.instantBook) return false;
        if (filterDraft.selfCheckIn && !item.selfCheckIn) return false;
        if (filterDraft.guestFavouriteOnly && !item.isGuestFavourite) return false;
        if (filterDraft.amenities.length > 0) {
          const hasAll = filterDraft.amenities.every((a) => (item.amenities || []).includes(a));
          if (!hasAll) return false;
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
    if (filters.minPrice > 1500 || filters.maxPrice < 20000) count += 1;
    if (filters.minBedrooms > 0) count += 1;
    if (filters.minBeds > 0) count += 1;
    if (filters.amenities.length > 0) count += filters.amenities.length;
    if (filters.instantBook) count += 1;
    if (filters.selfCheckIn) count += 1;
    if (filters.guestFavouriteOnly) count += 1;
    return count;
  }, [filters]);

  const savedListings = useMemo(
    () => ALL_LISTINGS.filter((item) => savedIds.includes(item.id)),
    [savedIds]
  );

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
    setViewMode('discovery');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectCategory(catId) {
    setActiveCategory(catId);
    if (catId !== 'all') {
      setViewMode('results');
    } else if (!searchState.where && activeFilterCount === 0) {
      setViewMode('discovery');
    }
  }

  function handleViewSection(section) {
    if (section.city && section.city !== 'India' && section.city !== 'Delhi & Jaipur') {
      setSearchState((prev) => ({ ...prev, where: section.city }));
    }
    setViewMode('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const showResultsView = viewMode === 'results' || Boolean(searchState.where.trim()) || activeFilterCount > 0;
  const searchGuestsTotal = (searchState.guests.adults || 0) + (searchState.guests.children || 0);

  return (
    <div className="ab-app">
      <Header
        activePillar={activePillar}
        onChangePillar={(pillar) => {
          setActivePillar(pillar);
          setActiveCategory('all');
          setViewMode('discovery');
        }}
        searchState={searchState}
        onUpdateSearch={(patch) => setSearchState((prev) => ({ ...prev, ...patch }))}
        onSubmitSearch={() => {
          setViewMode('results');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onResetHome={resetToHome}
        isCompact={isScrolled}
        wishlistCount={savedIds.length}
        tripsCount={trips.length}
        currentUser={currentUser}
        onOpenAuth={(mode = 'login') => {
          setAuthInitialMode(mode);
          setActiveModal('auth');
        }}
        onLogout={() => {
          authApi.logout().catch(() => {});
          setStoredToken('');
          setCurrentUser(null);
          showToast('Logged out successfully');
        }}
        onOpenHost={() => setActiveModal('host')}
        onOpenLanguage={() => setActiveModal('language')}
        onOpenSaved={() => setActiveModal('wishlists')}
        onOpenTrips={() => setActiveModal('trips')}
        onShowToast={showToast}
      />

      {activePillar === 'homes' && (
        <CategoryStrip
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
          activeFilterCount={activeFilterCount}
          onOpenFilters={() => setActiveModal('filters')}
          showTotalWithTaxes={showTotalWithTaxes}
          onToggleTaxes={() => setShowTotalWithTaxes((prev) => !prev)}
        />
      )}

      <main>
        {showResultsView ? (
          <SearchResultsView
            items={filteredItems}
            locationLabel={searchState.where.trim() || (activeCategory !== 'all' ? activeCategory : '')}
            currency={currency}
            savedIds={savedIds}
            onToggleSave={toggleSave}
            onSelectListing={setSelectedListing}
            onClearSearch={resetToHome}
            showTotalWithTaxes={showTotalWithTaxes}
          />
        ) : (
          <div className="ab-container ab-discovery-main">
            {activeSections.map((section) => {
              const sectionItems = pillarPool.filter((item) => item.sectionId === section.id);
              return (
                <ListingSectionCarousel
                  key={section.id}
                  section={section}
                  items={sectionItems}
                  currency={currency}
                  savedIds={savedIds}
                  onToggleSave={toggleSave}
                  onSelectListing={setSelectedListing}
                  onViewSection={handleViewSection}
                  showTotalWithTaxes={showTotalWithTaxes}
                />
              );
            })}
          </div>
        )}
      </main>

      <Footer
        currency={currency}
        language={language}
        onSelectDestination={(destName) => {
          setActivePillar('homes');
          setSearchState((prev) => ({ ...prev, where: destName }));
          setViewMode('results');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenLanguage={() => setActiveModal('language')}
        onOpenHost={() => setActiveModal('host')}
        onShowToast={showToast}
      />

      <MobileBottomNav
        activeView={showResultsView ? 'results' : 'explore'}
        wishlistCount={savedIds.length}
        tripsCount={trips.length}
        currentUser={currentUser}
        onExplore={resetToHome}
        onWishlists={() => setActiveModal('wishlists')}
        onTrips={() => setActiveModal('trips')}
        onAuth={() => {
          setAuthInitialMode('login');
          setActiveModal('auth');
        }}
      />

      {/* Listing Detail View */}
      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          currency={currency}
          isSaved={savedIds.includes(selectedListing.id)}
          onToggleSave={toggleSave}
          onClose={() => setSelectedListing(null)}
          onProceedToReserve={(draft) => {
            setSelectedListing(null);
            setBookingDraft(draft);
          }}
          onShare={(item) => showToast(`Link copied for ${item.title}`)}
          initialCheckIn={searchState.checkIn}
          initialCheckOut={searchState.checkOut}
          initialGuests={searchGuestsTotal || 2}
        />
      )}

      {/* Checkout / Confirm and Pay */}
      {bookingDraft && (
        <CheckoutModal
          bookingDraft={bookingDraft}
          currency={currency}
          onClose={() => setBookingDraft(null)}
          onConfirmBooking={(newTrip) => {
            setTrips((prev) => [newTrip, ...prev]);
            if (currentUser && getStoredToken()) {
              userApi.addTrip(newTrip).catch(() => {});
            }
          }}
        />
      )}

      {/* Utility Modals */}
      {activeModal === 'filters' && (
        <FiltersModal
          filters={filters}
          currency={currency}
          totalMatchesCount={filteredItems.length}
          onPreviewCount={(draft) => filterItems(pillarPool, draft).length}
          onApply={(nextFilters) => {
            setFilters(nextFilters);
            setActiveModal(null);
            setViewMode('results');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'auth' && (
        <AuthModal
          initialMode={authInitialMode}
          onClose={() => setActiveModal(null)}
          onAuthSuccess={(res) => {
            setCurrentUser(res.user);
            if (Array.isArray(res.wishlist)) setSavedIds(res.wishlist);
            if (Array.isArray(res.trips)) setTrips(res.trips);
            setActiveModal(null);
            showToast(`Welcome, ${res.user.name}`);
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
          onClose={() => setActiveModal(null)}
          onShowToast={showToast}
        />
      )}

      {(activeModal === 'wishlists' || activeModal === 'trips') && (
        <SavedTripsModal
          mode={activeModal}
          savedListings={savedListings}
          trips={trips}
          currency={currency}
          onSelectListing={setSelectedListing}
          onRemoveSaved={toggleSave}
          onClose={() => setActiveModal(null)}
        />
      )}

      {toast && (
        <div className="ab-toast" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
