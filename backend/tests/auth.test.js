import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

describe('Airbnb India Auth & User API', () => {
  let server;
  let baseUrl;
  let tempDir;

  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'airbnb-auth-test-'));
    const dataFile = path.join(tempDir, 'db.json');
    const app = createApp({ dataFile });
    server = app.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('responds to /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
  });

  it('handles payment intent creation via Razorpay', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User',
        email: 'test.payment@example.in',
        password: 'TestPass@123',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupBody = await signupRes.json();

    const intentRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({ amount: 5000, currency: 'INR' }),
    });
    assert.equal(intentRes.status, 200);
    const intentBody = await intentRes.json();
    assert.ok(intentBody.orderId);
  });

  it('confirms payment and creates trip via verified signature', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User 2',
        email: 'test.payment2@example.in',
        password: 'TestPass@123',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupBody = await signupRes.json();

    // Create intent first
    const intentRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({ amount: 3000, currency: 'INR' }),
    });
    assert.equal(intentRes.status, 200);
    const intentBody = await intentRes.json();

    // Confirm with valid signature
    const crypto = require('node:crypto');
    const shasum = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || 'test_secret');
    shasum.update(intentBody.orderId + '|' + 'test_payment_id');
    const digest = shasum.digest('hex');

    const confirmRes = await fetch(`${baseUrl}/api/payments/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({
        orderId: intentBody.orderId,
        paymentId: 'test_payment_id',
        signature: digest,
      }),
    });
    assert.equal(confirmRes.status, 200);
    const confirmBody = await confirmRes.json();
    assert.ok(confirmBody.ok);
    assert.ok(confirmBody.trip);
  });

  it('rejects payment with invalid signature', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User 3',
        email: 'test.payment3@example.in',
        password: 'TestPass@123',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupBody = await signupRes.json();

    const confirmRes = await fetch(`${baseUrl}/api/payments/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({
        orderId: 'order_test_invalid',
        paymentId: 'pay_invalid',
        signature: 'invalid_signature',
      }),
    });
    assert.equal(confirmRes.status, 400);
  });

  it('logs in seeded demo user and rejects wrong password', async () => {
    const badRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'demo@airbnb.co.in', password: 'WrongPassword1' }),
    });
    assert.equal(badRes.status, 401);

    const okRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'demo@airbnb.co.in', password: 'Airbnb@2026' }),
    });
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.ok(body.token);
    assert.equal(body.user.email, 'demo@airbnb.co.in');
    assert.equal(body.user.passwordHash, undefined);
  });

  it('registers new user with email + password, prevents duplicates, and syncs wishlist/trips', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: 'priya@example.in',
        password: 'MyStrongPassword9',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupBody = await signupRes.json();
    assert.ok(signupBody.token);
    assert.equal(signupBody.user.name, 'Priya Sharma');
    assert.equal(signupBody.user.passwordHash, undefined);

    // Duplicate email rejected
    const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Duplicate',
        email: 'PRIYA@example.in',
        password: 'AnotherPassword9',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Protected /api/auth/me rejects missing token & accepts valid JWT
    const unauthRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthRes.status, 401);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signupBody.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.email, 'priya@example.in');

    // Sync wishlist
    const wishRes = await fetch(`${baseUrl}/api/user/wishlist`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({ wishlist: ['goa-1', 'man-1'] }),
    });
    assert.equal(wishRes.status, 200);
    const wishBody = await wishRes.json();
    assert.deepEqual(wishBody.wishlist, ['goa-1', 'man-1']);

    // Add trip & verify notification created
    const tripRes = await fetch(`${baseUrl}/api/user/trips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({
        id: 'trip-101',
        listing: { id: 'goa-1', title: 'Villa in Assagao', city: 'North Goa', images: ['x'] },
        nights: 2,
        guests: 4,
        totalInr: 32480,
        confirmationCode: 'HM9812AB',
      }),
    });
    assert.equal(tripRes.status, 201);
    const tripBody = await tripRes.json();
    assert.equal(tripBody.trips.length, 1);
    assert.equal(tripBody.trips[0].confirmationCode, 'HM9812AB');
    assert.ok(tripBody.notifications.some((n) => n.title.includes('HM9812AB')));

    // Cancel trip
    const cancelRes = await fetch(`${baseUrl}/api/user/trips/trip-101/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${signupBody.token}` },
    });
    assert.equal(cancelRes.status, 200);
    const cancelBody = await cancelRes.json();
    assert.equal(cancelBody.trips[0].status, 'cancelled');

    // Mark all notifications read
    const readAllRes = await fetch(`${baseUrl}/api/user/notifications/read-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signupBody.token}` },
    });
    assert.equal(readAllRes.status, 200);
    const readAllBody = await readAllRes.json();
    assert.ok(readAllBody.notifications.every((n) => n.read === true));

    // Update cost/budget settings
    const budgetRes = await fetch(`${baseUrl}/api/user/budget`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({ limitInr: 75000, defaultGstin: '29ABCDE1234F1Z5' }),
    });
    assert.equal(budgetRes.status, 200);
    const budgetBody = await budgetRes.json();
    assert.equal(budgetBody.budget.limitInr, 75000);
    assert.equal(budgetBody.budget.defaultGstin, '29ABCDE1234F1Z5');

    // Send message to host & verify notification
    const msgRes = await fetch(`${baseUrl}/api/user/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({
        listing: { id: 'goa-1', title: 'Villa in Assagao', city: 'North Goa', host: { name: 'Siddharth' } },
        text: 'Is early check-in possible?',
      }),
    });
    assert.equal(msgRes.status, 201);
    const msgBody = await msgRes.json();
    assert.ok(msgBody.messages['thread-goa-1']);
    assert.equal(msgBody.messages['thread-goa-1'].messages.length, 3);

    // Fetch listings & post review
    const listingsRes = await fetch(`${baseUrl}/api/listings?where=Bengaluru`);
    assert.equal(listingsRes.status, 200);
    const listingsBody = await listingsRes.json();
    assert.ok(listingsBody.listings.length > 0);

    const revRes = await fetch(`${baseUrl}/api/listings/blr-1/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({ rating: 5, text: 'Loved the Indiranagar balcony and fast Wi-Fi!', city: 'Mumbai' }),
    });
    assert.equal(revRes.status, 201);
    const revBody = await revRes.json();
    assert.equal(revBody.listing.reviews[0].author, 'Priya Sharma');

    // Host listing creation
    const hostRes = await fetch(`${baseUrl}/api/host/listings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({
        title: 'Garden Flat in Koramangala',
        city: 'Bengaluru',
        neighborhood: 'Koramangala',
        pricePerNight: 4200,
      }),
    });
    assert.equal(hostRes.status, 201);
    const hostBody = await hostRes.json();
    assert.equal(hostBody.listing.city, 'Bengaluru');

    // Update profile & change password
    const profRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({ name: 'Priya S.' }),
    });
    assert.equal(profRes.status, 200);
    const profBody = await profRes.json();
    assert.equal(profBody.user.name, 'Priya S.');

    const pwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${signupBody.token}`,
      },
      body: JSON.stringify({
        currentPassword: 'MyStrongPassword9',
        newPassword: 'UpdatedPassword10',
      }),
    });
    assert.equal(pwRes.status, 200);

    // Logout revokes token on server
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signupBody.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const revokedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signupBody.token}` },
    });
    assert.equal(revokedMe.status, 401);
  });
});
