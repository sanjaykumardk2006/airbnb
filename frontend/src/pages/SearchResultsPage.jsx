import { useEffect, useMemo, useState } from 'react';
import { mapApi } from '../api/client';
import { formatMoney } from '../utils/currency';
import { CloseIcon, ListIcon, MapIcon } from '../components/icons/AirbnbIcons';
import { ListingCard } from '../components/Discovery/ListingCard';
import { InteractiveMap } from '../components/Discovery/InteractiveMap';

export function SearchResultsPage({
  activePillar = 'homes',
  items,
  loading = false,
  error = '',
  onRetry,
  locationLabel,
  activeCategory,
  guests = 0,
  filters,
  currency,
  savedIds,
  onToggleSave,
  onSelectListing,
  onClearDestination,
  onClearCategory,
  onPatchFilters,
  onClearAll,
  showTotalWithTaxes,
}) {
  const [hoveredId, setHoveredId] = useState(null);
  const [mobileShowMap, setMobileShowMap] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [mapBounds, setMapBounds] = useState(null);
  const [serverMapState, setServerMapState] = useState(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState('');
  const [mapRetryNonce, setMapRetryNonce] = useState(0);

  useEffect(() => {
    if (!mapBounds) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setMapLoading(true);
      setMapError('');
      mapApi
        .searchBounds({
          pillar: activePillar,
          where: locationLabel && locationLabel !== activeCategory ? locationLabel : undefined,
          category: activeCategory && activeCategory !== 'all' ? activeCategory : undefined,
          guests: guests > 0 ? guests : undefined,
          minPrice: filters.minPrice > 1500 ? filters.minPrice : undefined,
          maxPrice: filters.maxPrice < 20000 ? filters.maxPrice : undefined,
          minBedrooms: filters.minBedrooms > 0 ? filters.minBedrooms : undefined,
          minBeds: filters.minBeds > 0 ? filters.minBeds : undefined,
          minBathrooms: filters.minBathrooms > 0 ? filters.minBathrooms : undefined,
          propertyType: filters.propertyType !== 'Any type' ? filters.propertyType : undefined,
          propertyKinds: filters.propertyKinds?.length ? filters.propertyKinds.join(',') : undefined,
          amenities: filters.amenities?.length ? filters.amenities.join(',') : undefined,
          accessibility: filters.accessibility?.length ? filters.accessibility.join(',') : undefined,
          hostLanguages: filters.hostLanguages?.length ? filters.hostLanguages.join(',') : undefined,
          instantBook: filters.instantBook ? 'true' : undefined,
          selfCheckIn: filters.selfCheckIn ? 'true' : undefined,
          allowsPets: filters.allowsPets ? 'true' : undefined,
          freeCancellation: filters.freeCancellation ? 'true' : undefined,
          guestFavourite: filters.guestFavouriteOnly ? 'true' : undefined,
          isLuxeOnly: filters.isLuxeOnly ? 'true' : undefined,
          sort: sortBy === 'relevance' ? undefined : sortBy,
          north: mapBounds.north,
          south: mapBounds.south,
          east: mapBounds.east,
          west: mapBounds.west,
        })
        .then((res) => {
          if (!cancelled && Array.isArray(res.listings)) {
            setServerMapState({
              bounds: mapBounds,
              listings: res.listings,
              summary: res.viewportSummary || null,
            });
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setMapError(err.message || 'Unable to load listings for this map area.');
          }
        })
        .finally(() => {
          if (!cancelled) setMapLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mapBounds, activePillar, locationLabel, activeCategory, guests, filters, sortBy, mapRetryNonce]);

  const activeServerMap = mapBounds && serverMapState?.bounds === mapBounds ? serverMapState : null;

  const visibleItems = useMemo(() => {
    const base = activeServerMap
      ? activeServerMap.listings
      : mapBounds
      ? items.filter((item) => {
          if (!item.coords) return true;
          const { lat, lng } = item.coords;
          return (
            lat <= mapBounds.north &&
            lat >= mapBounds.south &&
            lng >= mapBounds.west &&
            lng <= mapBounds.east
          );
        })
      : items;

    const copy = [...base];
    if (sortBy === 'price_asc') copy.sort((a, b) => a.pricePerNight - b.pricePerNight);
    else if (sortBy === 'price_desc') copy.sort((a, b) => b.pricePerNight - a.pricePerNight);
    else if (sortBy === 'rating') copy.sort((a, b) => b.rating - a.rating);
    return copy;
  }, [items, activeServerMap, sortBy, mapBounds]);

  const chips = [];
  if (locationLabel && locationLabel !== activeCategory) {
    chips.push({ id: 'where', label: locationLabel, onRemove: onClearDestination });
  }
  if (activeCategory && activeCategory !== 'all') {
    chips.push({ id: 'cat', label: activeCategory, onRemove: onClearCategory });
  }
  if (filters.propertyType !== 'Any type') {
    chips.push({
      id: 'ptype',
      label: filters.propertyType,
      onRemove: () => onPatchFilters({ propertyType: 'Any type' }),
    });
  }
  if (filters.minPrice > 1500 || filters.maxPrice < 20000) {
    chips.push({
      id: 'price',
      label: `${formatMoney(filters.minPrice, currency)} – ${formatMoney(filters.maxPrice, currency)}`,
      onRemove: () => onPatchFilters({ minPrice: 1500, maxPrice: 20000 }),
    });
  }
  if (filters.guestFavouriteOnly) {
    chips.push({
      id: 'gf',
      label: 'Guest favourite',
      onRemove: () => onPatchFilters({ guestFavouriteOnly: false }),
    });
  }
  if (filters.isLuxeOnly) {
    chips.push({
      id: 'luxe',
      label: 'Luxe',
      onRemove: () => onPatchFilters({ isLuxeOnly: false }),
    });
  }
  if (filters.instantBook) {
    chips.push({
      id: 'ib',
      label: 'Instant Book',
      onRemove: () => onPatchFilters({ instantBook: false }),
    });
  }
  if (filters.allowsPets) {
    chips.push({
      id: 'pets',
      label: 'Pets allowed',
      onRemove: () => onPatchFilters({ allowsPets: false }),
    });
  }
  if (filters.selfCheckIn) {
    chips.push({
      id: 'sci',
      label: 'Self check-in',
      onRemove: () => onPatchFilters({ selfCheckIn: false }),
    });
  }
  if (filters.freeCancellation) {
    chips.push({
      id: 'fc',
      label: 'Free cancellation',
      onRemove: () => onPatchFilters({ freeCancellation: false }),
    });
  }
  if (filters.minBedrooms > 0) {
    chips.push({
      id: 'bed',
      label: `${filters.minBedrooms}+ bedrooms`,
      onRemove: () => onPatchFilters({ minBedrooms: 0 }),
    });
  }
  if (filters.minBeds > 0) {
    chips.push({
      id: 'beds',
      label: `${filters.minBeds}+ beds`,
      onRemove: () => onPatchFilters({ minBeds: 0 }),
    });
  }
  if ((filters.minBathrooms || 0) > 0) {
    chips.push({
      id: 'bath',
      label: `${filters.minBathrooms}+ bathrooms`,
      onRemove: () => onPatchFilters({ minBathrooms: 0 }),
    });
  }
  if ((filters.propertyKinds || []).length > 0) {
    chips.push({
      id: 'pkinds',
      label: filters.propertyKinds.join(', '),
      onRemove: () => onPatchFilters({ propertyKinds: [] }),
    });
  }
  if ((filters.amenities || []).length > 0) {
    chips.push({
      id: 'amenities',
      label: `${filters.amenities.length} amenities`,
      onRemove: () => onPatchFilters({ amenities: [] }),
    });
  }
  if ((filters.accessibility || []).length > 0) {
    chips.push({
      id: 'access',
      label: `${filters.accessibility.length} accessibility`,
      onRemove: () => onPatchFilters({ accessibility: [] }),
    });
  }
  if ((filters.hostLanguages || []).length > 0) {
    chips.push({
      id: 'langs',
      label: filters.hostLanguages.join(', '),
      onRemove: () => onPatchFilters({ hostLanguages: [] }),
    });
  }
  if (mapBounds) {
    chips.push({
      id: 'bounds',
      label: 'Map area',
      onRemove: () => setMapBounds(null),
    });
  }

  return (
    <div className="ab-results-layout">
      <div className={`ab-results-list-col ${mobileShowMap ? 'is-hidden-mobile' : ''}`}>
        <div className="ab-results-header">
          <div>
            <h1 className="ab-results-count">
              {visibleItems.length > 0
                ? `${visibleItems.length} ${visibleItems.length === 1 ? 'place' : 'places'} ${
                    locationLabel ? `in ${locationLabel}` : 'within map area'
                  }`
                : `No exact matches${locationLabel ? ` in ${locationLabel}` : ''}`}
            </h1>
            <p className="ab-results-sub">
              Prices on airbnb.co.in are shown in {currency}.{' '}
              {showTotalWithTaxes ? 'Includes 12% GST.' : 'Excludes taxes and fees.'}
            </p>
          </div>

          <button type="button" className="ab-reset-link" onClick={onClearAll}>
            Back to all sections
          </button>
        </div>

        <div className="ab-results-toolbar">
          <div className="ab-active-chips">
            {chips.map((c) => (
              <button key={c.id} type="button" className="ab-active-chip" onClick={c.onRemove}>
                <span>{c.label}</span>
                <CloseIcon size={11} />
              </button>
            ))}
          </div>

          <select
            className="ab-sort-select"
            aria-label="Sort results"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="relevance">Sort: Recommended</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="rating">Top rated</option>
          </select>
        </div>

        {error && (
          <div className="ab-api-status-banner is-error" role="alert">
            <span>{error}</span>
            {onRetry && (
              <button type="button" className="ab-api-retry-btn" onClick={onRetry}>
                Retry
              </button>
            )}
          </div>
        )}

        {mapLoading && (
          <div className="ab-api-status-banner" role="status" aria-live="polite">
            <span>Updating map results…</span>
          </div>
        )}

        {mapError && (
          <div className="ab-api-status-banner is-error" role="alert">
            <span>{mapError}</span>
            <button
              type="button"
              className="ab-api-retry-btn"
              onClick={() => setMapRetryNonce((n) => n + 1)}
            >
              Retry
            </button>
          </div>
        )}

        {loading && visibleItems.length === 0 ? (
          <div className="ab-skeleton-grid" aria-busy="true" aria-label="Loading search results">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="ab-skeleton-card">
                <div className="ab-skeleton-media" />
                <div className="ab-skeleton-line" />
                <div className="ab-skeleton-line is-short" />
              </div>
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="ab-empty-results">
            <h3>No results</h3>
            <p>
              Zoom out on the map, clear the map area, or adjust your filters to see more stays.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              {mapBounds && (
                <button type="button" className="ab-btn-dark" onClick={() => setMapBounds(null)}>
                  Reset map area
                </button>
              )}
              <button type="button" className="ab-btn-outline" onClick={onClearAll}>
                Reset all filters
              </button>
            </div>
          </div>
        ) : (
          <div className="ab-results-grid">
            {visibleItems.map((item) => (
              <ListingCard
                key={item.id}
                item={item}
                currency={currency}
                isSaved={savedIds.includes(item.id)}
                onToggleSave={onToggleSave}
                onSelect={onSelectListing}
                onHover={setHoveredId}
                variant="grid"
                showTotalWithTaxes={showTotalWithTaxes}
              />
            ))}
          </div>
        )}
      </div>

      <div className={`ab-results-map-col ${mobileShowMap ? 'is-visible-mobile' : ''}`}>
        <InteractiveMap
          items={visibleItems}
          allPoolItems={items}
          currency={currency}
          hoveredId={hoveredId}
          onHoverId={setHoveredId}
          savedIds={savedIds}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
          locationLabel={locationLabel}
          onBoundsFilter={(b) => setMapBounds(b)}
          boundsActive={Boolean(mapBounds)}
          onClearBounds={() => setMapBounds(null)}
          viewportSummary={activeServerMap?.summary || null}
        />
      </div>

      <button
        type="button"
        className="ab-floating-map-toggle"
        onClick={() => setMobileShowMap((prev) => !prev)}
      >
        {mobileShowMap ? (
          <>
            <span>Show list</span>
            <ListIcon size={15} />
          </>
        ) : (
          <>
            <span>Show map</span>
            <MapIcon size={15} />
          </>
        )}
      </button>
    </div>
  );
}
