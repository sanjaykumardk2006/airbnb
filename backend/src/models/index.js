import mongoose from 'mongoose';

const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: null, trim: true, lowercase: true },
    phone: { type: String, default: null, trim: true },
    contact: { type: String, default: '' },
    role: { type: String, enum: ['guest', 'host'], default: 'guest' },
    avatar: { type: String, default: undefined },
    bio: { type: String, default: undefined },
    location: { type: String, default: undefined },
    passwordHash: { type: String, required: true },
    createdAt: { type: String, default: () => new Date().toISOString() },
    updatedAt: { type: String, default: undefined },
  },
  { collection: 'users', versionKey: false, strict: false }
);
UserSchema.index({ email: 1 }, { sparse: true });
UserSchema.index({ phone: 1 }, { sparse: true });

const UserStateSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    wishlist: { type: [String], default: [] },
    collections: { type: [Schema.Types.Mixed], default: [] },
    notifications: { type: [Schema.Types.Mixed], default: [] },
    budget: { type: Schema.Types.Mixed, default: () => ({}) },
    preferences: { type: Schema.Types.Mixed, default: () => ({}) },
    messages: { type: Schema.Types.Mixed, default: () => ({}) },
  },
  { collection: 'user_states', versionKey: false, strict: false }
);

const ListingSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, default: null, index: true },
    isCatalogSeed: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: 0, index: true },
    pillar: { type: String, default: 'homes', index: true },
    sectionId: { type: String, default: 'bengaluru', index: true },
    city: { type: String, required: true, index: true },
    neighborhood: { type: String, default: 'Central' },
    title: { type: String, required: true },
    fullTitle: { type: String, default: '' },
    description: { type: String, default: '' },
    propertyType: { type: String, default: 'Flat' },
    placeScope: { type: String, default: 'Entire home' },
    pricePerNight: { type: Number, required: true, min: 500 },
    guests: { type: Number, default: 2 },
    bedrooms: { type: Number, default: 1 },
    beds: { type: Number, default: 1 },
    bathrooms: { type: Number, default: 1 },
    allowsPets: { type: Boolean, default: false },
    instantBook: { type: Boolean, default: true },
    selfCheckIn: { type: Boolean, default: true },
    amenities: { type: [String], default: [] },
    images: { type: [String], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
    updatedAt: { type: String, default: undefined },
  },
  { collection: 'listings', versionKey: false, strict: false }
);

const CustomListingSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, required: true, index: true },
    pillar: { type: String, default: 'homes' },
    sectionId: { type: String, default: 'bengaluru' },
    city: { type: String, required: true },
    neighborhood: { type: String, default: 'Central' },
    title: { type: String, required: true },
    fullTitle: { type: String, default: '' },
    description: { type: String, default: '' },
    propertyType: { type: String, default: 'Flat' },
    placeScope: { type: String, default: 'Entire home' },
    pricePerNight: { type: Number, required: true, min: 500 },
    guests: { type: Number, default: 2 },
    bedrooms: { type: Number, default: 1 },
    beds: { type: Number, default: 1 },
    bathrooms: { type: Number, default: 1 },
    allowsPets: { type: Boolean, default: false },
    instantBook: { type: Boolean, default: true },
    selfCheckIn: { type: Boolean, default: true },
    amenities: { type: [String], default: [] },
    images: { type: [String], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
    updatedAt: { type: String, default: undefined },
  },
  { collection: 'custom_listings', versionKey: false, strict: false }
);

const CustomReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    listingId: { type: String, required: true, index: true },
    userId: { type: String, default: null, index: true },
    author: { type: String, required: true },
    city: { type: String, default: 'India' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    cleanliness: { type: Number, min: 1, max: 5, default: undefined },
    accuracy: { type: Number, min: 1, max: 5, default: undefined },
    checkIn: { type: Number, min: 1, max: 5, default: undefined },
    communication: { type: Number, min: 1, max: 5, default: undefined },
    location: { type: Number, min: 1, max: 5, default: undefined },
    value: { type: Number, min: 1, max: 5, default: undefined },
    text: { type: String, required: true },
    verifiedBooking: { type: Boolean, default: false },
    date: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  { collection: 'custom_reviews', versionKey: false, strict: false }
);

const TripSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    confirmationCode: { type: String, required: true },
    listing: { type: Schema.Types.Mixed, required: true },
    checkIn: { type: String, default: undefined },
    checkOut: { type: String, default: undefined },
    nights: { type: Number, default: 2 },
    guests: { type: Number, default: 2 },
    payMethod: { type: String, default: 'upi' },
    paymentMethod: { type: String, default: 'upi' },
    methodDetail: { type: String, default: '' },
    paymentProvider: { type: String, default: 'simulator' },
    providerOrderId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    totalInr: { type: Number, required: true },
    paidNowInr: { type: Number, required: true },
    remainingBalanceInr: { type: Number, default: 0 },
    paymentStatus: { type: String, default: 'paid' },
    status: { type: String, default: 'confirmed' },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  { collection: 'trips', versionKey: false, strict: false }
);

const PaymentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tripId: { type: String, default: null },
    type: { type: String, default: 'charge' },
    provider: { type: String, default: 'simulator' },
    providerOrderId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    method: { type: String, default: 'upi' },
    methodDetail: { type: String, default: '' },
    amountInr: { type: Number, required: true },
    status: { type: String, default: 'succeeded' },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  { collection: 'payments', versionKey: false, strict: false }
);

const PaymentIntentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    provider: { type: String, default: 'simulator' },
    providerIntentId: { type: String, default: undefined },
    providerOrderId: { type: String, default: undefined },
    idempotencyKey: { type: String, default: undefined },
    status: { type: String, default: 'requires_confirmation' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { collection: 'payment_intents', versionKey: false, strict: false }
);
PaymentIntentSchema.index({ idempotencyKey: 1 }, { sparse: true });
PaymentIntentSchema.index({ providerIntentId: 1 }, { sparse: true });

const ReportSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    listingId: { type: String, required: true },
    reason: { type: String, required: true },
    details: { type: String, default: '' },
    reporterId: { type: String, default: null },
    status: { type: String, default: 'received' },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  { collection: 'reports', versionKey: false, strict: false }
);

const SupportTicketSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: null, index: true },
    topic: { type: String, default: 'general' },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    contactEmail: { type: String, default: '' },
    status: { type: String, default: 'open' },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  { collection: 'support_tickets', versionKey: false, strict: false }
);

const RevokedTokenSchema = new Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    exp: { type: Number, required: true },
  },
  { collection: 'revoked_tokens', versionKey: false, strict: false }
);

const WebhookEventSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    processedAt: { type: String, default: () => new Date().toISOString() },
  },
  { collection: 'webhook_events', versionKey: false, strict: false }
);

export function createModels(conn) {
  const model = (name, schema) => conn.models[name] || conn.model(name, schema);
  return {
    User: model('User', UserSchema),
    UserState: model('UserState', UserStateSchema),
    Listing: model('Listing', ListingSchema),
    CustomListing: model('CustomListing', CustomListingSchema),
    CustomReview: model('CustomReview', CustomReviewSchema),
    Trip: model('Trip', TripSchema),
    Payment: model('Payment', PaymentSchema),
    PaymentIntent: model('PaymentIntent', PaymentIntentSchema),
    Report: model('Report', ReportSchema),
    SupportTicket: model('SupportTicket', SupportTicketSchema),
    RevokedToken: model('RevokedToken', RevokedTokenSchema),
    WebhookEvent: model('WebhookEvent', WebhookEventSchema),
  };
}
