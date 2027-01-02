import React, { useState } from 'react';
import { useAuth } from '../services/authContext';
import { BottomSheet } from './ui/BottomSheet';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { login, register, loginAppAdmin } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('28');
  const [gender, setGender] = useState('male');
  const [heightCm, setHeightCm] = useState('170');
  const [weightKg, setWeightKg] = useState('68');
  const [goal, setGoal] = useState('fat_loss');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    if (mode === 'login') {
      const res = await login(username, password);
      if (!res.success) {
        setErrorMsg(res.message);
      } else {
        onClose();
      }
    } else if (mode === 'admin') {
      const res = await loginAppAdmin(username, password);
      if (!res.success) {
        setErrorMsg(res.message);
      } else {
        onClose();
      }
    } else {
      const res = await register(username, password, displayName || username, {
        age: parseInt(age, 10) || 28,
        gender,
        height_cm: parseFloat(heightCm) || 170,
        weight_kg: parseFloat(weightKg) || 68,
        goal,
      });
      if (!res.success) {
        setErrorMsg(res.message);
      } else {
        onClose();
      }
    }
    setIsSubmitting(false);
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === 'login'
          ? 'Masuk Akun BUGAR'
          : mode === 'admin'
            ? 'Masuk Admin Aplikasi'
            : 'Daftar Akun Baru'
      }
      subtitle={
        mode === 'admin'
          ? 'Akun pengelola khusus tanpa data tubuh pribadi dan tanpa hak server/root'
          : 'Memisahkan riwayat pribadi Anda bila server dipakai bersama di rumah'
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              mode === 'login' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              mode === 'register' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            Daftar Baru
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            onClick={() => {
              setMode('admin');
              setErrorMsg('');
            }}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              mode === 'admin' ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            Admin Aplikasi
          </button>
        </div>

        {mode === 'admin' && (
          <div className="p-3 rounded-xl bg-surface-2 border border-line text-xs text-ink-2 leading-relaxed">
            Akun Admin Aplikasi dibuat dari terminal server (<code className="font-semibold text-ink">bugar --setup-admin</code>), terpisah dari akun kebugaran pribadi, dan tidak memiliki akses root maupun pengaturan server.
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="auth-user" className="block text-xs font-bold text-ink mb-1">
              Nama Pengguna
            </label>
            <input
              id="auth-user"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: budi_sehat"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-display" className="block text-xs font-bold text-ink mb-1">
                Nama Panggilan
              </label>
              <input
                id="auth-display"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Budi"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-pass" className="block text-xs font-bold text-ink mb-1">
              Kata Sandi
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
            />
          </div>

          {mode === 'register' && (
            <div className="pt-2 border-t border-line space-y-2.5">
              <p className="text-xs font-bold text-ink-2">Data Tubuh Awal</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="auth-age" className="block text-xs text-ink-2 mb-1">
                    Usia
                  </label>
                  <input
                    id="auth-age"
                    type="number"
                    min="12"
                    max="100"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="auth-gender" className="block text-xs text-ink-2 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    id="auth-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
                  >
                    <option value="male">Laki-laki</option>
                    <option value="female">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="auth-height" className="block text-xs text-ink-2 mb-1">
                    Tinggi (cm)
                  </label>
                  <input
                    id="auth-height"
                    type="number"
                    min="100"
                    max="230"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="auth-weight" className="block text-xs text-ink-2 mb-1">
                    Berat (kg)
                  </label>
                  <input
                    id="auth-weight"
                    type="number"
                    step="0.1"
                    min="30"
                    max="250"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="auth-goal" className="block text-xs text-ink-2 mb-1">
                  Tujuan
                </label>
                <select
                  id="auth-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
                >
                  <option value="fat_loss">Turun Berat Badan</option>
                  <option value="maintenance">Jaga Kebugaran</option>
                  <option value="muscle_gain">Tambah Massa Otot</option>
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors disabled:opacity-50"
          >
            {isSubmitting
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk Sekarang'
                : mode === 'admin'
                  ? 'Masuk sebagai Admin Aplikasi'
                  : 'Buat Akun & Masuk'}
          </button>
        </form>
      </div>
    </BottomSheet>
  );
};
