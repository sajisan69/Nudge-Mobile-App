import type { Food, FoodCategory, FoodPortion, FoodTag, Nutrients } from '../types';
import { FISH_FOODS, MEAT_FOODS, groupInfo } from './proteins';

/*
 * Nutrition per 100 g (or 100 ml for drinks).
 * source:
 *   USDA   = USDA FoodData Central (SR Legacy / FNDDS) values for the plain food.
 *   FCT-BD = Food Composition Table for Bangladesh (INFS, University of Dhaka, 2013).
 *   Recipe = computed from a typical Bangladeshi home recipe (ingredients from USDA/FCT-BD,
 *            incl. cooking oil and salt). Real dishes vary with oil and portion size.
 *
 * Portion weights are the part you eat: meat and fish pieces are weighed without bone,
 * with a spoon of gravy. "bowl (bati)" is a normal Bangladeshi bati, about 180 g of dal.
 */
const n = (kcal: number, protein: number, carbs: number, fat: number, fiber: number, sugar: number, sodium: number): Nutrients =>
  ({ kcal, protein, carbs, fat, fiber, sugar, sodium });
const p = (id: string, grams: number, label = id): FoodPortion => ({ id, label, grams });

type Def = [id: string, name: string, bn: string, aliases: string, per100: Nutrients, portions: FoodPortion[], tags: FoodTag[], source: Food['source']];

const DEFS: Record<Exclude<FoodCategory, 'My foods'>, Def[]> = {
  'Rice & grains': [
    ['rice', 'White rice', 'ভাত', 'bhat vat bhaat rice', n(130, 2.7, 28.2, 0.3, 0.4, 0.1, 1), [p('plate', 250), p('big plate', 400), p('bowl', 160)], ['refined_carb'], 'USDA'],
    ['brown_rice', 'Red / brown rice', 'লাল চালের ভাত', 'lal chal brown rice', n(123, 2.7, 25.6, 1.0, 1.6, 0.2, 4), [p('plate', 250), p('bowl', 160)], ['whole_grain'], 'USDA'],
    ['khichuri', 'Khichuri', 'খিচুড়ি', 'khichuri khichdi khichri', n(145, 4.6, 21, 4.8, 1.8, 0.8, 290), [p('plate', 300), p('bowl', 200)], [], 'Recipe'],
    ['chicken_biryani', 'Chicken biryani', 'চিকেন বিরিয়ানি', 'biriyani biryani', n(190, 8.5, 22, 7.6, 0.8, 0.8, 380), [p('plate', 350), p('half plate', 175)], ['oily', 'refined_carb'], 'Recipe'],
    ['kacchi', 'Kacchi biryani (mutton)', 'কাচ্চি বিরিয়ানি', 'kacchi kachchi', n(230, 9.5, 22, 11.6, 0.6, 0.8, 400), [p('plate', 350), p('half plate', 175)], ['oily', 'red_meat', 'refined_carb'], 'Recipe'],
    ['tehari', 'Beef tehari', 'তেহারি', 'tehari tehri', n(205, 7.8, 23, 9.2, 0.7, 0.7, 400), [p('plate', 300)], ['oily', 'red_meat', 'refined_carb'], 'Recipe'],
    ['polao', 'Polao', 'পোলাও', 'polao pulao pilaf', n(170, 3.2, 27, 5.6, 0.5, 1.2, 260), [p('plate', 250), p('bowl', 160)], ['oily', 'refined_carb'], 'Recipe'],
    ['fried_rice', 'Fried rice', 'ফ্রাইড রাইস', 'chinese fried rice', n(165, 4.5, 25, 5.3, 0.9, 0.9, 390), [p('plate', 300)], ['oily', 'refined_carb'], 'Recipe'],
    ['chowmein', 'Chowmein', 'চাউমিন', 'chowmin noodles', n(155, 5.5, 21, 5.4, 1.5, 1.5, 420), [p('plate', 250)], ['oily', 'refined_carb'], 'Recipe'],
    ['oats', 'Oats (cooked)', 'ওটস', 'oatmeal oats', n(71, 2.5, 12, 1.5, 1.7, 0.3, 4), [p('bowl', 240)], ['whole_grain', 'high_fiber'], 'USDA'],
    ['chira', 'Chira (flattened rice)', 'চিড়া', 'chira chida poha', n(350, 6.6, 77, 1.2, 2.0, 0.5, 8), [p('cup', 50)], ['refined_carb'], 'FCT-BD'],
    ['muri', 'Muri (puffed rice)', 'মুড়ি', 'muri moori puffed rice', n(390, 6.3, 87, 0.6, 1.7, 0.3, 120), [p('cup', 20), p('bowl', 40)], ['refined_carb'], 'USDA'],
  ],
  Breads: [
    ['roti', 'Roti (atta)', 'রুটি', 'ruti roti chapati', n(264, 9.0, 50, 3.5, 6.3, 1.2, 200), [p('piece', 40)], ['whole_grain', 'high_fiber'], 'USDA'],
    ['paratha', 'Paratha', 'পরোটা', 'porota parota paratha', n(320, 6.5, 43, 13.7, 3.0, 1.5, 380), [p('piece', 80)], ['oily', 'fried', 'refined_carb'], 'USDA'],
    ['puri', 'Puri / luchi', 'পুরি / লুচি', 'puri luchi', n(370, 7, 45, 18, 1.8, 1, 280), [p('piece', 25)], ['fried', 'refined_carb'], 'Recipe'],
    ['naan', 'Naan', 'নান', 'nan naan', n(291, 9.6, 50.4, 5.6, 2.2, 3.2, 465), [p('piece', 90)], ['refined_carb'], 'USDA'],
    ['bread', 'White bread', 'পাউরুটি', 'pauruti bread', n(266, 8.9, 49, 3.3, 2.7, 5.7, 490), [p('slice', 28)], ['refined_carb', 'processed'], 'USDA'],
    ['brown_bread', 'Brown bread', 'ব্রাউন ব্রেড', 'whole wheat bread', n(247, 13, 41, 3.4, 7, 6, 450), [p('slice', 30)], ['whole_grain', 'high_fiber'], 'USDA'],
  ],
  Curries: [
    ['masoor_dal', 'Masoor dal (thin / patla)', 'পাতলা মসুর ডাল', 'dal daal masur masoor patla lentil ডাল', n(60, 3.4, 8.5, 1.6, 2.2, 0.5, 220), [p('bowl', 200), p('cup', 120)], ['high_fiber'], 'Recipe'],
    ['masoor_dal_thick', 'Masoor dal (thick / ghono)', 'ঘন মসুর ডাল', 'dal daal masur masoor ghono ghon thick lentil', n(105, 6.4, 14, 2.6, 3.8, 0.8, 250), [p('bowl', 180), p('cup', 120)], ['high_fiber', 'high_protein'], 'Recipe'],
    ['chana_dal', 'Buter dal (chana dal)', 'বুটের ডাল', 'buter butor boot buterdal chana cholar dal daal', n(140, 7.4, 18.5, 4.4, 5.4, 1.5, 260), [p('bowl', 180), p('cup', 120)], ['high_fiber', 'high_protein'], 'Recipe'],
    ['mashkalai_dal', 'Mashkalai dal', 'মাষকলাইয়ের ডাল', 'mashkalai maskalai mashkolai urad biuli dal daal', n(105, 6, 13, 3.2, 4, 0.6, 240), [p('bowl', 180), p('cup', 120)], ['high_fiber', 'high_protein'], 'Recipe'],
    ['moong_dal', 'Moong dal (thick)', 'মুগ ডাল', 'mug dal moong', n(110, 6.5, 14.5, 3, 3.6, 0.9, 250), [p('bowl', 180)], ['high_fiber', 'high_protein'], 'Recipe'],
    ['chola', 'Chola / chickpea curry', 'ছোলা', 'chola chana chickpea boot', n(140, 6.5, 18, 4.6, 5, 2.5, 330), [p('bowl', 150)], ['high_fiber', 'high_protein'], 'Recipe'],
    ['halim', 'Halim', 'হালিম', 'haleem halim', n(125, 8, 12, 5, 2.5, 1, 380), [p('bowl', 250)], ['red_meat', 'spicy'], 'Recipe'],
    ['veg_curry', 'Mixed vegetable curry', 'সবজি', 'sobji sabji sobji vaji', n(90, 2, 9, 5.2, 3, 3, 280), [p('bowl', 150)], ['vegetable'], 'Recipe'],
    ['lau', 'Lau / gourd curry', 'লাউ', 'lau gourd', n(45, 1.2, 4, 2.8, 1.2, 2, 230), [p('bowl', 150)], ['vegetable'], 'Recipe'],
  ],
  Fish: [
    ['rui_curry', 'Rui fish curry', 'রুই মাছের ঝোল', 'rui rohu mach fish curry', n(145, 15, 3, 8.2, 0.5, 1, 360), [p('piece', 100)], ['high_protein'], 'Recipe'],
    ['ilish_curry', 'Ilish curry', 'ইলিশ', 'ilish hilsa elish', n(245, 17.5, 2.5, 18.4, 0.3, 0.8, 340), [p('piece', 90)], ['high_protein', 'oily'], 'Recipe'],
    ['fish_fry', 'Fish fry', 'মাছ ভাজা', 'mach vaja fish fry', n(215, 19, 4, 13.6, 0.2, 0.2, 420), [p('piece', 80)], ['fried', 'high_protein'], 'Recipe'],
    ['small_fish', 'Small fish (mola, kachki)', 'ছোট মাছ', 'mola kachki choto mach', n(120, 13, 3, 6.2, 0.6, 1, 380), [p('bowl', 100)], ['high_protein'], 'Recipe'],
    ['pangas', 'Pangas curry', 'পাঙ্গাস', 'pangas pangash', n(175, 13.5, 2.5, 12.4, 0.3, 0.8, 360), [p('piece', 100)], ['high_protein', 'oily'], 'Recipe'],
    ['prawn', 'Prawn curry', 'চিংড়ি', 'chingri shrimp prawn', n(140, 15, 4, 7, 0.5, 1.5, 450), [p('serving', 100)], ['high_protein', 'purine'], 'Recipe'],
  ],
  'Meat & poultry': [
    ['chicken_curry', 'Chicken curry', 'মুরগির ঝোল', 'murgi murgir chicken curry', n(165, 16, 4, 9.5, 0.6, 1.4, 380), [p('piece', 90), p('big piece', 140, 'big / leg piece'), p('bowl', 180)], ['high_protein'], 'Recipe'],
    ['chicken_roast', 'Chicken roast', 'রোস্ট', 'roast', n(230, 18, 6, 15, 0.3, 3.5, 450), [p('piece', 150)], ['high_protein', 'oily'], 'Recipe'],
    ['fried_chicken', 'Fried chicken', 'চিকেন ফ্রাই', 'chicken fry', n(260, 20, 10, 15.6, 0.4, 0, 520), [p('piece', 120)], ['fried', 'high_protein'], 'USDA'],
    ['chicken_tikka', 'Chicken tikka / grill', 'চিকেন টিক্কা', 'grill tandoori kabab', n(160, 24, 3, 6, 0.5, 1, 480), [p('serving', 120)], ['high_protein'], 'Recipe'],
    ['beef_curry', 'Beef curry', 'গরুর মাংস', 'gorur goru mangsho mangso mangsha mansho gosht meat beef', n(215, 19, 3.5, 14, 0.4, 1, 400), [p('piece', 45), p('serving', 100, 'serving (2–3 pieces)'), p('bowl', 180)], ['red_meat', 'high_protein', 'oily', 'purine'], 'Recipe'],
    ['kala_bhuna', 'Beef kala bhuna', 'কালা ভুনা', 'kala vuna bhuna meat mangsho', n(260, 22, 4, 17.5, 0.5, 1, 450), [p('piece', 40), p('serving', 100, 'serving (2–3 pieces)')], ['red_meat', 'high_protein', 'oily', 'purine'], 'Recipe'],
    ['mutton_curry', 'Mutton curry', 'খাসির মাংস', 'khasi khashi khasir mutton goat meat mangsho mangso', n(225, 18, 3.5, 15.5, 0.4, 1, 400), [p('piece', 45), p('serving', 100, 'serving (2–3 pieces)'), p('bowl', 180)], ['red_meat', 'high_protein', 'oily', 'purine'], 'Recipe'],
  ],
  'Eggs & dairy': [
    ['egg_boiled', 'Boiled egg', 'সেদ্ধ ডিম', 'dim egg boiled', n(155, 12.6, 1.1, 10.6, 0, 1.1, 124), [p('piece', 50, 'egg')], ['high_protein'], 'USDA'],
    ['egg_fry', 'Egg fry', 'ডিম ভাজা', 'dim vaja bhaja bhaji vaji egg fry', n(196, 13.6, 0.8, 15.3, 0, 0.4, 207), [p('piece', 55, 'egg')], ['fried', 'high_protein'], 'USDA'],
    ['omelette', 'Omelette', 'অমলেট', 'omlet mamlet', n(185, 11.5, 2.5, 14.5, 0.4, 1.2, 330), [p('piece', 70, 'egg')], ['fried', 'high_protein'], 'Recipe'],
    ['egg_curry', 'Egg curry', 'ডিমের তরকারি', 'dimer torkari egg curry', n(150, 8.5, 4, 11, 0.6, 1.6, 340), [p('piece', 100, 'egg')], ['high_protein'], 'Recipe'],
    ['milk', 'Milk (whole)', 'দুধ', 'dudh milk', n(61, 3.2, 4.8, 3.3, 0, 5, 43), [p('glass', 250), p('cup', 150)], ['dairy'], 'USDA'],
    ['cheese', 'Cheese slice', 'চিজ', 'cheese', n(300, 18, 6, 23, 0, 4, 1200), [p('slice', 20)], ['dairy', 'salty', 'processed'], 'USDA'],
    ['doi', 'Doi (plain yogurt)', 'টক দই', 'tok doi yogurt curd', n(61, 3.5, 4.7, 3.3, 0, 4.7, 46), [p('bowl', 150), p('cup', 100)], ['dairy'], 'USDA'],
    ['mishti_doi', 'Mishti doi', 'মিষ্টি দই', 'misti doi sweet yogurt', n(150, 4, 23, 4.6, 0, 21, 50), [p('cup', 100)], ['dairy', 'sweet'], 'Recipe'],
  ],
  'Vegetables & bhorta': [
    ['aloo_bhorta', 'Aloo bhorta', 'আলু ভর্তা', 'alu vorta bharta', n(120, 2, 16.5, 5.2, 1.9, 1.2, 300), [p('serving', 80)], [], 'Recipe'],
    ['begun_bhorta', 'Begun bhorta', 'বেগুন ভর্তা', 'begun vorta brinjal', n(75, 1.2, 6.5, 5, 3, 3.2, 260), [p('serving', 80)], ['vegetable'], 'Recipe'],
    ['dal_bhorta', 'Dal bhorta', 'ডাল ভর্তা', 'dal vorta', n(160, 9, 20, 4.8, 4, 1, 280), [p('serving', 60)], ['high_fiber'], 'Recipe'],
    ['shutki_bhorta', 'Shutki bhorta', 'শুটকি ভর্তা', 'shutki dried fish', n(170, 20, 5, 7.8, 1, 1.5, 1500), [p('serving', 30)], ['salty', 'spicy', 'high_protein'], 'Recipe'],
    ['shak', 'Shak bhaji (leafy greens)', 'শাক ভাজি', 'shak lal shak palong spinach', n(65, 2.8, 4, 4.3, 2.6, 0.6, 250), [p('bowl', 120)], ['vegetable', 'high_fiber'], 'Recipe'],
    ['aloo_bhaji', 'Aloo bhaji', 'আলু ভাজি', 'alu aloo vaji bhaji potato fry', n(150, 2, 18, 7.8, 2, 1, 300), [p('serving', 100)], ['fried'], 'Recipe'],
    ['sim_alu', 'Sim alu bhaji (beans & potato)', 'শিম আলু ভাজি', 'sim shim alu aloo vaji bhaji beans', n(115, 2.6, 12, 6.4, 3.4, 1.8, 280), [p('bowl', 120), p('serving', 80)], ['vegetable'], 'Recipe'],
    ['dherosh', 'Dherosh bhaji (okra)', 'ঢেঁড়স ভাজি', 'dherosh dheros dherosh okra bhindi vaji bhaji', n(95, 2, 8, 6.4, 3.3, 1.6, 260), [p('bowl', 120), p('serving', 80)], ['vegetable', 'high_fiber'], 'Recipe'],
    ['potol', 'Potol bhaji', 'পটল ভাজি', 'potol potoler parwal vaji bhaji', n(110, 1.6, 7.5, 8.4, 2.6, 1.8, 260), [p('serving', 100)], ['vegetable'], 'Recipe'],
    ['kopi', 'Cabbage / cauliflower bhaji', 'বাঁধাকপি / ফুলকপি ভাজি', 'bandhakopi badhakopi fulkopi phulkopi kopi cabbage cauliflower vaji bhaji', n(80, 2.2, 7, 5, 2.6, 2.8, 260), [p('bowl', 120)], ['vegetable'], 'Recipe'],
    ['salad', 'Salad (cucumber, tomato)', 'সালাদ', 'salad shosha', n(20, 0.8, 4.3, 0.2, 1.2, 2.4, 5), [p('bowl', 120)], ['vegetable'], 'USDA'],
  ],
  Snacks: [
    ['singara', 'Singara', 'সিঙ্গারা', 'shingara singara', n(300, 5.5, 33, 16.5, 2.5, 1.5, 420), [p('piece', 50)], ['fried', 'refined_carb'], 'Recipe'],
    ['samosa', 'Samosa', 'সমুচা', 'somucha samosa', n(310, 6, 32, 17.5, 2, 1.5, 450), [p('piece', 40)], ['fried', 'refined_carb'], 'Recipe'],
    ['piyaju', 'Piyaju', 'পিঁয়াজু', 'peyaju piyaju', n(330, 12, 30, 18, 4, 1.5, 400), [p('piece', 20)], ['fried'], 'Recipe'],
    ['beguni', 'Beguni', 'বেগুনি', 'beguni', n(230, 3.5, 20, 15, 2.5, 2, 350), [p('piece', 35)], ['fried'], 'Recipe'],
    ['aloo_chop', 'Aloo chop', 'আলুর চপ', 'alur chop', n(240, 4, 26, 13.5, 2, 1, 380), [p('piece', 60)], ['fried'], 'Recipe'],
    ['fuchka', 'Fuchka', 'ফুচকা', 'puchka fuchka', n(220, 6, 30, 8.4, 3.5, 3, 450), [p('plate', 150)], ['fried', 'spicy'], 'Recipe'],
    ['chotpoti', 'Chotpoti', 'চটপটি', 'chotpoti', n(140, 6.5, 20, 3.8, 4.5, 3, 420), [p('plate', 200)], ['spicy'], 'Recipe'],
    ['jhalmuri', 'Jhalmuri', 'ঝালমুড়ি', 'jhal muri', n(380, 8, 62, 11, 3, 2, 600), [p('bag', 50)], ['spicy', 'salty'], 'Recipe'],
    ['chanachur', 'Chanachur', 'চানাচুর', 'chanachur', n(520, 15, 45, 31.5, 6, 3, 900), [p('handful', 25)], ['fried', 'salty'], 'Recipe'],
    ['chips', 'Potato chips', 'চিপস', 'chips', n(536, 7, 53, 34.6, 4.4, 0.3, 525), [p('pack', 25)], ['fried', 'salty', 'processed'], 'USDA'],
    ['biscuit', 'Biscuits (plain)', 'বিস্কুট', 'biskut biscuit', n(440, 7.5, 74, 13, 2, 22, 380), [p('2 pieces', 14)], ['refined_carb', 'sweet', 'processed'], 'USDA'],
    ['peanuts', 'Peanuts (roasted)', 'বাদাম', 'badam peanut', n(585, 24.4, 21.3, 49.7, 8, 4.2, 6), [p('handful', 30)], ['high_protein', 'high_fiber'], 'USDA'],
    ['chocolate', 'Chocolate (milk)', 'চকলেট', 'chocolate choklet dairy milk kitkat', n(535, 7.6, 59.4, 29.7, 3.4, 51.5, 79), [p('small bar', 15), p('bar', 40)], ['sweet', 'processed'], 'USDA'],
    ['cup_noodles', 'Cup noodles', 'কাপ নুডলস', 'cup noodles noodle', n(450, 9.5, 57, 19, 2, 2, 1700), [p('cup', 65)], ['refined_carb', 'processed', 'salty', 'fried'], 'USDA'],
    ['cookies', 'Cookies (chocolate chip)', 'কুকিজ', 'cookie cookies', n(490, 5.4, 64, 24, 2.4, 34, 350), [p('2 pieces', 20)], ['sweet', 'processed'], 'USDA'],
    ['cream_biscuit', 'Cream biscuits', 'ক্রিম বিস্কুট', 'cream biscuit biskut', n(480, 5, 70, 20, 1.5, 35, 300), [p('2 pieces', 24)], ['sweet', 'processed', 'refined_carb'], 'USDA'],
    ['toast_biscuit', 'Toast biscuit (bakery)', 'টোস্ট বিস্কুট', 'toast biskut bakery', n(420, 10, 72, 10, 3, 12, 400), [p('2 pieces', 20)], ['refined_carb'], 'Recipe'],
    ['bun', 'Bun / sweet bun', 'বনরুটি', 'bon ruti bun', n(300, 8, 52, 6, 2, 12, 400), [p('piece', 60)], ['refined_carb', 'sweet'], 'USDA'],
    ['patties', 'Chicken patties (puff)', 'প্যাটিস', 'patis patties puff', n(320, 9, 28, 19, 1, 2, 500), [p('piece', 90)], ['oily', 'refined_carb'], 'Recipe'],
    ['corn_puffs', 'Corn puffs / spicy chips', 'কুড়কুড়ে', 'kurkure corn puff chips', n(540, 6, 56, 33, 2, 3, 900), [p('pack', 30)], ['fried', 'salty', 'processed'], 'USDA'],
    ['popcorn', 'Popcorn (salted)', 'পপকর্ন', 'popcorn', n(480, 8.5, 60, 23, 10, 1, 700), [p('cup', 10), p('bowl', 30)], ['salty'], 'USDA'],
    ['mixed_nuts', 'Mixed nuts (cashew, almond)', 'কাজু / কাঠবাদাম', 'kaju kathbadam cashew almond nuts', n(600, 18, 25, 50, 7, 5, 10), [p('handful', 30)], ['high_protein', 'high_fiber'], 'USDA'],
  ],
  Sweets: [
    ['roshogolla', 'Roshogolla', 'রসগোল্লা', 'rosogolla rasgulla mishti', n(186, 4.5, 38, 1.8, 0, 34, 40), [p('piece', 50)], ['sweet'], 'Recipe'],
    ['kalojam', 'Kalojam / gulab jamun', 'কালোজাম', 'kalojam golap jam mishti', n(330, 5, 50, 12.4, 0.3, 40, 60), [p('piece', 45)], ['sweet', 'fried'], 'Recipe'],
    ['sandesh', 'Sandesh', 'সন্দেশ', 'shondesh sandesh', n(290, 9, 40, 10.6, 0, 35, 60), [p('piece', 35)], ['sweet', 'dairy'], 'Recipe'],
    ['jilapi', 'Jilapi', 'জিলাপি', 'jilebi jalebi', n(400, 3, 68, 13.2, 0.5, 50, 20), [p('piece', 40)], ['sweet', 'fried'], 'Recipe'],
    ['payesh', 'Payesh', 'পায়েস', 'payesh kheer', n(150, 4, 24, 4.3, 0.2, 15, 50), [p('bowl', 150)], ['sweet', 'dairy'], 'Recipe'],
    ['semai', 'Semai', 'সেমাই', 'shemai vermicelli', n(165, 4, 25, 5.4, 0.5, 14, 60), [p('bowl', 150)], ['sweet', 'dairy'], 'Recipe'],
    ['pitha', 'Pitha (bhapa)', 'পিঠা', 'pitha vapa', n(230, 4, 45, 3.8, 1.5, 12, 20), [p('piece', 80)], ['sweet'], 'Recipe'],
    ['cake', 'Cake', 'কেক', 'cake', n(385, 5.5, 50, 18, 0.7, 30, 300), [p('slice', 50)], ['sweet', 'processed'], 'USDA'],
    ['pastry', 'Pastry (cream cake)', 'পেস্ট্রি', 'pestri pastry', n(360, 4.5, 45, 18, 0.5, 32, 220), [p('piece', 70)], ['sweet', 'processed'], 'USDA'],
    ['ice_cream', 'Ice cream', 'আইসক্রিম', 'ice cream icecream kulfi', n(207, 3.5, 23.6, 11, 0.7, 21, 80), [p('cup', 70), p('cone', 90), p('stick', 60)], ['sweet', 'dairy'], 'USDA'],
    ['halua', 'Suji halua', 'সুজির হালুয়া', 'halua halwa suji', n(330, 5, 45, 14, 1, 28, 60), [p('serving', 80)], ['sweet'], 'Recipe'],
    ['falooda', 'Falooda', 'ফালুদা', 'faluda falooda', n(150, 4, 24, 4.5, 0.5, 20, 60), [p('glass', 300)], ['sweet', 'dairy'], 'Recipe'],
  ],
  Fruits: [
    ['banana', 'Banana', 'কলা', 'kola banana', n(89, 1.1, 22.8, 0.3, 2.6, 12.2, 1), [p('piece', 100)], ['fruit'], 'USDA'],
    ['apple', 'Apple', 'আপেল', 'apel apple', n(52, 0.3, 13.8, 0.2, 2.4, 10.4, 1), [p('piece', 150)], ['fruit'], 'USDA'],
    ['guava', 'Guava', 'পেয়ারা', 'peyara guava', n(68, 2.6, 14.3, 1, 5.4, 8.9, 2), [p('piece', 120)], ['fruit', 'high_fiber'], 'USDA'],
    ['mango', 'Mango', 'আম', 'aam mango', n(60, 0.8, 15, 0.4, 1.6, 13.7, 1), [p('piece', 200)], ['fruit'], 'USDA'],
    ['papaya', 'Papaya', 'পেঁপে', 'pepe papaya', n(43, 0.5, 10.8, 0.3, 1.7, 7.8, 8), [p('cup', 140)], ['fruit'], 'USDA'],
    ['orange', 'Orange / malta', 'কমলা / মাল্টা', 'komola malta', n(47, 0.9, 11.8, 0.1, 2.4, 9.4, 0), [p('piece', 130)], ['fruit'], 'USDA'],
    ['watermelon', 'Watermelon', 'তরমুজ', 'tormuj', n(30, 0.6, 7.6, 0.2, 0.4, 6.2, 1), [p('slice', 280)], ['fruit'], 'USDA'],
    ['jackfruit', 'Jackfruit', 'কাঁঠাল', 'kathal', n(95, 1.7, 23.2, 0.6, 1.5, 19.1, 2), [p('10 pods', 150)], ['fruit'], 'USDA'],
    ['litchi', 'Litchi', 'লিচু', 'lichu lychee', n(66, 0.8, 16.5, 0.4, 1.3, 15.2, 1), [p('10 pieces', 100)], ['fruit'], 'USDA'],
    ['pineapple', 'Pineapple', 'আনারস', 'anaros', n(50, 0.5, 13.1, 0.1, 1.4, 9.9, 1), [p('slice', 100)], ['fruit'], 'USDA'],
    ['dates', 'Dates (khejur)', 'খেজুর', 'khejur date', n(282, 2.5, 75, 0.4, 8, 63, 2), [p('piece', 8)], ['fruit', 'sweet'], 'USDA'],
    ['grapes', 'Grapes', 'আঙুর', 'angur grapes', n(69, 0.7, 18.1, 0.2, 0.9, 15.5, 2), [p('cup', 150)], ['fruit'], 'USDA'],
    ['pomegranate', 'Pomegranate', 'ডালিম / বেদানা', 'dalim bedana pomegranate', n(83, 1.7, 18.7, 1.2, 4, 13.7, 3), [p('piece', 150)], ['fruit', 'high_fiber'], 'USDA'],
  ],
  Drinks: [
    ['milk_tea', 'Milk tea (with sugar)', 'দুধ চা', 'dudh cha chai tea', n(45, 1.2, 7.2, 1.3, 0, 7, 18), [p('cup', 150)], ['caffeine', 'sweet'], 'Recipe'],
    ['red_tea_sugar', 'Red tea (with sugar)', 'লাল চা', 'lal cha rong cha', n(25, 0, 6.3, 0, 0, 6.3, 2), [p('cup', 120)], ['caffeine', 'sweet'], 'Recipe'],
    ['tea_plain', 'Tea (no sugar)', 'চিনি ছাড়া চা', 'tea green tea cha', n(1, 0, 0.3, 0, 0, 0, 3), [p('cup', 150)], ['caffeine'], 'USDA'],
    ['coffee', 'Coffee (milk + sugar)', 'কফি', 'coffee', n(50, 1.5, 7.5, 1.6, 0, 7, 20), [p('cup', 150)], ['caffeine', 'sweet'], 'Recipe'],
    ['lassi', 'Lassi (sweet)', 'লাচ্ছি', 'lachchi lassi', n(75, 2.6, 11, 2.3, 0, 10.5, 40), [p('glass', 250)], ['dairy', 'sweet'], 'Recipe'],
    ['borhani', 'Borhani', 'বোরহানি', 'borhani', n(45, 2, 6, 1.4, 0.2, 5, 300), [p('glass', 200)], ['dairy', 'salty'], 'Recipe'],
    ['lemon_sherbet', 'Lemon sherbet', 'লেবুর শরবত', 'lebur shorbot', n(40, 0, 10.4, 0, 0.1, 10, 5), [p('glass', 250)], ['sweet'], 'Recipe'],
    ['soft_drink', 'Soft drink', 'কোমল পানীয়', 'coke pepsi sprite cola soda', n(42, 0, 10.6, 0, 0, 10.6, 4), [p('can', 250), p('bottle', 500)], ['sweet', 'processed'], 'USDA'],
    ['juice_pack', 'Packaged juice', 'জুস', 'juice frooto', n(55, 0, 13.6, 0, 0.2, 13, 10), [p('pack', 250)], ['sweet', 'processed'], 'USDA'],
    ['coconut_water', 'Coconut water', 'ডাবের পানি', 'daber pani dab', n(19, 0.7, 3.7, 0.2, 1.1, 2.6, 105), [p('glass', 250)], [], 'USDA'],
    ['cold_coffee', 'Cold coffee', 'কোল্ড কফি', 'cold coffee', n(90, 3, 14, 2.7, 0, 13, 50), [p('glass', 300)], ['caffeine', 'sweet', 'dairy'], 'Recipe'],
    ['milkshake', 'Milkshake', 'মিল্কশেক', 'milk shake milkshake', n(112, 3.4, 18, 3, 0, 17, 85), [p('glass', 300)], ['sweet', 'dairy'], 'USDA'],
    ['energy_drink', 'Energy drink', 'এনার্জি ড্রিংক', 'energy drink speed redbull', n(45, 0, 11, 0, 0, 11, 80), [p('can', 250)], ['caffeine', 'sweet', 'processed'], 'USDA'],
  ],
  'Fast food': [
    ['chicken_burger', 'Chicken burger', 'চিকেন বার্গার', 'burger', n(250, 12.5, 26, 10.8, 1.5, 4, 480), [p('piece', 180)], ['refined_carb', 'processed'], 'USDA'],
    ['beef_burger', 'Beef burger', 'বিফ বার্গার', 'burger', n(265, 13.5, 24, 13, 1.3, 4.5, 500), [p('piece', 200)], ['refined_carb', 'processed', 'red_meat'], 'USDA'],
    ['pizza', 'Pizza (cheese)', 'পিৎজা', 'pizza', n(266, 11.4, 33, 9.7, 2.3, 3.6, 598), [p('slice', 110)], ['refined_carb', 'processed', 'salty'], 'USDA'],
    ['shawarma', 'Chicken shawarma', 'শর্মা', 'shorma shawarma', n(220, 13, 20, 9.8, 1.5, 2, 520), [p('roll', 200)], ['refined_carb'], 'Recipe'],
    ['fries', 'French fries', 'ফ্রেঞ্চ ফ্রাই', 'fries', n(312, 3.4, 41, 15, 3.8, 0.3, 210), [p('medium', 110)], ['fried'], 'USDA'],
    ['sandwich', 'Chicken sandwich', 'স্যান্ডউইচ', 'sandwich', n(220, 12, 24, 8.4, 1.8, 3, 480), [p('piece', 150)], ['refined_carb'], 'Recipe'],
    ['momo', 'Momo (steamed)', 'মোমো', 'momo dumpling', n(170, 9, 22, 5, 1, 1, 400), [p('plate', 200, 'plate (8)')], ['refined_carb'], 'Recipe'],
    ['chicken_roll', 'Chicken / egg roll (paratha)', 'চিকেন রোল', 'roll chicken roll egg roll', n(250, 9, 28, 11, 1.5, 2, 480), [p('piece', 150)], ['oily', 'refined_carb'], 'Recipe'],
    ['pasta', 'Pasta (red or white sauce)', 'পাস্তা', 'pasta', n(160, 6, 22, 5.5, 1.5, 3, 380), [p('plate', 300)], ['refined_carb'], 'Recipe'],
    ['nuggets', 'Chicken nuggets', 'চিকেন নাগেট', 'nugget nuggets', n(296, 15, 16, 19, 1, 0.5, 550), [p('4 pieces', 70)], ['fried', 'processed'], 'USDA'],
    ['hot_dog', 'Hot dog / sausage', 'হট ডগ', 'hotdog sausage', n(290, 10, 24, 17, 1, 3, 800), [p('piece', 100)], ['processed', 'salty'], 'USDA'],
    ['noodles', 'Instant noodles', 'ইনস্ট্যান্ট নুডলস', 'maggi mama noodles', n(440, 9.5, 62, 17, 2.5, 2, 1600), [p('pack', 70)], ['refined_carb', 'salty', 'processed', 'fried'], 'USDA'],
  ],
};

const bati = (x: FoodPortion) => (x.label === 'bowl' ? { ...x, label: 'bowl (bati)' } : x);

/*
 * Everyday home measures. A "serving spoon" is the big spoon used to serve dal and torkari
 * (bigger than a soup spoon): about 40–45 g of dal, 35 g of bhaji or curry, 30 g of bhorta.
 */
const SPOON_G: Record<string, number> = {
  masoor_dal: 45, masoor_dal_thick: 40, chana_dal: 40, mashkalai_dal: 40, moong_dal: 40, chola: 40,
  veg_curry: 40, lau: 40, small_fish: 35,
};
function homePortions(id: string, cat: string, portions: FoodPortion[]): FoodPortion[] {
  const out = [...portions];
  const plate = out.find(x => x.id === 'plate');
  if (cat === 'Rice & grains' && plate) {
    // Rice and rice dishes: half and quarter plates.
    const half = out.findIndex(x => x.id === 'half plate');
    if (half >= 0) {
      out[half] = { ...out[half], label: '½ plate' };
      out.splice(half + 1, 0, p('quarter_plate', Math.round(plate.grams / 4), '¼ plate'));
    } else {
      out.splice(out.indexOf(plate) + 1, 0, p('half_plate', Math.round(plate.grams / 2), '½ plate'), p('quarter_plate', Math.round(plate.grams / 4), '¼ plate'));
    }
  }
  const spoon = SPOON_G[id] ?? (cat === 'Vegetables & bhorta' && id !== 'salad' ? (id.endsWith('bhorta') ? 30 : 35) : 0);
  if (spoon) out.unshift(p('spoon', spoon, 'serving spoon'));
  return out;
}
const GENERATED: Partial<Record<FoodCategory, Food[]>> = { Fish: FISH_FOODS, 'Meat & poultry': MEAT_FOODS };

export const FOODS: Food[] = Object.entries(DEFS).flatMap(([cat, defs]) => [
  ...defs.map(([id, name, bn, aliases, per100, portions, tags, source]): Food => ({
    id, name, bn, aliases: aliases.split(' '), cat: cat as FoodCategory, per100,
    portions: [...homePortions(id, cat, portions).map(bati), p('g', 1, 'grams')], tags, source, ...groupInfo(id),
  })),
  ...(GENERATED[cat as FoodCategory] ?? []).map(f => ({ ...f, portions: [...f.portions.map(bati), p('g', 1, 'grams')] })),
]);

export const FOOD_CATEGORIES = Object.keys(DEFS) as FoodCategory[];

export const SOURCE_LABEL: Record<Food['source'], string> = {
  USDA: 'USDA FoodData Central',
  'FCT-BD': 'Bangladesh Food Composition Table (INFS, 2013)',
  Recipe: 'Calculated from a typical home recipe',
};
