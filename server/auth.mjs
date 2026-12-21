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

/**
 * Signed session tokens: `<payload>.<hmac>`, payload = { sid, exp }.
 * `revoked` remembers logged-out sessions until they expire (a Map by default;
 * the app passes a SQLite-backed store so a logout also survives a restart).
 */
export function makeSessions(secretFromEnv, revoked = memoryRevocations()) {
  const secret = secretFromEnv || randomBytes(32).toString('hex');
  const sign = (payload) => createHmac('sha256', secret).update(payload).digest('base64url');
  const read = (token, now) => {
    if (typeof token !== 'string') return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const good = sign(payload);
    if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
      if (typeof data.sid !== 'string' || !(data.exp * 1000 > now)) return null;
      return data;
    } catch {
      return null;
    }
  };
  return {
    create(now = Date.now()) {
      const sid = randomBytes(16).toString('base64url');
      const payload = Buffer.from(JSON.stringify({ sid, exp: Math.floor(now / 1000) + SESSION_SECONDS })).toString('base64url');
      return `${payload}.${sign(payload)}`;
    },
    verify(token, now = Date.now()) {
      const data = read(token, now);
      return Boolean(data) && !revoked.has(data.sid, now);
    },
    /** Ends a session on the server (logout): the same cookie no longer works. */
    revoke(token, now = Date.now()) {
      const data = read(token, now);
      if (data) revoked.add(data.sid, data.exp, now);
    },
    maxAge: SESSION_SECONDS,
  };
}

export function memoryRevocations() {
  const map = new Map();
  return {
    has: (sid) => map.has(sid),
    add(sid, exp, now = Date.now()) {
      for (const [k, e] of map) if (e * 1000 <= now) map.delete(k);
      map.set(sid, exp);
    },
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
