import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, paymentsApi, updatesApi, userApi } from '../api/client';
import { createId } from '../utils/ids';
import { BookingContext } from './contextObjects';

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const DEFAULT_COLLECTIONS = [];

const DEFAULT_NOTIFICATIONS = [];

const DEFAULT_BUDGET = {
  limitInr: 45000,
  defaultGstin: '',
  alertThresholdPct: 85,
};

export function BookingProvider({ children }) {
  const [savedIds, setSavedIds] = useState(() =>
    getStoredToken() ? readStorage('ab_wishlist', []) : []
  );
  const [collections, setCollections] = useState(() =>
    getStoredToken() ? readStorage('ab_wishlist_collections', DEFAULT_COLLECTIONS) : []
  );
  const [trips, setTrips] = useState(() => (getStoredToken() ? readStorage('ab_trips', []) : []));
  const [messagesByHost, setMessagesByHost] = useState(() =>
    getStoredToken() ? readStorage('ab_messages', {}) : {}
  );
  const [notifications, setNotifications] = useState(() =>
    getStoredToken() ? readStorage('ab_notifications', DEFAULT_NOTIFICATIONS) : []
  );
  const [budget, setBudget] = useState(() =>
    getStoredToken() ? readStorage('ab_budget', DEFAULT_BUDGET) : DEFAULT_BUDGET
  );
  const [payments, setPayments] = useState(() =>
    getStoredToken() ? readStorage('ab_payments', []) : []
  );

  useEffect(() => {
    try {
      localStorage.setItem('ab_wishlist', JSON.stringify(savedIds));
      localStorage.setItem('ab_wishlist_collections', JSON.stringify(collections));
      localStorage.setItem('ab_trips', JSON.stringify(trips));
      localStorage.setItem('ab_messages', JSON.stringify(messagesByHost));
      localStorage.setItem('ab_notifications', JSON.stringify(notifications));
      localStorage.setItem('ab_budget', JSON.stringify(budget));
      localStorage.setItem('ab_payments', JSON.stringify(payments));
    } catch {
      // Ignore quota errors
    }
  }, [savedIds, collections, trips, messagesByHost, notifications, budget, payments]);

  const hydrateFromServer = useCallback((resources) => {
    if (!resources) return;
    if (Array.isArray(resources.wishlist)) setSavedIds(resources.wishlist);
    if (Array.isArray(resources.collections)) setCollections(resources.collections);
    if (Array.isArray(resources.trips)) setTrips(resources.trips);
    if (Array.isArray(resources.notifications)) setNotifications(resources.notifications);
    if (resources.budget && typeof resources.budget === 'object') setBudget(resources.budget);
    if (resources.messages && typeof resources.messages === 'object') setMessagesByHost(resources.messages);
    if (Array.isArray(resources.payments)) setPayments(resources.payments);
  }, []);

  const toggleSave = useCallback((id, onFeedback) => {
    if (!getStoredToken()) {
      onFeedback?.('Please log in to save places to your wishlist');
      return;
    }
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (onFeedback) {
        onFeedback(exists ? 'Removed from Wishlists' : 'Saved to Wishlists');
      }
      userApi.saveWishlist(next).catch(() => {});
      if (exists) {
        setCollections((cols) =>
          cols.map((c) => ({
            ...c,
            listingIds: c.listingIds.filter((lid) => lid !== id),
          }))
        );
      }
      return next;
    });
  }, []);

  const saveToCollection = useCallback((collectionId, listingId) => {
    if (!getStoredToken()) return;
    setSavedIds((prev) => {
      const next = prev.includes(listingId) ? prev : [...prev, listingId];
      userApi.saveWishlist(next).catch(() => {});
      return next;
    });
    setCollections((prev) => {
      const nextCols = prev.map((c) =>
        c.id === collectionId && !c.listingIds.includes(listingId)
          ? { ...c, listingIds: [...c.listingIds, listingId] }
          : c
      );
      userApi.saveCollections(nextCols).catch(() => {});
      return nextCols;
    });
  }, []);

  const createCollection = useCallback((name, initialListingId = null) => {
    if (!getStoredToken()) return null;
    const col = {
      id: createId('col'),
      name: name.trim(),
      listingIds: initialListingId ? [initialListingId] : [],
    };
    setCollections((prev) => {
      const nextCols = [col, ...prev];
      userApi.saveCollections(nextCols).catch(() => {});
      return nextCols;
    });
    if (initialListingId) {
      setSavedIds((prev) => {
        const next = prev.includes(initialListingId) ? prev : [...prev, initialListingId];
        userApi.saveWishlist(next).catch(() => {});
        return next;
      });
    }
    return col;
  }, []);

  const confirmTrip = useCallback(async (trip, intentPayload = null, onGatewayConfirm = null) => {
    if (!getStoredToken()) {
      throw new Error('Please log in to complete a booking or payment transaction.');
    }
    let res;
    if (intentPayload) {
      const idempKey = `idem_${trip.id}`;
      const { intent } = await paymentsApi.createIntent(intentPayload, idempKey);
      let gatewayConfirmData = {};
      if (
        typeof onGatewayConfirm === 'function' &&
        (intent?.provider === 'stripe' || intent?.provider === 'razorpay')
      ) {
        const confirmed = await onGatewayConfirm(intent);
        if (confirmed && typeof confirmed === 'object') {
          gatewayConfirmData = confirmed;
        }
      }
      res = await paymentsApi.confirm(
        { intentId: intent.id, trip, ...gatewayConfirmData },
        idempKey
      );
    } else {
      res = await userApi.addTrip(trip);
    }
    if (Array.isArray(res.trips)) setTrips(res.trips);
    else setTrips((prev) => [trip, ...prev]);
    if (Array.isArray(res.notifications)) setNotifications(res.notifications);
    if (Array.isArray(res.payments)) setPayments(res.payments);
    return res;
  }, []);

  const settleTripBalance = useCallback(async (tripId, paymentDetails = {}) => {
    if (!getStoredToken()) {
      throw new Error('Please log in to settle your remaining balance.');
    }
    const res = await paymentsApi.settleBalance(tripId, paymentDetails);
    if (Array.isArray(res.trips)) setTrips(res.trips);
    if (Array.isArray(res.notifications)) setNotifications(res.notifications);
    if (Array.isArray(res.payments)) setPayments(res.payments);
    return res;
  }, []);

  const cancelTrip = useCallback((tripId) => {
    if (!getStoredToken()) return;
    let cancelledCode = '';
    let cancelledTitle = '';
    setTrips((prev) =>
      prev.map((t) => {
        if (t.id === tripId) {
          cancelledCode = t.confirmationCode;
          cancelledTitle = t.listing.title;
          return { ...t, status: 'cancelled' };
        }
        return t;
      })
    );

    if (cancelledCode) {
      setNotifications((prev) => [
        {
          id: createId('ntf'),
          type: 'booking',
          title: `Reservation cancelled · ${cancelledCode}`,
          body: `Refund initiated for ${cancelledTitle}.`,
          read: false,
          createdAt: new Date().toISOString(),
          targetPage: 'trips',
        },
        ...prev,
      ]);
    }

    userApi
      .cancelTrip(tripId)
      .then((res) => {
        if (Array.isArray(res.trips)) setTrips(res.trips);
        if (Array.isArray(res.notifications)) setNotifications(res.notifications);
        if (Array.isArray(res.payments)) setPayments(res.payments);
      })
      .catch(() => {});
  }, []);

  const markNotificationRead = useCallback((notifId) => {
    if (!getStoredToken()) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    userApi.markNotificationRead(notifId).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    if (!getStoredToken()) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    userApi.markAllNotificationsRead().catch(() => {});
  }, []);

  const deleteNotification = useCallback((notifId) => {
    if (!getStoredToken()) return;
    setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    userApi.deleteNotification(notifId).catch(() => {});
  }, []);

  const updateBudget = useCallback(async (patch) => {
    if (!getStoredToken()) {
      throw new Error('Please log in to save travel budget settings.');
    }
    const next = { ...budget, ...patch };
    const res = await userApi.saveBudget(next);
    const saved = res?.budget || next;
    setBudget(saved);
    return saved;
  }, [budget]);

  const sendMessageToHost = useCallback((listing, text) => {
    if (!getStoredToken()) return;
    userApi
      .sendMessage(listing, text)
      .then((res) => {
        if (res.messages) setMessagesByHost(res.messages);
        if (Array.isArray(res.notifications)) setNotifications(res.notifications);
      })
      .catch(() => {});
  }, []);

  const refreshUpdates = useCallback(async () => {
    if (!getStoredToken()) return null;
    try {
      const snap = await updatesApi.getSnapshot();
      hydrateFromServer(snap);
      return snap;
    } catch {
      return null;
    }
  }, [hydrateFromServer]);

  const syncPriceUpdates = useCallback(async () => {
    if (!getStoredToken()) return { added: 0 };
    const res = await updatesApi.syncAlerts();
    if (Array.isArray(res.notifications)) {
      setNotifications(res.notifications);
    }
    return res;
  }, []);

  const refreshMessages = useCallback(async () => {
    if (!getStoredToken()) return null;
    try {
      const res = await updatesApi.getMessages();
      if (res.messages) setMessagesByHost(res.messages);
      return res.messages;
    } catch {
      return null;
    }
  }, []);

  const resetSession = useCallback(() => {
    setSavedIds([]);
    setCollections(DEFAULT_COLLECTIONS);
    setTrips([]);
    setMessagesByHost({});
    setNotifications(DEFAULT_NOTIFICATIONS);
    setBudget(DEFAULT_BUDGET);
    setPayments([]);
    try {
      [
        'ab_wishlist',
        'ab_wishlist_collections',
        'ab_trips',
        'ab_messages',
        'ab_notifications',
        'ab_budget',
        'ab_payments',
      ].forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <BookingContext.Provider
      value={{
        savedIds,
        collections,
        trips,
        messagesByHost,
        notifications,
        budget,
        payments,
        hydrateFromServer,
        resetSession,
        toggleSave,
        saveToCollection,
        createCollection,
        confirmTrip,
        settleTripBalance,
        cancelTrip,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        updateBudget,
        sendMessageToHost,
        refreshUpdates,
        syncPriceUpdates,
        refreshMessages,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}
