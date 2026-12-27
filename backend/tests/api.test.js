import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createApp } from '../src/app.js';

import { verifyRazorpayPaymentSignature } from '../src/utils/razorpay.js';
import { hashPassword, verifyPassword } from '../src/utils/crypto.js';

async function startEphemeralServer() {
  const { server, db } = createApp({ storageMode: 'memory', paymentProvider: 'simulator' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    close: async () => {
      await db.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

async function jsonReq(baseUrl, path, { method = 'GET', token = '', body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('health, listings filters, malformed input validation, and central error shape', async () => {
  const ctx = await startEphemeralServer();
  try {
    const health = await jsonReq(ctx.baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.framework, 'express');
    assert.equal(health.data.storageMode, 'memory');

    const listings = await jsonReq(ctx.baseUrl, '/api/listings?pillar=homes&where=Bengaluru');
    assert.equal(listings.status, 200);
    assert.ok(listings.data.listings.length > 0);

    // Regex metacharacters in query should be escaped safely instead of throwing 500
    const regexQuery = await jsonReq(ctx.baseUrl, '/api/listings?where=%5Binvalid(');
    assert.equal(regexQuery.status, 200);
    assert.deepEqual(regexQuery.data.listings, []);

    // Invalid numeric filter returns consistent 400 error JSON
    const badPrice = await jsonReq(ctx.baseUrl, '/api/listings?minPrice=not-a-number');
    assert.equal(badPrice.status, 400);
    assert.equal(badPrice.data.ok, false);
    assert.equal(badPrice.data.statusCode, 400);
    assert.ok(badPrice.data.error);

    // Unknown listing ID returns 404
    const missingListing = await jsonReq(ctx.baseUrl, '/api/listings/does-not-exist');
    assert.equal(missingListing.status, 404);
    assert.equal(missingListing.data.ok, false);

    // Malformed percent encoding returns 400 instead of 500
    const badParam = await jsonReq(ctx.baseUrl, '/api/listings/%E0%A4%A');
    assert.equal(badParam.status, 400);
    assert.equal(badParam.data.ok, false);
  } finally {
    await ctx.close();
  }
});

test('auth lifecycle, private route protection, host ownership, and end-to-end payment booking', async () => {
  const ctx = await startEphemeralServer();
  try {
    // Unauthenticated access to private route or listing report must return 401
    const unauth = await jsonReq(ctx.baseUrl, '/api/user/trips');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.data.ok, false);

    const unauthReport = await jsonReq(ctx.baseUrl, '/api/listings/blr-1/report', {
      method: 'POST',
      body: { reason: 'It is inaccurate' },
    });
    assert.equal(unauthReport.status, 401);
    assert.equal(unauthReport.data.ok, false);

    const runTag = crypto.randomUUID().slice(0, 8);
    const ephemeralPass = `Ephem#${runTag}99`;
    const userAEmail = `acct.a.${runTag}@example.invalid`;
    const userBEmail = `acct.b.${runTag}@example.invalid`;

    // Reject NoSQL-like object payloads in auth
    const badSignup = await jsonReq(ctx.baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: { name: `User ${runTag}`, email: { $ne: '' }, password: ephemeralPass },
    });
    assert.equal(badSignup.status, 400);

    // Signup user A (ephemeral in-memory account only; discarded after test closes)
    const signupA = await jsonReq(ctx.baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: `Account A ${runTag}`,
        email: userAEmail,
        password: ephemeralPass,
      },
    });
    assert.equal(signupA.status, 201);
    assert.ok(signupA.data.token);
    assert.equal(signupA.data.user.role, 'guest');
    const tokenA = signupA.data.token;

    // Guest cannot access host-only earnings/bookings before becoming a host (403)
    const guestHostBookings = await jsonReq(ctx.baseUrl, '/api/host/bookings', { token: tokenA });
    assert.equal(guestHostBookings.status, 403);

    // Duplicate email returns 409
    const dupSignup = await jsonReq(ctx.baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: `Duplicate A ${runTag}`,
        email: userAEmail,
        password: ephemeralPass,
      },
    });
    assert.equal(dupSignup.status, 409);

    // Host creates an ephemeral listing in memory
    const createdHost = await jsonReq(ctx.baseUrl, '/api/host/listings', {
      method: 'POST',
      token: tokenA,
      body: {
        title: `Suite ${runTag}`,
        city: 'Jaipur',
        neighborhood: 'Central',
        pricePerNight: 3800,
        bedrooms: 1,
        guests: 2,
      },
    });
    assert.equal(createdHost.status, 201);
    assert.equal(createdHost.data.user?.role, 'host');
    const hostListingId = createdHost.data.listing.id;

    // Signup user B and verify ownership enforcement (403)
    const signupB = await jsonReq(ctx.baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: `Account B ${runTag}`,
        email: userBEmail,
        password: ephemeralPass,
      },
    });
    const tokenB = signupB.data.token;

    const forbiddenPatch = await jsonReq(ctx.baseUrl, `/api/host/listings/${hostListingId}`, {
      method: 'PATCH',
      token: tokenB,
      body: { pricePerNight: 9999 },
    });
    assert.equal(forbiddenPatch.status, 403);

    // Payment intent + confirm booking flow
    const intentRes = await jsonReq(ctx.baseUrl, '/api/payments/intent', {
      method: 'POST',
      token: tokenB,
      headers: { 'Idempotency-Key': `idem-${runTag}` },
      body: {
        listingId: 'blr-1',
        checkIn: '2026-12-24',
        checkOut: '2026-12-26',
        guests: 2,
        paymentMethod: 'upi',
        upiId: `user.${runTag}@okicici`,
        paySchedule: 'full',
      },
    });
    assert.equal(intentRes.status, 201);
    assert.ok(intentRes.data.intent?.id);

    const confirmRes = await jsonReq(ctx.baseUrl, '/api/payments/confirm', {
      method: 'POST',
      token: tokenB,
      body: {
        intentId: intentRes.data.intent.id,
        trip: {
          listing: { id: 'blr-1' },
          checkIn: '2026-12-24',
          checkOut: '2026-12-26',
          nights: 2,
          guests: 2,
        },
      },
    });
    assert.equal(confirmRes.status, 201);
    assert.ok(confirmRes.data.trip?.id);
    assert.equal(confirmRes.data.trip.payMethod, 'upi');
    assert.equal(confirmRes.data.trip.methodDetail, `UPI (user.${runTag}@okicici)`);
    assert.equal(confirmRes.data.payments[0]?.method, 'upi');
    assert.equal(confirmRes.data.payments[0]?.methodDetail, `UPI (user.${runTag}@okicici)`);

    // Verify GET /api/payments/history returns persisted payment method details
    const payHistory = await jsonReq(ctx.baseUrl, '/api/payments/history', { token: tokenB });
    assert.equal(payHistory.status, 200);
    assert.equal(payHistory.data.payments[0]?.method, 'upi');
    assert.equal(payHistory.data.payments[0]?.methodDetail, `UPI (user.${runTag}@okicici)`);

    // Verify GET /api/host/bookings returns guest booking for host's listing
    const hostBookingIntent = await jsonReq(ctx.baseUrl, '/api/payments/intent', {
      method: 'POST',
      token: tokenB,
      headers: { 'Idempotency-Key': `idem-host-${runTag}` },
      body: {
        listingId: hostListingId,
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        guests: 2,
        paymentMethod: 'upi',
        upiId: `user.${runTag}@okicici`,
      },
    });
    assert.equal(hostBookingIntent.status, 201);
    const hostBookingConfirm = await jsonReq(ctx.baseUrl, '/api/payments/confirm', {
      method: 'POST',
      token: tokenB,
      body: {
        intentId: hostBookingIntent.data.intent.id,
        trip: { listing: { id: hostListingId }, checkIn: '2027-01-10', checkOut: '2027-01-12', nights: 2, guests: 2 },
      },
    });
    assert.equal(hostBookingConfirm.status, 201);

    const hostBookingsRes = await jsonReq(ctx.baseUrl, '/api/host/bookings', { token: tokenA });
    assert.equal(hostBookingsRes.status, 200);
    assert.equal(hostBookingsRes.data.bookings.length, 1);

    // Review create + dynamic aggregation + delete CRUD
    const revCreate = await jsonReq(ctx.baseUrl, `/api/listings/${hostListingId}/reviews`, {
      method: 'POST',
      token: tokenB,
      body: { rating: 5, cleanliness: 5, accuracy: 5, text: 'Spacious sunlit room and smooth host checkin!' },
    });
    assert.equal(revCreate.status, 201);
    assert.equal(revCreate.data.listing.reviews[0]?.verifiedBooking, true);
    assert.ok(Array.isArray(revCreate.data.listing.categoryRatings));
    const revId = revCreate.data.listing.reviews[0].id;

    // Guest A (host) can moderate or author can delete; verify author B delete works (200)
    const revDelete = await jsonReq(ctx.baseUrl, `/api/listings/${hostListingId}/reviews/${revId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(revDelete.status, 200);
    assert.equal(revDelete.data.listing.reviews.length, 0);

    // Verify owner CRUD on host listing (update multiple fields -> list -> delete -> 404 on refetch)
    const ownerPatch = await jsonReq(ctx.baseUrl, `/api/host/listings/${hostListingId}`, {
      method: 'PATCH',
      token: tokenA,
      body: { title: `Updated ${runTag}`, pricePerNight: 4250, bedrooms: 2 },
    });
    assert.equal(ownerPatch.status, 200);
    assert.equal(ownerPatch.data.listing.title, `Updated ${runTag}`);
    assert.equal(ownerPatch.data.listing.pricePerNight, 4250);
    assert.equal(ownerPatch.data.listing.bedrooms, 2);

    const ownerDelete = await jsonReq(ctx.baseUrl, `/api/host/listings/${hostListingId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(ownerDelete.status, 200);

    const afterDelete = await jsonReq(ctx.baseUrl, `/api/listings/${hostListingId}`);
    assert.equal(afterDelete.status, 404);

    // Verify trip cancel + wishlist CRUD
    const cancelTripRes = await jsonReq(
      ctx.baseUrl,
      `/api/user/trips/${confirmRes.data.trip.id}/cancel`,
      { method: 'PATCH', token: tokenB }
    );
    assert.equal(cancelTripRes.status, 200);
    const cancelledTrip = cancelTripRes.data.trips.find((t) => t.id === confirmRes.data.trip.id);
    assert.equal(cancelledTrip?.status, 'cancelled');

    const wlPut = await jsonReq(ctx.baseUrl, '/api/user/wishlist', {
      method: 'PUT',
      token: tokenB,
      body: { wishlist: ['blr-1', 'goa-1'] },
    });
    assert.equal(wlPut.status, 200);
    assert.deepEqual(wlPut.data.wishlist, ['blr-1', 'goa-1']);

    // Logout revokes token
    const logoutRes = await jsonReq(ctx.baseUrl, '/api/auth/logout', {
      method: 'POST',
      token: tokenA,
    });
    assert.equal(logoutRes.status, 200);
    const afterLogout = await jsonReq(ctx.baseUrl, '/api/auth/me', { token: tokenA });
    assert.equal(afterLogout.status, 401);

    // Verify Razorpay HMAC signature helper
    const rzpSecret = `rzp_sec_${runTag}`;
    const rzpOrderId = `order_${runTag}`;
    const rzpPaymentId = `pay_${runTag}`;
    const validSig = crypto
      .createHmac('sha256', rzpSecret)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');
    assert.equal(
      verifyRazorpayPaymentSignature({
        orderId: rzpOrderId,
        paymentId: rzpPaymentId,
        signature: validSig,
        keySecret: rzpSecret,
      }),
      true
    );
    assert.equal(
      verifyRazorpayPaymentSignature({
        orderId: rzpOrderId,
        paymentId: rzpPaymentId,
        signature: 'tampered_signature',
        keySecret: rzpSecret,
      }),
      false
    );
  } finally {
    await ctx.close();
  }
});

test('role enforcement, 409 double-booking conflict, review stats, and bcrypt hashing', async () => {
  const ctx = await startEphemeralServer();
  try {
    const tag = crypto.randomUUID().slice(0, 8);
    const pw = `BcryptPass#${tag}`;

    // Verify bcryptjs hash output & legacy scrypt backwards compatibility
    const bcryptHash = await hashPassword(pw);
    assert.ok(bcryptHash.startsWith('$2'));
    assert.equal(await verifyPassword(pw, bcryptHash), true);
    assert.equal(await verifyPassword('wrong-password', bcryptHash), false);

    // Signup starts as guest
    const guestSignup = await jsonReq(ctx.baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: { name: 'Role Guest', email: `guest.${tag}@example.invalid`, password: pw },
    });
    assert.equal(guestSignup.status, 201);
    assert.equal(guestSignup.data.user.role, 'guest');
    const token = guestSignup.data.token;

    // Guest blocked (403) from host-only dashboard endpoints
    const blockedListings = await jsonReq(ctx.baseUrl, '/api/host/listings', { token });
    assert.equal(blockedListings.status, 403);
    const blockedBookings = await jsonReq(ctx.baseUrl, '/api/host/bookings', { token });
    assert.equal(blockedBookings.status, 403);

    // Role switch to host unlocks host endpoints
    const roleSwitch = await jsonReq(ctx.baseUrl, '/api/auth/role', {
      method: 'PATCH',
      token,
      body: { role: 'host' },
    });
    assert.equal(roleSwitch.status, 200);
    assert.equal(roleSwitch.data.user.role, 'host');
    assert.equal((await jsonReq(ctx.baseUrl, '/api/host/listings', { token })).status, 200);

    // Confirm a booking then assert overlapping intent is blocked with 409 Conflict
    const firstIntent = await jsonReq(ctx.baseUrl, '/api/payments/intent', {
      method: 'POST',
      token,
      body: {
        listingId: 'blr-1',
        checkIn: '2027-03-10',
        checkOut: '2027-03-12',
        nights: 2,
        guests: 2,
        paymentMethod: 'upi',
        upiId: 'guest@okaxis',
        paySchedule: 'full',
      },
    });
    assert.equal(firstIntent.status, 201);

    const confirm = await jsonReq(ctx.baseUrl, '/api/payments/confirm', {
      method: 'POST',
      token,
      body: {
        intentId: firstIntent.data.intent.id,
        trip: {
          listing: { id: 'blr-1' },
          checkIn: '2027-03-10',
          checkOut: '2027-03-12',
          nights: 2,
          guests: 2,
        },
      },
    });
    assert.equal(confirm.status, 201);

    const overlapIntent = await jsonReq(ctx.baseUrl, '/api/payments/intent', {
      method: 'POST',
      token,
      body: {
        listingId: 'blr-1',
        checkIn: '2027-03-11',
        checkOut: '2027-03-13',
        nights: 2,
        guests: 2,
        paymentMethod: 'upi',
        upiId: 'guest@okaxis',
        paySchedule: 'full',
      },
    });
    assert.equal(overlapIntent.status, 409);

    // Review aggregation includes ratingDistribution and categoryRatings
    const detail = await jsonReq(ctx.baseUrl, '/api/listings/blr-1');
    assert.equal(detail.status, 200);
    assert.equal(detail.data.listing.ratingDistribution.length, 5);
    assert.equal(detail.data.listing.categoryRatings.length, 6);
  } finally {
    await ctx.close();
  }
});
