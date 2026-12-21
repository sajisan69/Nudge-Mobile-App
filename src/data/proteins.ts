import type { Food, FoodCategory, FoodPortion, FoodTag, Nutrients } from '../types';

/*
 * Bangladeshi fish and meat, each in the ways it's usually cooked at home.
 *
 * How the numbers are made (source "Recipe"):
 *   - Raw edible fish/meat per 100 g: protein and fat from the Food Composition Table for Bangladesh
 *     (INFS 2013) for local fish, USDA FoodData Central for poultry, beef, goat and prawn.
 *   - Each cooking style says what 100 g of the finished dish is made of: the share that is fish/meat,
 *     how much it shrinks when cooked, the oil, and the onion/spice/gravy (carbs, fiber, sugar, salt).
 *   - Calories = 4 × protein + 4 × carbs + 9 × fat.
 * Real dishes vary with oil and gravy; these are typical home portions without bone.
 */

type Kind = 'fish' | 'meat';

interface Base {
  id: string;
  name: string;          // shown before the style, e.g. "Rui"
  groupName: string;     // e.g. "Rui fish"
  bn: string;            // e.g. "রুই"
  bnMeat?: string;       // meat only, e.g. "গরুর মাংস"
  aliases: string;
  kind: Kind;
  p: number;             // raw protein g / 100 g edible
  f: number;             // raw fat g / 100 g edible
  c?: number;            // raw carbs (organ meats)
  portions: FoodPortion[];
  styles: string[];
  tags?: FoodTag[];
  /** Dried fish soaks up water when cooked: multiplies the cooked yield. */
  swell?: number;
  sodium?: number;
}

interface Style {
  id: string;
  label: string;          // e.g. "jhol (curry)"
  short: string;          // chip label, e.g. "Jhol"
  aliases: string;
  bn: (b: Base) => string;
  share: number;          // fraction of the dish that is fish/meat
  yld: number;            // cooked weight ÷ raw weight
  oil: number;            // g oil per 100 g dish
  carbs: number; fiber: number; sugar: number; sodium: number;
  extraP?: number; extraF?: number;
  tags?: FoodTag[];
  portions?: FoodPortion[];
}

const p = (id: string, grams: number, label = id): FoodPortion => ({ id, label, grams });

const fishBn = (b: Base) => b.bn;
const meatBn = (b: Base) => b.bnMeat ?? b.bn;

const STYLES: Record<string, Style> = {
  jhol: { id: 'jhol', label: 'jhol (curry)', short: 'Jhol', aliases: 'jhol jol curry torkari tarkari', bn: b => `${fishBn(b)} মাছের ঝোল`, share: 0.6, yld: 0.85, oil: 4.5, carbs: 3.5, fiber: 0.7, sugar: 1, sodium: 360 },
  bhaja: { id: 'bhaja', label: 'bhaja (fry)', short: 'Bhaja', aliases: 'bhaja vaja bhaji vaji fry fried', bn: b => `${fishBn(b)} মাছ ভাজা`, share: 0.92, yld: 0.8, oil: 9, carbs: 2, fiber: 0.2, sugar: 0.2, sodium: 420, tags: ['fried'] },
  kalia: { id: 'kalia', label: 'kalia', short: 'Kalia', aliases: 'kalia kaliya rich', bn: b => `${b.kind === 'fish' ? fishBn(b) : meatBn(b)} কালিয়া`, share: 0.62, yld: 0.8, oil: 9, carbs: 5, fiber: 0.8, sugar: 2, sodium: 420, tags: ['spicy'] },
  dopiaza: { id: 'dopiaza', label: 'dopiaza', short: 'Dopiaza', aliases: 'dopiaza dopeyaja dopiyaza', bn: b => `${b.kind === 'fish' ? fishBn(b) : meatBn(b)} দোপেঁয়াজা`, share: 0.6, yld: 0.8, oil: 7, carbs: 6, fiber: 1.1, sugar: 2.6, sodium: 400 },
  shorshe: { id: 'shorshe', label: 'shorshe (mustard)', short: 'Shorshe', aliases: 'shorshe sorshe sorse mustard', bn: b => `সরষে ${fishBn(b)}`, share: 0.65, yld: 0.85, oil: 7, carbs: 3, fiber: 1.2, sugar: 0.6, sodium: 380, extraP: 1.2, extraF: 1.5, tags: ['spicy'] },
  bhapa: { id: 'bhapa', label: 'bhapa (steamed)', short: 'Bhapa', aliases: 'bhapa vapa steamed paturi', bn: b => `ভাপা ${fishBn(b)}`, share: 0.72, yld: 0.88, oil: 6, carbs: 2.5, fiber: 1, sugar: 0.5, sodium: 380, extraP: 1.5, extraF: 2 },
  chorchori: { id: 'chorchori', label: 'chorchori (with vegetables)', short: 'Chorchori', aliases: 'chorchori chochori chorchori sobji', bn: b => `${fishBn(b)} মাছের চচ্চড়ি`, share: 0.45, yld: 0.85, oil: 6, carbs: 7, fiber: 2.2, sugar: 2, sodium: 380, tags: ['vegetable'], portions: [p('bowl', 120)] },
  malaikari: { id: 'malaikari', label: 'malaikari (coconut milk)', short: 'Malaikari', aliases: 'malaikari malai coconut narkel', bn: b => `${fishBn(b)} মালাইকারি`, share: 0.58, yld: 0.85, oil: 4, carbs: 4.5, fiber: 0.6, sugar: 2, sodium: 380, extraP: 0.8, extraF: 7 },
  bhuna: { id: 'bhuna', label: 'bhuna', short: 'Bhuna', aliases: 'bhuna vuna bhoona dry', bn: b => `${b.kind === 'fish' ? fishBn(b) : meatBn(b)} ভুনা`, share: 0.75, yld: 0.72, oil: 8, carbs: 4, fiber: 0.9, sugar: 1.5, sodium: 440 },
  curry: { id: 'curry', label: 'curry', short: 'Curry', aliases: 'curry torkari tarkari jhol jol', bn: b => `${meatBn(b)} (ঝোল)`, share: 0.62, yld: 0.75, oil: 6, carbs: 4.5, fiber: 0.8, sugar: 1.3, sodium: 400 },
  rezala: { id: 'rezala', label: 'rezala', short: 'Rezala', aliases: 'rezala rejala white korma', bn: b => `${b.bn} রেজালা`, share: 0.65, yld: 0.75, oil: 8, carbs: 4, fiber: 0.4, sugar: 2.5, sodium: 420, extraP: 1, extraF: 2, tags: ['dairy'] },
  kabab: { id: 'kabab', label: 'kabab (sheek)', short: 'Kabab', aliases: 'kabab kebab sheek shik seekh', bn: b => `${b.bn} কাবাব`, share: 0.9, yld: 0.72, oil: 4, carbs: 4, fiber: 0.6, sugar: 1, sodium: 520, tags: ['spicy', 'salty'], portions: [p('piece', 45), p('serving', 100, 'serving (2 pieces)')] },
};

const fish = (id: string, name: string, bn: string, aliases: string, pr: number, f: number, portions: FoodPortion[], styles: string[], extra: Partial<Base> = {}): Base =>
  ({ id, name, groupName: extra.groupName ?? `${name} fish`, bn, aliases: `${aliases} mach mas fish`, kind: 'fish', p: pr, f, portions, styles, ...extra });
const meat = (id: string, name: string, groupName: string, bn: string, bnMeat: string, aliases: string, pr: number, f: number, portions: FoodPortion[], styles: string[], extra: Partial<Base> = {}): Base =>
  ({ id, name, groupName, bn, bnMeat, aliases: `${aliases} mangsho mangso mansho meat`, kind: 'meat', p: pr, f, portions, styles, ...extra });

const piece = (g: number) => [p('piece', g)];
const whole = (g: number) => [p('fish', g, 'fish (whole)')];

/** Fish, from big river/pond fish to small fish, prawns and crab. */
export const FISH: Base[] = [
  fish('rui', 'Rui', 'রুই', 'rui rohu', 16.6, 1.4, piece(85), ['jhol', 'kalia', 'dopiaza', 'bhaja']),
  fish('katla', 'Katla', 'কাতলা', 'katla catla', 17.5, 2.6, piece(90), ['jhol', 'kalia', 'bhaja']),
  fish('mrigel', 'Mrigel', 'মৃগেল', 'mrigel mrigal mirka', 17, 2, piece(80), ['jhol', 'bhaja']),
  fish('ilish', 'Ilish', 'ইলিশ', 'ilish hilsa elish ilsh', 21.8, 19.4, piece(90), ['jhol', 'bhaja', 'shorshe', 'bhapa']),
  fish('pangas', 'Pangas', 'পাঙ্গাস', 'pangas pangash', 15.5, 8.5, piece(100), ['jhol', 'bhuna', 'bhaja']),
  fish('tilapia', 'Tilapia', 'তেলাপিয়া', 'tilapia telapia telapiya', 20.1, 1.7, [p('piece', 90), p('fish', 160, 'fish (whole)')], ['jhol', 'bhaja', 'bhuna']),
  fish('koi', 'Koi', 'কৈ', 'koi kai climbing perch', 15, 6, whole(45), ['jhol', 'bhaja'], { groupName: 'Koi fish (climbing perch)' }),
  fish('shing', 'Shing', 'শিং', 'shing singh shingi', 19.8, 1.5, whole(40), ['jhol', 'bhuna']),
  fish('magur', 'Magur', 'মাগুর', 'magur magoor catfish', 15.5, 1.8, piece(50), ['jhol', 'bhuna']),
  fish('shol', 'Shol', 'শোল', 'shol sol snakehead', 18, 1.2, piece(80), ['jhol', 'bhuna']),
  fish('boal', 'Boal', 'বোয়াল', 'boal boyal wallago', 15, 5.8, piece(90), ['jhol', 'bhuna']),
  fish('pabda', 'Pabda', 'পাবদা', 'pabda pabdah', 16.9, 4.4, whole(45), ['jhol', 'shorshe']),
  fish('tengra', 'Tengra', 'টেংরা', 'tengra tangra', 15.6, 7.2, whole(30), ['jhol', 'bhuna']),
  fish('puti', 'Puti', 'পুঁটি', 'puti punti puthi', 16.5, 4.8, whole(20), ['bhaja', 'chorchori']),
  fish('mola', 'Mola', 'মলা', 'mola', 17, 2.5, [p('bowl', 100)], ['chorchori', 'bhaja'], { tags: ['purine'] }),
  fish('kachki', 'Kachki', 'কাচকি', 'kachki kaski', 15.2, 2.6, [p('bowl', 100)], ['chorchori', 'bhaja'], { tags: ['purine'] }),
  fish('chapila', 'Chapila', 'চাপিলা', 'chapila', 17.4, 5.4, whole(30), ['bhaja', 'jhol']),
  fish('aair', 'Aair', 'আইড়', 'aair air ayre', 17.5, 2.4, piece(90), ['jhol', 'bhuna']),
  fish('rupchanda', 'Rupchanda', 'রূপচাঁদা', 'rupchanda rupchada pomfret', 18, 6, whole(120), ['bhaja', 'bhuna'], { groupName: 'Rupchanda (pomfret)' }),
  fish('koral', 'Koral', 'কোরাল', 'koral bhetki vetki barramundi', 19.5, 2.2, piece(90), ['bhaja', 'jhol'], { groupName: 'Koral (bhetki)' }),
  fish('loitta', 'Loitta', 'লইট্টা', 'loitta lotte loittya bombay duck', 12, 1, whole(60), ['bhaja', 'bhuna'], { groupName: 'Loitta (Bombay duck)' }),
  fish('chingri', 'Chingri', 'চিংড়ি', 'chingri chingdi prawn shrimp', 20.1, 0.5, [p('serving', 100)], ['jhol', 'bhuna', 'malaikari'], { groupName: 'Chingri (prawn)', tags: ['purine'] }),
  fish('golda', 'Golda chingri', 'গলদা চিংড়ি', 'golda galda giant prawn lobster', 19, 1.5, [p('piece', 60)], ['malaikari', 'bhuna'], { groupName: 'Golda chingri (giant prawn)', tags: ['purine'] }),
  fish('kakra', 'Kakra', 'কাঁকড়া', 'kakra kakda crab', 18.1, 1.1, [p('serving', 100)], ['bhuna', 'jhol'], { groupName: 'Kakra (crab)', tags: ['purine'] }),
  fish('baim', 'Baim', 'বাইম', 'baim bain eel', 17, 12, piece(60), ['bhuna', 'jhol'], { groupName: 'Baim (eel)' }),
  fish('shutki', 'Shutki', 'শুটকি', 'shutki sutki dried', 62, 4, [p('serving', 40)], ['bhuna'], { groupName: 'Shutki (dried fish)', swell: 2.2, sodium: 1400, tags: ['salty'] }),
];

/** Chicken, duck, pigeon, mutton, beef and liver. */
export const MEAT: Base[] = [
  meat('chicken', 'Chicken', 'Chicken (broiler)', 'মুরগি', 'মুরগির মাংস', 'murgi murgir chicken broiler', 21.5, 5, [p('piece', 90), p('big piece', 140, 'big / leg piece'), p('bowl', 180)], ['curry', 'bhuna', 'rezala', 'dopiaza']),
  meat('deshi', 'Deshi murgi', 'Deshi murgi (country chicken)', 'দেশি মুরগি', 'দেশি মুরগির মাংস', 'deshi desi murgi country chicken', 23, 3.5, [p('piece', 70), p('bowl', 180)], ['curry', 'bhuna']),
  meat('kolija_gila', 'Kolija-gila', 'Chicken liver & gizzard', 'কলিজা-গিলা', 'মুরগির কলিজা-গিলা', 'kolija koliza gila liver gizzard', 17.5, 4, [p('serving', 80)], ['bhuna'], { c: 0.7, tags: ['purine'] }),
  meat('duck', 'Duck', 'Duck (hash)', 'হাঁস', 'হাঁসের মাংস', 'hash hans has haash hasher haser hanser duck', 17, 14.5, [p('piece', 60), p('bowl', 180)], ['bhuna', 'curry']),
  meat('pigeon', 'Pigeon', 'Pigeon (kobutor)', 'কবুতর', 'কবুতরের মাংস', 'kobutor kabutar pigeon', 17.5, 7.5, [p('half', 60, 'half pigeon'), p('whole', 120, 'whole pigeon')], ['bhuna']),
  meat('mutton', 'Mutton', 'Mutton (khasi)', 'খাসি', 'খাসির মাংস', 'khasi khashi khasir mutton goat', 19, 8, [p('piece', 45), p('serving', 100, 'serving (2–3 pieces)'), p('bowl', 180)], ['curry', 'bhuna', 'rezala', 'kalia'], { tags: ['red_meat', 'purine'] }),
  meat('beef', 'Beef', 'Beef (goru)', 'গরু', 'গরুর মাংস', 'goru gorur beef gosht', 19.5, 12.5, [p('piece', 45), p('serving', 100, 'serving (2–3 pieces)'), p('bowl', 180)], ['curry', 'bhuna', 'kalia', 'kabab'], { tags: ['red_meat', 'purine'] }),
  meat('beef_liver', 'Gorur kolija', 'Beef liver (kolija)', 'গরুর কলিজা', 'গরুর কলিজা', 'kolija koliza beef liver', 20.4, 3.6, [p('serving', 80)], ['bhuna'], { c: 3.9, tags: ['red_meat', 'purine'] }),
];

/** Older foods that are part of a group: [food id, group id, style id]. Their own values are kept. */
export const EXISTING_IN_GROUP: [string, string, string][] = [
  ['rui_curry', 'rui', 'jhol'], ['ilish_curry', 'ilish', 'jhol'], ['pangas', 'pangas', 'jhol'], ['prawn', 'chingri', 'jhol'],
  ['chicken_curry', 'chicken', 'curry'], ['chicken_roast', 'chicken', 'roast'], ['fried_chicken', 'chicken', 'fried'], ['chicken_tikka', 'chicken', 'grill'],
  ['beef_curry', 'beef', 'curry'], ['kala_bhuna', 'beef', 'kala bhuna'], ['mutton_curry', 'mutton', 'curry'],
];
const COVERED = new Set(EXISTING_IN_GROUP.map(([, g, s]) => `${g}:${s}`));

const r1 = (v: number) => Math.round(v * 10) / 10;

function cook(b: Base, s: Style): Nutrients {
  const yld = s.yld * (b.swell ?? 1);
  // Fatty fish (ilish, baim) give out their own oil when fried, so they soak up less.
  const oil = b.f >= 10 && s.id === 'bhaja' ? s.oil * 0.4 : s.oil;
  const protein = (s.share * b.p) / yld + (s.extraP ?? 0);
  const fat = (s.share * b.f) / yld + oil + (s.extraF ?? 0);
  const carbs = s.carbs + (s.share * (b.c ?? 0)) / yld;
  return {
    kcal: Math.round(4 * protein + 4 * carbs + 9 * fat),
    protein: r1(protein), carbs: r1(carbs), fat: r1(fat),
    fiber: r1(s.fiber), sugar: r1(s.sugar), sodium: Math.round(b.sodium ?? s.sodium),
  };
}

function build(b: Base, cat: FoodCategory): Food[] {
  return b.styles.filter(id => !COVERED.has(`${b.id}:${id}`)).map(id => {
    const s = STYLES[id];
    const n = cook(b, s);
    const tags = new Set<FoodTag>([...(b.tags ?? []), ...(s.tags ?? [])]);
    if (n.protein >= 12) tags.add('high_protein');
    if (n.fat >= 12) tags.add('oily');
    return {
      id: `${b.id}_${s.id}`,
      name: `${b.name} ${s.label}`,
      bn: s.bn(b),
      aliases: `${b.aliases} ${s.aliases}`.split(' '),
      cat, per100: n,
      portions: [...(s.portions ?? b.portions)],
      tags: [...tags],
      source: 'Recipe' as const,
      group: b.id, groupName: b.groupName, style: s.short,
    };
  });
}

export const FISH_FOODS: Food[] = FISH.flatMap(b => build(b, 'Fish'));
export const MEAT_FOODS: Food[] = MEAT.flatMap(b => build(b, 'Meat & poultry'));

/** Group name and style label for the older foods listed in EXISTING_IN_GROUP. */
export function groupInfo(foodId: string): Pick<Food, 'group' | 'groupName' | 'style'> | null {
  const hit = EXISTING_IN_GROUP.find(([id]) => id === foodId);
  if (!hit) return null;
  const [, group, style] = hit;
  const base = [...FISH, ...MEAT].find(b => b.id === group)!;
  return { group, groupName: base.groupName, style: STYLES[style]?.short ?? style[0].toUpperCase() + style.slice(1) };
}
