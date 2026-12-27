import { useState } from 'react';
import { FOOTER_INSPIRATION_TABS } from '../../data/destinations';
import { FOOTER_COLUMNS } from '../../data/footer';
import { CURRENCIES } from '../../utils/currency';
import { GlobeIcon } from '../icons/AirbnbIcons';
import './Footer.css';

export function Footer({
  currency,
  language,
  inspirationTabs,
  onSelectDestination,
  onOpenLanguage,
  onOpenHost,
  onOpenHelp,
  onShowToast,
}) {
  const [activeTabId, setActiveTabId] = useState('popular');
  const [showAllPopular, setShowAllPopular] = useState(false);

  const tabsSource =
    Array.isArray(inspirationTabs) && inspirationTabs.length > 0
      ? inspirationTabs
      : FOOTER_INSPIRATION_TABS;

  const activeTab = tabsSource.find((t) => t.id === activeTabId) || tabsSource[0];

  const itemsToRender =
    activeTab.id === 'popular' && !showAllPopular ? activeTab.items.slice(0, 17) : activeTab.items;

  const currencyInfo = CURRENCIES[currency] || CURRENCIES.INR;
  const langLabel = language === 'hi-IN' ? 'हिन्दी (IN)' : 'English (IN)';

  return (
    <footer className="ab-footer">
      <div className="ab-container ab-footer-inspiration">
        <h2 className="ab-footer-h2">Inspiration for future getaways</h2>

        <div className="ab-footer-tabs no-scrollbar" role="tablist">
          {tabsSource.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTabId === tab.id}
              className={`ab-footer-tab ${activeTabId === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTabId(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ab-footer-dest-grid">
          {itemsToRender.map((item) => (
            <button
              key={`${activeTab.id}-${item.title}`}
              type="button"
              className="ab-footer-dest-item"
              onClick={() => onSelectDestination(item.title)}
            >
              <strong>{item.title}</strong>
              <span>{item.subtitle}</span>
            </button>
          ))}

          {activeTab.id === 'popular' && activeTab.items.length > 11 && (
            <button
              type="button"
              className="ab-footer-show-more"
              onClick={() => setShowAllPopular((p) => !p)}
            >
              <span>{showAllPopular ? 'Show less' : 'Show more'}</span>
              <span aria-hidden="true">{showAllPopular ? '▴' : '▾'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="ab-footer-links-band">
        <div className="ab-container ab-footer-columns">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading} className="ab-footer-col">
              <h3>{col.heading}</h3>
              <ul>
                {col.links.map((label) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => {
                        if (label.startsWith('Airbnb your')) {
                          onOpenHost();
                        } else if (label === 'Help Centre' || label === 'AirCover') {
                          onOpenHelp();
                        } else {
                          onShowToast(`${label} — Airbnb India resource`);
                        }
                      }}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="ab-footer-bottom">
        <div className="ab-container ab-footer-bottom-inner">
          <div className="ab-footer-legal">
            <span>© 2026 Airbnb, Inc.</span>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => onShowToast('Airbnb Privacy Policy')}>
              Privacy
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => onShowToast('Airbnb Terms of Service')}>
              Terms
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => onShowToast('Airbnb India Sitemap')}>
              Sitemap
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onShowToast('Airbnb Ireland UC / India Grievance Officer Details')}
            >
              Company details
            </button>
          </div>

          <div className="ab-footer-locale">
            <button type="button" className="ab-locale-btn" onClick={onOpenLanguage}>
              <GlobeIcon size={15} />
              <span>{langLabel}</span>
            </button>

            <button type="button" className="ab-locale-btn" onClick={onOpenLanguage}>
              <span>{currencyInfo.symbol.trim()}</span>
              <span>{currencyInfo.code}</span>
            </button>

            <div className="ab-footer-socials" aria-label="Social media">
              <button
                type="button"
                aria-label="Facebook"
                onClick={() => onShowToast('Airbnb India on Facebook')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="X"
                onClick={() => onShowToast('Airbnb India on X')}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Instagram"
                onClick={() => onShowToast('Airbnb India on Instagram')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
