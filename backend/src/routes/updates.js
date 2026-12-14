import { ALL_LISTINGS } from '../data/catalog.js';
import { requireAuth } from '../middleware/auth.js';
import { sendJson } from '../utils/http.js';

export async function handleUpdateRoutes(req, res, pathname, db) {
  if (!pathname.startsWith('/api/user/updates')) return false;

  const user = await requireAuth(req, res, db);
  if (!user) return true;

  if (req.method === 'GET' && pathname === '/api/user/updates') {
    const snapshot = await db.getUpdatesSnapshot(user.id);
    return sendJson(res, 200, snapshot);
  }

  if (req.method === 'POST' && pathname === '/api/user/updates/sync') {
    const customListings = await db.getCustomListings();
    const result = await db.syncPriceDropUpdates(user.id, [...customListings, ...ALL_LISTINGS]);
    return sendJson(res, 200, result);
  }

  return false;
}
