import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { syncService } from './syncService';

const ACCOUNT_TOKEN_KEY = 'bugar_account_token';
const ACCOUNT_CACHE_KEY = 'bugar_account_cache';
const APP_ADMIN_TOKEN_KEY = 'bugar_app_admin_token';
const APP_ADMIN_CACHE_KEY = 'bugar_app_admin_cache';

export interface UserAccountInfo {
  id: string;
  username: string;
  displayName: string;
  token: string;
  isAppAdmin?: boolean;
}

export interface AppAdminSessionInfo {
  adminId: string;
  username: string;
  displayName: string;
  token: string;
}

interface AuthContextType {
  account: UserAccountInfo | null;
  appAdminSession: AppAdminSessionInfo | null;
  isLoading: boolean;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;
  login: (username: string, password: string) => Promise<{ success: boolean; message: string }>;
  loginAppAdmin: (username: string, password: string) => Promise<{ success: boolean; message: string }>;
  linkAppAdmin: (username: string, password: string) => Promise<{ success: boolean; message: string }>;
  logoutAppAdmin: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  register: (
    username: string,
    password: string,
    displayName: string,
    profileData?: { age?: number; gender?: string; height_cm?: number; weight_kg?: number; goal?: string }
  ) => Promise<{ success: boolean; message: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [account, setAccount] = useState<UserAccountInfo | null>(() => {
    try {
      const cached = localStorage.getItem(ACCOUNT_CACHE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [appAdminSession, setAppAdminSession] = useState<AppAdminSessionInfo | null>(() => {
    try {
      const cached = localStorage.getItem(APP_ADMIN_CACHE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  const checkSession = useCallback(async () => {
    const base = syncService.getServerUrl();
    const token = localStorage.getItem(ACCOUNT_TOKEN_KEY);
    if (!token) {
      setAccount(null);
      localStorage.removeItem(ACCOUNT_CACHE_KEY);
    } else {
      try {
        const res = await fetch(`${base}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user_id) {
            const info: UserAccountInfo = {
              id: data.user_id,
              username: data.username || 'user',
              displayName: data.display_name || data.username || 'Pengguna Bugar',
              token,
              isAppAdmin: Boolean(data.is_app_admin),
            };
            setAccount(info);
            localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(info));
          } else {
            localStorage.removeItem(ACCOUNT_TOKEN_KEY);
            localStorage.removeItem(ACCOUNT_CACHE_KEY);
            setAccount(null);
          }
        } else if (res.status === 401) {
          localStorage.removeItem(ACCOUNT_TOKEN_KEY);
          localStorage.removeItem(ACCOUNT_CACHE_KEY);
          setAccount(null);
        }
      } catch {
        // Offline fallback: keep cached account state
      }
    }

    const adminTok = localStorage.getItem(APP_ADMIN_TOKEN_KEY);
    if (!adminTok) {
      setAppAdminSession(null);
      localStorage.removeItem(APP_ADMIN_CACHE_KEY);
    } else {
      try {
        const res = await fetch(`${base}/api/app-admin/status`, {
          headers: { Authorization: `Bearer ${adminTok}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.standalone_admin?.admin_id) {
            const info: AppAdminSessionInfo = {
              adminId: data.standalone_admin.admin_id,
              username: data.standalone_admin.username,
              displayName: data.standalone_admin.display_name || 'Admin Aplikasi',
              token: adminTok,
            };
            setAppAdminSession(info);
            localStorage.setItem(APP_ADMIN_CACHE_KEY, JSON.stringify(info));
          } else {
            localStorage.removeItem(APP_ADMIN_TOKEN_KEY);
            localStorage.removeItem(APP_ADMIN_CACHE_KEY);
            setAppAdminSession(null);
          }
        }
      } catch {
        // Offline fallback: keep cached admin session
      }
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = async (username: string, password: string) => {
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        const info: UserAccountInfo = {
          id: data.user_id,
          username: data.username,
          displayName: data.display_name,
          token: data.token,
          isAppAdmin: Boolean(data.is_app_admin),
        };
        localStorage.setItem(ACCOUNT_TOKEN_KEY, data.token);
        localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(info));
        setAccount(info);
        setShowAuthModal(false);
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Masuk akun gagal.' };
    } catch {
      return { success: false, message: 'Tidak dapat terhubung ke server BUGAR.' };
    }
  };

  const loginAppAdmin = async (username: string, password: string) => {
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/app-admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.token) {
        const info: AppAdminSessionInfo = {
          adminId: data.admin_id,
          username: data.username,
          displayName: data.display_name || 'Admin Aplikasi',
          token: data.token,
        };
        localStorage.setItem(APP_ADMIN_TOKEN_KEY, data.token);
        localStorage.setItem(APP_ADMIN_CACHE_KEY, JSON.stringify(info));
        setAppAdminSession(info);
        setShowAuthModal(false);
        return { success: true, message: data.message || 'Login Admin Aplikasi berhasil.' };
      }
      return { success: false, message: data?.message || 'Login Admin Aplikasi gagal.' };
    } catch {
      return { success: false, message: 'Tidak dapat terhubung ke server BUGAR.' };
    }
  };

  const linkAppAdmin = async (username: string, password: string) => {
    const token = localStorage.getItem(ACCOUNT_TOKEN_KEY);
    if (!token) {
      return { success: false, message: 'Masuk ke akun pribadi terlebih dahulu.' };
    }
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/app-admin/link`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setAccount((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, isAppAdmin: true };
          localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(updated));
          return updated;
        });
        return { success: true, message: data.message || 'Lencana Admin berhasil ditautkan.' };
      }
      return { success: false, message: data?.message || 'Gagal menautkan lencana Admin.' };
    } catch {
      return { success: false, message: 'Tidak dapat terhubung ke server BUGAR.' };
    }
  };

  const logoutAppAdmin = async () => {
    const adminTok = localStorage.getItem(APP_ADMIN_TOKEN_KEY);
    if (adminTok) {
      try {
        const base = syncService.getServerUrl();
        await fetch(`${base}/api/app-admin/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminTok}` },
        });
      } catch {
        // Ignore network error on logout
      }
    }
    localStorage.removeItem(APP_ADMIN_TOKEN_KEY);
    localStorage.removeItem(APP_ADMIN_CACHE_KEY);
    setAppAdminSession(null);
  };

  const register = async (
    username: string,
    password: string,
    displayName: string,
    profileData?: { age?: number; gender?: string; height_cm?: number; weight_kg?: number; goal?: string }
  ) => {
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password,
          display_name: displayName,
          ...profileData,
        }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        const info: UserAccountInfo = {
          id: data.user_id,
          username: data.username,
          displayName: data.display_name,
          token: data.token,
          isAppAdmin: false,
        };
        localStorage.setItem(ACCOUNT_TOKEN_KEY, data.token);
        localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(info));
        setAccount(info);
        setShowAuthModal(false);
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Pendaftaran gagal.' };
    } catch {
      return { success: false, message: 'Tidak dapat terhubung ke server BUGAR.' };
    }
  };

  const logout = async () => {
    const token = localStorage.getItem(ACCOUNT_TOKEN_KEY);
    if (token) {
      try {
        const base = syncService.getServerUrl();
        await fetch(`${base}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network error on logout
      }
    }
    localStorage.removeItem(ACCOUNT_TOKEN_KEY);
    localStorage.removeItem(ACCOUNT_CACHE_KEY);
    setAccount(null);
  };

  return (
    <AuthContext.Provider
      value={{
        account,
        appAdminSession,
        isLoading,
        showAuthModal,
        setShowAuthModal,
        login,
        loginAppAdmin,
        linkAppAdmin,
        logoutAppAdmin,
        refreshAccount: checkSession,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
