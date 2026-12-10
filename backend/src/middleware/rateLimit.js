import { config } from '../config.js';
import { sendError } from '../utils/http.js';

export function createRateLimiter({
  windowMs = config.rateLimitWindowMs,
  maxRequests = config.rateLimitMaxAuth,
} = {}) {
  const hits = new Map();

  return function checkRateLimit(req, res, keyPrefix = 'global') {
    const ip = req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    const record = hits.get(key);
    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
      return true;
    }

    if (record.count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      sendError(res, 429, `Too many requests. Please retry after ${retryAfter}s.`);
      return false;
    }

    record.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - record.count)));
    return true;
  };
}
