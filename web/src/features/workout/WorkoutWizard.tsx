import React, { useMemo, useState } from 'react';
import {
  PersonSimpleRun,
  SneakerMove,
  SwimmingPool,
  Bicycle,
  Barbell,
  House,
  Flame,
  FlowerLotus,
  Lightning,
  SoccerBall,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Warning,
  ClockCounterClockwise,
  Plus,
  Trash,
  Play,
} from '@phosphor-icons/react';
import { CustomRoutine } from '../../types';
import {
  GUIDED_SPORTS,
  SportCategory,
  GuidedSubMode,
  GuidedLevelPlan,
  SportId,
  LastGuidedSelection,
  resolveGuidedWorkout,
} from '../../data/guidedWorkouts';
import { ActiveGuidedSession } from './GuidedSessionPlayer';
import { NewRoutineSheet } from './NewRoutineSheet';

interface WorkoutWizardProps {
  customRoutines: CustomRoutine[];
  onSaveCustomRoutine: (routine: CustomRoutine) => void;
  onDeleteCustomRoutine: (id: string) => void;
  onLaunchSession: (session: ActiveGuidedSession) => void;
}

const SPORT_ICONS: Record<SportId, React.ElementType> = {
  running: PersonSimpleRun,
  walking: SneakerMove,
  swimming: SwimmingPool,
  cycling: Bicycle,
  gym: Barbell,
  bodyweight: House,
  hiit: Flame,
  yoga: FlowerLotus,
  jumprope: Lightning,
  sports: SoccerBall,
};

export const WorkoutWizard: React.FC<WorkoutWizardProps> = ({
  customRoutines,
  onSaveCustomRoutine,
  onDeleteCustomRoutine,
  onLaunchSession,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [navDir, setNavDir] = useState<'forward' | 'back'>('forward');
  const [selectedSport, setSelectedSport] = useState<SportCategory | null>(null);
  const [selectedMode, setSelectedMode] = useState<GuidedSubMode | null>(null);
  const [newRoutineOpen, setNewRoutineOpen] = useState(false);

  const lastSelection: LastGuidedSelection | null = useMemo(() => {
    try {
      const raw = localStorage.getItem('bugar_last_guided_workout');
      return raw ? (JSON.parse(raw) as LastGuidedSelection) : null;
    } catch {
      return null;
    }
  }, []);

  const goStep = (next: 1 | 2 | 3, dir: 'forward' | 'back') => {
    setNavDir(dir);
    setStep(next);
  };

  const handleSelectSport = (sport: SportCategory) => {
    setSelectedSport(sport);
    setSelectedMode(null);
    goStep(2, 'forward');
  };

  const handleSelectMode = (mode: GuidedSubMode) => {
    setSelectedMode(mode);
    goStep(3, 'forward');
  };

  const handleStartLevel = (level: GuidedLevelPlan) => {
    if (!selectedSport || !selectedMode) return;
    onLaunchSession({ sport: selectedSport, mode: selectedMode, level });
  };

  const handleStartCustomRoutine = (routine: CustomRoutine) => {
    if (!selectedSport || !selectedMode) return;
    onLaunchSession({
      sport: selectedSport,
      mode: selectedMode,
      level: selectedMode.levels[0],
      customRoutine: routine,
    });
  };

  const stepAnimClass = navDir === 'back' ? 'animate-step-back' : 'animate-step-in';

  return (
    <div className="space-y-4">
      {/* 4-Step Breadcrumb Bar */}
      <div className="card-surface rounded-2xl p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 text-[11px] sm:text-xs font-bold">
          {[
            { num: 1, label: '1. Olahraga' },
            { num: 2, label: '2. Tujuan' },
            { num: 3, label: '3. Tingkatan' },
            { num: 4, label: '4. Sesi' },
          ].map((item, idx) => {
            const active = step === item.num;
            const passed = step > item.num;
            return (
              <React.Fragment key={item.num}>
                <span
                  className={`px-2 py-1 rounded-lg whitespace-nowrap ${
                    active
                      ? 'bg-primary-soft text-brand-on-soft'
                      : passed
                      ? 'bg-success-soft text-success'
                      : 'text-ink-2'
                  }`}
                >
                  {item.label}
                </span>
                {idx < 3 && <CaretRight size={11} className="text-ink-3 shrink-0" aria-hidden="true" />}
              </React.Fragment>
            );
          })}
        </div>

        {step > 1 && (
          <button
            type="button"
            onClick={() => goStep((step - 1) as 1 | 2, 'back')}
            className="min-h-[44px] px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center gap-1 shrink-0 btn-press ml-auto"
          >
            <CaretLeft size={14} weight="bold" aria-hidden="true" />
            Kembali
          </button>
        )}
      </div>

      {/* STEP 1: Choose Sport Category */}
      {step === 1 && (
        <div key="step-1" className={`space-y-4 ${stepAnimClass}`}>
          {lastSelection && (
            <button
              type="button"
              onClick={() => {
                const resolved = resolveGuidedWorkout(
                  lastSelection.sportId,
                  lastSelection.modeId,
                  lastSelection.levelId
                );
                if (resolved) onLaunchSession(resolved);
              }}
              className="w-full p-4 rounded-2xl bg-primary-soft border border-brand/30 flex items-center justify-between gap-3 text-left card-interactive btn-press"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center shrink-0">
                  <ClockCounterClockwise size={20} weight="bold" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-brand-on-soft uppercase tracking-wide">
                    Ulangi Latihan Terakhir
                  </p>
                  <p className="text-sm font-extrabold text-ink truncate">
                    {lastSelection.title} ({lastSelection.levelId})
                  </p>
                </div>
              </div>
              <span className="min-h-[36px] px-3 rounded-xl bg-brand text-white text-xs font-bold inline-flex items-center gap-1 shrink-0">
                <Play size={13} weight="fill" aria-hidden="true" />
                Mulai
              </span>
            </button>
          )}

          <div>
            <h3 className="text-base font-extrabold text-ink">Pilih Jenis Olahraga Anda</h3>
            <p className="text-xs text-ink-2 mt-0.5">
              Setiap olahraga memiliki pilihan tujuan, tingkat kesulitan, dan panduan pemanasan sampai pendinginan tersendiri.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {GUIDED_SPORTS.map((sport, idx) => {
              const Icon = SPORT_ICONS[sport.id] || Barbell;
              return (
                <button
                  key={sport.id}
                  type="button"
                  onClick={() => handleSelectSport(sport)}
                  style={{ '--stagger-i': idx } as React.CSSProperties}
                  className="stagger-item card-surface card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3 min-h-[126px] hover:border-brand/50"
                >
                  <div className="w-11 h-11 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
                    <Icon size={22} weight="bold" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-ink leading-snug">{sport.title}</p>
                    <p className="text-xs text-ink-2 mt-0.5 line-clamp-2 leading-relaxed">
                      {sport.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 2: Choose Sub-Mode for Selected Sport */}
      {step === 2 && selectedSport && (
        <div key="step-2" className={`space-y-4 ${stepAnimClass}`}>
          <div>
            <span className="text-xs font-bold text-brand-text uppercase tracking-wide">
              {selectedSport.title}
            </span>
            <h3 className="text-lg font-extrabold text-ink mt-0.5">
              Mau fokus ke tujuan yang mana?
            </h3>
            <p className="text-xs text-ink-2">
              Pilih pemulihan (Rest), kardio daya tahan, atau menaikkan tingkatan sesuai kondisi tubuh hari ini.
            </p>
          </div>

          <div className="space-y-3">
            {selectedSport.subModes.map((mode, idx) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectMode(mode)}
                style={{ '--stagger-i': idx } as React.CSSProperties}
                className="stagger-item w-full card-surface card-interactive rounded-2xl p-4 text-left flex items-center justify-between gap-3 hover:border-brand/50"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        mode.isRestMode
                          ? 'bg-secondary-soft text-secondary'
                          : mode.isCustomRoutinePicker
                          ? 'bg-tertiary-soft text-tertiary'
                          : 'bg-primary-soft text-brand-on-soft'
                      }`}
                    >
                      {mode.tag}
                    </span>
                    <span className="text-xs text-ink-2">
                      {mode.isCustomRoutinePicker ? `${customRoutines.length} jadwal tersimpan` : '3 tingkatan'}
                    </span>
                  </div>
                  <p className="text-base font-extrabold text-ink mt-1.5">{mode.title}</p>
                  <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">{mode.description}</p>
                </div>
                <CaretRight size={18} weight="bold" className="text-ink-2 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* STEP 3: Choose Difficulty Level (Easy / Medium / Extreme with Pros & Side Effects) OR Custom Routines */}
      {step === 3 && selectedSport && selectedMode && (
        <div key="step-3" className={`space-y-4 ${stepAnimClass}`}>
          <div>
            <span className="text-xs font-bold text-brand-text uppercase tracking-wide">
              {selectedSport.title} · {selectedMode.title}
            </span>
            <h3 className="text-lg font-extrabold text-ink mt-0.5">
              {selectedMode.isCustomRoutinePicker
                ? 'Pilih atau Buat Rutinitas Gym Anda'
                : 'Pilih Tingkatan (Pahami Kelebihan & Efek Samping)'}
            </h3>
          </div>

          {selectedMode.isCustomRoutinePicker ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setNewRoutineOpen(true)}
                className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 btn-press"
              >
                <Plus size={16} weight="bold" aria-hidden="true" />
                Buat Rutinitas Kustom Baru
              </button>

              {customRoutines.length === 0 ? (
                <div className="card-surface rounded-2xl p-6 text-center space-y-2">
                  <p className="text-sm font-bold text-ink">Belum Ada Rutinitas Kustom</p>
                  <p className="text-xs text-ink-2">
                    Ketuk tombol di atas untuk menyusun jadwal angkatan Anda sendiri. Saat dijalankan, BUGAR tetap memandu pemanasan hingga pendinginan.
                  </p>
                </div>
              ) : (
                customRoutines.map((routine, idx) => (
                  <div
                    key={routine.id}
                    style={{ '--stagger-i': idx } as React.CSSProperties}
                    className="stagger-item card-surface rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-extrabold text-ink">{routine.name}</h4>
                        <p className="text-xs text-ink-2">
                          Fokus: {routine.focus} · {routine.exercises.length} gerakan
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomRoutine(routine.id)}
                        aria-label={`Hapus rutinitas ${routine.name}`}
                        className="w-10 h-10 rounded-xl text-ink-2 hover:text-danger hover:bg-danger-soft flex items-center justify-center"
                      >
                        <Trash size={16} />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {routine.exercises.map((ex, i) => (
                        <span key={i} className="text-xs px-2.5 py-1 rounded-lg bg-surface-2 text-ink font-semibold">
                          {ex}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartCustomRoutine(routine)}
                      className="w-full min-h-[46px] rounded-xl bg-primary-soft text-brand-on-soft hover:opacity-90 font-bold text-sm inline-flex items-center justify-center gap-1.5 btn-press"
                    >
                      <Play size={15} weight="fill" aria-hidden="true" />
                      Mulai Sesi Terpandu (Pemanasan - Gym - Pendinginan)
                    </button>
                  </div>
                ))
              )}

              <NewRoutineSheet
                isOpen={newRoutineOpen}
                onClose={() => setNewRoutineOpen(false)}
                onSave={onSaveCustomRoutine}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {selectedMode.levels.map((lvl, idx) => {
                const isExtreme = lvl.id === 'extreme';
                const isMedium = lvl.id === 'medium';
                const totalMainSteps = lvl.gymExercises
                  ? `${lvl.gymExercises.length} gerakan gym`
                  : `${lvl.main.length} tahap inti`;

                return (
                  <article
                    key={lvl.id}
                    style={{ '--stagger-i': idx } as React.CSSProperties}
                    className="stagger-item card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                            isExtreme
                              ? 'bg-danger-soft text-danger'
                              : isMedium
                              ? 'bg-primary-soft text-brand-on-soft'
                              : 'bg-success-soft text-success'
                          }`}
                        >
                          {lvl.badge}
                        </span>
                        <span className="text-xs font-bold text-ink-2 tabular-nums">
                          ~{lvl.durationMinutes} mnt · ~{lvl.estCalories} kkal
                        </span>
                      </div>

                      <div>
                        <h4 className="text-lg font-extrabold text-ink">{lvl.label}</h4>
                        <p className="text-xs text-ink-2 mt-1">{lvl.recommendedFor}</p>
                      </div>

                      {/* Kelebihan */}
                      <div className="p-3 rounded-xl bg-success-soft/60 space-y-1.5">
                        <p className="text-xs font-extrabold text-success flex items-center gap-1.5">
                          <CheckCircle size={14} weight="fill" aria-hidden="true" />
                          Kelebihan
                        </p>
                        <ul className="text-xs text-ink space-y-1">
                          {lvl.benefits.map((b, i) => (
                            <li key={i} className="leading-relaxed">
                              • {b}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Efek Samping / Perhatian */}
                      <div className="p-3 rounded-xl bg-warning-soft/70 space-y-1.5">
                        <p className="text-xs font-extrabold text-warning flex items-center gap-1.5">
                          <Warning size={14} weight="fill" aria-hidden="true" />
                          Efek Samping & Perhatian
                        </p>
                        <ul className="text-xs text-ink space-y-1">
                          {lvl.sideEffects.map((s, i) => (
                            <li key={i} className="leading-relaxed">
                              • {s}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <p className="text-[11px] font-semibold text-ink-2">
                        Alur sesi: {lvl.warmup.length} pemanasan, {totalMainSteps}, {lvl.cooldown.length} pendinginan
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartLevel(lvl)}
                      className={`w-full min-h-[46px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-1.5 btn-press ${
                        isExtreme
                          ? 'bg-ink text-surface hover:opacity-90'
                          : 'bg-brand hover:bg-brand-hover text-white'
                      }`}
                    >
                      <Play size={15} weight="fill" aria-hidden="true" />
                      Mulai Sesi Ini
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
