import express from 'express';
import { config } from '../config.js';
import { createAuthMiddleware, requireAuth } from '../middleware/auth.js';
import { normalizeEmail, normalizePhone, sanitizeUser } from '../store/db.js';
import { hashPassword, signToken, verifyPassword, verifyToken } from '../utils/crypto.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthRouter(db) {
  const router = express.Router();
  const requireUser = createAuthMiddleware(db);

  router.post('/signup', async (req, res) => {
    const body = await readJsonBody(req);
    if (
      (body.name !== undefined && typeof body.name !== 'string') ||
      (body.email !== undefined && body.email !== null && typeof body.email !== 'string') ||
      (body.phone !== undefined && body.phone !== null && typeof body.phone !== 'string') ||
      (body.password !== undefined && typeof body.password !== 'string')
    ) {
      return sendError(res, 400, 'Invalid field types in signup payload.');
    }
    const name = String(body.name || '').trim();
    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);
    const password = String(body.password || '');
    const role = body.role === 'host' ? 'host' : 'guest';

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
    const user = await db.createUser({ name, email, phone, role, passwordHash });
    const token = signToken(
      { sub: user.id, contact: user.contact, role: user.role },
      config.jwtSecret,
      config.tokenTtlSeconds
    );
    const resources = await db.getUserResources(user.id);

    return sendJson(res, 201, {
      token,
      user,
      ...resources,
    });
  });

  router.post('/login', async (req, res) => {
    const body = await readJsonBody(req);
    const rawId = body.identifier ?? body.email ?? body.phone;
    if (
      (rawId !== undefined && typeof rawId !== 'string') ||
      (body.password !== undefined && typeof body.password !== 'string')
    ) {
      return sendError(res, 400, 'Email/phone and password must be valid text values.');
    }
    const identifier = String(rawId || '').trim();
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
    const token = signToken(
      { sub: user.id, contact: user.contact, role: user.role },
      config.jwtSecret,
      config.tokenTtlSeconds
    );
    const resources = await db.getUserResources(user.id);

    return sendJson(res, 200, {
      token,
      user,
      ...resources,
    });
  });

  router.get('/me', requireUser, async (req, res) => {
    const resources = await db.getUserResources(req.user.id);
    return sendJson(res, 200, {
      user: sanitizeUser(req.user),
      ...resources,
    });
  });

  router.patch('/profile', requireUser, async (req, res) => {
    const body = await readJsonBody(req);
    const name = body.name !== undefined ? String(body.name).trim() : undefined;
    const email = body.email !== undefined ? normalizeEmail(body.email) : undefined;
    const phone = body.phone !== undefined ? normalizePhone(body.phone) : undefined;
    const avatar = body.avatar;
    const bio = body.bio;
    const location = body.location;

    if (name !== undefined && name.length < 2) {
      return sendError(res, 400, 'Name must be at least 2 characters long.');
    }
    if (email && !EMAIL_RE.test(email)) {
      return sendError(res, 400, 'Please enter a valid email address.');
    }
    if (phone && phone.replace(/[^\d]/g, '').length < 10) {
      return sendError(res, 400, 'Please enter a valid 10-digit phone number.');
    }

    const updatedUser = await db.updateUserProfile(req.user.id, {
      name,
      email,
      phone,
      avatar,
      bio,
      location,
    });
    return sendJson(res, 200, { user: updatedUser });
  });

  router.patch('/role', requireUser, async (req, res) => {
    const body = await readJsonBody(req);
    const nextRole = body.role === 'host' || body.role === 'guest' ? body.role : '';
    if (!nextRole) {
      return sendError(res, 400, 'Role must be either "guest" or "host".');
    }
    const updatedUser = await db.setUserRole(req.user.id, nextRole);
    return sendJson(res, 200, { user: updatedUser });
  });

  router.post('/change-password', requireUser, async (req, res) => {
    const body = await readJsonBody(req);
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (!currentPassword || newPassword.length < 8) {
      return sendError(res, 400, 'Current password and a new password (min 8 chars) are required.');
    }
    const valid = await verifyPassword(currentPassword, req.user.passwordHash);
    if (!valid) {
      return sendError(res, 401, 'Current password is incorrect.');
    }

    const nextHash = await hashPassword(newPassword);
    const result = await db.updateUserPassword(req.user.id, nextHash);
    return sendJson(res, 200, { ok: true, notifications: result.notifications });
  });

  router.post('/logout', async (req, res) => {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      const payload = verifyToken(token, config.jwtSecret);
      if (payload?.jti) {
        await db.revokeToken(payload.jti, payload.exp);
      }
    }
    return sendJson(res, 200, { ok: true });
  });

  return router;
}

export async function handleAuthRoutes(req, res, pathname, db) {
  // Retained for backward compatibility if called directly
  if (!pathname.startsWith('/api/auth/')) return false;
  if (pathname === '/api/auth/me') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return true;
    const resources = await db.getUserResources(userRecord.id);
    return sendJson(res, 200, { user: sanitizeUser(userRecord), ...resources });
  }
  return false;
}
