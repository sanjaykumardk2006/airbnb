import http from 'node:http';
import { config } from './config.js';
import { JsonDatabase } from './store/db.js';
import { handleAuthRoutes } from './routes/auth.js';
import { handleBookingRoutes } from './routes/bookings.js';
import { handleListingRoutes } from './routes/listings.js';
import { handleHostRoutes } from './routes/host.js';
import { handlePaymentRoutes } from './routes/payments.js';
import { handleSupportRoutes } from './routes/support.js';
import { handleUpdateRoutes } from './routes/updates.js';
import { handleUserRoutes } from './routes/user.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { applySecurityHeaders } from './middleware/security.js';
import { applyCors, sendError, sendJson } from './utils/http.js';

export function createApp({
  dataFile = config.dataFile,
  storageMode = config.storageMode,
  rateLimitMaxAuth = config.rateLimitMaxAuth,
} = {}) {
  const db = new JsonDatabase(dataFile, { storageMode });
  const authRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: rateLimitMaxAuth,
  });

  const server = http.createServer(async (req, res) => {
    try {
      applySecurityHeaders(req, res);
      applyCors(req, res, config.corsOrigin);
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const host = req.headers.host || '127.0.0.1';
      const url = new URL(req.url || '/', `http://${host}`);
      const { pathname } = url;

      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          status: 'ok',
          ok: true,
          service: 'airbnb-india-backend',
          storageMode: db.storageMode,
          timestamp: new Date().toISOString(),
        });
      }

      if (
        req.method === 'POST' &&
        (pathname === '/api/auth/login' || pathname === '/api/auth/signup')
      ) {
        const allowed = authRateLimiter(req, res, 'auth');
        if (!allowed) return;
      }

      if ((await handleAuthRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleBookingRoutes(req, res, url, db)) || res.writableEnded) return;
      if ((await handlePaymentRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleListingRoutes(req, res, url, db)) || res.writableEnded) return;
      if ((await handleHostRoutes(req, res, url, db)) || res.writableEnded) return;
      if ((await handleSupportRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleUpdateRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleUserRoutes(req, res, pathname, db)) || res.writableEnded) return;

      return sendError(res, 404, `Route not found: ${req.method} ${pathname}`);
    } catch (err) {
      if (res.writableEnded) return;
      const status = err.statusCode || 500;
      return sendError(res, status, err.message || 'Internal server error');
    }
  });

  return { server, db };
}
