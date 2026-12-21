/**
 * How-I-feel symptoms Nüdge recognizes in a daily note, in English, Banglish and Bangla.
 * `suspects` are the everyday factors commonly linked to the symptom; the analysis checks
 * the user's own logs to see which of them actually go together for this person.
 */
export type FactorId =
  | 'late_dinner' | 'fried' | 'spicy' | 'sweet' | 'low_water' | 'short_sleep' | 'caffeine' | 'skipped_breakfast'
  | 'low_activity' | 'high_sodium' | 'red_meat' | 'big_meal' | 'low_fiber' | 'long_gap' | 'fast_food' | 'smoking';

export interface Symptom {
  id: string;
  name: string;
  bn: string;
  keywords: string[];
  suspects: FactorId[];
  tips: string[];
  /** When it needs a doctor rather than a habit change. */
  warning?: string;
}

export const SYMPTOMS: Symptom[] = [
  {
    id: 'acidity', name: 'Acidity / heartburn', bn: 'গ্যাস্ট্রিক / বুক জ্বালা',
    keywords: ['acidity', 'acid', 'heartburn', 'heart burn', 'gastric', 'gas', 'gastric problem', 'buk jala', 'buk jwala', 'bukjala', 'chest burning', 'burning chest', 'sour burp', 'tok dhekur', 'tok dhekur', 'reflux', 'অ্যাসিডিটি', 'গ্যাস', 'গ্যাস্ট্রিক', 'বুক জ্বালা', 'বুক জ্বলা', 'টক ঢেকুর'],
    suspects: ['late_dinner', 'fried', 'spicy', 'long_gap', 'skipped_breakfast', 'caffeine', 'big_meal', 'smoking'],
    tips: ['Eat dinner at least 2–3 hours before you lie down.', 'Don\'t go more than 4 hours without eating; keep a small snack (muri, biscuit, banana).', 'Go easy on fried and very spicy food, and on tea or coffee on an empty stomach.'],
    warning: 'See a doctor if you have black stools, vomit blood, trouble swallowing, or heartburn most days for weeks.',
  },
  {
    id: 'bloating', name: 'Bloating', bn: 'পেট ফাঁপা',
    keywords: ['bloating', 'bloated', 'pet fapa', 'pet fapa', 'pet fulse', 'pet fule', 'pet bhar', 'pet vari', 'pet bhari', 'stomach full', 'পেট ফাঁপা', 'পেট ফুলে', 'পেট ভার'],
    suspects: ['big_meal', 'fried', 'fast_food', 'late_dinner', 'high_sodium'],
    tips: ['Eat slowly and stop at about 80% full.', 'A 10-minute walk after meals helps digestion.', 'Watch which foods do it: dal, chola and fizzy drinks are common ones.'],
  },
  {
    id: 'constipation', name: 'Constipation', bn: 'কোষ্ঠকাঠিন্য',
    keywords: ['constipation', 'constipated', 'koshto kathinno', 'kosto kathinno', 'koshtokathinno', 'paikhana hocche na', 'toilet hocche na', 'hard stool', 'কোষ্ঠকাঠিন্য', 'কোষ্ঠ', 'পায়খানা হচ্ছে না'],
    suspects: ['low_fiber', 'low_water', 'low_activity'],
    tips: ['Add shak, sabji, fruit (papaya, guava) or isabgul for fiber.', 'Drink enough water, especially in the morning.', 'Walk daily; movement helps the gut move too.'],
    warning: 'See a doctor for blood in stool, weight loss without trying, or constipation lasting more than 3 weeks.',
  },
  {
    id: 'loose_motion', name: 'Loose motion', bn: 'পাতলা পায়খানা',
    keywords: ['diarrhea', 'diarrhoea', 'loose motion', 'loose motions', 'patla paikhana', 'pet kharap', 'stomach upset', 'upset stomach', 'পাতলা পায়খানা', 'পেট খারাপ', 'ডায়রিয়া'],
    suspects: ['fast_food', 'fried'],
    tips: ['Drink ORS (oral saline) after each loose motion, not just water.', 'Eat light: rice, jau, banana, toast, doi.', 'Street food and cut fruit left out are common causes.'],
    warning: 'See a doctor for blood in stool, high fever, signs of dehydration (very little urine, dizziness), or if it lasts more than 2 days.',
  },
  {
    id: 'headache', name: 'Headache', bn: 'মাথা ব্যথা',
    keywords: ['headache', 'head ache', 'head pain', 'migraine', 'matha betha', 'matha bytha', 'matha batha', 'matha byatha', 'mathabetha', 'matha dhorse', 'matha dhoreche', 'মাথা ব্যথা', 'মাথাব্যথা', 'মাথা ধরেছে', 'মাথা ধরা', 'মাইগ্রেন'],
    suspects: ['low_water', 'short_sleep', 'skipped_breakfast', 'long_gap', 'caffeine'],
    tips: ['Drink a glass or two of water first; mild dehydration is a common cause.', 'Regular meals and 7–8 hours of sleep prevent many headaches.', 'Take screen breaks: look away every 20 minutes.'],
    warning: 'Get help right away for a sudden, very severe headache, or one with fever and stiff neck, weakness, confusion or trouble speaking.',
  },
  {
    id: 'tired', name: 'Tiredness / low energy', bn: 'ক্লান্তি / দুর্বল',
    keywords: ['tired', 'tiredness', 'fatigue', 'exhausted', 'low energy', 'no energy', 'weak', 'weakness', 'lethargic', 'sleepy', 'klanto', 'klanti', 'durbol', 'durbal', 'ghum ghum', 'shorir durbol', 'ক্লান্ত', 'ক্লান্তি', 'দুর্বল', 'দুর্বলতা', 'ঘুম ঘুম'],
    suspects: ['short_sleep', 'skipped_breakfast', 'sweet', 'low_water', 'low_activity', 'smoking'],
    tips: ['Start the day with breakfast that has protein (egg, dal, doi).', 'Sugary snacks give a quick high and then a crash.', 'A short walk often helps more than another cup of tea.'],
    warning: 'If you\'re tired for weeks despite sleeping well, ask a doctor to check for anaemia, thyroid or blood sugar.',
  },
  {
    id: 'poor_sleep', name: 'Poor sleep', bn: 'ঘুম কম / ঘুম হয় না',
    keywords: ['insomnia', 'cant sleep', 'can\'t sleep', 'couldnt sleep', 'couldn\'t sleep', 'poor sleep', 'bad sleep', 'no sleep', 'sleepless', 'ghum hoy na', 'ghum hoyni', 'ghum hocche na', 'ghum kom', 'ghum aschena', 'ঘুম হয় না', 'ঘুম হয়নি', 'ঘুম কম', 'ঘুম আসে না'],
    suspects: ['caffeine', 'late_dinner', 'big_meal', 'low_activity', 'smoking'],
    tips: ['No tea or coffee after Asr.', 'Keep the phone away for the last 30 minutes before bed.', 'Wake up at the same time every day, even on Fridays.'],
  },
  {
    id: 'dizzy', name: 'Dizziness', bn: 'মাথা ঘোরা',
    keywords: ['dizzy', 'dizziness', 'lightheaded', 'light headed', 'vertigo', 'matha ghora', 'matha ghure', 'matha ghurche', 'chokhe ondhokar', 'মাথা ঘোরা', 'মাথা ঘুরছে', 'মাথা ঘুরে', 'চোখে অন্ধকার'],
    suspects: ['low_water', 'skipped_breakfast', 'long_gap', 'short_sleep'],
    tips: ['Sit or lie down until it passes; then drink water and eat something.', 'Stand up slowly after sitting or lying down.'],
    warning: 'See a doctor if you faint, or have dizziness with chest pain, palpitations, or weakness on one side.',
  },
  {
    id: 'cough', name: 'Cough / short of breath', bn: 'কাশি / শ্বাসকষ্ট',
    keywords: ['cough', 'coughing', 'kashi', 'kasi', 'khashi', 'breathless', 'short of breath', 'shortness of breath', 'shash kosto', 'shashkosto', 'hapani', 'কাশি', 'শ্বাসকষ্ট', 'হাঁপানি', 'দম বন্ধ'],
    suspects: ['smoking', 'low_water'],
    tips: ['Every cigarette you skip lets your airways recover a little; a smoker\'s cough often gets better within weeks of cutting down.', 'Warm water with honey and ginger soothes the throat.'],
    warning: 'See a doctor for a cough lasting more than 3 weeks, coughing blood, chest pain, fever, or getting breathless easily.',
  },
  {
    id: 'joint_pain', name: 'Joint / knee pain', bn: 'গিঁটে / হাঁটু ব্যথা',
    keywords: ['knee pain', 'joint pain', 'joints hurt', 'joint ache', 'hatu betha', 'hantu betha', 'hatur betha', 'gite betha', 'gate betha', 'হাঁটু ব্যথা', 'হাঁটুতে ব্যথা', 'গিঁটে ব্যথা', 'জয়েন্ট ব্যথা'],
    suspects: ['red_meat', 'low_activity'],
    tips: ['Choose low-impact exercise: walking on flat ground, cycling, swimming.', 'Strong thigh muscles protect the knee: try slow sit-to-stands from a chair.'],
    warning: 'See a doctor for a hot, red or swollen joint, or pain after an injury.',
  },
  {
    id: 'back_pain', name: 'Back pain', bn: 'কোমর / পিঠ ব্যথা',
    keywords: ['back pain', 'backache', 'back ache', 'lower back pain', 'komor betha', 'komor bytha', 'komre betha', 'pith betha', 'piṭh betha', 'কোমর ব্যথা', 'পিঠ ব্যথা', 'কোমরে ব্যথা'],
    suspects: ['low_activity', 'short_sleep'],
    tips: ['Get up and move for 2 minutes every 30–45 minutes of sitting.', 'Gentle walking usually helps more than bed rest.'],
    warning: 'Get help urgently for back pain with numbness around the groin, leg weakness, or loss of bladder control.',
  },
  {
    id: 'stress', name: 'Stress / anxiety', bn: 'দুশ্চিন্তা / টেনশন',
    keywords: ['stress', 'stressed', 'anxiety', 'anxious', 'tension', 'tense', 'worried', 'panic', 'chinta', 'dushchinta', 'tension e', 'অস্থির', 'দুশ্চিন্তা', 'টেনশন', 'চিন্তা', 'ভয়'],
    suspects: ['short_sleep', 'caffeine', 'low_activity', 'smoking'],
    tips: ['Try 4-7-8 breathing: in for 4, hold for 7, out for 8. Repeat four times.', 'A 20-minute walk lowers stress for hours afterwards.', 'Talk to someone you trust.'],
    warning: 'If you have thoughts of harming yourself, please talk to someone now. Kaan Pete Roi (BD emotional support): 09612-119911.',
  },
  {
    id: 'low_mood', name: 'Low mood', bn: 'মন খারাপ',
    keywords: ['sad', 'low mood', 'depressed', 'down', 'feeling down', 'unhappy', 'upset', 'mon kharap', 'monkharap', 'mon valo na', 'mon bhalo na', 'মন খারাপ', 'মন ভালো না', 'বিষণ্ণ'],
    suspects: ['short_sleep', 'low_activity', 'sweet'],
    tips: ['Get some daylight and a short walk in the morning.', 'Keep regular sleep and meal times; both affect mood.', 'Talk to a friend or family member.'],
    warning: 'If you feel low most days for 2 weeks or more, please see a doctor or counsellor. Kaan Pete Roi: 09612-119911.',
  },
  {
    id: 'cravings', name: 'Cravings / overeating', bn: 'বেশি খাওয়া / লোভ',
    keywords: ['craving', 'cravings', 'overate', 'over ate', 'overeating', 'binge', 'always hungry', 'very hungry', 'beshi kheyechi', 'beshi khaisi', 'beshi khailam', 'khub khida', 'khida lage', 'বেশি খেয়েছি', 'খুব খিদে', 'খিদে'],
    suspects: ['short_sleep', 'skipped_breakfast', 'sweet', 'long_gap'],
    tips: ['Eat protein at every meal; it keeps you full longer.', 'Don\'t skip breakfast; big hunger later leads to overeating.', 'Short sleep raises hunger the next day.'],
  },
];

export const SYMPTOM = Object.fromEntries(SYMPTOMS.map(s => [s.id, s])) as Record<string, Symptom>;

/** Words meaning the day was fine, so it counts as a symptom-free day. */
export const FINE_WORDS = ['fine', 'good', 'great', 'okay', 'ok', 'normal', 'well', 'valo', 'bhalo', 'bhalo achi', 'valo achi', 'ভালো', 'ভাল', 'ঠিক আছে'];
