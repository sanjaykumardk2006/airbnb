import { ListingSectionCarousel } from '../components/Discovery/ListingSectionCarousel';

export function HomePage({
  activePillar = 'homes',
  sections,
  items,
  currency,
  savedIds,
  onToggleSave,
  onSelectListing,
  onViewSection,
  onExploreAll,
  showTotalWithTaxes,
  loading = false,
  error = '',
  onRetry,
}) {
  const ctaLabel =
    activePillar === 'services'
      ? 'Show more services'
      : activePillar === 'experiences'
      ? 'Show more experiences'
      : 'Show more places';

  return (
    <div className="ab-container ab-discovery-main">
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

      {loading && items.length === 0 ? (
        <div className="ab-skeleton-grid" aria-busy="true" aria-label="Loading listings">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="ab-skeleton-card">
              <div className="ab-skeleton-media" />
              <div className="ab-skeleton-line" />
              <div className="ab-skeleton-line is-short" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="ab-empty-results" style={{ margin: '32px 0' }}>
          <h3>No results found</h3>
          <p>We could not find any listings for this category right now.</p>
          {onRetry && (
            <button type="button" className="ab-btn-dark" onClick={onRetry}>
              Reload listings
            </button>
          )}
        </div>
      ) : (
        <>
          {loading && (
            <div className="ab-api-status-banner" role="status" aria-live="polite">
              <span>Syncing latest availability and prices from server…</span>
            </div>
          )}

          {sections.map((section) => {
            const sectionItems = items.filter((item) => item.sectionId === section.id);
            return (
              <ListingSectionCarousel
                key={section.id}
                section={section}
                items={sectionItems}
                currency={currency}
                savedIds={savedIds}
                onToggleSave={onToggleSave}
                onSelectListing={onSelectListing}
                onViewSection={onViewSection}
                showTotalWithTaxes={showTotalWithTaxes}
              />
            );
          })}

          <div className="ab-continue-exploring">
            <h3>Continue exploring across India</h3>
            <button type="button" className="ab-continue-btn" onClick={onExploreAll}>
              {ctaLabel}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
