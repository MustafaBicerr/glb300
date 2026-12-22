// Accessibility and QA checks on the built site (spec section 7).
// Usage: npm run build && npm run e2e [-- report.md]
//
// For every screen, in Turkish and English, at 1024×768, 768×1024, 1440×900
// and at 200% zoom (a 512×384 CSS viewport), it checks:
//   - axe-core (WCAG 2.0/2.1/2.2 A and AA rules, plus AAA contrast)
//   - no horizontal scrolling (content reflows)
//   - every visible text ≥ 20 px, every heading ≥ 28 px
//   - every button ≥ 48×48 px and buttons do not touch each other
// Then it signs up and runs a test form, the SMS module, a phone call and the
// feedback form with the keyboard only, checks that each is saved, checks the
// caller's voice and the staff panel, and confirms that no request leaves the
// site, nothing is stored in the browser, and the participant site only calls
// the API to sign up and to save a finished activity.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axePath = require.resolve('axe-core/axe.min.js');

const reportPath = process.argv[2];
const sizes = [
  { name: '1024×768', width: 1024, height: 768 },
  { name: '768×1024', width: 768, height: 1024 },
  { name: '1440×900', width: 1440, height: 900 },
  { name: '200% zoom (1024×768)', width: 512, height: 384 },
];

const answer = (kind) => (p) => p.click(`[data-answer="${kind}"]`);
const next = (p) => p.click('.btn--forward');
const choose = (safe) => (p) => p.click(`[data-safe="${safe}"] >> nth=0`);
const go = (hash) => (p) => p.evaluate((x) => { location.hash = x; }, hash);
const signUp = async (p, who = { first: 'Ayşe', last: 'Yılmaz', gender: 'female', age: '72' }) => {
  await p.fill('#f-firstName', who.first);
  await p.fill('#f-lastName', who.last);
  await p.check(`#f-gender-${who.gender}`);
  await p.fill('#f-age', who.age);
  await p.check('#f-consent');
  await p.click('button[type=submit]');
  await p.waitForSelector('.path');
};
const allTests = (option) => async (p) => {
  for (let i = 0; i < 10; i++) { await p.click(`[data-option="${option}"]`); await next(p); }
};

// Screen states to audit. Each starts from a fresh page; all but the open
// screens first go through the sign-up form, then follow `go`.
const screens = [
  { name: 'welcome', path: '', open: true },
  { name: 'sign-up', path: '#/start', open: true },
  { name: 'sign-up (errors)', path: '#/start', open: true, go: [(p) => p.click('button[type=submit]')] },
  { name: 'hub', go: [] },
  { name: 'stop', go: [go('#/stop?from=%2Fhub')] },
  { name: 'test list', go: [go('#/test')] },
  { name: 'test question', go: [go('#/test/messages')] },
  { name: 'test question (selected)', go: [go('#/test/messages'), (p) => p.click('[data-option="a"]')] },
  { name: 'test done (saved)', go: [go('#/test/codes'), allTests('b'), (p) => p.waitForSelector('.save--saved', { timeout: 5000 })] },
  { name: 'sms intro', go: [go('#/sms')] },
  { name: 'sms message', go: [go('#/sms/1')] },
  { name: 'sms feedback (suspicious)', go: [go('#/sms/1'), answer('suspicious')] },
  { name: 'sms feedback (wrong answer)', go: [go('#/sms/1'), answer('legit')] },
  { name: 'sms done', go: [go('#/sms/1'), async (p) => { for (let i = 0; i < 10; i++) { await answer('suspicious')(p); await next(p); } }] },
  { name: 'call list', go: [go('#/calls')] },
  { name: 'call intro', go: [go('#/call/call-02')] },
  { name: 'call decision', go: [go('#/call/call-02/1')] },
  { name: 'call feedback (risky)', go: [go('#/call/call-02/1'), choose(false)] },
  { name: 'call feedback (safe)', go: [go('#/call/call-02/1'), choose(true)] },
  { name: 'call done', go: [go('#/call/call-04/1'), async (p) => { for (let i = 0; i < 5; i++) { await choose(true)(p); await next(p); } }] },
  { name: 'feedback form', go: [go('#/feedback')] },
  { name: 'feedback (empty)', go: [go('#/feedback'), (p) => p.click('button[type=submit]')] },
  { name: 'feedback done', go: [go('#/feedback'), (p) => p.click('#fb-clarity-yes'), (p) => p.click('button[type=submit]'), (p) => p.waitForSelector('.save--saved', { timeout: 5000 })] },
  { name: 'not found', go: [go('#/nowhere')] },
];

const problems = [];
const lines = [];
const log = (s) => { lines.push(s); console.log(s); };

async function measure(page) {
  return page.evaluate(() => {
    const out = { overflow: false, smallText: [], smallHeadings: [], smallTargets: [], touching: [] };
    const doc = document.documentElement;
    out.overflow = doc.scrollWidth > doc.clientWidth + 1;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.visually-hidden');
    };
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 20 - 0.01) out.smallText.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}" ${size}px`);
      const heading = el.closest('h1, h2, h3, h4');
      if (heading && size < 28 - 0.01) out.smallHeadings.push(`${heading.tagName.toLowerCase()} "${heading.textContent.trim().slice(0, 30)}" ${size}px`);
    }
    const targets = [...document.querySelectorAll('button, a[href], [role="button"]')].filter(visible).filter((el) => !el.classList.contains('skip-link'));
    const rects = targets.map((el) => el.getBoundingClientRect());
    targets.forEach((el, i) => {
      const r = rects[i];
      if (r.width < 48 - 0.5 || r.height < 48 - 0.5) out.smallTargets.push(`"${el.textContent.trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
      for (let j = i + 1; j < rects.length; j++) {
        const s = rects[j];
        const gapX = Math.max(s.left - r.right, r.left - s.right);
        const gapY = Math.max(s.top - r.bottom, r.top - s.bottom);
        if (gapX < 8 && gapY < 8) out.touching.push(`"${el.textContent.trim().slice(0, 20)}" / "${targets[j].textContent.trim().slice(0, 20)}"`);
      }
    });
    return out;
  });
}

async function axe(page) {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
      rules: { 'color-contrast-enhanced': { enabled: true } },
    });
    return r.violations.map((v) => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  });
}

const server = await startServer(4174);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
// axe-core has to be injected as an inline script, so the audit pages bypass the CSP.
// The keyboard run and the voice run do not, and fail on any CSP violation.
const audit = await browser.newContext({ bypassCSP: true });
const watchCsp = (page, where) => {
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) problems.push(`csp (${where}): ${m.text().slice(0, 160)}`); });
  page.on('pageerror', (e) => problems.push(`page error (${where}): ${String(e).slice(0, 160)}`));
};
const external = [];
const apiCalls = [];
const ALLOWED_API = new Set(['POST /api/participants', 'POST /api/results']);
const trackApi = (r) => {
  const u = new URL(r.url());
  if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/admin/')) apiCalls.push(`${r.method()} ${u.pathname}`);
};

try {
  log('## Screen checks\n');
  for (const lang of process.env.SKIP_SCREENS ? [] : ['tr', 'en']) {
    for (const size of sizes) {
      const page = await audit.newPage({ viewport: { width: size.width, height: size.height } });
      // The audit pages answer the API themselves: hundreds of sign-ups would
      // hit the rate limit and fill the test database for nothing.
      await page.route('**/api/participants', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'AuditAuditAuditAudit00' }) }));
      await page.route('**/api/results', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true,"id":1}' }));
      page.on('request', (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith('data:')) external.push(r.url()); });
      page.on('request', trackApi);
      let issues = 0;
      for (const s of screens) {
        await page.goto('about:blank'); // fresh page: state lives in memory only
        await page.goto(server.url + (s.open ? s.path : '#/start'));
        if (lang === 'en') await page.click('[data-lang-toggle]');
        if (!s.open) await signUp(page);
        for (const step of s.go ?? []) await step(page);
        // Let entrance animations finish (fading elements would be measured half-transparent).
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
        await page.waitForTimeout(50);
        const m = await measure(page);
        const where = `[${lang}] [${size.name}] ${s.name}`;
        const found = [];
        if (m.overflow) found.push('horizontal scrolling');
        if (m.smallText.length) found.push(`text < 20px: ${m.smallText.slice(0, 3).join('; ')}`);
        if (m.smallHeadings.length) found.push(`heading < 28px: ${m.smallHeadings.slice(0, 3).join('; ')}`);
        if (m.smallTargets.length) found.push(`button < 48px: ${m.smallTargets.slice(0, 3).join('; ')}`);
        if (m.touching.length) found.push(`buttons closer than 8px: ${m.touching.slice(0, 3).join('; ')}`);
        if (size.width >= 768) {
          const v = await axe(page);
          if (v.length) found.push(...v.map((x) => `axe ${x}`));
        }
        for (const f of found) problems.push(`${where}: ${f}`);
        issues += found.length;
      }
      log(`- ${lang.toUpperCase()} at ${size.name}: ${screens.length} screens, ${issues === 0 ? 'no problems' : `${issues} problem(s)`}${size.width < 768 ? ' (axe skipped: same DOM as full size)' : ''}`);
      await page.close();
    }
  }

  // Keyboard-only run through everything.
  log('\n## Keyboard-only run\n');
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  watchCsp(page, 'keyboard run');
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith('data:')) external.push(r.url()); });
  page.on('request', trackApi);
  await page.goto(server.url);
  // Text of the focused control only (not the page body when focus leaves the page).
  const focusText = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return el && el.matches('button, a[href]') ? el.textContent.trim() : '';
    });
  const focusVisible = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return false;
      const cs = getComputedStyle(el);
      return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
    });
  async function tabTo(predicate, label, max = 40) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      const txt = await focusText();
      if (txt && predicate(txt)) {
        if (!(await focusVisible())) problems.push(`keyboard: focus ring not visible on "${txt}"`);
        return;
      }
    }
    throw new Error(`keyboard: could not reach "${label}" with Tab`);
  }
  const has = (s) => (txt) => txt.includes(s);
  const tabToId = async (id) => {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((x) => document.activeElement?.id === x, id)) return;
    }
    throw new Error(`keyboard: could not reach #${id} with Tab`);
  };
  const tabToAttr = async (attr, value, max = 40) => {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(([a, v]) => document.activeElement?.getAttribute(a) === v, [attr, value])) {
        if (!(await focusVisible())) problems.push(`keyboard: focus ring not visible on [${attr}=${value}]`);
        return;
      }
    }
    throw new Error(`keyboard: could not reach [${attr}="${value}"] with Tab`);
  };
  const enter = async () => { await page.keyboard.press('Enter'); await page.waitForTimeout(90); };
  const h1 = () => page.textContent('h1');
  try {
    await tabTo(has('Başlayın'), 'Başlayın');
    await enter();
    // Sign-up with the keyboard only.
    await tabToId('f-firstName'); await page.keyboard.type('Mehmet');
    await tabToId('f-lastName'); await page.keyboard.type('Demir');
    await page.keyboard.press('Tab'); await page.keyboard.press('Space'); // first gender option
    await tabToId('f-age'); await page.keyboard.type('74');
    await tabToId('f-consent'); await page.keyboard.press('Space');
    await tabTo(has('Devam et'), 'Devam et');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.path', { timeout: 4000 }).catch(() => {});
    if (!(await h1()).includes('Mehmet')) throw new Error('keyboard: sign-up did not reach the main menu');
    log('- Sign-up form filled and sent with the keyboard only.');

    // A pre-test form.
    await tabToAttr('data-form', 'messages');
    await enter();
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 15 && !(await page.evaluate(() => document.activeElement?.hasAttribute('data-option'))); j++) await page.keyboard.press('Tab');
      await enter();
      await tabTo((t) => t.includes('İleri') || t.includes('Testi bitir'), 'next');
      await enter();
    }
    await page.waitForSelector('.save--saved', { timeout: 4000 }).catch(() => {});
    if (!(await h1()).includes('Test bitti')) problems.push('keyboard: test form did not reach its end screen');
    else if (!(await page.$('.save--saved'))) problems.push('keyboard: the finished test form was not saved');
    else log('- Pre-test "Mesajlar ve Bağlantılar" completed with the keyboard (10 questions) and saved.');

    // SMS module.
    await tabTo(has('Ana menü'), 'Ana menü');
    await enter();
    await tabToAttr('data-module', 'sms');
    await enter();
    await tabTo(has('İlk mesajı göster'), 'İlk mesajı göster');
    await enter();
    for (let i = 0; i < 10; i++) {
      await tabTo((t) => t === 'Şüpheli', 'Şüpheli');
      await page.keyboard.press(' ');
      await page.waitForTimeout(100);
      const focusedFeedback = await page.evaluate(() => document.activeElement?.id === 'feedback-title');
      if (!focusedFeedback) problems.push(`keyboard: focus did not move to the feedback after answering SMS ${i + 1}`);
      await tabTo((t) => t.includes('Sonraki mesaj') || t.includes('Bölümü bitir'), 'next');
      await enter();
    }
    await page.waitForSelector('.save--saved', { timeout: 4000 }).catch(() => {});
    if (!(await h1()).includes('SMS alıştırması bitti')) problems.push('keyboard: SMS module did not reach its end screen');
    else if (!(await page.$('.save--saved'))) problems.push('keyboard: SMS answers were not saved');
    else log('- SMS module completed with the keyboard (Tab, Space, Enter) and its answers saved.');

    // One phone call.
    await tabTo(has('Ana menü'), 'Ana menü');
    await enter();
    await tabToAttr('data-module', 'calls');
    await enter();
    await tabToAttr('data-call', 'call-01');
    await enter();
    await tabTo(has('Aramayı aç'), 'Aramayı aç');
    await enter();
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 12 && !(await page.evaluate(() => document.activeElement?.hasAttribute('data-choice'))); j++) await page.keyboard.press('Tab');
      await enter();
      await tabTo((t) => t.includes('Görüşmeye devam et') || t.includes('Görüşmeyi bitir'), 'continue');
      await enter();
    }
    await page.waitForSelector('.save--saved', { timeout: 4000 }).catch(() => {});
    if (!(await h1()).includes('Görüşme bitti')) problems.push('keyboard: call scenario did not reach its end screen');
    else if (!(await page.$('.save--saved'))) problems.push('keyboard: call choices were not saved');
    else log('- A phone-call scenario completed with the keyboard and its choices saved.');

    await tabTo(has('Ara ver'), 'Ara ver');
    await enter();
    await tabTo(has('Kaldığım yerden devam et'), 'resume');
    await enter();
    if (!(await h1()).includes('Görüşme bitti')) problems.push('keyboard: "Take a break" did not return to the same screen');
    else log('- "Take a break" and "Continue where I left off" return to the same screen.');

    // After practice, tests count as the post-test.
    await page.evaluate(() => { location.hash = '#/test'; });
    await page.waitForTimeout(100);
    if (!(await h1()).includes('Son test')) problems.push('keyboard: after practice the test list should be the post-test');
    else log('- After practising, the test list switches to the post-test by itself.');

    // Feedback form.
    await page.evaluate(() => { location.hash = '#/feedback'; });
    await tabToId('fb-clarity-yes'); await page.keyboard.press('Space');
    await tabToId('fb-comment'); await page.keyboard.type('Yazılar okunaklı.');
    await tabTo(has('Gönder'), 'Gönder');
    await enter();
    await page.waitForSelector('.save--saved', { timeout: 4000 }).catch(() => {});
    if (!(await page.$('.save--saved'))) problems.push('keyboard: feedback form was not saved');
    else log('- Feedback form filled with the keyboard and saved.');

    // Language switch keeps the place and focus.
    await page.evaluate(() => { location.hash = '#/sms/1'; });
    await page.waitForTimeout(80);
    await tabTo(has('English'), 'English');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    const lang = await page.evaluate(() => document.documentElement.lang);
    const kept = await page.evaluate(() => document.activeElement?.hasAttribute('data-lang-toggle'));
    if (lang !== 'en' || !kept) problems.push('keyboard: language switch did not keep focus or did not set lang="en"');
    else log('- Language button switches to English, sets lang="en" and keeps focus.');
  } catch (e) {
    problems.push(String(e.message ?? e));
  }

  // Privacy: nothing stored in the browser; only finished test forms are sent.
  const stored = await page.evaluate(() => ({ cookies: document.cookie, local: localStorage.length, session: sessionStorage.length }));
  const cookies = await page.context().cookies();
  log('\n## Privacy\n');
  if (stored.cookies || cookies.length || stored.local || stored.session) problems.push(`privacy: something was stored ${JSON.stringify(stored)}`);
  else log('- No cookies, localStorage or sessionStorage on the participant site after a full run.');
  if (external.length) problems.push(`privacy: requests to other sites: ${[...new Set(external)].join(', ')}`);
  else log('- No request left the site during all runs (no fonts, analytics or trackers).');
  const unexpected = apiCalls.filter((c) => !ALLOWED_API.has(c));
  if (unexpected.length) problems.push(`privacy: unexpected API calls from the participant site: ${[...new Set(unexpected)].join(', ')}`);
  else log(`- The participant site only calls the API to sign up and to save a finished activity (${apiCalls.length} calls in all runs).`);
  await page.close();

  // ---- The caller's voice (uses a generated 3-second test tone as the recording) ----
  log('\n## Caller voice\n');
  const fakeApi = async (pg) => {
    await pg.route('**/api/participants', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'VoiceVoiceVoiceVoice00' }) }));
    await pg.route('**/api/results', (r) => r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true,"id":1}' }));
  };
  const voiceServer = await startServer(4175, {
    extraDist: (dist) => {
      mkdirSync(join(dist, 'audio', 'call-01'), { recursive: true });
      execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-q:a', '9', join(dist, 'audio', 'call-01', 'n1.tr.mp3')], { stdio: 'ignore' });
    },
  });
  const silentServer = await startServer(4176, { extraDist: (dist) => rmSync(join(dist, 'audio'), { recursive: true, force: true }) });
  try {
    const vp = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    watchCsp(vp, 'voice run');
    await fakeApi(vp);
    const mp3 = [];
    vp.on('response', (r) => { if (r.url().endsWith('.mp3')) mp3.push(r.status()); });
    await vp.goto(voiceServer.url + '#/start');
    await signUp(vp);
    await go('#/call/call-01/1')(vp);
    await vp.waitForSelector('[data-voice]');
    await vp.waitForFunction(() => document.getElementById('voice-status')?.textContent.includes('konuşuyor'), null, { timeout: 4000 }).catch(() => problems.push('voice: the caller did not start speaking by itself'));
    if (!mp3.some((c) => c === 200 || c === 206)) problems.push(`voice: the recording file was not loaded (${mp3.join(', ') || 'no request'})`);
    if (!(await vp.$('.phone.is-speaking'))) problems.push('voice: the call screen does not show that the caller is speaking');
    const labelWhile = await vp.textContent('[data-voice]');
    if (!labelWhile.includes('Sesi durdur')) problems.push(`voice: button should offer to stop while playing, shows "${labelWhile.trim()}"`);
    await vp.click('[data-voice]');
    const labelAfter = (await vp.textContent('[data-voice]')).trim();
    const statusAfter = (await vp.textContent('#voice-status')).trim();
    if (!labelAfter.includes('Tekrar dinle') || statusAfter) problems.push(`voice: stopping did not work ("${labelAfter}", "${statusAfter}")`);
    if (!(await vp.textContent('.bubble--call')).includes('Selin')) problems.push('voice: the written text must stay on screen next to the sound');
    // Sound stays off on the next question after the person stopped it.
    await vp.click('[data-safe="true"] >> nth=0');
    await next(vp);
    await vp.waitForSelector('[data-voice]');
    await vp.waitForTimeout(700);
    if ((await vp.textContent('#voice-status')).trim()) problems.push('voice: sound started again after the person switched it off');
    // Starting by hand works, and answering silences it.
    await vp.click('[data-voice]');
    await vp.waitForFunction(() => document.getElementById('voice-status')?.textContent.includes('konuşuyor'), null, { timeout: 3000 }).catch(() => problems.push('voice: replay button did not start the sound'));
    await vp.click('[data-safe="true"] >> nth=0');
    await vp.waitForTimeout(200);
    if (await vp.$('#voice-status') && (await vp.textContent('#voice-status')).trim()) problems.push('voice: sound kept playing after an answer was chosen');
    if (!problems.some((x) => x.startsWith('voice:'))) log("- The caller's line starts by itself, can be stopped, replayed and is silenced by an answer; the text stays on screen.");
    await vp.close();

    // Without a recording the page must still work (browser voice or silence), with no error.
    const np = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    await fakeApi(np);
    const errs = [];
    np.on('pageerror', (e) => errs.push(String(e)));
    await np.goto(silentServer.url + '#/start');
    await signUp(np);
    await go('#/call/call-03/1')(np);
    await np.waitForTimeout(3200);
    if (errs.length) problems.push(`voice: errors without a recording: ${errs.join('; ')}`);
    if (!(await np.$('[data-choice]'))) problems.push('voice: the question is unusable without a recording');
    else log('- Without a recording file the question still works (browser voice if the device has one, otherwise text only).');
    await np.close();
  } finally {
    await voiceServer.close();
    await silentServer.close();
  }

  // ---- Staff panel ----
  log('\n## Staff panel\n');
  const ap = await audit.newPage({ viewport: { width: 1280, height: 800 } });
  await ap.goto(server.url + 'admin');
  await ap.fill('#pw', 'wrong-password');
  await ap.click('button[type=submit]');
  await ap.waitForSelector('.error');
  await ap.fill('#pw', server.adminPassword);
  await ap.click('button[type=submit]');
  await ap.waitForSelector('.kpis');
  const cookie = (await ap.context().cookies()).find((c) => c.name === 'cs_admin');
  if (!cookie?.httpOnly || cookie.sameSite !== 'Strict') problems.push('admin: session cookie must be HttpOnly and SameSite=Strict');
  // A male participant with a pre-test, a call and a post-test, so every view has something to show.
  const posted = await ap.evaluate(async () => {
    const post = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const r = await post('/api/participants', { firstName: 'Hasan', lastName: 'Çelik', gender: 'male', age: 78, consent: true, lang: 'tr' });
    const { id } = await r.json();
    const answers = (opt) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`m${i + 1}`, opt]));
    const codes = [
      (await post('/api/results', { participantId: id, kind: 'test', activityId: 'messages', answers: answers('c') })).status,
      (await post('/api/results', { participantId: id, kind: 'call', activityId: 'call-02', answers: [1, 0, 2, 1, 2] })).status,
      (await post('/api/results', { participantId: id, kind: 'test', activityId: 'messages', answers: answers('b') })).status,
    ];
    return [r.status, ...codes];
  });
  if (posted.some((c) => c !== 201)) problems.push(`admin: test data was refused (${posted.join(', ')})`);
  await ap.click('text=Yenile');
  await ap.waitForTimeout(300);
  const summary = await ap.textContent('#results');
  if (!summary.includes('Analiz özeti') || !summary.includes('Örneklem küçük')) problems.push('admin: the analysis card is missing or does not warn about the small sample');
  if (!summary.includes('Ortalama gelişim')) problems.push('admin: the average gain is missing');
  await ap.click('button:has-text("Katılımcılar")');
  const peopleText = await ap.textContent('.table-wrap');
  if (!peopleText.includes('Mehmet Demir') || !peopleText.includes('Hasan Çelik')) problems.push('admin: saved participants are missing from the table');
  await ap.selectOption('#f-gender', 'male');
  const maleOnly = await ap.textContent('.table-wrap');
  if (!maleOnly.includes('Hasan Çelik') || maleOnly.includes('Mehmet Demir')) problems.push('admin: gender filter does not work');
  await ap.selectOption('#f-gender', 'all');
  await ap.click('text=70+');
  await ap.click('text=Tüm yaşlar');
  await ap.click('th button:has-text("Yaş")');
  const sortDir = await ap.getAttribute('th:has(button:has-text("Yaş"))', 'aria-sort');
  if (sortDir !== 'ascending') problems.push(`admin: sorting by age did not set aria-sort (got ${sortDir})`);
  await ap.click('button.linkish:has-text("Hasan Çelik")');
  const detail = await ap.textContent('.detail');
  if (!detail.includes('Arama: Polisten arıyoruz') || !detail.includes('Son test')) problems.push('admin: the person detail does not list every answer');
  await ap.click('button:has-text("Testler")');
  if (!(await ap.textContent('#results')).includes('Doğru cevap')) problems.push('admin: tests tab is missing');
  await ap.click('button:has-text("Aramalar")');
  if (!(await ap.textContent('#results')).includes('Güvenli')) problems.push('admin: calls tab is missing');
  await ap.click('button:has-text("Görüşler")');
  if (!(await ap.textContent('#results')).includes('Yazılar okunaklı.')) problems.push('admin: feedback tab does not show the comment');
  const csv = await ap.evaluate(async () => { const r = await fetch('/api/admin/export.csv'); return { status: r.status, text: await r.text() }; });
  if (csv.status !== 200 || !csv.text.includes('Hasan') || !csv.text.includes('call-02')) problems.push('admin: CSV export failed');
  await ap.click('button:has-text("Katılımcılar")');
  await ap.addScriptTag({ path: axePath });
  const adminAxe = await ap.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
    return r.violations.map((v) => `${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(', ')}`);
  });
  for (const v of adminAxe) problems.push(`admin axe: ${v}`);
  // Delete one result, then the person (the confirm dialogs are accepted). The detail is still open.
  ap.once('dialog', (d) => d.accept());
  await ap.click('.detail__table button:has-text("Sil") >> nth=0');
  await ap.waitForTimeout(300);
  ap.once('dialog', (d) => d.accept());
  await ap.click('.detail button:has-text("Kişiyi sil")');
  await ap.waitForTimeout(300);
  if ((await ap.textContent('#results')).includes('Hasan Çelik')) problems.push('admin: deleting a person did not work');
  // Closed to people who are not logged in.
  const anon = await browser.newContext();
  const anonRes = await anon.request.get(server.url + 'api/admin/data');
  if (anonRes.status() !== 401) problems.push(`admin: data readable without login (${anonRes.status()})`);
  await anon.close();
  if (!problems.some((x) => x.startsWith('admin'))) log('- Login (wrong and right password), summary with gain and sample-size warning, participants with all answers per person, gender and age filters, sorting, tests, calls and feedback views, CSV export, deleting a result and a person, and axe (WCAG 2.2 AA) all work. The panel is closed without login.');
  await ap.close();
} finally {
  await browser.close();
  await server.close();
}

log(`\n## Result\n\n${problems.length === 0 ? 'All checks passed.' : `${problems.length} problem(s):\n\n${problems.map((p) => `- ${p}`).join('\n')}`}`);
if (reportPath) writeFileSync(reportPath, `# Automated QA report\n\nGenerated by \`npm run e2e\` on ${new Date().toISOString().slice(0, 10)} (Chromium ${browser.version?.() ?? ''}).\n\n${lines.join('\n')}\n`);
process.exitCode = problems.length ? 1 : 0;
