// Checks the LIVE site in a real browser (Chromium via Playwright) and saves screenshots.
//   node scripts/live-check.mjs https://cybersafe.mbicer.com.tr [docs/status/m10-live]
//   ADMIN_PASSWORD=... node scripts/live-check.mjs ...   (also logs in, checks the panel and
//                                                          deletes the test record it made)
// It signs up ONE fictional participant ("Deneme Katılımcı", female, 70) and saves a
// test form, two SMS answers are not saved (unfinished), one phone call and the
// feedback form. Without the password it cannot delete it: delete it in the panel.
// The password is read from the environment and never printed.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] ?? 'https://cybersafe.mbicer.com.tr').replace(/\/$/, '') + '/';
const outDir = process.argv[3] ?? 'docs/status/m10-live';
const password = process.env.ADMIN_PASSWORD ?? '';
const TEST = { first: 'Deneme', last: 'Katılımcı', gender: 'female', age: '70' };
mkdirSync(outDir, { recursive: true });

const problems = [];
const ok = (m) => console.log(`ok   ${m}`);
const bad = (m) => { problems.push(m); console.log(`FAIL ${m}`); };
const shot = (p, name) => p.screenshot({ path: join(outDir, `${name}.png`) });

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, locale: 'tr-TR' });
  const page = await ctx.newPage();
  const csp = [];
  const offsite = [];
  page.on('console', (m) => { if (/Content.Security.Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) offsite.push(r.url()); });

  // Home (Turkish)
  await page.goto(base);
  await page.waitForSelector('h1');
  (await page.textContent('h1')).length ? ok(`home loads: "${(await page.textContent('h1')).trim()}"`) : bad('home has no heading');
  if ((await page.getAttribute('html', 'lang')) !== 'tr') bad('page language is not tr');
  await shot(page, '01-home');

  // Sign-up with a fictional participant
  await page.click('text=Başlayın');
  await page.fill('#f-firstName', TEST.first);
  await page.fill('#f-lastName', TEST.last);
  await page.check(`#f-gender-${TEST.gender}`);
  await page.fill('#f-age', TEST.age);
  await page.check('#f-consent');
  await shot(page, '02-signup');
  await page.click('button[type=submit]');
  const hub = await page.waitForSelector('.path', { timeout: 10000 }).then(() => true, () => false);
  hub ? ok('sign-up: accepted, main menu shown') : bad('sign-up: failed');
  await shot(page, '03-hub');

  // One pre-test form
  await page.click('[data-form="messages"]');
  for (let i = 0; i < 10; i++) {
    await page.click(`[data-option="${'abab'[i % 4]}"]`);
    await page.click('.btn--forward');
  }
  const saved = await page.waitForSelector('.save--saved', { timeout: 10000 }).then(() => true, () => false);
  saved ? ok('pre-test "messages": 10 answers, "saved" shown') : bad('pre-test: result was not saved');
  await shot(page, '04-test-saved');

  // SMS module: two messages (not finished, so not saved)
  await page.evaluate(() => { location.hash = '#/sms/1'; });
  await page.click('[data-answer="suspicious"]');
  await page.waitForSelector('.stamp');
  await shot(page, '05-sms-feedback');
  ok('SMS: answered a message, stamp and feedback shown');

  // A phone call with voice, played to the end
  const mp3 = [];
  page.on('response', (r) => { if (r.url().endsWith('.mp3')) mp3.push({ url: r.url(), status: r.status(), type: r.headers()['content-type'] }); });
  await page.evaluate(() => { location.hash = '#/call/call-02'; });
  await page.click('#answer-call');
  await page.waitForSelector('[data-voice]');
  const started = await page.waitForFunction(() => document.getElementById('voice-status')?.textContent.includes('konuşuyor'), null, { timeout: 8000 }).then(() => true, () => false);
  started ? ok('call: recording started playing') : bad('call: recording did not start');
  // The media request can finish after the status text changes: wait for it in resource timing.
  await page.waitForFunction(() => performance.getEntriesByType('resource').some((e) => e.name.endsWith('/audio/call-02/n1.tr.mp3')), null, { timeout: 8000 }).catch(() => {});
  const timing = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('/audio/call-02/n1.tr.mp3')).map((e) => e.responseStatus));
  const seen = mp3.find((x) => x.url.endsWith('/audio/call-02/n1.tr.mp3') && (x.status === 200 || x.status === 206));
  timing.some((s) => s === 200 || s === 206) || seen ? ok('call: browser loaded call-02/n1.tr.mp3') : bad(`call: call-02/n1.tr.mp3 not loaded ${JSON.stringify(timing)} ${JSON.stringify(mp3)}`);
  for (const c of ['call-01', 'call-02', 'call-03', 'call-04', 'call-05']) {
    for (const n of ['n1', 'n2', 'n3', 'n4', 'n5']) {
      const r = await ctx.request.get(`${base}audio/${c}/${n}.tr.mp3`, { headers: { Range: 'bytes=0-99' } });
      if (r.status() !== 206 || r.headers()['content-type'] !== 'audio/mpeg') bad(`audio ${c}/${n}: ${r.status()} ${r.headers()['content-type']}`);
    }
  }
  ok('audio: 25 recordings answer a Range request with 206 audio/mpeg (failures listed above)');
  await shot(page, '06-call-voice');
  await page.click('[data-voice]'); // stop
  for (let i = 0; i < 5; i++) {
    await page.click('[data-safe="true"] >> nth=0');
    await page.click('.btn--forward');
  }
  const callSaved = await page.waitForSelector('.save--saved', { timeout: 10000 }).then(() => true, () => false);
  callSaved ? ok('call: five choices, "saved" shown') : bad('call: choices were not saved');
  await shot(page, '07-call-saved');

  // Feedback form
  await page.evaluate(() => { location.hash = '#/feedback'; });
  await page.click('#fb-clarity-yes');
  await page.click('button[type=submit]');
  const fbSaved = await page.waitForSelector('.save--saved', { timeout: 10000 }).then(() => true, () => false);
  fbSaved ? ok('feedback: "saved" shown') : bad('feedback: not saved');

  csp.length ? bad(`CSP / console refusals: ${csp.join(' | ')}`) : ok('no CSP violations in the console');
  offsite.length ? bad(`requests to other sites: ${offsite.join(', ')}`) : ok('no requests to other sites');

  // Staff panel
  const ap = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await ap.goto(base + 'admin');
  await ap.fill('#pw', 'definitely-wrong-password');
  await ap.click('button[type=submit]');
  const refused = await ap.waitForSelector('.error', { timeout: 5000 }).then(() => true, () => false);
  refused ? ok('admin: wrong password refused') : bad('admin: wrong password not refused');
  await shot(ap, '06-admin-wrong-password');

  if (!password) {
    console.log('note ADMIN_PASSWORD not set: logged-in checks and test-record deletion skipped');
  } else {
    await ap.fill('#pw', password);
    await ap.click('button[type=submit]');
    const inside = await ap.waitForSelector('.kpis', { timeout: 8000 }).then(() => true, () => false);
    inside ? ok('admin: right password accepted') : bad('admin: login failed');
    if (inside) {
      const name = `${TEST.first} ${TEST.last}`;
      const banner = await ap.$('.banner[role="alert"]');
      banner ? bad(`admin: warning banner shown: ${(await banner.textContent()).trim()}`) : ok('admin: no warning banner (answer key found)');
      await ap.click('button:has-text("Katılımcılar")');
      (await ap.textContent('.table-wrap')).includes(name) ? ok('admin: test participant listed') : bad('admin: test participant missing');
      await ap.click(`button.linkish:has-text("${name}")`);
      const detail = await ap.textContent('.detail');
      detail.includes('Ön test: Mesajlar ve Bağlantılar') && detail.includes('Arama: Polisten arıyoruz') && detail.includes('Görüş formu') ? ok('admin: test, call and feedback listed with the person') : bad(`admin: detail incomplete: ${detail.slice(0, 200)}`);
      /\d+\/10 doğru/.test(detail) ? ok('admin: test scored against the key') : bad('admin: test not scored');
      await shot(ap, '08-admin-person');
      // Delete only the participant this script made.
      const removed = await ap.evaluate(async (t) => {
        const list = (await (await fetch('/api/admin/data')).json()).participants;
        const mine = list.filter((p) => p.firstName === t.first && p.lastName === t.last && p.age === Number(t.age));
        for (const p of mine) await fetch(`/api/admin/participants/${encodeURIComponent(p.id)}`, { method: 'DELETE' });
        const left = (await (await fetch('/api/admin/data')).json()).participants.length;
        return { removed: mine.length, left };
      }, TEST);
      removed.removed >= 1 ? ok(`admin: deleted ${removed.removed} test participant(s) with their results; ${removed.left} participant(s) left`) : bad('admin: nothing deleted');
    }
  }
  const anon = await (await browser.newContext()).request.get(base + 'api/admin/data');
  anon.status() === 401 ? ok('API: panel data closed without login (401)') : bad(`API: without login got ${anon.status()}`);
} finally {
  await browser.close();
}
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nAll live checks passed.');
process.exitCode = problems.length ? 1 : 0;
