import React, { useEffect, useState } from 'react';
import {
  UserProfile,
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  FatBurnerProgram,
  CustomRoutine,
} from '../../types';
import { FAT_BURNER_PROGRAMS } from '../../data/fatBurnerPrograms';
import { ExerciseGuide } from '../../data/exerciseGuides';
import { PersonalRecordItem } from '../../hooks/useBugarData';
import { FatBurnerSection } from './FatBurnerSection';
import { GymCardioSection } from './GymCardioSection';
import { ExerciseGuideSection } from './ExerciseGuideSection';
import { WorkoutHistorySection } from './WorkoutHistorySection';
import { WorkoutPlayerModal } from './WorkoutPlayerModal';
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
}

type WorkoutSubTab = 'programs' | 'gym' | 'guides' | 'history';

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
}) => {
  const [subTab, setSubTab] = useState<WorkoutSubTab>('programs');
  const [activePlayerProgram, setActivePlayerProgram] = useState<FatBurnerProgram | null>(null);
  const [selectedGuide, setSelectedGuide] = useState<ExerciseGuide | null>(null);

  useEffect(() => {
    if (launchProgramId) {
      const target = FAT_BURNER_PROGRAMS.find((p) => p.id === launchProgramId);
      if (target) {
        setSubTab('programs');
        setActivePlayerProgram(target);
      }
      onClearLaunchProgram();
    }
  }, [launchProgramId, onClearLaunchProgram]);

  const totalSessions = workoutLogs.length + cardioLogs.length + fatBurnerLogs.length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-ink tracking-tight">Latihan & Panduan Gerak</h2>
        <p className="text-sm text-ink-2 mt-0.5">
          Pilih program singkat di rumah, catat angkatan gym, atau pelajari teknik gerakan lewat video.
        </p>
      </div>

      {/* Horizontal Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Kategori latihan">
        {[
          { id: 'programs', label: 'Program Cepat' },
          { id: 'gym', label: 'Gym & Kardio' },
          { id: 'guides', label: 'Panduan Gerak' },
          { id: 'history', label: `Riwayat (${totalSessions})` },
        ].map((item) => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(item.id as WorkoutSubTab)}
              className={`min-h-[42px] px-4 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-ink text-surface'
                  : 'bg-surface-2 text-ink-2 hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {subTab === 'programs' && (
        <FatBurnerSection onStartProgram={(prog) => setActivePlayerProgram(prog)} />
      )}

      {subTab === 'gym' && (
        <GymCardioSection
          profile={profile}
          workoutLogs={workoutLogs}
          customRoutines={customRoutines}
          onSaveWorkoutLog={onSaveWorkoutLog}
          onSaveCardioLog={onSaveCardioLog}
          onSaveCustomRoutine={onSaveCustomRoutine}
          onDeleteCustomRoutine={onDeleteCustomRoutine}
          onOpenGuide={(guide) => setSelectedGuide(guide)}
        />
      )}

      {subTab === 'guides' && (
        <ExerciseGuideSection onSelectGuide={(guide) => setSelectedGuide(guide)} />
      )}

      {subTab === 'history' && (
        <WorkoutHistorySection
          workoutLogs={workoutLogs}
          cardioLogs={cardioLogs}
          fatBurnerLogs={fatBurnerLogs}
          personalRecords={personalRecords}
          onStartQuickWorkout={() => setSubTab('programs')}
        />
      )}

      <WorkoutPlayerModal
        program={activePlayerProgram}
        profile={profile}
        onClose={() => setActivePlayerProgram(null)}
        onSaveLog={onSaveFatBurnerLog}
      />

      <VideoGuideSheet
        guide={selectedGuide}
        onClose={() => setSelectedGuide(null)}
      />
    </div>
  );
};
