import http from 'node:http';
import { config } from './config.js';
import { createDatabase } from './store/db.js';
import { handleAuthRoutes } from './routes/auth.js';
import { handleBookingRoutes } from './routes/bookings.js';
import { handleListingRoutes } from './routes/listings.js';
import { handleHostRoutes } from './routes/host.js';
import { handlePaymentRoutes } from './routes/payments.js';
import { handleSupportRoutes } from './routes/support.js';
import { handleUpdateRoutes } from './routes/updates.js';
import { handleUserRoutes } from './routes/user.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { applySecurityHeaders } from './middleware/security.js';
import { isRazorpayConfigured } from './utils/razorpay.js';
import { isStripeConfigured } from './utils/stripe.js';
import { applyCors, sendError, sendJson } from './utils/http.js';

export function createApp({
  dataFile,
  storageMode,
  mongoUri = config.mongoUri,
  mongoDbName = config.mongoDbName,
  rateLimitMaxAuth = config.rateLimitMaxAuth,
  paymentProvider = 'auto',
} = {}) {
  const resolvedMode =
    storageMode || (dataFile && dataFile !== config.dataFile ? 'json' : config.storageMode);
  const db = createDatabase({
    storageMode: resolvedMode,
    dataFile: dataFile || config.dataFile,
    mongoUri,
    mongoDbName,
  });
  const authRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: rateLimitMaxAuth,
  });
  const paymentRateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxPayments,
  });

  const server = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || '127.0.0.1';
      const url = new URL(req.url || '/', `http://${host}`);
      const { pathname } = url;

      applySecurityHeaders(req, res, pathname);
      applyCors(req, res, config.corsOrigin);
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'GET' && pathname === '/api/health') {
        let dbConnected = true;
        try {
          if (typeof db.ping === 'function') await db.ping();
        } catch {
          dbConnected = false;
        }
        return sendJson(res, dbConnected ? 200 : 503, {
          status: dbConnected ? 'ok' : 'degraded',
          ok: dbConnected,
          service: 'airbnb-india-backend',
          storageMode: db.storageMode,
          dbConnected,
          dbName: db.storageMode === 'mongodb' ? db.dbName : undefined,
          razorpayConfigured: paymentProvider !== 'simulator' && isRazorpayConfigured(),
          stripeConfigured: paymentProvider !== 'simulator' && isStripeConfigured(),
          timestamp: new Date().toISOString(),
        });
      }

      if (
        req.method === 'POST' &&
        (pathname === '/api/auth/login' ||
          pathname === '/api/auth/signup' ||
          pathname === '/api/auth/change-password')
      ) {
        const allowed = authRateLimiter(req, res, 'auth');
        if (!allowed) return;
      }

      if (
        req.method === 'POST' &&
        ((pathname.startsWith('/api/payments/') && pathname !== '/api/payments/webhook/stripe') ||
          pathname === '/api/user/trips')
      ) {
        const allowed = paymentRateLimiter(req, res, 'payments');
        if (!allowed) return;
      }

      if ((await handleAuthRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleBookingRoutes(req, res, url, db)) || res.writableEnded) return;
      if ((await handlePaymentRoutes(req, res, pathname, db, { paymentProvider })) || res.writableEnded) return;
      if ((await handleListingRoutes(req, res, url, db)) || res.writableEnded) return;
      if ((await handleHostRoutes(req, res, url, db)) || res.writableEnded) return;
      if ((await handleSupportRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleUpdateRoutes(req, res, pathname, db)) || res.writableEnded) return;
      if ((await handleUserRoutes(req, res, pathname, db)) || res.writableEnded) return;

      return sendError(res, 404, `Route not found: ${req.method} ${pathname}`);
    } catch (err) {
      return errorHandler(err, req, res);
    }
  });

  return { server, db };
}
