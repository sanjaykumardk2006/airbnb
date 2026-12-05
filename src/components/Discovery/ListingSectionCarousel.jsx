import { useEffect, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/AirbnbIcons';
import { ListingCard } from './ListingCard';

export function ListingSectionCarousel({
  section,
  items,
  currency,
  savedIds,
  onToggleSave,
  onSelectListing,
  onViewSection,
  showTotalWithTaxes,
}) {
  const trackRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  function syncArrows() {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }

  useEffect(() => {
    syncArrows();
    window.addEventListener('resize', syncArrows);
    return () => window.removeEventListener('resize', syncArrows);
  }, [items.length]);

  function scrollByPage(dir) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.85, 320);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  }

  if (!items.length) return null;

  return (
    <section className="ab-carousel-section" aria-label={section.title}>
      <div className="ab-section-head">
        <button
          type="button"
          className="ab-section-title-btn"
          onClick={() => onViewSection(section)}
        >
          <h2>{section.title}</h2>
          <span className="ab-section-arrow-circle" aria-hidden="true">
            <ChevronRightIcon size={12} />
          </span>
        </button>

        <div className="ab-carousel-controls">
          <button
            type="button"
            className="ab-carousel-nav-btn"
            disabled={!canPrev}
            aria-label={`Previous ${section.title}`}
            onClick={() => scrollByPage(-1)}
          >
            <ChevronLeftIcon size={13} />
          </button>
          <button
            type="button"
            className="ab-carousel-nav-btn"
            disabled={!canNext}
            aria-label={`Next ${section.title}`}
            onClick={() => scrollByPage(1)}
          >
            <ChevronRightIcon size={13} />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="ab-carousel-track no-scrollbar"
        onScroll={syncArrows}
      >
        {items.map((item) => (
          <div key={item.id} className="ab-carousel-slide">
            <ListingCard
              item={item}
              currency={currency}
              isSaved={savedIds.includes(item.id)}
              onToggleSave={onToggleSave}
              onSelect={onSelectListing}
              variant="carousel"
              showTotalWithTaxes={showTotalWithTaxes}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
