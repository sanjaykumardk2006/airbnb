import crypto from 'node:crypto';
import { config } from '../config.js';

export function isStripeConfigured(secretKey = config.stripeSecretKey) {
  return Boolean(secretKey && !secretKey.includes('replace_me'));
}

export async function createStripePaymentIntent({
  amountInr,
  currency = 'inr',
  idempotencyKey,
  metadata = {},
  secretKey = config.stripeSecretKey,
}) {
  const amountPaise = Math.max(5000, Math.round(Number(amountInr) * 100));

  if (!isStripeConfigured(secretKey)) {
    const simId = `pi_sim_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
    const secretPart = crypto.randomBytes(16).toString('hex');
    return {
      provider: 'simulator',
      providerIntentId: simId,
      clientSecret: `${simId}_secret_${secretPart}`,
      status: 'requires_confirmation',
      amountSmallestUnit: amountPaise,
      currency: currency.toLowerCase(),
    };
  }

  const form = new URLSearchParams();
  form.set('amount', String(amountPaise));
  form.set('currency', currency.toLowerCase());
  form.set('automatic_payment_methods[enabled]', 'true');
  for (const [k, v] of Object.entries(metadata)) {
    if (v !== undefined && v !== null) {
      form.set(`metadata[${k}]`, String(v).slice(0, 200));
    }
  }

  const headers = {
    Authorization: `Bearer ${secretKey}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = String(idempotencyKey).slice(0, 128);
  }

  const response = await fetch('https://api.stripe.com/v1/payment_intents', {
    method: 'POST',
    headers,
    body: form.toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) {
    const err = new Error(data.error?.message || 'Unable to initialize Stripe payment.');
    err.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw err;
  }

  return {
    provider: 'stripe',
    providerIntentId: data.id,
    clientSecret: data.client_secret,
    status: data.status,
    amountSmallestUnit: data.amount,
    currency: data.currency,
  };
}

export async function retrieveStripePaymentIntent(providerIntentId, secretKey = config.stripeSecretKey) {
  if (!isStripeConfigured(secretKey) || String(providerIntentId || '').startsWith('pi_sim_')) {
    return { id: providerIntentId, status: 'succeeded', provider: 'simulator' };
  }

  const response = await fetch(
    `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(providerIntentId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${secretKey}` },
    }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error?.message || 'Unable to verify Stripe payment status.');
    err.statusCode = 502;
    throw err;
  }
  return data;
}

export function verifyStripeWebhookSignature(
  rawBody,
  signatureHeader,
  webhookSecret = config.stripeWebhookSecret,
  toleranceSeconds = 300
) {
  if (!webhookSecret) {
    return { valid: false, error: 'Stripe webhook secret is not configured.' };
  }
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return { valid: false, error: 'Missing Stripe-Signature header.' };
  }

  const parts = signatureHeader.split(',').map((s) => s.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const signatures = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));

  if (!timestampPart || signatures.length === 0) {
    return { valid: false, error: 'Malformed Stripe-Signature header.' };
  }

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp)) {
    return { valid: false, error: 'Invalid webhook timestamp.' };
  }

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > toleranceSeconds) {
    return { valid: false, error: 'Webhook timestamp outside replay tolerance window.' };
  }

  const payload = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${payload}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSig, 'hex');
  const match = signatures.some((sig) => {
    try {
      const actualBuf = Buffer.from(sig, 'hex');
      return actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);
    } catch {
      return false;
    }
  });

  if (!match) {
    return { valid: false, error: 'Invalid Stripe webhook signature.' };
  }

  try {
    return { valid: true, event: JSON.parse(payload) };
  } catch {
    return { valid: false, error: 'Invalid webhook JSON payload.' };
  }
}
