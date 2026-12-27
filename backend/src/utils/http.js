import { config } from '../config.js';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function stripUnsafeKeys(value) {
  if (Array.isArray(value)) return value.map(stripUnsafeKeys);
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      clean[k] = stripUnsafeKeys(v);
    }
    return clean;
  }
  return value;
}

export function safeDecodeParam(raw) {
  try {
    return decodeURIComponent(String(raw || ''));
  } catch {
    const err = new Error('Malformed URL parameter.');
    err.statusCode = 400;
    throw err;
  }
}

export function applyCors(req, res) {
  const allowedList = config.corsOrigin
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const reqOrigin = (req.headers.origin || '').replace(/\/+$/, '');
  let allowOrigin = '*';
  if (!allowedList.includes('*')) {
    allowOrigin = reqOrigin && allowedList.includes(reqOrigin) ? reqOrigin : allowedList[0] || '';
  } else if (reqOrigin) {
    allowOrigin = reqOrigin;
  }
  if (allowOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Idempotency-Key, Stripe-Signature, X-Razorpay-Signature'
  );
  res.setHeader('Access-Control-Max-Age', '86400');
}

export function sendJson(res, statusCode, data) {
  res.status(statusCode).json(data);
  return true;
}

export function sendError(res, statusCode, message, details = null) {
  const payload = {
    ok: false,
    statusCode,
    error: message,
    ...(details ? { details } : {}),
  };
  return sendJson(res, statusCode, payload);
}

export async function readRawBody(req, maxBytes = 1024 * 256) {
  if (Buffer.isBuffer(req.rawBody)) {
    return req.rawBody;
  }
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (req.body && typeof req.body === 'object') {
    return Buffer.from(JSON.stringify(req.body), 'utf8');
  }

  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      const err = new Error('Payload too large');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

export async function readJsonBody(req, maxBytes = 1024 * 64) {
  if (req.body !== undefined) {
    return stripUnsafeKeys(req.body && typeof req.body === 'object' ? req.body : {});
  }
  const buf = await readRawBody(req, maxBytes);
  if (buf.length === 0) return {};
  const raw = buf.toString('utf8').trim();
  if (!raw) return {};

  try {
    return stripUnsafeKeys(JSON.parse(raw));
  } catch {
    const err = new Error('Invalid JSON body');
    err.statusCode = 400;
    throw err;
  }
}
