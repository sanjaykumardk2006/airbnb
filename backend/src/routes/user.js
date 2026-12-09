import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';

export async function handleUserRoutes(req, res, pathname, db) {
  if (!pathname.startsWith('/api/user/')) return false;

  const user = await requireAuth(req, res, db);
  if (!user) return true;

  // Wishlist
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

  // Wishlist Collections
  if (req.method === 'GET' && pathname === '/api/user/collections') {
    const { collections } = await db.getUserResources(user.id);
    return sendJson(res, 200, { collections });
  }

  if (req.method === 'PUT' && pathname === '/api/user/collections') {
    const body = await readJsonBody(req);
    if (!Array.isArray(body.collections)) {
      return sendError(res, 400, 'collections must be an array.');
    }
    const collections = await db.setCollections(user.id, body.collections);
    return sendJson(res, 200, { collections });
  }

  // Trips
  if (req.method === 'GET' && pathname === '/api/user/trips') {
    const { trips } = await db.getUserResources(user.id);
    return sendJson(res, 200, { trips });
  }

  if (req.method === 'POST' && pathname === '/api/user/trips') {
    const body = await readJsonBody(req);
    if (!body || !body.listing || !body.listing.id) {
      return sendError(res, 400, 'Invalid booking payload.');
    }
    const result = await db.addTrip(user.id, body);
    return sendJson(res, 201, result);
  }

  const cancelMatch = pathname.match(/^\/api\/user\/trips\/([^/]+)\/cancel$/);
  if (req.method === 'PATCH' && cancelMatch) {
    const tripId = decodeURIComponent(cancelMatch[1]);
    const result = await db.cancelTrip(user.id, tripId);
    return sendJson(res, 200, result);
  }

  // Notifications
  if (req.method === 'GET' && pathname === '/api/user/notifications') {
    const { notifications } = await db.getUserResources(user.id);
    return sendJson(res, 200, { notifications });
  }

  if (req.method === 'POST' && pathname === '/api/user/notifications/read-all') {
    const notifications = await db.markAllNotificationsRead(user.id);
    return sendJson(res, 200, { notifications });
  }

  const readNotifMatch = pathname.match(/^\/api\/user\/notifications\/([^/]+)\/read$/);
  if (req.method === 'PATCH' && readNotifMatch) {
    const notifId = decodeURIComponent(readNotifMatch[1]);
    const notifications = await db.markNotificationRead(user.id, notifId);
    return sendJson(res, 200, { notifications });
  }

  const deleteNotifMatch = pathname.match(/^\/api\/user\/notifications\/([^/]+)$/);
  if (req.method === 'DELETE' && deleteNotifMatch) {
    const notifId = decodeURIComponent(deleteNotifMatch[1]);
    const notifications = await db.deleteNotification(user.id, notifId);
    return sendJson(res, 200, { notifications });
  }

  // Cost & Budget Management
  if (req.method === 'GET' && pathname === '/api/user/budget') {
    const { budget } = await db.getUserResources(user.id);
    return sendJson(res, 200, { budget });
  }

  if (req.method === 'PUT' && pathname === '/api/user/budget') {
    const body = await readJsonBody(req);
    const budget = await db.setBudget(user.id, body || {});
    return sendJson(res, 200, { budget });
  }

  // Host Messaging
  if (req.method === 'GET' && pathname === '/api/user/messages') {
    const { messages } = await db.getUserResources(user.id);
    return sendJson(res, 200, { messages });
  }

  if (req.method === 'POST' && pathname === '/api/user/messages') {
    const body = await readJsonBody(req);
    if (!body || !body.listing || !body.listing.id || !String(body.text || '').trim()) {
      return sendError(res, 400, 'listing and non-empty message text are required.');
    }
    const result = await db.addMessage(user.id, body.listing, String(body.text));
    return sendJson(res, 201, result);
  }

  return false;
}
