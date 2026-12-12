import React, { useEffect, useState } from 'react';
import { Watch, Television, Heart } from '@phosphor-icons/react';
import { bluetoothHeartRate, HeartRateReading } from '../services/bluetoothHeartRate';
import { syncService } from '../services/syncService';
import { BottomSheet } from './ui/BottomSheet';

interface MultiConnectSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MultiConnectSheet: React.FC<MultiConnectSheetProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<'ble' | 'cast'>('ble');
  const [bleConnected, setBleConnected] = useState(bluetoothHeartRate.getConnected());
  const [deviceName, setDeviceName] = useState(bluetoothHeartRate.getDeviceName());
  const [hrReading, setHrReading] = useState<HeartRateReading | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [castMode, setCastMode] = useState<'off' | 'broadcast' | 'display'>('off');
  const [latestCast, setLatestCast] = useState<{
    exercise_name?: string;
    current_set?: number;
    current_reps?: number;
    heart_rate_bpm?: number;
  } | null>(null);

  useEffect(() => {
    const unsubConn = bluetoothHeartRate.onConnectionChange((connected, name) => {
      setBleConnected(connected);
      setDeviceName(name);
      if (!connected) setHrReading(null);
    });
    const unsubHr = bluetoothHeartRate.onReading((r) => setHrReading(r));
    return () => {
      unsubConn();
      unsubHr();
    };
  }, []);

  useEffect(() => {
    if (castMode !== 'display' || !isOpen) return;
    const base = syncService.getServerUrl();
    const id = setInterval(async () => {
      try {
        const res = await fetch(`${base}/api/cast/status`);
        if (res.ok) {
          const data = await res.json();
          setLatestCast(data);
        }
      } catch {
        // ignore polling error
      }
    }, 2000);
    return () => clearInterval(id);
  }, [castMode, isOpen]);

  const handleConnect = async () => {
    setErrorMsg('');
    setConnecting(true);
    const res = await bluetoothHeartRate.connect();
    if (!res.success) {
      setErrorMsg(res.error || 'Gagal menghubungkan Bluetooth.');
    }
    setConnecting(false);
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Koneksi Perangkat & Layar"
      subtitle="Hubungkan sensor detak jantung Bluetooth atau tayangkan latihan ke TV/Laptop"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ble'}
            onClick={() => setTab('ble')}
            className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'ble' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Watch size={16} weight="bold" aria-hidden="true" />
            Smartband Bluetooth
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cast'}
            onClick={() => setTab('cast')}
            className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'cast' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Television size={16} weight="bold" aria-hidden="true" />
            Tampilan Layar TV
          </button>
        </div>

        {tab === 'ble' && (
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-surface-2 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-ink">
                    {bleConnected ? `Terhubung: ${deviceName || 'Smartband'}` : 'Sensor Detak Jantung (BLE)'}
                  </h3>
                  <p className="text-xs text-ink-2 mt-0.5">
                    Mendukung perangkat dengan profil detak jantung standar (Garmin, Polar, Xiaomi, Fitbit).
                  </p>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    bleConnected ? 'bg-success-soft text-success' : 'bg-surface-3 text-ink-2'
                  }`}
                >
                  {bleConnected ? 'Aktif' : 'Terputus'}
                </span>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
                  {errorMsg}
                </div>
              )}

              {bleConnected ? (
                <div className="space-y-3">
                  <div className="p-5 rounded-xl bg-surface text-center border border-line">
                    <div className="inline-flex items-center gap-2 text-4xl font-extrabold text-brand-text tabular-nums">
                      <Heart size={28} weight="fill" aria-hidden="true" />
                      <span>{hrReading ? hrReading.bpm : '--'}</span>
                    </div>
                    <p className="text-xs text-ink-2 mt-1">Detak jantung (BPM)</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => bluetoothHeartRate.disconnect()}
                    className="w-full min-h-[44px] rounded-xl bg-surface hover:bg-surface-3 border border-line text-ink font-bold text-xs"
                  >
                    Putuskan Koneksi
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={handleConnect}
                  className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm disabled:opacity-50"
                >
                  {connecting ? 'Mencari Perangkat...' : 'Pindai & Hubungkan Smartband'}
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'cast' && (
          <div className="space-y-3">
            <p className="text-xs text-ink-2 leading-relaxed">
              Buka BUGAR di browser TV atau laptop pada jaringan Wi-Fi yang sama dengan server rumah, lalu pilih mode layar.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCastMode('broadcast')}
                className={`min-h-[64px] p-3 rounded-xl border text-left transition-colors ${
                  castMode === 'broadcast'
                    ? 'bg-primary-soft border-brand text-brand-on-soft'
                    : 'bg-surface-2 border-line text-ink'
                }`}
              >
                <p className="text-xs font-extrabold">Kirim dari HP</p>
                <p className="text-[11px] opacity-80 mt-0.5">Kirim status latihan ke server</p>
              </button>
              <button
                type="button"
                onClick={() => setCastMode('display')}
                className={`min-h-[64px] p-3 rounded-xl border text-left transition-colors ${
                  castMode === 'display'
                    ? 'bg-secondary-soft border-secondary text-secondary'
                    : 'bg-surface-2 border-line text-ink'
                }`}
              >
                <p className="text-xs font-extrabold">Tampilkan di Layar Ini</p>
                <p className="text-[11px] opacity-80 mt-0.5">Lihat siaran dari HP</p>
              </button>
            </div>

            {castMode === 'display' && (
              <div className="p-4 rounded-xl bg-surface-2 border border-line text-center">
                {latestCast ? (
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-ink">{latestCast.exercise_name}</p>
                    <p className="text-xs text-ink-2 tabular-nums">
                      Set {latestCast.current_set} · {latestCast.current_reps} repetisi
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-ink-2">
                    Belum ada sesi aktif yang dikirim dari ponsel saat ini.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
