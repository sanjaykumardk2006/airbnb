import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 5000),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'airbnb-in-dev-secret-change-in-production',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  storageMode: process.env.STORAGE_MODE === 'memory' ? 'memory' : 'json',
  dataFile: process.env.DATA_FILE || path.join(backendRoot, 'data', 'db.json'),
  tokenTtlSeconds: 60 * 60 * 24 * 7, // 7 days
  rateLimitWindowMs: 60 * 1000,
  rateLimitMaxAuth: Number(process.env.RATE_LIMIT_MAX_AUTH || 40),
};
