import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';

const CITY_RATES = {
  Bengaluru: { nightly: 4100, lat: 12.9716, lng: 77.5946, sectionId: 'bengaluru' },
  'North Goa': { nightly: 7600, lat: 15.5736, lng: 73.76, sectionId: 'north-goa' },
  Mumbai: { nightly: 6800, lat: 19.076, lng: 72.8777, sectionId: 'mumbai' },
  'New Delhi': { nightly: 5100, lat: 28.5562, lng: 77.21, sectionId: 'south-delhi' },
  Lonavala: { nightly: 8400, lat: 18.7557, lng: 73.4091, sectionId: 'lonavala' },
  Jaipur: { nightly: 5400, lat: 26.9124, lng: 75.7873, sectionId: 'jaipur' },
};

export async function handleHostRoutes(req, res, url, db) {
  const { pathname, searchParams } = url;

  if (req.method === 'GET' && pathname === '/api/host/estimate') {
    const city = searchParams.get('city') || 'Bengaluru';
    const nights = Math.max(1, Math.min(30, Number(searchParams.get('nights') || 12)));
    const spaceType = searchParams.get('spaceType') || 'Entire place';

    const cfg = CITY_RATES[city] || CITY_RATES.Bengaluru;
    const nightly = Math.round(cfg.nightly * (spaceType === 'Entire place' ? 1 : 0.58));
    return sendJson(res, 200, {
      city,
      nights,
      spaceType,
      nightlyInr: nightly,
      monthlyEstimateInr: nightly * nights,
    });
  }

  if (req.method === 'POST' && pathname === '/api/host/listings') {
    const user = await requireAuth(req, res, db);
    if (!user) return true;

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
      reviewsCount: 1,
      isGuestFavourite: false,
      propertyType: body.propertyType || 'Flat',
      placeScope: spaceType,
      category: ['Design'],
      guests: Math.max(2, Number(body.guests || 2)),
      bedrooms,
      beds: bedrooms,
      bathrooms: Math.max(1, Number(body.bathrooms || 1)),
      instantBook: true,
      selfCheckIn: true,
      allowsPets: Boolean(body.allowsPets),
      freeCancellation: true,
      amenities: ['wifi', 'ac', 'kitchen', 'workspace'],
      coords: { lat: cfg.lat, lng: cfg.lng },
      host: {
        name: user.name,
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        isSuperhost: false,
        years: 1,
        languages: ['English', 'Hindi'],
        responseRate: '100%',
        responseTime: 'within an hour',
        bio: `Local host in ${city} welcoming guests with AirCover protection.`,
      },
      images: [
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
  }

  if (req.method === 'GET' && pathname === '/api/host/listings') {
    const user = await requireAuth(req, res, db);
    if (!user) return true;
    const listings = await db.getHostListings(user.id);
    return sendJson(res, 200, { listings });
  }

  if (req.method === 'GET' && pathname === '/api/host/earnings') {
    const user = await requireAuth(req, res, db);
    if (!user) return true;
    const earnings = await db.getHostEarnings(user.id);
    return sendJson(res, 200, { earnings });
  }

  const hostListingMatch = pathname.match(/^\/api\/host\/listings\/([^/]+)$/);
  if (hostListingMatch) {
    const user = await requireAuth(req, res, db);
    if (!user) return true;
    const listingId = safeDecodeParam(hostListingMatch[1]);

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      if (body.pricePerNight !== undefined && (!Number.isFinite(Number(body.pricePerNight)) || Number(body.pricePerNight) < 500)) {
        return sendError(res, 400, 'Nightly price must be at least ₹500.');
      }
      const listing = await db.updateHostListing(user.id, listingId, body);
      return sendJson(res, 200, { listing });
    }

    if (req.method === 'DELETE') {
      const result = await db.deleteHostListing(user.id, listingId);
      return sendJson(res, 200, result);
    }
  }

  return false;
}
