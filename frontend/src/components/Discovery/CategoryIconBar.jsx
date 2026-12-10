import { useEffect, useRef, useState } from 'react';
import {
  EXPERIENCE_CATEGORIES,
  HOME_CATEGORIES,
  SERVICE_CATEGORIES,
} from '../../data/listings';
import { ChevronLeftIcon, ChevronRightIcon, SlidersIcon } from '../icons/AirbnbIcons';
import { CategoryIcon } from '../icons/CategoryIcons';

export function CategoryIconBar({
  activePillar,
  activeCategory,
  onSelectCategory,
  activeFilterCount,
  onOpenFilters,
  showTotalWithTaxes,
  onToggleTaxes,
}) {
  const trackRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const categories =
    activePillar === 'experiences'
      ? EXPERIENCE_CATEGORIES
      : activePillar === 'services'
      ? SERVICE_CATEGORIES
      : HOME_CATEGORIES;

  function syncArrows() {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 6);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  }

  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = 0;
    const rafId = requestAnimationFrame(syncArrows);
    window.addEventListener('resize', syncArrows);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncArrows);
    };
  }, [activePillar]);

  function scrollCats(dir) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  }

  return (
    <div className="ab-cat-bar">
      <div className="ab-container ab-cat-bar-inner">
        <div
          className={`ab-cat-scroll-wrap ${canPrev ? 'has-prev' : ''} ${
            canNext ? 'has-next' : ''
          }`}
        >
          {canPrev && (
            <button
              type="button"
              className="ab-cat-scroll-btn is-left"
              aria-label="Scroll categories left"
              onClick={() => scrollCats(-1)}
            >
              <ChevronLeftIcon size={12} />
            </button>
          )}

          <div
            ref={trackRef}
            className={`ab-cat-icon-list no-scrollbar ${
              categories.length >= 6 ? 'is-spread' : ''
            }`}
            role="tablist"
            aria-label="Categories"
            onScroll={syncArrows}
          >
            {categories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`ab-cat-icon-tab ${active ? 'is-active' : ''}`}
                  onClick={() => onSelectCategory(cat.id)}
                >
                  <CategoryIcon id={cat.id} size={22} />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {canNext && (
            <button
              type="button"
              className="ab-cat-scroll-btn is-right"
              aria-label="Scroll categories right"
              onClick={() => scrollCats(1)}
            >
              <ChevronRightIcon size={12} />
            </button>
          )}
        </div>

        <div className="ab-cat-actions">
          {activePillar === 'homes' && (
            <button type="button" className="ab-filters-btn" onClick={onOpenFilters}>
              <SlidersIcon size={15} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="ab-filter-badge">{activeFilterCount}</span>
              )}
            </button>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={showTotalWithTaxes}
            className="ab-tax-toggle-btn"
            onClick={onToggleTaxes}
          >
            <span className="ab-tax-label">Display total after taxes</span>
            <span className={`ab-switch-track ${showTotalWithTaxes ? 'is-on' : ''}`}>
              <span className="ab-switch-thumb" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
