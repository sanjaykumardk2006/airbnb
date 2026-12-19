import crypto from 'node:crypto';
import { ALL_LISTINGS } from '../data/catalog.js';
import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';
import { buildGstReceipt, calculateBookingQuote } from '../utils/pricing.js';
import { validateDateRange, validateGstin, validateUpiId } from '../utils/validate.js';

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
    const listingId = body?.listing?.id || body?.listingId;
    if (!listingId) {
      return sendError(res, 400, 'Invalid booking payload.');
    }

    const customListings = await db.getCustomListings();
    const trustedListing = [...customListings, ...ALL_LISTINGS].find((x) => x.id === listingId);
    if (!trustedListing) {
      return sendError(res, 404, 'Listing not found.');
    }

    if (body.paymentMethod === 'upi' && body.upiId && !validateUpiId(body.upiId)) {
      return sendError(res, 400, 'Invalid UPI ID format (expected e.g. name@okaxis).');
    }
    if (body.gstin && !validateGstin(body.gstin)) {
      return sendError(res, 400, 'Invalid 15-character GSTIN format.');
    }
    if (body.checkIn && body.checkOut) {
      const dateCheck = validateDateRange(body.checkIn, body.checkOut);
      if (!dateCheck.valid) return sendError(res, 400, dateCheck.error);
      const avail = await db.checkListingAvailability(trustedListing.id, body.checkIn, body.checkOut);
      if (!avail.available) {
        return sendError(res, 409, 'Selected dates are already booked for this stay.');
      }
    }

    const nights = Number(body.nights || trustedListing.nights || 2);
    const quote = calculateBookingQuote(trustedListing, {
      nights,
      guests: Number(body.guests || 2),
      paySchedule: body.paySchedule === 'split' || body.paySchedule === 'part' ? 'split' : 'full',
    });

    const tripPayload = {
      id: typeof body.id === 'string' ? body.id.slice(0, 48) : `trp_${crypto.randomUUID().slice(0, 8)}`,
      confirmationCode:
        typeof body.confirmationCode === 'string'
          ? body.confirmationCode.slice(0, 24)
          : `ABIN${Math.floor(1000 + Math.random() * 9000)}`,
      listing: trustedListing,
      checkIn: body.checkIn || undefined,
      checkOut: body.checkOut || undefined,
      checkInLabel: body.checkInLabel || undefined,
      checkOutLabel: body.checkOutLabel || undefined,
      guests: quote.guests,
      nights: quote.nights,
      payMethod: body.payMethod || body.paymentMethod || 'upi',
      paymentMethod: body.paymentMethod || body.payMethod || 'upi',
      paySchedule: body.paySchedule === 'split' || body.paySchedule === 'part' ? 'split' : 'full',
      gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
      gstNumber: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
      totalInr: quote.totalInr,
      paidNowInr: quote.dueNowInr,
      remainingBalanceInr: quote.balanceLaterInr,
      paymentStatus: quote.balanceLaterInr > 0 ? 'partially_paid' : 'paid',
      pricing: quote,
      bookedAt: body.bookedAt || new Date().toISOString(),
    };
    const result = await db.addTrip(user.id, tripPayload);
    return sendJson(res, 201, result);
  }

  const receiptMatch = pathname.match(/^\/api\/user\/trips\/([^/]+)\/receipt$/);
  if (req.method === 'GET' && receiptMatch) {
    const tripId = safeDecodeParam(receiptMatch[1]);
    const trip = await db.getTripById(user.id, tripId);
    if (!trip) {
      return sendError(res, 404, 'Reservation not found.');
    }
    return sendJson(res, 200, { receipt: buildGstReceipt(trip, user) });
  }

  const cancelMatch = pathname.match(/^\/api\/user\/trips\/([^/]+)\/cancel$/);
  if (req.method === 'PATCH' && cancelMatch) {
    const tripId = safeDecodeParam(cancelMatch[1]);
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
    const notifId = safeDecodeParam(readNotifMatch[1]);
    const notifications = await db.markNotificationRead(user.id, notifId);
    return sendJson(res, 200, { notifications });
  }

  const deleteNotifMatch = pathname.match(/^\/api\/user\/notifications\/([^/]+)$/);
  if (req.method === 'DELETE' && deleteNotifMatch) {
    const notifId = safeDecodeParam(deleteNotifMatch[1]);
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
    if (body?.defaultGstin && !validateGstin(body.defaultGstin)) {
      return sendError(res, 400, 'Invalid 15-character GSTIN format.');
    }
    const budget = await db.setBudget(user.id, body || {});
    return sendJson(res, 200, { budget });
  }

  // Account Preferences (Currency & Language)
  if (req.method === 'GET' && pathname === '/api/user/preferences') {
    const preferences = await db.getPreferences(user.id);
    return sendJson(res, 200, { preferences });
  }

  if (req.method === 'PUT' && pathname === '/api/user/preferences') {
    const body = await readJsonBody(req);
    const preferences = await db.setPreferences(user.id, body || {});
    return sendJson(res, 200, { preferences });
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
