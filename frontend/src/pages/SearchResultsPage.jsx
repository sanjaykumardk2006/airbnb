import { useMemo, useState } from 'react';
import { formatMoney } from '../utils/currency';
import { CloseIcon, ListIcon, MapIcon } from '../components/icons/AirbnbIcons';
import { ListingCard } from '../components/Discovery/ListingCard';
import { InteractiveMap } from '../components/Discovery/InteractiveMap';

export function SearchResultsPage({
  items,
  locationLabel,
  activeCategory,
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

  const sortedItems = useMemo(() => {
    const copy = [...items];
    if (sortBy === 'price_asc') copy.sort((a, b) => a.pricePerNight - b.pricePerNight);
    else if (sortBy === 'price_desc') copy.sort((a, b) => b.pricePerNight - a.pricePerNight);
    else if (sortBy === 'rating') copy.sort((a, b) => b.rating - a.rating);
    return copy;
  }, [items, sortBy]);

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
  if (filters.instantBook) {
    chips.push({
      id: 'ib',
      label: 'Instant Book',
      onRemove: () => onPatchFilters({ instantBook: false }),
    });
  }
  if (filters.selfCheckIn) {
    chips.push({
      id: 'sci',
      label: 'Self check-in',
      onRemove: () => onPatchFilters({ selfCheckIn: false }),
    });
  }

  return (
    <div className="ab-results-layout">
      <div className={`ab-results-list-col ${mobileShowMap ? 'is-hidden-mobile' : ''}`}>
        <div className="ab-results-header">
          <div>
            <h1 className="ab-results-count">
              {sortedItems.length > 0
                ? `${sortedItems.length} ${sortedItems.length === 1 ? 'place' : 'places'} ${
                    locationLabel ? `in ${locationLabel}` : 'across India'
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

        {sortedItems.length === 0 ? (
          <div className="ab-empty-results">
            <h3>Try adjusting your search or filters</h3>
            <p>
              Remove some filters, widen your price range, or explore top-rated stays across
              Bengaluru, North Goa, Lonavala, and Manali.
            </p>
            <button type="button" className="ab-btn-outline" onClick={onClearAll}>
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="ab-results-grid">
            {sortedItems.map((item) => (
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
          items={sortedItems}
          currency={currency}
          hoveredId={hoveredId}
          onHoverId={setHoveredId}
          savedIds={savedIds}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
          locationLabel={locationLabel}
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
