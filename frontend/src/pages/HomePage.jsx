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
}) {
  const ctaLabel =
    activePillar === 'services'
      ? 'Show more services'
      : activePillar === 'experiences'
      ? 'Show more experiences'
      : 'Show more places';

  return (
    <div className="ab-container ab-discovery-main">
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
    </div>
  );
}
