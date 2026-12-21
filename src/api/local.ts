import type { DayLog, Food, Loan, Payment, Profile, Session, Settings, User, UserData } from '../types';
import { ApiError, type Api } from './types';
import { defaultSettings, emptyUserData } from '../state/defaults';
import { uid } from '../lib/util';
import { pbkdf2Sha256, randomId, safeEqual } from '../lib/crypto';

/*
 * In-browser backend. Mirrors what the real server will do (accounts, hashed passwords,
 * sessions, per-user data) so the app behaves the same when the real API is plugged in.
 * Note: data lives only in this browser. It is not a substitute for real server-side security.
 */

const DB_KEY = 'nudge.db.v2';
const TOKEN_KEY = 'nudge.token';

interface Account { user: User; salt: string; hash: string }
interface Db {
  accounts: Record<string, Account>;     // by user id
  emails: Record<string, string>;        // email -> user id
  sessions: Record<string, string>;      // token -> user id
  data: Record<string, UserData>;        // user id -> data
}

const delay = (ms = 120) => new Promise(r => setTimeout(r, ms));
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf))));

/** PBKDF2-SHA256, 120k rounds. Works on every page (WebCrypto or a plain-JS fallback with identical output). */
async function hashPassword(password: string, salt: string) {
  return 'pbkdf2:' + b64(await pbkdf2Sha256(password, salt, 120_000));
}

/** Older test builds stored a weak 'fnv:' hash when WebCrypto was missing. Still accepted once, then upgraded. */
function legacyHash(password: string, salt: string) {
  let h = 2166136261;
  for (const ch of salt + password) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 'fnv:' + (h >>> 0).toString(36);
}

async function verifyPassword(password: string, acc: Account) {
  if (acc.hash.startsWith('fnv:')) return safeEqual(legacyHash(password, acc.salt), acc.hash);
  return safeEqual(await hashPassword(password, acc.salt), acc.hash);
}

export class LocalApi implements Api {
  readonly mode = 'local' as const;
  private userId: string | null = null;

  private read(): Db {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw) as Db;
    } catch { /* fall through */ }
    return { accounts: {}, emails: {}, sessions: {}, data: {} };
  }
  private write(db: Db) {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
    catch { throw new ApiError('Storage is full on this device. Export a backup and clear old data.', 'server'); }
  }
  private mutate(fn: (data: UserData) => void) {
    const db = this.read();
    const id = this.requireUser();
    const data = db.data[id] ?? emptyUserData();
    fn(data);
    db.data[id] = data;
    this.write(db);
  }
  private requireUser() {
    if (!this.userId) throw new ApiError('Please log in again.', 'auth');
    return this.userId;
  }
  private startSession(db: Db, user: User): Session {
    const token = randomId(24);
    db.sessions[token] = user.id;
    this.write(db);
    localStorage.setItem(TOKEN_KEY, token);
    this.userId = user.id;
    return { token, user };
  }

  async signup({ name, email, password }: { name: string; email: string; password: string }) {
    await delay();
    const em = email.trim().toLowerCase();
    if (!name.trim()) throw new ApiError('Please enter your name.', 'invalid', 'name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new ApiError('Please enter a valid email address.', 'invalid', 'email');
    if (password.length < 8) throw new ApiError('Use at least 8 characters for your password.', 'invalid', 'password');
    const db = this.read();
    if (db.emails[em]) throw new ApiError('An account with this email already exists. Try logging in.', 'exists', 'email');
    const user: User = { id: uid(), email: em, name: name.trim(), createdAt: new Date().toISOString() };
    const salt = randomId(16);
    db.accounts[user.id] = { user, salt, hash: await hashPassword(password, salt) };
    db.emails[em] = user.id;
    db.data[user.id] = emptyUserData();
    return this.startSession(db, user);
  }

  async login({ email, password }: { email: string; password: string }) {
    await delay();
    const db = this.read();
    const id = db.emails[email.trim().toLowerCase()];
    const acc = id ? db.accounts[id] : undefined;
    if (!acc || !(await verifyPassword(password, acc))) throw new ApiError('Email or password is incorrect.', 'auth');
    if (acc.hash.startsWith('fnv:')) {
      // Upgrade a weak legacy hash to PBKDF2 now that we know the password.
      acc.salt = randomId(16);
      acc.hash = await hashPassword(password, acc.salt);
    }
    return this.startSession(db, acc.user);
  }

  async restore() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    const db = this.read();
    const id = db.sessions[token];
    const acc = id ? db.accounts[id] : undefined;
    if (!acc) { localStorage.removeItem(TOKEN_KEY); return null; }
    this.userId = id;
    return { token, user: acc.user };
  }

  async logout() {
    const token = localStorage.getItem(TOKEN_KEY);
    const db = this.read();
    if (token) delete db.sessions[token];
    this.write(db);
    localStorage.removeItem(TOKEN_KEY);
    this.userId = null;
  }

  async deleteAccount() {
    const id = this.requireUser();
    const db = this.read();
    const acc = db.accounts[id];
    if (acc) delete db.emails[acc.user.email];
    delete db.accounts[id];
    delete db.data[id];
    for (const [t, u] of Object.entries(db.sessions)) if (u === id) delete db.sessions[t];
    this.write(db);
    localStorage.removeItem(TOKEN_KEY);
    this.userId = null;
  }

  async loadData() {
    await delay(60);
    const data = this.read().data[this.requireUser()] ?? emptyUserData();
    // Fill in settings added in newer versions.
    data.settings = { ...defaultSettings(data.profile), ...data.settings, reminders: { ...defaultSettings(data.profile).reminders, ...data.settings?.reminders } };
    return data;
  }

  async saveProfile(profile: Profile) { this.mutate(d => { d.profile = profile; }); }
  async saveSettings(settings: Settings) { this.mutate(d => { d.settings = settings; }); }
  async saveDay(day: DayLog) { this.mutate(d => { d.days[day.date] = day; }); }
  async savePayment(p: Payment) { this.mutate(d => { d.payments = upsert(d.payments, p); }); }
  async deletePayment(id: string) { this.mutate(d => { d.payments = d.payments.filter(x => x.id !== id); }); }
  async saveLoan(l: Loan) { this.mutate(d => { d.loans = upsert(d.loans, l); }); }
  async deleteLoan(id: string) { this.mutate(d => { d.loans = d.loans.filter(x => x.id !== id); }); }
  async saveCustomFood(f: Food) { this.mutate(d => { d.customFoods = upsert(d.customFoods, f); }); }
  async deleteCustomFood(id: string) { this.mutate(d => { d.customFoods = d.customFoods.filter(x => x.id !== id); }); }
}

function upsert<T extends { id: string }>(list: T[], item: T) {
  const i = list.findIndex(x => x.id === item.id);
  return i === -1 ? [...list, item] : list.map(x => (x.id === item.id ? item : x));
}
