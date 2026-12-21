import type { PrayerId, SalahSettings } from '../types';

/*
 * Prayer times, worked out on the phone (no internet, no location permission).
 * Method: University of Islamic Sciences, Karachi (Fajr 18°, Isha 18°), which Islamic Foundation
 * Bangladesh uses, with Hanafi Asr by default. Formulas follow PrayTimes.org (Hamid Zarrabi-Zadeh).
 * Times can differ by 1–2 minutes from your local mosque's calendar.
 */

export interface City { id: string; name: string; lat: number; lng: number }

export const CITIES: City[] = [
  ['dhaka', 'Dhaka', 23.8103, 90.4125], ['chattogram', 'Chattogram', 22.3569, 91.7832], ['sylhet', 'Sylhet', 24.8949, 91.8687],
  ['rajshahi', 'Rajshahi', 24.3745, 88.6042], ['khulna', 'Khulna', 22.8456, 89.5403], ['barishal', 'Barishal', 22.701, 90.3535],
  ['rangpur', 'Rangpur', 25.7439, 89.2752], ['mymensingh', 'Mymensingh', 24.7471, 90.4203], ['cumilla', 'Cumilla', 23.4607, 91.1809],
  ['gazipur', 'Gazipur', 23.9999, 90.4203], ['narayanganj', 'Narayanganj', 23.6238, 90.5], ['bogura', 'Bogura', 24.8465, 89.3773],
  ['coxsbazar', "Cox's Bazar", 21.4272, 92.0058], ['jashore', 'Jashore', 23.1664, 89.2081], ['dinajpur', 'Dinajpur', 25.6217, 88.6355],
  ['noakhali', 'Noakhali', 22.8696, 91.0995], ['feni', 'Feni', 23.0159, 91.3976], ['pabna', 'Pabna', 24.0064, 89.2372],
  ['tangail', 'Tangail', 24.2513, 89.9167], ['kushtia', 'Kushtia', 23.9013, 89.1205], ['faridpur', 'Faridpur', 23.6071, 89.8429],
  ['brahmanbaria', 'Brahmanbaria', 23.9571, 91.1119], ['habiganj', 'Habiganj', 24.374, 91.4155], ['sunamganj', 'Sunamganj', 25.0658, 91.395],
  ['moulvibazar', 'Moulvibazar', 24.4829, 91.7774], ['rangamati', 'Rangamati', 22.6533, 92.1753], ['bandarban', 'Bandarban', 22.1953, 92.2184],
  ['khagrachhari', 'Khagrachhari', 23.1193, 91.9847], ['patuakhali', 'Patuakhali', 22.3596, 90.3299], ['bhola', 'Bhola', 22.6859, 90.6482],
  ['satkhira', 'Satkhira', 22.7185, 89.0705], ['bagerhat', 'Bagerhat', 22.6516, 89.7859], ['jamalpur', 'Jamalpur', 24.9375, 89.937],
  ['kishoreganj', 'Kishoreganj', 24.4449, 90.7766], ['netrokona', 'Netrokona', 24.8835, 90.729], ['sirajganj', 'Sirajganj', 24.4534, 89.7007],
  ['naogaon', 'Naogaon', 24.8132, 88.9356], ['chapainawabganj', 'Chapai Nawabganj', 24.5965, 88.2776], ['thakurgaon', 'Thakurgaon', 26.0337, 88.4617],
  ['panchagarh', 'Panchagarh', 26.3411, 88.5541], ['kurigram', 'Kurigram', 25.8072, 89.6295], ['lalmonirhat', 'Lalmonirhat', 25.9923, 89.2847],
  ['nilphamari', 'Nilphamari', 25.931, 88.856], ['gaibandha', 'Gaibandha', 25.3297, 89.543], ['joypurhat', 'Joypurhat', 25.0968, 89.0227],
  ['natore', 'Natore', 24.4206, 88.9945], ['chandpur', 'Chandpur', 23.2333, 90.6713], ['lakshmipur', 'Lakshmipur', 22.9447, 90.8282],
  ['madaripur', 'Madaripur', 23.1641, 90.1897], ['gopalganj', 'Gopalganj', 23.005, 89.8266], ['shariatpur', 'Shariatpur', 23.2423, 90.4348],
  ['munshiganj', 'Munshiganj', 23.5422, 90.5305], ['manikganj', 'Manikganj', 23.8617, 90.0003], ['narsingdi', 'Narsingdi', 23.9322, 90.7151],
  ['sherpur', 'Sherpur', 25.0205, 90.0153], ['magura', 'Magura', 23.4873, 89.4199], ['jhenaidah', 'Jhenaidah', 23.545, 89.1726],
  ['meherpur', 'Meherpur', 23.7622, 88.6318], ['chuadanga', 'Chuadanga', 23.6402, 88.8418], ['narail', 'Narail', 23.1725, 89.5126],
  ['pirojpur', 'Pirojpur', 22.5841, 89.972], ['jhalokati', 'Jhalokati', 22.6406, 90.1987], ['barguna', 'Barguna', 22.0953, 90.1121],
  ['rajbari', 'Rajbari', 23.7574, 89.6445],
].map(([id, name, lat, lng]) => ({ id: id as string, name: name as string, lat: lat as number, lng: lng as number }));
export const CITY = Object.fromEntries(CITIES.map(c => [c.id, c])) as Record<string, City>;

export const PRAYERS: { id: PrayerId; name: string; bn: string }[] = [
  { id: 'fajr', name: 'Fajr', bn: 'ফজর' },
  { id: 'dhuhr', name: 'Dhuhr', bn: 'যোহর' },
  { id: 'asr', name: 'Asr', bn: 'আসর' },
  { id: 'maghrib', name: 'Maghrib', bn: 'মাগরিব' },
  { id: 'isha', name: 'Isha', bn: 'এশা' },
];
export const PRAYER_NAME = Object.fromEntries(PRAYERS.map(p => [p.id, p.name])) as Record<PrayerId, string>;

export type PrayerTimes = Record<PrayerId | 'sunrise', number>; // minutes after local midnight

const BD_UTC_OFFSET = 6; // Bangladesh has no daylight saving

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const sin = (d: number) => Math.sin(rad(d));
const cos = (d: number) => Math.cos(rad(d));
const tan = (d: number) => Math.tan(rad(d));
const arcsin = (x: number) => deg(Math.asin(x));
const arccos = (x: number) => deg(Math.acos(Math.max(-1, Math.min(1, x))));
const arctan2 = (y: number, x: number) => deg(Math.atan2(y, x));
const arccot = (x: number) => deg(Math.atan(1 / x));
const fix = (a: number, b: number) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

function julian(y: number, m: number, d: number) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

function sunPosition(jd: number) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = arctan2(cos(e) * sin(L), cos(L)) / 15;
  return { decl: arcsin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
}

/** Prayer times for a date in a Bangladeshi city, in minutes after local midnight. */
export function prayerTimes(date: Date, cityId: string, asr: SalahSettings['asr']): PrayerTimes {
  const c = CITY[cityId] ?? CITY.dhaka;
  const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - c.lng / (15 * 24);
  const midDay = (t: number) => fix(12 - sunPosition(jd + t).eqt, 24);
  const angleTime = (angle: number, t: number, ccw: boolean) => {
    const decl = sunPosition(jd + t).decl;
    const noon = midDay(t);
    const h = arccos((-sin(angle) - sin(decl) * sin(c.lat)) / (cos(decl) * cos(c.lat))) / 15;
    return noon + (ccw ? -h : h);
  };
  const asrTime = (factor: number, t: number) => {
    const decl = sunPosition(jd + t).decl;
    return angleTime(-arccot(factor + tan(Math.abs(c.lat - decl))), t, false);
  };
  // Times in hours (UTC-based at this longitude), from a first guess of each time of day.
  const raw = {
    fajr: angleTime(18, 5 / 24, true),
    sunrise: angleTime(0.833, 6 / 24, true),
    dhuhr: midDay(12 / 24),
    asr: asrTime(asr === 'hanafi' ? 2 : 1, 13 / 24),
    maghrib: angleTime(0.833, 18 / 24, false),
    isha: angleTime(18, 18 / 24, false),
  };
  const adjust = BD_UTC_OFFSET - c.lng / 15;
  // Small safety margins, as Bangladeshi calendars add: Dhuhr and Maghrib a minute or two after the exact moment.
  const margin: Record<keyof typeof raw, number> = { fajr: 0, sunrise: 0, dhuhr: 2, asr: 1, maghrib: 2, isha: 1 };
  return Object.fromEntries(Object.entries(raw).map(([k, h]) =>
    [k, Math.round(fix(h + adjust, 24) * 60) + margin[k as keyof typeof raw]])) as PrayerTimes;
}

export const minToHHMM = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** The next prayer from `nowMin` (minutes after midnight), or null after Isha. */
export function nextPrayer(t: PrayerTimes, nowMin: number): { id: PrayerId; at: number } | null {
  for (const p of PRAYERS) if (t[p.id] > nowMin) return { id: p.id, at: t[p.id] };
  return null;
}

/** The prayer whose time is running now (from its start until the next one). */
export function currentPrayer(t: PrayerTimes, nowMin: number): PrayerId | null {
  let cur: PrayerId | null = null;
  for (const p of PRAYERS) if (t[p.id] <= nowMin) cur = p.id;
  if (cur === 'fajr' && nowMin >= t.sunrise) return null; // Fajr ends at sunrise
  return cur;
}
