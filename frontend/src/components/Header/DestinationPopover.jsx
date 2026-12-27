import { SUGGESTED_DESTINATIONS } from '../../data/destinations';
import { DestinationBadgeIcon } from '../icons/AirbnbIcons';

export function DestinationPopover({ destinations, searchText, onSelect }) {
  const source =
    Array.isArray(destinations) && destinations.length > 0 ? destinations : SUGGESTED_DESTINATIONS;
  const normalized = searchText.trim().toLowerCase();
  const filtered = normalized
    ? source.filter(
        (d) =>
          d.name.toLowerCase().includes(normalized) ||
          d.subtitle.toLowerCase().includes(normalized)
      )
    : source;

  return (
    <div className="ab-popover ab-dest-popover" role="region" aria-label="Suggested destinations">
      <div className="ab-popover-heading">Suggested destinations</div>
      <div className="ab-dest-list">
        {filtered.length > 0 ? (
          filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              className="ab-dest-row"
              onClick={() => onSelect(item)}
            >
              <DestinationBadgeIcon kind={item.icon} />
              <div className="ab-dest-meta">
                <div className="ab-dest-name">{item.name}</div>
                <div className="ab-dest-sub">{item.subtitle}</div>
              </div>
            </button>
          ))
        ) : (
          <button
            type="button"
            className="ab-dest-row"
            onClick={() =>
              onSelect({
                id: 'custom',
                name: searchText.trim(),
                query: searchText.trim(),
              })
            }
          >
            <DestinationBadgeIcon kind="nearby" />
            <div className="ab-dest-meta">
              <div className="ab-dest-name">Search “{searchText.trim()}”</div>
              <div className="ab-dest-sub">Explore available homes &amp; stays</div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
