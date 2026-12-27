import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserProfile,
  FoodLog,
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  BodyMetricLog,
  DailyHabitLog,
  FoodItem,
  CustomRoutine,
  HealthConnectRecord,
  ServerAuthStatus,
} from '../types';
import { localDB } from '../services/db';
import { syncService, SyncState } from '../services/syncService';
import { healthBridge } from '../services/healthBridge';
import { useAuth } from '../services/authContext';

const ONBOARDED_KEY = 'bugar_onboarded';

export function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_PROFILE: UserProfile = {
  id: 'default-user',
  name: 'Pengguna Bugar',
  age: 28,
  gender: 'male',
  height_cm: 170,
  weight_kg: 68,
  activity_level: 1.375,
  goal: 'fat_loss',
  target_calories: 1900,
  target_protein_g: 136,
  target_carbs_g: 218,
  target_fat_g: 53,
  target_water_ml: 2380,
  updated_at: 0,
};

export interface PersonalRecordItem {
  exerciseName: string;
  maxWeightKg: number;
  reps: number;
  date: string;
}

export function useBugarData() {
  const { account, isLoading: authLoading } = useAuth();
  const todayStr = getLocalDateStr();
  const activeUserId = account ? account.id : 'default-user';

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerAuthStatus | null>(null);

  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [allFoodLogs, setAllFoodLogs] = useState<FoodLog[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [cardioLogs, setCardioLogs] = useState<CardioLog[]>([]);
  const [fatBurnerLogs, setFatBurnerLogs] = useState<FatBurnerLog[]>([]);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetricLog[]>([]);
  const [allHabits, setAllHabits] = useState<DailyHabitLog[]>([]);
  const [customFoods, setCustomFoods] = useState<FoodItem[]>([]);
  const [customRoutines, setCustomRoutines] = useState<CustomRoutine[]>([]);
  const [healthLogs, setHealthLogs] = useState<HealthConnectRecord[]>([]);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  const [syncState, setSyncState] = useState<SyncState>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    lastSyncTime: null,
    serverHealth: null,
    errorMessage: null,
  });

  const refreshHealthLogs = useCallback(async () => {
    const list = await healthBridge.fetchHealthLogs(activeUserId);
    setHealthLogs(list);
  }, [activeUserId]);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      let [
        savedProfile,
        savedFoods,
        savedWorkouts,
        savedCardio,
        savedFatBurners,
        savedMetrics,
        savedHabits,
        savedCustomFoods,
        savedRoutines,
      ] = await Promise.all([
        localDB.getProfile(activeUserId),
        localDB.getAllFoodLogs(),
        localDB.getWorkoutLogs(),
        localDB.getCardioLogs(),
        localDB.getFatBurnerLogs(),
        localDB.getBodyMetricLogs(),
        localDB.getAllDailyHabitLogs(),
        localDB.getCustomFoods(),
        localDB.getCustomRoutines(),
      ]);

      // If authenticated and local DB is missing this user's profile/data, pull from server first
      if (account && !savedProfile) {
        const pulled = await syncService.pullFromServer(account.id);
        if (pulled) {
          [
            savedProfile,
            savedFoods,
            savedWorkouts,
            savedCardio,
            savedFatBurners,
            savedMetrics,
            savedHabits,
          ] = await Promise.all([
            localDB.getProfile(account.id),
            localDB.getAllFoodLogs(),
            localDB.getWorkoutLogs(),
            localDB.getCardioLogs(),
            localDB.getFatBurnerLogs(),
            localDB.getBodyMetricLogs(),
            localDB.getAllDailyHabitLogs(),
          ]);
        }
      }

      const alreadyOnboarded = localStorage.getItem(ONBOARDED_KEY) === '1';

      if (savedProfile) {
        setProfile(savedProfile);
        setNeedsOnboarding(false);
        setServerStatus(null);
        if (!alreadyOnboarded) {
          localStorage.setItem(ONBOARDED_KEY, '1');
        }
      } else {
        // When local cache is empty, inspect server state without overwriting server data
        const status = await syncService.checkAuthStatus();
        if (status) {
          setServerStatus(status);
        }

        if (!account && status?.has_profile && !status.has_accounts) {
          const pulled = await syncService.pullFromServer();
          if (pulled?.profile) {
            [
              savedProfile,
              savedFoods,
              savedWorkouts,
              savedCardio,
              savedFatBurners,
              savedMetrics,
              savedHabits,
            ] = await Promise.all([
              localDB.getProfile(),
              localDB.getAllFoodLogs(),
              localDB.getWorkoutLogs(),
              localDB.getCardioLogs(),
              localDB.getFatBurnerLogs(),
              localDB.getBodyMetricLogs(),
              localDB.getAllDailyHabitLogs(),
            ]);
          }
        }

        if (savedProfile) {
          setProfile(savedProfile);
          setNeedsOnboarding(false);
          localStorage.setItem(ONBOARDED_KEY, '1');
        } else {
          // Keep updated_at = 0 so this placeholder never overwrites a real profile on the server
          setProfile({
            ...DEFAULT_PROFILE,
            id: activeUserId,
            name: account ? account.displayName : 'Pengguna Bugar',
            updated_at: 0,
          });
          setNeedsOnboarding(!alreadyOnboarded);
        }
      }

      setAllFoodLogs(savedFoods);
      setWorkoutLogs(savedWorkouts);
      setCardioLogs(savedCardio);
      setFatBurnerLogs(savedFatBurners);
      setBodyMetrics(savedMetrics);
      setAllHabits(savedHabits);
      setCustomFoods(savedCustomFoods);
      setCustomRoutines(savedRoutines);
      healthBridge.fetchHealthLogs(activeUserId).then(setHealthLogs);
    } catch (err) {
      console.error('Error loading IndexedDB data:', err);
      setLoadError('Gagal memuat data lokal dari perangkat. Silakan coba muat ulang.');
    } finally {
      setIsLoading(false);
    }
  }, [account, activeUserId]);

  useEffect(() => {
    if (authLoading) return;
    loadAll();
  }, [authLoading, loadAll]);

  // Pull latest server snapshot when signing in to an account
  useEffect(() => {
    if (authLoading || !account) return;
    syncService.pullFromServer(account.id).then((pulled) => {
      if (pulled) {
        loadAll();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, account?.id]);

  useEffect(() => {
    const unsubscribe = syncService.subscribe((state) => {
      setSyncState(state);
      if (state.serverHealth?.pin_protected && !syncService.getAuthToken()) {
        setIsPinModalOpen(true);
      }
    });

    syncService.checkHealth();
    return () => unsubscribe();
  }, []);

  // Derived today-only metrics (never mix lifetime logs into today's numbers)
  const todayFoodLogs = useMemo(
    () => allFoodLogs.filter((f) => f.date === todayStr),
    [allFoodLogs, todayStr]
  );

  const todayWorkoutLogs = useMemo(
    () => workoutLogs.filter((w) => w.date === todayStr),
    [workoutLogs, todayStr]
  );

  const todayCardioLogs = useMemo(
    () => cardioLogs.filter((c) => c.date === todayStr),
    [cardioLogs, todayStr]
  );

  const todayFatBurnerLogs = useMemo(
    () => fatBurnerLogs.filter((fb) => fb.date === todayStr),
    [fatBurnerLogs, todayStr]
  );

  const todayHabit: DailyHabitLog = useMemo(() => {
    const existing = allHabits.find((h) => h.date === todayStr);
    if (existing) return existing;
    return {
      id: `habit-${activeUserId}-${todayStr}`,
      user_id: activeUserId,
      date: todayStr,
      water_ml: 0,
      sleep_minutes: 0,
      sleep_quality: 0,
      steps: 0,
      is_rest_day: false,
      updated_at: 0,
    };
  }, [allHabits, todayStr, activeUserId]);

  const todayCaloriesConsumed = useMemo(
    () => todayFoodLogs.reduce((sum, item) => sum + item.calories, 0),
    [todayFoodLogs]
  );

  const todayProteinConsumed = useMemo(
    () => todayFoodLogs.reduce((sum, item) => sum + item.protein_g, 0),
    [todayFoodLogs]
  );

  const todayCarbsConsumed = useMemo(
    () => todayFoodLogs.reduce((sum, item) => sum + item.carbs_g, 0),
    [todayFoodLogs]
  );

  const todayFatConsumed = useMemo(
    () => todayFoodLogs.reduce((sum, item) => sum + item.fat_g, 0),
    [todayFoodLogs]
  );

  const todayCaloriesBurned = useMemo(() => {
    const gymCal = todayWorkoutLogs.reduce((sum, w) => sum + Math.round(w.duration_minutes * 6.5), 0);
    const cardioCal = todayCardioLogs.reduce((sum, c) => sum + c.calories_burned, 0);
    const fbCal = todayFatBurnerLogs.reduce((sum, fb) => sum + fb.calories_burned, 0);
    return Math.round(gymCal + cardioCal + fbCal);
  }, [todayWorkoutLogs, todayCardioLogs, todayFatBurnerLogs]);

  const todayActiveMinutes = useMemo(() => {
    const gymMins = todayWorkoutLogs.reduce((sum, w) => sum + w.duration_minutes, 0);
    const cardioMins = todayCardioLogs.reduce((sum, c) => sum + Math.round(c.duration_minutes), 0);
    const fbMins = todayFatBurnerLogs.reduce((sum, fb) => sum + Math.round(fb.duration_seconds / 60), 0);
    return gymMins + cardioMins + fbMins;
  }, [todayWorkoutLogs, todayCardioLogs, todayFatBurnerLogs]);

  const streakDays = useMemo(() => {
    const activeDates = new Set<string>();
    workoutLogs.forEach((w) => activeDates.add(w.date));
    cardioLogs.forEach((c) => activeDates.add(c.date));
    fatBurnerLogs.forEach((fb) => activeDates.add(fb.date));
    allFoodLogs.forEach((f) => activeDates.add(f.date));
    allHabits.forEach((h) => {
      if (h.water_ml > 0 || h.steps > 0 || h.sleep_minutes > 0 || h.is_rest_day) {
        activeDates.add(h.date);
      }
    });

    let count = 0;
    const cursor = new Date();
    if (!activeDates.has(getLocalDateStr(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDates.has(getLocalDateStr(cursor))) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }, [workoutLogs, cardioLogs, fatBurnerLogs, allFoodLogs, allHabits]);

  const personalRecords: PersonalRecordItem[] = useMemo(() => {
    const map = new Map<string, PersonalRecordItem>();
    for (const log of workoutLogs) {
      for (const ex of log.exercises) {
        for (const s of ex.sets) {
          if (!s.completed || s.weight_kg <= 0) continue;
          const prev = map.get(ex.name);
          if (!prev || s.weight_kg > prev.maxWeightKg) {
            map.set(ex.name, {
              exerciseName: ex.name,
              maxWeightKg: s.weight_kg,
              reps: s.reps,
              date: log.date,
            });
          }
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.maxWeightKg - a.maxWeightKg);
  }, [workoutLogs]);

  // Actions
  const syncWithServer = useCallback(() => {
    syncService.syncNow(account ? account.id : undefined);
  }, [account]);

  const completeOnboarding = async (newProfile?: UserProfile) => {
    const target = newProfile || {
      ...DEFAULT_PROFILE,
      id: activeUserId,
      updated_at: Date.now(),
    };
    setProfile(target);
    await localDB.saveProfile(target);
    localStorage.setItem(ONBOARDED_KEY, '1');
    setNeedsOnboarding(false);
    syncWithServer();
  };

  const addFoodLog = async (logData: Omit<FoodLog, 'id' | 'updated_at'>) => {
    const newLog: FoodLog = {
      ...logData,
      id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updated_at: Date.now(),
    };
    await localDB.saveFoodLog(newLog);
    setAllFoodLogs((prev) => [newLog, ...prev]);
    syncWithServer();
  };

  const deleteFoodLog = async (id: string) => {
    await localDB.deleteFoodLog(id);
    setAllFoodLogs((prev) => prev.filter((f) => f.id !== id));
    await syncService.deleteFoodLogRemote(id);
  };

  const applyMastermindFoods = async (
    items: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; portion: string }[]
  ) => {
    const dateNow = getLocalDateStr();
    const hour = new Date().getHours();
    const mealType = hour < 10 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 21 ? 'dinner' : 'snack';
    const newLogs: FoodLog[] = items.map((item) => ({
      id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: profile.id,
      date: dateNow,
      meal_type: mealType,
      food_name: item.name,
      serving_count: 1,
      serving_unit: item.portion,
      calories: item.calories,
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
      updated_at: Date.now(),
    }));
    for (const log of newLogs) {
      await localDB.saveFoodLog(log);
    }
    setAllFoodLogs((prev) => [...newLogs, ...prev]);
    syncWithServer();
  };

  const addCustomFood = async (food: FoodItem) => {
    await localDB.saveCustomFood(food);
    setCustomFoods((prev) => [food, ...prev]);
  };

  const saveWorkoutLog = async (log: WorkoutLog) => {
    await localDB.saveWorkoutLog(log);
    setWorkoutLogs((prev) => [log, ...prev]);
    syncWithServer();
  };

  const saveCardioLog = async (log: CardioLog) => {
    await localDB.saveCardioLog(log);
    setCardioLogs((prev) => [log, ...prev]);
    syncWithServer();
  };

  const saveFatBurnerLog = async (log: FatBurnerLog) => {
    await localDB.saveFatBurnerLog(log);
    setFatBurnerLogs((prev) => [log, ...prev]);
    syncWithServer();
  };

  const saveCustomRoutine = async (routine: CustomRoutine) => {
    await localDB.saveCustomRoutine(routine);
    setCustomRoutines((prev) => [routine, ...prev.filter((r) => r.id !== routine.id)]);
  };

  const deleteCustomRoutine = async (id: string) => {
    await localDB.deleteCustomRoutine(id);
    setCustomRoutines((prev) => prev.filter((r) => r.id !== id));
  };

  const saveBodyMetric = async (metric: BodyMetricLog) => {
    await localDB.saveBodyMetricLog(metric);
    setBodyMetrics((prev) => [...prev, metric].sort((a, b) => a.date.localeCompare(b.date)));
    const updatedProfile: UserProfile = {
      ...profile,
      weight_kg: metric.weight_kg,
      updated_at: Date.now(),
    };
    setProfile(updatedProfile);
    await localDB.saveProfile(updatedProfile);
    syncWithServer();
  };

  const updateTodayHabit = async (habit: DailyHabitLog) => {
    const saved: DailyHabitLog = {
      ...habit,
      id: `habit-${activeUserId}-${habit.date}`,
      user_id: activeUserId,
      updated_at: Date.now(),
    };
    await localDB.saveDailyHabitLog(saved);
    setAllHabits((prev) => [saved, ...prev.filter((h) => h.date !== saved.date)]);
    syncWithServer();
  };

  const setRestDay = async (dateStr: string, isRest: boolean) => {
    const existing = allHabits.find((h) => h.date === dateStr);
    const saved: DailyHabitLog = existing
      ? {
          ...existing,
          is_rest_day: isRest,
          updated_at: Date.now(),
        }
      : {
          id: `habit-${activeUserId}-${dateStr}`,
          user_id: activeUserId,
          date: dateStr,
          water_ml: 0,
          sleep_minutes: 0,
          sleep_quality: 0,
          steps: 0,
          is_rest_day: isRest,
          updated_at: Date.now(),
        };
    await localDB.saveDailyHabitLog(saved);
    setAllHabits((prev) => [saved, ...prev.filter((h) => h.date !== dateStr)]);
    syncWithServer();
  };

  const toggleRestDay = async (dateStr: string) => {
    const existing = allHabits.find((h) => h.date === dateStr);
    await setRestDay(dateStr, !existing?.is_rest_day);
  };

  const updateProfile = async (newProfile: UserProfile) => {
    setProfile(newProfile);
    await localDB.saveProfile(newProfile);
    syncWithServer();
  };

  return {
    isLoading,
    loadError,
    needsOnboarding,
    serverStatus,
    todayStr,
    profile,
    allFoodLogs,
    todayFoodLogs,
    workoutLogs,
    todayWorkoutLogs,
    cardioLogs,
    todayCardioLogs,
    fatBurnerLogs,
    todayFatBurnerLogs,
    bodyMetrics,
    allHabits,
    todayHabit,
    customFoods,
    customRoutines,
    healthLogs,
    todayCaloriesConsumed,
    todayProteinConsumed,
    todayCarbsConsumed,
    todayFatConsumed,
    todayCaloriesBurned,
    todayActiveMinutes,
    streakDays,
    personalRecords,
    syncState,
    isPinModalOpen,
    setIsPinModalOpen,
    reloadAll: loadAll,
    refreshHealthLogs,
    syncWithServer,
    completeOnboarding,
    addFoodLog,
    deleteFoodLog,
    applyMastermindFoods,
    addCustomFood,
    saveWorkoutLog,
    saveCardioLog,
    saveFatBurnerLog,
    saveCustomRoutine,
    deleteCustomRoutine,
    saveBodyMetric,
    updateTodayHabit,
    setRestDay,
    toggleRestDay,
    updateProfile,
  };
}
