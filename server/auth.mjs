// Panel login: one shared password from the environment, a signed session
// cookie, and a limit on wrong guesses. No user accounts, no stored passwords.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const SESSION_SECONDS = 8 * 60 * 60;
export const COOKIE = 'cs_admin';

const sha = (s) => createHash('sha256').update(s).digest();

export function passwordMatches(given, expected) {
  if (!expected || typeof given !== 'string') return false;
  return timingSafeEqual(sha(given), sha(expected));
}

export function makeSessions(secretFromEnv) {
  const secret = secretFromEnv || randomBytes(32).toString('hex');
  const sign = (payload) => createHmac('sha256', secret).update(payload).digest('base64url');
  return {
    create(now = Date.now()) {
      const payload = Buffer.from(JSON.stringify({ exp: Math.floor(now / 1000) + SESSION_SECONDS })).toString('base64url');
      return `${payload}.${sign(payload)}`;
    },
    verify(token, now = Date.now()) {
      if (typeof token !== 'string') return false;
      const [payload, sig] = token.split('.');
      if (!payload || !sig) return false;
      const good = sign(payload);
      if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
      try {
        return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp * 1000 > now;
      } catch {
        return false;
      }
    },
    maxAge: SESSION_SECONDS,
  };
}

/** Sliding-window counter per key (an IP address). */
export function makeLimiter(limit, windowMs) {
  const hits = new Map();
  return {
    /** Returns true if this call is allowed (and counts it). */
    take(key, now = Date.now()) {
      const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (list.length >= limit) {
        hits.set(key, list);
        return false;
      }
      list.push(now);
      hits.set(key, list);
      return true;
    },
    /** Is the key already over the limit (without counting)? */
    blocked(key, now = Date.now()) {
      return (hits.get(key) ?? []).filter((t) => now - t < windowMs).length >= limit;
    },
    clear(key) {
      hits.delete(key);
    },
  };
}

export function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
