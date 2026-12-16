import crypto from 'node:crypto';
import { config } from '../config.js';
import { ALL_LISTINGS } from '../data/catalog.js';
import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';
import { calculateBookingQuote } from '../utils/pricing.js';
import { validateDateRange, validateGstin, validateUpiId } from '../utils/validate.js';

function validatePaymentInstrument(paymentMethod, body) {
  if (paymentMethod === 'upi') {
    const upiId = String(body.upiId || '').trim();
    if (!validateUpiId(upiId)) {
      return { error: 'Please enter a valid UPI ID (e.g., name@okhdfcbank).' };
    }
    return { methodDetail: `UPI (${upiId})` };
  }
  if (paymentMethod === 'card') {
    const digits = String(body.cardNum || '').replace(/[^\d]/g, '');
    if (digits.length < 12 || digits.length > 19) {
      return { error: 'Please enter a valid 12–19 digit debit or credit card number.' };
    }
    return { methodDetail: `Card •••• ${digits.slice(-4)}` };
  }
  if (paymentMethod === 'netbanking') {
    const bankName = String(body.bankName || 'HDFC Bank').trim();
    return { methodDetail: `NetBanking (${bankName})` };
  }
  return { error: 'Unsupported payment method. Choose upi, card, or netbanking.' };
}

export async function handlePaymentRoutes(req, res, pathname, db) {
  if (!pathname.startsWith('/api/payments/')) return false;

  const user = await requireAuth(req, res, db);
  if (!user) return true;

  if (req.method === 'GET' && pathname === '/api/payments/history') {
    const payments = await db.getPaymentsHistory(user.id);
    return sendJson(res, 200, { payments });
  }

  if (req.method === 'POST' && pathname === '/api/payments/intent') {
    const body = await readJsonBody(req);

    // Support simple order/amount intents (e.g., Razorpay-compatible order payloads)
    if (body.amount !== undefined && !body.listingId && !body.listing) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return sendError(res, 400, 'Amount must be a positive number.');
      }
      const currency = String(body.currency || 'INR').toUpperCase();
      const intent = await db.createPaymentIntent(user.id, {
        amountDueNowInr: amount,
        totalInr: amount,
        remainingBalanceInr: 0,
        paymentMethod: 'upi',
        methodDetail: 'Razorpay / UPI Order',
        currency,
      });
      return sendJson(res, 200, {
        orderId: intent.id,
        intent,
        currency,
        amount: amount * 100,
      });
    }

    const paymentMethod = String(body.paymentMethod || body.payMethod || 'upi').toLowerCase();
    const instrument = validatePaymentInstrument(paymentMethod, body);
    if (instrument.error) {
      return sendError(res, 400, instrument.error);
    }
    if (body.gstin && !validateGstin(body.gstin)) {
      return sendError(res, 400, 'Invalid 15-character GSTIN format.');
    }

    const listingId = body.listingId || body.listing?.id;
    const customListings = await db.getCustomListings();
    const listing = [...customListings, ...ALL_LISTINGS].find((x) => x.id === listingId) || body.listing;
    if (!listing || !listing.pricePerNight) {
      return sendError(res, 404, 'Listing not found for payment.');
    }

    let nights = Number(body.nights || listing.nights || 2);
    if (body.checkIn && body.checkOut) {
      const rangeCheck = validateDateRange(body.checkIn, body.checkOut);
      if (!rangeCheck.valid) return sendError(res, 400, rangeCheck.error);
      if (rangeCheck.nights > 0) nights = rangeCheck.nights;
      const avail = await db.checkListingAvailability(listing.id, body.checkIn, body.checkOut);
      if (!avail.available) {
        return sendError(res, 409, 'Selected dates are already reserved by another guest.');
      }
    }

    const paySchedule = body.paySchedule === 'part' || body.paySchedule === 'split' ? 'split' : 'full';
    const quote = calculateBookingQuote(listing, {
      nights,
      guests: Number(body.guests || 2),
      paySchedule,
    });

    const intent = await db.createPaymentIntent(user.id, {
      listingId: listing.id,
      paymentMethod,
      methodDetail: instrument.methodDetail,
      paySchedule,
      gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
      amountDueNowInr: quote.dueNowInr,
      remainingBalanceInr: quote.balanceLaterInr,
      totalInr: quote.totalInr,
      quote,
      currency: 'INR',
    });

    return sendJson(res, 201, { intent });
  }

  if (req.method === 'POST' && pathname === '/api/payments/confirm') {
    const body = await readJsonBody(req);

    // Support HMAC signature verification orders
    if (body.orderId && body.signature !== undefined && !body.trip) {
      const secret = config.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET || 'test_secret';
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`${body.orderId}|${body.paymentId || ''}`)
        .digest('hex');
      if (expected !== body.signature) {
        return sendError(res, 400, 'Invalid payment signature.');
      }

      const targetListing =
        ALL_LISTINGS.find((x) => x.id === (body.listingId || 'blr-1')) || ALL_LISTINGS[0];
      const totalInr = Number(body.totalInr || targetListing.pricePerNight * 2);
      const paidNowInr = Number(body.paidNowInr || totalInr);
      const result = await db.confirmPaymentAndCreateTrip(user.id, {
        intentId: body.orderId,
        tripPayload: {
          id: `trp_${crypto.randomUUID().slice(0, 8)}`,
          confirmationCode: `ABIN${Math.floor(1000 + Math.random() * 9000)}`,
          listing: targetListing,
          checkIn: body.checkIn || undefined,
          checkOut: body.checkOut || undefined,
          nights: Number(body.nights || 2),
          guests: Number(body.guests || 2),
          payMethod: body.payMethod || 'upi',
          totalInr,
          paidNowInr,
        },
      });
      return sendJson(res, 200, { ok: true, trip: result.trip });
    }

    const tripPayload = body.trip;
    if (!tripPayload || !tripPayload.listing || !tripPayload.listing.id) {
      return sendError(res, 400, 'Booking trip payload is required to confirm payment.');
    }

    if (tripPayload.checkIn && tripPayload.checkOut) {
      const rangeCheck = validateDateRange(tripPayload.checkIn, tripPayload.checkOut);
      if (!rangeCheck.valid) return sendError(res, 400, rangeCheck.error);
      const avail = await db.checkListingAvailability(
        tripPayload.listing.id,
        tripPayload.checkIn,
        tripPayload.checkOut
      );
      if (!avail.available) {
        return sendError(res, 409, 'Selected dates are no longer available.');
      }
    }

    const result = await db.confirmPaymentAndCreateTrip(user.id, {
      intentId: body.intentId || null,
      tripPayload,
    });
    return sendJson(res, 201, result);
  }

  const settleMatch = pathname.match(/^\/api\/payments\/trips\/([^/]+)\/settle$/);
  if (req.method === 'POST' && settleMatch) {
    const tripId = decodeURIComponent(settleMatch[1]);
    const body = await readJsonBody(req);
    const paymentMethod = String(body.paymentMethod || 'upi').toLowerCase();
    let methodDetail = 'Verified UPI / Bank';
    if (body.upiId || body.cardNum || body.bankName) {
      const instrument = validatePaymentInstrument(paymentMethod, body);
      if (instrument.error) return sendError(res, 400, instrument.error);
      methodDetail = instrument.methodDetail;
    }
    const result = await db.settleTripBalance(user.id, tripId, {
      paymentMethod,
      methodDetail,
    });
    return sendJson(res, 200, result);
  }

  return false;
}
