import express from 'express';
import { readJsonBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';
import { calculateBookingQuote } from '../utils/pricing.js';
import { validateDateRange } from '../utils/validate.js';

export function createBookingsRouter(db) {
  const router = express.Router();

  router.get('/listings/:id/availability', async (req, res) => {
    const listingId = safeDecodeParam(req.params.id);
    const checkIn = String(req.query.checkIn || '');
    const checkOut = String(req.query.checkOut || '');
    if (checkIn && checkOut) {
      const rangeCheck = validateDateRange(checkIn, checkOut);
      if (!rangeCheck.valid) return sendError(res, 400, rangeCheck.error);
    }
    const availability = await db.checkListingAvailability(listingId, checkIn, checkOut);
    return sendJson(res, 200, { listingId, ...availability });
  });

  router.post('/bookings/quote', async (req, res) => {
    const body = await readJsonBody(req);
    const listingId = body.listingId || body.listing?.id;
    if (!listingId) {
      return sendError(res, 400, 'listingId is required to compute a booking quote.');
    }

    const listing = (await db.getListingById(listingId)) || body.listing;
    if (!listing || !listing.pricePerNight) {
      return sendError(res, 404, 'Listing not found.');
    }

    let nights = Number(body.nights || listing.nights || 2);
    if (body.checkIn && body.checkOut) {
      const rangeCheck = validateDateRange(body.checkIn, body.checkOut);
      if (!rangeCheck.valid) return sendError(res, 400, rangeCheck.error);
      if (rangeCheck.nights > 0) nights = rangeCheck.nights;
    }

    const availability = await db.checkListingAvailability(
      listing.id,
      body.checkIn || '',
      body.checkOut || ''
    );

    const quote = calculateBookingQuote(listing, {
      nights,
      guests: Number(body.guests || 2),
      paySchedule: body.paySchedule === 'split' ? 'split' : 'full',
    });

    return sendJson(res, 200, {
      listingId: listing.id,
      quote,
      availability,
    });
  });

  return router;
}
