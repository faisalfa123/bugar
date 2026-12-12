import React, { useState, useEffect } from 'react';
import { FoodItem } from '../../types';
import { BottomSheet } from '../../components/ui/BottomSheet';

interface CustomFoodSheetProps {
  isOpen: boolean;
  initialName?: string;
  onClose: () => void;
  onSave: (food: FoodItem) => void;
}

const CATEGORIES = ['Protein', 'Karbohidrat', 'Nabati', 'Sayuran', 'Hidangan', 'Buah', 'Minuman'];

export const CustomFoodSheet: React.FC<CustomFoodSheetProps> = ({
  isOpen,
  initialName = '',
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
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setErrorMsg('');
    }
  }, [isOpen, initialName]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const calNum = parseFloat(calories);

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
      category,
      serving_size: serving.trim() || '1 porsi',
      calories: calNum,
      protein_g: Math.max(0, parseFloat(protein) || 0),
      carbs_g: Math.max(0, parseFloat(carbs) || 0),
      fat_g: Math.max(0, parseFloat(fat) || 0),
      is_custom: true,
    };

    onSave(newFood);
    setName('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Buat Makanan Sendiri"
      subtitle="Menu ini tersimpan di perangkat Anda untuk dipakai lagi kapan saja"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {errorMsg && (
          <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
            {errorMsg}
          </div>
        )}

        <div>
          <label htmlFor="cf-name" className="block text-xs font-bold text-ink mb-1">
            Nama Makanan atau Minuman *
          </label>
          <input
            id="cf-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Nasi Goreng Kampung"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="cf-cat" className="block text-xs font-bold text-ink mb-1">
              Kategori
            </label>
            <select
              id="cf-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-sm text-ink"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cf-serving" className="block text-xs font-bold text-ink mb-1">
              Ukuran Porsi
            </label>
            <input
              id="cf-serving"
              type="text"
              value={serving}
              onChange={(e) => setServing(e.target.value)}
              placeholder="1 piring / 100g"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="cf-calories" className="block text-xs font-bold text-ink mb-1">
              Kalori (kkal) *
            </label>
            <input
              id="cf-calories"
              type="number"
              min="1"
              required
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              placeholder="250"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm font-bold text-ink tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cf-protein" className="block text-xs font-bold text-secondary mb-1">
              Protein (gram)
            </label>
            <input
              id="cf-protein"
              type="number"
              step="0.1"
              min="0"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              placeholder="15"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm font-bold text-ink tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="cf-carbs" className="block text-xs font-bold text-tertiary mb-1">
              Karbohidrat (gram)
            </label>
            <input
              id="cf-carbs"
              type="number"
              step="0.1"
              min="0"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              placeholder="30"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm font-bold text-ink tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="cf-fat" className="block text-xs font-bold text-brand-text mb-1">
              Lemak (gram)
            </label>
            <input
              id="cf-fat"
              type="number"
              step="0.1"
              min="0"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              placeholder="8"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-sm font-bold text-ink tabular-nums"
            />
          </div>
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
            className="flex-1 min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors"
          >
            Simpan & Catat Sekarang
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
