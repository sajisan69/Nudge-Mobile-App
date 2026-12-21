import type { MealId } from '../types';

/** Common Bangladeshi meals, used to suggest what to eat next. [foodId, portionId, qty] */
export interface MealTemplate {
  id: string;
  name: string;
  meals: MealId[];
  items: [string, string, number][];
}

export const MEAL_TEMPLATES: MealTemplate[] = [
  // Breakfast
  { id: 'b_roti_sabji_egg', name: 'Roti, sabji & boiled egg', meals: ['breakfast', 'dinner'], items: [['roti', 'piece', 2], ['veg_curry', 'bowl', 1], ['egg_boiled', 'piece', 1]] },
  { id: 'b_roti_dal', name: 'Roti & dal', meals: ['breakfast', 'dinner'], items: [['roti', 'piece', 3], ['moong_dal', 'bowl', 1]] },
  { id: 'b_paratha_egg', name: 'Paratha, egg fry & tea', meals: ['breakfast'], items: [['paratha', 'piece', 1], ['egg_fry', 'piece', 1], ['milk_tea', 'cup', 1]] },
  { id: 'b_khichuri_egg', name: 'Khichuri & egg', meals: ['breakfast', 'lunch', 'dinner'], items: [['khichuri', 'plate', 1], ['egg_boiled', 'piece', 1], ['salad', 'bowl', 1]] },
  { id: 'b_bread_egg', name: 'Brown bread, omelette & banana', meals: ['breakfast'], items: [['brown_bread', 'slice', 2], ['omelette', 'piece', 1], ['banana', 'piece', 1]] },
  { id: 'b_oats', name: 'Oats with milk & banana', meals: ['breakfast'], items: [['oats', 'bowl', 1], ['milk', 'cup', 1], ['banana', 'piece', 1]] },
  { id: 'b_chira_doi', name: 'Chira, doi & banana', meals: ['breakfast'], items: [['chira', 'cup', 1], ['doi', 'bowl', 1], ['banana', 'piece', 1]] },
  // Lunch / dinner
  { id: 'l_rice_fish', name: 'Rice, dal, rui fish & shak', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['masoor_dal', 'bowl', 1], ['rui_curry', 'piece', 1], ['shak', 'bowl', 1]] },
  { id: 'l_rice_chicken', name: 'Rice, chicken curry & salad', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['chicken_curry', 'piece', 1], ['salad', 'bowl', 1], ['masoor_dal', 'cup', 1]] },
  { id: 'l_redrice_fish', name: 'Red rice, small fish & sabji', meals: ['lunch', 'dinner'], items: [['brown_rice', 'plate', 1], ['small_fish', 'bowl', 1], ['veg_curry', 'bowl', 1]] },
  { id: 'l_rice_egg', name: 'Rice, egg curry & dal', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['egg_curry', 'piece', 1], ['masoor_dal', 'bowl', 1], ['salad', 'bowl', 1]] },
  { id: 'l_rice_bhorta', name: 'Rice, bhorta & dal', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['aloo_bhorta', 'serving', 1], ['begun_bhorta', 'serving', 1], ['masoor_dal', 'bowl', 1]] },
  { id: 'l_roti_chicken', name: 'Roti, chicken curry & sabji', meals: ['lunch', 'dinner'], items: [['roti', 'piece', 3], ['chicken_curry', 'piece', 1], ['veg_curry', 'bowl', 1]] },
  { id: 'l_rice_ilish', name: 'Rice, ilish & shak', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['ilish_curry', 'piece', 1], ['shak', 'bowl', 1]] },
  { id: 'l_rice_beef', name: 'Rice, beef curry & salad', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['beef_curry', 'serving', 1], ['salad', 'bowl', 1]] },
  { id: 'l_rice_buterdal', name: 'Rice, buter dal, sim alu & egg', meals: ['lunch', 'dinner'], items: [['rice', 'plate', 1], ['chana_dal', 'bowl', 1], ['sim_alu', 'bowl', 1], ['egg_boiled', 'piece', 1]] },
  { id: 'l_light_dal', name: 'Light: rice, dal & lau', meals: ['lunch', 'dinner'], items: [['rice', 'bowl', 1], ['masoor_dal', 'bowl', 1], ['lau', 'bowl', 1], ['egg_boiled', 'piece', 1]] },
  { id: 'l_grill_salad', name: 'Chicken tikka & salad', meals: ['lunch', 'dinner'], items: [['chicken_tikka', 'serving', 1], ['salad', 'bowl', 2], ['roti', 'piece', 1]] },
  // Snacks
  { id: 's_banana_peanut', name: 'Banana & peanuts', meals: ['snacks'], items: [['banana', 'piece', 1], ['peanuts', 'handful', 0.5]] },
  { id: 's_guava_tea', name: 'Guava & tea (no sugar)', meals: ['snacks'], items: [['guava', 'piece', 1], ['tea_plain', 'cup', 1]] },
  { id: 's_muri_chola', name: 'Muri & chola', meals: ['snacks'], items: [['muri', 'cup', 1], ['chola', 'bowl', 0.5]] },
  { id: 's_doi_fruit', name: 'Doi & papaya', meals: ['snacks'], items: [['doi', 'cup', 1], ['papaya', 'cup', 1]] },
  { id: 's_egg_cucumber', name: 'Boiled egg & salad', meals: ['snacks'], items: [['egg_boiled', 'piece', 1], ['salad', 'bowl', 1]] },
  { id: 's_biscuit_tea', name: 'Biscuits & milk tea', meals: ['snacks'], items: [['biscuit', '2 pieces', 1], ['milk_tea', 'cup', 1]] },
  { id: 's_apple', name: 'Apple', meals: ['snacks'], items: [['apple', 'piece', 1]] },
];
