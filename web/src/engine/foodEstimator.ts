import { FoodItem } from '../types';
import { INDONESIAN_FOODS } from '../data/indonesianFoods';

export interface FoodEstimate {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  category: string;
  serving_size: string;
  confidence: 'tinggi' | 'sedang';
  source: 'lokal' | 'online';
  sourceLabel: string;
  matchedName: string;
}

interface BaseNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: string;
  serving: string;
}

const BASE_INGREDIENTS: { keys: string[]; base: BaseNutrition }[] = [
  { keys: ['ikan', 'nila', 'gurame', 'lele', 'kembung', 'kakap', 'bandeng', 'patin', 'kerapu', 'tongkol', 'cakalang', 'tuna', 'salmon', 'bawal'], base: { calories: 165, protein: 28, carbs: 1, fat: 4.5, category: 'Protein', serving: '1 potong / 150g' } },
  { keys: ['udang', 'cumi', 'kerang', 'kepiting', 'seafood'], base: { calories: 120, protein: 22, carbs: 2, fat: 2.2, category: 'Protein', serving: '100g' } },
  { keys: ['dada ayam', 'dada'], base: { calories: 170, protein: 32, carbs: 0, fat: 3.8, category: 'Protein', serving: '120g' } },
  { keys: ['ayam', 'bebek', 'unggas'], base: { calories: 195, protein: 24, carbs: 1, fat: 10, category: 'Protein', serving: '1 potong (120g)' } },
  { keys: ['sapi', 'daging', 'steak', 'iga', 'buntut', 'kambing', 'empal', 'rendang'], base: { calories: 215, protein: 23, carbs: 2, fat: 12.5, category: 'Protein', serving: '1 potong (100g)' } },
  { keys: ['telur', 'omelet', 'dadar', 'ceplok'], base: { calories: 82, protein: 6.5, carbs: 0.7, fat: 5.8, category: 'Protein', serving: '1 butir' } },
  { keys: ['tempe'], base: { calories: 155, protein: 14.5, carbs: 9, fat: 5.5, category: 'Nabati', serving: '2 potong (100g)' } },
  { keys: ['tahu'], base: { calories: 105, protein: 10, carbs: 3, fat: 5.5, category: 'Nabati', serving: '2 potong (120g)' } },
  { keys: ['nasi'], base: { calories: 150, protein: 3, carbs: 32, fat: 0.6, category: 'Karbohidrat', serving: '1 porsi (120g)' } },
  { keys: ['mie', 'mi ', 'bakmi', 'bihun', 'kwetiau', 'pasta', 'spaghetti'], base: { calories: 250, protein: 8, carbs: 42, fat: 5, category: 'Hidangan', serving: '1 porsi' } },
  { keys: ['bubur'], base: { calories: 210, protein: 8, carbs: 32, fat: 5, category: 'Hidangan', serving: '1 mangkuk' } },
  { keys: ['soto', 'sop', 'sup', 'rawon', 'bakso'], base: { calories: 235, protein: 16, carbs: 16, fat: 11, category: 'Hidangan', serving: '1 mangkuk' } },
  { keys: ['sate'], base: { calories: 215, protein: 22, carbs: 8, fat: 10, category: 'Hidangan', serving: '5 tusuk' } },
  { keys: ['roti', 'burger', 'sandwich', 'toast', 'pizza'], base: { calories: 220, protein: 7.5, carbs: 32, fat: 6.5, category: 'Karbohidrat', serving: '1 porsi' } },
  { keys: ['kentang', 'ubi', 'singkong', 'jagung', 'oat'], base: { calories: 135, protein: 3, carbs: 29, fat: 0.6, category: 'Karbohidrat', serving: '150g' } },
  { keys: ['sayur', 'kangkung', 'bayam', 'brokoli', 'sawi', 'capcay', 'buncis', 'terong', 'labu', 'kacang panjang'], base: { calories: 75, protein: 3, carbs: 10, fat: 2.5, category: 'Sayuran', serving: '1 porsi (150g)' } },
  { keys: ['pisang', 'apel', 'pepaya', 'mangga', 'jeruk', 'melon', 'semangka', 'buah', 'naga', 'nanas', 'jambu', 'anggur', 'pir'], base: { calories: 85, protein: 1.1, carbs: 21, fat: 0.3, category: 'Buah', serving: '1 porsi (150g)' } },
  { keys: ['alpukat'], base: { calories: 165, protein: 2, carbs: 9, fat: 14.5, category: 'Buah', serving: '100g' } },
  { keys: ['kopi', 'coffee', 'latte', 'americano', 'espresso'], base: { calories: 75, protein: 2, carbs: 10, fat: 2.5, category: 'Minuman', serving: '250ml (1 cup)' } },
  { keys: ['teh', 'tea', 'matcha'], base: { calories: 55, protein: 0.5, carbs: 13, fat: 0.3, category: 'Minuman', serving: '250ml (1 gelas)' } },
  { keys: ['susu', 'milk', 'yogurt', 'yakult'], base: { calories: 130, protein: 8, carbs: 12, fat: 5.5, category: 'Minuman', serving: '250ml' } },
  { keys: ['jus', 'smoothie', 'juice'], base: { calories: 145, protein: 1.8, carbs: 32, fat: 1, category: 'Minuman', serving: '250ml (1 gelas)' } },
  { keys: ['martabak', 'kue', 'cake', 'donat', 'bolu', 'brownies', 'biskuit', 'coklat', 'cokelat', 'es krim'], base: { calories: 255, protein: 4.5, carbs: 33, fat: 11.5, category: 'Hidangan', serving: '1 potong (80g)' } },
  { keys: ['kerupuk', 'keripik', 'kripik'], base: { calories: 125, protein: 1.5, carbs: 18, fat: 5, category: 'Hidangan', serving: '30g' } },
  { keys: ['sambal', 'saus'], base: { calories: 40, protein: 0.8, carbs: 3, fat: 2.8, category: 'Hidangan', serving: '1 sdm (20g)' } },
];

const COOKING_TOKENS = [
  'bakar',
  'panggang',
  'grill',
  'goreng',
  'tepung',
  'crispy',
  'krispi',
  'geprek',
  'penyet',
  'rebus',
  'kukus',
  'pepes',
  'santan',
  'gulai',
  'opor',
  'rendang',
  'lodeh',
  'kuah',
  'sop',
  'bening',
  'balado',
  'rica',
  'kecap',
  'manis',
  'tawar',
];

function extractQuantityMultiplier(text: string): { multiplier: number; cleaned: string } {
  const lower = text.toLowerCase().trim();
  if (lower.startsWith('setengah ')) {
    return { multiplier: 0.5, cleaned: lower.replace(/^setengah\s+(porsi|butir|potong|gelas|ekor|buah)?\s*/, '') };
  }
  const gramMatch = lower.match(/^(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram)\s+(.+)$/);
  if (gramMatch) {
    const grams = parseFloat(gramMatch[1].replace(',', '.'));
    if (grams > 0 && grams <= 1000) {
      return { multiplier: grams / 100, cleaned: gramMatch[2] };
    }
  }
  const countMatch = lower.match(/^(\d+(?:[.,]\d+)?)\s*(?:porsi|piring|mangkuk|butir|potong|ekor|buah|tusuk|gelas|cup|lembar|x)?\s+(.+)$/);
  if (countMatch) {
    const qty = parseFloat(countMatch[1].replace(',', '.'));
    if (qty > 0 && qty <= 20) {
      return { multiplier: qty, cleaned: countMatch[2] };
    }
  }
  return { multiplier: 1, cleaned: lower };
}

function roundOne(val: number): number {
  return Math.max(0, Math.round(val * 10) / 10);
}

/**
 * Fast <5ms offline Indonesian food + cooking-method estimator for custom food Ghost Inputs.
 */
export function estimateFoodNutrition(
  rawInput: string,
  customFoods: FoodItem[] = []
): FoodEstimate | null {
  const trimmed = rawInput.trim();
  if (trimmed.length < 2) return null;

  const { multiplier, cleaned } = extractQuantityMultiplier(trimmed);
  const queryNorm = cleaned
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!queryNorm) return null;

  const queryTokens = queryNorm.split(' ').filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return null;

  // 1. Score matches in catalog (user custom foods + 168 Indonesian foods)
  const catalog = [...customFoods, ...INDONESIAN_FOODS];
  let bestItem: FoodItem | null = null;
  let bestScore = 0;

  const queryCookModifiers = COOKING_TOKENS.filter((m) => queryTokens.includes(m));

  for (const item of catalog) {
    const itemLower = item.name.toLowerCase();
    const itemClean = itemLower.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const itemTokens = itemClean.split(' ');

    if (itemClean === queryNorm) {
      bestItem = item;
      bestScore = 100;
      break;
    }

    let score = 0;
    if (itemClean.startsWith(queryNorm)) {
      score += 40;
    } else if (itemClean.includes(queryNorm)) {
      score += 28;
    }

    let matchedCount = 0;
    for (const qt of queryTokens) {
      if (itemTokens.some((it) => it === qt)) {
        matchedCount++;
        score += 18;
      } else if (itemTokens.some((it) => it.includes(qt) || (qt.length >= 4 && qt.includes(it)))) {
        matchedCount++;
        score += 10;
      }
    }

    // Penalize mismatches on cooking method (e.g. "ikan bakar" shouldn't strongly win over "ikan goreng")
    for (const cm of queryCookModifiers) {
      if (itemTokens.includes(cm)) {
        score += 16;
      } else {
        score -= 12;
      }
    }

    if (matchedCount === queryTokens.length && queryTokens.length >= 2) {
      score += 15;
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  if (bestItem && bestScore >= 32) {
    return {
      calories: Math.max(1, Math.round(bestItem.calories * multiplier)),
      protein_g: roundOne(bestItem.protein_g * multiplier),
      carbs_g: roundOne(bestItem.carbs_g * multiplier),
      fat_g: roundOne(bestItem.fat_g * multiplier),
      category: bestItem.category,
      serving_size: multiplier !== 1 ? `${multiplier}x (${bestItem.serving_size})` : bestItem.serving_size,
      confidence: bestScore >= 48 ? 'tinggi' : 'sedang',
      source: 'lokal',
      sourceLabel: 'Estimasi otomatis (database lokal)',
      matchedName: bestItem.name,
    };
  }

  // 2. Compositional Base Ingredient + Cooking Method Modifier Engine
  let matchedBase: BaseNutrition | null = null;
  for (const entry of BASE_INGREDIENTS) {
    if (entry.keys.some((k) => queryNorm.includes(k))) {
      matchedBase = { ...entry.base };
      break;
    }
  }

  if (!matchedBase) {
    // Fallback general dish heuristic
    if (queryNorm.includes('es ') || queryNorm.includes('minum')) {
      matchedBase = { calories: 135, protein: 1.5, carbs: 28, fat: 1.5, category: 'Minuman', serving: '250ml (1 gelas)' };
    } else if (queryNorm.length >= 3) {
      matchedBase = { calories: 220, protein: 10, carbs: 26, fat: 8, category: 'Hidangan', serving: '1 porsi' };
    } else {
      return null;
    }
  }

  // Apply realistic cooking-method / seasoning modifiers
  let { calories, protein, carbs, fat, category, serving } = matchedBase;
  let methodNote = 'perkiraan porsi';

  if (queryNorm.includes('bakar') || queryNorm.includes('panggang') || queryNorm.includes('grill')) {
    calories = Math.round(calories * 1.12 + 15);
    carbs += 2;
    fat += 2;
    methodNote = 'metode bakar/panggang';
  } else if (queryNorm.includes('tepung') || queryNorm.includes('crispy') || queryNorm.includes('krispi') || queryNorm.includes('geprek')) {
    calories += 135;
    carbs += 14;
    fat += 12;
    methodNote = 'goreng tepung/geprek';
  } else if (queryNorm.includes('goreng') || queryNorm.includes('penyet')) {
    calories += 85;
    fat += 9;
    carbs += 2;
    methodNote = 'metode goreng';
  } else if (queryNorm.includes('santan') || queryNorm.includes('gulai') || queryNorm.includes('opor') || queryNorm.includes('kari') || queryNorm.includes('lodeh')) {
    calories += 110;
    fat += 10;
    carbs += 4;
    methodNote = 'kuah santan';
  } else if (queryNorm.includes('kuah') || queryNorm.includes('sop') || queryNorm.includes('bening') || queryNorm.includes('asam')) {
    calories += 25;
    carbs += 3;
    fat += 1;
    methodNote = 'kuah bening';
  } else if (queryNorm.includes('rebus') || queryNorm.includes('kukus') || queryNorm.includes('tim') || queryNorm.includes('pepes')) {
    methodNote = 'rebus/kukus';
  }

  if (queryNorm.includes('balado') || queryNorm.includes('rica') || queryNorm.includes('kecap') || queryNorm.includes('asam manis') || queryNorm.includes('teriyaki')) {
    calories += 50;
    carbs += 6;
    fat += 3.5;
  }

  if (queryNorm.includes('tawar') || queryNorm.includes('tanpa gula') || queryNorm.includes('plain')) {
    if (category === 'Minuman') {
      calories = Math.max(1, calories - 60);
      carbs = Math.max(0, carbs - 14);
    }
  } else if (
    queryNorm.includes('manis') ||
    queryNorm.includes('gula aren') ||
    queryNorm.includes('boba') ||
    queryNorm.includes('keju') ||
    queryNorm.includes('kental')
  ) {
    calories += 75;
    carbs += 15;
    fat += category === 'Minuman' ? 2.5 : 3.5;
  }

  return {
    calories: Math.max(1, Math.round(calories * multiplier)),
    protein_g: roundOne(protein * multiplier),
    carbs_g: roundOne(carbs * multiplier),
    fat_g: roundOne(fat * multiplier),
    category,
    serving_size: multiplier !== 1 ? `${multiplier}x (${serving})` : serving,
    confidence: 'sedang',
    source: 'lokal',
    sourceLabel: `Estimasi otomatis (${methodNote})`,
    matchedName: trimmed,
  };
}

/**
 * Browser-side optional lookup to public Open Food Facts search API for packaged/global items.
 * Never throws; returns null gracefully when offline, timed out, or no hit.
 */
export async function searchOpenFoodFactsOnline(query: string): Promise<FoodEstimate | null> {
  const clean = query.trim();
  if (clean.length < 2) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      clean
    )}&search_simple=1&action=process&json=1&page_size=5&fields=product_name,nutriments,serving_size`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const products = Array.isArray(data?.products) ? data.products : [];

    for (const prod of products) {
      const n = prod?.nutriments;
      if (!n) continue;
      const cal =
        Number(n['energy-kcal_serving']) ||
        Number(n['energy-kcal_100g']) ||
        Number(n['energy-kcal']);
      if (!cal || Number.isNaN(cal) || cal <= 0) continue;

      const useServing = Boolean(n['energy-kcal_serving']);
      const prot =
        Number(useServing ? n.proteins_serving : n.proteins_100g) ||
        Number(n.proteins_100g) ||
        0;
      const carb =
        Number(useServing ? n.carbohydrates_serving : n.carbohydrates_100g) ||
        Number(n.carbohydrates_100g) ||
        0;
      const fat =
        Number(useServing ? n.fat_serving : n.fat_100g) ||
        Number(n.fat_100g) ||
        0;

      return {
        calories: Math.round(cal),
        protein_g: roundOne(prot),
        carbs_g: roundOne(carb),
        fat_g: roundOne(fat),
        category: 'Hidangan',
        serving_size: prod.serving_size || (useServing ? '1 saji' : '100g'),
        confidence: 'tinggi',
        source: 'online',
        sourceLabel: 'Data Open Food Facts (online)',
        matchedName: prod.product_name || clean,
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
