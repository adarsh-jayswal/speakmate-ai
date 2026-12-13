import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearCsrfToken,
  getRememberMePreference,
  setRememberMePreference,
  setUnauthorizedHandler,
} from '../services/apiClient';
import {
  deleteAccount,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  verifyEmailToken,
} from '../services/authService';

const REMEMBER_EMAIL_KEY = 'speakmate_remembered_email';
const AuthContext = createContext(null);

function loadRememberedEmail() {
  try {
    if (typeof window !== 'undefined' && window.localStorage && getRememberMePreference()) {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
    }
  } catch {
    // Ignore storage errors
  }
  return '';
}

function persistRememberedEmail(email, rememberMe) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (rememberMe && email) {
      window.localStorage.setItem(REMEMBER_EMAIL_KEY, email);
    } else {
      window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');
  const [rememberMe, setRememberMe] = useState(getRememberMePreference);
  const [rememberedEmail, setRememberedEmail] = useState(loadRememberedEmail);

  const handleSessionInvalidated = useCallback((reason) => {
    clearCsrfToken();
    setUser(null);
    setAuthLoading(false);
    setSessionMessage(
      reason || 'Your session has expired or is invalid. Please log in again.'
    );
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionInvalidated);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionInvalidated]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sessionPayload = await getCurrentUser({ skipUnauthorizedHandler: true });
        if (!cancelled) {
          setUser(sessionPayload?.user || null);
          setSessionMessage('');
        }
      } catch {
        if (!cancelled) {
          clearCsrfToken();
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password, shouldRemember = false) => {
    const trimmedEmail = email.trim();
    const sessionPayload = await loginUser({ email: trimmedEmail, password });
    setRememberMePreference(shouldRemember);
    persistRememberedEmail(trimmedEmail, shouldRemember);
    setRememberMe(Boolean(shouldRemember));
    setRememberedEmail(shouldRemember ? trimmedEmail : '');
    setUser(sessionPayload.user);
    setSessionMessage('');
    return sessionPayload.user;
  }, []);

  const register = useCallback(async (fullName, email, password) => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const sessionPayload = await registerUser({
      fullName: trimmedName,
      email: trimmedEmail,
      password,
    });
    setRememberMePreference(false);
    setRememberMe(false);
    setUser(sessionPayload.user);
    setSessionMessage('');
    return sessionPayload.user;
  }, []);

  const verifyEmail = useCallback(async (token) => {
    const sessionPayload = await verifyEmailToken(token);
    setUser(sessionPayload.user);
    setSessionMessage('');
    return sessionPayload;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session state even if backend logout fails
    } finally {
      clearCsrfToken();
      setUser(null);
      setSessionMessage('');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const sessionPayload = await getCurrentUser({ skipUnauthorizedHandler: true });
    const nextUser = sessionPayload?.user || null;
    setUser(nextUser);
    return nextUser;
  }, []);

  const clearLocalAuth = useCallback(() => {
    clearCsrfToken();
    setUser(null);
    setSessionMessage('');
  }, []);

  const deleteUserAccount = useCallback(async (password) => {
    const currentUserId = user?.id;
    const res = await deleteAccount(password);
    clearCsrfToken();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        if (currentUserId) {
          window.localStorage.removeItem(`speakmate_user_prefs_v1_${currentUserId}`);
        }
      }
    } catch {
      // Ignore storage cleanup errors
    }
    setUser(null);
    setRememberMe(false);
    setRememberedEmail('');
    setSessionMessage('');
    return res;
  }, [user?.id]);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('');
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isEmailVerified: Boolean(user?.email_verified),
      authLoading,
      sessionMessage,
      rememberMe,
      rememberedEmail,
      login,
      register,
      verifyEmail,
      logout,
      refreshUser,
      clearLocalAuth,
      deleteUserAccount,
      clearSessionMessage,
    }),
    [
      user,
      authLoading,
      sessionMessage,
      rememberMe,
      rememberedEmail,
      login,
      register,
      verifyEmail,
      logout,
      refreshUser,
      clearLocalAuth,
      deleteUserAccount,
      clearSessionMessage,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
