import React, { useState, useMemo } from 'react';
import { Play, Clock, Flame, MapPin } from '@phosphor-icons/react';
import { FAT_BURNER_PROGRAMS } from '../../data/fatBurnerPrograms';
import { FatBurnerProgram } from '../../types';

interface FatBurnerSectionProps {
  onStartProgram: (program: FatBurnerProgram) => void;
}

export const FatBurnerSection: React.FC<FatBurnerSectionProps> = ({ onStartProgram }) => {
  const [location, setLocation] = useState<'Semua' | 'Rumah' | 'Gym'>('Semua');
  const [duration, setDuration] = useState<number | 'Semua'>('Semua');
  const [intensity, setIntensity] = useState<string>('Semua');

  const filtered = useMemo(() => {
    return FAT_BURNER_PROGRAMS.filter((p) => {
      const mLoc = location === 'Semua' || p.location === location;
      const mDur = duration === 'Semua' || p.durationMinutes === duration;
      const mInt = intensity === 'Semua' || p.intensity === intensity;
      return mLoc && mDur && mInt;
    });
  }, [location, duration, intensity]);

  return (
    <div className="space-y-4">
      <div className="card-surface rounded-2xl p-4 space-y-3">
        <div>
          <h3 className="text-base font-extrabold text-ink">Program Latihan Cepat</h3>
          <p className="text-xs text-ink-2 mt-0.5">
            Pilih durasi dan lokasi. Ikuti panduan suara dan hitung mundur otomatis.
          </p>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {(['Semua', 'Rumah', 'Gym'] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocation(loc)}
              className={`min-h-[38px] px-3 rounded-full text-xs font-bold transition-colors ${
                location === loc
                  ? 'bg-ink text-surface'
                  : 'bg-surface-2 text-ink-2 hover:text-ink'
              }`}
            >
              {loc === 'Semua' ? 'Semua Lokasi' : `Di ${loc}`}
            </button>
          ))}

          {(['Semua', 7, 15, 30, 45] as const).map((dur) => (
            <button
              key={String(dur)}
              type="button"
              onClick={() => setDuration(dur)}
              className={`min-h-[38px] px-3 rounded-full text-xs font-bold transition-colors ${
                duration === dur
                  ? 'bg-primary-soft text-brand-on-soft'
                  : 'bg-surface-2 text-ink-2 hover:text-ink'
              }`}
            >
              {dur === 'Semua' ? 'Semua Durasi' : `${dur} mnt`}
            </button>
          ))}

          {(['Semua', 'Pemula', 'Menengah', 'Intens'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setIntensity(lvl)}
              className={`min-h-[38px] px-3 rounded-full text-xs font-bold transition-colors ${
                intensity === lvl
                  ? 'bg-secondary-soft text-secondary'
                  : 'bg-surface-2 text-ink-2 hover:text-ink'
              }`}
            >
              {lvl === 'Semua' ? 'Semua Tingkat' : lvl}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface rounded-2xl p-6 text-center">
          <p className="text-sm text-ink-2">
            Tidak ada program yang cocok dengan filter tersebut.
          </p>
          <button
            type="button"
            onClick={() => {
              setLocation('Semua');
              setDuration('Semua');
              setIntensity('Semua');
            }}
            className="mt-3 min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs"
          >
            Tampilkan Semua Program
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((prog) => {
            const levelBadge =
              prog.intensity === 'Intens'
                ? 'bg-danger-soft text-danger'
                : prog.intensity === 'Menengah'
                ? 'bg-warning-soft text-warning'
                : 'bg-success-soft text-success';

            return (
              <article key={prog.id} className="card-surface rounded-2xl p-4 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-2">
                      <MapPin size={14} weight="bold" aria-hidden="true" />
                      Di {prog.location}
                    </span>
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${levelBadge}`}>
                      {prog.intensity}
                    </span>
                  </div>

                  <h4 className="text-base font-extrabold text-ink mt-2.5">{prog.title}</h4>
                  <p className="text-xs text-ink-2 mt-1 leading-relaxed">{prog.subtitle}</p>

                  <div className="mt-3 pt-3 border-t border-line flex items-center justify-between text-xs text-ink-2 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      <Clock size={14} weight="bold" aria-hidden="true" />
                      {prog.durationMinutes} mnt
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-brand-text">
                      <Flame size={14} weight="bold" aria-hidden="true" />
                      ~{prog.caloriesBurnedEst} kkal
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartProgram(prog)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Play size={15} weight="fill" aria-hidden="true" />
                  Mulai Latihan
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
