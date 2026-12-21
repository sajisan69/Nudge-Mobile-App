import type { Food, Nutrients } from '../types';
import { entryGrams, scale, searchFoods } from './nutrition';

/*
 * Turns a typed meal into foods: "2 ruti, dim bhaji, 1 cup cha" or "২টা রুটি আর ডাল".
 * Each part gets a quantity, a portion and the best-matching food. Nothing is logged until the user confirms.
 */

export interface QuickItem {
  text: string;            // the part as typed
  food: Food | null;       // null when nothing matched
  portionId: string;
  qty: number;
  n: Nutrients | null;
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const toAscii = (s: string) => s.replace(/[০-৯]/g, d => String(BN_DIGITS.indexOf(d)));

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, ak: 1, one: 1, dui: 2, du: 2, two: 2, tin: 3, three: 3, char: 4, four: 4, pach: 5, panch: 5, five: 5,
  choy: 6, six: 6, half: 0.5, quarter: 0.25, powa: 0.25, poa: 0.25, পোয়া: 0.25, adha: 0.5, ardhek: 0.5, dedh: 1.5, der: 1.5, arai: 2.5, arhai: 2.5,
  এক: 1, দুই: 2, তিন: 3, চার: 4, পাঁচ: 5, ছয়: 6, আধা: 0.5, অর্ধেক: 0.5, দেড়: 1.5, আড়াই: 2.5,
};

/** Portion words people type, mapped to the portion ids used in the food list. */
const PORTION_WORDS: Record<string, string> = {
  pc: 'piece', pcs: 'piece', piece: 'piece', pieces: 'piece', pis: 'piece', ta: 'piece', ti: 'piece', khan: 'piece', tukra: 'piece',
  টা: 'piece', টি: 'piece', পিস: 'piece', খান: 'piece',
  bati: 'bowl', bowl: 'bowl', বাটি: 'bowl',
  plate: 'plate', thala: 'plate', প্লেট: 'plate',
  spoon: 'spoon', spoons: 'spoon', chamoch: 'spoon', chamuch: 'spoon', camoch: 'spoon', chamch: 'spoon', চামচ: 'spoon',
  cup: 'cup', kap: 'cup', কাপ: 'cup',
  glass: 'glass', gilas: 'glass', গ্লাস: 'glass',
  slice: 'slice', slices: 'slice', pack: 'pack', packet: 'pack', can: 'can', bottle: 'bottle',
};
const PIECE_LIKE = ['piece', 'fish', 'egg', 'slice', 'roll', 'half', 'whole'];

// Bangla joining words only count as separators between spaces (ও is also a letter inside words like পোলাও).
const SPLIT = /\s*(?:,|;|\+|&|\n|।)\s*|\s+(?:and|ar|aar|with|sathe|আর|এবং|সাথে|ও)\s+/i;

function parsePart(raw: string): { qty: number; portion: string | null; query: string } {
  // Keep '.' and '/' so "1.5" and "1/2" survive; everything else is cleaned like a search.
  let words = toAscii(raw).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s./]/gu, ' ').split(/\s+/).filter(Boolean);
  let qty = 1, portion: string | null = null;
  const rest: string[] = [];
  for (const w0 of words) {
    // "2ta", "২টা", "1.5", "1/2", "½"
    const m = w0.match(/^(\d+(?:\.\d+)?|\d+\/\d+|½|¼|¾)(ta|ti|টা|টি|pcs|pc|g|gm)?$/);
    if (m) {
      const v = m[1] === '½' ? 0.5 : m[1] === '¼' ? 0.25 : m[1] === '¾' ? 0.75 : m[1].includes('/') ? Number(m[1].split('/')[0]) / Number(m[1].split('/')[1]) : Number(m[1]);
      if (m[2] === 'g' || m[2] === 'gm') { qty = v; portion = 'g'; } else { qty = v; if (m[2]) portion = 'piece'; }
      continue;
    }
    if (NUMBER_WORDS[w0] != null) { qty = NUMBER_WORDS[w0]; continue; }
    if (PORTION_WORDS[w0]) { portion = PORTION_WORDS[w0]; continue; }
    rest.push(w0);
  }
  words = rest;
  const capped = portion === 'g' ? Math.min(2000, Math.max(10, qty)) : Math.min(20, Math.max(0.25, qty));
  return { qty: capped, portion, query: words.join(' ') };
}

export function parseMeal(text: string, foods: Food[]): QuickItem[] {
  return text.split(SPLIT).map(s => s.trim()).filter(Boolean).map(part => {
    const { qty, portion, query } = parsePart(part);
    const food = query ? searchFoods(query, foods)[0] ?? null : null;
    if (!food) return { text: part, food: null, portionId: '', qty, n: null };
    let portionId = food.portions[0].id;
    if (portion === 'g') portionId = 'g';
    else if (portion) {
      const hit = food.portions.find(x => x.id === portion)
        ?? (portion === 'piece' ? food.portions.find(x => PIECE_LIKE.includes(x.id)) : undefined);
      if (hit) portionId = hit.id;
    }
    const q = portionId === 'g' ? Math.max(10, qty) : qty;
    return { text: part, food, portionId, qty: q, n: scale(food.per100, entryGrams(food, portionId, q)) };
  });
}

/** True when the search box holds a meal ("2 ruti, dal") rather than a single food name. */
export const looksLikeMeal = (text: string) => SPLIT.test(text.trim()) || /^\s*[\d০-৯½]/.test(text);
