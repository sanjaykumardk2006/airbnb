import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';

export async function handleUserRoutes(req, res, pathname, db) {
  if (!pathname.startsWith('/api/user/')) return false;

  const user = await requireAuth(req, res, db);
  if (!user) return true;

  if (req.method === 'GET' && pathname === '/api/user/wishlist') {
    const { wishlist } = await db.getUserResources(user.id);
    return sendJson(res, 200, { wishlist });
  }

  if (req.method === 'PUT' && pathname === '/api/user/wishlist') {
    const body = await readJsonBody(req);
    if (!Array.isArray(body.wishlist)) {
      return sendError(res, 400, 'wishlist must be an array of listing IDs.');
    }
    const wishlist = await db.setWishlist(user.id, body.wishlist);
    return sendJson(res, 200, { wishlist });
  }

  if (req.method === 'GET' && pathname === '/api/user/trips') {
    const { trips } = await db.getUserResources(user.id);
    return sendJson(res, 200, { trips });
  }

  if (req.method === 'POST' && pathname === '/api/user/trips') {
    const body = await readJsonBody(req);
    if (!body || !body.listing || !body.listing.id) {
      return sendError(res, 400, 'Invalid booking payload.');
    }
    const trips = await db.addTrip(user.id, {
      ...body,
      userId: user.id,
      createdAt: new Date().toISOString(),
    });
    return sendJson(res, 201, { trips });
  }

  return false;
}
