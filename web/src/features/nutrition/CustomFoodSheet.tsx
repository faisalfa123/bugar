import React, { useEffect, useState } from 'react';
import { Globe, Sparkle, ArrowCounterClockwise } from '@phosphor-icons/react';
import { FoodItem } from '../../types';
import {
  FoodEstimate,
  estimateFoodNutrition,
  searchOpenFoodFactsOnline,
} from '../../engine/foodEstimator';
import { BottomSheet } from '../../components/ui/BottomSheet';

interface CustomFoodSheetProps {
  isOpen: boolean;
  initialName?: string;
  customFoods?: FoodItem[];
  onClose: () => void;
  onSave: (food: FoodItem) => void;
}

const CATEGORIES = ['Protein', 'Karbohidrat', 'Nabati', 'Sayuran', 'Hidangan', 'Buah', 'Minuman'];

interface ManualFlags {
  category: boolean;
  serving: boolean;
  calories: boolean;
  protein: boolean;
  carbs: boolean;
  fat: boolean;
}

const EMPTY_MANUAL: ManualFlags = {
  category: false,
  serving: false,
  calories: false,
  protein: false,
  carbs: false,
  fat: false,
};

export const CustomFoodSheet: React.FC<CustomFoodSheetProps> = ({
  isOpen,
  initialName = '',
  customFoods = [],
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState('Hidangan');
  const [serving, setServing] = useState('1 porsi');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [manual, setManual] = useState<ManualFlags>(EMPTY_MANUAL);

  const [ghostEstimate, setGhostEstimate] = useState<FoodEstimate | null>(null);
  const [onlineSearching, setOnlineSearching] = useState(false);
  const [onlineNote, setOnlineNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setCategory('Hidangan');
      setServing('1 porsi');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setManual(EMPTY_MANUAL);
      setOnlineNote(null);
      setErrorMsg('');
    }
  }, [isOpen, initialName]);

  // Debounced live offline nutrition estimation as user types
  useEffect(() => {
    if (!isOpen) return;
    const clean = name.trim();
    if (clean.length < 2) {
      setGhostEstimate(null);
      setOnlineNote(null);
      return;
    }

    const timer = setTimeout(() => {
      const est = estimateFoodNutrition(clean, customFoods);
      setGhostEstimate(est);
    }, 110);

    return () => clearTimeout(timer);
  }, [name, isOpen, customFoods]);

  // Effective field display values (manual input takes priority over ghost suggestion)
  const displayCategory = manual.category
    ? category
    : ghostEstimate?.category || category;
  const displayServing = manual.serving
    ? serving
    : ghostEstimate?.serving_size || serving;
  const displayCalories = manual.calories
    ? calories
    : ghostEstimate
    ? String(ghostEstimate.calories)
    : '';
  const displayProtein = manual.protein
    ? protein
    : ghostEstimate
    ? String(ghostEstimate.protein_g)
    : '';
  const displayCarbs = manual.carbs
    ? carbs
    : ghostEstimate
    ? String(ghostEstimate.carbs_g)
    : '';
  const displayFat = manual.fat
    ? fat
    : ghostEstimate
    ? String(ghostEstimate.fat_g)
    : '';

  const isGhostActive = (field: keyof ManualFlags) =>
    !manual[field] && Boolean(ghostEstimate);

  const hasAnyManual =
    manual.calories || manual.protein || manual.carbs || manual.fat || manual.serving || manual.category;

  const handleOnlineSearch = async () => {
    const clean = name.trim();
    if (clean.length < 2 || onlineSearching) return;
    setOnlineSearching(true);
    setOnlineNote(null);
    const res = await searchOpenFoodFactsOnline(clean);
    if (res) {
      setGhostEstimate(res);
      setManual(EMPTY_MANUAL);
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setOnlineNote(`Ditemukan data online untuk "${res.matchedName}".`);
    } else {
      setOnlineNote(
        'Belum ditemukan di database online atau sedang offline. Estimasi lokal Indonesia tetap siap dipakai.'
      );
    }
    setOnlineSearching(false);
  };

  const handleResetToEstimate = () => {
    setManual(EMPTY_MANUAL);
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setCategory(ghostEstimate?.category || 'Hidangan');
    setServing(ghostEstimate?.serving_size || '1 porsi');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const calNum = parseFloat(displayCalories);

    if (!cleanName) {
      setErrorMsg('Tuliskan nama makanan terlebih dahulu.');
      return;
    }
    if (Number.isNaN(calNum) || calNum <= 0) {
      setErrorMsg('Masukkan perkiraan kalori lebih dari 0.');
      return;
    }

    const newFood: FoodItem = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      category: displayCategory,
      serving_size: displayServing.trim() || '1 porsi',
      calories: Math.round(calNum),
      protein_g: Math.max(0, parseFloat(displayProtein) || 0),
      carbs_g: Math.max(0, parseFloat(displayCarbs) || 0),
      fat_g: Math.max(0, parseFloat(displayFat) || 0),
      is_custom: true,
    };

    onSave(newFood);
    setName('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setManual(EMPTY_MANUAL);
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Buat Makanan Sendiri"
      subtitle="Ketik nama makanan (misal: ikan bakar) untuk estimasi kalori dan makro otomatis"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {errorMsg && (
          <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
            {errorMsg}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="cf-name" className="block text-xs font-bold text-ink">
              Nama Makanan atau Minuman *
            </label>
            {name.trim().length >= 2 && (
              <button
                type="button"
                disabled={onlineSearching}
                onClick={handleOnlineSearch}
                className="min-h-[32px] px-2.5 rounded-lg bg-secondary-soft text-secondary text-[11px] font-bold inline-flex items-center gap-1 btn-press disabled:opacity-60"
              >
                <Globe size={13} weight="bold" aria-hidden="true" />
                {onlineSearching ? 'Mencari...' : 'Cari Online'}
              </button>
            )}
          </div>
          <input
            id="cf-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Ikan Bakar Sambal Kecap"
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-sm text-ink"
          />

          {/* Ghost Estimate Status Helper */}
          {ghostEstimate && (
            <div className="mt-2 p-2.5 rounded-xl bg-primary-soft/60 border border-brand/25 flex flex-wrap items-center justify-between gap-2 text-xs animate-pop-in">
              <div className="flex items-start gap-1.5 min-w-0">
                <Sparkle size={14} weight="fill" className="text-brand-on-soft shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-bold text-brand-on-soft">
                    {ghostEstimate.sourceLabel}: ~{ghostEstimate.calories} kkal ({ghostEstimate.protein_g}g P, {ghostEstimate.carbs_g}g K, {ghostEstimate.fat_g}g L)
                  </p>
                  <p className="text-[11px] text-ink-2">
                    Langsung ketuk Simpan atau ubah angka di bawah secara manual.
                  </p>
                </div>
              </div>

              {hasAnyManual && (
                <button
                  type="button"
                  onClick={handleResetToEstimate}
                  className="min-h-[32px] px-2.5 rounded-lg bg-surface text-ink text-[11px] font-bold inline-flex items-center gap-1 border border-line shrink-0"
                >
                  <ArrowCounterClockwise size={12} weight="bold" aria-hidden="true" />
                  Gunakan Estimasi
                </button>
              )}
            </div>
          )}

          {onlineNote && (
            <p className="mt-1.5 text-[11px] font-semibold text-secondary" role="status">
              {onlineNote}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cf-cat" className="block text-xs font-bold text-ink">
                Kategori
              </label>
              {isGhostActive('category') && (
                <span className="text-[10px] font-bold text-ink-2">Estimasi</span>
              )}
            </div>
            <select
              id="cf-cat"
              value={displayCategory}
              onChange={(e) => {
                setCategory(e.target.value);
                setManual((m) => ({ ...m, category: true }));
              }}
              className={`w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border text-base sm:text-sm ${
                isGhostActive('category')
                  ? 'border-dashed border-brand/50 text-ink-2 italic'
                  : 'border-line text-ink'
              }`}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cf-serving" className="block text-xs font-bold text-ink">
                Ukuran Porsi
              </label>
              {isGhostActive('serving') && (
                <span className="text-[10px] font-bold text-ink-2">Estimasi</span>
              )}
            </div>
            <input
              id="cf-serving"
              type="text"
              value={displayServing}
              onChange={(e) => {
                setServing(e.target.value);
                setManual((m) => ({ ...m, serving: true }));
              }}
              placeholder="1 piring / 100g"
              className={`w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border text-base sm:text-sm ${
                isGhostActive('serving')
                  ? 'border-dashed border-brand/50 text-ink-2 italic'
                  : 'border-line text-ink'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cf-calories" className="block text-xs font-bold text-ink">
                Kalori (kkal) *
              </label>
              {isGhostActive('calories') && (
                <span className="text-[10px] font-bold text-brand-text">Estimasi</span>
              )}
            </div>
            <input
              id="cf-calories"
              type="number"
              min="1"
              required
              value={displayCalories}
              onChange={(e) => {
                setCalories(e.target.value);
                setManual((m) => ({ ...m, calories: true }));
              }}
              placeholder="250"
              className={`w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border text-base sm:text-sm font-bold tabular-nums ${
                isGhostActive('calories')
                  ? 'border-dashed border-brand/50 text-ink-2 italic'
                  : 'border-line text-ink'
              }`}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cf-protein" className="block text-xs font-bold text-secondary">
                Protein (gram)
              </label>
              {isGhostActive('protein') && (
                <span className="text-[10px] font-bold text-ink-2">Estimasi</span>
              )}
            </div>
            <input
              id="cf-protein"
              type="number"
              step="0.1"
              min="0"
              value={displayProtein}
              onChange={(e) => {
                setProtein(e.target.value);
                setManual((m) => ({ ...m, protein: true }));
              }}
              placeholder="15"
              className={`w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border text-base sm:text-sm font-bold tabular-nums ${
                isGhostActive('protein')
                  ? 'border-dashed border-brand/50 text-ink-2 italic'
                  : 'border-line text-ink'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cf-carbs" className="block text-xs font-bold text-tertiary">
                Karbohidrat (gram)
              </label>
              {isGhostActive('carbs') && (
                <span className="text-[10px] font-bold text-ink-2">Estimasi</span>
              )}
            </div>
            <input
              id="cf-carbs"
              type="number"
              step="0.1"
              min="0"
              value={displayCarbs}
              onChange={(e) => {
                setCarbs(e.target.value);
                setManual((m) => ({ ...m, carbs: true }));
              }}
              placeholder="30"
              className={`w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border text-base sm:text-sm font-bold tabular-nums ${
                isGhostActive('carbs')
                  ? 'border-dashed border-brand/50 text-ink-2 italic'
                  : 'border-line text-ink'
              }`}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cf-fat" className="block text-xs font-bold text-brand-text">
                Lemak (gram)
              </label>
              {isGhostActive('fat') && (
                <span className="text-[10px] font-bold text-ink-2">Estimasi</span>
              )}
            </div>
            <input
              id="cf-fat"
              type="number"
              step="0.1"
              min="0"
              value={displayFat}
              onChange={(e) => {
                setFat(e.target.value);
                setManual((m) => ({ ...m, fat: true }));
              }}
              placeholder="8"
              className={`w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border text-base sm:text-sm font-bold tabular-nums ${
                isGhostActive('fat')
                  ? 'border-dashed border-brand/50 text-ink-2 italic'
                  : 'border-line text-ink'
              }`}
            />
          </div>
        </div>

        <div className="pt-2 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-sm btn-press"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm btn-press"
          >
            Simpan & Catat Sekarang
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
