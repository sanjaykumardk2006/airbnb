import http from 'node:http';
import express from 'express';
import { config } from './config.js';
import { createDatabase } from './store/db.js';
import { createAuthRouter } from './routes/auth.js';
import { handleBookingRoutes } from './routes/bookings.js';
import { createListingsRouter } from './routes/listings.js';
import { createHostRouter } from './routes/host.js';
import { handlePaymentRoutes } from './routes/payments.js';
import { handleSupportRoutes } from './routes/support.js';
import { handleUpdateRoutes } from './routes/updates.js';
import { handleUserRoutes } from './routes/user.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { applySecurityHeaders } from './middleware/security.js';
import { applyCors, sendError, sendJson, stripUnsafeKeys } from './utils/http.js';
import { isRazorpayConfigured } from './utils/razorpay.js';
import { isStripeConfigured } from './utils/stripe.js';

function adaptUrlHandler(fn) {
  return async (req, res, next) => {
    const host = req.headers.host || '127.0.0.1';
    const url = new URL(req.originalUrl || '/', `http://${host}`);
    const handled = await fn(req, res, url);
    if (!handled && !res.writableEnded) {
      next();
    }
  };
}

function adaptPathHandler(fn) {
  return async (req, res, next) => {
    const host = req.headers.host || '127.0.0.1';
    const { pathname } = new URL(req.originalUrl || '/', `http://${host}`);
    const handled = await fn(req, res, pathname);
    if (!handled && !res.writableEnded) {
      next();
    }
  };
}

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

  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    const host = req.headers.host || '127.0.0.1';
    const { pathname } = new URL(req.originalUrl || '/', `http://${host}`);
    applySecurityHeaders(req, res, pathname);
    applyCors(req, res);
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = stripUnsafeKeys(req.body);
    }
    next();
  });

  app.get('/api/health', async (_req, res) => {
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
      framework: 'express',
      odm: db.storageMode === 'mongodb' ? 'mongoose' : db.storageMode,
      storageMode: db.storageMode,
      dbConnected,
      dbName: db.storageMode === 'mongodb' ? db.dbName : undefined,
      razorpayConfigured: paymentProvider !== 'simulator' && isRazorpayConfigured(),
      stripeConfigured: paymentProvider !== 'simulator' && isStripeConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post(['/api/auth/login', '/api/auth/signup', '/api/auth/change-password'], (req, res, next) => {
    if (!authRateLimiter(req, res, 'auth')) return;
    next();
  });

  app.post(
    ['/api/payments/intent', '/api/payments/confirm', '/api/payments/trips/:id/settle', '/api/user/trips'],
    (req, res, next) => {
      if (!paymentRateLimiter(req, res, 'payments')) return;
      next();
    }
  );

  // Express modular routers (Module 1)
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/host', createHostRouter(db));
  app.use(adaptUrlHandler((req, res, url) => handleBookingRoutes(req, res, url, db)));
  app.use('/api', createListingsRouter(db));
  app.use(adaptPathHandler((req, res, pathname) => handlePaymentRoutes(req, res, pathname, db, { paymentProvider })));
  app.use(adaptPathHandler((req, res, pathname) => handleSupportRoutes(req, res, pathname, db)));
  app.use(adaptPathHandler((req, res, pathname) => handleUpdateRoutes(req, res, pathname, db)));
  app.use(adaptPathHandler((req, res, pathname) => handleUserRoutes(req, res, pathname, db)));

  app.use((req, res) => sendError(res, 404, `Route not found: ${req.method} ${req.path}`));
  app.use(errorHandler);

  const server = http.createServer(app);
  return { server, app, db };
}
