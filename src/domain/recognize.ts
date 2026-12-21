import { AREA_KEYWORDS, CONDITIONS } from '../data/conditions';
import type { BodyArea } from '../types';

/*
 * Recognizes health conditions and body areas in free text, e.g.
 *   "I have sugar and high BP, komor betha. Father has heart disease. No gastric."
 *   → diabetes ("sugar"), hypertension ("high bp"), back pain ("komor betha"),
 *     family history: heart ("heart disease"), negated: gastric.
 *
 * How it works:
 *  1. Text is normalized and split into clauses (at punctuation and "but"/"kintu"/"কিন্তু"),
 *     so a "no" in one clause does not cancel a condition in the next.
 *  2. Every keyword of every condition is matched against the clause tokens:
 *     - Bangla script: prefix match, so inflections (প্রেশারের, হাঁটুতে) still match.
 *     - Short Latin keywords (≤ 3 letters like "bp", "dm", "ibs"): exact token only.
 *     - Longer Latin keywords: exact, plural, or 1–2 typos (Damerau-Levenshtein).
 *  3. Longer phrases win: "uric acid" claims its words before "acid" (gastric) can.
 *  4. Negation words before the match (or Bangla "নেই/নাই" after it) mark it as negated.
 *     Family words (father, ammu, বাবা…) mark it as family history.
 */

export interface Hit { id: string; matched: string; fuzzy: boolean }
export interface AreaHit { area: BodyArea; matched: string }
export interface Recognition {
  conditions: Hit[];
  negated: Hit[];
  family: Hit[];
  areas: AreaHit[];
}

const NEG_BEFORE = new Set(['no', 'not', 'never', 'without', 'dont', 'don\'t', 'doesnt', 'doesn\'t', 'didnt', 'didn\'t', 'neither', 'nor', 'na', 'nai', 'nei', 'না', 'নেই', 'নাই']);
const NEG_AFTER = new Set(['nai', 'nei', 'nei.', 'নেই', 'নাই', 'না']);
const FAMILY = new Set(['father', 'mother', 'dad', 'mom', 'mum', 'abba', 'abbu', 'ammu', 'amma', 'baba', 'family', 'parents', 'parent', 'grandfather', 'grandmother', 'grandma', 'grandpa', 'dada', 'dadi', 'nana', 'nani', 'brother', 'sister', 'uncle', 'aunt', 'বাবা', 'বাবার', 'মা', 'মায়ের', 'আব্বা', 'আম্মা', 'আম্মু', 'আব্বু', 'পরিবারে', 'দাদা', 'দাদি', 'নানা', 'নানি', 'ভাই', 'বোন']);
const CLAUSE_SPLIT = /[.,;!?\n।]+|\s(?:but|however|kintu|tobe|কিন্তু|তবে)\s/giu;

const isBangla = (s: string) => /[\u0980-\u09FF]/.test(s);

export function normalize(text: string) {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘`]/g, '\'')
    .replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Optimal string alignment distance, stopping early once it exceeds max. */
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
}

/** 0 = no match, 1 = fuzzy match, 2 = exact match. */
function tokenMatch(tok: string, kw: string): 0 | 1 | 2 {
  if (tok === kw) return 2;
  if (isBangla(kw)) return tok.startsWith(kw) ? 2 : 0;
  if (kw.length <= 3) return 0;
  if (tok === kw + 's' || tok === kw + 'es' || (tok.endsWith('\'s') && tok.slice(0, -2) === kw)) return 2;
  if (kw.length < 5 || tok.length < 4) return 0;
  const max = kw.length >= 8 ? 2 : 1;
  return editDistance(tok, kw, max) <= max ? 1 : 0;
}

interface Candidate { key: string; start: number; end: number; fuzzy: boolean; len: number }

function findCandidates(tokens: string[], entries: { key: string; keywords: string[] }[]) {
  const out: Candidate[] = [];
  for (const { key, keywords } of entries) {
    for (const kw of keywords) {
      const kt = normalize(kw).split(' ');
      for (let i = 0; i + kt.length <= tokens.length; i++) {
        let fuzzy = false, ok = true;
        for (let j = 0; j < kt.length; j++) {
          const m = tokenMatch(tokens[i + j], kt[j]);
          if (!m) { ok = false; break; }
          if (m === 1) fuzzy = true;
        }
        if (ok) out.push({ key, start: i, end: i + kt.length, fuzzy, len: kw.length });
      }
    }
  }
  // Longest phrase first, exact before fuzzy, then earliest.
  return out.sort((a, b) => (b.end - b.start) - (a.end - a.start) || b.len - a.len || Number(a.fuzzy) - Number(b.fuzzy) || a.start - b.start);
}

function claim(cands: Candidate[]) {
  const used = new Set<number>();
  const kept: Candidate[] = [];
  for (const c of cands) {
    let free = true;
    for (let i = c.start; i < c.end; i++) if (used.has(i)) { free = false; break; }
    if (!free) continue;
    for (let i = c.start; i < c.end; i++) used.add(i);
    kept.push(c);
  }
  return kept.sort((a, b) => a.start - b.start);
}

const CONDITION_ENTRIES = CONDITIONS.map(c => ({ key: c.id, keywords: c.keywords }));
const AREA_ENTRIES = Object.entries(AREA_KEYWORDS).map(([key, keywords]) => ({ key, keywords }));

export function recognize(text: string): Recognition {
  const res: Recognition = { conditions: [], negated: [], family: [], areas: [] };
  const seen = new Set<string>(), seenArea = new Set<string>();
  const clauses = text.split(CLAUSE_SPLIT).map(normalize).filter(Boolean);

  for (const clause of clauses) {
    const tokens = clause.split(' ');
    for (const c of claim(findCandidates(tokens, CONDITION_ENTRIES))) {
      const matched = tokens.slice(c.start, c.end).join(' ');
      const before = tokens.slice(Math.max(0, c.start - 4), c.start);
      const after = tokens.slice(c.end, c.end + 2);
      const hit: Hit = { id: c.key, matched, fuzzy: c.fuzzy };
      const negated = before.some(t => NEG_BEFORE.has(t)) || after.some(t => NEG_AFTER.has(t));
      const family = tokens.slice(0, c.start).some(t => FAMILY.has(t));
      const bucket = negated ? res.negated : family ? res.family : res.conditions;
      const k = `${negated ? 'n' : family ? 'f' : 'c'}:${c.key}`;
      if (!seen.has(k)) { seen.add(k); bucket.push(hit); }
    }
    for (const a of claim(findCandidates(tokens, AREA_ENTRIES))) {
      const before = tokens.slice(Math.max(0, a.start - 3), a.start);
      if (before.some(t => NEG_BEFORE.has(t)) || seenArea.has(a.key)) continue;
      seenArea.add(a.key);
      res.areas.push({ area: a.key as BodyArea, matched: tokens.slice(a.start, a.end).join(' ') });
    }
  }
  // A condition the user has should not also be listed as only family history or negated elsewhere.
  const has = new Set(res.conditions.map(h => h.id));
  res.family = res.family.filter(h => !has.has(h.id));
  return res;
}

/**
 * Generic keyword recognition with the same rules as conditions (typos, negation, longest phrase wins).
 * Used for symptoms in daily notes.
 */
export function matchKeywords(text: string, entries: { key: string; keywords: string[] }[]) {
  const found: Hit[] = [], negated: Hit[] = [];
  const seen = new Set<string>();
  for (const clause of text.split(CLAUSE_SPLIT).map(normalize).filter(Boolean)) {
    const tokens = clause.split(' ');
    for (const c of claim(findCandidates(tokens, entries))) {
      const before = tokens.slice(Math.max(0, c.start - 3), c.start);
      const after = tokens.slice(c.end, c.end + 2);
      const neg = before.some(t => NEG_BEFORE.has(t)) || after.some(t => NEG_AFTER.has(t));
      const k = `${neg ? 'n' : 'y'}:${c.key}`;
      if (seen.has(k)) continue;
      seen.add(k);
      (neg ? negated : found).push({ id: c.key, matched: tokens.slice(c.start, c.end).join(' '), fuzzy: c.fuzzy });
    }
  }
  const has = new Set(found.map(h => h.id));
  return { found, negated: negated.filter(h => !has.has(h.id)) };
}
