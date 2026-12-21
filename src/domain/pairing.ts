/*
 * "Ate with this": foods that usually go on the same plate, so a whole meal is one tap each.
 * Your own history comes first (what you logged together before), then common Bangladeshi pairings.
 */
import type { DayLog, Food } from '../types';

const BY_ID: Record<string, string[]> = {
  rice: ['masoor_dal', 'chicken_curry', 'rui_curry', 'egg_curry', 'aloo_bhorta', 'veg_curry', 'shak', 'small_fish', 'beef_curry', 'salad'],
  brown_rice: ['masoor_dal', 'chicken_curry', 'rui_curry', 'egg_curry', 'veg_curry', 'shak', 'salad'],
  khichuri: ['egg_fry', 'beef_curry', 'chicken_curry', 'begun_bhorta', 'beguni', 'salad'],
  chicken_biryani: ['borhani', 'salad', 'soft_drink', 'egg_boiled'],
  kacchi: ['borhani', 'salad', 'soft_drink'],
  tehari: ['borhani', 'salad', 'soft_drink'],
  polao: ['chicken_roast', 'beef_curry', 'egg_curry', 'salad', 'borhani'],
  fried_rice: ['chicken_curry', 'chicken_tikka', 'soft_drink'],
  chowmein: ['soft_drink', 'chicken_curry'],
  roti: ['moong_dal', 'veg_curry', 'egg_fry', 'omelette', 'aloo_bhaji', 'sim_alu', 'chicken_curry', 'milk_tea'],
  paratha: ['egg_fry', 'omelette', 'aloo_bhaji', 'moong_dal', 'halua', 'milk_tea', 'chicken_curry'],
  puri: ['chola', 'aloo_bhaji', 'halua', 'milk_tea'],
  naan: ['chicken_tikka', 'chicken_curry', 'beef_curry', 'soft_drink'],
  bread: ['egg_boiled', 'omelette', 'banana', 'cheese', 'milk_tea'],
  brown_bread: ['egg_boiled', 'omelette', 'banana', 'milk'],
  oats: ['milk', 'banana', 'dates', 'mixed_nuts'],
  chira: ['doi', 'banana', 'milk'],
  muri: ['chanachur', 'chola', 'peanuts', 'milk_tea'],
  noodles: ['egg_boiled', 'egg_fry', 'soft_drink', 'milk_tea'],
  cup_noodles: ['egg_boiled', 'soft_drink'],
  halim: ['naan', 'roti'],
  chola: ['muri', 'puri', 'egg_boiled'],
  milk_tea: ['biscuit', 'toast_biscuit', 'cake', 'bun', 'singara', 'chanachur'],
  red_tea_sugar: ['biscuit', 'toast_biscuit', 'singara', 'muri'],
  tea_plain: ['biscuit', 'toast_biscuit', 'muri'],
  coffee: ['cookies', 'cake', 'sandwich'],
  singara: ['milk_tea', 'red_tea_sugar'],
  samosa: ['milk_tea', 'red_tea_sugar'],
  piyaju: ['beguni', 'chola', 'muri'],
  beguni: ['piyaju', 'muri', 'khichuri'],
  chicken_burger: ['fries', 'soft_drink', 'cold_coffee'],
  beef_burger: ['fries', 'soft_drink', 'cold_coffee'],
  pizza: ['soft_drink', 'cold_coffee'],
  shawarma: ['soft_drink', 'fries'],
  sandwich: ['coffee', 'cold_coffee', 'juice_pack'],
  egg_boiled: ['bread', 'banana', 'milk_tea'],
  omelette: ['paratha', 'roti', 'bread'],
  egg_fry: ['rice', 'paratha', 'roti'],
};

const BY_CAT: Partial<Record<Food['cat'], string[]>> = {
  Fish: ['rice', 'masoor_dal', 'shak', 'salad'],
  'Meat & poultry': ['rice', 'polao', 'roti', 'salad', 'masoor_dal'],
  Curries: ['rice', 'roti', 'egg_fry', 'fish_fry'],
  'Vegetables & bhorta': ['rice', 'masoor_dal', 'roti'],
  Snacks: ['milk_tea', 'red_tea_sugar', 'soft_drink'],
  Sweets: ['milk_tea'],
  Fruits: ['doi', 'peanuts'],
  'Fast food': ['soft_drink', 'fries'],
};

/** Up to `max` foods that go with `food`. */
export function pairsFor(food: Food, foods: Record<string, Food>, history: DayLog[], max = 8): Food[] {
  const counts = new Map<string, number>();
  for (const d of history) {
    for (const m of new Set(d.food.filter(e => e.foodId === food.id).map(e => e.meal))) {
      for (const e of d.food) if (e.meal === m && e.foodId !== food.id) counts.set(e.foodId, (counts.get(e.foodId) ?? 0) + 1);
    }
  }
  const mine = [...counts].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 4);
  const ids = [...mine, ...(BY_ID[food.id] ?? (food.group ? BY_ID[food.group] : undefined) ?? BY_CAT[food.cat] ?? [])];
  const out: Food[] = [];
  for (const id of ids) {
    const f = foods[id];
    if (f && f.id !== food.id && !out.includes(f)) out.push(f);
    if (out.length >= max) break;
  }
  return out;
}
