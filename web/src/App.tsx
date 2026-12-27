import React, { useState } from 'react';
import { MainTab } from './types';
import { AuthProvider, useAuth } from './services/authContext';
import { useThemeMode } from './hooks/useThemeMode';
import { useBugarData, getLocalDateStr } from './hooks/useBugarData';
import { AppShell } from './components/ui/AppShell';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { TodayView } from './features/today/TodayView';
import { NutritionView } from './features/nutrition/NutritionView';
import { WorkoutView } from './features/workout/WorkoutView';
import { ProfileView } from './features/profile/ProfileView';
import { SettingsView } from './features/settings/SettingsView';
import { QuickActionSheet } from './components/QuickActionSheet';
import { PinLockModal } from './components/PinLockModal';
import { AuthModal } from './components/AuthModal';
import { MultiConnectSheet } from './components/MultiConnectSheet';

const TAB_TITLES: Record<MainTab, string> = {
  today: 'Hari Ini',
  nutrition: 'Catatan Makan',
  workout: 'Latihan',
  profile: 'Profil & Tubuh',
  settings: 'Pengaturan',
};

const BugarAppContent: React.FC = () => {
  const { showAuthModal, setShowAuthModal } = useAuth();
  const { themeMode, toggleThemeMode } = useThemeMode();
  const data = useBugarData();

  const [currentTab, setCurrentTab] = useState<MainTab>('today');
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [multiConnectOpen, setMultiConnectOpen] = useState(false);
  const [launchProgramId, setLaunchProgramId] = useState<string | null>(null);

  if (data.isLoading) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
        <div className="text-center space-y-2" role="status" aria-live="polite">
          <div className="w-8 h-8 mx-auto rounded-full border-2 border-brand border-t-transparent animate-spin" />
          <p className="text-sm font-semibold text-ink-2">Memuat catatan kebugaran Anda...</p>
        </div>
      </div>
    );
  }

  if (data.loadError) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
        <div className="card-surface rounded-2xl p-6 max-w-sm w-full text-center space-y-4" role="alert">
          <h1 className="text-lg font-extrabold text-ink">Data Belum Dapat Dibuka</h1>
          <p className="text-sm text-ink-2">{data.loadError}</p>
          <button
            type="button"
            onClick={data.reloadAll}
            className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm"
          >
            Coba Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  if (data.needsOnboarding) {
    return (
      <>
        <OnboardingFlow
          initialProfile={data.profile}
          serverAccountCount={data.serverStatus?.account_count ?? 0}
          onComplete={(prof) => data.completeOnboarding(prof)}
          onSkip={() => data.completeOnboarding()}
          onOpenAuth={() => setShowAuthModal(true)}
        />
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
        <PinLockModal
          isOpen={data.isPinModalOpen}
          onSuccess={() => data.setIsPinModalOpen(false)}
          onClose={() => data.setIsPinModalOpen(false)}
        />
      </>
    );
  }

  const handleAddWater = (amountMl: number) => {
    data.updateTodayHabit({
      ...data.todayHabit,
      water_ml: Math.max(0, data.todayHabit.water_ml + amountMl),
    });
  };

  const handleQuickLogWeight = (weightKg: number) => {
    const heightM = data.profile.height_cm / 100;
    const bmi = heightM > 0 ? weightKg / (heightM * heightM) : 0;
    data.saveBodyMetric({
      id: `metric-${Date.now()}`,
      user_id: data.profile.id,
      date: getLocalDateStr(),
      weight_kg: weightKg,
      bmi: Math.round(bmi * 10) / 10,
      updated_at: Date.now(),
    });
  };

  const handleStartWorkoutFromAnywhere = (programId: string) => {
    setLaunchProgramId(programId);
    setCurrentTab('workout');
  };

  return (
    <>
      <AppShell
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        onQuickAction={() => setQuickActionOpen(true)}
        themeMode={themeMode}
        onToggleTheme={toggleThemeMode}
        syncState={data.syncState}
        onManualSync={data.syncWithServer}
        pageTitle={TAB_TITLES[currentTab]}
      >
        {currentTab === 'today' && (
          <TodayView
            profile={data.profile}
            allFoodLogs={data.allFoodLogs}
            todayFoodLogs={data.todayFoodLogs}
            workoutLogs={data.workoutLogs}
            cardioLogs={data.cardioLogs}
            fatBurnerLogs={data.fatBurnerLogs}
            allHabits={data.allHabits}
            todayHabit={data.todayHabit}
            latestHealthRecord={data.healthLogs[0] ?? null}
            todayCaloriesConsumed={data.todayCaloriesConsumed}
            todayProteinConsumed={data.todayProteinConsumed}
            todayCaloriesBurned={data.todayCaloriesBurned}
            todayActiveMinutes={data.todayActiveMinutes}
            streakDays={data.streakDays}
            onNavigateTab={setCurrentTab}
            onAddWater={handleAddWater}
            onSaveHabit={data.updateTodayHabit}
            onToggleRestDay={data.toggleRestDay}
            onApplyMastermindFoods={data.applyMastermindFoods}
            onStartWorkout={handleStartWorkoutFromAnywhere}
          />
        )}

        {currentTab === 'nutrition' && (
          <NutritionView
            profile={data.profile}
            todayFoodLogs={data.todayFoodLogs}
            customFoods={data.customFoods}
            onAddFoodLog={data.addFoodLog}
            onDeleteFoodLog={data.deleteFoodLog}
            onAddCustomFood={data.addCustomFood}
          />
        )}

        {currentTab === 'workout' && (
          <WorkoutView
            profile={data.profile}
            workoutLogs={data.workoutLogs}
            cardioLogs={data.cardioLogs}
            fatBurnerLogs={data.fatBurnerLogs}
            customRoutines={data.customRoutines}
            personalRecords={data.personalRecords}
            launchProgramId={launchProgramId}
            onClearLaunchProgram={() => setLaunchProgramId(null)}
            onSaveWorkoutLog={data.saveWorkoutLog}
            onSaveCardioLog={data.saveCardioLog}
            onSaveFatBurnerLog={data.saveFatBurnerLog}
            onSaveCustomRoutine={data.saveCustomRoutine}
            onDeleteCustomRoutine={data.deleteCustomRoutine}
            onMarkRestDay={data.setRestDay}
          />
        )}

        {currentTab === 'profile' && (
          <ProfileView
            profile={data.profile}
            bodyMetrics={data.bodyMetrics}
            todayHabit={data.todayHabit}
            latestHealthRecord={data.healthLogs[0] ?? null}
            workoutLogs={data.workoutLogs}
            cardioLogs={data.cardioLogs}
            fatBurnerLogs={data.fatBurnerLogs}
            streakDays={data.streakDays}
            personalRecords={data.personalRecords}
            onSaveBodyMetric={data.saveBodyMetric}
            onUpdateHabit={data.updateTodayHabit}
            onOpenSettings={() => setCurrentTab('settings')}
            onOpenHealthSync={() => setMultiConnectOpen(true)}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsView
            profile={data.profile}
            themeMode={themeMode}
            syncState={data.syncState}
            onToggleTheme={toggleThemeMode}
            onUpdateProfile={data.updateProfile}
            onManualSync={data.syncWithServer}
            onOpenMultiConnect={() => setMultiConnectOpen(true)}
            onOpenPinModal={() => data.setIsPinModalOpen(true)}
            onDataRestored={data.reloadAll}
          />
        )}
      </AppShell>

      <QuickActionSheet
        isOpen={quickActionOpen}
        onClose={() => setQuickActionOpen(false)}
        onAddWater={handleAddWater}
        onQuickLogWeight={handleQuickLogWeight}
        onGoToFood={() => setCurrentTab('nutrition')}
        onStartQuickWorkout={() => handleStartWorkoutFromAnywhere('prog-01')}
      />

      <PinLockModal
        isOpen={data.isPinModalOpen}
        onSuccess={() => data.setIsPinModalOpen(false)}
        onClose={() => data.setIsPinModalOpen(false)}
      />

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />

      <MultiConnectSheet
        isOpen={multiConnectOpen}
        userId={data.profile.id}
        onClose={() => setMultiConnectOpen(false)}
        onDataSynced={() => {
          data.refreshHealthLogs();
          data.syncWithServer();
        }}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BugarAppContent />
    </AuthProvider>
  );
};

export default App;
