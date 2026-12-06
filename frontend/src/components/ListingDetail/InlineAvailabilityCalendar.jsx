import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/AirbnbIcons';
import { formatShortDate, isSameDay } from '../../utils/dates';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function addMonths(date, count) {
  return new Date(date.getFullYear(), date.getMonth() + count, 1);
}

export function InlineAvailabilityCalendar({
  city,
  checkIn,
  checkOut,
  nights,
  onChangeDates,
}) {
  const [baseMonth, setBaseMonth] = useState(new Date(2026, 11, 1));
  const today = new Date(2026, 11, 5);
  today.setHours(0, 0, 0, 0);

  function handleDayClick(day) {
    if (day < today) return;
    if (!checkIn || (checkIn && checkOut)) {
      onChangeDates(day, null);
    } else if (day <= checkIn) {
      onChangeDates(day, null);
    } else {
      onChangeDates(checkIn, day);
    }
  }

  function renderMonth(monthDate) {
    const y = monthDate.getFullYear();
    const m = monthDate.getMonth();
    const firstIdx = new Date(y, m, 1).getDay();
    const daysCount = new Date(y, m + 1, 0).getDate();
    const title = monthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const cells = [];
    for (let i = 0; i < firstIdx; i += 1) {
      cells.push(<div key={`e-${i}`} className="ab-cal-cell is-empty" />);
    }

    for (let d = 1; d <= daysCount; d += 1) {
      const dateObj = new Date(y, m, d);
      const isPast = dateObj < today;
      const isStart = isSameDay(dateObj, checkIn);
      const isEnd = isSameDay(dateObj, checkOut);
      const inRange =
        checkIn &&
        checkOut &&
        dateObj.getTime() > checkIn.getTime() &&
        dateObj.getTime() < checkOut.getTime();

      cells.push(
        <button
          key={d}
          type="button"
          disabled={isPast}
          className={[
            'ab-cal-day',
            isPast ? 'is-past' : '',
            isStart ? 'is-start' : '',
            isEnd ? 'is-end' : '',
            inRange ? 'is-in-range' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() => handleDayClick(dateObj)}
        >
          <span>{d}</span>
        </button>
      );
    }

    return (
      <div className="ab-cal-month" key={title}>
        <div className="ab-cal-month-title">{title}</div>
        <div className="ab-cal-weekdays">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="ab-cal-grid">{cells}</div>
      </div>
    );
  }

  return (
    <div className="ab-detail-section">
      <h3>
        {checkIn && checkOut
          ? `${nights} night${nights > 1 ? 's' : ''} in ${city}`
          : `Select check-in date`}
      </h3>
      <p className="ab-inline-cal-sub">
        {checkIn && checkOut
          ? `${formatShortDate(checkIn)} – ${formatShortDate(checkOut)}`
          : 'Add your travel dates for exact pricing'}
      </p>

      <div className="ab-inline-cal-wrap">
        <button
          type="button"
          className="ab-cal-nav ab-cal-prev"
          aria-label="Previous month"
          onClick={() => setBaseMonth(addMonths(baseMonth, -1))}
        >
          <ChevronLeftIcon size={14} />
        </button>
        <div className="ab-cal-months-grid">
          {[baseMonth, addMonths(baseMonth, 1)].map(renderMonth)}
        </div>
        <button
          type="button"
          className="ab-cal-nav ab-cal-next"
          aria-label="Next month"
          onClick={() => setBaseMonth(addMonths(baseMonth, 1))}
        >
          <ChevronRightIcon size={14} />
        </button>
      </div>

      {(checkIn || checkOut) && (
        <div className="ab-inline-cal-foot">
          <button
            type="button"
            className="ab-clear-all-link"
            onClick={() => onChangeDates(null, null)}
          >
            Clear dates
          </button>
        </div>
      )}
    </div>
  );
}
