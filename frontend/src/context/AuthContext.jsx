import { useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from '../api/client';
import { AuthContext } from './contextObjects';

function readCachedUser() {
  try {
    if (!getStoredToken()) return null;
    const raw = localStorage.getItem('ab_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children, onHydrateResources }) {
  const [currentUser, setCurrentUser] = useState(readCachedUser);
  const [authModalMode, setAuthModalMode] = useState(null);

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
          onHydrateResources(res);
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

  function calculateProfileCompletion(user) {
    if (!user) return 0;
    let completed = 0;
    let total = 0;

    // Name
    total++; completed += !!user.name;

    // Email/Phone
    total++; completed += !!user.email || !!user.phone;

    // Profile picture
    total++; completed += !!user.avatar;

    // Bio
    total++; completed += !!user.bio;

    // Address/Location
    total++; completed += !!user.location;

    return total > 0 ? Math.round((completed / total) * 100) : 0;
  }

  function handleAuthSuccess(res) {
    setCurrentUser(res.user);
    if (onHydrateResources) {
      onHydrateResources(res);
    }
    setAuthModalMode(null);
  }

  async function updateUserProfile(payload) {
    const res = await authApi.updateProfile(payload);
    setCurrentUser(res.user);
    return res.user;
  }

  async function updateUserRole(role) {
    const res = await authApi.updateRole(role);
    setCurrentUser(res.user);
    return res.user;
  }

  function syncUser(nextUser) {
    if (nextUser) setCurrentUser(nextUser);
  }

  async function changePassword(payload) {
    const res = await authApi.changePassword(payload);
    if (onHydrateResources && Array.isArray(res.notifications)) {
      onHydrateResources({ notifications: res.notifications });
    }
    return res;
  }

  function logout() {
    authApi.logout().catch(() => {});
    setStoredToken('');
    setCurrentUser(null);
  }

  const profileCompletion = calculateProfileCompletion(currentUser);

  useEffect(() => {
    try {
      localStorage.setItem('ab_user_profilePct', JSON.stringify(profileCompletion));
    } catch {
      // Ignore storage errors
    }
  }, [profileCompletion]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authModalMode,
        openAuth,
        closeAuth,
        handleAuthSuccess,
        updateUserProfile,
        updateUserRole,
        syncUser,
        changePassword,
        logout,
        profileCompletion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
