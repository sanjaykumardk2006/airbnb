export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const UPI_RE = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseOptionalNumber(raw, fieldName, { min = -Infinity, max = Infinity } = {}) {
  if (raw === undefined || raw === null || raw === '') {
    return { valid: true, value: null };
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) {
    return { valid: false, error: `Invalid ${fieldName} parameter.` };
  }
  return { valid: true, value: num };
}

export function validateEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim().toLowerCase());
}

export function validatePhone(phone) {
  if (typeof phone !== 'string') return false;
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function validateUpiId(upiId) {
  return typeof upiId === 'string' && UPI_RE.test(upiId.trim());
}

export function validateGstin(gstin) {
  if (!gstin) return true;
  return typeof gstin === 'string' && GSTIN_RE.test(gstin.trim().toUpperCase());
}

export function validateDateRange(checkIn, checkOut) {
  if (!checkIn || !checkOut) return { valid: true, nights: null };
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { valid: false, error: 'Invalid check-in or check-out date.' };
  }
  const nights = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (nights < 1 || nights > 90) {
    return { valid: false, error: 'Stay length must be between 1 and 90 nights.' };
  }
  return { valid: true, nights, startIso: start.toISOString(), endIso: end.toISOString() };
}
