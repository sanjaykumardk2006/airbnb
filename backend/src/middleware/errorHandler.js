import { sendError } from '../utils/http.js';

/**
 * Central Express error middleware ensuring every failure returns the same JSON shape.
 */
export function errorHandler(err, _req, res, _next) {
  if (res.headersSent || res.writableEnded) return;

  let statusCode = Number(err?.statusCode) || 500;
  let message = err?.message || 'Internal server error';

  if (err instanceof URIError) {
    statusCode = 400;
    message = 'Malformed URL parameter.';
  } else if (err instanceof SyntaxError && (err.type === 'entity.parse.failed' || statusCode === 500)) {
    statusCode = 400;
    message = 'Invalid JSON body';
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Payload too large';
  }

  sendError(res, statusCode, message, err?.details || null);
}
