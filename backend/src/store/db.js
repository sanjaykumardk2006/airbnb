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
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash: _removed, ...safe } = user;
  return safe;
}

const DEFAULT_BUDGET = {
  limitInr: 45000,
  defaultGstin: '',
  alertThresholdPct: 85,
};

const DEFAULT_COLLECTIONS = [
  { id: 'col-goa', name: 'Goa December', listingIds: ['goa-1'] },
  { id: 'col-blr', name: 'Bengaluru Workcations', listingIds: ['blr-1'] },
];

function buildInitialNotifications(name) {
  const now = new Date().toISOString();
  return [
    {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'price_drop',
      title: 'Price drop on your Bengaluru shortlist',
      body: 'Sunlit 2BHK Loft off 12th Main, Indiranagar is 12% lower for 12–14 Dec.',
      read: false,
      createdAt: now,
      targetListingId: 'blr-1',
    },
    {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'security',
      title: `Welcome to Airbnb India, ${name}`,
      body: 'AirCover 24×7 protection and UPI / NetBanking checkout are active on your account.',
      read: false,
      createdAt: now,
    },
  ];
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
        wishlists: { usr_demo_india: ['blr-1', 'goa-1'] },
        collections: { usr_demo_india: DEFAULT_COLLECTIONS },
        trips: { usr_demo_india: [] },
        notifications: { usr_demo_india: buildInitialNotifications('Aarav') },
        budgets: { usr_demo_india: { ...DEFAULT_BUDGET } },
        messages: { usr_demo_india: {} },
        customListings: [],
        customReviews: {},
        revokedTokens: [],
      };
      await fs.writeFile(this.filePath, JSON.stringify(seed, null, 2), 'utf8');
    }
    this.initialized = true;
  }

  async read() {
    await this.ensureInitialized();
    const raw = await fs.readFile(this.filePath, 'utf8');
    const parsed = JSON.parse(raw);
    parsed.wishlists ||= {};
    parsed.collections ||= {};
    parsed.trips ||= {};
    parsed.notifications ||= {};
    parsed.budgets ||= {};
    parsed.messages ||= {};
    parsed.customListings ||= [];
    parsed.customReviews ||= {};
    parsed.revokedTokens ||= [];
    return parsed;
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

  async isTokenRevoked(jti) {
    if (!jti) return false;
    const data = await this.read();
    return data.revokedTokens.some((t) => t.jti === jti);
  }

  async revokeToken(jti, exp) {
    if (!jti) return;
    const now = Math.floor(Date.now() / 1000);
    await this.mutate((data) => {
      data.revokedTokens = data.revokedTokens.filter((t) => !t.exp || t.exp > now);
      if (!data.revokedTokens.some((t) => t.jti === jti)) {
        data.revokedTokens.push({ jti, exp: exp || now + 604800 });
      }
    });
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
      data.collections[user.id] = [];
      data.trips[user.id] = [];
      data.notifications[user.id] = buildInitialNotifications(user.name.split(' ')[0]);
      data.budgets[user.id] = { ...DEFAULT_BUDGET };
      data.messages[user.id] = {};
      return sanitizeUser(user);
    });
  }

  async updateUserProfile(userId, { name, email, phone }) {
    return this.mutate((data) => {
      const idx = data.users.findIndex((u) => u.id === userId);
      if (idx === -1) {
        const err = new Error('Account not found.');
        err.statusCode = 404;
        throw err;
      }
      const user = data.users[idx];
      const nextEmail = email !== undefined ? normalizeEmail(email) || null : user.email;
      const nextPhone = phone !== undefined ? normalizePhone(phone) || null : user.phone;

      if (nextEmail && data.users.some((u) => u.id !== userId && u.email === nextEmail)) {
        const err = new Error('Email is already registered to another account.');
        err.statusCode = 409;
        throw err;
      }
      if (nextPhone && data.users.some((u) => u.id !== userId && u.phone === nextPhone)) {
        const err = new Error('Phone number is already registered to another account.');
        err.statusCode = 409;
        throw err;
      }

      const updated = {
        ...user,
        name: name ? name.trim() : user.name,
        email: nextEmail,
        phone: nextPhone,
        contact: nextEmail || nextPhone || user.contact,
        updatedAt: new Date().toISOString(),
      };
      data.users[idx] = updated;
      return sanitizeUser(updated);
    });
  }

  async updateUserPassword(userId, newHash) {
    return this.mutate((data) => {
      const idx = data.users.findIndex((u) => u.id === userId);
      if (idx === -1) {
        const err = new Error('Account not found.');
        err.statusCode = 404;
        throw err;
      }
      data.users[idx].passwordHash = newHash;
      data.users[idx].updatedAt = new Date().toISOString();
      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'security',
        title: 'Password updated',
        body: 'Your account password was changed successfully.',
        read: false,
        createdAt: new Date().toISOString(),
      });
      return { notifications: data.notifications[userId] };
    });
  }

  async getUserResources(userId) {
    const data = await this.read();
    return {
      wishlist: data.wishlists[userId] || [],
      collections: data.collections[userId] || [],
      trips: data.trips[userId] || [],
      notifications: data.notifications[userId] || [],
      budget: data.budgets[userId] || { ...DEFAULT_BUDGET },
      messages: data.messages[userId] || {},
    };
  }

  async setWishlist(userId, listingIds) {
    return this.mutate((data) => {
      const unique = Array.from(new Set(listingIds.filter((x) => typeof x === 'string')));
      data.wishlists[userId] = unique;
      return unique;
    });
  }

  async setCollections(userId, collections) {
    return this.mutate((data) => {
      data.collections[userId] = Array.isArray(collections) ? collections : [];
      return data.collections[userId];
    });
  }

  async addTrip(userId, trip) {
    return this.mutate((data) => {
      if (!Array.isArray(data.trips[userId])) {
        data.trips[userId] = [];
      }
      const created = {
        ...trip,
        status: trip.status || 'confirmed',
        userId,
        createdAt: new Date().toISOString(),
      };
      data.trips[userId].unshift(created);

      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'booking',
        title: `Booking confirmed · ${created.confirmationCode}`,
        body: `${created.listing.title} in ${created.listing.city} (${created.nights} night${
          created.nights > 1 ? 's' : ''
        }) is confirmed.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetPage: 'trips',
      });

      return {
        trips: data.trips[userId],
        notifications: data.notifications[userId],
      };
    });
  }

  async cancelTrip(userId, tripId) {
    return this.mutate((data) => {
      const list = data.trips[userId] || [];
      let target = null;
      data.trips[userId] = list.map((t) => {
        if (t.id === tripId) {
          target = { ...t, status: 'cancelled', cancelledAt: new Date().toISOString() };
          return target;
        }
        return t;
      });
      if (!target) {
        const err = new Error('Reservation not found.');
        err.statusCode = 404;
        throw err;
      }

      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'booking',
        title: `Reservation cancelled · ${target.confirmationCode}`,
        body: `Full refund for ${target.listing.title} has been initiated to your original payment method.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetPage: 'trips',
      });

      return {
        trips: data.trips[userId],
        notifications: data.notifications[userId],
      };
    });
  }

  async markNotificationRead(userId, notifId) {
    return this.mutate((data) => {
      const list = data.notifications[userId] || [];
      data.notifications[userId] = list.map((n) =>
        n.id === notifId ? { ...n, read: true } : n
      );
      return data.notifications[userId];
    });
  }

  async markAllNotificationsRead(userId) {
    return this.mutate((data) => {
      const list = data.notifications[userId] || [];
      data.notifications[userId] = list.map((n) => ({ ...n, read: true }));
      return data.notifications[userId];
    });
  }

  async deleteNotification(userId, notifId) {
    return this.mutate((data) => {
      const list = data.notifications[userId] || [];
      data.notifications[userId] = list.filter((n) => n.id !== notifId);
      return data.notifications[userId];
    });
  }

  async setBudget(userId, patch) {
    return this.mutate((data) => {
      const current = data.budgets[userId] || { ...DEFAULT_BUDGET };
      const limitInr = Number(patch.limitInr);
      const alertThresholdPct = Number(patch.alertThresholdPct);
      const next = {
        limitInr: Number.isFinite(limitInr) && limitInr >= 1000 ? Math.round(limitInr) : current.limitInr,
        defaultGstin:
          typeof patch.defaultGstin === 'string'
            ? patch.defaultGstin.trim().toUpperCase().slice(0, 15)
            : current.defaultGstin,
        alertThresholdPct:
          Number.isFinite(alertThresholdPct) && alertThresholdPct >= 50 && alertThresholdPct <= 100
            ? Math.round(alertThresholdPct)
            : current.alertThresholdPct,
      };
      data.budgets[userId] = next;
      return next;
    });
  }

  async addMessage(userId, listing, text) {
    return this.mutate((data) => {
      if (!data.messages[userId] || typeof data.messages[userId] !== 'object') {
        data.messages[userId] = {};
      }
      const threadId = `thread-${listing.id}`;
      const existing = data.messages[userId][threadId] || {
        threadId,
        listing,
        hostName: listing.host?.name || 'Host',
        hostAvatar: listing.host?.avatar || '',
        messages: [
          {
            id: 'm-welcome',
            sender: 'host',
            text: `Hi! Thanks for checking out ${listing.title}. Happy to help with dates or local tips.`,
            time: '10:15 am',
          },
        ],
      };

      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const guestMsg = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'guest',
        text: text.trim(),
        time: nowTime,
      };
      const hostReply = {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        sender: 'host',
        text: `Thanks for messaging! ${listing.title} is ready for your upcoming dates in ${listing.city}. Let me know your arrival time.`,
        time: nowTime,
      };

      data.messages[userId][threadId] = {
        ...existing,
        messages: [...existing.messages, guestMsg, hostReply],
      };

      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'message',
        title: `New message from ${existing.hostName}`,
        body: hostReply.text,
        read: false,
        createdAt: new Date().toISOString(),
        targetThreadId: threadId,
      });

      return {
        messages: data.messages[userId],
        notifications: data.notifications[userId],
      };
    });
  }

  async getCustomListings() {
    const data = await this.read();
    return data.customListings || [];
  }

  async addHostListing(userId, listing) {
    return this.mutate((data) => {
      const created = {
        ...listing,
        id: `host_${crypto.randomUUID().slice(0, 8)}`,
        ownerId: userId,
        createdAt: new Date().toISOString(),
      };
      data.customListings.unshift(created);
      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'booking',
        title: `Published “${created.title}”`,
        body: `Your listing in ${created.city} is now live on Airbnb India.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetListingId: created.id,
      });
      return {
        listing: created,
        notifications: data.notifications[userId],
      };
    });
  }

  async getCustomReviews(listingId) {
    const data = await this.read();
    return data.customReviews[listingId] || [];
  }

  async getAllCustomReviews() {
    const data = await this.read();
    return data.customReviews || {};
  }

  async addReview(listingId, review) {
    return this.mutate((data) => {
      if (!Array.isArray(data.customReviews[listingId])) {
        data.customReviews[listingId] = [];
      }
      const created = {
        id: `rev_${crypto.randomUUID().slice(0, 8)}`,
        ...review,
        date: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      };
      data.customReviews[listingId].unshift(created);
      return data.customReviews[listingId];
    });
  }
}
