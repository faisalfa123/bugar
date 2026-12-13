import { HealthConnectRecord, HealthConnectStatus } from '../types';
import { syncService } from './syncService';

export interface HealthSyncPayloadInput {
  user_id: string;
  source: string;
  date: string;
  steps?: number;
  active_calories?: number;
  heart_rate_avg?: number;
  sleep_minutes?: number;
  distance_km?: number;
}

export interface HealthSyncResult {
  available: boolean;
  steps?: number;
  activeCaloriesBurned?: number;
  message: string;
}

class HealthBridge {
  private isCapacitorNative = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
      this.isCapacitorNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
    }
  }

  isNative(): boolean {
    return this.isCapacitorNative;
  }

  async syncTodayStats(): Promise<HealthSyncResult> {
    if (!this.isCapacitorNative) {
      return {
        available: false,
        message:
          'Browser web tidak dapat membaca Apple Health atau Android Health Connect secara langsung. Gunakan Pintasan iOS, Impor export.xml, atau webhook Health Connect.',
      };
    }

    return {
      available: false,
      message:
        'Plugin native Health Connect belum aktif di build ini. Gunakan sinkronisasi webhook atau catat manual.',
    };
  }

  async fetchHealthStatus(userId: string): Promise<HealthConnectStatus | null> {
    try {
      const base = syncService.getServerUrl();
      const query = userId ? `?user_id=${encodeURIComponent(userId)}` : '';
      const res = await fetch(`${base}/api/health-connect/status${query}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      return (await res.json()) as HealthConnectStatus;
    } catch {
      return null;
    }
  }

  async fetchHealthLogs(userId: string): Promise<HealthConnectRecord[]> {
    try {
      const base = syncService.getServerUrl();
      const query = userId ? `?user_id=${encodeURIComponent(userId)}` : '';
      const res = await fetch(`${base}/api/health-connect/logs${query}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return [];
      return (await res.json()) as HealthConnectRecord[];
    } catch {
      return [];
    }
  }

  async sendHealthSync(
    payload: HealthSyncPayloadInput
  ): Promise<{ success: boolean; message: string }> {
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/health-connect/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, message: data.message || 'Data kesehatan berhasil masuk.' };
      }
      return { success: false, message: data.error || 'Gagal mengirim data kesehatan.' };
    } catch {
      return { success: false, message: 'Server BUGAR tidak dapat dihubungi saat ini.' };
    }
  }

  async sendHealthBatch(
    records: HealthSyncPayloadInput[]
  ): Promise<{ success: boolean; importedCount: number; message: string }> {
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/health-connect/import-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return {
          success: true,
          importedCount: data.imported_count || records.length,
          message: data.message || 'Impor riwayat kesehatan berhasil.',
        };
      }
      return {
        success: false,
        importedCount: 0,
        message: data.error || 'Gagal mengimpor batch data kesehatan.',
      };
    } catch {
      return {
        success: false,
        importedCount: 0,
        message: 'Tidak dapat terhubung ke server BUGAR untuk menyimpan impor.',
      };
    }
  }
}

export const healthBridge = new HealthBridge();
