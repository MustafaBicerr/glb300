// Checks the LIVE site in a real browser (Chromium via Playwright) and saves screenshots.
//   node scripts/live-check.mjs https://cybersafe.mbicer.com.tr [docs/status/m9]
//   ADMIN_PASSWORD=... node scripts/live-check.mjs ...   (also logs in, checks the panel and
//                                                          deletes the test record it made)
// It submits ONE fictional participant ("Deneme Katılımcı", female, 70). Without the
// password it cannot delete it: delete it in the panel afterwards.
// The password is read from the environment and never printed.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = (process.argv[2] ?? 'https://cybersafe.mbicer.com.tr').replace(/\/$/, '') + '/';
const outDir = process.argv[3] ?? 'docs/status/m9';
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

  // SMS module: two messages
  await page.goto(base + '#/sms/1');
  await page.click('[data-answer="suspicious"]');
  await page.waitForSelector('nav .btn:last-child');
  await shot(page, '02-sms-feedback');
  await page.click('nav .btn:last-child');
  await page.click('[data-answer="legit"]');
  ok('SMS: answered two messages, feedback shown');

  // Call module with voice
  const mp3 = [];
  page.on('response', (r) => { if (r.url().endsWith('.mp3')) mp3.push({ url: r.url(), status: r.status(), type: r.headers()['content-type'] }); });
  await page.goto(base + '#/call/1');
  await page.waitForSelector('[data-voice]');
  (await page.isVisible('[data-voice]')) ? ok('call: voice button visible') : bad('call: voice button not visible');
  const started = await page.waitForFunction(() => document.getElementById('voice-status')?.textContent.includes('konuşuyor'), null, { timeout: 6000 }).then(() => true, () => false);
  started ? ok('call: recording started playing') : bad('call: recording did not start');
  const playing = await page.evaluate(() => [...document.querySelectorAll('audio')].some((a) => !a.paused && a.currentTime > 0) || null);
  if (playing === false) bad('call: <audio> element is paused');
  // Media requests are not always reported as page responses; resource timing always lists them.
  const timing = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.endsWith('n1.tr.mp3')).map((e) => e.responseStatus));
  const head = await ctx.request.get(base + 'audio/call-01/n1.tr.mp3', { headers: { Range: 'bytes=0-99' } });
  const seen = mp3.find((x) => x.url.endsWith('/audio/call-01/n1.tr.mp3') && (x.status === 200 || x.status === 206) && x.type === 'audio/mpeg');
  timing.some((s) => s === 200 || s === 206) || seen ? ok(`call: browser loaded n1.tr.mp3 (HTTP ${seen ? `${seen.status}, ${seen.type}` : timing.join(',')})`) : bad(`call: n1.tr.mp3 not loaded by the browser ${JSON.stringify(timing)} ${JSON.stringify(mp3)}`);
  head.status() === 206 && head.headers()['content-type'] === 'audio/mpeg' && head.headers()['content-range']?.startsWith('bytes 0-99/')
    ? ok(`call: Range request answered 206, ${head.headers()['content-range']}, audio/mpeg`) : bad(`call: Range request got ${head.status()} ${head.headers()['content-type']}`);
  if (!(await page.textContent('.bubble')).includes('Selin')) bad('call: text not on screen');
  await shot(page, '03-call-voice');
  await page.click('[data-voice]'); // stop

  // Test form A with a fictional participant
  await page.goto(base + '#/test/form-a/info');
  await page.fill('#f-firstName', TEST.first);
  await page.fill('#f-lastName', TEST.last);
  await page.check(`#f-gender-${TEST.gender}`);
  await page.fill('#f-age', TEST.age);
  await page.check('#f-consent');
  await shot(page, '04-form-details');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-option]');
  for (let i = 0; i < 10; i++) {
    await page.click(`[data-option="${'abab'[i % 4]}"]`);
    await page.click('nav .btn:last-child');
  }
  const saved = await page.waitForSelector('.save--saved', { timeout: 10000 }).then(() => true, () => false);
  saved ? ok('form A: 10 answers, "saved" shown') : bad('form A: result was not saved');
  await shot(page, '05-form-saved');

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
      (await ap.textContent('.table-wrap')).includes(name) ? ok('admin: test record listed') : bad('admin: test record missing');
      await ap.selectOption('#f-gender', 'male');
      (await ap.textContent('.table-wrap')).includes(name) ? bad('admin: gender filter did not hide her') : ok('admin: gender filter works');
      await ap.selectOption('#f-gender', 'all');
      await ap.click('th button:has-text("Yaş")');
      (await ap.getAttribute('th:has(button:has-text("Yaş"))', 'aria-sort')) === 'ascending' ? ok('admin: sorting works') : bad('admin: sorting failed');
      (await ap.textContent('.insights')).includes('Otomatik analiz özeti') ? ok('admin: analysis card shown') : bad('admin: analysis card missing');
      await shot(ap, '07-admin-list');
      // Delete only the records this script made.
      const removed = await ap.evaluate(async (t) => {
        const list = (await (await fetch('/api/admin/submissions')).json()).submissions;
        const mine = list.filter((r) => r.firstName === t.first && r.lastName === t.last && r.age === Number(t.age));
        for (const r of mine) await fetch(`/api/admin/submissions/${r.id}`, { method: 'DELETE' });
        const left = (await (await fetch('/api/admin/submissions')).json()).submissions.length;
        return { removed: mine.length, left };
      }, TEST);
      removed.removed >= 1 ? ok(`admin: deleted ${removed.removed} test record(s); ${removed.left} record(s) left`) : bad('admin: nothing deleted');
    }
  }
  const anon = await (await browser.newContext()).request.get(base + 'api/admin/submissions');
  anon.status() === 401 ? ok('API: submissions closed without login (401)') : bad(`API: without login got ${anon.status()}`);
} finally {
  await browser.close();
}
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nAll live checks passed.');
process.exitCode = problems.length ? 1 : 0;
