// The whole backend: serves the built website and a tiny JSON API.
//   POST /api/participants            (public) sign-up: name, gender, age, consent -> participant id
//   POST /api/results                 (public) one finished test, SMS module, call scenario or feedback
//   POST /api/admin/login|logout      panel session
//   GET  /api/admin/data              all participants with their results, scored
//   GET  /api/admin/export.csv        one row per result, as a spreadsheet file
//   DELETE /api/admin/participants/:id   (with all their results)
//   DELETE /api/admin/results/:id
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { COOKIE, makeLimiter, makeSessions, parseCookies, passwordMatches } from './auth.mjs';
import { loadContent } from './content.mjs';
import { dbRevocations, deleteParticipant, deleteResult, getParticipant, insertParticipant, insertResult, listParticipants, openDb, phaseFor } from './db.mjs';
import { loadKeys, score } from './keys.mjs';
import { validateParticipant, validateResult } from './validate.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
};

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'";

const SECURITY = {
  'Content-Security-Policy': CSP,
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'X-Robots-Tag': 'noindex',
};

const MAX_BODY = 32 * 1024;

// One "bytes=a-b" range (the only form browsers send for media). Returns null to
// serve the whole file, [start, end] for 206, or 'invalid' for 416.
export function parseRange(header, size) {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m || (m[1] === '' && m[2] === '')) return null; // multi-range or odd syntax: send everything
  let start;
  let end;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return 'invalid';
  return [start, end];
}

export function createApp(config, log = console) {
  const db = openDb(config.dataDir);
  const keys = loadKeys(config);
  const content = loadContent(config.contentDir);
  const sessions = makeSessions(config.sessionSecret, dbRevocations(db));
  const signupLimit = makeLimiter(20, 60_000);
  const submitLimit = makeLimiter(60, 60_000);
  const loginFails = makeLimiter(8, 15 * 60_000);

  for (const id of Object.keys(content.forms)) {
    if (!keys.forms[id]) log.warn(`[keys] Test form "${id}" has no answer key: its results are saved but not scored.`);
  }
  if (!config.adminPassword) log.warn('[admin] ADMIN_PASSWORD is not set: the monitoring panel is disabled.');
  if (!config.sessionSecret) log.warn('[admin] SESSION_SECRET is not set: panel sessions end whenever the server restarts.');

  const clientIp = (req) => {
    if (config.trustProxy) {
      const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      if (xff.length) return xff[xff.length - 1];
    }
    return req.socket.remoteAddress ?? 'unknown';
  };
  const isHttps = (req) => (config.trustProxy ? req.headers['x-forwarded-proto'] === 'https' : Boolean(req.socket.encrypted));

  function send(res, status, body, headers = {}) {
    const isObj = typeof body === 'object' && body !== null && !Buffer.isBuffer(body);
    res.writeHead(status, {
      ...SECURITY,
      ...(isObj ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
      ...headers,
    });
    res.end(isObj ? JSON.stringify(body) : body);
  }
  const api = (res, status, body, headers = {}) => send(res, status, body, { 'Cache-Control': 'no-store', ...headers });

  async function readJson(req) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
      chunks.push(c);
    }
    try {
      return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
    } catch {
      throw Object.assign(new Error('bad json'), { status: 400 });
    }
  }

  const isAdmin = (req) => Boolean(config.adminPassword) && sessions.verify(parseCookies(req.headers.cookie)[COOKIE]);

  /** State-changing admin calls must come from this site (blocks cross-site requests). */
  function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  }

  const csvCell = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula guard
    return `"${s.replace(/"/g, '""')}"`;
  };

  /**
   * Test results get a per-question right/wrong map (the panel only; the website never sees the key).
   * The score is worked out again from the stored answers with the key the server has now, so a
   * test taken while the key file was missing is scored as soon as the key is in place.
   */
  function panelData() {
    return listParticipants(db).map((p) => ({
      ...p,
      results: p.results.map((r) => {
        if (r.kind !== 'test') return r;
        const s = score(keys, r.activityId, r.answers);
        return s ? { ...r, score: s.score, total: s.total, correct: s.correct } : { ...r, correct: {} };
      }),
    }));
  }

  async function handleApi(req, res, url) {
    const ip = clientIp(req);

    if (req.method === 'POST' && url.pathname === '/api/participants') {
      if (!signupLimit.take(ip)) return api(res, 429, { error: 'rate' });
      const result = validateParticipant(await readJson(req));
      if (!result.ok) return api(res, 400, { error: 'invalid', fields: result.errors });
      return api(res, 201, { ok: true, id: insertParticipant(db, result.value) });
    }

    if (req.method === 'POST' && url.pathname === '/api/results') {
      if (!submitLimit.take(ip)) return api(res, 429, { error: 'rate' });
      const result = validateResult(await readJson(req), content, keys);
      if (!result.ok) return api(res, 400, { error: 'invalid', fields: result.errors });
      const person = getParticipant(db, result.value.participantId);
      if (!person) return api(res, 404, { error: 'participant' });
      const phase = result.value.kind === 'test' ? phaseFor(db, person.personKey) : null;
      return api(res, 201, { ok: true, id: insertResult(db, result.value, phase) });
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/login') {
      if (!config.adminPassword) return api(res, 503, { error: 'disabled' });
      if (loginFails.blocked(ip)) return api(res, 429, { error: 'rate' });
      if (!sameOrigin(req)) return api(res, 403, { error: 'origin' });
      const body = await readJson(req);
      if (!passwordMatches(body.password, config.adminPassword)) {
        loginFails.take(ip);
        return api(res, 401, { error: 'password' });
      }
      loginFails.clear(ip);
      const secure = isHttps(req) ? '; Secure' : '';
      return api(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=${sessions.create()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessions.maxAge}${secure}` });
    }

    if (url.pathname.startsWith('/api/admin/')) {
      if (!config.adminPassword) return api(res, 503, { error: 'disabled' });
      if (url.pathname === '/api/admin/logout' && req.method === 'POST') {
        sessions.revoke(parseCookies(req.headers.cookie)[COOKIE]);
        return api(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` });
      }
      if (!isAdmin(req)) return api(res, 401, { error: 'auth' });

      if (req.method === 'GET' && url.pathname === '/api/admin/data') {
        return api(res, 200, {
          keyKind: keys.kind,
          keys: Object.fromEntries(Object.entries(keys.forms).map(([id, f]) => [id, f.answers])),
          participants: panelData(),
        });
      }
      if (req.method === 'GET' && url.pathname === '/api/admin/export.csv') {
        const head = ['kayit_id', 'tarih', 'katilimci', 'ad', 'soyad', 'cinsiyet', 'yas', 'tur', 'etkinlik', 'asama', 'dogru_guvenli', 'toplam', 'cevaplar'];
        const rows = [];
        for (const p of panelData()) {
          for (const r of p.results) {
            rows.push([r.id, r.createdAt, p.id, p.firstName, p.lastName, p.gender, p.age, r.kind, r.activityId, r.phase, r.score, r.total, JSON.stringify(r.answers)].map(csvCell).join(','));
          }
          if (p.results.length === 0) rows.push(['', p.createdAt, p.id, p.firstName, p.lastName, p.gender, p.age, 'kayit', '', '', '', '', ''].map(csvCell).join(','));
        }
        return send(res, 200, `\ufeff${[head.map(csvCell).join(','), ...rows].join('\r\n')}\r\n`, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="cybersafe-sonuclar.csv"',
          'Cache-Control': 'no-store',
        });
      }
      const delP = /^\/api\/admin\/participants\/([A-Za-z0-9_-]{22})$/.exec(url.pathname);
      if (req.method === 'DELETE' && delP) {
        if (!sameOrigin(req)) return api(res, 403, { error: 'origin' });
        return deleteParticipant(db, delP[1]) ? api(res, 200, { ok: true }) : api(res, 404, { error: 'missing' });
      }
      const delR = /^\/api\/admin\/results\/(\d+)$/.exec(url.pathname);
      if (req.method === 'DELETE' && delR) {
        if (!sameOrigin(req)) return api(res, 403, { error: 'origin' });
        return deleteResult(db, Number(delR[1])) ? api(res, 200, { ok: true }) : api(res, 404, { error: 'missing' });
      }
    }
    return api(res, 404, { error: 'not found' });
  }

  function serveStatic(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return send(res, 400, 'Bad request');
    }
    if (pathname === '/' || pathname === '') pathname = '/index.html';
    if (pathname === '/admin' || pathname === '/admin/') pathname = '/admin.html';
    const file = normalize(join(config.distDir, pathname));
    if (!file.startsWith(config.distDir + sep) || !existsSync(file) || !statSync(file).isFile()) {
      return send(res, 404, 'Bulunamadı / Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    const hashed = pathname.startsWith('/assets/');
    const size = statSync(file).size;
    const headers = {
      ...SECURITY,
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    // Byte ranges: Safari / iOS only play <audio> when the server answers them with 206.
    const range = parseRange(req.headers.range, size);
    if (range === 'invalid') {
      res.writeHead(416, { ...headers, 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    if (range) {
      const [start, end] = range;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, 'Content-Length': size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
      return serveStatic(req, res, url);
    } catch (e) {
      const status = e?.status ?? 500;
      if (status === 500) log.error(e);
      if (!res.headersSent) api(res, status, { error: status === 500 ? 'server' : e.message });
    }
  });
  server.on('close', () => db.close());
  return { server, keys, content };
}
