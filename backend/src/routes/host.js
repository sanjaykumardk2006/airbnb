import express from 'express';
import { createAuthMiddleware, requireRole } from '../middleware/auth.js';
import { readJsonBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';

const CITY_RATES = {
  Bengaluru: { nightly: 4100, lat: 12.9716, lng: 77.5946, sectionId: 'bengaluru' },
  'North Goa': { nightly: 7600, lat: 15.5736, lng: 73.76, sectionId: 'north-goa' },
  Mumbai: { nightly: 6800, lat: 19.076, lng: 72.8777, sectionId: 'mumbai' },
  'New Delhi': { nightly: 5100, lat: 28.5562, lng: 77.21, sectionId: 'south-delhi' },
  Lonavala: { nightly: 8400, lat: 18.7557, lng: 73.4091, sectionId: 'lonavala' },
  Jaipur: { nightly: 5400, lat: 26.9124, lng: 75.7873, sectionId: 'jaipur' },
};

export function createHostRouter(db) {
  const router = express.Router();
  const requireUser = createAuthMiddleware(db);
  const requireHost = requireRole('host');

  router.get('/estimate', (req, res) => {
    const city = String(req.query.city || 'Bengaluru');
    const nights = Math.max(1, Math.min(30, Number(req.query.nights || 12)));
    const spaceType = String(req.query.spaceType || 'Entire place');

    const cfg = CITY_RATES[city] || CITY_RATES.Bengaluru;
    const nightly = Math.round(cfg.nightly * (spaceType === 'Entire place' ? 1 : 0.58));
    return sendJson(res, 200, {
      city,
      nights,
      spaceType,
      nightlyInr: nightly,
      monthlyEstimateInr: nightly * nights,
    });
  });

  // Publishing a home promotes a guest account cleanly to 'host' role
  router.post('/listings', requireUser, async (req, res) => {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const city = String(body.city || 'Bengaluru').trim();
    const neighborhood = String(body.neighborhood || 'Central').trim();
    const pricePerNight = Number(body.pricePerNight);

    if (title.length < 4) {
      return sendError(res, 400, 'Please enter a listing title (at least 4 characters).');
    }
    if (!Number.isFinite(pricePerNight) || pricePerNight < 500) {
      return sendError(res, 400, 'Nightly price must be at least ₹500.');
    }

    const cfg = CITY_RATES[city] || CITY_RATES.Bengaluru;
    const spaceType = body.spaceType === 'Private room' ? 'Room' : 'Entire home';
    const bedrooms = Math.max(1, Number(body.bedrooms || 1));
    const user = req.user;

    const newListing = {
      pillar: 'homes',
      sectionId: cfg.sectionId,
      city,
      neighborhood,
      title,
      fullTitle: `${title} · Hosted by ${user.name}`,
      dateLabel: '12–14 Dec',
      nights: 2,
      pricePerNight: Math.round(pricePerNight),
      rating: 5.0,
      reviewsCount: 0,
      isGuestFavourite: false,
      propertyType: body.propertyType || 'Flat',
      placeScope: spaceType,
      category: ['Design'],
      guests: Math.max(2, Number(body.guests || 2)),
      bedrooms,
      beds: bedrooms,
      bathrooms: Math.max(1, Number(body.bathrooms || 1)),
      instantBook: body.instantBook !== false,
      selfCheckIn: true,
      allowsPets: Boolean(body.allowsPets),
      freeCancellation: true,
      amenities:
        Array.isArray(body.amenities) && body.amenities.length > 0
          ? body.amenities.filter((a) => typeof a === 'string')
          : ['wifi', 'ac', 'kitchen', 'workspace'],
      coords: { lat: cfg.lat, lng: cfg.lng },
      host: {
        name: user.name,
        avatar:
          user.avatar ||
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        isSuperhost: false,
        years: 1,
        languages: ['English', 'Hindi'],
        responseRate: '100%',
        responseTime: 'within an hour',
        bio: user.bio || `Local host in ${city} welcoming guests with AirCover protection.`,
      },
      images:
        Array.isArray(body.images) && body.images.length > 0
          ? body.images.filter((u) => typeof u === 'string' && u.startsWith('http'))
          : [
              'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
              'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=900&q=80',
              'https://images.unsplash.com/photo-1556912172-45b7abe8b7e1?auto=format&fit=crop&w=900&q=80',
              'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=900&q=80',
              'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
            ],
      description:
        String(body.description || '').trim() ||
        `Thoughtfully curated ${spaceType.toLowerCase()} in ${neighborhood}, ${city} with fast Wi-Fi and self check-in.`,
      sleepRooms: [{ room: 'Bedroom 1', beds: '1 queen bed' }],
      reviews: [],
    };

    const result = await db.addHostListing(user.id, newListing);
    return sendJson(res, 201, result);
  });

  router.get('/listings', requireUser, requireHost, async (req, res) => {
    const listings = await db.getHostListings(req.user.id);
    return sendJson(res, 200, { listings });
  });

  router.get('/earnings', requireUser, requireHost, async (req, res) => {
    const earnings = await db.getHostEarnings(req.user.id);
    return sendJson(res, 200, { earnings });
  });

  router.get('/bookings', requireUser, requireHost, async (req, res) => {
    const bookings = await db.getHostBookings(req.user.id);
    return sendJson(res, 200, { bookings });
  });

  router.patch('/listings/:id', requireUser, requireHost, async (req, res) => {
    const listingId = safeDecodeParam(req.params.id);
    const body = await readJsonBody(req);
    if (
      body.pricePerNight !== undefined &&
      (!Number.isFinite(Number(body.pricePerNight)) || Number(body.pricePerNight) < 500)
    ) {
      return sendError(res, 400, 'Nightly price must be at least ₹500.');
    }
    const listing = await db.updateHostListing(req.user.id, listingId, body);
    return sendJson(res, 200, { listing });
  });

  router.delete('/listings/:id', requireUser, requireHost, async (req, res) => {
    const listingId = safeDecodeParam(req.params.id);
    const result = await db.deleteHostListing(req.user.id, listingId);
    return sendJson(res, 200, result);
  });

  return router;
}
