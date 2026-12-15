import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { normalizeEmail, normalizePhone, sanitizeUser } from '../store/db.js';
import { hashPassword, signToken, verifyPassword, verifyToken } from '../utils/crypto.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';
import fetch from 'node-fetch';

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
      ...resources,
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
      ...resources,
    });
  }

  if (req.method === 'GET' && pathname === '/api/auth/me') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return true;
    const resources = await db.getUserResources(userRecord.id);
    return sendJson(res, 200, {
      user: sanitizeUser(userRecord),
      ...resources,
    });
  }

  if (req.method === 'PATCH' && pathname === '/api/auth/profile') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return true;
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

    const updatedUser = await db.updateUserProfile(userRecord.id, { name, email, phone, avatar, bio, location });
    return sendJson(res, 200, { user: updatedUser });
  }

  if (req.method === 'POST' && pathname === '/api/auth/change-password') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return true;
    const body = await readJsonBody(req);
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (!currentPassword || newPassword.length < 8) {
      return sendError(res, 400, 'Current password and a new password (min 8 chars) are required.');
    }
    const valid = await verifyPassword(currentPassword, userRecord.passwordHash);
    if (!valid) {
      return sendError(res, 401, 'Current password is incorrect.');
    }

    const nextHash = await hashPassword(newPassword);
    const result = await db.updateUserPassword(userRecord.id, nextHash);
    return sendJson(res, 200, { ok: true, notifications: result.notifications });
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      const payload = verifyToken(token, config.jwtSecret);
      if (payload?.jti) {
        await db.revokeToken(payload.jti, payload.exp);
      }
    }
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/payments/intent') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return true;
    const body = await readJsonBody(req);
    const amount = Number(body.amount || 0);
    const currency = body.currency || 'INR';
    const receipt = body.receipt || `receipt_${userRecord.id}_${Date.now()}`;

    try {
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Basic ' + Buffer.from(config.razorpayKeyId + ':' + config.razorpayKeySecret).toString('base64'),
        },
        body: JSON.stringify({
          amount: amount * 100, // Razorpay expects amount in smallest currency unit
          currency,
          receipt,
        }),
      });

      const data = await response.json();
      return sendJson(res, 200, { orderId: data.id, currency, amount: amount * 100 });
    } catch (err) {
      return sendError(res, 500, 'Payment gateway error. Please try again.');
    }
  }

  if (req.method === 'POST' && pathname === '/api/payments/confirm') {
    const userRecord = await requireAuth(req, res, db);
    if (!userRecord) return true;
    const body = await readJsonBody(req);
    const { orderId, paymentId, signature } = body;

    // Verify signature
    const shasum = crypto.createHmac('sha256', config.razorpayKeySecret);
    shasum.update(orderId + '|' + paymentId);
    const digest = shasum.digest('hex');

    if (digest === signature) {
      // Payment verified - create trip
      const tripPayload = {
        listingId: body.listingId,
        checkIn: body.checkIn,
        checkOut: body.checkOut,
        nights: body.nights,
        guests: body.guests,
        payMethod: body.payMethod || 'upi',
        totalInr: body.totalInr,
        paidNowInr: body.paidNowInr,
      };

      const result = await db.confirmPaymentAndCreateTrip(userRecord.id, {
        intentId: body.orderId,
        tripPayload,
      });
      return sendJson(res, 200, { ok: true, trip: result.trip });
    } else {
      return sendError(res, 400, 'Invalid payment signature.');
    }
  }

  return false;
}
