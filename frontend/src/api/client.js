const API_BASE = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');
const TOKEN_STORAGE_KEY = 'ab_auth_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Unable to reach the Airbnb server. Make sure the backend is running.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const authApi = {
  signup(payload) {
    return request('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  me() {
    return request('/api/auth/me', { method: 'GET' });
  },
  updateProfile(payload) {
    return request('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  updateRole(role) {
    return request('/api/auth/role', {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },
  changePassword(payload) {
    return request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return request('/api/auth/logout', { method: 'POST' });
  },
};

export const listingsApi = {
  getAll(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/listings${suffix}`, { method: 'GET' });
  },
  getById(id) {
    return request(`/api/listings/${encodeURIComponent(id)}`, { method: 'GET' });
  },
  addReview(id, payload) {
    return request(`/api/listings/${encodeURIComponent(id)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  deleteReview(id, reviewId) {
    return request(
      `/api/listings/${encodeURIComponent(id)}/reviews/${encodeURIComponent(reviewId)}`,
      { method: 'DELETE' }
    );
  },
  getDestinations() {
    return request('/api/destinations', { method: 'GET' });
  },
  report(id, payload) {
    return request(`/api/listings/${encodeURIComponent(id)}/report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  checkAvailability(id, { checkIn, checkOut } = {}) {
    const qs = new URLSearchParams();
    if (checkIn) qs.set('checkIn', checkIn);
    if (checkOut) qs.set('checkOut', checkOut);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/listings/${encodeURIComponent(id)}/availability${suffix}`, {
      method: 'GET',
    });
  },
};

export const bookingsApi = {
  quote(payload) {
    return request('/api/bookings/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const supportApi = {
  getTopics() {
    return request('/api/support/topics', { method: 'GET' });
  },
  getTickets() {
    return request('/api/support/tickets', { method: 'GET' });
  },
  createTicket(payload) {
    return request('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const hostApi = {
  estimate(params) {
    const qs = new URLSearchParams(params);
    return request(`/api/host/estimate?${qs.toString()}`, { method: 'GET' });
  },
  createListing(payload) {
    return request('/api/host/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getMyListings() {
    return request('/api/host/listings', { method: 'GET' });
  },
  updateListing(id, payload) {
    return request(`/api/host/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteListing(id) {
    return request(`/api/host/listings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  getEarnings() {
    return request('/api/host/earnings', { method: 'GET' });
  },
  getBookings() {
    return request('/api/host/bookings', { method: 'GET' });
  },
};

export const userApi = {
  saveWishlist(wishlist) {
    return request('/api/user/wishlist', {
      method: 'PUT',
      body: JSON.stringify({ wishlist }),
    });
  },
  saveCollections(collections) {
    return request('/api/user/collections', {
      method: 'PUT',
      body: JSON.stringify({ collections }),
    });
  },
  addTrip(trip) {
    return request('/api/user/trips', {
      method: 'POST',
      body: JSON.stringify(trip),
    });
  },
  cancelTrip(tripId) {
    return request(`/api/user/trips/${encodeURIComponent(tripId)}/cancel`, {
      method: 'PATCH',
    });
  },
  markNotificationRead(notifId) {
    return request(`/api/user/notifications/${encodeURIComponent(notifId)}/read`, {
      method: 'PATCH',
    });
  },
  markAllNotificationsRead() {
    return request('/api/user/notifications/read-all', {
      method: 'POST',
    });
  },
  deleteNotification(notifId) {
    return request(`/api/user/notifications/${encodeURIComponent(notifId)}`, {
      method: 'DELETE',
    });
  },
  saveBudget(budget) {
    return request('/api/user/budget', {
      method: 'PUT',
      body: JSON.stringify(budget),
    });
  },
  sendMessage(listing, text) {
    return request('/api/user/messages', {
      method: 'POST',
      body: JSON.stringify({ listing, text }),
    });
  },
  getReceipt(tripId) {
    return request(`/api/user/trips/${encodeURIComponent(tripId)}/receipt`, {
      method: 'GET',
    });
  },
  getPreferences() {
    return request('/api/user/preferences', { method: 'GET' });
  },
  savePreferences(preferences) {
    return request('/api/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences),
    });
  },
};

export const mapApi = {
  searchBounds(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/map/listings${suffix}`, { method: 'GET' });
  },
};

export const paymentsApi = {
  getConfig() {
    return request('/api/payments/config', { method: 'GET' });
  },
  createIntent(payload, idempotencyKey = '') {
    return request('/api/payments/intent', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(payload),
    });
  },
  confirm(payload, idempotencyKey = '') {
    return request('/api/payments/confirm', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(payload),
    });
  },
  settleBalance(tripId, payload = {}) {
    return request(`/api/payments/trips/${encodeURIComponent(tripId)}/settle`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getHistory() {
    return request('/api/payments/history', { method: 'GET' });
  },
};

export const updatesApi = {
  getSnapshot() {
    return request('/api/user/updates', { method: 'GET' });
  },
  syncAlerts() {
    return request('/api/user/updates/sync', { method: 'POST' });
  },
  getMessages() {
    return request('/api/user/messages', { method: 'GET' });
  },
};
