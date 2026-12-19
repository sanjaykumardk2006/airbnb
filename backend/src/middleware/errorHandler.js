import { sendError } from '../utils/http.js';

/**
 * Central API error middleware ensuring every failure returns the same JSON shape.
 */
export function errorHandler(err, _req, res) {
  if (res.writableEnded) return true;

  let statusCode = Number(err?.statusCode) || 500;
  let message = err?.message || 'Internal server error';

  if (err instanceof URIError) {
    statusCode = 400;
    message = 'Malformed URL parameter.';
  } else if (err instanceof SyntaxError && statusCode === 500) {
    statusCode = 400;
    message = 'Invalid JSON payload.';
  }

  return sendError(res, statusCode, message, err?.details || null);
}
