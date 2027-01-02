import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Sun,
  Moon,
  Heart,
  Television,
  HardDrive,
  DownloadSimple,
  UploadSimple,
  ArrowsClockwise,
  Check,
  SignOut,
  SignIn,
  Lock,
} from '@phosphor-icons/react';
import { UserProfile, HddStatus, SyncPayload, ThemeMode, GoalType, GenderType } from '../../types';
import { calculateProfileTargets } from '../../engine/mastermindEngine';
import { syncService, SyncState } from '../../services/syncService';
import { localDB } from '../../services/db';
import { useAuth } from '../../services/authContext';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { BridgeTokensCard } from './BridgeTokensCard';
import { AppAdminCard } from './AppAdminCard';

interface SettingsViewProps {
  profile: UserProfile;
  themeMode: ThemeMode;
  syncState: SyncState;
  onToggleTheme: () => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onManualSync: () => void;
  onOpenMultiConnect: () => void;
  onOpenPinModal: () => void;
  onDataRestored: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  themeMode,
  syncState,
  onToggleTheme,
  onUpdateProfile,
  onManualSync,
  onOpenMultiConnect,
  onOpenPinModal,
  onDataRestored,
}) => {
  const { account, appAdminSession, logout, setShowAuthModal } = useAuth();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Profile form state
  const [name, setName] = useState(profile.name);
  const [gender, setGender] = useState<GenderType>(profile.gender);
  const [age, setAge] = useState(String(profile.age));
  const [height, setHeight] = useState(String(profile.height_cm));
  const [weight, setWeight] = useState(String(profile.weight_kg));
  const [activity, setActivity] = useState(String(profile.activity_level));
  const [goal, setGoal] = useState<GoalType>(profile.goal);
  const [profileSaved, setProfileSaved] = useState(false);

  // Advanced Server & Backup
  const [serverUrl, setServerUrl] = useState(syncService.getServerUrl());
  const [hddStatus, setHddStatus] = useState<HddStatus | null>(null);
  const [hddMsg, setHddMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  // Import dialog
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPayload, setImportPayload] = useState<SyncPayload | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importReplaceAll, setImportReplaceAll] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(profile.name);
    setGender(profile.gender);
    setAge(String(profile.age));
    setHeight(String(profile.height_cm));
    setWeight(String(profile.weight_kg));
    setActivity(String(profile.activity_level));
    setGoal(profile.goal);
  }, [profile]);

  useEffect(() => {
    syncService.getHddStatus().then((st) => {
      if (st) setHddStatus(st);
    });
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(30, parseFloat(weight) || 68);
    const h = Math.max(100, parseFloat(height) || 170);
    const a = Math.max(12, parseInt(age, 10) || 28);
    const act = parseFloat(activity) || 1.375;

    const targets = calculateProfileTargets({
      weight_kg: w,
      height_cm: h,
      age: a,
      gender,
      activity_level: act,
      goal,
    });

    onUpdateProfile({
      ...profile,
      name: name.trim() || 'Pengguna Bugar',
      age: a,
      gender,
      height_cm: h,
      weight_kg: w,
      activity_level: act,
      goal,
      target_calories: targets.targetCalories,
      target_protein_g: targets.targetProteinG,
      target_carbs_g: targets.targetCarbsG,
      target_fat_g: targets.targetFatG,
      target_water_ml: targets.targetWaterMl,
      updated_at: Date.now(),
    });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2500);
  };

  const handleExport = async () => {
    const res = await syncService.exportBackupFile();
    setBackupMsg(res.message);
    setTimeout(() => setBackupMsg(null), 4000);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportMsg(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        if (parsed && (parsed.profile || parsed.food_logs || parsed.workout_logs)) {
          setImportPayload(parsed);
        } else {
          setBackupMsg('Berkas tidak dikenali sebagai cadangan BUGAR yang valid.');
        }
      } catch {
        setBackupMsg('Gagal membaca berkas JSON. Pastikan format berkas benar.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!importPayload) return;
    setImportBusy(true);
    try {
      const serverRes = await syncService.importBackupPayload(importPayload, importReplaceAll);
      if (importReplaceAll) {
        await localDB.clearForReplace();
      }
      await localDB.applyServerSnapshot(importPayload);
      setImportMsg(serverRes.message);
      onDataRestored();
      setTimeout(() => {
        setImportPayload(null);
        setImportMsg(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }, 1400);
    } finally {
      setImportBusy(false);
    }
  };

  const health = syncState.serverHealth;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-ink tracking-tight">Pengaturan</h2>
        <p className="text-sm text-ink-2 mt-0.5">
          Sesuaikan tampilan, target kalori harian, akun, perangkat, dan cadangan data.
        </p>
      </div>

      {/* 1. Tampilan */}
      <section className="card-surface rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface-2 text-ink flex items-center justify-center shrink-0">
              {themeMode === 'dark' ? <Moon size={20} weight="bold" aria-hidden="true" /> : <Sun size={20} weight="bold" aria-hidden="true" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">Tampilan Layar</h3>
              <p className="text-xs text-ink-2">
                Saat ini memakai {themeMode === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={themeMode === 'dark'}
            onClick={onToggleTheme}
            className={`min-h-[44px] px-4 rounded-xl font-bold text-xs transition-colors ${
              themeMode === 'dark'
                ? 'bg-primary-soft text-brand-on-soft'
                : 'bg-surface-2 hover:bg-surface-3 text-ink'
            }`}
          >
            {themeMode === 'dark' ? 'Ganti ke Terang' : 'Ganti ke Gelap'}
          </button>
        </div>
      </section>

      {/* 2. Target & Data Tubuh */}
      <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
            <User size={20} weight="bold" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-ink">Target Harian & Data Tubuh</h3>
            <p className="text-xs text-ink-2">
              Target saat ini: {Math.round(profile.target_calories)} kkal · {profile.target_protein_g}g protein · {profile.target_water_ml} ml air
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="set-name" className="block text-xs font-bold text-ink mb-1">
                Nama Panggilan
              </label>
              <input
                id="set-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="set-gender" className="block text-xs font-bold text-ink mb-1">
                Jenis Kelamin
              </label>
              <select
                id="set-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderType)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
              >
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="set-age" className="block text-xs font-bold text-ink mb-1">
                Usia (thn)
              </label>
              <input
                id="set-age"
                type="number"
                min="12"
                max="100"
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="set-height" className="block text-xs font-bold text-ink mb-1">
                Tinggi (cm)
              </label>
              <input
                id="set-height"
                type="number"
                min="100"
                max="230"
                required
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="set-weight" className="block text-xs font-bold text-ink mb-1">
                Berat (kg)
              </label>
              <input
                id="set-weight"
                type="number"
                step="0.1"
                min="30"
                max="250"
                required
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="set-activity" className="block text-xs font-bold text-ink mb-1">
                Aktivitas Mingguan
              </label>
              <select
                id="set-activity"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
              >
                <option value="1.2">Jarang olahraga</option>
                <option value="1.375">Ringan (1-3x seminggu)</option>
                <option value="1.55">Sedang (3-5x seminggu)</option>
                <option value="1.725">Berat (6-7x seminggu)</option>
                <option value="1.9">Sangat berat / pekerja fisik</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-goal" className="block text-xs font-bold text-ink mb-1">
                Tujuan Utama
              </label>
              <select
                id="set-goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value as GoalType)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
              >
                <option value="fat_loss">Turun Berat Badan</option>
                <option value="maintenance">Jaga Kebugaran</option>
                <option value="muscle_gain">Tambah Massa Otot</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 btn-press"
          >
            <Check size={16} weight="bold" aria-hidden="true" />
            <span>{profileSaved ? 'Target Baru Tersimpan' : 'Hitung Ulang & Simpan Target'}</span>
          </button>
        </form>
      </section>

      {/* 3. Akun & Perangkat */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-ink">Akun Pengguna</h3>
              {(account?.isAppAdmin || appAdminSession) && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary-soft text-brand-on-soft">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs text-ink-2 mt-1">
              {account
                ? `Masuk sebagai ${account.displayName} (@${account.username}). Catatan tersinkron ke akun Anda.`
                : appAdminSession
                  ? `Sesi Admin Aplikasi aktif (@${appAdminSession.username}). Akun ini terpisah dari data kebugaran pribadi.`
                  : 'Saat ini catatan disimpan lokal di perangkat. Masuk atau daftar akun bila ingin memisahkan profil di server.'}
            </p>
          </div>

          {account ? (
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="w-full min-h-[44px] rounded-xl bg-danger-soft text-danger font-bold text-xs inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <SignOut size={16} weight="bold" aria-hidden="true" />
              Keluar dari Akun
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="w-full min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <SignIn size={16} weight="bold" aria-hidden="true" />
              Masuk atau Daftar Akun
            </button>
          )}
        </section>

        <section className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-extrabold text-ink">Apple Health & Layar Tambahan</h3>
            <p className="text-xs text-ink-2 mt-1">
              Ambil data langkah & tidur dari Apple Health (Pintasan / export.xml) atau Android Health Connect, serta tampilan layar TV.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenMultiConnect}
            className="w-full min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center justify-center gap-2 btn-press"
          >
            <Heart size={16} weight="bold" className="text-brand-text" aria-hidden="true" />
            <Television size={16} weight="bold" aria-hidden="true" />
            <span>Atur Sinkronisasi Kesehatan</span>
          </button>
        </section>
      </div>

      <AppAdminCard />

      {/* 4. Cadangan File & Server Rumah (Lanjutan) */}
      <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <span className="text-xs font-bold text-ink-2 uppercase tracking-wide">Pengaturan Lanjutan</span>
          <h3 className="text-base font-extrabold text-ink mt-0.5">Cadangan Data & Server Rumah</h3>
          <p className="text-xs text-ink-2 mt-0.5">
            Ekspor seluruh catatan ke file JSON atau hubungkan dengan server pribadi (ODROID-C2).
          </p>
        </div>

        {backupMsg && (
          <div className="p-3 rounded-xl bg-secondary-soft text-secondary text-xs font-bold" role="status">
            {backupMsg}
          </div>
        )}

        {/* Export / Import */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[52px] p-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-left flex items-center gap-3 btn-press"
          >
            <DownloadSimple size={20} weight="bold" className="text-brand-text shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-ink">Simpan File Cadangan (.json)</p>
              <p className="text-xs text-ink-2">Unduh salinan semua catatan Anda</p>
            </div>
          </button>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFilePick}
              className="hidden"
              id="backup-file-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[52px] p-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-left flex items-center gap-3 btn-press"
            >
              <UploadSimple size={20} weight="bold" className="text-secondary shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-ink">Pulihkan dari File (.json)</p>
                <p className="text-xs text-ink-2">Muat catatan dari file cadangan</p>
              </div>
            </button>
          </div>
        </div>

        {/* Server Status & PIN */}
        <div className="pt-3 border-t border-line space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-surface-2">
              <p className="text-ink-2">Status Server</p>
              <p className="font-extrabold text-ink mt-0.5">
                {health ? 'Terhubung' : 'Tidak terhubung'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-2">
              <p className="text-ink-2">Versi / CPU</p>
              <p className="font-bold text-ink mt-0.5 tabular-nums">
                {health ? `v${health.version} (${health.arch})` : '-'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-2">
              <p className="text-ink-2">Memori Server</p>
              <p className="font-bold text-ink mt-0.5 tabular-nums">
                {health && health.memory_rss_kb > 0
                  ? `${(health.memory_rss_kb / 1024).toFixed(1)} MB`
                  : '-'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-2">
              <p className="text-ink-2">Penyimpanan HDD</p>
              <p className="font-bold text-ink mt-0.5">
                {hddStatus ? (hddStatus.available ? 'Aktif' : 'Tidak terpasang') : '-'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="server-url-input" className="sr-only">
              Alamat Server BUGAR
            </label>
            <input
              id="server-url-input"
              type="url"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="http://192.168.1.100:1200"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-xs font-semibold text-ink"
            />
            <button
              type="button"
              onClick={() => {
                syncService.setServerUrl(serverUrl);
                onManualSync();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <ArrowsClockwise size={15} className={syncState.isSyncing ? 'animate-spin' : ''} aria-hidden="true" />
              Sinkronkan
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {health?.pin_protected && (
              <button
                type="button"
                onClick={onOpenPinModal}
                className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Lock size={15} aria-hidden="true" />
                Masukkan PIN Server
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                const res = await syncService.triggerHddBackup();
                setHddMsg(res.message);
                const st = await syncService.getHddStatus();
                if (st) setHddStatus(st);
                setTimeout(() => setHddMsg(null), 4000);
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center gap-1.5"
            >
              <HardDrive size={15} aria-hidden="true" />
              Cadangkan ke HDD Server
            </button>
          </div>

          {hddMsg && (
            <p className="text-xs font-semibold text-secondary" role="status">
              {hddMsg}
            </p>
          )}
        </div>
      </section>

      <BridgeTokensCard
        activeProfileId={profile.id}
        activeProfileName={profile.name}
        canManageMaster={Boolean(
          appAdminSession ||
            account?.isAppAdmin ||
            (!account &&
              (!health?.pin_protected ||
                Boolean(syncService.getAuthToken() && syncService.getAuthToken() !== 'open-access')))
        )}
      />

      {/* Logout Confirm Dialog */}
      <BottomSheet
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        title="Keluar dari Akun"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            Anda akan keluar dari akun di perangkat ini. Catatan lokal tetap aman di browser.
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(false)}
              className="flex-1 min-h-[44px] rounded-xl bg-surface-2 text-ink font-bold text-sm"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                setShowLogoutConfirm(false);
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-danger text-white font-bold text-sm"
            >
              Ya, Keluar
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Import Confirmation Dialog */}
      <BottomSheet
        isOpen={Boolean(importPayload)}
        onClose={() => setImportPayload(null)}
        title="Pulihkan Data Cadangan"
        subtitle={importFileName}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="imp-merge"
              className="flex items-start gap-3 p-3 rounded-xl bg-surface-2 border border-line cursor-pointer"
            >
              <input
                id="imp-merge"
                type="radio"
                name="import-mode"
                checked={!importReplaceAll}
                onChange={() => setImportReplaceAll(false)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-bold text-ink block">Gabungkan dengan data sekarang</span>
                <span className="text-xs text-ink-2">Menyimpan catatan terbaru dari keduanya.</span>
              </div>
            </label>

            <label
              htmlFor="imp-replace"
              className="flex items-start gap-3 p-3 rounded-xl bg-surface-2 border border-line cursor-pointer"
            >
              <input
                id="imp-replace"
                type="radio"
                name="import-mode"
                checked={importReplaceAll}
                onChange={() => setImportReplaceAll(true)}
                className="mt-1"
              />
              <div>
                <span className="text-sm font-bold text-danger block">Ganti seluruh data sekarang</span>
                <span className="text-xs text-ink-2">Menghapus data lama lalu menggantinya penuh dengan isi file ini.</span>
              </div>
            </label>
          </div>

          {importMsg && (
            <div className="p-3 rounded-xl bg-secondary-soft text-secondary text-xs font-bold" role="status">
              {importMsg}
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setImportPayload(null)}
              className="min-h-[46px] px-4 rounded-xl bg-surface-2 text-ink font-bold text-sm"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={importBusy}
              onClick={handleConfirmImport}
              className="flex-1 min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm"
            >
              {importBusy ? 'Memproses...' : 'Mulai Pulihkan'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
