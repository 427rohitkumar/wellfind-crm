import { useState, useEffect, useCallback, useMemo } from 'react';
import { AuthContext } from './authContextDef';
import {
  getAuthToken,
  getAuthUser,
  apiRequest,
  setAuthSession,
  clearAuthSession,
  loginAdmin,
  logoutAdmin,
} from '@/services/apiClient';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getAuthToken());
  const [user, setUser] = useState(() => getAuthUser());
  const [activeRole, setActiveRole] = useState(() => {
    const saved = localStorage.getItem('wellfind_active_role');
    const u = getAuthUser();
    if (saved) return saved;
    return u?.role || null;
  });
  const [isLoading, setIsLoading] = useState(false);

  // Sync state if unauthorized event is fired
  useEffect(() => {
    const handleUnauthorized = () => {
      setToken('');
      setUser(null);
      setActiveRole(null);
      localStorage.removeItem('wellfind_active_role');
      clearAuthSession();
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, []);

  // Keep activeRole valid for the current user without synchronous setState in useEffect
  const resolvedActiveRole = useMemo(() => {
    if (!user) return null;
    const assigned = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
    if (activeRole && assigned.includes(activeRole)) return activeRole;
    if (user.activeRole && assigned.includes(user.activeRole)) return user.activeRole;
    return user.role || assigned[0] || null;
  }, [user, activeRole]);

  useEffect(() => {
    if (resolvedActiveRole) {
      localStorage.setItem('wellfind_active_role', resolvedActiveRole);
    }
  }, [resolvedActiveRole]);

  // Sessions created before roles existed have no permission map or multi-roles: fetch once.
  useEffect(() => {
    if (!token || !user || (user.permissions && user.roles) || user.role === 'teacher') return;
    let alive = true;
    apiRequest('/api/auth/me')
      .then((res) => {
        if (!alive || !res?.user) return;
        const next = { ...user, ...res.user };
        setUser(next);
        setAuthSession(token, next);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [token, user]);

  const switchActiveRole = useCallback((newRole) => {
    if (user) {
      const assigned = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
      if (!assigned.includes(newRole)) return;
      setActiveRole(newRole);
      localStorage.setItem('wellfind_active_role', newRole);
      const nextUser = { ...user, activeRole: newRole };
      setUser(nextUser);
      setAuthSession(token, nextUser);
    }
  }, [user, token]);

  const login = useCallback(async (email, password, remember = false) => {
    setIsLoading(true);
    try {
      const res = await loginAdmin(email, password, remember);
      if (res?.token && res?.user) {
        setToken(res.token);
        const roles = Array.isArray(res.user.roles) && res.user.roles.length > 0 ? res.user.roles : [res.user.role];
        const initialRole = res.user.role || roles[0];
        setActiveRole(initialRole);
        localStorage.setItem('wellfind_active_role', initialRole);
        setUser({ ...res.user, roles, activeRole: initialRole });
        return res;
      }
      throw new Error('Invalid response from authentication server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await logoutAdmin();
    } finally {
      setToken('');
      setUser(null);
      setActiveRole(null);
      localStorage.removeItem('wellfind_active_role');
      clearAuthSession();
      setIsLoading(false);
    }
  }, []);

  const effectiveUser = useMemo(() => {
    if (!user) return null;
    const roles = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
    return {
      ...user,
      roles,
      activeRole: resolvedActiveRole,
    };
  }, [user, resolvedActiveRole]);

  const value = useMemo(
    () => ({
      token,
      user: effectiveUser,
      activeRole: effectiveUser?.activeRole || null,
      switchActiveRole,
      isAuthenticated: Boolean(token && effectiveUser),
      isLoading,
      login,
      logout,
      setSession: (newToken, newUser) => {
        setToken(newToken);
        setUser(newUser);
        setAuthSession(newToken, newUser);
      },
    }),
    [token, effectiveUser, switchActiveRole, isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
