import { MinusIcon, PlusIcon } from '../icons/AirbnbIcons';

const GUEST_ROWS = [
  { key: 'adults', title: 'Adults', sub: 'Ages 13 or above', min: 0, max: 16 },
  { key: 'children', title: 'Children', sub: 'Ages 2–12', min: 0, max: 10 },
  { key: 'infants', title: 'Infants', sub: 'Under 2', min: 0, max: 5 },
  { key: 'pets', title: 'Pets', sub: 'Bringing a service animal?', min: 0, max: 4 },
];

export function GuestsPopover({ guests, onChange }) {
  function adjust(key, delta) {
    const row = GUEST_ROWS.find((r) => r.key === key);
    const nextVal = Math.max(row.min, Math.min(row.max, (guests[key] || 0) + delta));
    const updated = { ...guests, [key]: nextVal };
    // Ensure at least 1 adult when children/infants/pets are added
    if (key !== 'adults' && nextVal > 0 && updated.adults === 0) {
      updated.adults = 1;
    }
    onChange(updated);
  }

  return (
    <div className="ab-popover ab-guests-popover" role="region" aria-label="Select guests">
      {GUEST_ROWS.map((row, idx) => {
        const value = guests[row.key] || 0;
        const disableDec = value <= row.min;
        const disableInc = value >= row.max;
        return (
          <div
            key={row.key}
            className={`ab-guest-row ${idx === GUEST_ROWS.length - 1 ? 'is-last' : ''}`}
          >
            <div>
              <div className="ab-guest-title">{row.title}</div>
              <div className="ab-guest-sub">{row.sub}</div>
            </div>
            <div className="ab-stepper">
              <button
                type="button"
                className="ab-stepper-btn"
                disabled={disableDec}
                aria-label={`Decrease ${row.title}`}
                onClick={() => adjust(row.key, -1)}
              >
                <MinusIcon size={12} />
              </button>
              <span className="ab-stepper-val tabular-nums">{value}</span>
              <button
                type="button"
                className="ab-stepper-btn"
                disabled={disableInc}
                aria-label={`Increase ${row.title}`}
                onClick={() => adjust(row.key, 1)}
              >
                <PlusIcon size={12} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
