import React, { useState, useEffect } from 'react';
import {
  Barbell,
  Play,
  Plus,
  Check,
  Timer,
  HandTap,
  Trash,
  PersonSimpleRun,
  Bicycle,
  Waves,
  Footprints,
  ArrowsClockwise,
} from '@phosphor-icons/react';
import {
  UserProfile,
  WorkoutLog,
  CardioLog,
  CustomRoutine,
} from '../../types';
import { EXERCISE_GUIDES, ExerciseGuide } from '../../data/exerciseGuides';
import { audioSynth } from '../../services/audioSynth';
import { getLocalDateStr } from '../../hooks/useBugarData';
import { NewRoutineSheet } from './NewRoutineSheet';

interface GymCardioSectionProps {
  profile: UserProfile;
  workoutLogs: WorkoutLog[];
  customRoutines: CustomRoutine[];
  onSaveWorkoutLog: (log: WorkoutLog) => void;
  onSaveCardioLog: (log: CardioLog) => void;
  onSaveCustomRoutine: (routine: CustomRoutine) => void;
  onDeleteCustomRoutine: (id: string) => void;
  onOpenGuide: (guide: ExerciseGuide) => void;
}

interface BuiltinTemplate {
  name: string;
  focus: string;
  exercises: string[];
}

const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  {
    name: 'Latihan Dorong (Dada, Bahu, Trisep)',
    focus: 'Otot tubuh atas bagian depan',
    exercises: ['Barbell Bench Press', 'Incline Dumbbell Press', 'Shoulder Press', 'Triceps Pushdown'],
  },
  {
    name: 'Latihan Tarik (Punggung, Bisep)',
    focus: 'Kekuatan punggung dan lengan',
    exercises: ['Lat Pulldown / Pull-Up', 'Bent Over Row', 'Face Pull', 'Biceps Curl'],
  },
  {
    name: 'Latihan Kaki (Paha & Bokong)',
    focus: 'Kekuatan tubuh bagian bawah',
    exercises: ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Calf Raise'],
  },
  {
    name: 'Seluruh Tubuh (Pemula 3x/Minggu)',
    focus: 'Gerakan dasar seimbang',
    exercises: ['Squat', 'Push-Up', 'Row / Tarik Punggung', 'Plank'],
  },
  {
    name: 'Tubuh Atas Lengkap',
    focus: 'Kombinasi dorong dan tarik',
    exercises: ['Incline Press', 'Chest Supported Row', 'Dumbbell Shoulder Press', 'Hammer Curl'],
  },
];

function findMatchingGuide(exerciseName: string): ExerciseGuide {
  const n = exerciseName.toLowerCase();
  const exact = EXERCISE_GUIDES.find(
    (g) => n.includes(g.id) || n.includes(g.name.toLowerCase())
  );
  if (exact) return exact;
  if (n.includes('press') || n.includes('push') || n.includes('dada')) return EXERCISE_GUIDES[0];
  if (n.includes('pull') || n.includes('row') || n.includes('lat')) return EXERCISE_GUIDES[1];
  if (n.includes('squat') || n.includes('leg') || n.includes('paha')) return EXERCISE_GUIDES[2];
  if (n.includes('plank') || n.includes('core')) return EXERCISE_GUIDES[3];
  if (n.includes('lunge')) return EXERCISE_GUIDES[4];
  if (n.includes('curl') || n.includes('bicep')) return EXERCISE_GUIDES[5];
  return EXERCISE_GUIDES[0];
}

export const GymCardioSection: React.FC<GymCardioSectionProps> = ({
  profile,
  workoutLogs,
  customRoutines,
  onSaveWorkoutLog,
  onSaveCardioLog,
  onSaveCustomRoutine,
  onDeleteCustomRoutine,
  onOpenGuide,
}) => {
  const [subMode, setSubMode] = useState<'weights' | 'cardio'>('weights');
  const [newRoutineOpen, setNewRoutineOpen] = useState(false);

  // Active weight session state
  const [activeRoutineName, setActiveRoutineName] = useState<string | null>(null);
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);
  const [activeExercises, setActiveExercises] = useState<
    {
      name: string;
      sets: { set_number: number; weight_kg: number; reps: number; completed: boolean; is_pr?: boolean }[];
    }[]
  >([]);
  const [progressionMode, setProgressionMode] = useState<'timer' | 'manual' | 'clicker'>('timer');
  const [initialRest, setInitialRest] = useState(90);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [repClicks, setRepClicks] = useState(0);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  // Cardio state
  const [cardioType, setCardioType] = useState<'running' | 'walking' | 'cycling' | 'swimming'>('running');
  const [cardioDist, setCardioDist] = useState('3.0');
  const [cardioDur, setCardioDur] = useState('25');

  useEffect(() => {
    if (restRemaining === null || restRemaining <= 0) return;
    const id = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev === null || prev <= 1) {
          audioSynth.playRestFinished();
          return null;
        }
        if (prev <= 4) {
          audioSynth.playCountdownTick();
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restRemaining]);

  const startRoutine = (name: string, exercises: string[]) => {
    setActiveRoutineName(name);
    setSessionStartMs(Date.now());
    setRestRemaining(null);
    setRepClicks(0);
    setActiveExercises(
      exercises.map((exName) => ({
        name: exName,
        sets: [
          { set_number: 1, weight_kg: 20, reps: 10, completed: false },
          { set_number: 2, weight_kg: 20, reps: 10, completed: false },
          { set_number: 3, weight_kg: 20, reps: 10, completed: false },
        ],
      }))
    );
  };

  const toggleSet = (exIdx: number, setIdx: number) => {
    setActiveExercises((prev) => {
      const copy = prev.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({ ...s })),
      }));
      const target = copy[exIdx].sets[setIdx];
      const nextDone = !target.completed;
      target.completed = nextDone;

      if (nextDone) {
        let maxPast = 0;
        for (const log of workoutLogs) {
          for (const ex of log.exercises) {
            if (ex.name.toLowerCase() === copy[exIdx].name.toLowerCase()) {
              for (const s of ex.sets) {
                const vol = s.weight_kg * s.reps;
                if (vol > maxPast) maxPast = vol;
              }
            }
          }
        }
        if (target.weight_kg * target.reps > maxPast && maxPast > 0) {
          target.is_pr = true;
        }
        setRepClicks(0);
        if (progressionMode === 'manual') {
          setRestRemaining(null);
        } else {
          setRestRemaining(initialRest);
        }
      }
      return copy;
    });
  };

  const getNextUncompleted = () => {
    for (let exIdx = 0; exIdx < activeExercises.length; exIdx++) {
      for (let setIdx = 0; setIdx < activeExercises[exIdx].sets.length; setIdx++) {
        if (!activeExercises[exIdx].sets[setIdx].completed) {
          return {
            exIdx,
            setIdx,
            exerciseName: activeExercises[exIdx].name,
            set: activeExercises[exIdx].sets[setIdx],
          };
        }
      }
    }
    return null;
  };

  const handleFinishSession = () => {
    if (!activeRoutineName || !sessionStartMs) return;
    const durationMins = Math.max(1, Math.round((Date.now() - sessionStartMs) / 60000));
    let totalVol = 0;
    let hasPr = false;
    for (const ex of activeExercises) {
      for (const s of ex.sets) {
        if (s.completed) {
          totalVol += s.weight_kg * s.reps;
          if (s.is_pr) hasPr = true;
        }
      }
    }

    onSaveWorkoutLog({
      id: `wo-${Date.now()}`,
      user_id: profile.id,
      date: getLocalDateStr(),
      routine_name: activeRoutineName,
      exercises: activeExercises.map((ex) => ({
        name: ex.name,
        sets: ex.sets.map((s) => ({
          set_number: s.set_number,
          weight_kg: s.weight_kg,
          reps: s.reps,
          completed: s.completed,
        })),
      })),
      duration_minutes: durationMins,
      total_volume_kg: totalVol,
      is_pr: hasPr,
      updated_at: Date.now(),
    });

    audioSynth.playVictoryFanfare();
    setActiveRoutineName(null);
    setSessionStartMs(null);
    setRestRemaining(null);
    setSavedFeedback(`Sesi "${activeRoutineName}" berhasil disimpan ke riwayat.`);
    setTimeout(() => setSavedFeedback(null), 4000);
  };

  const handleSaveCardio = (e: React.FormEvent) => {
    e.preventDefault();
    const dist = Math.max(0, parseFloat(cardioDist) || 0);
    const dur = Math.max(1, parseFloat(cardioDur) || 1);
    const pace = dist > 0 ? dur / dist : 0;
    const speed = dur > 0 ? dist / (dur / 60) : 0;
    const met =
      cardioType === 'running'
        ? 9.8
        : cardioType === 'cycling'
        ? 7.5
        : cardioType === 'swimming'
        ? 8.0
        : 4.0;
    const calories = Math.round(((met * 3.5 * profile.weight_kg) / 200) * dur);

    onSaveCardioLog({
      id: `cardio-${Date.now()}`,
      user_id: profile.id,
      date: getLocalDateStr(),
      activity_type: cardioType,
      distance_km: dist,
      duration_minutes: dur,
      pace_min_km: Math.round(pace * 10) / 10,
      avg_speed_kmh: Math.round(speed * 10) / 10,
      calories_burned: calories,
      updated_at: Date.now(),
    });

    audioSynth.playVictoryFanfare();
    setSavedFeedback(`Catatan kardio ${dist} km (${calories} kkal) berhasil disimpan.`);
    setTimeout(() => setSavedFeedback(null), 4000);
  };

  const nextUncompleted = getNextUncompleted();

  return (
    <div className="space-y-4">
      {savedFeedback && (
        <div className="p-3.5 rounded-xl bg-success-soft text-success text-sm font-bold" role="status">
          {savedFeedback}
        </div>
      )}

      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-surface-2 p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubMode('weights')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              subMode === 'weights' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Barbell size={15} weight="bold" aria-hidden="true" />
            Latihan Beban & Rutinitas
          </button>
          <button
            type="button"
            onClick={() => setSubMode('cardio')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              subMode === 'cardio' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <PersonSimpleRun size={15} weight="bold" aria-hidden="true" />
            Lari, Jalan & Sepeda
          </button>
        </div>

        {subMode === 'weights' && !activeRoutineName && (
          <button
            type="button"
            onClick={() => setNewRoutineOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus size={15} weight="bold" aria-hidden="true" />
            Buat Rutinitas Sendiri
          </button>
        )}
      </div>

      {/* WEIGHTS / ROUTINES */}
      {subMode === 'weights' && !activeRoutineName && (
        <div className="space-y-5">
          {customRoutines.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-ink">Rutinitas Buatan Anda</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {customRoutines.map((r) => (
                  <div key={r.id} className="card-surface rounded-2xl p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-brand-text">Rutinitas Kustom</span>
                          <h4 className="text-base font-extrabold text-ink mt-0.5">{r.name}</h4>
                          <p className="text-xs text-ink-2">{r.focus}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomRoutine(r.id)}
                          aria-label={`Hapus rutinitas ${r.name}`}
                          className="w-10 h-10 rounded-xl text-ink-2 hover:text-danger hover:bg-danger-soft flex items-center justify-center shrink-0"
                        >
                          <Trash size={16} aria-hidden="true" />
                        </button>
                      </div>

                      <ul className="mt-3 space-y-1 text-xs text-ink-2">
                        {r.exercises.map((ex, i) => (
                          <li key={i}>• {ex}</li>
                        ))}
                      </ul>
                      {r.notes && (
                        <p className="mt-2 text-xs text-ink-2 italic">Catatan: {r.notes}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => startRoutine(r.name, r.exercises)}
                      className="w-full min-h-[44px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-1.5"
                    >
                      <Play size={15} weight="fill" aria-hidden="true" />
                      Mulai Rutinitas Ini
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-ink">Template Siap Pakai</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {BUILTIN_TEMPLATES.map((tpl) => (
                <div key={tpl.name} className="card-surface rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-base font-extrabold text-ink">{tpl.name}</h4>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-surface-2 text-ink-2 shrink-0">
                        {tpl.exercises.length} gerakan
                      </span>
                    </div>
                    <p className="text-xs text-ink-2 mt-1">{tpl.focus}</p>
                    <ul className="mt-3 space-y-1 text-xs text-ink-2">
                      {tpl.exercises.map((ex, i) => (
                        <li key={i}>• {ex}</li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => startRoutine(tpl.name, tpl.exercises)}
                    className="w-full min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play size={15} weight="fill" aria-hidden="true" />
                    Mulai Sesi Ini
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE WORKOUT SESSION */}
      {subMode === 'weights' && activeRoutineName && (
        <div className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
            <div>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary-soft text-brand-on-soft">
                Sedang Berlangsung
              </span>
              <h3 className="text-lg font-extrabold text-ink mt-1.5">{activeRoutineName}</h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveRoutineName(null);
                  setRestRemaining(null);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleFinishSession}
                className="min-h-[44px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Check size={16} weight="bold" aria-hidden="true" />
                Selesaikan Latihan
              </button>
            </div>
          </div>

          {/* Progression Mode */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-surface-2 p-1 gap-1 text-xs">
              {[
                { id: 'timer', label: 'Jeda Otomatis', Icon: Timer },
                { id: 'manual', label: 'Langsung Lanjut', Icon: ArrowsClockwise },
                { id: 'clicker', label: 'Ketuk Rep', Icon: HandTap },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setProgressionMode(id as 'timer' | 'manual' | 'clicker');
                    setRepClicks(0);
                  }}
                  className={`min-h-[38px] px-2.5 rounded-lg font-bold inline-flex items-center gap-1 transition-colors ${
                    progressionMode === id ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  <Icon size={14} weight="bold" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {progressionMode === 'timer' && (
              <div className="flex items-center gap-1 text-xs">
                <span className="text-ink-2 font-semibold mr-1">Jeda:</span>
                {[45, 60, 90, 120].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setInitialRest(s)}
                    className={`min-h-[36px] px-2.5 rounded-lg font-bold tabular-nums ${
                      initialRest === s
                        ? 'bg-primary-soft text-brand-on-soft'
                        : 'bg-surface-2 text-ink-2 hover:text-ink'
                    }`}
                  >
                    {s}d
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Active Rest Timer Banner */}
          {restRemaining !== null && restRemaining > 0 && (
            <div className="p-4 rounded-xl bg-secondary-soft border border-secondary/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-secondary">Waktu Istirahat Antar Set</p>
                <p className="text-2xl font-extrabold text-ink tabular-nums">
                  {Math.floor(restRemaining / 60)}:{String(restRemaining % 60).padStart(2, '0')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRestRemaining((r) => (r || 0) + 30)}
                  className="min-h-[40px] px-3 rounded-xl bg-surface text-ink font-bold text-xs"
                >
                  +30 detik
                </button>
                <button
                  type="button"
                  onClick={() => setRestRemaining(null)}
                  className="min-h-[40px] px-3 rounded-xl bg-secondary text-white font-bold text-xs"
                >
                  Lewati
                </button>
              </div>
            </div>
          )}

          {/* Rep Clicker Mode Card */}
          {progressionMode === 'clicker' && !restRemaining && nextUncompleted && (
            <div className="p-4 rounded-xl bg-primary-soft border border-brand/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-brand-on-soft">Penghitung Repetisi Aktif</p>
                <p className="text-base font-extrabold text-ink mt-0.5">
                  {nextUncompleted.exerciseName} · Set {nextUncompleted.set.set_number}
                </p>
                <p className="text-xs text-ink-2 tabular-nums">
                  Beban {nextUncompleted.set.weight_kg} kg · Target {nextUncompleted.set.reps} rep
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = repClicks + 1;
                    setRepClicks(next);
                    audioSynth.playCountdownTick();
                    if (next >= nextUncompleted.set.reps) {
                      toggleSet(nextUncompleted.exIdx, nextUncompleted.setIdx);
                    }
                  }}
                  className="min-h-[46px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center gap-2 tabular-nums"
                >
                  <HandTap size={18} weight="bold" aria-hidden="true" />
                  Ketuk Rep ({repClicks}/{nextUncompleted.set.reps})
                </button>
                <button
                  type="button"
                  onClick={() => toggleSet(nextUncompleted.exIdx, nextUncompleted.setIdx)}
                  className="min-h-[46px] px-3 rounded-xl bg-surface text-ink font-bold text-xs"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}

          {/* Exercise Set Logger */}
          <div className="space-y-4">
            {activeExercises.map((ex, exIdx) => (
              <div key={exIdx} className="rounded-xl bg-surface-2 p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-sm font-extrabold text-ink">{ex.name}</h4>
                  <button
                    type="button"
                    onClick={() => onOpenGuide(findMatchingGuide(ex.name))}
                    className="min-h-[38px] px-3 rounded-lg bg-surface hover:bg-surface-3 text-brand-text font-bold text-xs inline-flex items-center gap-1"
                  >
                    <Play size={13} weight="fill" aria-hidden="true" />
                    Lihat Video
                  </button>
                </div>

                <div className="grid grid-cols-12 gap-2 text-[11px] font-bold text-ink-2 pb-1.5 border-b border-line text-center">
                  <span className="col-span-2">Set</span>
                  <span className="col-span-4">Beban (kg)</span>
                  <span className="col-span-4">Repetisi</span>
                  <span className="col-span-2">Cek</span>
                </div>

                <div className="divide-y divide-line">
                  {ex.sets.map((s, setIdx) => (
                    <div key={setIdx} className="grid grid-cols-12 gap-2 py-2 items-center text-center">
                      <span className="col-span-2 text-sm font-bold text-ink-2 tabular-nums">
                        {s.set_number}
                      </span>

                      <div className="col-span-4">
                        <label htmlFor={`w-${exIdx}-${setIdx}`} className="sr-only">
                          Beban kilogram set {s.set_number}
                        </label>
                        <input
                          id={`w-${exIdx}-${setIdx}`}
                          type="number"
                          min="0"
                          step="0.5"
                          value={s.weight_kg}
                          onChange={(e) => {
                            const val = Math.max(0, parseFloat(e.target.value) || 0);
                            setActiveExercises((prev) =>
                              prev.map((item, ei) =>
                                ei !== exIdx
                                  ? item
                                  : {
                                      ...item,
                                      sets: item.sets.map((st, si) =>
                                        si === setIdx ? { ...st, weight_kg: val } : st
                                      ),
                                    }
                              )
                            );
                          }}
                          className="w-full min-h-[42px] text-center rounded-xl bg-surface border border-line text-sm font-bold text-ink tabular-nums"
                        />
                      </div>

                      <div className="col-span-4">
                        <label htmlFor={`r-${exIdx}-${setIdx}`} className="sr-only">
                          Jumlah repetisi set {s.set_number}
                        </label>
                        <input
                          id={`r-${exIdx}-${setIdx}`}
                          type="number"
                          min="1"
                          value={s.reps}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                            setActiveExercises((prev) =>
                              prev.map((item, ei) =>
                                ei !== exIdx
                                  ? item
                                  : {
                                      ...item,
                                      sets: item.sets.map((st, si) =>
                                        si === setIdx ? { ...st, reps: val } : st
                                      ),
                                    }
                              )
                            );
                          }}
                          className="w-full min-h-[42px] text-center rounded-xl bg-surface border border-line text-sm font-bold text-ink tabular-nums"
                        />
                      </div>

                      <div className="col-span-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => toggleSet(exIdx, setIdx)}
                          aria-label={s.completed ? `Batalkan set ${s.set_number}` : `Tandai selesai set ${s.set_number}`}
                          className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${
                            s.completed
                              ? 'bg-success text-white'
                              : 'bg-surface border border-line text-ink-2 hover:text-ink'
                          }`}
                        >
                          <Check size={18} weight="bold" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveExercises((prev) =>
                      prev.map((item, ei) => {
                        if (ei !== exIdx) return item;
                        const last = item.sets[item.sets.length - 1];
                        return {
                          ...item,
                          sets: [
                            ...item.sets,
                            {
                              set_number: item.sets.length + 1,
                              weight_kg: last ? last.weight_kg : 20,
                              reps: last ? last.reps : 10,
                              completed: false,
                            },
                          ],
                        };
                      })
                    );
                  }}
                  className="mt-2 min-h-[40px] px-3 rounded-lg text-xs font-bold text-brand-text hover:bg-primary-soft inline-flex items-center gap-1"
                >
                  <Plus size={14} weight="bold" aria-hidden="true" />
                  Tambah Set
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CARDIO TAB */}
      {subMode === 'cardio' && (
        <form onSubmit={handleSaveCardio} className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-ink">Catat Aktivitas Kardio</h3>
            <p className="text-xs text-ink-2 mt-0.5">
              Hitung kecepatan, pace per km, dan perkiraan kalori terbakar secara otomatis.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'running', label: 'Lari', Icon: PersonSimpleRun },
              { id: 'walking', label: 'Jalan Cepat', Icon: Footprints },
              { id: 'cycling', label: 'Bersepeda', Icon: Bicycle },
              { id: 'swimming', label: 'Berenang', Icon: Waves },
            ].map(({ id, label, Icon }) => {
              const selected = cardioType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCardioType(id as typeof cardioType)}
                  className={`min-h-[54px] p-3 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                    selected
                      ? 'bg-primary-soft border-brand text-brand-on-soft font-bold'
                      : 'bg-surface-2 border-line text-ink-2 hover:text-ink font-semibold'
                  }`}
                >
                  <Icon size={20} weight="bold" aria-hidden="true" />
                  <span className="text-xs">{label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cardio-dist" className="block text-xs font-bold text-ink mb-1">
                Jarak Tempuh (km)
              </label>
              <input
                id="cardio-dist"
                type="number"
                step="0.1"
                min="0"
                required
                value={cardioDist}
                onChange={(e) => setCardioDist(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm font-bold text-ink tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cardio-dur" className="block text-xs font-bold text-ink mb-1">
                Durasi (menit)
              </label>
              <input
                id="cardio-dur"
                type="number"
                step="1"
                min="1"
                required
                value={cardioDur}
                onChange={(e) => setCardioDur(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm font-bold text-ink tabular-nums"
              />
            </div>
          </div>

          {parseFloat(cardioDist) > 0 && parseFloat(cardioDur) > 0 && (
            <div className="grid grid-cols-3 gap-2 p-3.5 rounded-xl bg-surface-2 text-center">
              <div>
                <p className="text-xs text-ink-2">Pace</p>
                <p className="text-sm font-extrabold text-ink tabular-nums">
                  {(parseFloat(cardioDur) / parseFloat(cardioDist)).toFixed(1)} mnt/km
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-2">Kecepatan</p>
                <p className="text-sm font-extrabold text-secondary tabular-nums">
                  {(parseFloat(cardioDist) / (parseFloat(cardioDur) / 60)).toFixed(1)} km/j
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-2">Perkiraan</p>
                <p className="text-sm font-extrabold text-brand-text tabular-nums">
                  ~{Math.round(parseFloat(cardioDur) * 9)} kkal
                </p>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-1.5"
          >
            <Check size={16} weight="bold" aria-hidden="true" />
            Simpan Aktivitas Kardio
          </button>
        </form>
      )}

      <NewRoutineSheet
        isOpen={newRoutineOpen}
        onClose={() => setNewRoutineOpen(false)}
        onSave={onSaveCustomRoutine}
      />
    </div>
  );
};
