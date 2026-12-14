import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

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
});
