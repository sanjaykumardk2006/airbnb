import { HOME_CATEGORIES } from '../../data/listings';
import { SlidersIcon } from '../icons/AirbnbIcons';

export function CategoryStrip({
  activeCategory,
  onSelectCategory,
  activeFilterCount,
  onOpenFilters,
  showTotalWithTaxes,
  onToggleTaxes,
}) {
  return (
    <div className="ab-cat-bar">
      <div className="ab-container ab-cat-bar-inner">
        <div className="ab-cat-pills no-scrollbar" role="tablist" aria-label="Property categories">
          {HOME_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`ab-cat-pill ${active ? 'is-active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="ab-cat-actions">
          <button type="button" className="ab-filters-btn" onClick={onOpenFilters}>
            <SlidersIcon size={15} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="ab-filter-badge">{activeFilterCount}</span>
            )}
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showTotalWithTaxes}
            className="ab-tax-toggle-btn"
            onClick={onToggleTaxes}
          >
            <span className="ab-tax-label">Include GST (12%)</span>
            <span className={`ab-switch-track ${showTotalWithTaxes ? 'is-on' : ''}`}>
              <span className="ab-switch-thumb" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
