import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Television,
  Copy,
  Check,
  UploadSimple,
  AppleLogo,
  AndroidLogo,
  PaperPlaneTilt,
  Info,
} from '@phosphor-icons/react';
import { HealthConnectRecord } from '../types';
import { healthBridge } from '../services/healthBridge';
import { parseAppleHealthXml } from '../services/appleHealthParser';
import { syncService } from '../services/syncService';
import { getLocalDateStr } from '../hooks/useBugarData';
import { BottomSheet } from './ui/BottomSheet';

interface MultiConnectSheetProps {
  isOpen: boolean;
  userId: string;
  onClose: () => void;
  onDataSynced?: () => void;
}

export const MultiConnectSheet: React.FC<MultiConnectSheetProps> = ({
  isOpen,
  userId,
  onClose,
  onDataSynced,
}) => {
  const [tab, setTab] = useState<'health' | 'cast'>('health');
  const [platform, setPlatform] = useState<'iphone' | 'android'>('iphone');
  const [records, setRecords] = useState<HealthConnectRecord[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [xmlProgress, setXmlProgress] = useState<number | null>(null);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);

  const [castMode, setCastMode] = useState<'off' | 'broadcast' | 'display'>('off');
  const [latestCast, setLatestCast] = useState<{
    exercise_name?: string;
    current_set?: number;
    current_reps?: number;
    heart_rate_bpm?: number;
  } | null>(null);

  const baseUrl = syncService.getServerUrl();
  const webhookUrl = `${baseUrl}/api/health-connect/sync`;
  const sampleJson = JSON.stringify(
    {
      user_id: userId || 'default-user',
      source: platform === 'iphone' ? 'apple_health' : 'health_connect',
      date: getLocalDateStr(),
      steps: 7500,
      active_calories: 320,
      heart_rate_avg: 74,
      sleep_minutes: 450,
      distance_km: 5.2,
    },
    null,
    2
  );

  const refreshLogs = async () => {
    setLoadingLogs(true);
    const data = await healthBridge.fetchHealthLogs(userId);
    setRecords(data);
    setLoadingLogs(false);
  };

  useEffect(() => {
    if (isOpen && tab === 'health') {
      setStatusMsg(null);
      refreshLogs();
    }
  }, [isOpen, tab, userId]);

  useEffect(() => {
    if (castMode !== 'display' || !isOpen) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch(`${baseUrl}/api/cast/status`);
        if (res.ok) {
          const data = await res.json();
          setLatestCast(data);
        }
      } catch {
        // ignore polling error
      }
    }, 2000);
    return () => clearInterval(id);
  }, [castMode, isOpen, baseUrl]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setStatusMsg({ ok: false, text: 'Tidak dapat menyalin otomatis. Silakan salin manual dari kotak teks.' });
    }
  };

  const handleTestSync = async () => {
    setTestingWebhook(true);
    setStatusMsg(null);
    const res = await healthBridge.sendHealthSync({
      user_id: userId || 'default-user',
      source: platform === 'iphone' ? 'apple_health' : 'health_connect',
      date: getLocalDateStr(),
      steps: 6420,
      active_calories: 245,
      heart_rate_avg: 72,
      sleep_minutes: 440,
      distance_km: 4.5,
    });
    setStatusMsg({ ok: res.success, text: res.message });
    if (res.success) {
      await refreshLogs();
      onDataSynced?.();
    }
    setTestingWebhook(false);
  };

  const handleXmlFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setXmlProgress(1);
    try {
      const parsed = await parseAppleHealthXml(file, userId || 'default-user', (pct) => {
        setXmlProgress(pct);
      });
      if (parsed.length === 0) {
        setStatusMsg({
          ok: false,
          text: 'Tidak ditemukan catatan 30 hari terakhir di dalam file export.xml ini.',
        });
      } else {
        const res = await healthBridge.sendHealthBatch(parsed);
        setStatusMsg({ ok: res.success, text: res.message });
        if (res.success) {
          await refreshLogs();
          onDataSynced?.();
        }
      }
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal membaca file ekspor Apple Health.',
      });
    } finally {
      setXmlProgress(null);
      if (xmlInputRef.current) xmlInputRef.current.value = '';
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Sinkronisasi Kesehatan & Layar"
      subtitle="Ambil langkah dan tidur dari Apple Health atau Health Connect tanpa smartband langsung"
    >
      <div className="space-y-4">
        {/* Main Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'health'}
            onClick={() => setTab('health')}
            className={`min-h-[44px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 btn-press ${
              tab === 'health' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Heart size={16} weight="bold" aria-hidden="true" />
            Apple & Android Health
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cast'}
            onClick={() => setTab('cast')}
            className={`min-h-[44px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 btn-press ${
              tab === 'cast' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Television size={16} weight="bold" aria-hidden="true" />
            Tampilan Layar TV
          </button>
        </div>

        {tab === 'health' && (
          <div className="space-y-4">
            {/* Explanation Box */}
            <div className="p-3.5 rounded-xl bg-surface-2 border border-line flex items-start gap-2.5 text-xs text-ink-2 leading-relaxed">
              <Info size={18} weight="bold" className="text-secondary shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Safari iPhone dan browser HP tidak diizinkan membaca data kesehatan sistem secara langsung. Jalur gratis tanpa biaya Apple Developer adalah lewat{' '}
                <strong className="text-ink">Pintasan iPhone (Shortcuts)</strong>, impor file{' '}
                <strong className="text-ink">export.xml</strong>, atau aplikasi jembatan{' '}
                <strong className="text-ink">Android Health Connect</strong>.
              </p>
            </div>

            {/* Recent Synced Health Logs */}
            <div className="p-3.5 rounded-xl border border-line bg-surface space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-ink uppercase tracking-wide">
                  Data Sinkronisasi Masuk
                </h3>
                <span className="text-[11px] text-ink-2 tabular-nums">
                  {loadingLogs ? 'Memuat...' : `${records.length} catatan`}
                </span>
              </div>

              {records.length === 0 ? (
                <p className="text-xs text-ink-2 py-2">
                  Belum ada kiriman dari Apple Health atau Health Connect. Coba kirim uji koneksi atau impor file di bawah.
                </p>
              ) : (
                <div className="divide-y divide-line">
                  {records.slice(0, 4).map((rec) => (
                    <div key={rec.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-ink truncate">
                          {rec.date} ·{' '}
                          {rec.source === 'apple_health' ? 'Apple Health' : 'Health Connect'}
                        </p>
                        <p className="text-[11px] text-ink-2 tabular-nums">
                          {rec.active_calories ? `${Math.round(rec.active_calories)} kkal aktif` : 'Kalori -'}
                          {rec.heart_rate_avg ? ` · ${rec.heart_rate_avg} bpm` : ''}
                          {rec.sleep_minutes ? ` · ${(rec.sleep_minutes / 60).toFixed(1)} jam tidur` : ''}
                        </p>
                      </div>
                      <span className="font-extrabold text-brand-text tabular-nums shrink-0">
                        {rec.steps ? `${rec.steps.toLocaleString('id-ID')} lkh` : '-'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Platform Switch */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlatform('iphone')}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 btn-press ${
                  platform === 'iphone'
                    ? 'bg-primary-soft border-brand text-brand-on-soft'
                    : 'bg-surface-2 border-line text-ink-2'
                }`}
              >
                <AppleLogo size={16} weight="fill" aria-hidden="true" />
                iPhone (Apple Health)
              </button>
              <button
                type="button"
                onClick={() => setPlatform('android')}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 btn-press ${
                  platform === 'android'
                    ? 'bg-secondary-soft border-secondary text-secondary'
                    : 'bg-surface-2 border-line text-ink-2'
                }`}
              >
                <AndroidLogo size={16} weight="fill" aria-hidden="true" />
                Android (Health Connect)
              </button>
            </div>

            {/* Instructions by Platform */}
            {platform === 'iphone' ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-surface-2 space-y-2">
                  <h4 className="text-xs font-extrabold text-ink">
                    Cara 1: Otomatis Gratis via Apple Shortcuts (Pintasan)
                  </h4>
                  <ol className="text-xs text-ink-2 space-y-1.5 list-decimal pl-4 leading-relaxed">
                    <li>Buka aplikasi bawaan <strong className="text-ink">Shortcuts (Pintasan)</strong> di iPhone.</li>
                    <li>Tambah aksi <strong className="text-ink">Cari Sampel Kesehatan</strong> (ambil Jumlah Langkah / Analisis Tidur hari ini).</li>
                    <li>Tambah aksi <strong className="text-ink">Dapatkan Isi URL</strong> ke alamat BUGAR dengan metode <strong className="text-ink">POST</strong> (Isi Permintaan: JSON di bawah).</li>
                    <li>Jalankan 1 ketuk dari Home Screen atau atur Otomasi saat iPhone terhubung ke charger (layar terbuka).</li>
                  </ol>
                </div>

                {/* Export XML Importer */}
                <div className="p-3.5 rounded-xl border border-line bg-surface space-y-2">
                  <h4 className="text-xs font-extrabold text-ink">
                    Cara 2: Impor File Ekspor Apple Health (30 Hari)
                  </h4>
                  <p className="text-[11px] text-ink-2 leading-relaxed">
                    Di aplikasi Health iPhone ketuk Profil, pilih Ekspor Semua Data Kesehatan, ekstrak berkas zip di Files, lalu pilih file <code className="font-mono">export.xml</code> di sini.
                  </p>
                  <input
                    ref={xmlInputRef}
                    type="file"
                    accept=".xml,.zip,text/xml"
                    onChange={handleXmlFile}
                    className="hidden"
                    id="apple-health-xml-input"
                  />
                  <button
                    type="button"
                    disabled={xmlProgress !== null}
                    onClick={() => xmlInputRef.current?.click()}
                    className="w-full min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center justify-center gap-2 btn-press disabled:opacity-60"
                  >
                    <UploadSimple size={16} weight="bold" aria-hidden="true" />
                    {xmlProgress !== null
                      ? `Membaca export.xml (${xmlProgress}%)...`
                      : 'Pilih File export.xml Apple Health'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-surface-2 space-y-2">
                <h4 className="text-xs font-extrabold text-ink">
                  Sinkronisasi Android Health Connect
                </h4>
                <p className="text-xs text-ink-2 leading-relaxed">
                  Layanan Google Fit REST API sedang dihentikan oleh Google dan digantikan oleh{' '}
                  <strong className="text-ink">Android Health Connect</strong>. Gunakan aplikasi otomatisasi Android (MacroDroid, Tasker, atau Health Connect Webhook) untuk mengirim JSON di bawah ke alamat webhook server BUGAR.
                </p>
              </div>
            )}

            {/* Webhook Endpoint + JSON Copy Boxes */}
            <div className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-ink">Alamat Webhook (POST)</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('url', webhookUrl)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-xs font-bold text-ink inline-flex items-center gap-1"
                  >
                    {copiedKey === 'url' ? <Check size={14} weight="bold" /> : <Copy size={14} />}
                    {copiedKey === 'url' ? 'Tersalin' : 'Salin URL'}
                  </button>
                </div>
                <input
                  type="text"
                  readOnly
                  value={webhookUrl}
                  aria-label="Alamat webhook sinkronisasi kesehatan"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-xs font-mono text-ink"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-ink">Contoh Isi JSON</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('json', sampleJson)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-xs font-bold text-ink inline-flex items-center gap-1"
                  >
                    {copiedKey === 'json' ? <Check size={14} weight="bold" /> : <Copy size={14} />}
                    {copiedKey === 'json' ? 'Tersalin' : 'Salin JSON'}
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-surface-2 border border-line text-[11px] font-mono text-ink overflow-x-auto leading-relaxed">
                  {sampleJson}
                </pre>
              </div>
            </div>

            {statusMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-bold ${
                  statusMsg.ok ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
                }`}
                role="status"
              >
                {statusMsg.text}
              </div>
            )}

            <button
              type="button"
              disabled={testingWebhook}
              onClick={handleTestSync}
              className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-2 btn-press disabled:opacity-60"
            >
              <PaperPlaneTilt size={16} weight="bold" aria-hidden="true" />
              {testingWebhook ? 'Mengirim Uji Koneksi...' : 'Kirim Data Uji Koneksi'}
            </button>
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
                className={`min-h-[64px] p-3 rounded-xl border text-left btn-press ${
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
                className={`min-h-[64px] p-3 rounded-xl border text-left btn-press ${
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
