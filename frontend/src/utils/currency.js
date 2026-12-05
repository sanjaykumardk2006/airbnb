export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', locale: 'en-IN', rateFromInr: 1, name: 'Indian rupee' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US', rateFromInr: 1 / 84.5, name: 'United States dollar' },
  EUR: { code: 'EUR', symbol: '€', locale: 'en-IE', rateFromInr: 1 / 90.2, name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', rateFromInr: 1 / 107.4, name: 'Pound sterling' },
  AED: { code: 'AED', symbol: 'AED ', locale: 'en-AE', rateFromInr: 1 / 23.0, name: 'United Arab Emirates dirham' },
};

export function formatMoney(amountInInr, currencyCode = 'INR') {
  const cfg = CURRENCIES[currencyCode] || CURRENCIES.INR;
  const converted = Math.round(amountInInr * cfg.rateFromInr);
  const formatted = new Intl.NumberFormat(cfg.locale, {
    maximumFractionDigits: 0,
  }).format(converted);
  return `${cfg.symbol}${formatted}`;
}
