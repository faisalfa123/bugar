import React, { useMemo, useState } from 'react';
import { Plus, Trash, Coffee, Sun, Moon, BowlFood } from '@phosphor-icons/react';
import { UserProfile, FoodLog, MealType, FoodItem } from '../../types';
import { INDONESIAN_FOODS } from '../../data/indonesianFoods';
import { getLocalDateStr } from '../../hooks/useBugarData';
import { MacroDonut } from '../../components/ui/MacroDonut';
import { FoodThumb } from './FoodThumb';
import { FoodSearchSheet } from './FoodSearchSheet';
import { CustomFoodSheet } from './CustomFoodSheet';

interface NutritionViewProps {
  profile: UserProfile;
  todayFoodLogs: FoodLog[];
  customFoods: FoodItem[];
  onAddFoodLog: (log: Omit<FoodLog, 'id' | 'updated_at'>) => void;
  onDeleteFoodLog: (id: string) => void;
  onAddCustomFood: (food: FoodItem) => void;
}

const MEAL_SECTIONS: { type: MealType; title: string; Icon: React.ElementType }[] = [
  { type: 'breakfast', title: 'Sarapan', Icon: Coffee },
  { type: 'lunch', title: 'Makan Siang', Icon: Sun },
  { type: 'dinner', title: 'Makan Malam', Icon: Moon },
  { type: 'snack', title: 'Camilan', Icon: BowlFood },
];

export const NutritionView: React.FC<NutritionViewProps> = ({
  profile,
  todayFoodLogs,
  customFoods,
  onAddFoodLog,
  onDeleteFoodLog,
  onAddCustomFood,
}) => {
  const [activeMealType, setActiveMealType] = useState<MealType>('breakfast');
  const [searchOpen, setSearchOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customPrefill, setCustomPrefill] = useState('');

  const allFoods = useMemo(() => [...customFoods, ...INDONESIAN_FOODS], [customFoods]);

  const totals = useMemo(() => {
    return todayFoodLogs.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: acc.protein + item.protein_g,
        carbs: acc.carbs + item.carbs_g,
        fat: acc.fat + item.fat_g,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [todayFoodLogs]);

  const remaining = Math.round(profile.target_calories - totals.calories);

  const handleSelectFood = (food: FoodItem, servingCount: number) => {
    onAddFoodLog({
      user_id: profile.id,
      date: getLocalDateStr(),
      meal_type: activeMealType,
      food_name: food.name,
      serving_count: servingCount,
      serving_unit: servingCount === 1 ? food.serving_size : `${servingCount}x (${food.serving_size})`,
      calories: Math.round(food.calories * servingCount),
      protein_g: Math.round(food.protein_g * servingCount * 10) / 10,
      carbs_g: Math.round(food.carbs_g * servingCount * 10) / 10,
      fat_g: Math.round(food.fat_g * servingCount * 10) / 10,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-ink tracking-tight">Catatan Makan Hari Ini</h2>
          <p className="text-sm text-ink-2 mt-0.5">
            {remaining >= 0
              ? `Sisa kuota kalori hari ini ${remaining.toLocaleString('id-ID')} kkal.`
              : `Melebihi target harian ${Math.abs(remaining).toLocaleString('id-ID')} kkal.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveMealType('lunch');
            setSearchOpen(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center gap-1.5 btn-press"
        >
          <Plus size={16} weight="bold" aria-hidden="true" />
          Catat Makanan
        </button>
      </div>

      <MacroDonut
        calories={totals.calories}
        targetCalories={profile.target_calories}
        proteinG={totals.protein}
        carbsG={totals.carbs}
        fatG={totals.fat}
      />

      {/* 4 Meal Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MEAL_SECTIONS.map(({ type, title, Icon }, sectionIdx) => {
          const items = todayFoodLogs.filter((item) => item.meal_type === type);
          const sectionCal = items.reduce((sum, item) => sum + item.calories, 0);

          return (
            <section
              key={type}
              style={{ '--stagger-i': sectionIdx } as React.CSSProperties}
              className="stagger-item card-surface rounded-2xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-surface-2 text-ink flex items-center justify-center shrink-0">
                      <Icon size={20} weight="bold" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-ink">{title}</h3>
                      <p className="text-xs text-ink-2 tabular-nums">
                        {items.length} menu · {Math.round(sectionCal)} kkal
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveMealType(type);
                      setSearchOpen(true);
                    }}
                    aria-label={`Tambah makanan ke ${title}`}
                    className="min-h-[44px] px-3 rounded-xl bg-primary-soft text-brand-on-soft font-bold text-xs inline-flex items-center gap-1 hover:opacity-90 btn-press"
                  >
                    <Plus size={14} weight="bold" aria-hidden="true" />
                    Tambah
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="text-sm text-ink-2 py-5 text-center">
                    Belum ada catatan untuk {title.toLowerCase()}.
                  </p>
                ) : (
                  <div className="divide-y divide-line mt-1">
                    {items.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <FoodThumb name={item.food_name} />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">{item.food_name}</p>
                            <p className="text-xs text-ink-2 truncate">
                              {item.serving_unit} · {item.protein_g}g P · {item.carbs_g}g K · {item.fat_g}g L
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-sm font-extrabold text-ink tabular-nums mr-1">
                            {Math.round(item.calories)} kkal
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteFoodLog(item.id)}
                            aria-label={`Hapus ${item.food_name}`}
                            className="w-11 h-11 rounded-xl text-ink-2 hover:text-danger hover:bg-danger-soft flex items-center justify-center btn-press"
                          >
                            <Trash size={17} weight="regular" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <FoodSearchSheet
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        mealType={activeMealType}
        allFoods={allFoods}
        onSelectFood={handleSelectFood}
        onOpenCustomFood={(prefill) => {
          setCustomPrefill(prefill);
          setCustomOpen(true);
        }}
      />

      <CustomFoodSheet
        isOpen={customOpen}
        initialName={customPrefill}
        customFoods={customFoods}
        onClose={() => setCustomOpen(false)}
        onSave={(newFood) => {
          onAddCustomFood(newFood);
          handleSelectFood(newFood, 1);
        }}
      />
    </div>
  );
};
