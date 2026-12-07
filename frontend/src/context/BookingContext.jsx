import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, userApi } from '../api/client';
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

export function BookingProvider({ children }) {
  const [savedIds, setSavedIds] = useState(() => readStorage('ab_wishlist', ['blr-1', 'goa-1']));
  const [collections, setCollections] = useState(() =>
    readStorage('ab_wishlist_collections', DEFAULT_COLLECTIONS)
  );
  const [trips, setTrips] = useState(() => readStorage('ab_trips', []));
  const [messagesByHost, setMessagesByHost] = useState(() => readStorage('ab_messages', {}));

  useEffect(() => {
    try {
      localStorage.setItem('ab_wishlist', JSON.stringify(savedIds));
      localStorage.setItem('ab_wishlist_collections', JSON.stringify(collections));
      localStorage.setItem('ab_trips', JSON.stringify(trips));
      localStorage.setItem('ab_messages', JSON.stringify(messagesByHost));
    } catch {
      // Ignore quota errors
    }
  }, [savedIds, collections, trips, messagesByHost]);

  const hydrateFromServer = useCallback((wishlist, serverTrips) => {
    if (Array.isArray(wishlist)) {
      setSavedIds(wishlist);
    }
    if (Array.isArray(serverTrips)) {
      setTrips(serverTrips);
    }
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
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId && !c.listingIds.includes(listingId)
          ? { ...c, listingIds: [...c.listingIds, listingId] }
          : c
      )
    );
  }, []);

  const createCollection = useCallback((name, initialListingId = null) => {
    const col = {
      id: `col-${Date.now()}`,
      name: name.trim(),
      listingIds: initialListingId ? [initialListingId] : [],
    };
    setCollections((prev) => [col, ...prev]);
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

  const confirmTrip = useCallback((trip) => {
    setTrips((prev) => [trip, ...prev]);
    if (getStoredToken()) {
      userApi.addTrip(trip).catch(() => {});
    }
  }, []);

  const cancelTrip = useCallback((tripId) => {
    setTrips((prev) =>
      prev.map((t) => (t.id === tripId ? { ...t, status: 'cancelled' } : t))
    );
  }, []);

  const sendMessageToHost = useCallback((listing, text) => {
    const threadId = `thread-${listing.id}`;
    const msg = {
      id: `m-${Date.now()}`,
      sender: 'guest',
      text: text.trim(),
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };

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
      const reply = {
        id: `m-reply-${Date.now()}`,
        sender: 'host',
        text: `Thanks for reaching out! Yes, ${listing.title} is available for your dates and includes ${
          listing.selfCheckIn ? '24/7 self check-in' : 'a personal welcome on arrival'
        }. Let me know if you need airport transfer or local tips in ${listing.city}.`,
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
    }, 650);
  }, []);

  return (
    <BookingContext.Provider
      value={{
        savedIds,
        collections,
        trips,
        messagesByHost,
        hydrateFromServer,
        toggleSave,
        saveToCollection,
        createCollection,
        confirmTrip,
        cancelTrip,
        sendMessageToHost,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}
