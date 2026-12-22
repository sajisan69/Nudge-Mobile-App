// Shared domain types. These are also the shapes the backend API sends and receives (see docs/API.md).

export type Sex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type WeightGoalType = 'lose' | 'maintain' | 'gain';
export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner' | 'late' | 'other';
export type BodyArea =
  | 'head' | 'neck' | 'shoulder' | 'chest' | 'stomach' | 'upper_back' | 'lower_back'
  | 'arm' | 'wrist' | 'hip' | 'knee' | 'ankle';

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Session {
  token: string;
  user: User;
}

/** A health condition the user has: picked from the list, or recognized from their own words. */
export interface ConditionEntry {
  id: string;
  source: 'picked' | 'recognized';
  /** The word or phrase that triggered recognition, e.g. "sugar". */
  matched?: string;
}

export interface WeightGoal {
  type: WeightGoalType;
  /** kg per week, used when losing or gaining */
  pace: number;
  targetKg?: number;
}

export interface Profile {
  name: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: WeightGoal;
  conditions: ConditionEntry[];
  /** Family history the user mentioned (condition ids), shown as risk notes only. */
  familyHistory: string[];
  /** Free text the user typed about their health. Kept so recognition can be re-run. */
  healthNotes: string;
  bodyAreas: BodyArea[];
  updatedAt: string;
}

export interface Nutrients {
  kcal: number;
  protein: number; // g
  carbs: number;   // g
  fat: number;     // g
  fiber: number;   // g
  sugar: number;   // g
  sodium: number;  // mg
}

export type GoalKey =
  | 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sugarMax' | 'sodiumMax'
  | 'waterMl' | 'steps' | 'activeMin' | 'sleepH';
export type Goals = Record<GoalKey, number>;

export interface FoodPortion {
  id: string;      // e.g. "plate"
  label: string;   // e.g. "plate"
  grams: number;   // grams (or ml for drinks) in one portion
}

export type FoodTag =
  | 'fried' | 'sweet' | 'salty' | 'spicy' | 'oily' | 'refined_carb' | 'high_fiber' | 'high_protein'
  | 'red_meat' | 'caffeine' | 'whole_grain' | 'vegetable' | 'fruit' | 'dairy' | 'processed' | 'purine';

export interface Food {
  id: string;
  name: string;
  bn: string;              // Bangla name
  aliases: string[];       // Banglish / alternate spellings for search
  cat: FoodCategory;
  per100: Nutrients;       // per 100 g (or 100 ml for drinks)
  portions: FoodPortion[]; // the first one is the default
  tags: FoodTag[];
  source: 'USDA' | 'FCT-BD' | 'Recipe';
  custom?: boolean;
  /** Foods that are one ingredient cooked different ways share a group, e.g. "rui". */
  group?: string;
  /** Name of the group, e.g. "Rui fish". */
  groupName?: string;
  /** Cooking style within the group, e.g. "jhol", "bhaja". */
  style?: string;
}
export type FoodCategory = 'Rice & grains' | 'Breads' | 'Curries' | 'Fish' | 'Meat & poultry' | 'Eggs & dairy' | 'Vegetables & bhorta' | 'Snacks' | 'Sweets' | 'Fruits' | 'Drinks' | 'Fast food' | 'My foods';

export interface FoodEntry {
  id: string;
  foodId: string;
  meal: MealId;
  portionId: string;
  qty: number;
  /** Total grams eaten; stored so totals stay right even if the food database changes. */
  grams: number;
  /** Nutrients of this entry, stored the same way. */
  n: Nutrients;
  at: number;
}

export interface ActivityEntry {
  id: string;
  type: string; // activity id from data/activities
  minutes: number;
  kcal: number; // net kcal burned above resting
  at: number;
}

export type MedKind = 'tablet' | 'capsule' | 'syrup' | 'nasal' | 'drops' | 'inhaler' | 'cream' | 'injection' | 'other';
export interface MedEntry { id: string; name: string; kind: MedKind; reason?: string; dose?: string; at: number }

export interface DayLog {
  date: string; // YYYY-MM-DD
  food: FoodEntry[];
  activities: ActivityEntry[];
  waterMl: number;
  steps: number;
  sleepH: number | null;
  mood: number | null; // 0..4
  weightKg: number | null;
  skipped: MealId[];
  /** Times (ms) a cigarette was smoked. */
  cigs?: number[];
  /** Cravings beaten (the user chose not to smoke). */
  resisted?: number;
  /** When a "wait it out" pause ends (ms): a check-in reminder fires then. */
  urgeAt?: number;
  /** 'health' when steps came from Health Connect rather than typed in. */
  stepsSource?: 'health';
  /** What kind of day the user said it is: classes, an off day, or busy with something else. */
  dayType?: 'class' | 'off' | 'busy';
  /** Bed and wake time for last night's sleep (HH:MM), and where it came from. */
  sleepBed?: string;
  sleepWake?: string;
  sleepSource?: 'phone' | 'health' | 'manual';
  /** Phone use that day, from Android usage access. */
  screen?: ScreenDay;
  /** Varsity today: 'on' = on campus, 'off' = not going. */
  campus?: 'on' | 'off';
  /** Study sessions. */
  study?: { id: string; subject: string; min: number; at: number }[];
  /** Tasbih counts for the day, by dhikr id. */
  dhikr?: Record<string, number>;
  /** "How are you right now?" check-ins (mood 0 = awful … 4 = great). `mood` keeps the latest. */
  checkins?: { at: number; mood: number; tags?: string[] }[];
  /** Medicines taken that day. */
  meds?: MedEntry[];
  /** Daan / sadaqah given that day. */
  daan?: DaanEntry[];
  /** Prayers marked as prayed today. */
  prayers?: PrayerId[];
  /** How the user felt, in their own words. */
  note?: string;
  /** Symptom ids recognized from the note (see data/symptoms). */
  symptoms?: string[];
}

export interface ScreenDay {
  /** Minutes of screen time. */
  min: number;
  /** Minutes between 11 PM and 5 AM. */
  late: number;
  unlocks: number;
  /** Top apps: [name, minutes]. */
  top: [string, number][];
  /** Minutes per hour of the day (24 values). */
  hours?: number[];
}

export interface ClassSlot {
  id: string;
  /** 0 = Sunday. */
  day: number;
  start: string;
  end: string;
  subject: string;
  room?: string;
}

export interface RoutineSettings {
  classes: ClassSlot[];
  /** Minutes before each class to remind (0 = off). */
  remindBefore: number;
  /** Ask each morning on days without classes: "Is today your off day?" */
  askOff: boolean;
  askOffTime: string;
  /** "First class at 8 tomorrow: bed by 11:15" the night before class days. */
  bedNudge: boolean;
}

export interface WellSettings {
  /** Read screen time (Android usage access). */
  screen: boolean;
  screenGoalMin: number;
  /** Estimate sleep from when the phone was last and first used. */
  sleepFromPhone: boolean;
  /** Read sleep from Health Connect. */
  sleepFromHealth: boolean;
}

export interface DaanEntry { id: string; amount: number; kind: string; note: string; at: number }

export interface DeenSettings {
  /** Daan goal per month, taka (0 = none). */
  daanGoal: number;
  /** Tasbih the counter opens on. */
  tasbih: string;
}

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface SalahSettings {
  on: boolean;
  /** City id from data/cities (prayer times are worked out on the phone, no location access). */
  city: string;
  /** Asr method: Hanafi (most of Bangladesh) or standard (Shafi'i, Maliki, Hanbali). */
  asr: 'hanafi' | 'standard';
  remind: boolean;
  /** Minutes before the prayer time to remind (0 = at the time). */
  remindBefore: number;
  prayers: PrayerId[];
  /** Time water reminders to just after each prayer instead of every few hours. */
  anchorWater: boolean;
  /** Remind the daily walk after Asr instead of at a fixed time. */
  anchorWalk: boolean;
  /** Show the daily prayer checklist. */
  track: boolean;
  /** Ramadan mode: Sehri and Iftar reminders, water between Iftar and Sehri, no daytime meal reminders. */
  ramadan: boolean;
}

export interface ProgramSettings {
  /** Program id from data/programs. */
  id: string;
  /** First day of the program, YYYY-MM-DD. */
  start: string;
  /** When to remind about the day's session, HH:MM. */
  time: string;
  remind: boolean;
}

export interface Payment {
  id: string;
  name: string;
  cat: string;
  amount: number;
  due: string;
  day: number;
  repeat: 'monthly' | 'once';
  paidAt: string | null;
  history: { due: string; paidOn: string; amount: number }[];
}

export interface Loan {
  id: string;
  name: string;
  total: number;
  instalment: number;
  /** 'once': paid back in one go by `nextDue`; 'monthly' (default): monthly instalments. */
  mode?: 'once' | 'monthly';
  paid: number;
  nextDue: string;
  day: number;
  history: { due: string; paidOn: string; amount: number }[];
}

export interface CustomReminder {
  id: string;
  title: string;
  time: string;     // HH:MM
  days: number[];   // 0 = Sunday
  on: boolean;
}

export interface ReminderSettings {
  enabled: boolean;
  quietStart: string;
  quietEnd: string;
  meals: { on: boolean; breakfast: string; lunch: string; dinner: string };
  water: { on: boolean; start: string; end: string; everyMin: number; onlyIfBehind: boolean };
  activity: { on: boolean; time: string };
  postMealWalk: { on: boolean; delayMin: number };
  snacks: { on: boolean; times: string[] };
  sleep: { on: boolean; bedtime: string };
  weighIn: { on: boolean; day: number; time: string };
  payments: { on: boolean; time: string; daysBefore: number[] };
  custom: CustomReminder[];
}

export interface Settings {
  goalOverrides: Partial<Goals>;
  reminders: ReminderSettings;
  theme: 'dark' | 'light';
  glassMl: number;
  salah: SalahSettings;
  program: ProgramSettings | null;
  health: HealthSettings;
  smoke: SmokeSettings;
  deen: DeenSettings;
  varsity: VarsitySettings;
  study: StudySettings;
  routine: RoutineSettings;
  /** Money goals: buy something, donate, gift… with a daily / weekly saving plan. */
  savings: SavingGoal[];
  /** Mood check-in reminders. */
  moodCheck: { remind: boolean; times: string[] };
  well: WellSettings;
  /** Optional PIN lock. The PIN is stored only as a salted PBKDF2 hash. */
  lock: { hash: string; salt: string; afterMin: number } | null;
}

export interface VarsitySettings {
  on: boolean;
  /** Class days, 0 = Sunday. */
  days: number[];
  /** When to ask "Going to varsity today?". */
  askTime: string;
  /** Usual time on campus (nudges only in this window). */
  start: string;
  end: string;
  /** Minutes between water nudges on campus (0 = off). */
  waterEvery: number;
  /** Minutes between smoke-less nudges on campus (0 = off; only if the cigarette tracker is on). */
  smokeEvery: number;
}

export interface Exam {
  id: string;
  kind: 'CT' | 'Quiz' | 'Mid' | 'Final' | 'Assignment' | 'Lab' | 'Presentation';
  subject: string;
  date: string;
  time?: string;
  note?: string;
  done?: boolean;
  /** Free text, e.g. "17/20". */
  marks?: string;
}

export interface StudySettings {
  goalMin: number;
  subjects: string[];
  exams: Exam[];
  remind: boolean;
  remindTime: string;
}

export interface SmokeSettings {
  on: boolean;
  /** Most cigarettes a day. */
  limit: number;
  /** Lower the limit by 1 every `cutEveryDays` days, starting `cutFrom`. */
  cutDown: boolean;
  cutEveryDays: number;
  cutFrom: string;
  /** Price of one cigarette, taka. */
  price: number;
  /** Heads-up before the times you usually smoke, once today's limit is used up. */
  remind: boolean;
}

/** Steps read from Android Health Connect (filled by Vivo Health, Google Fit, Samsung Health, watches...). */
export interface HealthSettings {
  steps: boolean;
  /** Count steps with the phone's own step sensor. */
  phone?: boolean;
}

/** Everything that belongs to one user. */
export type SavingKind = 'buy' | 'donate' | 'gift' | 'emergency' | 'trip' | 'study' | 'other';
export type SavingPlace = 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket' | 'dps' | 'other';
export type SavingFreq = 'daily' | 'weekly' | 'monthly';
export interface SavingGoal {
  id: string; kind: SavingKind; title: string; target: number;
  start: string; deadline: string; // YYYY-MM-DD
  place: SavingPlace; placeNote?: string;
  freq: SavingFreq; remind: boolean; remindTime: string;
  /** Each saving (deposit); a negative amount is money taken out. */
  deposits: { id: string; date: string; amount: number }[];
  done?: boolean;
}

export interface UserData {
  profile: Profile | null;
  settings: Settings;
  days: Record<string, DayLog>;
  payments: Payment[];
  loans: Loan[];
  customFoods: Food[];
}
