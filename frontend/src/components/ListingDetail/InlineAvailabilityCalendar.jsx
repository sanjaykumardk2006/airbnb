import { useMemo, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/AirbnbIcons';
import { formatShortDate, isSameDay } from '../../utils/dates';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function addMonths(date, count) {
  return new Date(date.getFullYear(), date.getMonth() + count, 1);
}

function parseLocalYmd(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function InlineAvailabilityCalendar({
  city,
  checkIn,
  checkOut,
  nights,
  bookedRanges = [],
  onChangeDates,
}) {
  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);

  const [baseMonth, setBaseMonth] = useState(() => {
    const anchor = checkIn instanceof Date && !Number.isNaN(checkIn.getTime()) ? checkIn : today;
    return new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  });

  const parsedBookedRanges = useMemo(() => {
    return (Array.isArray(bookedRanges) ? bookedRanges : [])
      .map((r) => ({
        start: parseLocalYmd(r?.checkIn),
        end: parseLocalYmd(r?.checkOut),
      }))
      .filter((r) => r.start && r.end && r.end > r.start);
  }, [bookedRanges]);

  function isDayBooked(day) {
    const t = day.getTime();
    return parsedBookedRanges.some((r) => t >= r.start.getTime() && t < r.end.getTime());
  }

  function doesRangeOverlapBooked(startDay, endDay) {
    const startT = startDay.getTime();
    const endT = endDay.getTime();
    return parsedBookedRanges.some(
      (r) => startT < r.end.getTime() && r.start.getTime() < endT
    );
  }

  function handleDayClick(day) {
    if (day < today || isDayBooked(day)) return;
    if (!checkIn || (checkIn && checkOut)) {
      onChangeDates(day, null);
    } else if (day <= checkIn) {
      onChangeDates(day, null);
    } else if (doesRangeOverlapBooked(checkIn, day)) {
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
      const isBooked = !isPast && isDayBooked(dateObj);
      const isDisabled = isPast || isBooked;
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
          disabled={isDisabled}
          title={isBooked ? 'Already booked' : undefined}
          aria-label={
            isBooked
              ? `${formatShortDate(dateObj)} - unavailable, already booked`
              : formatShortDate(dateObj)
          }
          className={[
            'ab-cal-day',
            isPast ? 'is-past' : '',
            isBooked ? 'is-booked' : '',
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
