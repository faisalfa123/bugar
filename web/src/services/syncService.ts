import { ServerHealth, SyncPayload } from '../types';
import { localDB } from './db';

const PIN_TOKEN_KEY = 'bugar_pin_token';
const SERVER_URL_KEY = 'bugar_server_url';

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncTime: number | null;
  serverHealth: ServerHealth | null;
  errorMessage: string | null;
}

class SyncService {
  private serverUrl: string = '';
  private listeners: ((state: SyncState) => void)[] = [];
  private state: SyncState = {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    lastSyncTime: null,
    serverHealth: null,
    errorMessage: null,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      this.serverUrl = localStorage.getItem(SERVER_URL_KEY) || window.location.origin;
      window.addEventListener('online', () => this.updateOnlineStatus(true));
      window.addEventListener('offline', () => this.updateOnlineStatus(false));
    }
  }

  setServerUrl(url: string) {
    const cleaned = url.trim().replace(/\/+$/, '');
    this.serverUrl = cleaned || (typeof window !== 'undefined' ? window.location.origin : '');
    localStorage.setItem(SERVER_URL_KEY, this.serverUrl);
    this.checkHealth();
  }

  getServerUrl(): string {
    return this.serverUrl;
  }

  getAuthToken(): string | null {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(PIN_TOKEN_KEY) : null;
  }

  setAuthToken(token: string | null) {
    if (token) {
      localStorage.setItem(PIN_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(PIN_TOKEN_KEY);
    }
  }

  private buildHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = { ...extra };
    const pinToken = this.getAuthToken();
    if (pinToken) {
      headers['Authorization'] = `Bearer ${pinToken}`;
    }
    return headers;
  }

  subscribe(listener: (state: SyncState) => void): () => void {
    this.listeners.push(listener);
    listener(this.state);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    for (const l of this.listeners) {
      l({ ...this.state });
    }
  }

  private updateOnlineStatus(online: boolean) {
    this.state.isOnline = online;
    this.notify();
    if (online) {
      this.syncNow();
    }
  }

  async checkHealth(): Promise<ServerHealth | null> {
    try {
      const res = await fetch(`${this.serverUrl}/api/health`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const health: ServerHealth = await res.json();
        this.state.serverHealth = health;
        this.state.isOnline = true;
        this.state.errorMessage = null;
        this.notify();
        return health;
      }
    } catch {
      this.state.serverHealth = null;
    }
    this.notify();
    return null;
  }

  async verifyPin(pin: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${this.serverUrl}/api/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        this.setAuthToken(data.token);
        await this.checkHealth();
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'PIN salah.' };
    } catch {
      return { success: false, message: 'Tidak dapat menghubungi server.' };
    }
  }

  async checkAuthStatus(): Promise<import('../types').ServerAuthStatus | null> {
    try {
      const res = await fetch(`${this.serverUrl}/api/auth/status`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Server unreachable
    }
    return null;
  }

  async pullFromServer(userId?: string): Promise<SyncPayload | null> {
    try {
      const query = userId && userId !== 'default-user'
        ? `?user_id=${encodeURIComponent(userId)}`
        : '';
      const pullRes = await fetch(`${this.serverUrl}/api/sync${query}`, {
        headers: this.buildHeaders({ Accept: 'application/json' }),
      });

      if (!pullRes.ok) {
        return null;
      }

      const serverSnapshot: SyncPayload = await pullRes.json();
      await localDB.applyServerSnapshot(serverSnapshot);
      this.state.lastSyncTime = Date.now();
      this.state.isOnline = true;
      this.notify();
      return serverSnapshot;
    } catch {
      return null;
    }
  }

  async syncNow(userId?: string): Promise<boolean> {
    if (this.state.isSyncing) return false;

    this.state.isSyncing = true;
    this.state.errorMessage = null;
    this.notify();

    try {
      const headers = this.buildHeaders({ 'Content-Type': 'application/json' });
      const localPayload: SyncPayload = await localDB.getFullSyncPayload(userId);
      if (localPayload.profile && localPayload.profile.updated_at <= 0) {
        delete localPayload.profile;
      }

      const pushRes = await fetch(`${this.serverUrl}/api/sync`, {
        method: 'POST',
        headers,
        body: JSON.stringify(localPayload),
      });

      if (!pushRes.ok) {
        if (pushRes.status === 401) {
          throw new Error('PIN server diperlukan untuk sinkronisasi.');
        }
        throw new Error(`Sinkronisasi gagal (kode ${pushRes.status})`);
      }

      const query = userId && userId !== 'default-user'
        ? `?user_id=${encodeURIComponent(userId)}`
        : '';
      const pullRes = await fetch(`${this.serverUrl}/api/sync${query}`, {
        headers: this.buildHeaders({ Accept: 'application/json' }),
      });

      if (pullRes.ok) {
        const serverSnapshot: SyncPayload = await pullRes.json();
        await localDB.applyServerSnapshot(serverSnapshot);
      }

      this.state.lastSyncTime = Date.now();
      this.state.isOnline = true;
      await this.checkHealth();
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Koneksi sinkronisasi gagal';
      this.state.errorMessage = msg;
      return false;
    } finally {
      this.state.isSyncing = false;
      this.notify();
    }
  }

  async deleteFoodLogRemote(id: string): Promise<void> {
    try {
      await fetch(`${this.serverUrl}/api/food-logs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: this.buildHeaders(),
      });
    } catch {
      // Offline deletion remains valid locally
    }
  }

  async getHddStatus(): Promise<import('../types').HddStatus | null> {
    try {
      const res = await fetch(`${this.serverUrl}/api/hdd/status`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Server unreachable
    }
    return null;
  }

  async triggerHddBackup(): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${this.serverUrl}/api/hdd/backup`, {
        method: 'POST',
        headers: this.buildHeaders({ 'Content-Type': 'application/json' }),
      });

      if (res.ok) {
        return { success: true, message: 'Cadangan data berhasil disimpan ke penyimpanan eksternal server.' };
      }
      if (res.status === 401) {
        return { success: false, message: 'Masukkan PIN server terlebih dahulu untuk mencadangkan data.' };
      }
      return { success: false, message: `Gagal menulis cadangan ke HDD (kode ${res.status})` };
    } catch {
      return { success: false, message: 'Tidak dapat menghubungi server lokal.' };
    }
  }

  async exportBackupFile(): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${this.serverUrl}/api/backup/export`, {
        headers: this.buildHeaders(),
      });

      if (res.status === 401) {
        return { success: false, message: 'Masukkan PIN server terlebih dahulu sebelum mengekspor berkas.' };
      }
      if (!res.ok) {
        return { success: false, message: `Gagal mengunduh cadangan dari server (kode ${res.status}).` };
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bugar-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return { success: true, message: 'Berkas cadangan berhasil diunduh.' };
    } catch {
      // Fallback: export directly from IndexedDB so offline export also works!
      try {
        const localPayload = await localDB.getFullSyncPayload();
        const blob = new Blob([JSON.stringify(localPayload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bugar-lokal-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return { success: true, message: 'Server tidak terjangkau, cadangan lokal dari perangkat berhasil diunduh.' };
      } catch {
        return { success: false, message: 'Gagal membuat berkas cadangan.' };
      }
    }
  }

  async importBackupPayload(
    payload: SyncPayload,
    replaceAll: boolean
  ): Promise<{ success: boolean; message: string }> {
    try {
      const res = await fetch(`${this.serverUrl}/api/backup/import`, {
        method: 'POST',
        headers: this.buildHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          replace_all: replaceAll,
          payload,
        }),
      });

      if (res.status === 401) {
        return { success: false, message: 'PIN server diperlukan untuk memulihkan ke server.' };
      }

      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Gagal memproses berkas cadangan.' };
    } catch {
      return { success: false, message: 'Server tidak terjangkau. Data tetap dipulihkan ke penyimpanan lokal perangkat.' };
    }
  }
}

export const syncService = new SyncService();
