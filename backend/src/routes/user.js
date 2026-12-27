import crypto from 'node:crypto';
import express from 'express';
import { createAuthMiddleware } from '../middleware/auth.js';
import { readJsonBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';
import { buildGstReceipt, calculateBookingQuote } from '../utils/pricing.js';
import { validateDateRange, validateGstin, validateUpiId } from '../utils/validate.js';

export function createUserRouter(db) {
  const router = express.Router();
  const requireUser = createAuthMiddleware(db);

  router.use(requireUser);

  router.get('/wishlist', async (req, res) => {
    const { wishlist } = await db.getUserResources(req.user.id);
    return sendJson(res, 200, { wishlist });
  });

  router.put('/wishlist', async (req, res) => {
    const body = await readJsonBody(req);
    if (!Array.isArray(body.wishlist)) {
      return sendError(res, 400, 'wishlist must be an array of listing IDs.');
    }
    const wishlist = await db.setWishlist(req.user.id, body.wishlist);
    return sendJson(res, 200, { wishlist });
  });

  router.get('/collections', async (req, res) => {
    const { collections } = await db.getUserResources(req.user.id);
    return sendJson(res, 200, { collections });
  });

  router.put('/collections', async (req, res) => {
    const body = await readJsonBody(req);
    if (!Array.isArray(body.collections)) {
      return sendError(res, 400, 'collections must be an array.');
    }
    const collections = await db.setCollections(req.user.id, body.collections);
    return sendJson(res, 200, { collections });
  });

  router.get('/trips', async (req, res) => {
    const { trips } = await db.getUserResources(req.user.id);
    return sendJson(res, 200, { trips });
  });

  router.post('/trips', async (req, res) => {
    const body = await readJsonBody(req);
    const listingId = body?.listing?.id || body?.listingId;
    if (!listingId) {
      return sendError(res, 400, 'Invalid booking payload.');
    }

    const trustedListing = await db.getListingById(listingId);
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
    const result = await db.addTrip(req.user.id, tripPayload);
    return sendJson(res, 201, result);
  });

  router.get('/trips/:tripId/receipt', async (req, res) => {
    const tripId = safeDecodeParam(req.params.tripId);
    const trip = await db.getTripById(req.user.id, tripId);
    if (!trip) {
      return sendError(res, 404, 'Reservation not found.');
    }
    return sendJson(res, 200, { receipt: buildGstReceipt(trip, req.user) });
  });

  router.patch('/trips/:tripId/cancel', async (req, res) => {
    const tripId = safeDecodeParam(req.params.tripId);
    const result = await db.cancelTrip(req.user.id, tripId);
    return sendJson(res, 200, result);
  });

  router.get('/notifications', async (req, res) => {
    const { notifications } = await db.getUserResources(req.user.id);
    return sendJson(res, 200, { notifications });
  });

  router.post('/notifications/read-all', async (req, res) => {
    const notifications = await db.markAllNotificationsRead(req.user.id);
    return sendJson(res, 200, { notifications });
  });

  router.patch('/notifications/:notifId/read', async (req, res) => {
    const notifId = safeDecodeParam(req.params.notifId);
    const notifications = await db.markNotificationRead(req.user.id, notifId);
    return sendJson(res, 200, { notifications });
  });

  router.delete('/notifications/:notifId', async (req, res) => {
    const notifId = safeDecodeParam(req.params.notifId);
    const notifications = await db.deleteNotification(req.user.id, notifId);
    return sendJson(res, 200, { notifications });
  });

  router.get('/budget', async (req, res) => {
    const { budget } = await db.getUserResources(req.user.id);
    return sendJson(res, 200, { budget });
  });

  router.put('/budget', async (req, res) => {
    const body = await readJsonBody(req);
    if (body?.defaultGstin && !validateGstin(body.defaultGstin)) {
      return sendError(res, 400, 'Invalid 15-character GSTIN format.');
    }
    const budget = await db.setBudget(req.user.id, body || {});
    return sendJson(res, 200, { budget });
  });

  router.get('/preferences', async (req, res) => {
    const preferences = await db.getPreferences(req.user.id);
    return sendJson(res, 200, { preferences });
  });

  router.put('/preferences', async (req, res) => {
    const body = await readJsonBody(req);
    const preferences = await db.setPreferences(req.user.id, body || {});
    return sendJson(res, 200, { preferences });
  });

  router.get('/messages', async (req, res) => {
    const { messages } = await db.getUserResources(req.user.id);
    return sendJson(res, 200, { messages });
  });

  router.post('/messages', async (req, res) => {
    const body = await readJsonBody(req);
    if (!body || !body.listing || !body.listing.id || !String(body.text || '').trim()) {
      return sendError(res, 400, 'listing and non-empty message text are required.');
    }
    const result = await db.addMessage(req.user.id, body.listing, String(body.text));
    return sendJson(res, 201, result);
  });

  return router;
}
