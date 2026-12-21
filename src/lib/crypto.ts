/*
 * Small crypto helpers for the on-device backend.
 * - randomId: cryptographically random ids (crypto.getRandomValues works on every page, even plain http).
 * - pbkdf2Sha256: uses WebCrypto when available (HTTPS, localhost, the phone app). On plain-http pages
 *   (e.g. testing over a LAN IP) WebCrypto is missing, so the same PBKDF2-HMAC-SHA256 runs in plain JS.
 *   Both give identical results, so a password hashed one way verifies the other way.
 */

export function randomId(bytes = 16) {
  const a = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
}

/** Compares two strings without stopping at the first difference. */
export function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export async function pbkdf2Sha256(password: string, salt: string, iterations: number): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const key = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations }, key, 256));
  }
  return pbkdf2Js(enc.encode(password), enc.encode(salt), iterations);
}

/* ---------- Plain-JS SHA-256 / HMAC / PBKDF2 (32-byte output) ---------- */

const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const IV = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const W = new Int32Array(64);

/** One SHA-256 compression of the 16 words already in W[0..15]; updates `s` in place. */
function compress(s: Int32Array) {
  for (let i = 16; i < 64; i++) {
    const a = W[i - 15], b = W[i - 2];
    const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
    const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
  }
  let a = s[0], b = s[1], c = s[2], d = s[3], e = s[4], f = s[5], g = s[6], h = s[7];
  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  s[0] = (s[0] + a) | 0; s[1] = (s[1] + b) | 0; s[2] = (s[2] + c) | 0; s[3] = (s[3] + d) | 0;
  s[4] = (s[4] + e) | 0; s[5] = (s[5] + f) | 0; s[6] = (s[6] + g) | 0; s[7] = (s[7] + h) | 0;
}

/** Continue hashing `msg` from state `s` (which has already absorbed `prefixLen` bytes); returns the digest words. */
function finish(s: Int32Array, prefixLen: number, msg: Uint8Array): Int32Array {
  const st = s.slice();
  const total = prefixLen + msg.length;
  const padded = new Uint8Array(Math.ceil((msg.length + 9) / 64) * 64);
  padded.set(msg);
  padded[msg.length] = 0x80;
  const bits = total * 8;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32));
  dv.setUint32(padded.length - 4, bits >>> 0);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getInt32(off + i * 4);
    compress(st);
  }
  return st;
}

const toBytes = (words: Int32Array) => {
  const out = new Uint8Array(words.length * 4);
  const dv = new DataView(out.buffer);
  words.forEach((w, i) => dv.setInt32(i * 4, w));
  return out;
};

function pbkdf2Js(password: Uint8Array, salt: Uint8Array, iterations: number): Uint8Array {
  // HMAC key pads, absorbed once into the inner and outer states.
  let key = password.length > 64 ? toBytes(finish(IV, 0, password)) : password;
  const pad = (x: number) => { const p = new Uint8Array(64).fill(x); key.forEach((b, i) => (p[i] ^= b)); return p; };
  const absorb = (block: Uint8Array) => { const s = IV.slice(); const dv = new DataView(block.buffer); for (let i = 0; i < 16; i++) W[i] = dv.getInt32(i * 4); compress(s); return s; };
  const inner = absorb(pad(0x36)), outer = absorb(pad(0x5c));
  key = new Uint8Array(0);

  // U1 = HMAC(salt || INT(1))
  const first = new Uint8Array(salt.length + 4);
  first.set(salt);
  first[salt.length + 3] = 1;
  let u = finish(outer, 64, toBytes(finish(inner, 64, first)));
  const t = u.slice();

  // U2..Un: each is HMAC of the previous 32-byte U, so every step is exactly two compressions.
  const st = new Int32Array(8);
  for (let n = 1; n < iterations; n++) {
    for (const base of [inner, outer]) {
      st.set(base);
      for (let i = 0; i < 8; i++) W[i] = u[i];
      W[8] = 0x80000000; W[9] = 0; W[10] = 0; W[11] = 0; W[12] = 0; W[13] = 0; W[14] = 0; W[15] = 768; // (64 + 32) bytes
      compress(st);
      u = st.slice();
    }
    for (let i = 0; i < 8; i++) t[i] ^= u[i];
  }
  return toBytes(t);
}

/** Exposed for tests only. */
export const _pbkdf2Js = pbkdf2Js;
