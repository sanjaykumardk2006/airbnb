let razorpayScriptPromise = null;

export function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay || null));
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay SDK.')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(window.Razorpay || null);
    script.onerror = () => reject(new Error('Unable to load Razorpay Checkout SDK.'));
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}

export async function openRazorpayCheckout({
  key,
  orderId,
  amountPaise,
  currency = 'INR',
  name = 'Airbnb India',
  description = 'Stay Reservation',
  prefill = {},
  notes = {},
}) {
  const RazorpayCtor = await loadRazorpayScript();
  if (!RazorpayCtor) {
    throw new Error('Razorpay Checkout SDK is unavailable in this browser.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const rzp = new RazorpayCtor({
      key,
      order_id: orderId,
      amount: amountPaise,
      currency,
      name,
      description,
      prefill,
      notes,
      theme: { color: '#FF385C' },
      handler(response) {
        settled = true;
        resolve({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss() {
          if (!settled) {
            settled = true;
            reject(new Error('Razorpay payment window was closed before completion.'));
          }
        },
      },
    });

    rzp.on('payment.failed', (failure) => {
      if (!settled) {
        settled = true;
        const msg = failure?.error?.description || 'Razorpay payment authorization failed.';
        reject(new Error(msg));
      }
    });

    rzp.open();
  });
}
