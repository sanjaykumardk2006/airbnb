import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ALL_LISTINGS } from '../data/catalog.js';
import { createModels } from '../models/index.js';
import {
  buildInitialNotifications,
  DEFAULT_BUDGET,
  DEFAULT_PREFERENCES,
  normalizeEmail,
  normalizePhone,
  sanitizeUser,
} from './helpers.js';

const NO_ID = { _id: 0 };

export class MongoDatabase {
  constructor(uri, { dbName = 'airbnb_india' } = {}) {
    if (!uri) {
      throw new Error('MONGODB_URI is required when storageMode is "mongodb".');
    }
    this.uri = uri;
    this.dbName = dbName;
    this.storageMode = 'mongodb';
    this.conn = null;
    this.models = null;
    this.initPromise = null;
  }

  async ensureInitialized() {
    if (this.models) return this.models;
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const conn = mongoose.createConnection(this.uri, {
          dbName: this.dbName,
          maxPoolSize: 20,
          serverSelectionTimeoutMS: 10000,
          autoIndex: true,
        });
        await conn.asPromise();
        this.conn = conn;
        this.models = createModels(conn);
        await Promise.all([
          this.models.User.init(),
          this.models.UserState.init(),
          this.models.Listing.init(),
          this.models.Trip.init(),
          this.models.Payment.init(),
          this.models.PaymentIntent.init(),
          this.models.CustomListing.init(),
          this.models.CustomReview.init(),
          this.models.Report.init(),
          this.models.SupportTicket.init(),
          this.models.RevokedToken.init(),
          this.models.WebhookEvent.init(),
        ]);
        const seededCount = await this.models.Listing.estimatedDocumentCount();
        if (seededCount === 0) {
          const ops = ALL_LISTINGS.map((item, idx) => ({
            updateOne: {
              filter: { id: item.id },
              update: { $setOnInsert: { ...item, sortOrder: idx, isCatalogSeed: true } },
              upsert: true,
            },
          }));
          if (ops.length > 0) {
            await this.models.Listing.bulkWrite(ops, { ordered: false });
          }
          const existingCustom = await this.models.CustomListing.find({}, NO_ID).lean();
          if (existingCustom.length > 0) {
            const customOps = existingCustom.map((item) => ({
              updateOne: {
                filter: { id: item.id },
                update: { $set: { ...item, isCatalogSeed: false, sortOrder: -1 } },
                upsert: true,
              },
            }));
            await this.models.Listing.bulkWrite(customOps, { ordered: false });
          }
        }
        return this.models;
      })().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  async ensureUserState(userId, firstName = 'Guest') {
    const m = await this.ensureInitialized();
    const res = await m.UserState.findOne({ userId }, NO_ID).lean();
    if (res) return res;
    const initial = {
      userId,
      wishlist: [],
      collections: [],
      notifications: buildInitialNotifications(firstName),
      budget: { ...DEFAULT_BUDGET },
      preferences: { ...DEFAULT_PREFERENCES },
      messages: {},
    };
    await m.UserState.updateOne({ userId }, { $setOnInsert: initial }, { upsert: true });
    return initial;
  }

  async ping() {
    await this.ensureInitialized();
    await this.conn.db.admin().command({ ping: 1 });
    return true;
  }

  async close() {
    if (this.conn) {
      await this.conn.close();
    }
    this.conn = null;
    this.models = null;
    this.initPromise = null;
  }

  async isTokenRevoked(jti) {
    if (!jti) return false;
    const m = await this.ensureInitialized();
    const hit = await m.RevokedToken.findOne({ jti }, NO_ID).lean();
    return Boolean(hit);
  }

  async revokeToken(jti, exp) {
    if (!jti) return;
    const m = await this.ensureInitialized();
    const now = Math.floor(Date.now() / 1000);
    await m.RevokedToken.deleteMany({ exp: { $lt: now } });
    await m.RevokedToken.updateOne(
      { jti },
      { $set: { jti, exp: exp || now + 604800 } },
      { upsert: true }
    );
  }

  async findUserByIdentifier(identifier) {
    const m = await this.ensureInitialized();
    const raw = String(identifier || '').trim();
    if (!raw) return null;
    if (raw.includes('@')) {
      return m.User.findOne({ email: normalizeEmail(raw) }, NO_ID).lean();
    }
    return m.User.findOne({ phone: normalizePhone(raw) }, NO_ID).lean();
  }

  async findUserById(userId) {
    const m = await this.ensureInitialized();
    return m.User.findOne({ id: userId }, NO_ID).lean();
  }

  async createUser({ name, email, phone, role = 'guest', passwordHash }) {
    const m = await this.ensureInitialized();
    const normEmail = normalizeEmail(email);
    const normPhone = normalizePhone(phone);

    if (normEmail && (await m.User.findOne({ email: normEmail }, NO_ID).lean())) {
      const err = new Error('An account with this email already exists.');
      err.statusCode = 409;
      throw err;
    }
    if (normPhone && (await m.User.findOne({ phone: normPhone }, NO_ID).lean())) {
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

    await m.User.create(user);
    await m.UserState.create({
      userId: user.id,
      wishlist: [],
      collections: [],
      notifications: buildInitialNotifications(user.name.split(' ')[0]),
      budget: { ...DEFAULT_BUDGET },
      preferences: { ...DEFAULT_PREFERENCES },
      messages: {},
    });

    return sanitizeUser(user);
  }

  async setUserRole(userId, role) {
    if (role !== 'guest' && role !== 'host') {
      const err = new Error('Role must be either "guest" or "host".');
      err.statusCode = 400;
      throw err;
    }
    const m = await this.ensureInitialized();
    const user = await this.findUserById(userId);
    if (!user) {
      const err = new Error('Account not found.');
      err.statusCode = 404;
      throw err;
    }
    const updatedAt = new Date().toISOString();
    await m.User.updateOne({ id: userId }, { $set: { role, updatedAt } });
    return sanitizeUser({ ...user, role, updatedAt });
  }

  async updateUserProfile(userId, { name, email, phone, avatar, bio, location }) {
    const m = await this.ensureInitialized();
    const user = await this.findUserById(userId);
    if (!user) {
      const err = new Error('Account not found.');
      err.statusCode = 404;
      throw err;
    }

    const nextEmail = email !== undefined ? normalizeEmail(email) || null : user.email;
    const nextPhone = phone !== undefined ? normalizePhone(phone) || null : user.phone;

    if (nextEmail && (await m.User.findOne({ id: { $ne: userId }, email: nextEmail }, NO_ID).lean())) {
      const err = new Error('Email is already registered to another account.');
      err.statusCode = 409;
      throw err;
    }
    if (nextPhone && (await m.User.findOne({ id: { $ne: userId }, phone: nextPhone }, NO_ID).lean())) {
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

    await m.User.replaceOne({ id: userId }, updated);
    return sanitizeUser(updated);
  }

  async updateUserPassword(userId, newHash) {
    const m = await this.ensureInitialized();
    const user = await this.findUserById(userId);
    if (!user) {
      const err = new Error('Account not found.');
      err.statusCode = 404;
      throw err;
    }
    await m.User.updateOne(
      { id: userId },
      { $set: { passwordHash: newHash, updatedAt: new Date().toISOString() } }
    );

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'security',
      title: 'Password updated',
      body: 'Your account password was changed successfully.',
      read: false,
      createdAt: new Date().toISOString(),
    };
    await this.ensureUserState(userId);
    await m.UserState.updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );
    const st = await m.UserState.findOne({ userId }, NO_ID).lean();
    return { notifications: st?.notifications || [] };
  }

  async getUserResources(userId) {
    const m = await this.ensureInitialized();
    const [state, trips, payments] = await Promise.all([
      this.ensureUserState(userId),
      m.Trip.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
      m.Payment.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
    ]);
    return {
      wishlist: state.wishlist || [],
      collections: state.collections || [],
      trips,
      notifications: state.notifications || [],
      budget: state.budget || { ...DEFAULT_BUDGET },
      preferences: state.preferences || { ...DEFAULT_PREFERENCES },
      messages: state.messages || {},
      payments,
    };
  }

  async setWishlist(userId, listingIds) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const unique = Array.from(new Set(listingIds.filter((x) => typeof x === 'string')));
    await m.UserState.updateOne({ userId }, { $set: { wishlist: unique } });
    return unique;
  }

  async setCollections(userId, collections) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const list = Array.isArray(collections) ? collections : [];
    await m.UserState.updateOne({ userId }, { $set: { collections: list } });
    return list;
  }

  async addTrip(userId, trip) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const created = {
      ...trip,
      status: trip.status || 'confirmed',
      userId,
      createdAt: new Date().toISOString(),
    };
    await m.Trip.create(created);

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Reservation confirmed · ${created.confirmationCode}`,
      body: `${created.listing.title} in ${created.listing.city} (${created.nights} night${
        created.nights > 1 ? 's' : ''
      }) is confirmed.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'trips',
    };
    await m.UserState.updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const [trips, st] = await Promise.all([
      m.Trip.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
      m.UserState.findOne({ userId }, NO_ID).lean(),
    ]);
    return {
      trip: created,
      trips,
      notifications: st?.notifications || [],
    };
  }

  async cancelTrip(userId, tripId) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const target = await m.Trip.findOne({ id: tripId, userId }, NO_ID).lean();
    if (!target) {
      const err = new Error('Reservation not found.');
      err.statusCode = 404;
      throw err;
    }

    const cancelledAt = new Date().toISOString();
    await m.Trip.updateOne({ id: tripId, userId }, { $set: { status: 'cancelled', cancelledAt } });

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Reservation cancelled · ${target.confirmationCode}`,
      body: `Full refund for ${target.listing.title} has been initiated to your original payment method.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'trips',
    };
    await m.UserState.updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const refundAmount = Number(target.paidNowInr ?? target.totalInr ?? 0);
    if (refundAmount > 0) {
      await m.Payment.create({
        id: `txn_${crypto.randomUUID().slice(0, 10)}`,
        userId,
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

    const [trips, st, payments] = await Promise.all([
      m.Trip.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
      m.UserState.findOne({ userId }, NO_ID).lean(),
      m.Payment.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
    ]);
    return { trips, notifications: st?.notifications || [], payments };
  }

  async markNotificationRead(userId, notifId) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const next = (st.notifications || []).map((n) => (n.id === notifId ? { ...n, read: true } : n));
    await m.UserState.updateOne({ userId }, { $set: { notifications: next } });
    return next;
  }

  async markAllNotificationsRead(userId) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const next = (st.notifications || []).map((n) => ({ ...n, read: true }));
    await m.UserState.updateOne({ userId }, { $set: { notifications: next } });
    return next;
  }

  async deleteNotification(userId, notifId) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const next = (st.notifications || []).filter((n) => n.id !== notifId);
    await m.UserState.updateOne({ userId }, { $set: { notifications: next } });
    return next;
  }

  async setBudget(userId, patch) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const current = st.budget || { ...DEFAULT_BUDGET };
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
    await m.UserState.updateOne({ userId }, { $set: { budget: next } });
    return next;
  }

  async addMessage(userId, listing, text) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const messages = { ...(st.messages || {}) };
    const threadId = `thread-${listing.id}`;
    const existing = messages[threadId] || {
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

    messages[threadId] = {
      ...existing,
      messages: [...existing.messages, guestMsg, hostReply],
    };

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'message',
      title: `New message from ${existing.hostName}`,
      body: hostReply.text,
      read: false,
      createdAt: new Date().toISOString(),
      targetThreadId: threadId,
    };
    const nextNotifications = [ntf, ...(st.notifications || [])];
    await m.UserState.updateOne(
      { userId },
      { $set: { messages, notifications: nextNotifications } }
    );
    return { messages, notifications: nextNotifications };
  }

  async getListings({ pillar } = {}) {
    const m = await this.ensureInitialized();
    const filter = pillar ? { pillar } : {};
    return m.Listing.find(filter, NO_ID)
      .sort({ isCatalogSeed: 1, sortOrder: 1, createdAt: -1 })
      .lean();
  }

  async getListingById(id) {
    if (!id) return null;
    const m = await this.ensureInitialized();
    return (
      (await m.Listing.findOne({ id }, NO_ID).lean()) ||
      (await m.CustomListing.findOne({ id }, NO_ID).lean()) ||
      null
    );
  }

  async getCustomListings() {
    const m = await this.ensureInitialized();
    return m.Listing.find({ isCatalogSeed: false }, NO_ID).sort({ createdAt: -1 }).lean();
  }

  async addHostListing(userId, listing) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const created = {
      ...listing,
      id: `host_${crypto.randomUUID().slice(0, 8)}`,
      ownerId: userId,
      isCatalogSeed: false,
      sortOrder: -1,
      createdAt: new Date().toISOString(),
    };
    await Promise.all([
      m.Listing.create(created),
      m.CustomListing.create(created),
    ]);
    await m.User.updateOne(
      { id: userId },
      { $set: { role: 'host', updatedAt: new Date().toISOString() } }
    );

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Published “${created.title}”`,
      body: `Your listing in ${created.city} is now live on Airbnb India.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetListingId: created.id,
    };
    await m.UserState.updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );
    const [st, userDoc] = await Promise.all([
      m.UserState.findOne({ userId }, NO_ID).lean(),
      this.findUserById(userId),
    ]);
    return {
      listing: created,
      user: sanitizeUser(userDoc),
      notifications: st?.notifications || [],
    };
  }

  async getCustomReviews(listingId) {
    const m = await this.ensureInitialized();
    return m.CustomReview.find({ listingId }, NO_ID).sort({ createdAt: -1 }).lean();
  }

  async getAllCustomReviews() {
    const m = await this.ensureInitialized();
    const docs = await m.CustomReview.find({}, NO_ID).sort({ createdAt: -1 }).lean();
    const map = {};
    for (const r of docs) {
      if (!map[r.listingId]) map[r.listingId] = [];
      map[r.listingId].push(r);
    }
    return map;
  }

  async hasBookingForListing(userId, listingId) {
    if (!userId || !listingId) return false;
    const m = await this.ensureInitialized();
    const hit = await m.Trip.findOne(
      { userId, 'listing.id': listingId, status: { $ne: 'cancelled' } },
      NO_ID
    ).lean();
    return Boolean(hit);
  }

  async addReview(listingId, review) {
    const m = await this.ensureInitialized();
    const created = {
      id: `rev_${crypto.randomUUID().slice(0, 8)}`,
      listingId,
      ...review,
      date: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      createdAt: new Date().toISOString(),
    };
    await m.CustomReview.create(created);
    return this.getCustomReviews(listingId);
  }

  async deleteReview(userId, listingId, reviewId) {
    const m = await this.ensureInitialized();
    const target = await m.CustomReview.findOne({ id: reviewId, listingId }, NO_ID).lean();
    if (!target) {
      const err = new Error('Review not found.');
      err.statusCode = 404;
      throw err;
    }
    const hostListing = await m.CustomListing.findOne({ id: listingId }, NO_ID).lean();
    const isAuthor = target.userId && target.userId === userId;
    const isHost = hostListing && hostListing.ownerId === userId;
    if (!isAuthor && !isHost) {
      const err = new Error('You do not have permission to delete this review.');
      err.statusCode = 403;
      throw err;
    }
    await m.CustomReview.deleteOne({ id: reviewId, listingId });
    return this.getCustomReviews(listingId);
  }

  async getPreferences(userId) {
    const st = await this.ensureUserState(userId);
    return st.preferences || { ...DEFAULT_PREFERENCES };
  }

  async setPreferences(userId, patch) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const current = st.preferences || { ...DEFAULT_PREFERENCES };
    const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(patch.currency)
      ? patch.currency
      : current.currency;
    const language = ['en-IN', 'en-US', 'hi-IN'].includes(patch.language)
      ? patch.language
      : current.language;
    const next = { currency, language, updatedAt: new Date().toISOString() };
    await m.UserState.updateOne({ userId }, { $set: { preferences: next } });
    return next;
  }

  async checkListingAvailability(listingId, checkIn, checkOut) {
    const m = await this.ensureInitialized();
    const activeTrips = await m.Trip.find(
      { 'listing.id': listingId, status: { $ne: 'cancelled' } },
      NO_ID
    ).lean();
    const bookedRanges = activeTrips
      .filter((t) => t.checkIn && t.checkOut)
      .map((t) => ({ checkIn: t.checkIn, checkOut: t.checkOut, tripId: t.id }));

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
    const m = await this.ensureInitialized();
    return m.Trip.findOne({ id: tripId, userId }, NO_ID).lean();
  }

  async addReport(report) {
    const m = await this.ensureInitialized();
    const entry = {
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      listingId: report.listingId,
      reason: report.reason,
      details: report.details || '',
      reporterId: report.reporterId || null,
      status: 'received',
      createdAt: new Date().toISOString(),
    };
    await m.Report.create(entry);
    return entry;
  }

  async getReports(userId) {
    const m = await this.ensureInitialized();
    const query = userId ? { reporterId: userId } : {};
    return m.Report.find(query, NO_ID).sort({ createdAt: -1 }).lean();
  }

  async addSupportTicket(userId, ticket) {
    const m = await this.ensureInitialized();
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
    await m.SupportTicket.create(entry);

    if (userId) {
      await this.ensureUserState(userId);
      const ntf = {
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'security',
        title: `AirCover Support ticket #${entry.id.slice(-4).toUpperCase()}`,
        body: `We received "${entry.subject}". An Airbnb India specialist replies within 2 hours.`,
        read: false,
        createdAt: new Date().toISOString(),
      };
      await m.UserState.updateOne(
        { userId },
        { $push: { notifications: { $each: [ntf], $position: 0 } } }
      );
    }
    return entry;
  }

  async getSupportTickets(userId) {
    if (!userId) return [];
    const m = await this.ensureInitialized();
    return m.SupportTicket.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean();
  }

  async getHostListings(userId) {
    const m = await this.ensureInitialized();
    return m.CustomListing.find({ ownerId: userId }, NO_ID).sort({ createdAt: -1 }).lean();
  }

  async updateHostListing(userId, listingId, patch) {
    const m = await this.ensureInitialized();
    const target = await m.CustomListing.findOne({ id: listingId }, NO_ID).lean();
    if (!target) {
      const err = new Error('Hosted listing not found.');
      err.statusCode = 404;
      throw err;
    }
    if (target.ownerId !== userId) {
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

    const updated = { ...target, ...allowed, updatedAt: new Date().toISOString() };
    await Promise.all([
      m.CustomListing.replaceOne({ id: listingId }, updated),
      m.Listing.replaceOne({ id: listingId }, { ...updated, isCatalogSeed: false, sortOrder: -1 }, { upsert: true }),
    ]);
    return updated;
  }

  async deleteHostListing(userId, listingId) {
    const m = await this.ensureInitialized();
    const target =
      (await m.Listing.findOne({ id: listingId, isCatalogSeed: false }, NO_ID).lean()) ||
      (await m.CustomListing.findOne({ id: listingId }, NO_ID).lean());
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
    await Promise.all([
      m.CustomListing.deleteOne({ id: listingId }),
      m.Listing.deleteOne({ id: listingId, isCatalogSeed: false }),
    ]);
    return { deletedId: listingId };
  }

  async getHostBookings(userId) {
    const m = await this.ensureInitialized();
    const myListings = await this.getHostListings(userId);
    const myIds = Array.from(new Set(myListings.map((l) => l.id)));
    if (myIds.length === 0) return [];
    const bookedTrips = await m.Trip.find({ 'listing.id': { $in: myIds } }, NO_ID)
      .sort({ createdAt: -1 })
      .lean();
    const guestIds = Array.from(new Set(bookedTrips.map((t) => t.userId).filter(Boolean)));
    const guests = guestIds.length
      ? await m.User.find({ id: { $in: guestIds } }, NO_ID).lean()
      : [];
    const guestMap = Object.fromEntries(guests.map((g) => [g.id, g]));
    return bookedTrips.map((t) => ({
      ...t,
      guestName: guestMap[t.userId]?.name || 'Guest',
      guestContact: guestMap[t.userId]?.email || guestMap[t.userId]?.phone || '',
    }));
  }

  async getHostEarnings(userId) {
    const m = await this.ensureInitialized();
    const myListings = await this.getHostListings(userId);
    const myIds = Array.from(new Set(myListings.map((l) => l.id)));
    if (myIds.length === 0) {
      return {
        listingsCount: 0,
        bookingsCount: 0,
        nightsBooked: 0,
        grossInr: 0,
        hostServiceFeeInr: 0,
        netPayoutInr: 0,
        currency: 'INR',
      };
    }

    const bookedTrips = await m.Trip.find(
      { 'listing.id': { $in: myIds }, status: { $ne: 'cancelled' } },
      NO_ID
    ).lean();

    let grossInr = 0;
    let nightsBooked = 0;
    for (const t of bookedTrips) {
      grossInr += Number(t.totalInr || 0);
      nightsBooked += Number(t.nights || 0);
    }
    const hostServiceFeeInr = Math.round(grossInr * 0.03);
    const netPayoutInr = Math.max(0, grossInr - hostServiceFeeInr);
    return {
      listingsCount: myListings.length,
      bookingsCount: bookedTrips.length,
      nightsBooked,
      grossInr,
      hostServiceFeeInr,
      netPayoutInr,
      currency: 'INR',
    };
  }

  async findPaymentIntentByIdempotencyKey(userId, idempotencyKey) {
    if (!idempotencyKey) return null;
    const m = await this.ensureInitialized();
    return m.PaymentIntent.findOne({ userId, idempotencyKey }, NO_ID).lean();
  }

  async getPaymentIntentById(intentId) {
    if (!intentId) return null;
    const m = await this.ensureInitialized();
    return m.PaymentIntent.findOne({ id: intentId }, NO_ID).lean();
  }

  async findPaymentIntentByProviderId(providerIntentId) {
    if (!providerIntentId) return null;
    const m = await this.ensureInitialized();
    return m.PaymentIntent.findOne({ providerIntentId }, NO_ID).lean();
  }

  async recordWebhookEventOnce(eventId, metadata = {}) {
    const m = await this.ensureInitialized();
    try {
      await m.WebhookEvent.create({
        id: eventId,
        ...metadata,
        processedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      if (err?.code === 11000) return false;
      throw err;
    }
  }

  async createPaymentIntent(userId, intent) {
    const m = await this.ensureInitialized();
    const entry = {
      id: `pi_${crypto.randomUUID().slice(0, 10)}`,
      userId,
      status: 'requires_confirmation',
      createdAt: new Date().toISOString(),
      ...intent,
    };
    await m.PaymentIntent.create(entry);
    return entry;
  }

  async confirmPaymentAndCreateTrip(userId, { intentId, tripPayload, paymentOverride = null }) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const intent = intentId ? await m.PaymentIntent.findOne({ id: intentId }, NO_ID).lean() : null;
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
    await m.Trip.create(createdTrip);

    if (intent) {
      await m.PaymentIntent.updateOne(
        { id: intent.id },
        {
          $set: {
            paymentMethod: resolvedMethod,
            methodDetail: resolvedDetail,
            provider: resolvedProvider,
            providerOrderId: resolvedOrderId,
            providerPaymentId: resolvedPaymentId,
            status: 'succeeded',
            transactionId: txnId,
            tripId: createdTrip.id,
            confirmedAt: new Date().toISOString(),
          },
        }
      );
    }

    const txn = {
      id: txnId,
      userId,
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
    };
    await m.Payment.create(txn);

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Payment & booking confirmed · ${createdTrip.confirmationCode}`,
      body: `₹${paidNowInr.toLocaleString('en-IN')} received via ${(
        resolvedMethod || 'UPI'
      ).toUpperCase()} for ${createdTrip.listing.title}.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'trips',
    };
    await m.UserState.updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const [trips, st, payments] = await Promise.all([
      m.Trip.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
      m.UserState.findOne({ userId }, NO_ID).lean(),
      m.Payment.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
    ]);

    return {
      trip: createdTrip,
      trips,
      notifications: st?.notifications || [],
      payments,
      transaction: txn,
    };
  }

  async settleTripBalance(userId, tripId, { paymentMethod = 'upi', methodDetail = '' } = {}) {
    const m = await this.ensureInitialized();
    await this.ensureUserState(userId);
    const target = await m.Trip.findOne({ id: tripId, userId }, NO_ID).lean();
    if (!target) {
      const err = new Error('Reservation not found.');
      err.statusCode = 404;
      throw err;
    }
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
    await m.Trip.replaceOne({ id: tripId, userId }, updatedTrip);

    const txn = {
      id: txnId,
      userId,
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
    };
    await m.Payment.create(txn);

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Remaining balance paid · ${updatedTrip.confirmationCode}`,
      body: `₹${balance.toLocaleString('en-IN')} settled for ${updatedTrip.listing.title}. Your trip is paid in full.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'cost',
    };
    await m.UserState.updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const [trips, st, payments] = await Promise.all([
      m.Trip.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
      m.UserState.findOne({ userId }, NO_ID).lean(),
      m.Payment.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
    ]);

    return {
      trip: updatedTrip,
      trips,
      notifications: st?.notifications || [],
      payments,
      transaction: txn,
    };
  }

  async getPaymentsHistory(userId) {
    const m = await this.ensureInitialized();
    return m.Payment.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean();
  }

  async getUpdatesSnapshot(userId) {
    const m = await this.ensureInitialized();
    const [st, trips, payments] = await Promise.all([
      this.ensureUserState(userId),
      m.Trip.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
      m.Payment.find({ userId }, NO_ID).sort({ createdAt: -1 }).lean(),
    ]);
    const notifications = st.notifications || [];
    const unreadCount = notifications.filter((n) => !n.read).length;
    return {
      notifications,
      unreadCount,
      messages: st.messages || {},
      payments,
      trips,
      serverTime: new Date().toISOString(),
    };
  }

  async syncPriceDropUpdates(userId, catalogPool) {
    const m = await this.ensureInitialized();
    const st = await this.ensureUserState(userId);
    const savedIds = st.wishlist || [];
    const notifications = [...(st.notifications || [])];
    const hasRecentFor = (listingId) =>
      notifications.some(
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
      notifications.unshift({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        type: 'price_drop',
        title: `Live rate alert: ${candidate.city}`,
        body: `${candidate.title} now available from ₹${reduced.toLocaleString('en-IN')}/night on select dates.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetListingId: candidate.id,
      });
      await m.UserState.updateOne({ userId }, { $set: { notifications } });
      added = 1;
    }

    return {
      notifications,
      added,
      serverTime: new Date().toISOString(),
    };
  }
}
