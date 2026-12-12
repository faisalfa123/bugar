import React, { useState } from 'react';
import { ForkKnife, Play, CheckCircle, Compass } from '@phosphor-icons/react';
import { solveMastermindRecommendation } from '../../engine/mastermindEngine';

interface MastermindSectionProps {
  remainingCalories: number;
  remainingProtein: number;
  onApplyFoods: (
    items: { name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number; portion: string }[]
  ) => void;
  onStartWorkout: (programId: string) => void;
}

export const MastermindSection: React.FC<MastermindSectionProps> = ({
  remainingCalories,
  remainingProtein,
  onApplyFoods,
  onStartWorkout,
}) => {
  const [location, setLocation] = useState<'Rumah' | 'Gym'>('Rumah');
  const [timeAvailable, setTimeAvailable] = useState<number>(15);
  const [applied, setApplied] = useState(false);

  const rec = solveMastermindRecommendation({
    remainingCalories,
    remainingProteinG: remainingProtein,
    timeAvailableMinutes: timeAvailable,
    preferredLocation: location,
  });

  const handleApply = () => {
    onApplyFoods(rec.recommended_foods);
    setApplied(true);
    setTimeout(() => setApplied(false), 3000);
  };

  return (
    <section className="card-surface rounded-2xl p-4 sm:p-5" aria-label="Saran Menu dan Latihan Hari Ini">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
            <Compass size={20} weight="bold" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-ink tracking-tight">Saran Hari Ini</h3>
            <p className="text-xs text-ink-2">
              Disesuaikan dengan sisa kuota makan dan waktu luang Anda
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-surface-2 p-1 gap-1" role="group" aria-label="Lokasi latihan">
          {(['Rumah', 'Gym'] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocation(loc)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                location === loc
                  ? 'bg-brand text-white'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              Di {loc}
            </button>
          ))}
        </div>
      </div>

      {/* Time Chips */}
      <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <span className="text-xs font-semibold text-ink-2 shrink-0 mr-1">Waktu luang:</span>
        {[7, 15, 30, 45].map((mins) => (
          <button
            key={mins}
            type="button"
            onClick={() => setTimeAvailable(mins)}
            className={`min-h-[38px] px-3 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
              timeAvailable === mins
                ? 'bg-ink text-surface'
                : 'bg-surface-2 text-ink-2 hover:text-ink'
            }`}
          >
            {mins} menit
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Menu Saran */}
        <div className="rounded-xl bg-surface-2 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-secondary inline-flex items-center gap-1.5">
                <ForkKnife size={15} weight="bold" aria-hidden="true" />
                Kombinasi Menu Pas
              </span>
              <span className="text-xs font-extrabold text-ink tabular-nums">
                {Math.round(rec.total_calories)} kkal
              </span>
            </div>

            <div className="mt-2.5 divide-y divide-line">
              {rec.recommended_foods.map((food, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">{food.name}</p>
                    <p className="text-ink-2">{food.portion}</p>
                  </div>
                  <span className="font-bold text-ink tabular-nums shrink-0">
                    {Math.round(food.calories)} kkal · {food.protein_g}g P
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleApply}
            disabled={applied}
            className="w-full min-h-[44px] px-3 rounded-xl bg-surface hover:bg-surface-3 border border-line text-ink font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <CheckCircle size={16} weight="bold" className={applied ? 'text-success' : ''} aria-hidden="true" />
            <span>{applied ? 'Sudah Dicatat ke Jurnal Makan' : 'Catat Menu Ini ke Jurnal'}</span>
          </button>
        </div>

        {/* Latihan Saran */}
        {rec.recommended_fat_burner && (
          <div className="rounded-xl bg-surface-2 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-brand-text">
                  Latihan Rekomendasi
                </span>
                <span className="text-xs font-extrabold text-brand-text tabular-nums">
                  ~{rec.recommended_fat_burner.est_calories_burned} kkal
                </span>
              </div>

              <h4 className="text-base font-extrabold text-ink mt-2">
                {rec.recommended_fat_burner.title}
              </h4>
              <p className="text-xs text-ink-2 mt-1">
                {rec.recommended_fat_burner.duration_minutes} menit · Di {rec.recommended_fat_burner.location} · Tingkat {rec.recommended_fat_burner.intensity}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onStartWorkout(rec.recommended_fat_burner!.id)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Play size={15} weight="fill" aria-hidden="true" />
              <span>Mulai Latihan Ini</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
