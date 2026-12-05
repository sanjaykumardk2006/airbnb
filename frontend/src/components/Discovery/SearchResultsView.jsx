import { useState } from 'react';
import { ListIcon, MapIcon } from '../icons/AirbnbIcons';
import { ListingCard } from './ListingCard';
import { InteractiveMap } from './InteractiveMap';

export function SearchResultsView({
  items,
  locationLabel,
  currency,
  savedIds,
  onToggleSave,
  onSelectListing,
  onClearSearch,
  showTotalWithTaxes,
}) {
  const [hoveredId, setHoveredId] = useState(null);
  const [mobileShowMap, setMobileShowMap] = useState(false);

  return (
    <div className="ab-results-layout">
      <div className={`ab-results-list-col ${mobileShowMap ? 'is-hidden-mobile' : ''}`}>
        <div className="ab-results-header">
          <div>
            <h1 className="ab-results-count">
              {items.length > 0
                ? `${items.length} ${items.length === 1 ? 'place' : 'places'} ${
                    locationLabel ? `in ${locationLabel}` : 'across India'
                  }`
                : `No exact matches${locationLabel ? ` in ${locationLabel}` : ''}`}
            </h1>
            <p className="ab-results-sub">
              Prices on airbnb.co.in are shown in {currency}.{' '}
              {showTotalWithTaxes ? 'Includes 12% GST.' : 'Excludes taxes and fees.'}
            </p>
          </div>
          <button type="button" className="ab-reset-link" onClick={onClearSearch}>
            Back to all sections
          </button>
        </div>

        {items.length === 0 ? (
          <div className="ab-empty-results">
            <h3>Try adjusting your search or filters</h3>
            <p>
              Remove some filters, widen your price range, or explore top-rated stays across Bengaluru,
              North Goa, Lonavala, and Manali.
            </p>
            <button type="button" className="ab-btn-outline" onClick={onClearSearch}>
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="ab-results-grid">
            {items.map((item) => (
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
          items={items}
          currency={currency}
          hoveredId={hoveredId}
          onHoverId={setHoveredId}
          savedIds={savedIds}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
          locationLabel={locationLabel}
        />
      </div>

      {/* Floating Show Map / Show List toggle for smaller viewports */}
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
