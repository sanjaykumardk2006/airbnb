import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword } from '../utils/crypto.js';

export function normalizeEmail(email) {
  if (!email || typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function normalizePhone(phone) {
  if (!phone || typeof phone !== 'string') return '';
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  // Normalize 10-digit Indian numbers to +91XXXXXXXXXX
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _removed, ...safe } = user;
  return safe;
}

export class JsonDatabase {
  constructor(filePath) {
    this.filePath = filePath;
    this.writeQueue = Promise.resolve();
    this.initialized = false;
  }

  async ensureInitialized() {
    if (this.initialized) return;
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      const demoHash = await hashPassword('Airbnb@2026');
      const seed = {
        users: [
          {
            id: 'usr_demo_india',
            name: 'Aarav Mehta',
            email: 'demo@airbnb.co.in',
            phone: '+919876543210',
            contact: 'demo@airbnb.co.in',
            passwordHash: demoHash,
            createdAt: '2026-12-01T10:00:00.000Z',
          },
        ],
        wishlists: {
          usr_demo_india: ['blr-1', 'goa-1'],
        },
        trips: {
          usr_demo_india: [],
        },
      };
      await fs.writeFile(this.filePath, JSON.stringify(seed, null, 2), 'utf8');
    }
    this.initialized = true;
  }

  async read() {
    await this.ensureInitialized();
    const raw = await fs.readFile(this.filePath, 'utf8');
    return JSON.parse(raw);
  }

  mutate(fn) {
    const task = this.writeQueue.then(async () => {
      const data = await this.read();
      const result = await fn(data);
      const tmpPath = `${this.filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      await fs.rename(tmpPath, this.filePath);
      return result;
    });
    this.writeQueue = task.catch(() => {});
    return task;
  }

  async findUserByIdentifier(identifier) {
    const data = await this.read();
    const raw = String(identifier || '').trim();
    if (!raw) return null;

    if (raw.includes('@')) {
      const email = normalizeEmail(raw);
      return data.users.find((u) => u.email === email) || null;
    }

    const phone = normalizePhone(raw);
    return data.users.find((u) => u.phone === phone) || null;
  }

  async findUserById(userId) {
    const data = await this.read();
    return data.users.find((u) => u.id === userId) || null;
  }

  async createUser({ name, email, phone, passwordHash }) {
    return this.mutate((data) => {
      const normEmail = normalizeEmail(email);
      const normPhone = normalizePhone(phone);

      if (normEmail && data.users.some((u) => u.email === normEmail)) {
        const err = new Error('An account with this email already exists.');
        err.statusCode = 409;
        throw err;
      }
      if (normPhone && data.users.some((u) => u.phone === normPhone)) {
        const err = new Error('An account with this phone number already exists.');
        err.statusCode = 409;
        throw err;
      }

      const user = {
        id: `usr_${crypto.randomUUID().slice(0, 12)}`,
        name: name.trim(),
        email: normEmail || null,
        phone: normPhone || null,
        contact: normEmail || normPhone,
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      data.users.push(user);
      data.wishlists[user.id] = [];
      data.trips[user.id] = [];
      return sanitizeUser(user);
    });
  }

  async getUserResources(userId) {
    const data = await this.read();
    return {
      wishlist: data.wishlists[userId] || [],
      trips: data.trips[userId] || [],
    };
  }

  async setWishlist(userId, listingIds) {
    return this.mutate((data) => {
      const unique = Array.from(new Set(listingIds.filter((x) => typeof x === 'string')));
      data.wishlists[userId] = unique;
      return unique;
    });
  }

  async addTrip(userId, trip) {
    return this.mutate((data) => {
      if (!Array.isArray(data.trips[userId])) {
        data.trips[userId] = [];
      }
      data.trips[userId].unshift(trip);
      return data.trips[userId];
    });
  }
}
