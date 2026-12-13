import React, { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { FoodItem, MealType } from '../../types';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { FoodThumb } from './FoodThumb';

interface FoodSearchSheetProps {
  isOpen: boolean;
  onClose: () => void;
  mealType: MealType;
  allFoods: FoodItem[];
  onSelectFood: (food: FoodItem, servingCount: number) => void;
  onOpenCustomFood: (prefillName: string) => void;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Sarapan',
  lunch: 'Makan Siang',
  dinner: 'Makan Malam',
  snack: 'Camilan',
};

const CATEGORIES = ['Semua', 'Karbohidrat', 'Protein', 'Nabati', 'Sayuran', 'Hidangan', 'Buah', 'Minuman'];

export const FoodSearchSheet: React.FC<FoodSearchSheetProps> = ({
  isOpen,
  onClose,
  mealType,
  allFoods,
  onSelectFood,
  onOpenCustomFood,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [portionMultiplier, setPortionMultiplier] = useState<number>(1);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedCategory('Semua');
      setPortionMultiplier(1);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFoods.filter((item) => {
      const matchQ = !q || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
      const matchCat = selectedCategory === 'Semua' || item.category === selectedCategory;
      return matchQ && matchCat;
    });
  }, [allFoods, query, selectedCategory]);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Tambah ke ${MEAL_LABELS[mealType]}`}
      subtitle={`${allFoods.length} menu Indonesia & kustom siap dicatat`}
    >
      <div className="space-y-3">
        <div>
          <label htmlFor="food-search-input" className="sr-only">
            Cari nama makanan
          </label>
          <div className="relative">
            <MagnifyingGlass
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2"
              aria-hidden="true"
            />
            <input
              id="food-search-input"
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nasi, ayam, tempe, soto, telur..."
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink placeholder:text-ink-3"
            />
          </div>
        </div>

        {/* Portion Quick Multiplier */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink-2">Jumlah porsi:</span>
          <div className="flex items-center gap-1">
            {[0.5, 1, 1.5, 2].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setPortionMultiplier(mult)}
                className={`min-h-[36px] px-2.5 rounded-lg font-bold transition-colors ${
                  portionMultiplier === mult
                    ? 'bg-primary-soft text-brand-on-soft'
                    : 'bg-surface-2 text-ink-2 hover:text-ink'
                }`}
              >
                {mult}x
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[38px] px-3 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-ink text-surface'
                  : 'bg-surface-2 text-ink-2 hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="divide-y divide-line max-h-[45dvh] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-ink-2">
                Menu &ldquo;{query}&rdquo; belum ada di daftar.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCustomFood(query);
                }}
                className="mt-3 min-h-[44px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Plus size={15} weight="bold" aria-hidden="true" />
                Buat Makanan Kustom
              </button>
            </div>
          ) : (
            filtered.map((food) => {
              const cals = Math.round(food.calories * portionMultiplier);
              const prot = Math.round(food.protein_g * portionMultiplier * 10) / 10;
              return (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => {
                    onSelectFood(food, portionMultiplier);
                    onClose();
                  }}
                  className="w-full py-2.5 px-1.5 flex items-center justify-between gap-3 text-left hover:bg-surface-2 rounded-xl transition-colors min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FoodThumb name={food.name} imageUrl={food.image_url} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-ink truncate">{food.name}</span>
                        {food.is_custom && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-secondary-soft text-secondary font-semibold shrink-0">
                            Kustom
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-2 truncate">
                        {portionMultiplier !== 1 ? `${portionMultiplier}x · ` : ''}
                        {food.serving_size} · {prot}g protein
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-sm font-extrabold text-brand-text tabular-nums">
                      {cals} kkal
                    </span>
                    <p className="text-[11px] text-ink-2">{food.category}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
          <span className="text-xs text-ink-2">Tidak ketemu?</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCustomFood('');
            }}
            className="min-h-[40px] px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center gap-1"
          >
            <Plus size={14} weight="bold" aria-hidden="true" />
            Tambah Makanan Sendiri
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
