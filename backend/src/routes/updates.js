import express from 'express';
import { createAuthMiddleware } from '../middleware/auth.js';
import { sendJson } from '../utils/http.js';

export function createUpdatesRouter(db) {
  const router = express.Router();
  const requireUser = createAuthMiddleware(db);

  router.get('/', requireUser, async (req, res) => {
    const snapshot = await db.getUpdatesSnapshot(req.user.id);
    return sendJson(res, 200, snapshot);
  });

  router.post('/sync', requireUser, async (req, res) => {
    const listings = await db.getListings();
    const result = await db.syncPriceDropUpdates(req.user.id, listings);
    return sendJson(res, 200, result);
  });

  return router;
}
