import {
  ALL_LISTINGS,
  EXPERIENCES,
  EXPERIENCE_CATEGORIES,
  EXPERIENCE_SECTIONS,
  HOMES,
  HOME_CATEGORIES,
  HOME_SECTIONS,
  SERVICES,
  SERVICE_CATEGORIES,
  SERVICE_SECTIONS,
} from '../data/catalog.js';
import { FOOTER_INSPIRATION_TABS, SUGGESTED_DESTINATIONS } from '../data/destinations.js';
import { requireAuth } from '../middleware/auth.js';
import { readJsonBody, safeDecodeParam, sendError, sendJson } from '../utils/http.js';
import { escapeRegExp, parseOptionalNumber } from '../utils/validate.js';

function mergeListingReviews(listing, customReviewsMap) {
  const custom = customReviewsMap[listing.id] || [];
  if (custom.length === 0) return listing;
  const merged = [...custom, ...(listing.reviews || [])];
  const baseSum = (listing.rating || 4.9) * (listing.reviewsCount || 10);
  const customSum = custom.reduce((s, r) => s + Number(r.rating || 5), 0);
  const nextCount = (listing.reviewsCount || 0) + custom.length;
  const nextRating = Number(((baseSum + customSum) / Math.max(1, nextCount)).toFixed(2));
  return {
    ...listing,
    reviews: merged,
    reviewsCount: nextCount,
    rating: nextRating,
  };
}

function filterAndSortListings(pool, customReviewsMap, searchParams) {
  const where = (searchParams.get('where') || searchParams.get('q') || '').trim().toLowerCase();
  const category = searchParams.get('category');
  const minPrice = Number(searchParams.get('minPrice') || 0);
  const maxPrice = Number(searchParams.get('maxPrice') || Infinity);
  const guests = Number(searchParams.get('guests') || 0);
  const minBedrooms = Number(searchParams.get('minBedrooms') || 0);
  const minBeds = Number(searchParams.get('minBeds') || 0);
  const minBathrooms = Number(searchParams.get('minBathrooms') || 0);
  const propertyType = searchParams.get('propertyType');
  const propertyKindsRaw = searchParams.get('propertyKinds');
  const propertyKinds = propertyKindsRaw ? propertyKindsRaw.split(',').filter(Boolean) : [];
  const amenitiesRaw = searchParams.get('amenities');
  const amenities = amenitiesRaw ? amenitiesRaw.split(',').filter(Boolean) : [];
  const accessibilityRaw = searchParams.get('accessibility');
  const accessibility = accessibilityRaw ? accessibilityRaw.split(',').filter(Boolean) : [];
  const hostLangsRaw = searchParams.get('hostLanguages');
  const hostLanguages = hostLangsRaw ? hostLangsRaw.split(',').filter(Boolean) : [];
  const instantBook = searchParams.get('instantBook') === 'true';
  const selfCheckIn = searchParams.get('selfCheckIn') === 'true';
  const allowsPets = searchParams.get('allowsPets') === 'true';
  const freeCancellation = searchParams.get('freeCancellation') === 'true';
  const guestFavourite = searchParams.get('guestFavourite') === 'true';
  const isLuxeOnly = searchParams.get('isLuxeOnly') === 'true';
  const sort = searchParams.get('sort') || 'recommended';

  const north = searchParams.has('north') ? Number(searchParams.get('north')) : null;
  const south = searchParams.has('south') ? Number(searchParams.get('south')) : null;
  const east = searchParams.has('east') ? Number(searchParams.get('east')) : null;
  const west = searchParams.has('west') ? Number(searchParams.get('west')) : null;
  const hasBounds =
    Number.isFinite(north) &&
    Number.isFinite(south) &&
    Number.isFinite(east) &&
    Number.isFinite(west);

  const filtered = pool
    .filter((item) => {
      if (hasBounds && item.coords) {
        if (
          item.coords.lat > north ||
          item.coords.lat < south ||
          item.coords.lng > east ||
          item.coords.lng < west
        ) {
          return false;
        }
      }
      if (where) {
        const hay = `${item.city} ${item.neighborhood} ${item.title} ${item.fullTitle}`;
        const safeRegex = new RegExp(escapeRegExp(where), 'i');
        if (!safeRegex.test(hay)) return false;
      }
      if (category && category !== 'all' && !(item.category || []).includes(category)) return false;
      if (item.pricePerNight < minPrice || item.pricePerNight > maxPrice) return false;
      if (guests > 0 && item.guests < guests) return false;
      if (minBedrooms > 0 && (item.bedrooms || 0) < minBedrooms) return false;
      if (minBeds > 0 && (item.beds || 0) < minBeds) return false;
      if (minBathrooms > 0 && (item.bathrooms || 0) < minBathrooms) return false;
      if (propertyType && propertyType !== 'Any type' && (item.placeScope || item.propertyType) !== propertyType) {
        return false;
      }
      if (propertyKinds.length > 0 && !propertyKinds.includes(item.propertyType)) {
        return false;
      }
      if (instantBook && !item.instantBook) return false;
      if (selfCheckIn && !item.selfCheckIn) return false;
      if (allowsPets && !item.allowsPets) return false;
      if (freeCancellation && !item.freeCancellation) return false;
      if (guestFavourite && !item.isGuestFavourite) return false;
      if (isLuxeOnly && !(item.category || []).includes('Luxury')) return false;
      if (amenities.length > 0 && !amenities.every((a) => (item.amenities || []).includes(a))) {
        return false;
      }
      if (accessibility.length > 0 && !accessibility.every((a) => (item.accessibility || []).includes(a))) {
        return false;
      }
      if (hostLanguages.length > 0) {
        const langs = item.host?.languages || ['English'];
        if (!hostLanguages.some((l) => langs.includes(l))) return false;
      }
      return true;
    })
    .map((item) => mergeListingReviews(item, customReviewsMap));

  if (sort === 'price_asc') {
    filtered.sort((a, b) => a.pricePerNight - b.pricePerNight);
  } else if (sort === 'price_desc') {
    filtered.sort((a, b) => b.pricePerNight - a.pricePerNight);
  } else if (sort === 'rating') {
    filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  return { filtered, bounds: hasBounds ? { north, south, east, west } : null };
}

export async function handleListingRoutes(req, res, url, db) {
  const { pathname, searchParams } = url;

  if (req.method === 'GET' && pathname === '/api/destinations') {
    return sendJson(res, 200, {
      suggested: SUGGESTED_DESTINATIONS,
      inspirationTabs: FOOTER_INSPIRATION_TABS,
    });
  }

  if (req.method === 'GET' && (pathname === '/api/listings' || pathname === '/api/map/listings')) {
    const numericChecks = [
      parseOptionalNumber(searchParams.get('minPrice'), 'minPrice', { min: 0 }),
      parseOptionalNumber(searchParams.get('maxPrice'), 'maxPrice', { min: 0 }),
      parseOptionalNumber(searchParams.get('guests'), 'guests', { min: 0, max: 50 }),
      parseOptionalNumber(searchParams.get('minBedrooms'), 'minBedrooms', { min: 0, max: 50 }),
      parseOptionalNumber(searchParams.get('minBeds'), 'minBeds', { min: 0, max: 50 }),
      parseOptionalNumber(searchParams.get('minBathrooms'), 'minBathrooms', { min: 0, max: 50 }),
      parseOptionalNumber(searchParams.get('north'), 'north', { min: -90, max: 90 }),
      parseOptionalNumber(searchParams.get('south'), 'south', { min: -90, max: 90 }),
      parseOptionalNumber(searchParams.get('east'), 'east', { min: -180, max: 180 }),
      parseOptionalNumber(searchParams.get('west'), 'west', { min: -180, max: 180 }),
    ];
    const invalidNumeric = numericChecks.find((c) => !c.valid);
    if (invalidNumeric) {
      return sendError(res, 400, invalidNumeric.error);
    }

    const [customListings, customReviewsMap] = await Promise.all([
      db.getCustomListings(),
      db.getAllCustomReviews(),
    ]);

    const pillar = searchParams.get('pillar');
    let pool = [...customListings, ...ALL_LISTINGS];
    if (pillar === 'homes') pool = [...customListings.filter((x) => x.pillar === 'homes'), ...HOMES];
    else if (pillar === 'experiences') pool = EXPERIENCES;
    else if (pillar === 'services') pool = SERVICES;

    const { filtered, bounds } = filterAndSortListings(pool, customReviewsMap, searchParams);

    if (pathname === '/api/map/listings') {
      const prices = filtered.map((x) => Number(x.pricePerNight || 0)).filter(Boolean);
      const citySet = Array.from(new Set(filtered.map((x) => x.city).filter(Boolean)));
      return sendJson(res, 200, {
        listings: filtered,
        bounds,
        viewportSummary: {
          count: filtered.length,
          minPriceInr: prices.length ? Math.min(...prices) : 0,
          maxPriceInr: prices.length ? Math.max(...prices) : 0,
          avgPriceInr: prices.length
            ? Math.round(prices.reduce((s, p) => s + p, 0) / prices.length)
            : 0,
          cities: citySet,
        },
      });
    }

    return sendJson(res, 200, {
      listings: filtered,
      categories: {
        homes: HOME_CATEGORIES,
        experiences: EXPERIENCE_CATEGORIES,
        services: SERVICE_CATEGORIES,
      },
      sections: {
        homes: HOME_SECTIONS,
        experiences: EXPERIENCE_SECTIONS,
        services: SERVICE_SECTIONS,
      },
      total: filtered.length,
    });
  }

  const reviewMatch = pathname.match(/^\/api\/listings\/([^/]+)\/reviews$/);
  if (req.method === 'POST' && reviewMatch) {
    const user = await requireAuth(req, res, db);
    if (!user) return true;

    const listingId = safeDecodeParam(reviewMatch[1]);
    const customListings = await db.getCustomListings();
    const target = [...customListings, ...ALL_LISTINGS].find((x) => x.id === listingId);
    if (!target) {
      return sendError(res, 404, 'Listing not found.');
    }

    const body = await readJsonBody(req);
    const rating = Number(body.rating);
    const text = String(body.text || '').trim();
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return sendError(res, 400, 'Rating must be between 1 and 5.');
    }
    if (text.length < 5) {
      return sendError(res, 400, 'Please write a review (at least 5 characters).');
    }

    const customReviews = await db.addReview(listingId, {
      author: user.name,
      city: String(body.city || 'India').trim(),
      rating,
      text,
    });

    const updated = mergeListingReviews(target, { [listingId]: customReviews });
    return sendJson(res, 201, { listing: updated });
  }

  const reportMatch = pathname.match(/^\/api\/listings\/([^/]+)\/report$/);
  if (req.method === 'POST' && reportMatch) {
    const user = await requireAuth(req, res, db);
    if (!user) return true;

    const listingId = safeDecodeParam(reportMatch[1]);
    const customListings = await db.getCustomListings();
    const target = [...customListings, ...ALL_LISTINGS].find((x) => x.id === listingId);
    if (!target) {
      return sendError(res, 404, 'Listing not found.');
    }

    const body = await readJsonBody(req);
    const reason = String(body.reason || '').trim();
    const details = String(body.details || '').trim();
    if (reason.length < 3) {
      return sendError(res, 400, 'Please select a reason for reporting this listing.');
    }

    const report = await db.addReport({
      listingId,
      reason,
      details,
      reporterId: user.id,
    });
    return sendJson(res, 201, { report });
  }

  const singleMatch = pathname.match(/^\/api\/listings\/([^/]+)$/);
  if (req.method === 'GET' && singleMatch) {
    const listingId = safeDecodeParam(singleMatch[1]);
    const [customListings, customReviews] = await Promise.all([
      db.getCustomListings(),
      db.getCustomReviews(listingId),
    ]);
    const item = [...customListings, ...ALL_LISTINGS].find((x) => x.id === listingId);
    if (!item) {
      return sendError(res, 404, 'Listing not found.');
    }
    return sendJson(res, 200, {
      listing: mergeListingReviews(item, { [listingId]: customReviews }),
    });
  }

  return false;
}
