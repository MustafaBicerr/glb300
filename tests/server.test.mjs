import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, parseRange } from '../server/app.mjs';
import { normalizeName } from '../server/validate.mjs';

const quiet = { warn() {}, error() {}, log() {} };
let dir, base, app;

const good = {
  formId: 'form-a',
  firstName: 'Ayşe',
  lastName: 'Yılmaz',
  gender: 'female',
  age: 72,
  consent: true,
  answers: { a1: 'b', a2: 'a', a3: 'b', a4: 'b', a5: 'a', a6: 'a', a7: 'b', a8: 'a', a9: 'b', a10: 'a' }, // 9 right (a10 wrong)
  modules: { smsCorrect: 8, smsTotal: 10, callSafe: 4, callTotal: 5 },
};
const post = (path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'cs-'));
  mkdirSync(join(dir, 'dist'));
  writeFileSync(join(dir, 'dist', 'index.html'), '<h1>site</h1>');
  mkdirSync(join(dir, 'dist', 'audio'));
  writeFileSync(join(dir, 'dist', 'audio', 'n1.tr.mp3'), Buffer.from([...Array(200).keys()].map((i) => i % 256)));
  writeFileSync(join(dir, 'secret.txt'), 'nope');
  app = createApp(
    { port: 0, host: '127.0.0.1', dataDir: join(dir, 'data'), distDir: join(dir, 'dist'), adminPassword: 'pw-test', sessionSecret: 's', keysFile: '', trustProxy: false },
    quiet,
  );
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
afterAll(async () => {
  await new Promise((r) => app.server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

describe('submissions', () => {
  it('accepts a valid submission', async () => {
    const r = await post('/api/submissions', good);
    expect(r.status).toBe(201);
  });
  it('rejects missing consent, bad age, bad gender, unknown form, missing answers, odd names', async () => {
    for (const bad of [
      { ...good, consent: false },
      { ...good, age: 7 },
      { ...good, age: 70.5 },
      { ...good, gender: 'x' },
      { ...good, formId: 'form-z' },
      { ...good, answers: { a1: 'b' } },
      { ...good, firstName: '<script>' },
      { ...good, lastName: '' },
      { ...good, modules: { smsCorrect: 11, smsTotal: 10, callSafe: 0, callTotal: 5 } },
    ]) {
      expect((await post('/api/submissions', bad)).status).toBe(400);
    }
  });
  it('rejects broken JSON and oversized bodies', async () => {
    const r = await fetch(base + '/api/submissions', { method: 'POST', body: '{nope', headers: { 'Content-Type': 'application/json' } });
    expect(r.status).toBe(400);
    const big = await fetch(base + '/api/submissions', { method: 'POST', body: 'x'.repeat(40_000) });
    expect(big.status).toBe(413);
  });
});

describe('admin panel', () => {
  let cookie;
  it('is closed without a session', async () => {
    expect((await fetch(base + '/api/admin/submissions')).status).toBe(401);
    expect((await fetch(base + '/api/admin/export.csv')).status).toBe(401);
  });
  it('refuses a wrong password, accepts the right one with a HttpOnly cookie', async () => {
    expect((await post('/api/admin/login', { password: 'wrong' })).status).toBe(401);
    const ok = await post('/api/admin/login', { password: 'pw-test' });
    expect(ok.status).toBe(200);
    cookie = ok.headers.get('set-cookie');
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    cookie = cookie.split(';')[0];
  });
  it('lists scored results', async () => {
    const r = await (await fetch(base + '/api/admin/submissions', { headers: { cookie } })).json();
    expect(r.keyKind).toBe('example');
    expect(r.submissions).toHaveLength(1);
    expect(r.submissions[0]).toMatchObject({ firstName: 'Ayşe', score: 9, total: 10, phase: 'pre', smsCorrect: 8 });
  });
  it('exports CSV with a BOM so Excel reads Turkish letters', async () => {
    const res = await fetch(base + '/api/admin/export.csv', { headers: { cookie } });
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes.slice(3));
    expect(csv.startsWith('"id"')).toBe(true);
    expect(csv).toContain('"Ayşe","Yılmaz","female","72","9","10"');
  });
  it('rejects cross-site state changes and deletes with a same-site request', async () => {
    const id = (await (await fetch(base + '/api/admin/submissions', { headers: { cookie } })).json()).submissions[0].id;
    const cross = await fetch(`${base}/api/admin/submissions/${id}`, { method: 'DELETE', headers: { cookie, origin: 'https://evil.example' } });
    expect(cross.status).toBe(403);
    const ok = await fetch(`${base}/api/admin/submissions/${id}`, { method: 'DELETE', headers: { cookie } });
    expect(ok.status).toBe(200);
    expect((await fetch(`${base}/api/admin/submissions/${id}`, { method: 'DELETE', headers: { cookie } })).status).toBe(404);
  });
  it('logout ends the session on the server, not only in the browser', async () => {
    const login = await post('/api/admin/login', { password: 'pw-test' });
    const c = login.headers.get('set-cookie').split(';')[0];
    expect((await fetch(base + '/api/admin/submissions', { headers: { cookie: c } })).status).toBe(200);
    const out = await fetch(base + '/api/admin/logout', { method: 'POST', headers: { cookie: c } });
    expect(out.status).toBe(200);
    expect(out.headers.get('set-cookie')).toMatch(/Max-Age=0/);
    expect((await fetch(base + '/api/admin/submissions', { headers: { cookie: c } })).status).toBe(401);
    expect((await fetch(base + '/api/admin/submissions', { headers: { cookie } })).status).toBe(200); // other sessions stay
  });
  it('blocks a forged cookie', async () => {
    const r = await fetch(base + '/api/admin/submissions', { headers: { cookie: 'cs_admin=eyJleHAiOjk5OTk5OTk5OTl9.AAAA' } });
    expect(r.status).toBe(401);
  });
});

describe('static files', () => {
  it('serves the site with security headers', async () => {
    const r = await fetch(base + '/');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(r.headers.get('x-frame-options')).toBe('DENY');
  });
  it('answers byte ranges for audio (Safari / iOS need 206)', async () => {
    const full = await fetch(base + '/audio/n1.tr.mp3');
    expect(full.status).toBe(200);
    expect(full.headers.get('content-type')).toBe('audio/mpeg');
    expect(full.headers.get('accept-ranges')).toBe('bytes');
    const r = await fetch(base + '/audio/n1.tr.mp3', { headers: { Range: 'bytes=0-99' } });
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe('bytes 0-99/200');
    expect(r.headers.get('content-length')).toBe('100');
    const body = new Uint8Array(await r.arrayBuffer());
    expect(body.length).toBe(100);
    expect(body[99]).toBe(99);
    const tail = await fetch(base + '/audio/n1.tr.mp3', { headers: { Range: 'bytes=150-' } });
    expect(tail.headers.get('content-range')).toBe('bytes 150-199/200');
    expect((await fetch(base + '/audio/n1.tr.mp3', { headers: { Range: 'bytes=500-' } })).status).toBe(416);
  });
  it('parses range headers', () => {
    expect(parseRange(undefined, 10)).toBe(null);
    expect(parseRange('bytes=0-', 10)).toEqual([0, 9]);
    expect(parseRange('bytes=-3', 10)).toEqual([7, 9]);
    expect(parseRange('bytes=2-50', 10)).toEqual([2, 9]);
    expect(parseRange('bytes=5-2', 10)).toBe('invalid');
    expect(parseRange('bytes=0-1,4-5', 10)).toBe(null);
  });
  it('does not leave the dist folder', async () => {
    for (const p of ['/..%2Fsecret.txt', '/%2e%2e/secret.txt', '/../secret.txt']) {
      expect((await fetch(base + p)).status).toBe(404);
    }
  });
});

describe('name matching', () => {
  it('matches across accents, case and spaces', () => {
    expect(normalizeName('Şahin  YILMAZ')).toBe(normalizeName('sahin yilmaz'));
    expect(normalizeName('IŞIK Çelik')).toBe(normalizeName('isik celik'));
  });
});
