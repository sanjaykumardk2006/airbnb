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

  const user = await db.findUserById(payload.sub);
  if (!user) {
    sendError(res, 401, 'Account no longer exists');
    return null;
  }

  return user;
}
