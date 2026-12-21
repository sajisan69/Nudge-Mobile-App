import { HttpApi } from './http';
import { LocalApi } from './local';
import type { Api } from './types';

const base = import.meta.env.VITE_API_URL as string | undefined;

/** Set VITE_API_URL in .env to use the real backend; otherwise data stays in this browser. */
export const api: Api = base ? new HttpApi(base) : new LocalApi();
export { ApiError } from './types';
export type { Api } from './types';
