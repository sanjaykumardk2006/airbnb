import { ModalShell } from '../common/ModalShell';
import { AmenityIcon } from '../icons/AirbnbIcons';

const AMENITY_GROUPS = [
  {
    heading: 'Internet and office',
    items: [
      { id: 'wifi', label: 'Fast Wi-Fi — 200+ Mbps' },
      { id: 'workspace', label: 'Dedicated workspace with ergonomic chair' },
    ],
  },
  {
    heading: 'Heating and cooling',
    items: [{ id: 'ac', label: 'Split air conditioning' }],
  },
  {
    heading: 'Kitchen and dining',
    items: [{ id: 'kitchen', label: 'Full kitchen, refrigerator, induction & cookware' }],
  },
  {
    heading: 'Bedroom and laundry',
    items: [
      { id: 'washer', label: 'Washing machine' },
      { id: 'dryer', label: 'Dryer / drying rack' },
      { id: 'hairdryer', label: 'Hair dryer' },
      { id: 'iron', label: 'Iron' },
    ],
  },
  {
    heading: 'Entertainment',
    items: [{ id: 'tv', label: '4K HDTV with Netflix & Prime Video' }],
  },
  {
    heading: 'Parking and facilities',
    items: [
      { id: 'pool', label: 'Swimming pool access' },
      { id: 'parking', label: 'Free gated parking on premises' },
      { id: 'pets', label: 'Pets allowed' },
    ],
  },
  {
    heading: 'Home safety',
    items: [
      { id: 'smoke_alarm', label: 'Smoke alarm' },
      { id: 'first_aid', label: 'First aid kit' },
    ],
  },
];

export function AmenitiesModal({ amenities = [], onClose }) {
  return (
    <ModalShell title="What this place offers" onClose={onClose} className="ab-filters-card">
      <div className="ab-modal-scroll">
        {AMENITY_GROUPS.map((group) => {
          const matching = group.items.filter((i) => amenities.includes(i.id));
          if (matching.length === 0) return null;
          return (
            <div key={group.heading} className="ab-amenity-modal-group">
              <h4>{group.heading}</h4>
              {matching.map((item) => (
                <div key={item.id} className="ab-amenity-modal-row">
                  <AmenityIcon name={item.id} size={22} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}
