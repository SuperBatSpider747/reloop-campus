import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearApiCache, getToken, setToken, setUnauthorizedHandler } from '../api/client';
import { authApi, metaApi, notificationsApi } from '../api/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    clearApiCache();
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const refreshMeta = useCallback(async () => {
    try {
      const res = await metaApi.get();
      setMeta(res.data);
      return res.data;
    } catch {
      return null;
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!getToken()) return;
    try {
      const res = await notificationsApi.list({ limit: 15 });
      setNotifications(res.data || []);
      setUnreadCount(res.meta?.unread ?? 0);
    } catch {
      /* ignore transient notification errors */
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return null;
    try {
      const res = await authApi.me();
      setUser(res.data);
      refreshNotifications();
      return res.data;
    } catch {
      logout();
      return null;
    }
  }, [logout, refreshNotifications]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshMeta();
      if (getToken()) {
        try {
          const res = await authApi.me();
          if (active) {
            setUser(res.data);
            refreshNotifications();
          }
        } catch {
          if (active) logout();
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [logout, refreshMeta, refreshNotifications]);

  const login = useCallback(
    async (email, password) => {
      clearApiCache();
      const res = await authApi.login({ email, password });
      setToken(res.data.token);
      setUser(res.data.user);
      refreshMeta();
      refreshNotifications();
      return res.data.user;
    },
    [refreshMeta, refreshNotifications],
  );

  const loginDemoStudent = useCallback(async () => {
    clearApiCache();
    const res = await authApi.demoStudent();
    setToken(res.data.token);
    setUser(res.data.user);
    refreshMeta();
    refreshNotifications();
    return res.data.user;
  }, [refreshMeta, refreshNotifications]);

  const register = useCallback(
    async (payload) => {
      clearApiCache();
      const res = await authApi.register(payload);
      setToken(res.data.token);
      setUser(res.data.user);
      refreshMeta();
      refreshNotifications();
      return res.data.user;
    },
    [refreshMeta, refreshNotifications],
  );

  const markRead = useCallback(async (id) => {
    await notificationsApi.markRead(id);
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const markAllRead = useCallback(async () => {
    await notificationsApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }, []);

  const value = {
    user,
    meta,
    loading,
    notifications,
    unreadCount,
    login,
    loginDemoStudent,
    register,
    logout,
    refreshUser,
    refreshMeta,
    refreshNotifications,
    markRead,
    markAllRead,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
