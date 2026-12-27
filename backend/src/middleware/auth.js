import { config } from '../config.js';
import { verifyToken } from '../utils/crypto.js';
import { sendError } from '../utils/http.js';

export async function requireAuth(req, res, db) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    sendError(res, 401, 'Authentication required');
    return null;
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token, config.jwtSecret);
  if (!payload || !payload.sub) {
    sendError(res, 401, 'Invalid or expired session token');
    return null;
  }

  if (payload.jti && (await db.isTokenRevoked(payload.jti))) {
    sendError(res, 401, 'Session has been logged out');
    return null;
  }

  const user = await db.findUserById(payload.sub);
  if (!user) {
    sendError(res, 401, 'Account no longer exists');
    return null;
  }

  req.authPayload = payload;
  req.user = user;
  return user;
}

export async function optionalAuth(req, db) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token, config.jwtSecret);
  if (!payload || !payload.sub) return null;
  if (payload.jti && (await db.isTokenRevoked(payload.jti))) return null;
  return db.findUserById(payload.sub);
}

export function createAuthMiddleware(db) {
  return async (req, res, next) => {
    const user = await requireAuth(req, res, db);
    if (!user) return;
    next();
  };
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const role = req.user?.role === 'host' ? 'host' : 'guest';
    if (!allowedRoles.includes(role)) {
      return sendError(
        res,
        403,
        `Access restricted to ${allowedRoles.join(' or ')} accounts.`
      );
    }
    return next();
  };
}
