import React from 'react';
import { Barbell, Trophy, Flame, PersonSimpleRun } from '@phosphor-icons/react';
import { WorkoutLog, CardioLog, FatBurnerLog } from '../../types';
import { PersonalRecordItem } from '../../hooks/useBugarData';
import { EmptyState } from '../../components/ui/EmptyState';
import { ProgressRow } from '../../components/ui/ProgressRow';

interface WorkoutHistorySectionProps {
  workoutLogs: WorkoutLog[];
  cardioLogs: CardioLog[];
  fatBurnerLogs: FatBurnerLog[];
  personalRecords: PersonalRecordItem[];
  onStartQuickWorkout: () => void;
}

const CARDIO_LABELS: Record<string, string> = {
  running: 'Lari',
  walking: 'Jalan Cepat',
  cycling: 'Bersepeda',
  swimming: 'Berenang',
};

export const WorkoutHistorySection: React.FC<WorkoutHistorySectionProps> = ({
  workoutLogs,
  cardioLogs,
  fatBurnerLogs,
  personalRecords,
  onStartQuickWorkout,
}) => {
  const isEmpty =
    workoutLogs.length === 0 && cardioLogs.length === 0 && fatBurnerLogs.length === 0;

  if (isEmpty) {
    return (
      <EmptyState
        icon={<Barbell size={28} weight="bold" aria-hidden="true" />}
        title="Belum Ada Riwayat Latihan"
        description="Pilih jenis olahraga di tab Mulai Latihan untuk mengikuti sesi terpandu dari pemanasan hingga pendinginan."
        actionLabel="Mulai Latihan Sekarang"
        onAction={onStartQuickWorkout}
      />
    );
  }

  return (
    <div className="space-y-5">
      {personalRecords.length > 0 && (
        <section className="card-surface rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-2">
            <Trophy size={18} weight="fill" className="text-warning" aria-hidden="true" />
            <h3 className="text-base font-extrabold text-ink">Rekor Angkatan Terbaik</h3>
          </div>
          <div className="divide-y divide-line">
            {personalRecords.slice(0, 6).map((pr) => (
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

      <section className="card-surface rounded-2xl p-4 sm:p-5">
        <h3 className="text-base font-extrabold text-ink mb-2">Semua Catatan Latihan</h3>
        <div className="divide-y divide-line">
          {fatBurnerLogs.map((fb) => (
            <ProgressRow
              key={fb.id}
              icon={<Flame size={18} weight="bold" className="text-brand-text" aria-hidden="true" />}
              title={fb.program_name}
              subtitle={`${fb.date} · ${Math.max(1, Math.round(fb.duration_seconds / 60))} menit`}
              rightPrimary={`+${Math.round(fb.calories_burned)} kkal`}
            />
          ))}

          {workoutLogs.map((w) => (
            <ProgressRow
              key={w.id}
              icon={<Barbell size={18} weight="bold" className="text-secondary" aria-hidden="true" />}
              title={w.routine_name}
              subtitle={`${w.date} · ${w.duration_minutes} menit · ${w.exercises.length} gerakan`}
              rightPrimary={`${Math.round(w.total_volume_kg)} kg`}
              rightSecondary={w.is_pr ? 'Rekor Baru' : undefined}
            />
          ))}

          {cardioLogs.map((c) => (
            <ProgressRow
              key={c.id}
              icon={<PersonSimpleRun size={18} weight="bold" className="text-tertiary" aria-hidden="true" />}
              title={`Kardio ${CARDIO_LABELS[c.activity_type] || c.activity_type}`}
              subtitle={`${c.date} · ${c.distance_km} km · ${c.duration_minutes} menit`}
              rightPrimary={`+${Math.round(c.calories_burned)} kkal`}
              rightSecondary={`Pace ${c.pace_min_km}`}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
