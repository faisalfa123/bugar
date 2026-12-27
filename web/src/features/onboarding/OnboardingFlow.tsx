import React, { useState, useMemo } from 'react';
import { CaretLeft, Check } from '@phosphor-icons/react';
import { GoalType, GenderType, UserProfile } from '../../types';
import { calculateProfileTargets } from '../../engine/mastermindEngine';
import { BugarLogo } from '../../components/ui/BugarLogo';

interface OnboardingFlowProps {
  initialProfile: UserProfile;
  serverAccountCount?: number;
  onComplete: (profile: UserProfile) => void;
  onSkip: () => void;
  onOpenAuth: () => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialProfile,
  serverAccountCount = 0,
  onComplete,
  onSkip,
  onOpenAuth,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(
    initialProfile.name === 'Pengguna Bugar' ? '' : initialProfile.name
  );
  const [gender, setGender] = useState<GenderType>(initialProfile.gender);
  const [age, setAge] = useState(String(initialProfile.age));
  const [heightCm, setHeightCm] = useState(String(initialProfile.height_cm));
  const [weightKg, setWeightKg] = useState(String(initialProfile.weight_kg));
  const [activity, setActivity] = useState(String(initialProfile.activity_level));
  const [goal, setGoal] = useState<GoalType>(initialProfile.goal);

  const previewTargets = useMemo(() => {
    return calculateProfileTargets({
      age: parseInt(age, 10) || 28,
      gender,
      height_cm: parseFloat(heightCm) || 170,
      weight_kg: parseFloat(weightKg) || 68,
      activity_level: parseFloat(activity) || 1.375,
      goal,
    });
  }, [age, gender, heightCm, weightKg, activity, goal]);

  const handleFinish = () => {
    const cleanName = name.trim() || 'Pengguna Bugar';
    const nextProfile: UserProfile = {
      ...initialProfile,
      name: cleanName,
      gender,
      age: Math.max(12, Math.min(100, parseInt(age, 10) || 28)),
      height_cm: Math.max(100, Math.min(230, parseFloat(heightCm) || 170)),
      weight_kg: Math.max(30, Math.min(250, parseFloat(weightKg) || 68)),
      activity_level: parseFloat(activity) || 1.375,
      goal,
      target_calories: previewTargets.targetCalories,
      target_protein_g: previewTargets.targetProteinG,
      target_carbs_g: previewTargets.targetCarbsG,
      target_fat_g: previewTargets.targetFatG,
      target_water_ml: previewTargets.targetWaterMl,
      updated_at: Date.now(),
    };
    onComplete(nextProfile);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between px-4 py-6 sm:py-10">
      <div className="w-full max-w-md mx-auto">
        <div className="flex items-center justify-between">
          <BugarLogo />
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] px-3 rounded-xl text-sm font-semibold text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors"
          >
            Lewati dulu
          </button>
        </div>

        {/* Step Indicator */}
        <div className="mt-6 flex items-center gap-2" aria-label={`Langkah ${step} dari 3`}>
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx <= step ? 'bg-brand' : 'bg-surface-3'
              }`}
            />
          ))}
        </div>
        <p className="text-xs font-semibold text-ink-2 mt-2">Langkah {step} dari 3</p>

        {/* Step 1: Name & Intro */}
        {step === 1 && (
          <div className="mt-6 space-y-5">
            {serverAccountCount > 0 && (
              <div className="p-4 rounded-2xl bg-primary-soft border border-brand/40 space-y-2.5" role="status">
                <p className="text-sm font-extrabold text-brand-on-soft">
                  Akun & Data Ditemukan di Server
                </p>
                <p className="text-xs text-ink-2 leading-relaxed">
                  Ditemukan {serverAccountCount} akun tersimpan di server lokal. Masuk untuk memulihkan riwayat makan & latihan Anda tanpa membuat akun baru.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full min-h-[44px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors"
                >
                  Masuk / Pulihkan Data
                </button>
              </div>
            )}

            <div>
              <h1 className="text-2xl font-extrabold text-ink tracking-tight">
                Atur target harian yang pas untuk tubuh Anda
              </h1>
              <p className="text-sm text-ink-2 mt-2 leading-relaxed">
                Catat makan harian Indonesia, olahraga di rumah atau gym, air minum, tidur, dan perkembangan berat badan dalam satu tempat.
              </p>
            </div>

            <div>
              <label htmlFor="onboard-name" className="block text-sm font-bold text-ink mb-1.5">
                Siapa nama panggilan Anda?
              </label>
              <input
                id="onboard-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi atau Sari"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-surface border border-line-strong text-base text-ink placeholder:text-ink-3"
              />
            </div>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors"
              >
                Lanjutkan
              </button>
              {serverAccountCount === 0 && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-semibold text-sm transition-colors"
                >
                  Sudah punya akun? Masuk di sini
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step 2: Body Stats & Activity */}
        {step === 2 && (
          <div className="mt-6 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-ink tracking-tight">
                Data tubuh saat ini
              </h1>
              <p className="text-sm text-ink-2 mt-1">
                Dipakai menghitung kebutuhan kalori dan air minum harian Anda secara otomatis.
              </p>
            </div>

            <div>
              <span className="block text-sm font-bold text-ink mb-1.5">Jenis Kelamin</span>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'male', label: 'Laki-laki' },
                  { id: 'female', label: 'Perempuan' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGender(opt.id as GenderType)}
                    className={`min-h-[46px] rounded-xl border text-sm font-bold transition-colors ${
                      gender === opt.id
                        ? 'bg-primary-soft border-brand text-brand-on-soft'
                        : 'bg-surface border-line text-ink-2 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="onboard-age" className="block text-xs font-bold text-ink mb-1">
                  Usia (thn)
                </label>
                <input
                  id="onboard-age"
                  type="number"
                  min={12}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-surface border border-line-strong text-base sm:text-sm font-bold text-ink tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="onboard-height" className="block text-xs font-bold text-ink mb-1">
                  Tinggi (cm)
                </label>
                <input
                  id="onboard-height"
                  type="number"
                  min={100}
                  max={230}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-surface border border-line-strong text-base sm:text-sm font-bold text-ink tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="onboard-weight" className="block text-xs font-bold text-ink mb-1">
                  Berat (kg)
                </label>
                <input
                  id="onboard-weight"
                  type="number"
                  step="0.1"
                  min={30}
                  max={250}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-surface border border-line-strong text-base sm:text-sm font-bold text-ink tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="onboard-activity" className="block text-sm font-bold text-ink mb-1.5">
                Seberapa aktif Anda setiap minggu?
              </label>
              <select
                id="onboard-activity"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-xl bg-surface border border-line-strong text-base sm:text-sm text-ink"
              >
                <option value="1.2">Banyak duduk / jarang olahraga</option>
                <option value="1.375">Olahraga ringan 1 sampai 3 hari/minggu</option>
                <option value="1.55">Olahraga rutin 3 sampai 5 hari/minggu</option>
                <option value="1.725">Olahraga berat 6 sampai 7 hari/minggu</option>
                <option value="1.9">Aktivitas fisik sangat berat setiap hari</option>
              </select>
            </div>

            <div className="pt-2 flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Kembali ke langkah 1"
                className="min-h-[48px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-sm inline-flex items-center gap-1"
              >
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Kembali
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-1 min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors"
              >
                Pilih Tujuan
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Goal & Target Preview */}
        {step === 3 && (
          <div className="mt-6 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-ink tracking-tight">
                Apa fokus utama Anda?
              </h1>
              <p className="text-sm text-ink-2 mt-1">
                Anda bisa mengubahnya kapan saja di Pengaturan.
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  id: 'fat_loss',
                  title: 'Turun Berat Badan',
                  desc: 'Mengurangi lemak tubuh secara bertahap dengan defisit kalori aman.',
                },
                {
                  id: 'maintenance',
                  title: 'Jaga Kebugaran & Berat Badan',
                  desc: 'Menjaga energi harian tetap stabil, tidur nyenyak, dan badan bugar.',
                },
                {
                  id: 'muscle_gain',
                  title: 'Tambah Massa Otot & Kekuatan',
                  desc: 'Surplus kalori terukur dengan protein cukup untuk membangun otot.',
                },
              ].map((opt) => {
                const selected = goal === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGoal(opt.id as GoalType)}
                    className={`w-full p-4 rounded-2xl border text-left transition-colors flex items-start justify-between gap-3 ${
                      selected
                        ? 'bg-primary-soft border-brand'
                        : 'bg-surface border-line hover:border-line-strong'
                    }`}
                  >
                    <div>
                      <p className={`text-sm font-extrabold ${selected ? 'text-brand-on-soft' : 'text-ink'}`}>
                        {opt.title}
                      </p>
                      <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">{opt.desc}</p>
                    </div>
                    {selected && (
                      <span className="w-6 h-6 rounded-full bg-brand text-white flex items-center justify-center shrink-0">
                        <Check size={14} weight="bold" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Target Preview */}
            <div className="card-soft rounded-2xl p-4">
              <p className="text-xs font-bold text-ink-2">Perkiraan Target Harian Anda</p>
              <div className="grid grid-cols-3 gap-2 mt-2.5">
                <div>
                  <p className="text-lg font-extrabold text-ink tabular-nums">
                    {previewTargets.targetCalories.toLocaleString('id-ID')}
                  </p>
                  <p className="text-xs text-ink-2">kkal / hari</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-secondary tabular-nums">
                    {previewTargets.targetProteinG} g
                  </p>
                  <p className="text-xs text-ink-2">Protein</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-tertiary tabular-nums">
                    {(previewTargets.targetWaterMl / 1000).toFixed(1)} L
                  </p>
                  <p className="text-xs text-ink-2">Air minum</p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex gap-2.5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[48px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-sm inline-flex items-center gap-1"
              >
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                Kembali
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="flex-1 min-h-[48px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors"
              >
                Mulai Pakai BUGAR
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="w-full max-w-md mx-auto text-xs text-ink-2 text-center mt-8">
        Semua catatan disimpan langsung di perangkat Anda dan dapat disinkronkan ke server rumah bila terhubung.
      </p>
    </div>
  );
};
