import type { BodyArea, FoodTag } from '../types';

/**
 * Health conditions Nudge understands.
 * keywords: English, Banglish (romanized Bangla) and Bangla script. Matching is case-insensitive,
 * tolerant of small typos for longer words, and ignores negated mentions ("no diabetes").
 */
export interface Condition {
  id: string;
  name: string;
  group: 'Metabolic' | 'Heart & blood' | 'Digestive' | 'Bones & muscles' | 'Hormonal' | 'Other';
  keywords: string[];
  areas?: BodyArea[];
  effects: {
    /** Changes to the daily targets. */
    carbPct?: number;          // cap carbs at this % of calories
    sugarPct?: number;         // free sugar limit (% of calories)
    sodiumMax?: number;        // mg/day
    proteinPerKg?: number;     // override g/kg
    proteinCapPerKg?: number;  // upper limit g/kg (e.g. kidney disease)
    fiberMin?: number;         // g/day
    satFatNote?: boolean;
    water?: 'doctor';          // don't push extra water; follow the doctor's limit
    activeMin?: number;        // minimum daily active minutes
    lowImpact?: boolean;       // prefer gentle activities
    stepsMax?: number;
    noDeficit?: boolean;       // don't recommend a calorie deficit
    extraSnacks?: boolean;     // small, frequent meals
    sleepMin?: number;
  };
  /** Food tags to avoid (red) or limit (amber). */
  avoid: FoodTag[];
  limit: FoodTag[];
  prefer: FoodTag[];
  tips: string[];
  /** When to see a doctor. Shown prominently. */
  warning?: string;
}

export const CONDITIONS: Condition[] = [
  {
    id: 'diabetes', name: 'Diabetes (high blood sugar)', group: 'Metabolic',
    keywords: ['diabetes', 'diabetic', 'diabetis', 'sugar', 'blood sugar', 'high sugar', 'suger', 'dm', 't2d', 'type 2', 'type-2', 'type 1', 'insulin', 'hba1c', 'ডায়াবেটিস', 'ডায়াবেটিক', 'সুগার', 'বহুমূত্র', 'ডাইবেটিস'],
    effects: { carbPct: 45, sugarPct: 5, fiberMin: 30, activeMin: 40, extraSnacks: true },
    avoid: ['sweet'], limit: ['refined_carb', 'fried'], prefer: ['high_fiber', 'whole_grain', 'vegetable', 'high_protein'],
    tips: [
      'Keep rice to about 1 plate per meal (half is better). Fill half your plate with shak, sabji and salad.',
      'Walk for 10–15 minutes after lunch and dinner. It brings blood sugar down.',
      'Swap sweet tea, soft drinks, mishti and juice for tea without sugar, water or a guava.',
      'Choose atta roti or red rice over paratha, puri and white bread.',
      'Eat at the same times every day and don\'t skip meals, especially if you take medicine or insulin.',
    ],
    warning: 'If you take insulin or sugar-lowering tablets, ask your doctor before cutting calories or exercising hard. Low blood sugar can be dangerous.',
  },
  {
    id: 'prediabetes', name: 'Prediabetes / insulin resistance', group: 'Metabolic',
    keywords: ['prediabetes', 'pre diabetes', 'pre-diabetes', 'borderline sugar', 'insulin resistance', 'impaired glucose', 'প্রিডায়াবেটিস'],
    effects: { carbPct: 50, sugarPct: 5, fiberMin: 28, activeMin: 40 },
    avoid: [], limit: ['sweet', 'refined_carb'], prefer: ['high_fiber', 'whole_grain', 'vegetable'],
    tips: [
      'Losing 5–7% of your body weight can stop prediabetes from turning into diabetes.',
      'Brisk walking 30–45 minutes a day makes your body handle sugar better.',
      'Cut sugary drinks first. That gives the biggest gain for the least effort.',
    ],
  },
  {
    id: 'hypertension', name: 'High blood pressure', group: 'Heart & blood',
    keywords: ['hypertension', 'high bp', 'bp', 'blood pressure', 'high blood pressure', 'pressure', 'high pressure', 'hypertensive', 'প্রেশার', 'উচ্চ রক্তচাপ', 'রক্তচাপ', 'হাই প্রেশার', 'বিপি'],
    effects: { sodiumMax: 1500, activeMin: 30 },
    avoid: ['salty'], limit: ['processed', 'fried', 'red_meat'], prefer: ['vegetable', 'fruit', 'high_fiber'],
    tips: [
      'Don\'t add raw salt (kancha lobon) to rice, salad or bhorta.',
      'Limit achar, chanachur, chips, instant noodles, shutki and fast food. They are full of salt.',
      'Eat potassium-rich foods: banana, shak, coconut water, dal.',
      'Walk 30 minutes or more on most days. It lowers BP by about 4–8 points.',
      'Take your BP medicine at the same time every day.',
    ],
    warning: 'If your BP is above 180/120, or you have a severe headache, chest pain or blurred vision, get medical care right away.',
  },
  {
    id: 'low_bp', name: 'Low blood pressure', group: 'Heart & blood',
    keywords: ['low bp', 'low pressure', 'low blood pressure', 'hypotension', 'লো প্রেশার', 'নিম্ন রক্তচাপ', 'প্রেশার কম'],
    effects: {},
    avoid: [], limit: [], prefer: [],
    tips: [
      'Drink enough water through the day. Dehydration makes low BP worse.',
      'Stand up slowly from lying or sitting.',
      'Don\'t skip meals. Small, regular meals help.',
    ],
    warning: 'If you faint, or feel dizzy often, see a doctor.',
  },
  {
    id: 'cholesterol', name: 'High cholesterol / lipids', group: 'Heart & blood',
    keywords: ['cholesterol', 'cholestrol', 'high cholesterol', 'lipid', 'lipids', 'triglyceride', 'triglycerides', 'ldl', 'dyslipidemia', 'কোলেস্টেরল', 'চর্বি বেশি'],
    effects: { fiberMin: 30, satFatNote: true },
    avoid: [], limit: ['fried', 'red_meat', 'oily', 'processed'], prefer: ['high_fiber', 'vegetable', 'fruit', 'whole_grain'],
    tips: [
      'Cut down on fried food, ghee, dalda, beef and mutton fat, and egg-yolk-heavy dishes.',
      'Eat fish, especially small fish and ilish, 2–3 times a week. It is good for your heart.',
      'Oats, dal, shak and fruit add fiber that lowers LDL cholesterol.',
    ],
  },
  {
    id: 'heart', name: 'Heart disease', group: 'Heart & blood',
    keywords: ['heart disease', 'heart problem', 'cardiac', 'heart attack', 'angina', 'stent', 'bypass', 'heart failure', 'হার্ট', 'হৃদরোগ', 'হার্টের সমস্যা', 'হার্ট অ্যাটাক'],
    effects: { sodiumMax: 1500, water: 'doctor', lowImpact: true, satFatNote: true },
    avoid: ['salty', 'fried'], limit: ['red_meat', 'processed', 'oily', 'caffeine'], prefer: ['vegetable', 'fruit', 'high_fiber'],
    tips: [
      'Use as little salt and oil as you can, and avoid fried and fast food.',
      'Gentle walking is good, but build up slowly and stop if you feel chest pain or breathlessness.',
      'Follow the fluid limit your doctor gave you.',
    ],
    warning: 'Ask your cardiologist before starting any exercise plan. Chest pain, sweating or breathlessness means emergency care.',
  },
  {
    id: 'gastric', name: 'Gastric / acidity / ulcer', group: 'Digestive',
    keywords: ['gastric', 'gastrik', 'gastritis', 'acidity', 'acid', 'heartburn', 'reflux', 'gerd', 'ulcer', 'peptic', 'gas', 'bloating', 'indigestion', 'buk jala', 'bukjala', 'গ্যাস্ট্রিক', 'গ্যাস', 'অ্যাসিডিটি', 'এসিডিটি', 'বুক জ্বালা', 'আলসার', 'অম্বল', 'বদহজম'],
    areas: ['stomach', 'chest'],
    effects: { extraSnacks: true },
    avoid: ['spicy'], limit: ['fried', 'oily', 'caffeine'], prefer: [],
    tips: [
      'Never skip meals. Eat something every 3–4 hours.',
      'Keep a light snack (muri, plain biscuits, a banana) for between meals.',
      'Don\'t drink tea or coffee on an empty stomach.',
      'Cut down on oily and spicy food like biryani, fuchka, chotpoti and bhuna.',
      'Finish dinner 2–3 hours before you lie down.',
    ],
    warning: 'If you vomit blood, have black stools or strong stomach pain, see a doctor right away.',
  },
  {
    id: 'ibs', name: 'IBS / constipation', group: 'Digestive',
    keywords: ['ibs', 'constipation', 'constipated', 'irritable bowel', 'piles', 'hemorrhoids', 'কোষ্ঠকাঠিন্য', 'পাইলস', 'পেট পরিষ্কার হয় না'],
    areas: ['stomach'],
    effects: { fiberMin: 30 },
    avoid: [], limit: ['fried', 'processed'], prefer: ['high_fiber', 'fruit', 'vegetable'],
    tips: [
      'Drink enough water. Fiber needs water to work.',
      'Eat guava, papaya, shak and dal every day.',
      'A walk after meals helps your digestion.',
    ],
  },
  {
    id: 'fatty_liver', name: 'Fatty liver', group: 'Digestive',
    keywords: ['fatty liver', 'nafld', 'liver fat', 'liver problem', 'ফ্যাটি লিভার', 'লিভারে চর্বি'],
    areas: ['stomach'],
    effects: { sugarPct: 5, activeMin: 40 },
    avoid: ['sweet'], limit: ['fried', 'refined_carb', 'processed'], prefer: ['high_fiber', 'vegetable'],
    tips: [
      'Losing 7–10% of your body weight can reverse fatty liver.',
      'Sugary drinks and sweets are the biggest cause. Cut them first.',
      'Do 40+ minutes of activity on most days.',
    ],
  },
  {
    id: 'kidney', name: 'Kidney disease', group: 'Other',
    keywords: ['kidney', 'ckd', 'kidney disease', 'renal', 'creatinine', 'dialysis', 'kidney stone', 'কিডনি', 'কিডনির সমস্যা', 'ডায়ালাইসিস'],
    areas: ['lower_back'],
    effects: { sodiumMax: 1500, proteinCapPerKg: 0.8, water: 'doctor' },
    avoid: ['salty', 'processed'], limit: ['red_meat', 'high_protein'], prefer: ['vegetable'],
    tips: [
      'Keep salt low and avoid processed and packaged foods.',
      'Don\'t eat too much protein. Ask your doctor or dietitian for your limit.',
      'Drink the amount of water your doctor advises. With kidney disease, more is not always better.',
    ],
    warning: 'Your water, protein and potassium limits must come from your nephrologist. Nüdge will not push you to drink more.',
  },
  {
    id: 'obesity', name: 'Overweight / obesity', group: 'Metabolic',
    keywords: ['overweight', 'obese', 'obesity', 'weight loss', 'lose weight', 'fat', 'too fat', 'belly fat', 'mota', 'মোটা', 'ওজন বেশি', 'মেদ', 'ভুঁড়ি'],
    effects: { activeMin: 45 },
    avoid: [], limit: ['fried', 'sweet', 'refined_carb'], prefer: ['high_protein', 'high_fiber', 'vegetable'],
    tips: [
      'Cut rice down to 1 plate and add more sabji and dal. You will stay full with fewer calories.',
      'Swap paratha and puri for roti, and skip fried snacks like singara and piyaju.',
      'Drink a glass of water before each meal.',
      'Aim for 45 minutes of brisk walking a day, even split into 2–3 parts.',
    ],
  },
  {
    id: 'underweight', name: 'Underweight', group: 'Metabolic',
    keywords: ['underweight', 'too thin', 'skinny', 'weight gain', 'gain weight', 'low weight', 'chikon', 'চিকন', 'ওজন কম', 'রোগা'],
    effects: { noDeficit: true },
    avoid: [], limit: [], prefer: ['high_protein', 'dairy'],
    tips: [
      'Eat 3 meals and 2–3 snacks. Add milk, eggs, banana and peanuts.',
      'Add a little extra oil, ghee or nuts to meals for healthy calories.',
      'Do some strength exercises so the weight you gain is muscle.',
    ],
  },
  {
    id: 'thyroid', name: 'Thyroid (hypothyroid)', group: 'Hormonal',
    keywords: ['thyroid', 'hypothyroid', 'hypothyroidism', 'hyperthyroid', 'tsh', 'thyroxine', 'থাইরয়েড', 'থাইরয়েডের সমস্যা'],
    areas: ['neck'],
    effects: {},
    avoid: [], limit: ['processed'], prefer: ['high_fiber'],
    tips: [
      'Take thyroxine on an empty stomach, 30–60 minutes before breakfast.',
      'Use iodized salt (in normal amounts).',
      'Regular walking helps with the tiredness and weight gain thyroid problems cause.',
    ],
  },
  {
    id: 'pcos', name: 'PCOS', group: 'Hormonal',
    keywords: ['pcos', 'pcod', 'polycystic', 'irregular period', 'irregular periods', 'পিসিওএস', 'অনিয়মিত মাসিক'],
    effects: { carbPct: 45, sugarPct: 5, activeMin: 40 },
    avoid: ['sweet'], limit: ['refined_carb', 'processed'], prefer: ['high_fiber', 'high_protein', 'whole_grain'],
    tips: [
      'Lower-sugar, higher-protein meals help with insulin resistance in PCOS.',
      'Doing 150+ minutes of activity a week helps regulate periods.',
    ],
  },
  {
    id: 'anemia', name: 'Anemia (low hemoglobin)', group: 'Heart & blood',
    keywords: ['anemia', 'anaemia', 'anemic', 'low hb', 'low hemoglobin', 'iron deficiency', 'রক্তশূন্যতা', 'রক্তস্বল্পতা', 'হিমোগ্লোবিন কম'],
    effects: {},
    avoid: [], limit: ['caffeine'], prefer: ['high_protein', 'vegetable', 'fruit'],
    tips: [
      'Eat iron-rich foods: lal shak, kochu shak, dal, liver, small fish and eggs.',
      'Have a guava, lemon or orange with meals. Vitamin C helps you absorb iron.',
      'Leave an hour between tea and your meals. Tea blocks iron.',
    ],
  },
  {
    id: 'gout', name: 'Gout / high uric acid', group: 'Bones & muscles',
    keywords: ['gout', 'uric acid', 'uric', 'ইউরিক এসিড', 'গেঁটে বাত'],
    areas: ['ankle', 'knee'],
    effects: {},
    avoid: ['purine'], limit: ['red_meat', 'sweet'], prefer: ['vegetable', 'dairy'],
    tips: [
      'Limit beef, mutton, organ meat and prawns. They raise uric acid.',
      'Drink plenty of water so your kidneys can flush out uric acid.',
      'Avoid sugary drinks.',
    ],
  },
  {
    id: 'back_pain', name: 'Back pain', group: 'Bones & muscles',
    keywords: ['back pain', 'backpain', 'lower back', 'spine', 'disc', 'slip disc', 'sciatica', 'lumbar', 'komor betha', 'komor batha', 'pith betha', 'কোমর ব্যথা', 'পিঠে ব্যথা', 'মেরুদণ্ড', 'ব্যাক পেইন'],
    areas: ['lower_back'],
    effects: { lowImpact: true },
    avoid: [], limit: [], prefer: [],
    tips: [
      'Short, frequent walks help more than one long walk.',
      'Stand up and stretch every 30–45 minutes when you study or work.',
      'Lift with your knees, not your back.',
      'Keep your phone and screen at eye level.',
    ],
    warning: 'If the pain spreads down your leg with numbness or weakness, or you lose bladder control, see a doctor right away.',
  },
  {
    id: 'knee_pain', name: 'Knee / joint pain, arthritis', group: 'Bones & muscles',
    keywords: ['knee', 'knee pain', 'joint pain', 'arthritis', 'osteoarthritis', 'rheumatoid', 'joints', 'hatu betha', 'বাত', 'হাঁটু ব্যথা', 'হাটু ব্যথা', 'গিঁটে ব্যথা', 'জয়েন্ট ব্যথা'],
    areas: ['knee'],
    effects: { lowImpact: true, stepsMax: 7000 },
    avoid: [], limit: [], prefer: [],
    tips: [
      'Walk on flat ground. Cycling and swimming are easy on the knees.',
      'Avoid long stair climbs, squatting and sitting cross-legged on the floor for a long time.',
      'Each kg of weight you lose takes about 4 kg of load off your knees.',
    ],
  },
  {
    id: 'asthma', name: 'Asthma / breathing problem', group: 'Other',
    keywords: ['asthma', 'breathing problem', 'shortness of breath', 'copd', 'bronchitis', 'wheezing', 'হাঁপানি', 'শ্বাসকষ্ট', 'এজমা'],
    areas: ['chest'],
    effects: { lowImpact: true },
    avoid: [], limit: [], prefer: ['fruit', 'vegetable'],
    tips: [
      'Keep your inhaler with you when you walk or exercise.',
      'Warm up slowly, and on high-dust days walk indoors.',
    ],
  },
  {
    id: 'migraine', name: 'Migraine / frequent headache', group: 'Other',
    keywords: ['migraine', 'headache', 'headaches', 'head pain', 'মাইগ্রেন', 'মাথা ব্যথা', 'matha betha'],
    areas: ['head'],
    effects: { sleepMin: 7.5 },
    avoid: [], limit: ['caffeine', 'processed'], prefer: [],
    tips: [
      'Missed meals, too little water and poor sleep are the most common triggers. Nüdge tracks all three.',
      'Keep regular sleep times, even on weekends.',
    ],
  },
  {
    id: 'insomnia', name: 'Sleep problem / insomnia', group: 'Other',
    keywords: ['insomnia', 'sleep problem', 'cant sleep', "can't sleep", 'poor sleep', 'sleepless', 'ঘুম হয় না', 'ঘুমের সমস্যা', 'অনিদ্রা'],
    effects: { sleepMin: 8 },
    avoid: [], limit: ['caffeine'], prefer: [],
    tips: [
      'No tea or coffee after 4 PM.',
      'Put your phone away 30 minutes before bed.',
      'A daytime walk in sunlight helps you sleep at night.',
    ],
  },
  {
    id: 'stress', name: 'Stress / anxiety / low mood', group: 'Other',
    keywords: ['stress', 'anxiety', 'anxious', 'depression', 'depressed', 'panic', 'tension', 'mental health', 'টেনশন', 'দুশ্চিন্তা', 'মানসিক চাপ', 'বিষণ্ণতা', 'ডিপ্রেশন'],
    effects: { sleepMin: 8 },
    avoid: [], limit: ['caffeine'], prefer: [],
    tips: [
      'A 20-minute walk lowers stress hormones and lifts your mood.',
      'Regular meals and sleep make your mood steadier.',
      'Talk to someone you trust. If low mood lasts more than 2 weeks, see a doctor.',
    ],
  },
  {
    id: 'pregnancy', name: 'Pregnant / breastfeeding', group: 'Hormonal',
    keywords: ['pregnant', 'pregnancy', 'expecting', 'breastfeeding', 'lactating', 'গর্ভবতী', 'প্রেগন্যান্ট', 'বুকের দুধ'],
    effects: { noDeficit: true, lowImpact: true },
    avoid: [], limit: ['caffeine'], prefer: ['high_protein', 'dairy', 'fruit', 'vegetable'],
    tips: [
      'Don\'t diet during pregnancy. Focus on balanced meals with protein, iron and calcium.',
      'Take the iron, folic acid and calcium tablets your doctor prescribes.',
    ],
    warning: 'Your calorie and activity needs during pregnancy should be set by your doctor. Nüdge will not suggest weight loss.',
  },
];

export const CONDITION = Object.fromEntries(CONDITIONS.map(c => [c.id, c])) as Record<string, Condition>;

/** Quick-pick list shown as chips (most common in Bangladesh). */
export const COMMON_CONDITIONS = ['diabetes', 'hypertension', 'gastric', 'obesity', 'back_pain', 'knee_pain', 'cholesterol', 'thyroid', 'anemia', 'migraine'];

export const AREA_LABEL: Record<BodyArea, string> = {
  head: 'Head', neck: 'Neck', shoulder: 'Shoulder', chest: 'Chest', stomach: 'Stomach',
  upper_back: 'Upper back', lower_back: 'Lower back', arm: 'Arm / elbow', wrist: 'Wrist / hand',
  hip: 'Hip', knee: 'Knee', ankle: 'Ankle / foot',
};

/** Words that point to a body area when the user describes pain. */
export const AREA_KEYWORDS: Record<BodyArea, string[]> = {
  head: ['head', 'headache', 'migraine', 'মাথা'],
  neck: ['neck', 'ঘাড়', 'গলা'],
  shoulder: ['shoulder', 'kadh', 'কাঁধ'],
  chest: ['chest', 'buk', 'বুক'],
  stomach: ['stomach', 'belly', 'abdomen', 'pet', 'পেট'],
  upper_back: ['upper back', 'pith', 'পিঠ'],
  lower_back: ['lower back', 'back pain', 'komor', 'কোমর', 'sciatica', 'lumbar'],
  arm: ['arm', 'elbow', 'হাত', 'কনুই'],
  wrist: ['wrist', 'hand', 'finger', 'কবজি'],
  hip: ['hip', 'pelvis', 'নিতম্ব'],
  knee: ['knee', 'hatu', 'হাঁটু', 'হাটু'],
  ankle: ['ankle', 'foot', 'feet', 'heel', 'পায়ে', 'পায়ের', 'গোড়ালি'],
};
