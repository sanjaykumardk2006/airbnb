import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config.js';
import { createApp } from '../src/app.js';
import { verifyStripeWebhookSignature } from '../src/utils/stripe.js';

describe('Airbnb India Complete Backend (In-Memory Mode)', () => {
  let server;
  let baseUrl;
  let authToken;

  before(async () => {
    const app = createApp({ storageMode: 'memory', rateLimitMaxAuth: 8 });
    server = app.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'demo@airbnb.co.in', password: 'Airbnb@2026' }),
    });
    const loginData = await loginRes.json();
    authToken = loginData.token;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves security headers and reports memory storage mode on /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.ok(res.headers.get('x-request-id'));

    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.storageMode, 'memory');
  });

  it('computes authoritative INR quote with weekly discount and prevents overlapping bookings', async () => {
    const quoteRes = await fetch(`${baseUrl}/api/bookings/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        listingId: 'blr-1',
        checkIn: '2026-12-20',
        checkOut: '2026-12-27',
        guests: 2,
        paySchedule: 'split',
      }),
    });
    assert.equal(quoteRes.status, 200);
    const quoteData = await quoteRes.json();
    assert.equal(quoteData.quote.nights, 7);
    assert.ok(quoteData.quote.discountInr > 0);
    assert.ok(quoteData.quote.gstInr > 0);
    assert.equal(
      quoteData.quote.dueNowInr + quoteData.quote.balanceLaterInr,
      quoteData.quote.totalInr
    );
    assert.equal(quoteData.availability.available, true);

    const bookRes = await fetch(`${baseUrl}/api/user/trips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        id: 'trp-mem-1',
        confirmationCode: 'ABIN9988',
        listing: { id: 'blr-1', title: 'Sunlit 2BHK Loft', city: 'Bengaluru', pricePerNight: 4200 },
        checkIn: '2026-12-20',
        checkOut: '2026-12-27',
        nights: 7,
        guests: 2,
        paymentMethod: 'upi',
        upiId: 'aarav@okaxis',
        gstin: '29ABCDE1234F1Z5',
        paySchedule: 'full',
      }),
    });
    assert.equal(bookRes.status, 201);

    const conflictRes = await fetch(`${baseUrl}/api/user/trips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        id: 'trp-mem-2',
        confirmationCode: 'ABIN9989',
        listing: { id: 'blr-1', title: 'Sunlit 2BHK Loft', city: 'Bengaluru', pricePerNight: 4200 },
        checkIn: '2026-12-22',
        checkOut: '2026-12-25',
        nights: 3,
        guests: 2,
      }),
    });
    assert.equal(conflictRes.status, 409);

    const receiptRes = await fetch(`${baseUrl}/api/user/trips/trp-mem-1/receipt`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(receiptRes.status, 200);
    const { receipt } = await receiptRes.json();
    assert.equal(receipt.sacCode, '996311');
    assert.ok(receipt.invoiceNumber.startsWith('INV-IN-'));
    assert.equal(receipt.recipient.gstin, '29ABCDE1234F1Z5');
  });

  it('supports listing reports, support topics/tickets, and user preferences sync', async () => {
    const reportRes = await fetch(`${baseUrl}/api/listings/blr-1/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ reason: 'Inaccurate photos', details: 'Check balcony angle.' }),
    });
    assert.equal(reportRes.status, 201);
    const reportData = await reportRes.json();
    assert.equal(reportData.report.listingId, 'blr-1');

    const topicsRes = await fetch(`${baseUrl}/api/support/topics`);
    assert.equal(topicsRes.status, 200);
    const topicsData = await topicsRes.json();
    assert.ok(topicsData.topics.length >= 4);

    const ticketRes = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        topic: 'upi-payments',
        subject: 'Need GST invoice copy',
        description: 'Please share tax invoice PDF metadata for Dec stay.',
      }),
    });
    assert.equal(ticketRes.status, 201);

    const listTicketsRes = await fetch(`${baseUrl}/api/support/tickets`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(listTicketsRes.status, 200);
    const listTickets = await listTicketsRes.json();
    assert.equal(listTickets.tickets.length, 1);

    const prefPut = await fetch(`${baseUrl}/api/user/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ currency: 'USD', language: 'en-US' }),
    });
    assert.equal(prefPut.status, 200);
    const prefData = await prefPut.json();
    assert.equal(prefData.preferences.currency, 'USD');
    assert.equal(prefData.preferences.language, 'en-US');
  });

  it('supports full host listing CRUD lifecycle and earnings summary', async () => {
    const createRes = await fetch(`${baseUrl}/api/host/listings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: 'Terrace Studio Indiranagar',
        city: 'Bengaluru',
        neighborhood: 'Indiranagar',
        pricePerNight: 4500,
      }),
    });
    assert.equal(createRes.status, 201);
    const { listing } = await createRes.json();

    const patchRes = await fetch(`${baseUrl}/api/host/listings/${listing.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ pricePerNight: 4900, title: 'Updated Terrace Studio' }),
    });
    assert.equal(patchRes.status, 200);
    const updated = await patchRes.json();
    assert.equal(updated.listing.pricePerNight, 4900);

    const earningsRes = await fetch(`${baseUrl}/api/host/earnings`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(earningsRes.status, 200);
    const { earnings } = await earningsRes.json();
    assert.equal(earnings.listingsCount, 1);

    const deleteRes = await fetch(`${baseUrl}/api/host/listings/${listing.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(deleteRes.status, 200);
  });

  it('enforces rate limiting on auth endpoints', async () => {
    let blockedStatus = 0;
    for (let i = 0; i < 12; i += 1) {
      const r = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'demo@airbnb.co.in', password: 'WrongPassword1' }),
      });
      if (r.status === 429) {
        blockedStatus = r.status;
        break;
      }
    }
    assert.equal(blockedStatus, 429);
  });

  it('filters and sorts listings server-side and checks listing availability', async () => {
    const res = await fetch(
      `${baseUrl}/api/listings?pillar=homes&minBedrooms=2&amenities=wifi&sort=price_asc`
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.listings.length > 0);
    assert.ok(body.categories.experiences.length >= 9);
    assert.ok(body.categories.services.length >= 8);
    assert.ok(body.listings.every((x) => x.bedrooms >= 2 && x.amenities.includes('wifi')));
    for (let i = 1; i < body.listings.length; i += 1) {
      assert.ok(body.listings[i - 1].pricePerNight <= body.listings[i].pricePerNight);
    }

    const availRes = await fetch(
      `${baseUrl}/api/listings/blr-1/availability?checkIn=2026-12-21&checkOut=2026-12-24`
    );
    assert.equal(availRes.status, 200);
    const availData = await availRes.json();
    assert.equal(availData.available, false);
  });

  it('integrates map bounding-box queries, payment intents/settlement/refunds, and live updates sync', async () => {
    // 1. Maps bounding-box query around Bengaluru
    const mapRes = await fetch(
      `${baseUrl}/api/map/listings?pillar=homes&north=13.5&south=12.5&east=78.0&west=77.2`
    );
    assert.equal(mapRes.status, 200);
    const mapData = await mapRes.json();
    assert.ok(mapData.listings.length >= 5);
    assert.ok(mapData.viewportSummary.avgPriceInr > 0);
    assert.ok(mapData.viewportSummary.cities.includes('Bengaluru'));

    // 2. Payments: reject invalid UPI, then create split intent -> confirm -> settle -> refund on cancel
    const badIntentRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        listingId: 'goa-1',
        nights: 2,
        guests: 2,
        paymentMethod: 'upi',
        upiId: 'not-a-valid-upi',
      }),
    });
    assert.equal(badIntentRes.status, 400);

    const intentRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        listingId: 'goa-1',
        checkIn: '2026-12-28',
        checkOut: '2026-12-30',
        nights: 2,
        guests: 2,
        paySchedule: 'split',
        paymentMethod: 'upi',
        upiId: 'aarav@okhdfcbank',
      }),
    });
    assert.equal(intentRes.status, 201);
    const { intent } = await intentRes.json();
    assert.ok(intent.id.startsWith('pi_'));
    assert.ok(intent.remainingBalanceInr > 0);

    const confirmRes = await fetch(`${baseUrl}/api/payments/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        intentId: intent.id,
        trip: {
          id: 'trp-pay-1',
          confirmationCode: 'ABIN7711',
          listing: { id: 'goa-1', title: 'Assagao Villa', city: 'North Goa', pricePerNight: 6800 },
          checkIn: '2026-12-28',
          checkOut: '2026-12-30',
          nights: 2,
          guests: 2,
          payMethod: 'upi',
          totalInr: intent.totalInr,
          paidNowInr: intent.amountDueNowInr,
        },
      }),
    });
    assert.equal(confirmRes.status, 201);
    const confirmData = await confirmRes.json();
    assert.equal(confirmData.trip.paymentStatus, 'partially_paid');
    assert.ok(confirmData.transaction.id.startsWith('txn_'));

    const settleRes = await fetch(`${baseUrl}/api/payments/trips/trp-pay-1/settle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ paymentMethod: 'upi', upiId: 'aarav@okhdfcbank' }),
    });
    assert.equal(settleRes.status, 200);
    const settleData = await settleRes.json();
    assert.equal(settleData.trip.paymentStatus, 'paid');
    assert.equal(settleData.trip.remainingBalanceInr, 0);

    const cancelRes = await fetch(`${baseUrl}/api/user/trips/trp-pay-1/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(cancelRes.status, 200);

    const historyRes = await fetch(`${baseUrl}/api/payments/history`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(historyRes.status, 200);
    const { payments } = await historyRes.json();
    assert.ok(payments.some((p) => p.type === 'charge'));
    assert.ok(payments.some((p) => p.type === 'balance_settlement'));
    assert.ok(payments.some((p) => p.type === 'refund'));

    // 3. Updates snapshot and live alert sync
    const syncRes = await fetch(`${baseUrl}/api/user/updates/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(syncRes.status, 200);
    const syncData = await syncRes.json();
    assert.equal(syncData.added, 1);

    const snapRes = await fetch(`${baseUrl}/api/user/updates`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(snapRes.status, 200);
    const snap = await snapRes.json();
    assert.ok(snap.unreadCount > 0);
    assert.ok(Array.isArray(snap.payments));
    assert.ok(snap.serverTime);
  });

  it('enforces server-only pricing, blocks raw card PANs, supports idempotency, and verifies Stripe webhooks', async () => {
    // 1. Public payment config never exposes secret keys and sets no-store cache headers
    const cfgRes = await fetch(`${baseUrl}/api/payments/config`);
    assert.equal(cfgRes.status, 200);
    assert.ok(cfgRes.headers.get('cache-control')?.includes('no-store'));
    const cfg = await cfgRes.json();
    assert.equal(cfg.pciMode, 'tokenized');
    assert.equal(cfg.secretKey, undefined);

    // 2. Blocks raw PAN transmission to server
    const rawCardRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        listingId: 'blr-1',
        nights: 2,
        guests: 2,
        paymentMethod: 'card',
        cardNum: '4532000011111290',
      }),
    });
    assert.equal(rawCardRes.status, 400);

    // 3. Idempotent tokenized card intent + authoritative server pricing override
    const idemKey = 'idem_test_stripe_001';
    const tokenCardRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({
        listingId: 'blr-1',
        nights: 2,
        guests: 2,
        paymentMethod: 'card',
        cardLast4: '1290',
        cardBrand: 'Visa',
      }),
    });
    assert.equal(tokenCardRes.status, 201);
    const { intent } = await tokenCardRes.json();
    assert.equal(intent.methodDetail, 'Visa •••• 1290');

    const replayRes = await fetch(`${baseUrl}/api/payments/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
        'Idempotency-Key': idemKey,
      },
      body: JSON.stringify({
        listingId: 'blr-1',
        nights: 2,
        guests: 2,
        paymentMethod: 'card',
        cardLast4: '1290',
      }),
    });
    assert.equal(replayRes.status, 200);
    const replayData = await replayRes.json();
    assert.equal(replayData.idempotentReplay, true);
    assert.equal(replayData.intent.id, intent.id);

    // Tampered client totalInr: 1 MUST be overridden by server quote
    const confirmTamperRes = await fetch(`${baseUrl}/api/payments/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        intentId: intent.id,
        trip: {
          id: 'trp-sec-1',
          confirmationCode: 'ABIN5500',
          listing: { id: 'blr-1', pricePerNight: 1 },
          nights: 2,
          guests: 2,
          totalInr: 1,
          paidNowInr: 1,
        },
      }),
    });
    assert.equal(confirmTamperRes.status, 201);
    const confirmTamperData = await confirmTamperRes.json();
    assert.equal(confirmTamperData.trip.totalInr, intent.totalInr);
    assert.ok(confirmTamperData.trip.totalInr > 5000);

    // 4. Stripe Webhook HMAC verification & timestamp replay check
    const webhookSecret = 'whsec_test_verification_key';
    config.stripeWebhookSecret = webhookSecret;
    const nowTs = Math.floor(Date.now() / 1000);
    const eventPayload = JSON.stringify({
      id: 'evt_stripe_test_1',
      type: 'payment_intent.succeeded',
      data: { object: { id: intent.providerIntentId } },
    });
    const validSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${nowTs}.${eventPayload}`)
      .digest('hex');

    const badWebhook = await fetch(`${baseUrl}/api/payments/webhook/stripe`, {
      method: 'POST',
      headers: { 'Stripe-Signature': `t=${nowTs},v1=0000` },
      body: eventPayload,
    });
    assert.equal(badWebhook.status, 400);

    const goodWebhook = await fetch(`${baseUrl}/api/payments/webhook/stripe`, {
      method: 'POST',
      headers: { 'Stripe-Signature': `t=${nowTs},v1=${validSig}` },
      body: eventPayload,
    });
    assert.equal(goodWebhook.status, 200);
    const goodData = await goodWebhook.json();
    assert.equal(goodData.received, true);

    const dupWebhook = await fetch(`${baseUrl}/api/payments/webhook/stripe`, {
      method: 'POST',
      headers: { 'Stripe-Signature': `t=${nowTs},v1=${validSig}` },
      body: eventPayload,
    });
    assert.equal(dupWebhook.status, 200);
    const dupData = await dupWebhook.json();
    assert.equal(dupData.duplicate, true);

    // Expired timestamp > 300s is rejected
    const stale = verifyStripeWebhookSignature(
      eventPayload,
      `t=${nowTs - 600},v1=${validSig}`,
      webhookSecret
    );
    assert.equal(stale.valid, false);
  });
});
