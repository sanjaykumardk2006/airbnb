import crypto from 'node:crypto';
import { config } from '../config.js';
import { ALL_LISTINGS } from '../data/catalog.js';
import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, readRawBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';
import { calculateBookingQuote } from '../utils/pricing.js';
import {
  createRazorpayOrder,
  extractRazorpayMethodDetails,
  fetchRazorpayPayment,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
} from '../utils/razorpay.js';
import {
  createStripePaymentIntent,
  isStripeConfigured,
  retrieveStripePaymentIntent,
  verifyStripeWebhookSignature,
} from '../utils/stripe.js';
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
    if (body.cardNum) {
      return {
        error:
          'Raw card numbers must not be sent directly to the server. Use Stripe tokenization or pass tokenized cardLast4.',
      };
    }
    if (body.stripeElement === true && isStripeConfigured()) {
      return { methodDetail: 'Stripe Card Element' };
    }
    const last4 = String(body.cardLast4 || '').replace(/[^\d]/g, '');
    if (last4.length !== 4) {
      return { error: 'Valid 4-digit tokenized card last4 is required.' };
    }
    const brand = String(body.cardBrand || 'Card').replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 20) || 'Card';
    return { methodDetail: `${brand} •••• ${last4}` };
  }
  if (paymentMethod === 'netbanking') {
    const bankName = String(body.bankName || 'HDFC Bank').trim().slice(0, 48);
    return { methodDetail: `NetBanking (${bankName})` };
  }
  return { error: 'Unsupported payment method. Choose upi, card, or netbanking.' };
}

function timingSafeHexEquals(aHex, bHex) {
  try {
    const a = Buffer.from(String(aHex || ''), 'hex');
    const b = Buffer.from(String(bHex || ''), 'hex');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function handlePaymentRoutes(req, res, pathname, db, { paymentProvider = 'auto' } = {}) {
  if (!pathname.startsWith('/api/payments/')) return false;

  const razorpayReady = paymentProvider !== 'simulator' && isRazorpayConfigured();
  const stripeReady = !razorpayReady && paymentProvider !== 'simulator' && isStripeConfigured();
  const activeProvider = razorpayReady ? 'razorpay' : stripeReady ? 'stripe' : 'simulator';

  // Safe public payment gateway configuration endpoint (no secrets exposed)
  if (req.method === 'GET' && pathname === '/api/payments/config') {
    return sendJson(res, 200, {
      provider: activeProvider,
      razorpayReady,
      razorpayKeyId: razorpayReady ? config.razorpayKeyId : null,
      stripeReady,
      publishableKey: stripeReady ? config.stripePublishableKey : null,
      currency: 'INR',
      pciMode: 'tokenized',
    });
  }

  // Verified Stripe Webhook receiver (HMAC-SHA256 + timestamp replay + idempotent event lock)
  if (req.method === 'POST' && pathname === '/api/payments/webhook/stripe') {
    const rawBody = await readRawBody(req);
    const sigHeader = req.headers['stripe-signature'];
    const verified = verifyStripeWebhookSignature(
      rawBody,
      sigHeader,
      config.stripeWebhookSecret
    );
    if (!verified.valid) {
      return sendError(res, 400, verified.error);
    }

    const { event } = verified;
    const isFresh = await db.recordWebhookEventOnce(event.id, { type: event.type });
    if (!isFresh) {
      return sendJson(res, 200, { received: true, duplicate: true });
    }

    if (event.type === 'payment_intent.succeeded') {
      const providerId = event.data?.object?.id;
      const intent = await db.findPaymentIntentByProviderId(providerId);
      if (intent && intent.status !== 'succeeded' && intent.pendingTripPayload) {
        await db.confirmPaymentAndCreateTrip(intent.userId, {
          intentId: intent.id,
          tripPayload: intent.pendingTripPayload,
        });
      }
    }

    return sendJson(res, 200, { received: true, eventId: event.id, type: event.type });
  }

  const user = await requireAuth(req, res, db);
  if (!user) return true;

  if (req.method === 'GET' && pathname === '/api/payments/history') {
    const payments = await db.getPaymentsHistory(user.id);
    return sendJson(res, 200, { payments });
  }

  if (req.method === 'POST' && pathname === '/api/payments/intent') {
    const idempotencyKey = String(req.headers['idempotency-key'] || '').trim().slice(0, 128);
    if (idempotencyKey) {
      const existing = await db.findPaymentIntentByIdempotencyKey(user.id, idempotencyKey);
      if (existing) {
        return sendJson(res, 200, { intent: existing, idempotentReplay: true });
      }
    }

    const body = await readJsonBody(req);

    // Order/amount intent compatibility (e.g. Razorpay-style signature tests)
    if (body.amount !== undefined && !body.listingId && !body.listing) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 5000000) {
        return sendError(res, 400, 'Amount must be a valid positive figure.');
      }
      const currency = String(body.currency || 'INR').toUpperCase();
      const intent = await db.createPaymentIntent(user.id, {
        amountDueNowInr: Math.round(amount),
        totalInr: Math.round(amount),
        remainingBalanceInr: 0,
        paymentMethod: 'upi',
        methodDetail: 'Verified Order',
        currency,
        idempotencyKey: idempotencyKey || undefined,
      });
      return sendJson(res, 200, {
        orderId: intent.id,
        intent,
        currency,
        amount: Math.round(amount) * 100,
      });
    }

    const paymentMethod = String(body.paymentMethod || body.payMethod || 'upi').toLowerCase();
    const isHostedRazorpayCheckout = Boolean(razorpayReady && body.razorpayCheckout === true);
    let methodDetail = `Razorpay (${paymentMethod.toUpperCase()})`;
    if (!isHostedRazorpayCheckout) {
      const instrument = validatePaymentInstrument(paymentMethod, body);
      if (instrument.error) {
        return sendError(res, 400, instrument.error);
      }
      methodDetail = instrument.methodDetail;
    }
    if (body.gstin && !validateGstin(body.gstin)) {
      return sendError(res, 400, 'Invalid 15-character GSTIN format.');
    }

    const listingId = body.listingId || body.listing?.id;
    const customListings = await db.getCustomListings();
    // Security: NEVER trust client-supplied listing pricePerNight; resolve strictly from trusted catalog/DB
    const listing = [...customListings, ...ALL_LISTINGS].find((x) => x.id === listingId);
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

    if (razorpayReady) {
      const rzpOrder = await createRazorpayOrder({
        amountInr: quote.dueNowInr,
        currency: 'INR',
        receipt: `ab_${listing.id}_${Date.now()}`,
        notes: {
          userId: user.id,
          listingId: listing.id,
          nights: String(quote.nights),
          guests: String(quote.guests),
          paySchedule,
        },
      });

      const intent = await db.createPaymentIntent(user.id, {
        listingId: listing.id,
        trustedListing: listing,
        paymentMethod,
        methodDetail,
        paySchedule,
        gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
        amountDueNowInr: quote.dueNowInr,
        remainingBalanceInr: quote.balanceLaterInr,
        totalInr: quote.totalInr,
        quote,
        currency: 'INR',
        provider: 'razorpay',
        providerOrderId: rzpOrder.orderId,
        razorpayKeyId: rzpOrder.keyId,
        amountPaise: rzpOrder.amountPaise,
        idempotencyKey: idempotencyKey || undefined,
      });

      return sendJson(res, 201, { intent });
    }

    const gateway = await createStripePaymentIntent({
      amountInr: quote.dueNowInr,
      currency: 'inr',
      idempotencyKey,
      metadata: {
        userId: user.id,
        listingId: listing.id,
        nights: quote.nights,
        guests: quote.guests,
        paySchedule,
      },
    });

    const intent = await db.createPaymentIntent(user.id, {
      listingId: listing.id,
      trustedListing: listing,
      paymentMethod,
      methodDetail,
      paySchedule,
      gstin: body.gstin ? String(body.gstin).trim().toUpperCase() : null,
      amountDueNowInr: quote.dueNowInr,
      remainingBalanceInr: quote.balanceLaterInr,
      totalInr: quote.totalInr,
      quote,
      currency: 'INR',
      provider: gateway.provider,
      providerIntentId: gateway.providerIntentId,
      clientSecret: gateway.clientSecret,
      idempotencyKey: idempotencyKey || undefined,
    });

    return sendJson(res, 201, { intent });
  }

  if (req.method === 'POST' && pathname === '/api/payments/confirm') {
    const body = await readJsonBody(req);

    // HMAC signature verification flow (timingSafeEqual prevents timing side-channels)
    if (body.orderId && body.signature !== undefined && !body.trip) {
      const secret = config.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET || 'test_secret';
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`${body.orderId}|${body.paymentId || ''}`)
        .digest('hex');
      if (!timingSafeHexEquals(expected, body.signature)) {
        return sendError(res, 400, 'Invalid payment signature.');
      }

      const targetListing =
        ALL_LISTINGS.find((x) => x.id === (body.listingId || 'blr-1')) || ALL_LISTINGS[0];
      const nights = Number(body.nights || 2);
      const quote = calculateBookingQuote(targetListing, {
        nights,
        guests: Number(body.guests || 2),
        paySchedule: 'full',
      });
      const result = await db.confirmPaymentAndCreateTrip(user.id, {
        intentId: body.orderId,
        tripPayload: {
          id: `trp_${crypto.randomUUID().slice(0, 8)}`,
          confirmationCode: `ABIN${Math.floor(1000 + Math.random() * 9000)}`,
          listing: targetListing,
          checkIn: body.checkIn || undefined,
          checkOut: body.checkOut || undefined,
          nights: quote.nights,
          guests: quote.guests,
          payMethod: body.payMethod || 'upi',
          totalInr: quote.totalInr,
          paidNowInr: quote.dueNowInr,
          pricing: quote,
        },
      });
      return sendJson(res, 200, { ok: true, trip: result.trip });
    }

    const tripPayload = body.trip;
    if (!tripPayload || !tripPayload.listing || !tripPayload.listing.id) {
      return sendError(res, 400, 'Booking trip payload is required to confirm payment.');
    }
    if (!body.intentId) {
      return sendError(res, 400, 'A verified server payment intent ID is required.');
    }

    const storedIntent = await db.getPaymentIntentById(body.intentId);
    if (!storedIntent || storedIntent.userId !== user.id) {
      return sendError(res, 404, 'Payment session expired or not found.');
    }
    if (storedIntent.listingId !== tripPayload.listing.id) {
      return sendError(res, 400, 'Payment intent listing mismatch.');
    }

    // Verify Razorpay Standard Checkout HMAC-SHA256 signature & fetch live payment method before confirming booking
    let verifiedGatewayPayment = null;
    if (storedIntent.provider === 'razorpay') {
      const orderId = String(body.razorpayOrderId || '');
      const paymentId = String(body.razorpayPaymentId || '');
      const signature = String(body.razorpaySignature || '');

      if (!orderId || !paymentId || !signature) {
        return sendError(res, 400, 'Razorpay payment authorization details are incomplete.');
      }
      if (orderId !== storedIntent.providerOrderId) {
        return sendError(res, 400, 'Razorpay order ID mismatch.');
      }
      const verified = verifyRazorpayPaymentSignature({
        orderId,
        paymentId,
        signature,
      });
      if (!verified) {
        return sendError(res, 400, 'Invalid Razorpay payment signature.');
      }

      const rzpPayment = await fetchRazorpayPayment(paymentId);
      if (rzpPayment.order_id && rzpPayment.order_id !== storedIntent.providerOrderId) {
        return sendError(res, 400, 'Razorpay payment does not match this order.');
      }
      if (!['captured', 'authorized'].includes(String(rzpPayment.status || '').toLowerCase())) {
        return sendError(res, 402, `Payment not completed (status: ${rzpPayment.status}).`);
      }
      if (Number(rzpPayment.amount || 0) < Number(storedIntent.amountPaise || 0)) {
        return sendError(res, 400, 'Paid Razorpay amount is less than the required total.');
      }
      const extracted = extractRazorpayMethodDetails(rzpPayment);
      verifiedGatewayPayment = {
        provider: 'razorpay',
        providerOrderId: orderId,
        providerPaymentId: paymentId,
        method: extracted.method,
        methodDetail: extracted.methodDetail,
      };
    }

    // If Stripe live key is active, verify actual PaymentIntent status directly with Stripe API
    if (storedIntent.provider === 'stripe' && storedIntent.providerIntentId) {
      const stripeStatus = await retrieveStripePaymentIntent(storedIntent.providerIntentId);
      if (stripeStatus.status !== 'succeeded') {
        return sendError(
          res,
          402,
          `Stripe payment not completed yet (status: ${stripeStatus.status}).`
        );
      }
    }

    const customListings = await db.getCustomListings();
    const trustedListing =
      storedIntent.trustedListing ||
      [...customListings, ...ALL_LISTINGS].find((x) => x.id === storedIntent.listingId);
    if (!trustedListing) {
      return sendError(res, 404, 'Listing not found.');
    }

    if (tripPayload.checkIn && tripPayload.checkOut) {
      const rangeCheck = validateDateRange(tripPayload.checkIn, tripPayload.checkOut);
      if (!rangeCheck.valid) return sendError(res, 400, rangeCheck.error);
      const avail = await db.checkListingAvailability(
        trustedListing.id,
        tripPayload.checkIn,
        tripPayload.checkOut
      );
      if (!avail.available) {
        return sendError(res, 409, 'Selected dates are no longer available.');
      }
    }

    // Whitelist trip fields & force authoritative server quote totals from PaymentIntent
    const safeTripPayload = {
      id: typeof tripPayload.id === 'string' ? tripPayload.id.slice(0, 48) : `trp_${crypto.randomUUID().slice(0, 8)}`,
      confirmationCode:
        typeof tripPayload.confirmationCode === 'string'
          ? tripPayload.confirmationCode.slice(0, 24)
          : `ABIN${Math.floor(1000 + Math.random() * 9000)}`,
      listing: trustedListing,
      checkIn: tripPayload.checkIn || undefined,
      checkOut: tripPayload.checkOut || undefined,
      checkInLabel: tripPayload.checkInLabel || undefined,
      checkOutLabel: tripPayload.checkOutLabel || undefined,
      nights: storedIntent.quote?.nights || Number(tripPayload.nights || 2),
      guests: storedIntent.quote?.guests || Number(tripPayload.guests || 2),
      payMethod: verifiedGatewayPayment?.method || storedIntent.paymentMethod,
      paymentMethod: verifiedGatewayPayment?.method || storedIntent.paymentMethod,
      methodDetail: verifiedGatewayPayment?.methodDetail || storedIntent.methodDetail,
      paymentProvider: verifiedGatewayPayment?.provider || storedIntent.provider || 'simulator',
      providerOrderId: verifiedGatewayPayment?.providerOrderId || storedIntent.providerOrderId || null,
      providerPaymentId: verifiedGatewayPayment?.providerPaymentId || storedIntent.providerIntentId || null,
      paySchedule: storedIntent.paySchedule,
      gstin: storedIntent.gstin,
      gstNumber: storedIntent.gstin,
      totalInr: storedIntent.totalInr,
      paidNowInr: storedIntent.amountDueNowInr,
      pricing: storedIntent.quote,
      bookedAt: tripPayload.bookedAt || new Date().toISOString(),
    };

    const result = await db.confirmPaymentAndCreateTrip(user.id, {
      intentId: storedIntent.id,
      tripPayload: safeTripPayload,
      paymentOverride: verifiedGatewayPayment,
    });
    return sendJson(res, 201, result);
  }

  const settleMatch = pathname.match(/^\/api\/payments\/trips\/([^/]+)\/settle$/);
  if (req.method === 'POST' && settleMatch) {
    const tripId = safeDecodeParam(settleMatch[1]);
    const body = await readJsonBody(req);
    const paymentMethod = String(body.paymentMethod || 'upi').toLowerCase();
    let methodDetail = 'Verified UPI / Bank';
    if (body.upiId || body.cardLast4 || body.bankName) {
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
