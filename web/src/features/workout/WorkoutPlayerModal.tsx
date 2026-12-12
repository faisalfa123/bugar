import React, { useEffect, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  X,
  CheckCircle,
  HandTap,
  Timer,
  ArrowsClockwise,
} from '@phosphor-icons/react';
import { FatBurnerProgram, FatBurnerLog, UserProfile } from '../../types';
import { audioSynth } from '../../services/audioSynth';
import { getLocalDateStr } from '../../hooks/useBugarData';

interface WorkoutPlayerModalProps {
  program: FatBurnerProgram | null;
  profile: UserProfile;
  onClose: () => void;
  onSaveLog: (log: FatBurnerLog) => void;
}

export const WorkoutPlayerModal: React.FC<WorkoutPlayerModalProps> = ({
  program,
  profile,
  onClose,
  onSaveLog,
}) => {
  const [intervalIdx, setIntervalIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [mode, setMode] = useState<'timer' | 'manual' | 'clicker'>('timer');
  const [repClicks, setRepClicks] = useState(0);

  useEffect(() => {
    if (!program) return;
    setIntervalIdx(0);
    setRemainingSec(program.intervals[0]?.durationSeconds || 20);
    setIsPaused(false);
    setElapsedSec(0);
    setCompleted(false);
    setRepClicks(0);
    if (program.intervals[0]?.isRest) {
      audioSynth.playRestChime();
    } else {
      audioSynth.playWorkWhistle();
    }
  }, [program]);

  useEffect(() => {
    if (!program) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [program, onClose]);

  const finishProgram = useCallback(() => {
    if (!program || completed) return;
    audioSynth.playVictoryFanfare();
    setCompleted(true);
    onSaveLog({
      id: `fb-log-${Date.now()}`,
      user_id: profile.id,
      date: getLocalDateStr(),
      program_id: program.id,
      program_name: program.title,
      duration_seconds: Math.max(elapsedSec, 60),
      calories_burned: program.caloriesBurnedEst,
      completed: true,
      updated_at: Date.now(),
    });
  }, [program, completed, elapsedSec, onSaveLog, profile.id]);

  const handleNext = useCallback(() => {
    if (!program) return;
    const nextIdx = intervalIdx + 1;
    setRepClicks(0);
    if (nextIdx < program.intervals.length) {
      setIntervalIdx(nextIdx);
      setRemainingSec(program.intervals[nextIdx].durationSeconds);
      if (program.intervals[nextIdx].isRest) {
        audioSynth.playRestChime();
      } else {
        audioSynth.playWorkWhistle();
      }
    } else {
      finishProgram();
    }
  }, [program, intervalIdx, finishProgram]);

  const handlePrev = () => {
    if (!program || intervalIdx === 0) return;
    const prevIdx = intervalIdx - 1;
    setRepClicks(0);
    setIntervalIdx(prevIdx);
    setRemainingSec(program.intervals[prevIdx].durationSeconds);
  };

  useEffect(() => {
    if (!program || isPaused || completed) return;

    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);

      if (mode === 'timer') {
        setRemainingSec((prev) => {
          if (prev <= 1) {
            handleNext();
            return 0;
          }
          if (prev <= 4) {
            audioSynth.playCountdownTick();
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [program, isPaused, completed, mode, handleNext]);

  if (!program) return null;
  const current = program.intervals[intervalIdx];
  const next = intervalIdx + 1 < program.intervals.length ? program.intervals[intervalIdx + 1] : null;
  if (!current) return null;

  const isRest = current.isRest;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between p-4 sm:p-6 text-white safe-top safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-label={`Pemutar latihan ${program.title}`}
      style={{
        backgroundColor: isRest ? '#12416B' : '#B92D0D',
      }}
    >
      {/* Top Bar */}
      <div className="max-w-xl mx-auto w-full flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-black/30 text-xs font-extrabold tracking-wide uppercase">
            {isRest ? 'Istirahat' : 'Gerak Aktif'}
          </span>
          <span className="text-xs font-bold tabular-nums text-white/90">
            {intervalIdx + 1} / {program.intervals.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-black/25 p-1 gap-1 text-xs">
            {[
              { id: 'timer', label: 'Otomatis', Icon: Timer },
              { id: 'manual', label: 'Manual', Icon: ArrowsClockwise },
              { id: 'clicker', label: 'Ketuk', Icon: HandTap },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id as 'timer' | 'manual' | 'clicker');
                  setRepClicks(0);
                }}
                className={`min-h-[36px] px-2.5 rounded-lg font-bold inline-flex items-center gap-1 transition-colors ${
                  mode === id ? 'bg-white text-[#181A1C]' : 'text-white/90 hover:bg-white/15'
                }`}
              >
                <Icon size={14} weight="bold" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemutar latihan"
            className="w-11 h-11 rounded-xl bg-black/25 hover:bg-black/40 text-white flex items-center justify-center"
          >
            <X size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Center Stage */}
      {!completed ? (
        <div className="max-w-md mx-auto w-full text-center my-auto py-4">
          <p className="text-xs font-semibold text-white/85">{program.title}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            {current.name}
          </h2>
          <p className="text-sm text-white/90 mt-2 leading-relaxed">{current.instruction}</p>

          <div className="my-6 mx-auto w-48 h-48 sm:w-56 sm:h-56 rounded-full border-4 border-white/40 bg-black/25 flex flex-col items-center justify-center">
            {mode === 'timer' ? (
              <>
                <span className="text-6xl font-extrabold tabular-nums">{remainingSec}</span>
                <span className="text-xs font-semibold text-white/85 mt-1">detik tersisa</span>
              </>
            ) : mode === 'clicker' ? (
              <>
                <span className="text-5xl font-extrabold tabular-nums">{repClicks}</span>
                <span className="text-xs font-semibold text-white/85 mt-1">hitungan repetisi</span>
              </>
            ) : (
              <>
                <span className="text-2xl font-extrabold">Siap?</span>
                <span className="text-xs text-white/85 mt-1">Ketuk lanjut bila selesai</span>
              </>
            )}
          </div>

          {mode === 'clicker' && !isRest && (
            <div className="flex items-center justify-center gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  setRepClicks((c) => c + 1);
                  audioSynth.playCountdownTick();
                }}
                className="min-h-[48px] px-6 rounded-xl bg-white text-[#181A1C] font-extrabold text-sm inline-flex items-center gap-2"
              >
                <HandTap size={18} weight="bold" aria-hidden="true" />
                Ketuk 1 Repetisi
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[48px] px-4 rounded-xl bg-black/30 hover:bg-black/45 text-white font-bold text-sm"
              >
                Lanjut
              </button>
            </div>
          )}

          {next && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/25 text-xs text-white/90">
              <span>Berikutnya:</span>
              <strong className="text-white">{next.name}</strong>
              <span className="tabular-nums">({next.durationSeconds} dtk)</span>
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-sm mx-auto w-full bg-surface text-ink rounded-2xl p-6 text-center shadow-xl my-auto">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-success-soft text-success flex items-center justify-center">
            <CheckCircle size={32} weight="fill" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-extrabold text-ink mt-3">Latihan Selesai</h2>
          <p className="text-sm text-ink-2 mt-1">{program.title}</p>

          <div className="grid grid-cols-2 gap-3 mt-5 p-3.5 rounded-xl bg-surface-2">
            <div>
              <p className="text-xs text-ink-2">Durasi</p>
              <p className="text-lg font-extrabold text-ink tabular-nums">
                {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}d
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-2">Perkiraan Kalori</p>
              <p className="text-lg font-extrabold text-brand-text tabular-nums">
                +{program.caloriesBurnedEst} kkal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm"
          >
            Selesai & Kembali
          </button>
        </div>
      )}

      {/* Bottom Player Controls */}
      {!completed && (
        <div className="max-w-md mx-auto w-full flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={intervalIdx === 0}
              aria-label="Gerakan sebelumnya"
              className="w-12 h-12 rounded-2xl bg-black/25 hover:bg-black/40 disabled:opacity-40 text-white flex items-center justify-center"
            >
              <SkipBack size={20} weight="fill" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Lanjutkan timer' : 'Jeda timer'}
              className="w-16 h-16 rounded-2xl bg-white text-[#181A1C] flex items-center justify-center shadow-lg"
            >
              {isPaused ? (
                <Play size={28} weight="fill" aria-hidden="true" />
              ) : (
                <Pause size={28} weight="fill" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Gerakan berikutnya"
              className="w-12 h-12 rounded-2xl bg-black/25 hover:bg-black/40 text-white flex items-center justify-center"
            >
              <SkipForward size={20} weight="fill" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs font-semibold tabular-nums text-white/85">
            Waktu berjalan: {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
          </p>
        </div>
      )}
    </div>
  );
};
