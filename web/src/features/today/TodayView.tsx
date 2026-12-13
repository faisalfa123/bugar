import React, { useMemo, useState } from 'react';
import { Plus, CaretRight, Moon, Footprints } from '@phosphor-icons/react';
import {
  UserProfile,
  FoodLog,
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  DailyHabitLog,
  HealthConnectRecord,
  MainTab,
} from '../../types';
import { getLocalDateStr } from '../../hooks/useBugarData';
import { HeroCard } from '../../components/ui/HeroCard';
import { MetricCard } from '../../components/ui/MetricCard';
import { TrendChart, TrendPoint } from '../../components/ui/TrendChart';
import { ProgressRow } from '../../components/ui/ProgressRow';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ActivityCalendarCard } from './ActivityCalendarCard';
import { MastermindSection } from './MastermindSection';

interface TodayViewProps {
  profile: UserProfile;
  allFoodLogs: FoodLog[];
  todayFoodLogs: FoodLog[];
  workoutLogs: WorkoutLog[];
  cardioLogs: CardioLog[];
  fatBurnerLogs: FatBurnerLog[];
  allHabits: DailyHabitLog[];
  todayHabit: DailyHabitLog;
  latestHealthRecord?: HealthConnectRecord | null;
  todayCaloriesConsumed: number;
  todayProteinConsumed: number;
  todayCaloriesBurned: number;
  todayActiveMinutes: number;
  streakDays: number;
  onNavigateTab: (tab: MainTab) => void;
  onAddWater: (amountMl: number) => void;
  onSaveHabit: (habit: DailyHabitLog) => void;
  onToggleRestDay: (dateStr: string) => void;
  onApplyMastermindFoods: (
    items: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; portion: string }[]
  ) => void;
  onStartWorkout: (programId: string) => void;
}

function getGreetingByHour(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat Pagi';
  if (h < 15) return 'Selamat Siang';
  if (h < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

function getGoalLabel(goal: UserProfile['goal']): string {
  if (goal === 'fat_loss') return 'Fokus: Turun Berat Badan';
  if (goal === 'muscle_gain') return 'Fokus: Tambah Otot';
  return 'Fokus: Jaga Kebugaran';
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  allFoodLogs,
  todayFoodLogs,
  workoutLogs,
  cardioLogs,
  fatBurnerLogs,
  allHabits,
  todayHabit,
  latestHealthRecord,
  todayCaloriesConsumed,
  todayProteinConsumed,
  todayCaloriesBurned,
  todayActiveMinutes,
  streakDays,
  onNavigateTab,
  onAddWater,
  onSaveHabit,
  onToggleRestDay,
  onApplyMastermindFoods,
  onStartWorkout,
}) => {
  const [habitSheetOpen, setHabitSheetOpen] = useState(false);
  const [sleepHoursInput, setSleepHoursInput] = useState(
    todayHabit.sleep_minutes > 0 ? String((todayHabit.sleep_minutes / 60).toFixed(1)) : '7.5'
  );
  const [sleepStars, setSleepStars] = useState(todayHabit.sleep_quality || 4);
  const [stepsInput, setStepsInput] = useState(String(todayHabit.steps || 0));

  const remainingCalories = Math.max(0, Math.round(profile.target_calories - todayCaloriesConsumed));
  const remainingProtein = Math.max(0, Math.round(profile.target_protein_g - todayProteinConsumed));

  // Build real 30-day calorie intake + burned trend from user's own logs
  const trendPoints: TrendPoint[] = useMemo(() => {
    const days: TrendPoint[] = [];
    const foodByDate = new Map<string, number>();
    for (const f of allFoodLogs) {
      foodByDate.set(f.date, (foodByDate.get(f.date) || 0) + f.calories);
    }

    const burnByDate = new Map<string, number>();
    for (const w of workoutLogs) {
      burnByDate.set(w.date, (burnByDate.get(w.date) || 0) + Math.round(w.duration_minutes * 6.5));
    }
    for (const c of cardioLogs) {
      burnByDate.set(c.date, (burnByDate.get(c.date) || 0) + c.calories_burned);
    }
    for (const fb of fatBurnerLogs) {
      burnByDate.set(fb.date, (burnByDate.get(fb.date) || 0) + fb.calories_burned);
    }

    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const dateStr = getLocalDateStr(d);
      const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      days.push({
        date: dateStr,
        label,
        value: foodByDate.get(dateStr) || 0,
        secondaryValue: burnByDate.get(dateStr) || 0,
      });
    }
    return days;
  }, [allFoodLogs, workoutLogs, cardioLogs, fatBurnerLogs]);

  // Real 7-day sparklines
  const last7Dates = useMemo(() => {
    const arr: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(getLocalDateStr(d));
    }
    return arr;
  }, []);

  const calorieSpark = useMemo(
    () =>
      last7Dates.map((d) =>
        allFoodLogs.filter((f) => f.date === d).reduce((s, x) => s + x.calories, 0)
      ),
    [last7Dates, allFoodLogs]
  );

  const activeMinSpark = useMemo(
    () =>
      last7Dates.map((d) => {
        const g = workoutLogs.filter((w) => w.date === d).reduce((s, w) => s + w.duration_minutes, 0);
        const c = cardioLogs.filter((x) => x.date === d).reduce((s, x) => s + Math.round(x.duration_minutes), 0);
        const fb = fatBurnerLogs.filter((x) => x.date === d).reduce((s, x) => s + Math.round(x.duration_seconds / 60), 0);
        return g + c + fb;
      }),
    [last7Dates, workoutLogs, cardioLogs, fatBurnerLogs]
  );

  const waterSpark = useMemo(
    () =>
      last7Dates.map((d) => allHabits.find((h) => h.date === d)?.water_ml || 0),
    [last7Dates, allHabits]
  );

  const stepsSpark = useMemo(
    () =>
      last7Dates.map((d) => allHabits.find((h) => h.date === d)?.steps || 0),
    [last7Dates, allHabits]
  );

  const todaySummarySubtitle =
    todayFoodLogs.length === 0 && todayActiveMinutes === 0 && todayHabit.water_ml === 0
      ? todayHabit.is_rest_day
        ? 'Hari ini ditandai sebagai Hari Rest untuk pemulihan.'
        : 'Belum ada catatan hari ini. Mulai dengan catat makan atau minum air.'
      : `Sisa jatah makan ${remainingCalories.toLocaleString('id-ID')} kkal hari ini.`;

  const handleSaveHabitSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.round((parseFloat(sleepHoursInput) || 0) * 60));
    const steps = Math.max(0, parseInt(stepsInput, 10) || 0);
    onSaveHabit({
      ...todayHabit,
      sleep_minutes: mins,
      sleep_quality: sleepStars,
      steps,
    });
    setHabitSheetOpen(false);
  };

  const todayStr = getLocalDateStr();
  const syncedTodayLabel =
    latestHealthRecord && latestHealthRecord.date === todayStr
      ? latestHealthRecord.source === 'apple_health'
        ? 'Sinkron Apple Health'
        : 'Sinkron Health Connect'
      : 'Ketuk untuk catat';

  const todayRecentActivities = useMemo(() => {
    const items: { id: string; title: string; detail: string; value: string }[] = [];
    workoutLogs
      .filter((w) => w.date === todayStr)
      .forEach((w) => {
        items.push({
          id: w.id,
          title: w.routine_name,
          detail: `Latihan beban · ${w.duration_minutes} menit`,
          value: `${Math.round(w.total_volume_kg)} kg`,
        });
      });
    fatBurnerLogs
      .filter((fb) => fb.date === todayStr)
      .forEach((fb) => {
        items.push({
          id: fb.id,
          title: fb.program_name,
          detail: `Latihan terpandu · ${Math.max(1, Math.round(fb.duration_seconds / 60))} menit`,
          value: `${Math.round(fb.calories_burned)} kkal`,
        });
      });
    cardioLogs
      .filter((c) => c.date === todayStr)
      .forEach((c) => {
        items.push({
          id: c.id,
          title: `Kardio ${c.activity_type}`,
          detail: `${c.distance_km} km · ${c.duration_minutes} menit`,
          value: `${Math.round(c.calories_burned)} kkal`,
        });
      });
    return items;
  }, [workoutLogs, fatBurnerLogs, cardioLogs, todayStr]);

  return (
    <div className="space-y-6">
      <ActivityCalendarCard
        allFoodLogs={allFoodLogs}
        workoutLogs={workoutLogs}
        cardioLogs={cardioLogs}
        fatBurnerLogs={fatBurnerLogs}
        allHabits={allHabits}
        onToggleRestDay={onToggleRestDay}
        onStartWorkoutTab={() => onNavigateTab('workout')}
      />

      <HeroCard
        eyebrow={getGoalLabel(profile.goal)}
        badgeText={streakDays > 0 ? `${streakDays} hari aktif` : 'Hari baru'}
        title={`${getGreetingByHour()}, ${profile.name}`}
        subtitle={todaySummarySubtitle}
        metrics={[
          { label: 'Kalori Makan', value: `${Math.round(todayCaloriesConsumed)} kkal` },
          { label: 'Menit Aktif', value: `${todayActiveMinutes} mnt` },
          { label: 'Air Minum', value: `${(todayHabit.water_ml / 1000).toFixed(1)} L` },
        ]}
        actionLabel={todayFoodLogs.length === 0 ? 'Catat Makanan Pertama' : 'Buka Jurnal Makan'}
        onAction={() => onNavigateTab('nutrition')}
      />

      {/* 2x2 Real Metric Cards */}
      <section aria-label="Ringkasan metrik hari ini" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="stagger-item" style={{ '--stagger-i': 0 } as React.CSSProperties}>
          <MetricCard
            label="Kalori Makan"
            value={Math.round(todayCaloriesConsumed).toLocaleString('id-ID')}
            unit="kkal"
            deltaText={`Protein ${Math.round(todayProteinConsumed)}g`}
            deltaTone="neutral"
            sparkline={calorieSpark}
            progressPct={(todayCaloriesConsumed / (profile.target_calories || 1)) * 100}
            targetText={`Target ${Math.round(profile.target_calories)} kkal`}
            accentTone="primary"
            onClick={() => onNavigateTab('nutrition')}
          />
        </div>

        <div className="stagger-item" style={{ '--stagger-i': 1 } as React.CSSProperties}>
          <MetricCard
            label="Aktivitas Hari Ini"
            value={`${todayActiveMinutes}`}
            unit="mnt"
            deltaText={`${todayCaloriesBurned} kkal terbakar`}
            deltaTone={todayCaloriesBurned > 0 ? 'positive' : 'neutral'}
            sparkline={activeMinSpark}
            progressPct={(todayActiveMinutes / 45) * 100}
            targetText="Target 45 mnt"
            accentTone="secondary"
            onClick={() => onNavigateTab('workout')}
          />
        </div>

        <div className="stagger-item" style={{ '--stagger-i': 2 } as React.CSSProperties}>
          <MetricCard
            label="Air Minum"
            value={todayHabit.water_ml.toLocaleString('id-ID')}
            unit="ml"
            sparkline={waterSpark}
            progressPct={(todayHabit.water_ml / (profile.target_water_ml || 2500)) * 100}
            targetText={`Target ${profile.target_water_ml} ml`}
            accentTone="secondary"
            action={
              <button
                type="button"
                onClick={() => onAddWater(250)}
                aria-label="Tambah air minum 250 ml"
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-secondary-soft text-secondary font-bold text-xs inline-flex items-center gap-0.5 hover:opacity-90 btn-press"
              >
                <Plus size={12} weight="bold" aria-hidden="true" />
                250ml
              </button>
            }
          />
        </div>

        <div className="stagger-item" style={{ '--stagger-i': 3 } as React.CSSProperties}>
          <MetricCard
            label="Tidur & Langkah"
            value={todayHabit.sleep_minutes > 0 ? `${(todayHabit.sleep_minutes / 60).toFixed(1)}` : '0'}
            unit="jam"
            deltaText={`${todayHabit.steps.toLocaleString('id-ID')} langkah`}
            deltaTone="neutral"
            sparkline={stepsSpark}
            progressPct={(todayHabit.steps / 8000) * 100}
            targetText={syncedTodayLabel}
            accentTone="tertiary"
            onClick={() => {
              setSleepHoursInput(
                todayHabit.sleep_minutes > 0 ? String((todayHabit.sleep_minutes / 60).toFixed(1)) : '7.5'
              );
              setSleepStars(todayHabit.sleep_quality || 4);
              setStepsInput(String(todayHabit.steps || 0));
              setHabitSheetOpen(true);
            }}
          />
        </div>
      </section>

      {/* Main Content Split on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          <TrendChart
            title="Kalori masuk dan terbakar 30 hari terakhir"
            unit="kkal"
            primaryLabel="Kalori masuk"
            secondaryLabel="Kalori terbakar"
            points={trendPoints}
            emptyMessage="Belum ada riwayat makan atau latihan. Mulai catat hari ini untuk melihat grafik perkembangan Anda."
          />

          <MastermindSection
            remainingCalories={remainingCalories}
            remainingProtein={remainingProtein}
            onApplyFoods={onApplyMastermindFoods}
            onStartWorkout={onStartWorkout}
          />
        </div>

        {/* Right Summary Column: Today's Logged Meals & Workouts */}
        <div className="lg:col-span-5 space-y-4">
          <section className="card-surface rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-base font-bold text-ink">Makanan Hari Ini</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('nutrition')}
                className="min-h-[36px] px-2 rounded-lg text-xs font-bold text-brand-text hover:bg-primary-soft inline-flex items-center gap-0.5 btn-press"
              >
                Semua <CaretRight size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>

            {todayFoodLogs.length === 0 ? (
              <p className="text-sm text-ink-2 py-4">
                Belum ada makanan yang dicatat hari ini.
              </p>
            ) : (
              <div className="divide-y divide-line">
                {todayFoodLogs.slice(0, 4).map((item) => (
                  <ProgressRow
                    key={item.id}
                    title={item.food_name}
                    subtitle={item.serving_unit}
                    rightPrimary={`${Math.round(item.calories)} kkal`}
                    rightSecondary={`${item.protein_g}g protein`}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="card-surface rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-base font-bold text-ink">Latihan Hari Ini</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('workout')}
                className="min-h-[36px] px-2 rounded-lg text-xs font-bold text-brand-text hover:bg-primary-soft inline-flex items-center gap-0.5 btn-press"
              >
                Mulai <CaretRight size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>

            {todayRecentActivities.length === 0 ? (
              <p className="text-sm text-ink-2 py-4">
                {todayHabit.is_rest_day
                  ? 'Hari ini dijadwalkan sebagai Hari Rest. Fokus minum air cukup dan tidur nyenyak.'
                  : 'Belum ada sesi latihan hari ini. Buka tab Latihan untuk memilih olahraga Anda.'}
              </p>
            ) : (
              <div className="divide-y divide-line">
                {todayRecentActivities.map((act) => (
                  <ProgressRow
                    key={act.id}
                    title={act.title}
                    subtitle={act.detail}
                    rightPrimary={act.value}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Sleep & Steps Quick Log Sheet */}
      <BottomSheet
        isOpen={habitSheetOpen}
        onClose={() => setHabitSheetOpen(false)}
        title="Catat Tidur & Langkah Hari Ini"
        subtitle="Membantu memantau pemulihan dan aktivitas harian Anda"
      >
        <form onSubmit={handleSaveHabitSheet} className="space-y-4">
          <div>
            <label htmlFor="today-sleep-hours" className="block text-sm font-bold text-ink mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Moon size={16} aria-hidden="true" />
                Lama Tidur Semalam (jam)
              </span>
            </label>
            <input
              id="today-sleep-hours"
              type="number"
              step="0.5"
              min={0}
              max={24}
              value={sleepHoursInput}
              onChange={(e) => setSleepHoursInput(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
            />
          </div>

          <div>
            <span className="block text-sm font-bold text-ink mb-1.5">Kualitas Tidur (1 sampai 5)</span>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => setSleepStars(rating)}
                  className={`min-h-[44px] rounded-xl border text-sm font-bold btn-press ${
                    sleepStars === rating
                      ? 'bg-primary-soft border-brand text-brand-on-soft'
                      : 'bg-surface-2 border-line text-ink-2'
                  }`}
                >
                  {rating}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="today-steps" className="block text-sm font-bold text-ink mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Footprints size={16} aria-hidden="true" />
                Jumlah Langkah Hari Ini
              </span>
            </label>
            <input
              id="today-steps"
              type="number"
              min={0}
              max={100000}
              value={stepsInput}
              onChange={(e) => setStepsInput(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm btn-press"
          >
            Simpan Catatan Hari Ini
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
