/**
 * src/hooks/useAuth.js
 * ----------------------------------------------------
 * Manages persistent JWT session & current user profile via localStorage
 * and validates an existing stored token once against GET /auth/me on mount.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMe, logoutUser } from '../services/api';

const TOKEN_STORAGE_KEY = 'homefood_jwt';
const USER_STORAGE_KEY = 'homefood_user';

function readStoredUser() {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [token, setToken] = useState(() => window.localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [user, setUser] = useState(() => readStoredUser());
  const [isCheckingSession, setIsCheckingSession] = useState(() =>
    Boolean(window.localStorage.getItem(TOKEN_STORAGE_KEY))
  );
  const initialTokenRef = useRef(token);

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    if (nextToken && nextUser) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(USER_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    const storedToken = initialTokenRef.current;
    if (!storedToken) return;

    let mounted = true;
    fetchMe(storedToken)
      .then((res) => {
        if (mounted && res.user) {
          persistSession(storedToken, res.user);
        }
      })
      .catch((err) => {
        // Clear session only when backend explicitly rejects the token (401/403)
        if (mounted && (err.status === 401 || err.status === 403)) {
          persistSession('', null);
        }
      })
      .finally(() => {
        if (mounted) setIsCheckingSession(false);
      });

    return () => {
      mounted = false;
    };
  }, [persistSession]);

  const loginSuccess = useCallback(
    (nextToken, nextUser) => {
      persistSession(nextToken, nextUser);
    },
    [persistSession]
  );

  const updateUser = useCallback((nextUser) => {
    if (!nextUser) return;
    setUser(nextUser);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
  }, []);

  const logout = useCallback(async () => {
    const currentToken = token;
    persistSession('', null);
    if (currentToken) {
      try {
        await logoutUser(currentToken);
      } catch {
        // Stateless JWT: client cleanup is authoritative
      }
    }
  }, [token, persistSession]);

  return {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    isCheckingSession,
    loginSuccess,
    updateUser,
    logout,
  };
}
