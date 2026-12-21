import type { DayLog, Food, Loan, Payment, Profile, Session, Settings, UserData } from '../types';
import { ApiError, type Api } from './types';

/** REST client for the Nudge backend. Endpoints are documented in docs/API.md. */
const TOKEN_KEY = 'nudge.token';

export class HttpApi implements Api {
  readonly mode = 'http' as const;
  private token: string | null = localStorage.getItem(TOKEN_KEY);
  constructor(private base: string) {}

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.base.replace(/\/$/, '') + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('Can\'t reach the server. Check your internet connection.', 'network');
    }
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = res.status === 401 ? 'auth' : res.status === 409 ? 'exists' : res.status === 400 || res.status === 422 ? 'invalid' : 'server';
      if (code === 'auth') this.setToken(null);
      throw new ApiError(data?.error?.message || 'Something went wrong. Please try again.', code, data?.error?.field);
    }
    return data as T;
  }
  private setToken(t: string | null) {
    this.token = t;
    if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY);
  }

  async signup(input: { name: string; email: string; password: string }) {
    const s = await this.req<Session>('POST', '/auth/signup', input);
    this.setToken(s.token);
    return s;
  }
  async login(input: { email: string; password: string }) {
    const s = await this.req<Session>('POST', '/auth/login', input);
    this.setToken(s.token);
    return s;
  }
  async restore() {
    if (!this.token) return null;
    try {
      const user = await this.req<Session['user']>('GET', '/me');
      return { token: this.token, user };
    } catch (e) {
      if (e instanceof ApiError && e.code === 'network') throw e;
      return null;
    }
  }
  async logout() {
    try { await this.req('POST', '/auth/logout'); } finally { this.setToken(null); }
  }
  async deleteAccount() {
    await this.req('DELETE', '/me');
    this.setToken(null);
  }

  loadData() { return this.req<UserData>('GET', '/data'); }
  saveProfile(p: Profile) { return this.req<void>('PUT', '/profile', p); }
  saveSettings(s: Settings) { return this.req<void>('PUT', '/settings', s); }
  saveDay(d: DayLog) { return this.req<void>('PUT', `/days/${d.date}`, d); }
  savePayment(p: Payment) { return this.req<void>('PUT', `/payments/${p.id}`, p); }
  deletePayment(id: string) { return this.req<void>('DELETE', `/payments/${id}`); }
  saveLoan(l: Loan) { return this.req<void>('PUT', `/loans/${l.id}`, l); }
  deleteLoan(id: string) { return this.req<void>('DELETE', `/loans/${id}`); }
  saveCustomFood(f: Food) { return this.req<void>('PUT', `/foods/${f.id}`, f); }
  deleteCustomFood(id: string) { return this.req<void>('DELETE', `/foods/${id}`); }
}
