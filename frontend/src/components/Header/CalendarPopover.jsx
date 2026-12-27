import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/AirbnbIcons';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const FLEX_OPTIONS = ['Exact dates', '± 1 day', '± 2 days', '± 3 days', '± 7 days'];

function addMonths(date, count) {
  return new Date(date.getFullYear(), date.getMonth() + count, 1);
}

function isSameDay(a, b) {
  return (
    a &&
    b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isBetween(day, start, end) {
  if (!start || !end) return false;
  const t = day.getTime();
  return t > start.getTime() && t < end.getTime();
}

export function CalendarPopover({
  checkIn,
  checkOut,
  flexibility,
  onChangeDates,
  onChangeFlex,
}) {
  const [tab, setTab] = useState('dates'); // 'dates' | 'months' | 'flexible'
  const [today] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [baseMonth, setBaseMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [hoverDate, setHoverDate] = useState(null);
  const [selectedMonths, setSelectedMonths] = useState(() => {
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    return [nextMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })];
  });
  const [flexStayLength, setFlexStayLength] = useState('Weekend');
  today.setHours(0, 0, 0, 0);

  const monthsToShow = [baseMonth, addMonths(baseMonth, 1)];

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

  function renderMonthGrid(monthDate) {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const title = monthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const cells = [];
    for (let i = 0; i < firstDayIdx; i += 1) {
      cells.push(<div key={`empty-${i}`} className="ab-cal-cell is-empty" />);
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = new Date(year, month, d);
      const isPast = dateObj < today;
      const isStart = isSameDay(dateObj, checkIn);
      const isEnd = isSameDay(dateObj, checkOut);
      const previewEnd = checkIn && !checkOut && hoverDate && hoverDate > checkIn ? hoverDate : checkOut;
      const inRange = isBetween(dateObj, checkIn, previewEnd);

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
          onMouseEnter={() => setHoverDate(dateObj)}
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

  const upcomingMonths = Array.from({ length: 6 }, (_, i) => {
    const dt = addMonths(today, i);
    return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  });

  return (
    <div className="ab-popover ab-cal-popover" role="region" aria-label="Select dates">
      <div className="ab-cal-tabs-wrap">
        <div className="ab-cal-segmented">
          {[
            { id: 'dates', label: 'Dates' },
            { id: 'months', label: 'Months' },
            { id: 'flexible', label: 'Flexible' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? 'is-active' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'dates' && (
        <>
          <div className="ab-cal-months-row">
            <button
              type="button"
              className="ab-cal-nav ab-cal-prev"
              aria-label="Previous month"
              onClick={() => setBaseMonth(addMonths(baseMonth, -1))}
            >
              <ChevronLeftIcon size={14} />
            </button>
            <div className="ab-cal-months-grid">{monthsToShow.map(renderMonthGrid)}</div>
            <button
              type="button"
              className="ab-cal-nav ab-cal-next"
              aria-label="Next month"
              onClick={() => setBaseMonth(addMonths(baseMonth, 1))}
            >
              <ChevronRightIcon size={14} />
            </button>
          </div>
          <div className="ab-cal-flex-strip">
            {FLEX_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                className={`ab-flex-pill ${flexibility === opt ? 'is-selected' : ''}`}
                onClick={() => onChangeFlex(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </>
      )}

      {tab === 'months' && (
        <div className="ab-cal-alt-body">
          <div className="ab-cal-alt-title">When&apos;s your trip?</div>
          <div className="ab-cal-month-cards">
            {upcomingMonths.map((m) => {
              const active = selectedMonths.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  className={`ab-month-chip ${active ? 'is-selected' : ''}`}
                  onClick={() => {
                    setSelectedMonths((prev) =>
                      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                    );
                  }}
                >
                  <span className="ab-month-chip-title">{m.split(' ')[0]}</span>
                  <span className="ab-month-chip-year">{m.split(' ')[1]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'flexible' && (
        <div className="ab-cal-alt-body">
          <div className="ab-cal-alt-title">How long would you like to stay?</div>
          <div className="ab-cal-flex-strip" style={{ justifyContent: 'center', marginBottom: 20 }}>
            {['Weekend', 'Week', 'Month'].map((len) => (
              <button
                key={len}
                type="button"
                className={`ab-flex-pill ${flexStayLength === len ? 'is-selected' : ''}`}
                onClick={() => {
                  setFlexStayLength(len);
                  onChangeFlex(len);
                }}
              >
                {len}
              </button>
            ))}
          </div>
          <div className="ab-cal-alt-title" style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
            Go anytime in{' '}
            {selectedMonths.join(', ') ||
              today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </div>
        </div>
      )}
    </div>
  );
}
