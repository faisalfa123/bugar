/**
 * Native Health Bridge Adapter
 * Ready for Apple HealthKit (iOS) and Google Health Connect (Android) when bundled with Capacitor.
 * Never returns fabricated metrics in browser/PWA mode.
 */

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
        message: 'Sinkronisasi otomatis Apple Health / Health Connect hanya tersedia saat dijalankan sebagai aplikasi Android/iOS (Capacitor). Di browser, catat langkah secara manual.',
      };
    }

    return {
      available: false,
      message: 'Plugin native HealthKit / Health Connect belum terpasang di build Capacitor ini. Silakan catat langkah secara manual.',
    };
  }
}

export const healthBridge = new HealthBridge();
