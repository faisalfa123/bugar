import React, { useMemo, useState } from 'react';
import { MagnifyingGlass, Play } from '@phosphor-icons/react';
import { EXERCISE_GUIDES, ExerciseGuide } from '../../data/exerciseGuides';

interface ExerciseGuideSectionProps {
  onSelectGuide: (guide: ExerciseGuide) => void;
}

const CATEGORIES = [
  'Semua',
  'Dada',
  'Kaki',
  'Punggung',
  'Core',
  'Lengan',
  'Kardio & Lari',
  'Senam & Fleksibilitas',
  'Sepeda & Renang',
];

export const ExerciseGuideSection: React.FC<ExerciseGuideSectionProps> = ({
  onSelectGuide,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Semua');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISE_GUIDES.filter((g) => {
      const mQuery =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      const mCat = category === 'Semua' || g.category === category;
      return mQuery && mCat;
    });
  }, [query, category]);

  return (
    <div className="space-y-4">
      <div className="card-surface rounded-2xl p-4 space-y-3">
        <div>
          <h3 className="text-base font-extrabold text-ink">Panduan Video Gerakan</h3>
          <p className="text-xs text-ink-2 mt-0.5">
            Video lokal siap putar tanpa internet, lengkap dengan posisi tubuh yang benar dan otot yang dilatih.
          </p>
        </div>

        <div className="relative">
          <label htmlFor="guide-search" className="sr-only">
            Cari panduan gerakan
          </label>
          <MagnifyingGlass
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2"
            aria-hidden="true"
          />
          <input
            id="guide-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari gerakan, misalnya squat, plank, push up..."
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-surface-2 border border-line text-sm text-ink placeholder:text-ink-3"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-3 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                category === cat ? 'bg-ink text-surface' : 'bg-surface-2 text-ink-2 hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface rounded-2xl p-6 text-center">
          <p className="text-sm text-ink-2">Gerakan &ldquo;{query}&rdquo; tidak ditemukan.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => onSelectGuide(guide)}
              className="card-surface rounded-2xl p-4 text-left hover:border-line-strong transition-colors flex items-center gap-4"
            >
              <img
                src={guide.posterUrl}
                alt={guide.name}
                width={84}
                height={64}
                className="w-20 h-16 rounded-xl object-cover bg-surface-2 border border-line shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-ink truncate">{guide.name}</h4>
                  <span className="text-xs font-bold text-brand-text shrink-0 inline-flex items-center gap-1">
                    <Play size={12} weight="fill" aria-hidden="true" />
                    Putar
                  </span>
                </div>
                <p className="text-xs text-ink-2 mt-0.5">
                  {guide.category} · Tingkat {guide.difficulty}
                </p>
                <p className="text-xs text-ink-2 line-clamp-2 mt-1">{guide.description}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
