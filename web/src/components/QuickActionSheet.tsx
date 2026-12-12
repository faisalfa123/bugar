import React, { useState } from 'react';
import { ForkKnife, Drop, Flame, Scales, Check } from '@phosphor-icons/react';
import { BottomSheet } from './ui/BottomSheet';

interface QuickActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddWater: (amountMl: number) => void;
  onQuickLogWeight: (weightKg: number) => void;
  onGoToFood: () => void;
  onStartQuickWorkout: () => void;
}

export const QuickActionSheet: React.FC<QuickActionSheetProps> = ({
  isOpen,
  onClose,
  onAddWater,
  onQuickLogWeight,
  onGoToFood,
  onStartQuickWorkout,
}) => {
  const [showWeightForm, setShowWeightForm] = useState(false);
  const [weightVal, setWeightVal] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleClose = () => {
    setShowWeightForm(false);
    setFeedback(null);
    onClose();
  };

  const handleWater = (amt: number) => {
    onAddWater(amt);
    setFeedback(`Ditambahkan +${amt} ml air minum.`);
    setTimeout(() => {
      handleClose();
    }, 650);
  };

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(weightVal);
    if (Number.isNaN(num) || num <= 0) return;
    onQuickLogWeight(num);
    setFeedback(`Berat badan ${num.toFixed(1)} kg tersimpan.`);
    setWeightVal('');
    setTimeout(() => {
      handleClose();
    }, 650);
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={handleClose}
      title="Catat Cepat"
      subtitle="Pilih aktivitas yang ingin langsung Anda catat"
    >
      <div className="space-y-3">
        {feedback && (
          <div className="p-3 rounded-xl bg-success-soft text-success text-xs font-bold flex items-center gap-2" role="status">
            <Check size={16} weight="bold" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {!showWeightForm ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                handleClose();
                onGoToFood();
              }}
              className="min-h-[64px] p-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
                <ForkKnife size={20} weight="bold" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink">Catat Makan</p>
                <p className="text-xs text-ink-2">Cari menu Indonesia</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose();
                onStartQuickWorkout();
              }}
              className="min-h-[64px] p-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
                <Flame size={20} weight="bold" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink">Latihan 7 Menit</p>
                <p className="text-xs text-ink-2">Mulai program cepat</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleWater(250)}
              className="min-h-[64px] p-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-secondary-soft text-secondary flex items-center justify-center shrink-0">
                <Drop size={20} weight="bold" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink">+250 ml Air Minum</p>
                <p className="text-xs text-ink-2">Satu gelas air putih</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowWeightForm(true)}
              className="min-h-[64px] p-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-tertiary-soft text-tertiary flex items-center justify-center shrink-0">
                <Scales size={20} weight="bold" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink">Catat Berat Badan</p>
                <p className="text-xs text-ink-2">Perbarui timbangan hari ini</p>
              </div>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveWeight} className="space-y-3">
            <div>
              <label htmlFor="qa-weight" className="block text-xs font-bold text-ink mb-1">
                Berat Badan Hari Ini (kg)
              </label>
              <input
                id="qa-weight"
                type="number"
                step="0.1"
                min="25"
                max="300"
                autoFocus
                required
                placeholder="Contoh: 68.5"
                value={weightVal}
                onChange={(e) => setWeightVal(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-surface-2 border border-line text-base font-bold text-ink tabular-nums"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowWeightForm(false)}
                className="min-h-[46px] px-4 rounded-xl bg-surface-2 text-ink font-bold text-sm"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm"
              >
                Simpan Berat Badan
              </button>
            </div>
          </form>
        )}
      </div>
    </BottomSheet>
  );
};
