import React, { useState } from 'react';
import { Lock, Backspace, Warning } from '@phosphor-icons/react';
import { syncService } from '../services/syncService';
import { BottomSheet } from './ui/BottomSheet';

interface PinLockModalProps {
  isOpen: boolean;
  onSuccess: () => void;
  onClose?: () => void;
}

export const PinLockModal: React.FC<PinLockModalProps> = ({ isOpen, onSuccess, onClose }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const attemptVerify = async (code: string) => {
    setLoading(true);
    const result = await syncService.verifyPin(code);
    setLoading(false);
    if (result.success) {
      setPin('');
      onSuccess();
    } else if (code.length >= 6) {
      setError(result.message);
      setPin('');
    }
  };

  const handleDigit = (d: string) => {
    if (pin.length < 6) {
      const nextPin = pin + d;
      setPin(nextPin);
      setError(null);
      if (nextPin.length >= 4) {
        attemptVerify(nextPin);
      }
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose || onSuccess}
      title="PIN Akses Server"
      subtitle="Masukkan PIN bila server lokal Anda dilindungi kata sandi"
      maxWidthClass="sm:max-w-xs"
    >
      <div className="text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-primary-soft text-brand-on-soft flex items-center justify-center">
          <Lock size={24} weight="bold" aria-hidden="true" />
        </div>

        <div className="flex justify-center items-center gap-3" aria-label={`PIN terisi ${pin.length} digit`}>
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className={`w-3.5 h-3.5 rounded-full transition-colors ${
                idx < pin.length ? 'bg-brand' : 'bg-surface-3 border border-line'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-danger-soft text-danger text-xs font-semibold flex items-center justify-center gap-1.5" role="alert">
            <Warning size={15} weight="bold" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              disabled={loading}
              className="h-14 rounded-2xl bg-surface-2 hover:bg-surface-3 active:bg-primary-soft text-lg font-extrabold text-ink transition-colors flex items-center justify-center"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError(null);
            }}
            className="h-14 rounded-2xl bg-surface-2 hover:bg-surface-3 text-xs font-bold text-ink-2 flex items-center justify-center"
          >
            Hapus
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            disabled={loading}
            className="h-14 rounded-2xl bg-surface-2 hover:bg-surface-3 active:bg-primary-soft text-lg font-extrabold text-ink transition-colors flex items-center justify-center"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => {
              setPin((p) => p.slice(0, -1));
              setError(null);
            }}
            aria-label="Hapus satu angka"
            className="h-14 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink flex items-center justify-center"
          >
            <Backspace size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
