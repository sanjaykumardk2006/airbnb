import crypto from 'node:crypto';

export function applySecurityHeaders(req, res) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID().slice(0, 12);
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  return requestId;
}
