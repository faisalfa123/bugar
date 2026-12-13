import React, { useState } from 'react';
import {
  Drop,
  Moon,
  Footprints,
  Trophy,
  Gear,
  Check,
  Heart,
} from '@phosphor-icons/react';
import {
  UserProfile,
  BodyMetricLog,
  DailyHabitLog,
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  HealthConnectRecord,
} from '../../types';
import { PersonalRecordItem } from '../../hooks/useBugarData';
import { useAuth } from '../../services/authContext';
import { BodyMetricsSection } from './BodyMetricsSection';
import { ProgressRow } from '../../components/ui/ProgressRow';

interface ProfileViewProps {
  profile: UserProfile;
  bodyMetrics: BodyMetricLog[];
  todayHabit: DailyHabitLog;
  latestHealthRecord?: HealthConnectRecord | null;
  workoutLogs: WorkoutLog[];
  cardioLogs: CardioLog[];
  fatBurnerLogs: FatBurnerLog[];
  streakDays: number;
  personalRecords: PersonalRecordItem[];
  onSaveBodyMetric: (metric: BodyMetricLog) => void;
  onUpdateHabit: (habit: DailyHabitLog) => void;
  onOpenSettings: () => void;
  onOpenHealthSync: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  bodyMetrics,
  todayHabit,
  latestHealthRecord,
  workoutLogs,
  cardioLogs,
  fatBurnerLogs,
  streakDays,
  personalRecords,
  onSaveBodyMetric,
  onUpdateHabit,
  onOpenSettings,
  onOpenHealthSync,
}) => {
  const { account, setShowAuthModal } = useAuth();
  const [sleepHours, setSleepHours] = useState(
    todayHabit.sleep_minutes > 0 ? String((todayHabit.sleep_minutes / 60).toFixed(1)) : '7.5'
  );
  const [sleepQuality, setSleepQuality] = useState(todayHabit.sleep_quality || 4);
  const [sleepSaved, setSleepSaved] = useState(false);

  const totalSessions = workoutLogs.length + cardioLogs.length + fatBurnerLogs.length;
  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'BG';

  const waterPct = Math.min(
    100,
    Math.round((todayHabit.water_ml / (profile.target_water_ml || 2500)) * 100)
  );

  const handleSaveSleep = () => {
    const mins = Math.max(0, Math.round((parseFloat(sleepHours) || 0) * 60));
    onUpdateHabit({
      ...todayHabit,
      sleep_minutes: mins,
      sleep_quality: sleepQuality,
    });
    setSleepSaved(true);
    setTimeout(() => setSleepSaved(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Profile Summary Card */}
      <section className="card-surface rounded-2xl p-5 stagger-item" style={{ '--stagger-i': 0 } as React.CSSProperties}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full bg-primary-soft text-brand-on-soft font-extrabold text-lg flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-ink truncate">{profile.name}</h2>
              <p className="text-xs text-ink-2 mt-0.5 truncate">
                {account ? `Akun @${account.username}` : 'Penyimpanan lokal perangkat'} · Target {Math.round(profile.target_calories)} kkal/hari
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!account && (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs btn-press"
              >
                Masuk Akun
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[44px] px-3.5 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs inline-flex items-center gap-1.5 btn-press"
            >
              <Gear size={15} weight="bold" aria-hidden="true" />
              Pengaturan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-line text-center">
          <div>
            <p className="text-xl font-extrabold text-ink tabular-nums">{totalSessions}</p>
            <p className="text-xs text-ink-2">Total Latihan</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-ink tabular-nums">{streakDays}</p>
            <p className="text-xs text-ink-2">Hari Beruntun</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-ink tabular-nums">{personalRecords.length}</p>
            <p className="text-xs text-ink-2">Rekor Gerakan</p>
          </div>
        </div>
      </section>

      {/* Body Metrics & Weight Trend */}
      <BodyMetricsSection
        profile={profile}
        bodyMetrics={bodyMetrics}
        onSaveBodyMetric={onSaveBodyMetric}
      />

      {/* Daily Habits: Water, Sleep, Steps */}
      <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-secondary-soft text-secondary flex items-center justify-center shrink-0">
              <Drop size={20} weight="bold" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">Air Minum Hari Ini</h3>
              <p className="text-xs text-ink-2">
                Target harian {profile.target_water_ml.toLocaleString('id-ID')} ml
              </p>
            </div>
          </div>
          <span className="text-sm font-extrabold text-secondary tabular-nums">
            {todayHabit.water_ml.toLocaleString('id-ID')} ml ({waterPct}%)
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-surface-3 overflow-hidden">
          <div
            className="h-full rounded-full bg-secondary transition-all duration-500"
            style={{ width: `${waterPct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateHabit({ ...todayHabit, water_ml: todayHabit.water_ml + 250 })
            }
            className="min-h-[44px] rounded-xl bg-secondary-soft text-secondary font-bold text-xs hover:opacity-90 btn-press"
          >
            +250 ml (Gelas)
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateHabit({ ...todayHabit, water_ml: todayHabit.water_ml + 500 })
            }
            className="min-h-[44px] rounded-xl bg-secondary-soft text-secondary font-bold text-xs hover:opacity-90 btn-press"
          >
            +500 ml (Botol)
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateHabit({
                ...todayHabit,
                water_ml: Math.max(0, todayHabit.water_ml - 250),
              })
            }
            className="min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-2 font-bold text-xs btn-press"
          >
            Kurangi 250 ml
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Sleep */}
        <section className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon size={18} weight="bold" className="text-tertiary" aria-hidden="true" />
                <h3 className="text-base font-extrabold text-ink">Tidur Semalam</h3>
              </div>
              <span className="text-sm font-extrabold text-ink tabular-nums">
                {todayHabit.sleep_minutes > 0
                  ? `${(todayHabit.sleep_minutes / 60).toFixed(1)} jam`
                  : 'Belum dicatat'}
              </span>
            </div>

            <div>
              <label htmlFor="prof-sleep" className="block text-xs font-bold text-ink-2 mb-1">
                Durasi Tidur (jam)
              </label>
              <input
                id="prof-sleep"
                type="number"
                step="0.5"
                min="0"
                max="24"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-ink-2 mb-1">Kualitas (1-5)</span>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSleepQuality(n)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold btn-press ${
                      sleepQuality === n
                        ? 'bg-tertiary-soft border-tertiary text-tertiary'
                        : 'bg-surface-2 border-line text-ink-2'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveSleep}
            className="w-full min-h-[46px] rounded-xl bg-tertiary text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 btn-press"
          >
            <Check size={16} weight="bold" aria-hidden="true" />
            <span>{sleepSaved ? 'Catatan Tidur Disimpan' : 'Simpan Catatan Tidur'}</span>
          </button>
        </section>

        {/* Steps & Apple Health / Health Connect */}
        <section className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Footprints size={18} weight="bold" className="text-brand-text" aria-hidden="true" />
                <h3 className="text-base font-extrabold text-ink">Langkah & Sinkronisasi</h3>
              </div>
              <span className="text-sm font-extrabold text-ink tabular-nums">
                {todayHabit.steps.toLocaleString('id-ID')} langkah
              </span>
            </div>

            <p className="text-xs text-ink-2 leading-relaxed">
              Tambah langkah secara manual atau sinkronkan otomatis dari Apple Health (Pintasan iOS) dan Android Health Connect.
            </p>

            {latestHealthRecord && (
              <div className="p-3 rounded-xl bg-secondary-soft text-secondary text-xs font-semibold flex items-center justify-between gap-2">
                <span>
                  Terakhir masuk ({latestHealthRecord.date}):{' '}
                  {latestHealthRecord.source === 'apple_health' ? 'Apple Health' : 'Health Connect'}
                </span>
                {latestHealthRecord.steps && (
                  <span className="font-extrabold tabular-nums">
                    {latestHealthRecord.steps.toLocaleString('id-ID')} lkh
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateHabit({ ...todayHabit, steps: todayHabit.steps + 1000 })
                }
                className="min-h-[44px] rounded-xl bg-primary-soft text-brand-on-soft font-bold text-xs btn-press"
              >
                +1.000 Langkah
              </button>
              <button
                type="button"
                onClick={() => onUpdateHabit({ ...todayHabit, steps: 0 })}
                className="min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-2 font-bold text-xs btn-press"
              >
                Atur Ulang ke 0
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenHealthSync}
              className="w-full min-h-[44px] rounded-xl border border-line hover:bg-surface-2 text-ink font-semibold text-xs inline-flex items-center justify-center gap-1.5 btn-press"
            >
              <Heart size={15} weight="bold" className="text-brand-text" aria-hidden="true" />
              Atur Sinkronisasi Apple Health & Android
            </button>
          </div>
        </section>
      </div>

      {/* Personal Records */}
      {personalRecords.length > 0 && (
        <section className="card-surface rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-2">
            <Trophy size={18} weight="fill" className="text-warning" aria-hidden="true" />
            <h3 className="text-base font-extrabold text-ink">Rekor Angkatan Pribadi</h3>
          </div>
          <div className="divide-y divide-line">
            {personalRecords.slice(0, 5).map((pr) => (
              <ProgressRow
                key={pr.exerciseName}
                title={pr.exerciseName}
                subtitle={`Tercatat ${pr.date} · ${pr.reps} repetisi`}
                rightPrimary={`${pr.maxWeightKg} kg`}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
