import type { DayLog, Food, Loan, Payment, Profile, Session, Settings, UserData } from '../types';

/**
 * The contract between the app and its backend. Two implementations:
 *  - LocalApi (api/local.ts): stores everything in this browser. Used until the backend exists.
 *  - HttpApi  (api/http.ts):  talks to the REST API documented in docs/API.md.
 * The app only ever uses this interface, so switching is a one-line env change.
 */
export interface Api {
  readonly mode: 'local' | 'http';
  signup(input: { name: string; email: string; password: string }): Promise<Session>;
  login(input: { email: string; password: string }): Promise<Session>;
  /** Restore the session saved on this device, if it is still valid. */
  restore(): Promise<Session | null>;
  logout(): Promise<void>;
  deleteAccount(): Promise<void>;

  loadData(): Promise<UserData>;
  saveProfile(profile: Profile): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  saveDay(day: DayLog): Promise<void>;
  savePayment(p: Payment): Promise<void>;
  deletePayment(id: string): Promise<void>;
  saveLoan(l: Loan): Promise<void>;
  deleteLoan(id: string): Promise<void>;
  saveCustomFood(f: Food): Promise<void>;
  deleteCustomFood(id: string): Promise<void>;
}

export class ApiError extends Error {
  constructor(message: string, public code: 'invalid' | 'exists' | 'auth' | 'network' | 'server' = 'server', public field?: string) {
    super(message);
  }
}
