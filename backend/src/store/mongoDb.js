import crypto from 'node:crypto';
import { MongoClient } from 'mongodb';
import {
  buildInitialNotifications,
  DEFAULT_BUDGET,
  DEFAULT_PREFERENCES,
  normalizeEmail,
  normalizePhone,
  sanitizeUser,
} from './helpers.js';

const NO_ID = { projection: { _id: 0 } };

export class MongoDatabase {
  constructor(uri, { dbName = 'airbnb_india' } = {}) {
    if (!uri) {
      throw new Error('MONGODB_URI is required when storageMode is "mongodb".');
    }
    this.uri = uri;
    this.dbName = dbName;
    this.storageMode = 'mongodb';
    this.client = new MongoClient(this.uri, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 20,
    });
    this.db = null;
    this.initPromise = null;
  }

  col(name) {
    return this.db.collection(name);
  }

  async ensureInitialized() {
    if (this.db) return this.db;
    if (!this.initPromise) {
      this.initPromise = (async () => {
        await this.client.connect();
        const db = this.client.db(this.dbName);
        this.db = db;

        await Promise.all([
          db.collection('users').createIndex({ id: 1 }, { unique: true }),
          db.collection('users').createIndex({ email: 1 }, { sparse: true }),
          db.collection('users').createIndex({ phone: 1 }, { sparse: true }),
          db.collection('user_states').createIndex({ userId: 1 }, { unique: true }),
          db.collection('trips').createIndex({ id: 1 }, { unique: true }),
          db.collection('trips').createIndex({ userId: 1, createdAt: -1 }),
          db.collection('payments').createIndex({ id: 1 }, { unique: true }),
          db.collection('payments').createIndex({ userId: 1, createdAt: -1 }),
          db.collection('payment_intents').createIndex({ id: 1 }, { unique: true }),
          db.collection('payment_intents').createIndex({ idempotencyKey: 1 }, { sparse: true }),
          db.collection('payment_intents').createIndex({ providerIntentId: 1 }, { sparse: true }),
          db.collection('webhook_events').createIndex({ id: 1 }, { unique: true }),
          db.collection('custom_listings').createIndex({ id: 1 }, { unique: true }),
          db.collection('custom_reviews').createIndex({ listingId: 1 }),
          db.collection('reports').createIndex({ id: 1 }, { unique: true }),
          db.collection('support_tickets').createIndex({ id: 1 }, { unique: true }),
          db.collection('revoked_tokens').createIndex({ jti: 1 }, { unique: true }),
        ]);

        return db;
      })().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  async ensureUserState(userId, firstName = 'Guest') {
    await this.ensureInitialized();
    const res = await this.col('user_states').findOne({ userId }, NO_ID);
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
    await this.col('user_states').updateOne(
      { userId },
      { $setOnInsert: initial },
      { upsert: true }
    );
    return initial;
  }

  async ping() {
    const db = await this.ensureInitialized();
    await db.command({ ping: 1 });
    return true;
  }

  async close() {
    await this.client.close();
    this.db = null;
    this.initPromise = null;
  }

  async isTokenRevoked(jti) {
    if (!jti) return false;
    await this.ensureInitialized();
    const hit = await this.col('revoked_tokens').findOne({ jti }, NO_ID);
    return Boolean(hit);
  }

  async revokeToken(jti, exp) {
    if (!jti) return;
    await this.ensureInitialized();
    const now = Math.floor(Date.now() / 1000);
    await this.col('revoked_tokens').deleteMany({ exp: { $lt: now } });
    await this.col('revoked_tokens').updateOne(
      { jti },
      { $set: { jti, exp: exp || now + 604800 } },
      { upsert: true }
    );
  }

  async findUserByIdentifier(identifier) {
    await this.ensureInitialized();
    const raw = String(identifier || '').trim();
    if (!raw) return null;
    if (raw.includes('@')) {
      return this.col('users').findOne({ email: normalizeEmail(raw) }, NO_ID);
    }
    return this.col('users').findOne({ phone: normalizePhone(raw) }, NO_ID);
  }

  async findUserById(userId) {
    await this.ensureInitialized();
    return this.col('users').findOne({ id: userId }, NO_ID);
  }

  async createUser({ name, email, phone, passwordHash }) {
    await this.ensureInitialized();
    const normEmail = normalizeEmail(email);
    const normPhone = normalizePhone(phone);

    if (normEmail && (await this.col('users').findOne({ email: normEmail }, NO_ID))) {
      const err = new Error('An account with this email already exists.');
      err.statusCode = 409;
      throw err;
    }
    if (normPhone && (await this.col('users').findOne({ phone: normPhone }, NO_ID))) {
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

    await this.col('users').insertOne({ ...user });
    await this.col('user_states').insertOne({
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

  async updateUserProfile(userId, { name, email, phone, avatar, bio, location }) {
    await this.ensureInitialized();
    const user = await this.findUserById(userId);
    if (!user) {
      const err = new Error('Account not found.');
      err.statusCode = 404;
      throw err;
    }

    const nextEmail = email !== undefined ? normalizeEmail(email) || null : user.email;
    const nextPhone = phone !== undefined ? normalizePhone(phone) || null : user.phone;

    if (nextEmail && (await this.col('users').findOne({ id: { $ne: userId }, email: nextEmail }, NO_ID))) {
      const err = new Error('Email is already registered to another account.');
      err.statusCode = 409;
      throw err;
    }
    if (nextPhone && (await this.col('users').findOne({ id: { $ne: userId }, phone: nextPhone }, NO_ID))) {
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

    await this.col('users').replaceOne({ id: userId }, updated);
    return sanitizeUser(updated);
  }

  async updateUserPassword(userId, newHash) {
    await this.ensureInitialized();
    const user = await this.findUserById(userId);
    if (!user) {
      const err = new Error('Account not found.');
      err.statusCode = 404;
      throw err;
    }
    await this.col('users').updateOne(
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
    await this.col('user_states').updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );
    const st = await this.col('user_states').findOne({ userId }, NO_ID);
    return { notifications: st?.notifications || [] };
  }

  async getUserResources(userId) {
    const [state, trips, payments] = await Promise.all([
      this.ensureUserState(userId),
      this.col('trips').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
      this.col('payments').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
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
    await this.ensureUserState(userId);
    const unique = Array.from(new Set(listingIds.filter((x) => typeof x === 'string')));
    await this.col('user_states').updateOne({ userId }, { $set: { wishlist: unique } });
    return unique;
  }

  async setCollections(userId, collections) {
    await this.ensureUserState(userId);
    const list = Array.isArray(collections) ? collections : [];
    await this.col('user_states').updateOne({ userId }, { $set: { collections: list } });
    return list;
  }

  async addTrip(userId, trip) {
    await this.ensureUserState(userId);
    const created = {
      ...trip,
      status: trip.status || 'confirmed',
      userId,
      createdAt: new Date().toISOString(),
    };
    await this.col('trips').insertOne({ ...created });

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Booking confirmed · ${created.confirmationCode}`,
      body: `${created.listing.title} in ${created.listing.city} (${created.nights} night${
        created.nights > 1 ? 's' : ''
      }) is confirmed.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'trips',
    };
    await this.col('user_states').updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const [trips, st] = await Promise.all([
      this.col('trips').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
      this.col('user_states').findOne({ userId }, NO_ID),
    ]);
    return { trips, notifications: st?.notifications || [] };
  }

  async cancelTrip(userId, tripId) {
    await this.ensureUserState(userId);
    const target = await this.col('trips').findOne({ id: tripId, userId }, NO_ID);
    if (!target) {
      const err = new Error('Reservation not found.');
      err.statusCode = 404;
      throw err;
    }

    const cancelledAt = new Date().toISOString();
    await this.col('trips').updateOne(
      { id: tripId, userId },
      { $set: { status: 'cancelled', cancelledAt } }
    );

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Reservation cancelled · ${target.confirmationCode}`,
      body: `Full refund for ${target.listing.title} has been initiated to your original payment method.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'trips',
    };
    await this.col('user_states').updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const refundAmount = Number(target.paidNowInr ?? target.totalInr ?? 0);
    if (refundAmount > 0) {
      await this.col('payments').insertOne({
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
      this.col('trips').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
      this.col('user_states').findOne({ userId }, NO_ID),
      this.col('payments').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
    ]);
    return { trips, notifications: st?.notifications || [], payments };
  }

  async markNotificationRead(userId, notifId) {
    const st = await this.ensureUserState(userId);
    const next = (st.notifications || []).map((n) =>
      n.id === notifId ? { ...n, read: true } : n
    );
    await this.col('user_states').updateOne({ userId }, { $set: { notifications: next } });
    return next;
  }

  async markAllNotificationsRead(userId) {
    const st = await this.ensureUserState(userId);
    const next = (st.notifications || []).map((n) => ({ ...n, read: true }));
    await this.col('user_states').updateOne({ userId }, { $set: { notifications: next } });
    return next;
  }

  async deleteNotification(userId, notifId) {
    const st = await this.ensureUserState(userId);
    const next = (st.notifications || []).filter((n) => n.id !== notifId);
    await this.col('user_states').updateOne({ userId }, { $set: { notifications: next } });
    return next;
  }

  async setBudget(userId, patch) {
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
    await this.col('user_states').updateOne({ userId }, { $set: { budget: next } });
    return next;
  }

  async addMessage(userId, listing, text) {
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
    await this.col('user_states').updateOne(
      { userId },
      { $set: { messages, notifications: nextNotifications } }
    );
    return { messages, notifications: nextNotifications };
  }

  async getCustomListings() {
    await this.ensureInitialized();
    return this.col('custom_listings').find({}, NO_ID).sort({ createdAt: -1 }).toArray();
  }

  async addHostListing(userId, listing) {
    await this.ensureUserState(userId);
    const created = {
      ...listing,
      id: `host_${crypto.randomUUID().slice(0, 8)}`,
      ownerId: userId,
      createdAt: new Date().toISOString(),
    };
    await this.col('custom_listings').insertOne({ ...created });

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Published “${created.title}”`,
      body: `Your listing in ${created.city} is now live on Airbnb India.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetListingId: created.id,
    };
    await this.col('user_states').updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );
    const st = await this.col('user_states').findOne({ userId }, NO_ID);
    return { listing: created, notifications: st?.notifications || [] };
  }

  async getCustomReviews(listingId) {
    await this.ensureInitialized();
    return this.col('custom_reviews').find({ listingId }, NO_ID).sort({ createdAt: -1 }).toArray();
  }

  async getAllCustomReviews() {
    await this.ensureInitialized();
    const docs = await this.col('custom_reviews').find({}, NO_ID).sort({ createdAt: -1 }).toArray();
    const map = {};
    for (const r of docs) {
      if (!map[r.listingId]) map[r.listingId] = [];
      map[r.listingId].push(r);
    }
    return map;
  }

  async addReview(listingId, review) {
    await this.ensureInitialized();
    const created = {
      id: `rev_${crypto.randomUUID().slice(0, 8)}`,
      listingId,
      ...review,
      date: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      createdAt: new Date().toISOString(),
    };
    await this.col('custom_reviews').insertOne({ ...created });
    return this.getCustomReviews(listingId);
  }

  async getPreferences(userId) {
    const st = await this.ensureUserState(userId);
    return st.preferences || { ...DEFAULT_PREFERENCES };
  }

  async setPreferences(userId, patch) {
    const st = await this.ensureUserState(userId);
    const current = st.preferences || { ...DEFAULT_PREFERENCES };
    const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(patch.currency)
      ? patch.currency
      : current.currency;
    const language = ['en-IN', 'en-US', 'hi-IN'].includes(patch.language)
      ? patch.language
      : current.language;
    const next = { currency, language, updatedAt: new Date().toISOString() };
    await this.col('user_states').updateOne({ userId }, { $set: { preferences: next } });
    return next;
  }

  async checkListingAvailability(listingId, checkIn, checkOut) {
    await this.ensureInitialized();
    const activeTrips = await this.col('trips')
      .find({ 'listing.id': listingId, status: { $ne: 'cancelled' } }, NO_ID)
      .toArray();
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
    await this.ensureInitialized();
    return this.col('trips').findOne({ id: tripId, userId }, NO_ID);
  }

  async addReport(report) {
    await this.ensureInitialized();
    const entry = {
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      listingId: report.listingId,
      reason: report.reason,
      details: report.details || '',
      reporterId: report.reporterId || null,
      status: 'received',
      createdAt: new Date().toISOString(),
    };
    await this.col('reports').insertOne({ ...entry });
    return entry;
  }

  async getReports(userId) {
    await this.ensureInitialized();
    const query = userId ? { reporterId: userId } : {};
    return this.col('reports').find(query, NO_ID).sort({ createdAt: -1 }).toArray();
  }

  async addSupportTicket(userId, ticket) {
    await this.ensureInitialized();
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
    await this.col('support_tickets').insertOne({ ...entry });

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
      await this.col('user_states').updateOne(
        { userId },
        { $push: { notifications: { $each: [ntf], $position: 0 } } }
      );
    }
    return entry;
  }

  async getSupportTickets(userId) {
    if (!userId) return [];
    await this.ensureInitialized();
    return this.col('support_tickets').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray();
  }

  async getHostListings(userId) {
    await this.ensureInitialized();
    return this.col('custom_listings').find({ ownerId: userId }, NO_ID).sort({ createdAt: -1 }).toArray();
  }

  async updateHostListing(userId, listingId, patch) {
    await this.ensureInitialized();
    const target = await this.col('custom_listings').findOne({ id: listingId }, NO_ID);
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
    if (patch.pricePerNight !== undefined) {
      const price = Number(patch.pricePerNight);
      if (Number.isFinite(price) && price >= 500) allowed.pricePerNight = Math.round(price);
    }
    if (typeof patch.instantBook === 'boolean') allowed.instantBook = patch.instantBook;
    if (typeof patch.status === 'string') allowed.status = patch.status;

    const updated = { ...target, ...allowed, updatedAt: new Date().toISOString() };
    await this.col('custom_listings').replaceOne({ id: listingId }, updated);
    return updated;
  }

  async deleteHostListing(userId, listingId) {
    await this.ensureInitialized();
    const target = await this.col('custom_listings').findOne({ id: listingId }, NO_ID);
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
    await this.col('custom_listings').deleteOne({ id: listingId });
    return { deletedId: listingId };
  }

  async getHostEarnings(userId) {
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

    const bookedTrips = await this.col('trips')
      .find({ 'listing.id': { $in: myIds }, status: { $ne: 'cancelled' } }, NO_ID)
      .toArray();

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
    await this.ensureInitialized();
    return this.col('payment_intents').findOne({ userId, idempotencyKey }, NO_ID);
  }

  async getPaymentIntentById(intentId) {
    if (!intentId) return null;
    await this.ensureInitialized();
    return this.col('payment_intents').findOne({ id: intentId }, NO_ID);
  }

  async findPaymentIntentByProviderId(providerIntentId) {
    if (!providerIntentId) return null;
    await this.ensureInitialized();
    return this.col('payment_intents').findOne({ providerIntentId }, NO_ID);
  }

  async recordWebhookEventOnce(eventId, metadata = {}) {
    await this.ensureInitialized();
    try {
      await this.col('webhook_events').insertOne({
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
    await this.ensureInitialized();
    const entry = {
      id: `pi_${crypto.randomUUID().slice(0, 10)}`,
      userId,
      status: 'requires_confirmation',
      createdAt: new Date().toISOString(),
      ...intent,
    };
    await this.col('payment_intents').insertOne({ ...entry });
    return entry;
  }

  async confirmPaymentAndCreateTrip(userId, { intentId, tripPayload, paymentOverride = null }) {
    await this.ensureUserState(userId);
    const intent = intentId ? await this.col('payment_intents').findOne({ id: intentId }, NO_ID) : null;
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
    await this.col('trips').insertOne({ ...createdTrip });

    if (intent) {
      await this.col('payment_intents').updateOne(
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
    await this.col('payments').insertOne({ ...txn });

    const ntf = {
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
    };
    await this.col('user_states').updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const [trips, st, payments] = await Promise.all([
      this.col('trips').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
      this.col('user_states').findOne({ userId }, NO_ID),
      this.col('payments').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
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
    await this.ensureUserState(userId);
    const target = await this.col('trips').findOne({ id: tripId, userId }, NO_ID);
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
    await this.col('trips').replaceOne({ id: tripId, userId }, updatedTrip);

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
    await this.col('payments').insertOne({ ...txn });

    const ntf = {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'booking',
      title: `Remaining balance paid · ${updatedTrip.confirmationCode}`,
      body: `₹${balance.toLocaleString('en-IN')} settled for ${updatedTrip.listing.title}. Your trip is paid in full.`,
      read: false,
      createdAt: new Date().toISOString(),
      targetPage: 'cost',
    };
    await this.col('user_states').updateOne(
      { userId },
      { $push: { notifications: { $each: [ntf], $position: 0 } } }
    );

    const [trips, st, payments] = await Promise.all([
      this.col('trips').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
      this.col('user_states').findOne({ userId }, NO_ID),
      this.col('payments').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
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
    await this.ensureInitialized();
    return this.col('payments').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray();
  }

  async getUpdatesSnapshot(userId) {
    const [st, trips, payments] = await Promise.all([
      this.ensureUserState(userId),
      this.col('trips').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
      this.col('payments').find({ userId }, NO_ID).sort({ createdAt: -1 }).toArray(),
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
      await this.col('user_states').updateOne({ userId }, { $set: { notifications } });
      added = 1;
    }

    return {
      notifications,
      added,
      serverTime: new Date().toISOString(),
    };
  }
}
