import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, parseRange } from '../server/app.mjs';
import { normalizeName } from '../server/validate.mjs';

const quiet = { warn() {}, error() {}, log() {} };
let dir, base, app, pid;

const person = { firstName: 'Ayşe', lastName: 'Yılmaz', gender: 'female', age: 72, consent: true, lang: 'tr' };
// "messages" form: 9 right (m10 wrong) against the test-only key in
// tests/fixtures/answer-keys.json, where every right answer is "a".
const testAnswers = { m1: 'a', m2: 'a', m3: 'a', m4: 'a', m5: 'a', m6: 'a', m7: 'a', m8: 'a', m9: 'a', m10: 'b' };
const post = (path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const result = (kind, activityId, answers, id = pid) => post('/api/results', { participantId: id, kind, activityId, answers });

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'cs-'));
  mkdirSync(join(dir, 'dist'));
  writeFileSync(join(dir, 'dist', 'index.html'), '<h1>site</h1>');
  mkdirSync(join(dir, 'dist', 'audio'));
  writeFileSync(join(dir, 'dist', 'audio', 'n1.tr.mp3'), Buffer.from([...Array(200).keys()].map((i) => i % 256)));
  writeFileSync(join(dir, 'secret.txt'), 'nope');
  app = createApp(
    { port: 0, host: '127.0.0.1', dataDir: join(dir, 'data'), distDir: join(dir, 'dist'), contentDir: resolve('content'), adminPassword: 'pw-test', sessionSecret: 's', keysFile: resolve('tests/fixtures/answer-keys.json'), trustProxy: false },
    quiet,
  );
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
afterAll(async () => {
  await new Promise((r) => app.server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

describe('sign-up', () => {
  it('accepts details with consent and returns an unguessable id', async () => {
    const r = await post('/api/participants', person);
    expect(r.status).toBe(201);
    pid = (await r.json()).id;
    expect(pid).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });
  it('rejects missing consent, bad age, bad gender and odd names', async () => {
    for (const bad of [
      { ...person, consent: false },
      { ...person, age: 7 },
      { ...person, age: 70.5 },
      { ...person, gender: 'x' },
      { ...person, firstName: '<script>' },
      { ...person, lastName: '' },
    ]) {
      expect((await post('/api/participants', bad)).status).toBe(400);
    }
  });
  it('rejects broken JSON and oversized bodies', async () => {
    const r = await fetch(base + '/api/participants', { method: 'POST', body: '{nope', headers: { 'Content-Type': 'application/json' } });
    expect(r.status).toBe(400);
    const big = await fetch(base + '/api/participants', { method: 'POST', body: 'x'.repeat(40_000) });
    expect(big.status).toBe(413);
  });
});

describe('results', () => {
  it('saves a test taken before any module as a pre-test', async () => {
    expect((await result('test', 'messages', testAnswers)).status).toBe(201);
  });
  it('saves the SMS module and a phone-call path', async () => {
    const sms = JSON.parse((await import('node:fs')).readFileSync('content/sms.json', 'utf8'));
    expect((await result('sms', 'sms', sms.items.map((i) => i.isSuspicious))).status).toBe(201);
    expect((await result('call', 'call-02', [1, 0, 2, 1, 2])).status).toBe(201); // all safe
  });
  it('saves feedback, trimming the comment', async () => {
    expect((await result('feedback', 'feedback', { clarity: 'yes', navigation: 'partly', comment: '  Sesler güzeldi.  ' })).status).toBe(201);
  });
  it('rejects unknown ids, unfinished calls, bad answers and unknown people', async () => {
    for (const [kind, act, answers, id] of [
      ['test', 'nope', testAnswers],
      ['test', 'messages', { ...testAnswers, m3: 'z' }],
      ['test', 'messages', { m1: 'a' }],
      ['call', 'call-01', [0, 0]],
      ['call', 'call-01', [0, 0, 9, 0, 0]],
      ['sms', 'sms', [true]],
      ['feedback', 'feedback', { clarity: 'great' }],
      ['feedback', 'feedback', {}],
      ['quiz', 'messages', testAnswers],
    ]) {
      expect((await result(kind, act, answers, id)).status).toBe(400);
    }
    expect((await result('test', 'messages', testAnswers, 'A'.repeat(22))).status).toBe(404);
  });
  it('saves the same form after a module as a post-test', async () => {
    expect((await result('test', 'messages', { ...testAnswers, m10: 'a' })).status).toBe(201);
  });
});

describe('admin panel', () => {
  let cookie;
  it('is closed without a session', async () => {
    expect((await fetch(base + '/api/admin/data')).status).toBe(401);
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
  it('lists each person with every result, scored', async () => {
    const r = await (await fetch(base + '/api/admin/data', { headers: { cookie } })).json();
    expect(r.keyKind).toBe('configured');
    expect(r.participants).toHaveLength(1);
    const p = r.participants[0];
    expect(p).toMatchObject({ firstName: 'Ayşe', gender: 'female', age: 72 });
    const tests = p.results.filter((x) => x.kind === 'test');
    expect(tests.map((t) => [t.phase, t.score, t.total])).toEqual([['pre', 9, 10], ['post', 10, 10]]);
    expect(tests[0].correct.m10).toBe(false);
    expect(p.results.find((x) => x.kind === 'sms')).toMatchObject({ score: 10, total: 10 });
    const call = p.results.find((x) => x.kind === 'call');
    expect(call).toMatchObject({ activityId: 'call-02', score: 5, total: 5 });
    expect(call.answers[0]).toEqual({ node: 'n1', choice: 1, safe: true });
    expect(p.results.find((x) => x.kind === 'feedback').answers).toEqual({ clarity: 'yes', navigation: 'partly', comment: 'Sesler güzeldi.' });
  });
  it('exports CSV with a BOM so Excel reads Turkish letters', async () => {
    const res = await fetch(base + '/api/admin/export.csv', { headers: { cookie } });
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes.slice(3));
    expect(csv.startsWith('"kayit_id"')).toBe(true);
    expect(csv).toContain('"Ayşe","Yılmaz","female","72","test","messages","pre","9","10"');
  });
  it('rejects cross-site state changes; deletes a result, then the person with the rest', async () => {
    const data = await (await fetch(base + '/api/admin/data', { headers: { cookie } })).json();
    const p = data.participants[0];
    const rid = p.results[0].id;
    expect((await fetch(`${base}/api/admin/results/${rid}`, { method: 'DELETE', headers: { cookie, origin: 'https://evil.example' } })).status).toBe(403);
    expect((await fetch(`${base}/api/admin/results/${rid}`, { method: 'DELETE', headers: { cookie } })).status).toBe(200);
    expect((await fetch(`${base}/api/admin/results/${rid}`, { method: 'DELETE', headers: { cookie } })).status).toBe(404);
    expect((await fetch(`${base}/api/admin/participants/${p.id}`, { method: 'DELETE', headers: { cookie } })).status).toBe(200);
    const after = await (await fetch(base + '/api/admin/data', { headers: { cookie } })).json();
    expect(after.participants).toHaveLength(0);
    // results of a deleted person are gone too, and new ones are refused
    expect((await result('test', 'messages', testAnswers, p.id)).status).toBe(404);
  });
  it('logout ends the session on the server, not only in the browser', async () => {
    const login = await post('/api/admin/login', { password: 'pw-test' });
    const c = login.headers.get('set-cookie').split(';')[0];
    expect((await fetch(base + '/api/admin/data', { headers: { cookie: c } })).status).toBe(200);
    const out = await fetch(base + '/api/admin/logout', { method: 'POST', headers: { cookie: c } });
    expect(out.status).toBe(200);
    expect(out.headers.get('set-cookie')).toMatch(/Max-Age=0/);
    expect((await fetch(base + '/api/admin/data', { headers: { cookie: c } })).status).toBe(401);
    expect((await fetch(base + '/api/admin/data', { headers: { cookie } })).status).toBe(200); // other sessions stay
  });
  it('blocks a forged cookie', async () => {
    const r = await fetch(base + '/api/admin/data', { headers: { cookie: 'cs_admin=eyJleHAiOjk5OTk5OTk5OTl9.AAAA' } });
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

describe('answer key added later', () => {
  it('scores a test that was saved while the key file was missing', async () => {
    const d = mkdtempSync(join(tmpdir(), 'cs-late-'));
    mkdirSync(join(d, 'dist'));
    writeFileSync(join(d, 'dist', 'index.html'), '<h1>site</h1>');
    const cfg = { port: 0, host: '127.0.0.1', dataDir: join(d, 'data'), distDir: join(d, 'dist'), contentDir: resolve('content'), adminPassword: 'pw-late', sessionSecret: 's', trustProxy: false };
    const start = async (keysFile) => {
      const a = createApp({ ...cfg, keysFile }, quiet);
      await new Promise((r) => a.server.listen(0, '127.0.0.1', r));
      return { a, url: `http://127.0.0.1:${a.server.address().port}` };
    };
    const send = (url, path, body) => fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: JSON.stringify(body) });
    // 1. No key: the test is stored without a score.
    const first = await start(join(d, 'no-such-file.json'));
    const id = (await (await send(first.url, '/api/participants', person)).json()).id;
    expect((await send(first.url, '/api/results', { participantId: id, kind: 'test', activityId: 'messages', answers: testAnswers })).status).toBe(201);
    await new Promise((r) => first.a.server.close(r));
    // 2. Key in place: the panel shows the score from the stored answers.
    const second = await start(resolve('tests/fixtures/answer-keys.json'));
    const login = await send(second.url, '/api/admin/login', { password: 'pw-late' });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const data = await (await fetch(second.url + '/api/admin/data', { headers: { cookie } })).json();
    const r = data.participants[0].results[0];
    expect([r.score, r.total]).toEqual([9, 10]);
    expect(r.correct.m10).toBe(false);
    const csv = await (await fetch(second.url + '/api/admin/export.csv', { headers: { cookie } })).text();
    expect(csv).toContain('"9","10"');
    await new Promise((r) => second.a.server.close(r));
    rmSync(d, { recursive: true, force: true });
  });
});
