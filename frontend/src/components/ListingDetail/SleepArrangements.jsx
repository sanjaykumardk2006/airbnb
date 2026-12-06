import { AmenityIcon } from '../icons/AirbnbIcons';

export function SleepArrangements({ sleepRooms }) {
  if (!sleepRooms || sleepRooms.length === 0) return null;

  return (
    <div className="ab-detail-section">
      <h3>Where you&apos;ll sleep</h3>
      <div className="ab-sleep-grid">
        {sleepRooms.map((item) => (
          <div key={item.room} className="ab-sleep-card">
            <AmenityIcon name="bed" size={24} />
            <strong>{item.room}</strong>
            <span>{item.beds}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
