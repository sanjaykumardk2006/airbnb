let stripeScriptPromise = null;
const instanceCache = new Map();

export function loadStripeScript() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Stripe) return Promise.resolve(window.Stripe);
  if (stripeScriptPromise) return stripeScriptPromise;

  stripeScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://js.stripe.com/v3/"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Stripe || null));
      existing.addEventListener('error', () => reject(new Error('Failed to load Stripe.js')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://js.stripe.com/v3/';
    script.async = true;
    script.onload = () => resolve(window.Stripe || null);
    script.onerror = () => reject(new Error('Unable to load Stripe Checkout SDK.'));
    document.head.appendChild(script);
  });

  return stripeScriptPromise;
}

export async function getStripeClient(publishableKey) {
  if (!publishableKey) return null;
  if (instanceCache.has(publishableKey)) return instanceCache.get(publishableKey);
  const StripeCtor = await loadStripeScript();
  if (!StripeCtor) return null;
  const instance = StripeCtor(publishableKey);
  instanceCache.set(publishableKey, instance);
  return instance;
}

export function isValidLuhn(digits) {
  if (!digits || digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}
