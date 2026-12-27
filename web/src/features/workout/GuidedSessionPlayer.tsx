import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Play,
  Pause,
  SkipForward,
  Check,
  CheckCircle,
  SpeakerHigh,
  SpeakerSlash,
  VideoCamera,
  Timer,
  Plus,
  Moon,
} from '@phosphor-icons/react';
import {
  UserProfile,
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  CustomRoutine,
  ExerciseItem,
} from '../../types';
import {
  SportCategory,
  GuidedSubMode,
  GuidedLevelPlan,
  GuidedStep,
  GymGuidedExercise,
} from '../../data/guidedWorkouts';
import { EXERCISE_GUIDES, ExerciseGuide } from '../../data/exerciseGuides';
import { audioSynth } from '../../services/audioSynth';
import { getLocalDateStr } from '../../hooks/useBugarData';
import { ConfettiBurst } from '../../components/ui/ConfettiBurst';

export interface ActiveGuidedSession {
  sport: SportCategory;
  mode: GuidedSubMode;
  level: GuidedLevelPlan;
  customRoutine?: CustomRoutine;
}

interface GuidedSessionPlayerProps {
  session: ActiveGuidedSession | null;
  profile: UserProfile;
  disableEscape?: boolean;
  onClose: () => void;
  onSaveWorkoutLog: (log: WorkoutLog) => void;
  onSaveCardioLog: (log: CardioLog) => void;
  onSaveFatBurnerLog: (log: FatBurnerLog) => void;
  onMarkRestDay: (dateStr: string, isRest: boolean) => void;
  onOpenGuide: (guide: ExerciseGuide) => void;
}

type SessionPhase = 'warmup' | 'main' | 'cooldown' | 'completed';

interface GymExerciseRowState {
  name: string;
  guideId?: string;
  tip?: string;
  sets: { weight: number; reps: number; completed: boolean }[];
  restSeconds: number;
}

function findMatchingGuide(name: string, guideId?: string): ExerciseGuide | undefined {
  if (guideId) {
    const exact = EXERCISE_GUIDES.find((g) => g.id === guideId);
    if (exact) return exact;
  }
  const lower = name.toLowerCase();
  if (lower.includes('push')) return EXERCISE_GUIDES.find((g) => g.id === 'push-up');
  if (lower.includes('pull') || lower.includes('pulldown')) return EXERCISE_GUIDES.find((g) => g.id === 'pull-up');
  if (lower.includes('squat')) return EXERCISE_GUIDES.find((g) => g.id === 'bodyweight-squat');
  if (lower.includes('plank')) return EXERCISE_GUIDES.find((g) => g.id === 'plank');
  if (lower.includes('lunge')) return EXERCISE_GUIDES.find((g) => g.id === 'walking-lunge');
  if (lower.includes('curl')) return EXERCISE_GUIDES.find((g) => g.id === 'dumbbell-curl');
  if (lower.includes('lari') || lower.includes('run')) return EXERCISE_GUIDES.find((g) => g.id === 'running-form');
  if (lower.includes('sepeda') || lower.includes('cycle')) return EXERCISE_GUIDES.find((g) => g.id === 'cycling-efficiency');
  if (lower.includes('renang') || lower.includes('swim')) return EXERCISE_GUIDES.find((g) => g.id === 'freestyle-swimming');
  if (
    lower.includes('pemanasan') ||
    lower.includes('mobilitas') ||
    lower.includes('putar sendi') ||
    lower.includes('arm circle') ||
    lower.includes('marching')
  ) {
    return EXERCISE_GUIDES.find((g) => g.id === 'dynamic-warmup');
  }
  if (
    lower.includes('aerobik') ||
    lower.includes('step-touch') ||
    lower.includes('step jack') ||
    lower.includes('jumping jack')
  ) {
    return EXERCISE_GUIDES.find((g) => g.id === 'aerobic-gymnastics');
  }
  return undefined;
}

export const GuidedSessionPlayer: React.FC<GuidedSessionPlayerProps> = ({
  session,
  profile,
  disableEscape = false,
  onClose,
  onSaveWorkoutLog,
  onSaveCardioLog,
  onSaveFatBurnerLog,
  onMarkRestDay,
  onOpenGuide,
}) => {
  const [phase, setPhase] = useState<SessionPhase>('warmup');
  const [stepIdx, setStepIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [isRunning, setIsRunning] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [totalElapsedSec, setTotalElapsedSec] = useState(0);

  // Gym tracking state
  const [gymRows, setGymRows] = useState<GymExerciseRowState[]>([]);
  const [restCountdown, setRestCountdown] = useState<number>(0);

  // Completion options
  const [distanceInput, setDistanceInput] = useState('3.0');
  const [markRestChecked, setMarkRestChecked] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  const lastTickRef = useRef<number>(-1);
  const advanceRef = useRef<() => void>(() => {});
  const hasCurrentStepRef = useRef<boolean>(false);
  const restCountdownRef = useRef<number>(0);

  const isGymMode = Boolean(
    session &&
      (session.mode.isCustomRoutinePicker ||
        (session.level.gymExercises && session.level.gymExercises.length > 0))
  );

  // Reset state whenever a new session opens
  useEffect(() => {
    if (!session) return;

    const warmup = session.level.warmup;
    setPhase(warmup.length > 0 ? 'warmup' : 'main');
    setStepIdx(0);
    setSecondsLeft(
      warmup.length > 0
        ? warmup[0].durationSeconds
        : session.level.main[0]?.durationSeconds || 60
    );
    setIsRunning(true);
    setTotalElapsedSec(0);
    setRestCountdown(0);
    setDistanceInput(String(session.mode.defaultDistanceKm ?? 3.0));
    setMarkRestChecked(Boolean(session.mode.isRestMode));
    setSavedNotice(false);

    if (session.customRoutine) {
      setGymRows(
        session.customRoutine.exercises.map((exName) => ({
          name: exName,
          sets: [
            { weight: 20, reps: 10, completed: false },
            { weight: 20, reps: 10, completed: false },
            { weight: 20, reps: 10, completed: false },
          ],
          restSeconds: 75,
        }))
      );
    } else if (session.level.gymExercises && session.level.gymExercises.length > 0) {
      setGymRows(
        session.level.gymExercises.map((ex: GymGuidedExercise) => ({
          name: ex.name,
          guideId: ex.guideId,
          tip: ex.tip,
          restSeconds: ex.restSeconds,
          sets: Array.from({ length: ex.targetSets }, () => ({
            weight: ex.defaultWeightKg,
            reps: ex.targetReps,
            completed: false,
          })),
        }))
      );
    } else {
      setGymRows([]);
    }

    // Save last selection shortcut (for non-custom workouts)
    if (!session.customRoutine) {
      try {
        localStorage.setItem(
          'bugar_last_guided_workout',
          JSON.stringify({
            sportId: session.sport.id,
            modeId: session.mode.id,
            levelId: session.level.id,
            title: `${session.sport.title} · ${session.mode.title}`,
          })
        );
      } catch {
        // ignore storage errors
      }
    }
  }, [session]);

  // Body scroll lock & Escape handler
  useEffect(() => {
    if (!session) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableEscape) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', handleKey);
    };
  }, [session, disableEscape, onClose]);

  const currentStepList: GuidedStep[] = useMemo(() => {
    if (!session) return [];
    if (phase === 'warmup') return session.level.warmup;
    if (phase === 'main') return session.level.main;
    if (phase === 'cooldown') return session.level.cooldown;
    return [];
  }, [session, phase]);

  const currentStep = currentStepList[stepIdx];

  const advanceTimedStep = () => {
    if (!session) return;
    if (stepIdx + 1 < currentStepList.length) {
      const nextStep = currentStepList[stepIdx + 1];
      setStepIdx(stepIdx + 1);
      setSecondsLeft(nextStep.durationSeconds);
      if (soundOn) {
        if (nextStep.isRest) audioSynth.playRestChime();
        else audioSynth.playWorkWhistle();
      }
      return;
    }

    // Transition to next phase
    if (phase === 'warmup') {
      if (isGymMode) {
        setPhase('main');
        setStepIdx(0);
        if (soundOn) audioSynth.playWorkWhistle();
      } else if (session.level.main.length > 0) {
        setPhase('main');
        setStepIdx(0);
        setSecondsLeft(session.level.main[0].durationSeconds);
        if (soundOn) audioSynth.playWorkWhistle();
      } else {
        setPhase('cooldown');
        setStepIdx(0);
        setSecondsLeft(session.level.cooldown[0]?.durationSeconds || 60);
      }
    } else if (phase === 'main') {
      if (session.level.cooldown.length > 0) {
        setPhase('cooldown');
        setStepIdx(0);
        setSecondsLeft(session.level.cooldown[0].durationSeconds);
        if (soundOn) audioSynth.playRestChime();
      } else {
        setPhase('completed');
        if (soundOn) audioSynth.playVictoryFanfare();
      }
    } else if (phase === 'cooldown') {
      setPhase('completed');
      if (soundOn) audioSynth.playVictoryFanfare();
    }
  };

  advanceRef.current = advanceTimedStep;
  hasCurrentStepRef.current = Boolean(currentStep);
  restCountdownRef.current = restCountdown;

  // Stable countdown timer tick
  useEffect(() => {
    if (!session || phase === 'completed') return;
    const id = setInterval(() => {
      if (isRunning) {
        setTotalElapsedSec((prev) => prev + 1);
      }
      if (restCountdownRef.current > 0) {
        setRestCountdown((r) => {
          if (r === 1 && soundOn) audioSynth.playRestFinished();
          return Math.max(0, r - 1);
        });
      }

      const isTimedPhase = phase === 'warmup' || phase === 'cooldown' || (phase === 'main' && !isGymMode);
      if (isRunning && isTimedPhase && hasCurrentStepRef.current) {
        setSecondsLeft((prev) => {
          if (prev <= 4 && prev > 1 && soundOn && lastTickRef.current !== prev) {
            lastTickRef.current = prev;
            audioSynth.playCountdownTick();
          }
          if (prev <= 1) {
            setTimeout(() => advanceRef.current(), 0);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session, phase, isRunning, isGymMode, soundOn]);

  if (!session) return null;

  const { sport, mode, level, customRoutine } = session;
  const weightFactor = (profile.weight_kg || 68) / 68;
  const estCaloriesAdjusted = Math.round(level.estCalories * weightFactor);

  const gymTotalVolume = gymRows.reduce(
    (sum, ex) =>
      sum +
      ex.sets.reduce((s, setRow) => s + (setRow.completed ? setRow.weight * setRow.reps : 0), 0),
    0
  );

  const toggleGymSet = (exIdx: number, setIdx: number) => {
    setGymRows((prev) =>
      prev.map((row, i) => {
        if (i !== exIdx) return row;
        const nextSets = row.sets.map((s, j) =>
          j === setIdx ? { ...s, completed: !s.completed } : s
        );
        if (!row.sets[setIdx].completed) {
          setRestCountdown(row.restSeconds);
        }
        return { ...row, sets: nextSets };
      })
    );
  };

  const updateGymSetField = (exIdx: number, setIdx: number, field: 'weight' | 'reps', raw: string) => {
    const val = Math.max(0, parseFloat(raw) || 0);
    setGymRows((prev) =>
      prev.map((row, i) => {
        if (i !== exIdx) return row;
        return {
          ...row,
          sets: row.sets.map((s, j) => (j === setIdx ? { ...s, [field]: val } : s)),
        };
      })
    );
  };

  const addGymSet = (exIdx: number) => {
    setGymRows((prev) =>
      prev.map((row, i) => {
        if (i !== exIdx) return row;
        const last = row.sets[row.sets.length - 1] || { weight: 20, reps: 10 };
        return {
          ...row,
          sets: [...row.sets, { weight: last.weight, reps: last.reps, completed: false }],
        };
      })
    );
  };

  const handleSaveAndFinish = () => {
    const todayStr = getLocalDateStr();
    const durationMins = Math.max(1, Math.round(totalElapsedSec / 60) || level.durationMinutes);

    if (isGymMode) {
      const exercisesPayload: ExerciseItem[] = gymRows
        .map((r) => ({
          name: r.name,
          sets: r.sets.map((s, idx) => ({
            set_number: idx + 1,
            weight_kg: s.weight,
            reps: s.reps,
            completed: s.completed,
          })),
        }))
        .filter((e) => e.sets.some((s) => s.completed));

      const hasAnyCompleted = exercisesPayload.length > 0;
      const finalExercises: ExerciseItem[] = hasAnyCompleted
        ? exercisesPayload
        : gymRows.map((r) => ({
            name: r.name,
            sets: r.sets.map((s, idx) => ({
              set_number: idx + 1,
              weight_kg: s.weight,
              reps: s.reps,
              completed: true,
            })),
          }));

      const finalVol = finalExercises.reduce(
        (sum, ex) =>
          sum + ex.sets.reduce((s, row) => s + (row.completed ? row.weight_kg * row.reps : 0), 0),
        0
      );

      onSaveWorkoutLog({
        id: `gym-${Date.now()}`,
        user_id: profile.id,
        date: todayStr,
        routine_name: customRoutine ? customRoutine.name : `${sport.title}: ${mode.title}`,
        exercises: finalExercises,
        duration_minutes: durationMins,
        total_volume_kg: Math.round(finalVol),
        is_pr: finalVol > 0,
        updated_at: Date.now(),
      });
    } else if (mode.isRestMode && markRestChecked) {
      onSaveFatBurnerLog({
        id: `rest-${Date.now()}`,
        user_id: profile.id,
        date: todayStr,
        program_id: `rest-${sport.id}-${level.id}`,
        program_name: `${sport.title}: ${mode.title} (${level.id})`,
        duration_seconds: Math.max(60, totalElapsedSec || level.durationMinutes * 60),
        calories_burned: estCaloriesAdjusted,
        completed: true,
        updated_at: Date.now(),
      });
    } else if (mode.cardioActivityType) {
      const dist = Math.max(0.1, parseFloat(distanceInput) || mode.defaultDistanceKm || 2.0);
      const pace = durationMins / dist;
      const speed = dist / (durationMins / 60);
      onSaveCardioLog({
        id: `cardio-${Date.now()}`,
        user_id: profile.id,
        date: todayStr,
        activity_type: mode.cardioActivityType,
        distance_km: Math.round(dist * 100) / 100,
        duration_minutes: durationMins,
        pace_min_km: Math.round(pace * 10) / 10,
        avg_speed_kmh: Math.round(speed * 10) / 10,
        calories_burned: estCaloriesAdjusted,
        updated_at: Date.now(),
      });
    } else {
      onSaveFatBurnerLog({
        id: `guided-${Date.now()}`,
        user_id: profile.id,
        date: todayStr,
        program_id: `${sport.id}-${mode.id}-${level.id}`,
        program_name: `${sport.title}: ${mode.title} (${level.id})`,
        duration_seconds: Math.max(60, totalElapsedSec || level.durationMinutes * 60),
        calories_burned: estCaloriesAdjusted,
        completed: true,
        updated_at: Date.now(),
      });
    }

    if (mode.isRestMode && markRestChecked) {
      onMarkRestDay(todayStr, true);
    }

    setSavedNotice(true);
    setTimeout(() => {
      onClose();
    }, 550);
  };

  // Timer Circle Metrics
  const r = 64;
  const circ = 2 * Math.PI * r;
  const stepTotal = currentStep?.durationSeconds || 1;
  const progressRatio = Math.max(0, Math.min(1, (stepTotal - secondsLeft) / stepTotal));
  const strokeDashoffset = circ * (1 - progressRatio);
  const currentGuide = currentStep ? findMatchingGuide(currentStep.name, currentStep.guideId) : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-40 bg-canvas text-ink flex flex-col safe-top safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-label={`Sesi latihan ${sport.title}`}
    >
      {/* Top Bar */}
      <header className="px-4 h-14 border-b border-line bg-surface flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Keluar dari sesi latihan"
          className="w-11 h-11 rounded-xl hover:bg-surface-2 text-ink flex items-center justify-center btn-press"
        >
          <X size={20} weight="bold" />
        </button>

        <div className="min-w-0 text-center">
          <p className="text-xs font-extrabold text-ink truncate">
            {sport.title} · {customRoutine ? customRoutine.name : mode.title}
          </p>
          <p className="text-[11px] text-ink-2 tabular-nums">
            Total waktu {Math.floor(totalElapsedSec / 60)}m {String(totalElapsedSec % 60).padStart(2, '0')}s
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label={soundOn ? 'Matikan suara panduan' : 'Nyalakan suara panduan'}
          className="w-11 h-11 rounded-xl hover:bg-surface-2 text-ink flex items-center justify-center btn-press"
        >
          {soundOn ? <SpeakerHigh size={20} weight="bold" /> : <SpeakerSlash size={20} weight="bold" />}
        </button>
      </header>

      {/* 3-Phase Stepper */}
      {phase !== 'completed' && (
        <div className="px-4 py-2.5 bg-surface border-b border-line shrink-0">
          <div className="max-w-lg mx-auto grid grid-cols-3 gap-1.5">
            {[
              { id: 'warmup', label: '1. Pemanasan' },
              { id: 'main', label: '2. Latihan Inti' },
              { id: 'cooldown', label: '3. Pendinginan' },
            ].map((p) => {
              const active = phase === p.id;
              const passed =
                (p.id === 'warmup' && phase !== 'warmup') ||
                (p.id === 'main' && phase === 'cooldown');
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const targetPhase = p.id as SessionPhase;
                    setPhase(targetPhase);
                    setStepIdx(0);
                    if (targetPhase === 'warmup') {
                      setSecondsLeft(level.warmup[0]?.durationSeconds || 60);
                    } else if (targetPhase === 'main' && !isGymMode) {
                      setSecondsLeft(level.main[0]?.durationSeconds || 60);
                    } else if (targetPhase === 'cooldown') {
                      setSecondsLeft(level.cooldown[0]?.durationSeconds || 60);
                    }
                  }}
                  className={`min-h-[38px] px-2 rounded-xl text-[11px] font-bold transition-colors btn-press ${
                    active
                      ? 'bg-brand text-white'
                      : passed
                      ? 'bg-success-soft text-success'
                      : 'bg-surface-2 text-ink-2'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-lg mx-auto">
          {/* Timed Guided Step (Warmup, Timed Main, or Cooldown) */}
          {(phase === 'warmup' || phase === 'cooldown' || (phase === 'main' && !isGymMode)) && currentStep && (
            <div key={`${phase}-${stepIdx}`} className="space-y-5 text-center animate-step-in">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold bg-primary-soft text-brand-on-soft">
                <span>
                  {phase === 'warmup'
                    ? 'Pemanasan'
                    : phase === 'cooldown'
                    ? 'Pendinginan'
                    : currentStep.isRest
                    ? 'Istirahat Singkat'
                    : 'Sesi Inti'}
                </span>
                <span>
                  ({stepIdx + 1}/{currentStepList.length})
                </span>
              </div>

              <div>
                <h2 className="text-2xl font-extrabold text-ink tracking-tight">
                  {currentStep.name}
                </h2>
                <p className="text-sm text-ink-2 mt-2 leading-relaxed max-w-md mx-auto">
                  {currentStep.instruction}
                </p>
              </div>

              {/* Smooth Animated Countdown Ring */}
              <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
                <svg viewBox="0 0 152 152" className="w-full h-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="76"
                    cy="76"
                    r={r}
                    fill="none"
                    stroke="var(--surface-3)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="76"
                    cy="76"
                    r={r}
                    fill="none"
                    stroke={
                      currentStep.isRest || phase === 'cooldown'
                        ? 'var(--secondary)'
                        : phase === 'warmup'
                        ? 'var(--tertiary)'
                        : 'var(--primary-graphic)'
                    }
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={strokeDashoffset}
                    style={{ transition: 'stroke-dashoffset 900ms linear' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-extrabold text-ink tabular-nums">
                    {Math.floor(secondsLeft / 60)}:
                    {String(secondsLeft % 60).padStart(2, '0')}
                  </span>
                  <span className="text-xs text-ink-2 mt-0.5">detik tersisa</span>
                </div>
              </div>

              {/* Video Guide Link if mapped */}
              {currentGuide && (
                <button
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    onOpenGuide(currentGuide);
                  }}
                  className="mx-auto min-h-[44px] px-4 rounded-xl bg-secondary-soft text-secondary font-bold text-xs inline-flex items-center gap-2 btn-press"
                >
                  <VideoCamera size={16} weight="bold" aria-hidden="true" />
                  Lihat Video Teknik: {currentGuide.name}
                </button>
              )}

              {/* Controls */}
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRunning((r) => !r)}
                  className="min-h-[48px] px-6 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center gap-2 btn-press"
                >
                  {isRunning ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
                  {isRunning ? 'Jeda' : 'Lanjutkan'}
                </button>

                <button
                  type="button"
                  onClick={advanceTimedStep}
                  className="min-h-[48px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-sm inline-flex items-center gap-1.5 btn-press"
                >
                  <span>Lewati</span>
                  <SkipForward size={16} weight="bold" />
                </button>
              </div>
            </div>
          )}

          {/* Gym Main Interactive Logger */}
          {phase === 'main' && isGymMode && (
            <div className="space-y-4 animate-step-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-ink">Latihan Inti Gym</h2>
                  <p className="text-xs text-ink-2">
                    Catat beban (kg) dan repetisi, lalu ketuk centang tiap set selesai.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-primary-soft text-brand-on-soft text-xs font-extrabold tabular-nums">
                  Volume {Math.round(gymTotalVolume).toLocaleString('id-ID')} kg
                </span>
              </div>

              {/* Rest Countdown Pill */}
              {restCountdown > 0 && (
                <div className="p-3 rounded-xl bg-secondary-soft border border-secondary/30 flex items-center justify-between gap-2 animate-pop-in">
                  <div className="flex items-center gap-2 text-secondary">
                    <Timer size={18} weight="bold" aria-hidden="true" />
                    <span className="text-xs font-extrabold tabular-nums">
                      Istirahat Antar Set: {restCountdown} detik
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRestCountdown((r) => r + 15)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-surface text-ink text-xs font-bold"
                    >
                      +15d
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestCountdown(0)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-secondary text-white text-xs font-bold"
                    >
                      Lewati
                    </button>
                  </div>
                </div>
              )}

              {gymRows.map((ex, exIdx) => {
                const guide = findMatchingGuide(ex.name, ex.guideId);
                return (
                  <div
                    key={`${ex.name}-${exIdx}`}
                    className="card-surface rounded-2xl p-4 space-y-3 stagger-item"
                    style={{ '--stagger-i': exIdx } as React.CSSProperties}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-ink">
                          {exIdx + 1}. {ex.name}
                        </h3>
                        {ex.tip && <p className="text-xs text-ink-2 mt-0.5">{ex.tip}</p>}
                      </div>
                      {guide && (
                        <button
                          type="button"
                          onClick={() => onOpenGuide(guide)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-secondary-soft text-secondary text-xs font-bold inline-flex items-center gap-1 shrink-0 btn-press"
                        >
                          <VideoCamera size={14} weight="bold" aria-hidden="true" />
                          Video
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="grid grid-cols-12 gap-2 text-[11px] font-bold text-ink-2 px-1">
                        <span className="col-span-2">Set</span>
                        <span className="col-span-4">Beban (kg)</span>
                        <span className="col-span-4">Repetisi</span>
                        <span className="col-span-2 text-center">Selesai</span>
                      </div>

                      {ex.sets.map((s, setIdx) => (
                        <div key={setIdx} className="grid grid-cols-12 gap-2 items-center">
                          <span className="col-span-2 text-xs font-extrabold text-ink-2 pl-2 tabular-nums">
                            #{setIdx + 1}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            aria-label={`${ex.name} set ${setIdx + 1} beban kg`}
                            value={s.weight}
                            onChange={(e) => updateGymSetField(exIdx, setIdx, 'weight', e.target.value)}
                            className="col-span-4 min-h-[42px] px-2.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
                          />
                          <input
                            type="number"
                            min="1"
                            aria-label={`${ex.name} set ${setIdx + 1} repetisi`}
                            value={s.reps}
                            onChange={(e) => updateGymSetField(exIdx, setIdx, 'reps', e.target.value)}
                            className="col-span-4 min-h-[42px] px-2.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
                          />
                          <div className="col-span-2 flex justify-center">
                            <button
                              type="button"
                              onClick={() => toggleGymSet(exIdx, setIdx)}
                              aria-label={`Tandai ${ex.name} set ${setIdx + 1} selesai`}
                              aria-pressed={s.completed}
                              className={`w-11 h-11 rounded-xl flex items-center justify-center btn-press ${
                                s.completed
                                  ? 'bg-success text-white'
                                  : 'bg-surface-2 border border-line text-ink-2'
                              }`}
                            >
                              <Check size={18} weight="bold" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => addGymSet(exIdx)}
                      className="min-h-[38px] px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center gap-1 btn-press"
                    >
                      <Plus size={14} weight="bold" aria-hidden="true" />
                      Tambah Set
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  if (level.cooldown.length > 0) {
                    setPhase('cooldown');
                    setStepIdx(0);
                    setSecondsLeft(level.cooldown[0].durationSeconds);
                  } else {
                    setPhase('completed');
                    if (soundOn) audioSynth.playVictoryFanfare();
                  }
                }}
                className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm btn-press"
              >
                Lanjut ke Pendinginan
              </button>
            </div>
          )}

          {/* Completion Summary */}
          {phase === 'completed' && (
            <div className="py-6 text-center space-y-5 animate-pop-in">
              <ConfettiBurst />

              <div className="w-16 h-16 mx-auto rounded-2xl bg-success-soft text-success flex items-center justify-center">
                <CheckCircle size={36} weight="fill" aria-hidden="true" />
              </div>

              <div>
                <h2 className="text-2xl font-extrabold text-ink tracking-tight">
                  Sesi Latihan Tuntas!
                </h2>
                <p className="text-sm text-ink-2 mt-1">
                  {sport.title} ({customRoutine ? customRoutine.name : mode.title}) selesai dari pemanasan hingga pendinginan.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="p-4 rounded-2xl bg-surface-2">
                  <p className="text-xs text-ink-2">Durasi Tercatat</p>
                  <p className="text-xl font-extrabold text-ink tabular-nums mt-0.5">
                    {Math.max(1, Math.round(totalElapsedSec / 60) || level.durationMinutes)} menit
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-surface-2">
                  <p className="text-xs text-ink-2">
                    {isGymMode ? 'Total Volume' : 'Perkiraan Kalori'}
                  </p>
                  <p className="text-xl font-extrabold text-brand-text tabular-nums mt-0.5">
                    {isGymMode
                      ? `${Math.round(gymTotalVolume).toLocaleString('id-ID')} kg`
                      : `~${estCaloriesAdjusted} kkal`}
                  </p>
                </div>
              </div>

              {mode.cardioActivityType && (
                <div className="text-left p-4 rounded-2xl bg-surface-2 space-y-1.5">
                  <label htmlFor="guided-distance-km" className="block text-xs font-bold text-ink">
                    Perkiraan Jarak Tempuh (km)
                  </label>
                  <input
                    id="guided-distance-km"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={distanceInput}
                    onChange={(e) => setDistanceInput(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
                  />
                </div>
              )}

              {mode.isRestMode && (
                <label
                  htmlFor="guided-mark-rest"
                  className="flex items-center gap-3 p-4 rounded-2xl bg-secondary-soft border border-secondary/30 text-left cursor-pointer"
                >
                  <input
                    id="guided-mark-rest"
                    type="checkbox"
                    checked={markRestChecked}
                    onChange={(e) => setMarkRestChecked(e.target.checked)}
                    className="w-5 h-5"
                  />
                  <div className="flex items-center gap-2 text-secondary">
                    <Moon size={18} weight="fill" aria-hidden="true" />
                    <span className="text-xs font-bold">
                      Tandai hari ini sebagai Hari Rest di kalender Hari Ini
                    </span>
                  </div>
                </label>
              )}

              {savedNotice && (
                <p className="text-xs font-bold text-success" role="status">
                  Catatan latihan berhasil disimpan!
                </p>
              )}

              <button
                type="button"
                onClick={handleSaveAndFinish}
                className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm btn-press"
              >
                Simpan Catatan & Selesai
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
