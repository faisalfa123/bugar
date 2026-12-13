import React, { useEffect, useState } from 'react';
import {
  UserProfile,
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  CustomRoutine,
} from '../../types';
import { resolveGuidedLaunchFromProgramId } from '../../data/guidedWorkouts';
import { ExerciseGuide } from '../../data/exerciseGuides';
import { PersonalRecordItem, getLocalDateStr } from '../../hooks/useBugarData';
import { WorkoutWizard } from './WorkoutWizard';
import { GuidedSessionPlayer, ActiveGuidedSession } from './GuidedSessionPlayer';
import { WorkoutHistorySection } from './WorkoutHistorySection';
import { VideoGuideSheet } from './VideoGuideSheet';

interface WorkoutViewProps {
  profile: UserProfile;
  workoutLogs: WorkoutLog[];
  cardioLogs: CardioLog[];
  fatBurnerLogs: FatBurnerLog[];
  customRoutines: CustomRoutine[];
  personalRecords: PersonalRecordItem[];
  launchProgramId: string | null;
  onClearLaunchProgram: () => void;
  onSaveWorkoutLog: (log: WorkoutLog) => void;
  onSaveCardioLog: (log: CardioLog) => void;
  onSaveFatBurnerLog: (log: FatBurnerLog) => void;
  onSaveCustomRoutine: (routine: CustomRoutine) => void;
  onDeleteCustomRoutine: (id: string) => void;
  onMarkRestDay: (dateStr: string, isRest: boolean) => void;
}

type WorkoutTab = 'wizard' | 'history';

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  profile,
  workoutLogs,
  cardioLogs,
  fatBurnerLogs,
  customRoutines,
  personalRecords,
  launchProgramId,
  onClearLaunchProgram,
  onSaveWorkoutLog,
  onSaveCardioLog,
  onSaveFatBurnerLog,
  onSaveCustomRoutine,
  onDeleteCustomRoutine,
  onMarkRestDay,
}) => {
  const [activeTab, setActiveTab] = useState<WorkoutTab>('wizard');
  const [activeSession, setActiveSession] = useState<ActiveGuidedSession | null>(null);
  const [selectedGuide, setSelectedGuide] = useState<ExerciseGuide | null>(null);

  useEffect(() => {
    if (launchProgramId) {
      const resolved = resolveGuidedLaunchFromProgramId(launchProgramId);
      setActiveTab('wizard');
      setActiveSession(resolved);
      onClearLaunchProgram();
    }
  }, [launchProgramId, onClearLaunchProgram]);

  const totalSessions = workoutLogs.length + cardioLogs.length + fatBurnerLogs.length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-ink tracking-tight">Latihan Terpandu</h2>
        <p className="text-sm text-ink-2 mt-0.5">
          Pilih olahraga, tujuan, dan tingkatan Anda. BUGAR memandu penuh dari pemanasan sampai pendinginan.
        </p>
      </div>

      {/* Strictly 2 Tabs: Mulai Latihan + Riwayat */}
      <div
        className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-surface-2 max-w-sm"
        role="tablist"
        aria-label="Menu latihan"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'wizard'}
          onClick={() => setActiveTab('wizard')}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors btn-press ${
            activeTab === 'wizard' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
          }`}
        >
          Mulai Latihan
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors btn-press ${
            activeTab === 'history' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
          }`}
        >
          Riwayat ({totalSessions})
        </button>
      </div>

      {activeTab === 'wizard' ? (
        <WorkoutWizard
          customRoutines={customRoutines}
          onSaveCustomRoutine={onSaveCustomRoutine}
          onDeleteCustomRoutine={onDeleteCustomRoutine}
          onLaunchSession={(session) => setActiveSession(session)}
        />
      ) : (
        <div className="animate-step-in">
          <WorkoutHistorySection
            workoutLogs={workoutLogs}
            cardioLogs={cardioLogs}
            fatBurnerLogs={fatBurnerLogs}
            personalRecords={personalRecords}
            onStartQuickWorkout={() => setActiveTab('wizard')}
          />
        </div>
      )}

      <GuidedSessionPlayer
        session={activeSession}
        profile={profile}
        disableEscape={Boolean(selectedGuide)}
        onClose={() => setActiveSession(null)}
        onSaveWorkoutLog={onSaveWorkoutLog}
        onSaveCardioLog={onSaveCardioLog}
        onSaveFatBurnerLog={onSaveFatBurnerLog}
        onMarkRestDay={(d, rest) => onMarkRestDay(d || getLocalDateStr(), rest)}
        onOpenGuide={(guide) => setSelectedGuide(guide)}
      />

      <VideoGuideSheet
        guide={selectedGuide}
        onClose={() => setSelectedGuide(null)}
      />
    </div>
  );
};
