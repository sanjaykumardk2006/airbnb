import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { normalizeEmail, normalizePhone, sanitizeUser } from '../store/db.js';
import { hashPassword, signToken, verifyPassword } from '../utils/crypto.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleAuthRoutes(req, res, pathname, db) {
  if (req.method === 'POST' && pathname === '/api/auth/signup') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);
    const password = String(body.password || '');

    if (name.length < 2) {
      return sendError(res, 400, 'Please enter your full name (at least 2 characters).');
    }
    if (!email && !phone) {
      return sendError(res, 400, 'Please provide a valid email address or mobile number.');
    }
    if (email && !EMAIL_RE.test(email)) {
      return sendError(res, 400, 'Please enter a valid email address.');
    }
    if (phone && phone.replace(/[^\d]/g, '').length < 10) {
      return sendError(res, 400, 'Please enter a valid 10-digit mobile number.');
    }
    if (password.length < 8) {
      return sendError(res, 400, 'Password must be at least 8 characters long.');
    }

    const passwordHash = await hashPassword(password);
    const user = await db.createUser({ name, email, phone, passwordHash });
    const token = signToken({ sub: user.id, contact: user.contact }, config.jwtSecret, config.tokenTtlSeconds);
    const resources = await db.getUserResources(user.id);

    return sendJson(res, 201, {
      token,
      user,
      wishlist: resources.wishlist,
      trips: resources.trips,
    });
  }

  if (req.method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJsonBody(req);
    const identifier = String(body.identifier || body.email || body.phone || '').trim();
    const password = String(body.password || '');

    if (!identifier || !password) {
      return sendError(res, 400, 'Email/phone and password are required.');
    }

    const userRecord = await db.findUserByIdentifier(identifier);
    if (!userRecord) {
      return sendError(res, 401, 'Invalid email/phone or password.');
    }

    const matches = await verifyPassword(password, userRecord.passwordHash);
    if (!matches) {
      return sendError(res, 401, 'Invalid email/phone or password.');
    }

    const user = sanitizeUser(userRecord);
    const token = signToken({ sub: user.id, contact: user.contact }, config.jwtSecret, config.tokenTtlSeconds);
    const resources = await db.getUserResources(user.id);

    return sendJson(res, 200, {
      token,
      user,
      wishlist: resources.wishlist,
      trips: resources.trips,
    });
  }

  if (req.method === 'GET' && pathname === '/api/auth/me') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return;
    const resources = await db.getUserResources(userRecord.id);
    return sendJson(res, 200, {
      user: sanitizeUser(userRecord),
      wishlist: resources.wishlist,
      trips: resources.trips,
    });
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    return sendJson(res, 200, { ok: true });
  }

  return false;
}
