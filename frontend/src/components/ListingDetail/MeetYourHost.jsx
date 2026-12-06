import { SmartImage } from '../common/SmartImage';
import { AmenityIcon, StarIcon } from '../icons/AirbnbIcons';

export function MeetYourHost({ listing, onMessageHost }) {
  const { host } = listing;

  return (
    <div className="ab-detail-section">
      <h3>Meet your host</h3>

      <div className="ab-meet-host-grid">
        <div className="ab-host-profile-card">
          <div className="ab-host-profile-left">
            <SmartImage src={host.avatar} alt={host.name} className="ab-host-profile-avatar" />
            <strong>{host.name}</strong>
            <span>{host.isSuperhost ? 'Superhost' : 'Host'}</span>
          </div>

          <div className="ab-host-profile-stats tabular-nums">
            <div className="ab-host-stat-item">
              <strong>{listing.reviewsCount}</strong>
              <span>Reviews</span>
            </div>
            <div className="ab-host-stat-divider" />
            <div className="ab-host-stat-item">
              <strong>
                {listing.rating.toFixed(2)} <StarIcon size={12} />
              </strong>
              <span>Rating</span>
            </div>
            <div className="ab-host-stat-divider" />
            <div className="ab-host-stat-item">
              <strong>{host.years}</strong>
              <span>Years hosting</span>
            </div>
          </div>
        </div>

        <div className="ab-host-bio-col">
          {host.isSuperhost && (
            <div className="ab-host-superhost-title">
              {host.name} is a Superhost
            </div>
          )}
          <p className="ab-host-bio-copy">{host.bio}</p>

          <div className="ab-host-details-list">
            <div>
              <strong>Host details</strong>
            </div>
            <div>Response rate: {host.responseRate || '100%'}</div>
            <div>Responds {host.responseTime || 'within an hour'}</div>
            {host.languages && <div>Speaks {host.languages.join(', ')}</div>}
          </div>

          <button
            type="button"
            className="ab-btn-dark"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => onMessageHost(listing)}
          >
            Message host
          </button>

          <div className="ab-host-safety-note">
            <AmenityIcon name="shield" size={20} />
            <span>
              To help protect your payment, always use Airbnb to send money and communicate with
              hosts.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
