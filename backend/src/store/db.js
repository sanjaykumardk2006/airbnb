import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { ALL_LISTINGS } from '../data/catalog.js';
import {
  buildInitialNotifications,
  DEFAULT_BUDGET,
  DEFAULT_PREFERENCES,
  normalizeEmail,
  normalizePhone,
  sanitizeUser,
} from './helpers.js';
import { MongoDatabase } from './mongoDb.js';

export { normalizeEmail, normalizePhone, sanitizeUser };

export function createDatabase({ storageMode = 'json', dataFile, mongoUri, mongoDbName } = {}) {
  if (storageMode === 'mongodb') {
    return new MongoDatabase(mongoUri, { dbName: mongoDbName });
  }
  return new JsonDatabase(dataFile, { storageMode });
}

export class JsonDatabase {
  constructor(filePath, { storageMode = 'json' } = {}) {
    this.filePath = filePath;
    this.storageMode = storageMode === 'memory' ? 'memory' : 'json';
    this.memoryData = null;
    this.writeQueue = Promise.resolve();
    this.initialized = false;
  }

  async buildSeedData() {
    return {
      users: [],
      wishlists: {},
      collections: {},
      trips: {},
      notifications: {},
      budgets: {},
      preferences: {},
      messages: {},
      payments: {},
      paymentIntents: {},
      customListings: [],
      customReviews: {},
      reports: [],
      supportTickets: [],
      webhookEvents: [],
      revokedTokens: [],
    };
  }

  normalizeData(parsed) {
    parsed.wishlists ||= {};
    parsed.collections ||= {};
    parsed.trips ||= {};
    parsed.notifications ||= {};
    parsed.budgets ||= {};
    parsed.preferences ||= {};
    parsed.messages ||= {};
    parsed.payments ||= {};
    parsed.paymentIntents ||= {};
    parsed.customListings ||= [];
    parsed.customReviews ||= {};
    parsed.reports ||= [];
    parsed.supportTickets ||= [];
    parsed.webhookEvents ||= [];
    parsed.revokedTokens ||= [];
    return parsed;
  }

  async ensureInitialized() {
    if (this.initialized) return;
    if (this.storageMode === 'memory') {
      if (!this.memoryData) {
        this.memoryData = await this.buildSeedData();
      }
      this.initialized = true;
      return;
    }
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      const seed = await this.buildSeedData();
      await fs.writeFile(this.filePath, JSON.stringify(seed, null, 2), 'utf8');
    }
    this.initialized = true;
  }

  async read() {
    await this.ensureInitialized();
    if (this.storageMode === 'memory') {
      return this.normalizeData(structuredClone(this.memoryData));
    }
    const raw = await fs.readFile(this.filePath, 'utf8');
    return this.normalizeData(JSON.parse(raw));
  }

  mutate(fn) {
    const task = this.writeQueue.then(async () => {
      const data = await this.read();
      const result = await fn(data);
      if (this.storageMode === 'memory') {
        this.memoryData = data;
        return result;
      }
      const tmpPath = `${this.filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      await fs.rename(tmpPath, this.filePath);
      return result;
    });
    this.writeQueue = task.catch(() => {});
    return task;
  }

  async ping() {
    await this.ensureInitialized();
    return true;
  }

  async close() {
    this.initialized = false;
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

  async createUser({ name, email, phone, role = 'guest', passwordHash }) {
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
        role: role === 'host' ? 'host' : 'guest',
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      data.users.push(user);
      data.wishlists[user.id] = [];
      data.collections[user.id] = [];
      data.trips[user.id] = [];
      data.notifications[user.id] = buildInitialNotifications(user.name.split(' ')[0]);
      data.budgets[user.id] = { ...DEFAULT_BUDGET };
      data.preferences[user.id] = { ...DEFAULT_PREFERENCES };
      data.messages[user.id] = {};
      data.payments[user.id] = [];
      return sanitizeUser(user);
    });
  }

  async setUserRole(userId, role) {
    if (role !== 'guest' && role !== 'host') {
      const err = new Error('Role must be either "guest" or "host".');
      err.statusCode = 400;
      throw err;
    }
    return this.mutate((data) => {
      const idx = data.users.findIndex((u) => u.id === userId);
      if (idx === -1) {
        const err = new Error('Account not found.');
        err.statusCode = 404;
        throw err;
      }
      data.users[idx] = {
        ...data.users[idx],
        role,
        updatedAt: new Date().toISOString(),
      };
      return sanitizeUser(data.users[idx]);
    });
  }

  async updateUserProfile(userId, { name, email, phone, avatar, bio, location }) {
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
        avatar: avatar !== undefined ? avatar : user.avatar,
        bio: bio !== undefined ? bio : user.bio,
        location: location !== undefined ? location : user.location,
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
      preferences: data.preferences[userId] || { ...DEFAULT_PREFERENCES },
      messages: data.messages[userId] || {},
      payments: data.payments[userId] || [],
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

      const refundAmount = Number(target.paidNowInr ?? target.totalInr ?? 0);
      if (refundAmount > 0) {
        if (!Array.isArray(data.payments[userId])) {
          data.payments[userId] = [];
        }
        data.payments[userId].unshift({
          id: `txn_${crypto.randomUUID().slice(0, 10)}`,
          tripId: target.id,
          confirmationCode: target.confirmationCode,
          listingTitle: target.listing?.title || 'Stay',
          type: 'refund',
          provider: target.paymentProvider || 'simulator',
          method: target.payMethod || target.paymentMethod || 'upi',
          methodDetail: target.methodDetail || '',
          amountInr: refundAmount,
          status: 'refunded',
          createdAt: new Date().toISOString(),
        });
      }

      return {
        trips: data.trips[userId],
        notifications: data.notifications[userId],
        payments: data.payments[userId] || [],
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

  async getListings({ pillar } = {}) {
    const custom = await this.getCustomListings();
    const combined = [...custom, ...ALL_LISTINGS];
    return pillar ? combined.filter((x) => x.pillar === pillar) : combined;
  }

  async getListingById(id) {
    if (!id) return null;
    const custom = await this.getCustomListings();
    return [...custom, ...ALL_LISTINGS].find((x) => x.id === id) || null;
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
      const uIdx = data.users.findIndex((u) => u.id === userId);
      let updatedUser = null;
      if (uIdx !== -1 && data.users[uIdx].role !== 'host') {
        data.users[uIdx] = { ...data.users[uIdx], role: 'host', updatedAt: new Date().toISOString() };
        updatedUser = sanitizeUser(data.users[uIdx]);
      } else if (uIdx !== -1) {
        updatedUser = sanitizeUser(data.users[uIdx]);
      }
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
        user: updatedUser,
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

  async hasBookingForListing(userId, listingId) {
    if (!userId || !listingId) return false;
    const data = await this.read();
    const list = data.trips[userId] || [];
    return list.some((t) => t.status !== 'cancelled' && t.listing?.id === listingId);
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
        createdAt: new Date().toISOString(),
      };
      data.customReviews[listingId].unshift(created);
      return data.customReviews[listingId];
    });
  }

  async deleteReview(userId, listingId, reviewId) {
    return this.mutate((data) => {
      const list = data.customReviews[listingId] || [];
      const target = list.find((r) => r.id === reviewId);
      if (!target) {
        const err = new Error('Review not found.');
        err.statusCode = 404;
        throw err;
      }
      const hostListing = (data.customListings || []).find((l) => l.id === listingId);
      const isAuthor = target.userId && target.userId === userId;
      const isHost = hostListing && hostListing.ownerId === userId;
      if (!isAuthor && !isHost) {
        const err = new Error('You do not have permission to delete this review.');
        err.statusCode = 403;
        throw err;
      }
      data.customReviews[listingId] = list.filter((r) => r.id !== reviewId);
      return data.customReviews[listingId];
    });
  }

  async getPreferences(userId) {
    const data = await this.read();
    return data.preferences[userId] || { ...DEFAULT_PREFERENCES };
  }

  async setPreferences(userId, patch) {
    return this.mutate((data) => {
      const current = data.preferences[userId] || { ...DEFAULT_PREFERENCES };
      const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(patch.currency)
        ? patch.currency
        : current.currency;
      const language = ['en-IN', 'en-US', 'hi-IN'].includes(patch.language)
        ? patch.language
        : current.language;
      const next = { currency, language, updatedAt: new Date().toISOString() };
      data.preferences[userId] = next;
      return next;
    });
  }

  async checkListingAvailability(listingId, checkIn, checkOut) {
    const data = await this.read();
    const bookedRanges = [];
    for (const userTrips of Object.values(data.trips || {})) {
      for (const t of userTrips || []) {
        if (t.status === 'cancelled') continue;
        if (t.listing?.id === listingId && t.checkIn && t.checkOut) {
          bookedRanges.push({ checkIn: t.checkIn, checkOut: t.checkOut, tripId: t.id });
        }
      }
    }
    if (!checkIn || !checkOut) {
      return { available: true, bookedRanges };
    }
    const startA = new Date(checkIn).getTime();
    const endA = new Date(checkOut).getTime();
    const conflict = bookedRanges.find((r) => {
      const startB = new Date(r.checkIn).getTime();
      const endB = new Date(r.checkOut).getTime();
      return Number.isFinite(startA) && Number.isFinite(endA) && startA < endB && startB < endA;
    });
    return {
      available: !conflict,
      conflict: conflict || null,
      bookedRanges,
    };
  }

  async getTripById(userId, tripId) {
    const data = await this.read();
    const list = data.trips[userId] || [];
    return list.find((t) => t.id === tripId) || null;
  }

  async addReport(report) {
    return this.mutate((data) => {
      const entry = {
        id: `rep_${crypto.randomUUID().slice(0, 8)}`,
        listingId: report.listingId,
        reason: report.reason,
        details: report.details || '',
        reporterId: report.reporterId || null,
        status: 'received',
        createdAt: new Date().toISOString(),
      };
      data.reports.unshift(entry);
      return entry;
    });
  }

  async getReports(userId) {
    const data = await this.read();
    if (!userId) return data.reports || [];
    return (data.reports || []).filter((r) => r.reporterId === userId);
  }

  async addSupportTicket(userId, ticket) {
    return this.mutate((data) => {
      const entry = {
        id: `sup_${crypto.randomUUID().slice(0, 8)}`,
        userId: userId || null,
        topic: ticket.topic,
        subject: ticket.subject,
        description: ticket.description,
        contactEmail: ticket.contactEmail || '',
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      data.supportTickets.unshift(entry);
      if (userId) {
        if (!Array.isArray(data.notifications[userId])) {
          data.notifications[userId] = [];
        }
        data.notifications[userId].unshift({
          id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
          type: 'security',
          title: `AirCover Support ticket #${entry.id.slice(-4).toUpperCase()}`,
          body: `We received "${entry.subject}". An Airbnb India specialist replies within 2 hours.`,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
      return entry;
    });
  }

  async getSupportTickets(userId) {
    const data = await this.read();
    if (!userId) return [];
    return (data.supportTickets || []).filter((t) => t.userId === userId);
  }

  async getHostListings(userId) {
    const data = await this.read();
    return (data.customListings || []).filter((l) => l.ownerId === userId);
  }

  async updateHostListing(userId, listingId, patch) {
    return this.mutate((data) => {
      const idx = (data.customListings || []).findIndex((l) => l.id === listingId);
      if (idx === -1) {
        const err = new Error('Hosted listing not found.');
        err.statusCode = 404;
        throw err;
      }
      if (data.customListings[idx].ownerId !== userId) {
        const err = new Error('You do not have permission to edit this listing.');
        err.statusCode = 403;
        throw err;
      }
      const allowed = {};
      if (typeof patch.title === 'string' && patch.title.trim()) allowed.title = patch.title.trim();
      if (typeof patch.description === 'string') allowed.description = patch.description.trim();
      if (typeof patch.city === 'string' && patch.city.trim()) allowed.city = patch.city.trim();
      if (typeof patch.neighborhood === 'string' && patch.neighborhood.trim()) {
        allowed.neighborhood = patch.neighborhood.trim();
      }
      if (typeof patch.propertyType === 'string' && patch.propertyType.trim()) {
        allowed.propertyType = patch.propertyType.trim();
      }
      if (typeof patch.spaceType === 'string' && patch.spaceType.trim()) {
        allowed.placeScope = patch.spaceType === 'Private room' ? 'Room' : 'Entire home';
      }
      if (patch.pricePerNight !== undefined) {
        const price = Number(patch.pricePerNight);
        if (Number.isFinite(price) && price >= 500) allowed.pricePerNight = Math.round(price);
      }
      if (patch.bedrooms !== undefined && Number.isFinite(Number(patch.bedrooms))) {
        allowed.bedrooms = Math.max(1, Number(patch.bedrooms));
        allowed.beds = Math.max(1, Number(patch.beds || patch.bedrooms));
      }
      if (patch.bathrooms !== undefined && Number.isFinite(Number(patch.bathrooms))) {
        allowed.bathrooms = Math.max(1, Number(patch.bathrooms));
      }
      if (patch.guests !== undefined && Number.isFinite(Number(patch.guests))) {
        allowed.guests = Math.max(1, Number(patch.guests));
      }
      if (typeof patch.allowsPets === 'boolean') allowed.allowsPets = patch.allowsPets;
      if (typeof patch.instantBook === 'boolean') allowed.instantBook = patch.instantBook;
      if (Array.isArray(patch.amenities)) allowed.amenities = patch.amenities.filter((a) => typeof a === 'string');
      if (Array.isArray(patch.images) && patch.images.length > 0) {
        allowed.images = patch.images.filter((u) => typeof u === 'string' && u.startsWith('http'));
      }
      if (typeof patch.status === 'string') allowed.status = patch.status;
      data.customListings[idx] = {
        ...data.customListings[idx],
        ...allowed,
        updatedAt: new Date().toISOString(),
      };
      return data.customListings[idx];
    });
  }

  async getHostBookings(userId) {
    const data = await this.read();
    const myListings = (data.customListings || []).filter((l) => l.ownerId === userId);
    const myIds = new Set(myListings.map((l) => l.id));
    if (myIds.size === 0) return [];
    const results = [];
    for (const [guestId, userTrips] of Object.entries(data.trips || {})) {
      const guest = (data.users || []).find((u) => u.id === guestId);
      for (const t of userTrips || []) {
        if (myIds.has(t.listing?.id)) {
          results.push({
            ...t,
            guestName: guest?.name || 'Guest',
            guestContact: guest?.email || guest?.phone || '',
          });
        }
      }
    }
    return results.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async deleteHostListing(userId, listingId) {
    return this.mutate((data) => {
      const target = (data.customListings || []).find((l) => l.id === listingId);
      if (!target) {
        const err = new Error('Hosted listing not found.');
        err.statusCode = 404;
        throw err;
      }
      if (target.ownerId !== userId) {
        const err = new Error('You do not have permission to delete this listing.');
        err.statusCode = 403;
        throw err;
      }
      data.customListings = data.customListings.filter((l) => l.id !== listingId);
      return { deletedId: listingId };
    });
  }

  async getHostEarnings(userId) {
    const data = await this.read();
    const myListings = (data.customListings || []).filter((l) => l.ownerId === userId);
    const myIds = new Set(myListings.map((l) => l.id));
    let grossInr = 0;
    let bookingsCount = 0;
    let nightsBooked = 0;
    for (const userTrips of Object.values(data.trips || {})) {
      for (const t of userTrips || []) {
        if (t.status === 'cancelled') continue;
        if (myIds.has(t.listing?.id)) {
          grossInr += Number(t.totalInr || 0);
          bookingsCount += 1;
          nightsBooked += Number(t.nights || 0);
        }
      }
    }
    const hostServiceFeeInr = Math.round(grossInr * 0.03);
    const netPayoutInr = Math.max(0, grossInr - hostServiceFeeInr);
    return {
      listingsCount: myListings.length,
      bookingsCount,
      nightsBooked,
      grossInr,
      hostServiceFeeInr,
      netPayoutInr,
      currency: 'INR',
    };
  }

  async findPaymentIntentByIdempotencyKey(userId, idempotencyKey) {
    if (!idempotencyKey) return null;
    const data = await this.read();
    return (
      Object.values(data.paymentIntents || {}).find(
        (pi) => pi.userId === userId && pi.idempotencyKey === idempotencyKey
      ) || null
    );
  }

  async getPaymentIntentById(intentId) {
    if (!intentId) return null;
    const data = await this.read();
    return data.paymentIntents?.[intentId] || null;
  }

  async findPaymentIntentByProviderId(providerIntentId) {
    if (!providerIntentId) return null;
    const data = await this.read();
    return (
      Object.values(data.paymentIntents || {}).find(
        (pi) => pi.providerIntentId === providerIntentId
      ) || null
    );
  }

  async recordWebhookEventOnce(eventId, metadata = {}) {
    return this.mutate((data) => {
      if ((data.webhookEvents || []).some((e) => e.id === eventId)) {
        return false;
      }
      data.webhookEvents.unshift({
        id: eventId,
        ...metadata,
        processedAt: new Date().toISOString(),
      });
      if (data.webhookEvents.length > 500) {
        data.webhookEvents = data.webhookEvents.slice(0, 500);
      }
      return true;
    });
  }

  async createPaymentIntent(userId, intent) {
    return this.mutate((data) => {
      const id = `pi_${crypto.randomUUID().slice(0, 10)}`;
      const entry = {
        id,
        userId,
        status: 'requires_confirmation',
        createdAt: new Date().toISOString(),
        ...intent,
      };
      data.paymentIntents[id] = entry;
      return entry;
    });
  }

  async confirmPaymentAndCreateTrip(userId, { intentId, tripPayload, paymentOverride = null }) {
    return this.mutate((data) => {
      const intent = intentId ? data.paymentIntents[intentId] : null;
      if (intentId && (!intent || intent.userId !== userId)) {
        const err = new Error('Payment session expired or not found.');
        err.statusCode = 404;
        throw err;
      }
      if (intent && intent.status === 'succeeded') {
        const err = new Error('This payment intent has already been processed.');
        err.statusCode = 409;
        throw err;
      }

      if (!Array.isArray(data.trips[userId])) {
        data.trips[userId] = [];
      }
      const totalInr = Number(intent?.totalInr ?? tripPayload.totalInr ?? 0);
      const paidNowInr = Number(intent?.amountDueNowInr ?? tripPayload.paidNowInr ?? totalInr);
      const remainingBalanceInr = Math.max(0, totalInr - paidNowInr);
      const txnId = `txn_${crypto.randomUUID().slice(0, 10)}`;
      const resolvedMethod =
        paymentOverride?.method || tripPayload.payMethod || tripPayload.paymentMethod || intent?.paymentMethod || 'upi';
      const resolvedDetail = paymentOverride?.methodDetail || intent?.methodDetail || tripPayload.methodDetail || '';
      const resolvedProvider = paymentOverride?.provider || intent?.provider || tripPayload.paymentProvider || 'simulator';
      const resolvedOrderId = paymentOverride?.providerOrderId || intent?.providerOrderId || null;
      const resolvedPaymentId = paymentOverride?.providerPaymentId || intent?.providerIntentId || null;

      const createdTrip = {
        ...tripPayload,
        payMethod: resolvedMethod,
        paymentMethod: resolvedMethod,
        methodDetail: resolvedDetail,
        paymentProvider: resolvedProvider,
        providerOrderId: resolvedOrderId,
        providerPaymentId: resolvedPaymentId,
        totalInr,
        paidNowInr,
        remainingBalanceInr,
        paymentStatus: remainingBalanceInr > 0 ? 'partially_paid' : 'paid',
        paymentIntentId: intent?.id || null,
        transactionId: txnId,
        status: 'confirmed',
        userId,
        createdAt: new Date().toISOString(),
      };
      data.trips[userId].unshift(createdTrip);

      if (intent) {
        data.paymentIntents[intent.id] = {
          ...intent,
          paymentMethod: resolvedMethod,
          methodDetail: resolvedDetail,
          provider: resolvedProvider,
          providerOrderId: resolvedOrderId,
          providerPaymentId: resolvedPaymentId,
          status: 'succeeded',
          transactionId: txnId,
          tripId: createdTrip.id,
          confirmedAt: new Date().toISOString(),
        };
      }

      if (!Array.isArray(data.payments[userId])) {
        data.payments[userId] = [];
      }
      data.payments[userId].unshift({
        id: txnId,
        intentId: intent?.id || null,
        tripId: createdTrip.id,
        confirmationCode: createdTrip.confirmationCode,
        listingTitle: createdTrip.listing?.title || 'Airbnb Stay',
        type: 'charge',
        provider: resolvedProvider,
        providerOrderId: resolvedOrderId,
        providerPaymentId: resolvedPaymentId,
        method: resolvedMethod,
        methodDetail: resolvedDetail,
        amountInr: paidNowInr,
        remainingBalanceInr,
        status: 'succeeded',
        createdAt: new Date().toISOString(),
      });

      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'booking',
        title: `Payment & booking confirmed · ${createdTrip.confirmationCode}`,
        body: `₹${paidNowInr.toLocaleString('en-IN')} received via ${(
          createdTrip.payMethod ||
          createdTrip.paymentMethod ||
          'UPI'
        ).toUpperCase()} for ${createdTrip.listing.title}.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetPage: 'trips',
      });

      return {
        trip: createdTrip,
        trips: data.trips[userId],
        notifications: data.notifications[userId],
        payments: data.payments[userId],
        transaction: data.payments[userId][0],
      };
    });
  }

  async settleTripBalance(userId, tripId, { paymentMethod = 'upi', methodDetail = '' } = {}) {
    return this.mutate((data) => {
      const list = data.trips[userId] || [];
      const idx = list.findIndex((t) => t.id === tripId);
      if (idx === -1) {
        const err = new Error('Reservation not found.');
        err.statusCode = 404;
        throw err;
      }
      const target = list[idx];
      if (target.status === 'cancelled') {
        const err = new Error('Cancelled reservations cannot be charged.');
        err.statusCode = 400;
        throw err;
      }
      const paidSoFar = Number(target.paidNowInr ?? target.totalInr ?? 0);
      const total = Number(target.totalInr || paidSoFar);
      const balance = Math.max(0, total - paidSoFar);
      if (balance <= 0) {
        const err = new Error('No balance remaining on this reservation.');
        err.statusCode = 400;
        throw err;
      }

      const txnId = `txn_${crypto.randomUUID().slice(0, 10)}`;
      const updatedTrip = {
        ...target,
        paidNowInr: total,
        remainingBalanceInr: 0,
        paymentStatus: 'paid',
        lastPaymentTransactionId: txnId,
        settledAt: new Date().toISOString(),
      };
      data.trips[userId][idx] = updatedTrip;

      if (!Array.isArray(data.payments[userId])) {
        data.payments[userId] = [];
      }
      data.payments[userId].unshift({
        id: txnId,
        tripId: updatedTrip.id,
        confirmationCode: updatedTrip.confirmationCode,
        listingTitle: updatedTrip.listing?.title || 'Airbnb Stay',
        type: 'balance_settlement',
        method: paymentMethod,
        methodDetail,
        amountInr: balance,
        remainingBalanceInr: 0,
        status: 'succeeded',
        createdAt: new Date().toISOString(),
      });

      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      data.notifications[userId].unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'booking',
        title: `Remaining balance paid · ${updatedTrip.confirmationCode}`,
        body: `₹${balance.toLocaleString('en-IN')} settled for ${updatedTrip.listing.title}. Your trip is paid in full.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetPage: 'cost',
      });

      return {
        trip: updatedTrip,
        trips: data.trips[userId],
        notifications: data.notifications[userId],
        payments: data.payments[userId],
        transaction: data.payments[userId][0],
      };
    });
  }

  async getPaymentsHistory(userId) {
    const data = await this.read();
    return data.payments[userId] || [];
  }

  async getUpdatesSnapshot(userId) {
    const data = await this.read();
    const notifications = data.notifications[userId] || [];
    const unreadCount = notifications.filter((n) => !n.read).length;
    return {
      notifications,
      unreadCount,
      messages: data.messages[userId] || {},
      payments: data.payments[userId] || [],
      trips: data.trips[userId] || [],
      serverTime: new Date().toISOString(),
    };
  }

  async syncPriceDropUpdates(userId, catalogPool) {
    return this.mutate((data) => {
      if (!Array.isArray(data.notifications[userId])) {
        data.notifications[userId] = [];
      }
      const savedIds = data.wishlists[userId] || [];
      const hasRecentFor = (listingId) =>
        data.notifications[userId].some(
          (n) =>
            n.type === 'price_drop' &&
            n.targetListingId === listingId &&
            Date.now() - new Date(n.createdAt || 0).getTime() < 1000 * 60 * 30
        );
      const candidate =
        catalogPool.find((x) => savedIds.includes(x.id) && !hasRecentFor(x.id)) ||
        catalogPool.find((x) => x.isGuestFavourite && !hasRecentFor(x.id));
      let added = 0;

      if (candidate) {
        const reduced = Math.max(500, Math.round((candidate.pricePerNight || 3000) * 0.9));
        data.notifications[userId].unshift({
          id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
          type: 'price_drop',
          title: `Live rate alert: ${candidate.city}`,
          body: `${candidate.title} now available from ₹${reduced.toLocaleString('en-IN')}/night on select dates.`,
          read: false,
          createdAt: new Date().toISOString(),
          targetListingId: candidate.id,
        });
        added = 1;
      }

      return {
        notifications: data.notifications[userId],
        added,
        serverTime: new Date().toISOString(),
      };
    });
  }
}
