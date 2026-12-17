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

const DEFAULT_COLLECTIONS = [
  { id: 'col-goa', name: 'Goa December', listingIds: ['goa-1'] },
  { id: 'col-blr', name: 'Bengaluru Workcations', listingIds: ['blr-1'] },
];

const DEFAULT_NOTIFICATIONS = [
  {
    id: 'ntf-seed-1',
    type: 'price_drop',
    title: 'Price drop on your Bengaluru shortlist',
    body: 'Sunlit 2BHK Loft off 12th Main, Indiranagar is 12% lower for 12–14 Dec.',
    read: false,
    createdAt: '2026-12-08T09:30:00.000Z',
    targetListingId: 'blr-1',
  },
  {
    id: 'ntf-seed-2',
    type: 'security',
    title: 'AirCover & UPI checkout ready',
    body: 'Pay via UPI, Card, or NetBanking and track GST invoices under Cost & budget.',
    read: false,
    createdAt: '2026-12-08T08:00:00.000Z',
  },
];

const DEFAULT_BUDGET = {
  limitInr: 45000,
  defaultGstin: '',
  alertThresholdPct: 85,
};

export function BookingProvider({ children }) {
  const [savedIds, setSavedIds] = useState(() => readStorage('ab_wishlist', ['blr-1', 'goa-1']));
  const [collections, setCollections] = useState(() =>
    readStorage('ab_wishlist_collections', DEFAULT_COLLECTIONS)
  );
  const [trips, setTrips] = useState(() => readStorage('ab_trips', []));
  const [messagesByHost, setMessagesByHost] = useState(() => readStorage('ab_messages', {}));
  const [notifications, setNotifications] = useState(() =>
    readStorage('ab_notifications', DEFAULT_NOTIFICATIONS)
  );
  const [budget, setBudget] = useState(() => readStorage('ab_budget', DEFAULT_BUDGET));
  const [payments, setPayments] = useState(() => readStorage('ab_payments', []));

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
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (onFeedback) {
        onFeedback(exists ? 'Removed from Wishlists' : 'Saved to Wishlists');
      }
      if (getStoredToken()) {
        userApi.saveWishlist(next).catch(() => {});
      }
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
    setSavedIds((prev) => {
      const next = prev.includes(listingId) ? prev : [...prev, listingId];
      if (getStoredToken()) {
        userApi.saveWishlist(next).catch(() => {});
      }
      return next;
    });
    setCollections((prev) => {
      const nextCols = prev.map((c) =>
        c.id === collectionId && !c.listingIds.includes(listingId)
          ? { ...c, listingIds: [...c.listingIds, listingId] }
          : c
      );
      if (getStoredToken()) {
        userApi.saveCollections(nextCols).catch(() => {});
      }
      return nextCols;
    });
  }, []);

  const createCollection = useCallback((name, initialListingId = null) => {
    const col = {
      id: createId('col'),
      name: name.trim(),
      listingIds: initialListingId ? [initialListingId] : [],
    };
    setCollections((prev) => {
      const nextCols = [col, ...prev];
      if (getStoredToken()) {
        userApi.saveCollections(nextCols).catch(() => {});
      }
      return nextCols;
    });
    if (initialListingId) {
      setSavedIds((prev) => {
        const next = prev.includes(initialListingId) ? prev : [...prev, initialListingId];
        if (getStoredToken()) {
          userApi.saveWishlist(next).catch(() => {});
        }
        return next;
      });
    }
    return col;
  }, []);

  const confirmTrip = useCallback(async (trip, intentPayload = null, onGatewayConfirm = null) => {
    if (getStoredToken()) {
      let res;
      if (intentPayload) {
        const idempKey = `idem_${trip.id}`;
        const { intent } = await paymentsApi.createIntent(intentPayload, idempKey);
        if (typeof onGatewayConfirm === 'function' && intent?.provider === 'stripe') {
          await onGatewayConfirm(intent);
        }
        res = await paymentsApi.confirm({ intentId: intent.id, trip }, idempKey);
      } else {
        res = await userApi.addTrip(trip);
      }
      if (Array.isArray(res.trips)) setTrips(res.trips);
      else setTrips((prev) => [trip, ...prev]);
      if (Array.isArray(res.notifications)) setNotifications(res.notifications);
      if (Array.isArray(res.payments)) setPayments(res.payments);
      return res;
    }

    setTrips((prev) => [trip, ...prev]);
    setPayments((prev) => [
      {
        id: createId('txn'),
        tripId: trip.id,
        confirmationCode: trip.confirmationCode,
        listingTitle: trip.listing?.title || 'Stay',
        type: 'charge',
        method: trip.payMethod || 'upi',
        amountInr: trip.paidNowInr ?? trip.totalInr,
        status: 'succeeded',
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setNotifications((prev) => [
      {
        id: createId('ntf'),
        type: 'booking',
        title: `Booking confirmed · ${trip.confirmationCode}`,
        body: `${trip.listing.title} in ${trip.listing.city} (${trip.nights} night${
          trip.nights > 1 ? 's' : ''
        }) is confirmed.`,
        read: false,
        createdAt: new Date().toISOString(),
        targetPage: 'trips',
      },
      ...prev,
    ]);
    return { trips: [trip] };
  }, []);

  const settleTripBalance = useCallback(async (tripId, paymentDetails = {}) => {
    if (getStoredToken()) {
      const res = await paymentsApi.settleBalance(tripId, paymentDetails);
      if (Array.isArray(res.trips)) setTrips(res.trips);
      if (Array.isArray(res.notifications)) setNotifications(res.notifications);
      if (Array.isArray(res.payments)) setPayments(res.payments);
      return res;
    }

    let settled = null;
    setTrips((prev) =>
      prev.map((t) => {
        if (t.id === tripId) {
          settled = {
            ...t,
            paidNowInr: t.totalInr,
            remainingBalanceInr: 0,
            paymentStatus: 'paid',
          };
          return settled;
        }
        return t;
      })
    );
    if (settled) {
      const balanceAmt = Math.max(0, (settled.totalInr || 0) - (settled.paidNowInr || 0));
      setPayments((prev) => [
        {
          id: createId('txn'),
          tripId,
          confirmationCode: settled.confirmationCode,
          listingTitle: settled.listing?.title || 'Stay',
          type: 'balance_settlement',
          method: paymentDetails.paymentMethod || 'upi',
          amountInr: balanceAmt || settled.totalInr,
          status: 'succeeded',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    return { trip: settled };
  }, []);

  const cancelTrip = useCallback((tripId) => {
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

    if (getStoredToken()) {
      userApi
        .cancelTrip(tripId)
        .then((res) => {
          if (Array.isArray(res.trips)) setTrips(res.trips);
          if (Array.isArray(res.notifications)) setNotifications(res.notifications);
          if (Array.isArray(res.payments)) setPayments(res.payments);
        })
        .catch(() => {});
    }
  }, []);

  const markNotificationRead = useCallback((notifId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    if (getStoredToken()) {
      userApi.markNotificationRead(notifId).catch(() => {});
    }
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (getStoredToken()) {
      userApi.markAllNotificationsRead().catch(() => {});
    }
  }, []);

  const deleteNotification = useCallback((notifId) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    if (getStoredToken()) {
      userApi.deleteNotification(notifId).catch(() => {});
    }
  }, []);

  const updateBudget = useCallback((patch) => {
    setBudget((prev) => {
      const next = { ...prev, ...patch };
      if (getStoredToken()) {
        userApi.saveBudget(next).catch(() => {});
      }
      return next;
    });
  }, []);

  const sendMessageToHost = useCallback((listing, text) => {
    const threadId = `thread-${listing.id}`;
    const msg = {
      id: createId('m'),
      sender: 'guest',
      text: text.trim(),
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };

    if (getStoredToken()) {
      userApi
        .sendMessage(listing, text)
        .then((res) => {
          if (res.messages) setMessagesByHost(res.messages);
          if (Array.isArray(res.notifications)) setNotifications(res.notifications);
        })
        .catch(() => {});
      return;
    }

    setMessagesByHost((prev) => {
      const existing = prev[threadId] || {
        threadId,
        listing,
        hostName: listing.host?.name || 'Host',
        hostAvatar: listing.host?.avatar,
        messages: [
          {
            id: 'm-welcome',
            sender: 'host',
            text: `Hi! Thanks for checking out ${listing.title}. Happy to answer any questions about dates, check-in, or local tips.`,
            time: '10:15 am',
          },
        ],
      };
      return {
        ...prev,
        [threadId]: {
          ...existing,
          messages: [...existing.messages, msg],
        },
      };
    });

    window.setTimeout(() => {
      const replyText = `Thanks for reaching out! Yes, ${listing.title} is available for your dates and includes ${
        listing.selfCheckIn ? '24/7 self check-in' : 'a personal welcome on arrival'
      }.`;
      const reply = {
        id: createId('m'),
        sender: 'host',
        text: replyText,
        time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessagesByHost((prev) => {
        const current = prev[threadId];
        if (!current) return prev;
        return {
          ...prev,
          [threadId]: {
            ...current,
            messages: [...current.messages, reply],
          },
        };
      });
      setNotifications((prev) => [
        {
          id: createId('ntf'),
          type: 'message',
          title: `New message from ${listing.host?.name || 'Host'}`,
          body: replyText,
          read: false,
          createdAt: new Date().toISOString(),
          targetThreadId: threadId,
        },
        ...prev,
      ]);
    }, 650);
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
    setSavedIds(['blr-1', 'goa-1']);
    setCollections(DEFAULT_COLLECTIONS);
    setTrips([]);
    setMessagesByHost({});
    setNotifications(DEFAULT_NOTIFICATIONS);
    setBudget(DEFAULT_BUDGET);
    setPayments([]);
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
