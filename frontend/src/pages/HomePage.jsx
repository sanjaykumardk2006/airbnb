import { ListingSectionCarousel } from '../components/Discovery/ListingSectionCarousel';

export function HomePage({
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
          Show more places
        </button>
      </div>
    </div>
  );
}
