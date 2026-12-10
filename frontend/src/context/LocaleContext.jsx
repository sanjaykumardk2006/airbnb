import { useEffect, useState } from 'react';
import { getStoredToken, userApi } from '../api/client';
import { formatMoney } from '../utils/currency';
import { LocaleContext } from './contextObjects';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function LocaleProvider({ children }) {
  const [currency, setCurrency] = useState(() => readJson('ab_currency', 'INR'));
  const [language, setLanguage] = useState(() => readJson('ab_language', 'en-IN'));
  const [showTotalWithTaxes, setShowTotalWithTaxes] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('ab_currency', JSON.stringify(currency));
      localStorage.setItem('ab_language', JSON.stringify(language));
    } catch {
      // Ignore quota errors
    }
    if (getStoredToken()) {
      userApi.savePreferences({ currency, language }).catch(() => {});
    }
  }, [currency, language]);

  const formatPrice = (amountInr) => formatMoney(amountInr, currency);

  return (
    <LocaleContext.Provider
      value={{
        currency,
        setCurrency,
        language,
        setLanguage,
        showTotalWithTaxes,
        setShowTotalWithTaxes,
        formatPrice,
      }}
    >
      {children}
    </LocaleContext.Provider>
  );
}
