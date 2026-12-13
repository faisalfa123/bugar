import React, { useState } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import { CustomRoutine } from '../../types';
import { BottomSheet } from '../../components/ui/BottomSheet';

interface NewRoutineSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (routine: CustomRoutine) => void;
}

const SUGGESTED_EXERCISES = [
  'Bench Press',
  'Push-Up',
  'Incline Dumbbell Press',
  'Lat Pulldown',
  'Pull-Up',
  'Barbell Squat',
  'Forward Lunge',
  'Deadlift',
  'Shoulder Press',
  'Bicep Curl',
  'Plank',
];

export const NewRoutineSheet: React.FC<NewRoutineSheetProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [focus, setFocus] = useState('');
  const [exerciseInput, setExerciseInput] = useState('');
  const [exercises, setExercises] = useState<string[]>([
    'Push-Up',
    'Bodyweight Squat',
  ]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const addExercise = (exName: string) => {
    const clean = exName.trim();
    if (!clean) return;
    if (!exercises.includes(clean)) {
      setExercises((prev) => [...prev, clean]);
    }
    setExerciseInput('');
  };

  const removeExercise = (idx: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Isi nama rutinitas latihan terlebih dahulu.');
      return;
    }
    if (!focus.trim()) {
      setErrorMsg('Isi fokus otot atau tujuan latihan.');
      return;
    }
    if (exercises.length === 0) {
      setErrorMsg('Tambahkan minimal satu gerakan latihan.');
      return;
    }

    onSave({
      id: `routine-${Date.now()}`,
      name: name.trim(),
      focus: focus.trim(),
      exercises,
      notes: notes.trim() || undefined,
      updated_at: Date.now(),
    });

    setName('');
    setFocus('');
    setNotes('');
    setExercises(['Push-Up', 'Bodyweight Squat']);
    setErrorMsg('');
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Buat Rutinitas Latihan"
      subtitle="Susun daftar gerakan sesuai jadwal latihan Anda sendiri"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errorMsg && (
          <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
            {errorMsg}
          </div>
        )}

        <div>
          <label htmlFor="nr-name" className="block text-xs font-bold text-ink mb-1">
            Nama Rutinitas *
          </label>
          <input
            id="nr-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Latihan Dada & Lengan di Rumah"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
          />
        </div>

        <div>
          <label htmlFor="nr-focus" className="block text-xs font-bold text-ink mb-1">
            Target Otot / Fokus *
          </label>
          <input
            id="nr-focus"
            type="text"
            required
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder="Contoh: Dada, Bahu, dan Trisep"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
          />
        </div>

        <div>
          <label htmlFor="nr-add-ex" className="block text-xs font-bold text-ink mb-1">
            Daftar Gerakan ({exercises.length})
          </label>
          <div className="flex gap-2">
            <input
              id="nr-add-ex"
              type="text"
              value={exerciseInput}
              onChange={(e) => setExerciseInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addExercise(exerciseInput);
                }
              }}
              placeholder="Ketik nama gerakan lalu tekan Tambah"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
            />
            <button
              type="button"
              onClick={() => addExercise(exerciseInput)}
              className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-bold text-xs inline-flex items-center gap-1"
            >
              <Plus size={14} weight="bold" aria-hidden="true" />
              Tambah
            </button>
          </div>

          {/* Quick suggestions */}
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {SUGGESTED_EXERCISES.filter((s) => !exercises.includes(s)).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => addExercise(sug)}
                className="min-h-[34px] px-2.5 rounded-full bg-surface-2 hover:bg-surface-3 text-ink-2 hover:text-ink text-xs font-semibold whitespace-nowrap"
              >
                + {sug}
              </button>
            ))}
          </div>

          {exercises.length > 0 && (
            <ul className="mt-2.5 divide-y divide-line border border-line rounded-xl px-3">
              {exercises.map((ex, idx) => (
                <li key={`${ex}-${idx}`} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-ink">
                    {idx + 1}. {ex}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeExercise(idx)}
                    aria-label={`Hapus gerakan ${ex}`}
                    className="w-10 h-10 rounded-lg text-ink-2 hover:text-danger hover:bg-danger-soft flex items-center justify-center"
                  >
                    <Trash size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="nr-notes" className="block text-xs font-bold text-ink">
              Catatan (Opsional)
            </label>
            <span className="text-xs text-ink-2 tabular-nums">{notes.length}/280</span>
          </div>
          <textarea
            id="nr-notes"
            rows={2}
            maxLength={280}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan singkat seperti jeda istirahat atau target beban"
            className="w-full p-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
          />
        </div>

        <div className="pt-2 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-sm"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm"
          >
            Simpan Rutinitas
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
