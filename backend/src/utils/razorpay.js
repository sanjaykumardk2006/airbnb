import crypto from 'node:crypto';
import { config } from '../config.js';

const PLACEHOLDER_VALUES = new Set([
  '',
  'replace_me',
  'rzp_test_replace_me',
  'rzp_test_1234567890',
  'your_razorpay_secret_key',
]);

export function isRazorpayConfigured(
  keyId = config.razorpayKeyId,
  keySecret = config.razorpayKeySecret
) {
  const id = String(keyId || '').trim();
  const secret = String(keySecret || '').trim();
  if (!id || !secret) return false;
  if (PLACEHOLDER_VALUES.has(id) || PLACEHOLDER_VALUES.has(secret)) return false;
  if (id.includes('replace_me') || secret.includes('replace_me')) return false;
  return id.startsWith('rzp_');
}

export async function createRazorpayOrder({
  amountInr,
  currency = 'INR',
  receipt = '',
  notes = {},
  keyId = config.razorpayKeyId,
  keySecret = config.razorpayKeySecret,
}) {
  const amountPaise = Math.max(100, Math.round(Number(amountInr) * 100));
  const authToken = Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: String(currency || 'INR').toUpperCase(),
      receipt: String(receipt || `rcpt_${Date.now()}`).slice(0, 40),
      payment_capture: 1,
      notes,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) {
    const err = new Error(
      data?.error?.description || data?.error?.reason || 'Unable to initialize Razorpay order.'
    );
    err.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw err;
  }

  return {
    provider: 'razorpay',
    orderId: data.id,
    amountPaise: data.amount,
    currency: data.currency,
    keyId,
  };
}

export async function fetchRazorpayPayment(
  paymentId,
  { keyId = config.razorpayKeyId, keySecret = config.razorpayKeySecret } = {}
) {
  const authToken = Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64');
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Basic ${authToken}` },
    }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) {
    const err = new Error(
      data?.error?.description || 'Unable to verify Razorpay payment details from server.'
    );
    err.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw err;
  }
  return data;
}

export function extractRazorpayMethodDetails(rzpPayment) {
  const method = String(rzpPayment?.method || 'upi').toLowerCase();
  if (method === 'upi') {
    const vpa = rzpPayment?.vpa ? String(rzpPayment.vpa).trim() : '';
    return {
      method: 'upi',
      methodDetail: vpa ? `UPI (${vpa})` : 'Razorpay UPI',
    };
  }
  if (method === 'card') {
    const network = rzpPayment?.card?.network || 'Card';
    const last4 = rzpPayment?.card?.last4 || '••••';
    return {
      method: 'card',
      methodDetail: `${network} •••• ${last4}`,
    };
  }
  if (method === 'netbanking') {
    const bank = rzpPayment?.bank || 'Indian Bank';
    return {
      method: 'netbanking',
      methodDetail: `NetBanking (${bank})`,
    };
  }
  if (method === 'wallet') {
    const wallet = rzpPayment?.wallet || 'Wallet';
    return {
      method: 'wallet',
      methodDetail: `Wallet (${wallet})`,
    };
  }
  return {
    method,
    methodDetail: `Razorpay (${method.toUpperCase()})`,
  };
}

export function verifyRazorpayPaymentSignature({
  orderId,
  paymentId,
  signature,
  keySecret = config.razorpayKeySecret,
}) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(String(signature).trim(), 'hex');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyRazorpayWebhookSignature(rawBody, signatureHeader, webhookSecret) {
  if (!webhookSecret || !signatureHeader) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
  const expected = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(String(signatureHeader).trim(), 'hex');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
