import { createContext, useContext, useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

function readCachedUser() {
  try {
    const raw = localStorage.getItem('ab_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children, onHydrateResources }) {
  const [currentUser, setCurrentUser] = useState(readCachedUser);
  const [authModalMode, setAuthModalMode] = useState(null); // null | 'login' | 'signup'

  useEffect(() => {
    try {
      localStorage.setItem('ab_user', JSON.stringify(currentUser));
    } catch {
      // Ignore storage errors
    }
  }, [currentUser]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return undefined;

    let active = true;
    authApi
      .me()
      .then((res) => {
        if (!active) return;
        setCurrentUser(res.user);
        if (onHydrateResources) {
          onHydrateResources(res.wishlist, res.trips);
        }
      })
      .catch(() => {
        if (!active) return;
        setStoredToken('');
        setCurrentUser(null);
      });

    return () => {
      active = false;
    };
  }, [onHydrateResources]);

  function openAuth(mode = 'login') {
    setAuthModalMode(mode);
  }

  function closeAuth() {
    setAuthModalMode(null);
  }

  function handleAuthSuccess(res) {
    setCurrentUser(res.user);
    if (onHydrateResources) {
      onHydrateResources(res.wishlist, res.trips);
    }
    setAuthModalMode(null);
  }

  function logout() {
    authApi.logout().catch(() => {});
    setStoredToken('');
    setCurrentUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authModalMode,
        openAuth,
        closeAuth,
        handleAuthSuccess,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
