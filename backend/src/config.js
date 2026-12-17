import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');

function loadEnvFile(envPath) {
  try {
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore unreadable .env files
  }
}

loadEnvFile(path.join(backendRoot, '.env'));

const mongoUri = (process.env.MONGODB_URI || '').trim();
const explicitMode = (process.env.STORAGE_MODE || '').trim().toLowerCase();

let storageMode = 'json';
if (explicitMode === 'memory' || explicitMode === 'json' || explicitMode === 'mongodb') {
  storageMode = explicitMode;
} else if (mongoUri) {
  storageMode = 'mongodb';
}

export const config = {
  port: Number(process.env.PORT || 5000),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'airbnb-in-dev-secret-change-in-production',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  storageMode,
  mongoUri,
  mongoDbName: (process.env.MONGODB_DB_NAME || 'airbnb_india').trim(),
  dataFile: process.env.DATA_FILE || path.join(backendRoot, 'data', 'db.json'),
  tokenTtlSeconds: 60 * 60 * 24 * 7, // 7 days
  rateLimitWindowMs: 60 * 1000,
  rateLimitMaxAuth: Number(process.env.RATE_LIMIT_MAX_AUTH || 40),
  rateLimitMaxPayments: Number(process.env.RATE_LIMIT_MAX_PAYMENTS || 25),
  stripeSecretKey: (process.env.STRIPE_SECRET_KEY || '').trim(),
  stripePublishableKey: (process.env.STRIPE_PUBLISHABLE_KEY || '').trim(),
  stripeWebhookSecret: (process.env.STRIPE_WEBHOOK_SECRET || '').trim(),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
};
