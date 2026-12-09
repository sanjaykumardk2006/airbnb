import http from 'node:http';
import { config } from './config.js';
import { JsonDatabase } from './store/db.js';
import { handleAuthRoutes } from './routes/auth.js';
import { handleListingRoutes } from './routes/listings.js';
import { handleHostRoutes } from './routes/host.js';
import { handleUserRoutes } from './routes/user.js';
import { applyCors, sendError, sendJson } from './utils/http.js';

export function createApp({ dataFile = config.dataFile } = {}) {
  const db = new JsonDatabase(dataFile);

  const server = http.createServer(async (req, res) => {
    applyCors(req, res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          status: 'ok',
          service: 'airbnb-india-backend',
          storage: 'json-in-memory',
          timestamp: new Date().toISOString(),
        });
      }

      const authHandled = await handleAuthRoutes(req, res, pathname, db);
      if (authHandled !== false) return;

      const listingsHandled = await handleListingRoutes(req, res, url, db);
      if (listingsHandled !== false) return;

      const hostHandled = await handleHostRoutes(req, res, url, db);
      if (hostHandled !== false) return;

      const userHandled = await handleUserRoutes(req, res, pathname, db);
      if (userHandled !== false) return;

      return sendError(res, 404, `Route not found: ${req.method} ${pathname}`);
    } catch (err) {
      const status = err.statusCode || 500;
      const message = status >= 500 ? 'Internal server error' : err.message;
      if (status >= 500) {
        console.error('[backend error]', err);
      }
      return sendError(res, status, message);
    }
  });

  return { server, db };
}
