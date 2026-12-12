import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { syncService } from './syncService';

const ACCOUNT_TOKEN_KEY = 'bugar_account_token';
const ACCOUNT_CACHE_KEY = 'bugar_account_cache';

export interface UserAccountInfo {
  id: string;
  username: string;
  displayName: string;
  token: string;
}

interface AuthContextType {
  account: UserAccountInfo | null;
  isLoading: boolean;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;
  login: (username: string, password: string) => Promise<{ success: boolean; message: string }>;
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
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  const checkSession = useCallback(async () => {
    const token = localStorage.getItem(ACCOUNT_TOKEN_KEY);
    if (!token) {
      setAccount(null);
      localStorage.removeItem(ACCOUNT_CACHE_KEY);
      setIsLoading(false);
      return;
    }

    try {
      const base = syncService.getServerUrl();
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
    } finally {
      setIsLoading(false);
    }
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
        isLoading,
        showAuthModal,
        setShowAuthModal,
        login,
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
