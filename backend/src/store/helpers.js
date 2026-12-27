import crypto from 'node:crypto';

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
  const { passwordHash: _removed, _id: _mongoId, ...safe } = user;
  return {
    ...safe,
    role: safe.role === 'host' ? 'host' : 'guest',
  };
}

export const DEFAULT_BUDGET = {
  limitInr: 45000,
  defaultGstin: '',
  alertThresholdPct: 85,
};

export const DEFAULT_PREFERENCES = {
  currency: 'INR',
  language: 'en-IN',
};

export const DEFAULT_COLLECTIONS = [
  { id: 'col-goa', name: 'Goa December', listingIds: ['goa-1'] },
  { id: 'col-blr', name: 'Bengaluru Workcations', listingIds: ['blr-1'] },
];

export function buildInitialNotifications(name) {
  const now = new Date().toISOString();
  return [
    {
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      type: 'price_drop',
      title: 'Price drop on your Bengaluru shortlist',
      body: 'Sunlit 2BHK Loft off 12th Main, Indiranagar is 12% lower for upcoming dates.',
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
