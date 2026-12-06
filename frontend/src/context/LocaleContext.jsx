import { createContext, useContext, useEffect, useState } from 'react';
import { formatMoney } from '../utils/currency';

const LocaleContext = createContext(null);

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

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside LocaleProvider');
  return ctx;
}
