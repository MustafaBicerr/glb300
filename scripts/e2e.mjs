// Accessibility and QA checks on the built site (spec section 7).
// Usage: npm run build && npm run e2e [-- report.md]
//
// For every screen, in Turkish and English, at 1024×768, 768×1024, 1440×900
// and at 200% zoom (a 512×384 CSS viewport), it checks:
//   - axe-core (WCAG 2.0/2.1/2.2 A and AA rules, plus AAA contrast)
//   - no horizontal scrolling (content reflows)
//   - every visible text ≥ 20 px, every heading ≥ 28 px
//   - every button ≥ 48×48 px and buttons do not touch each other
// Then it runs both modules and a test form with the keyboard only, and
// checks that no request leaves the site and nothing is stored.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startPreview } from './serve.mjs';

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
const next = (p) => p.click('nav .btn:last-child');
const choose = (safe) => (p) => p.click(`[data-safe="${safe}"] >> nth=0`);

// Screen states to audit. Each is reached from a fresh page load.
const screens = [
  { name: 'welcome', path: '' },
  { name: 'modules', path: '#/modules' },
  { name: 'stop', path: '#/stop?from=%2Fmodules' },
  { name: 'sms intro', path: '#/sms' },
  { name: 'sms message', path: '#/sms/1' },
  { name: 'sms feedback (suspicious)', path: '#/sms/1', go: [answer('suspicious')] },
  { name: 'sms feedback (wrong answer)', path: '#/sms/1', go: [answer('legit')] },
  {
    name: 'sms done',
    path: '#/sms/1',
    go: [async (p) => { for (let i = 0; i < 10; i++) { await answer('suspicious')(p); await next(p); } }],
  },
  { name: 'call intro', path: '#/call' },
  { name: 'call decision', path: '#/call/1' },
  { name: 'call feedback (risky)', path: '#/call/1', go: [choose(false)] },
  { name: 'call feedback (safe)', path: '#/call/1', go: [choose(true)] },
  {
    name: 'call done',
    path: '#/call/1',
    go: [async (p) => { for (let i = 0; i < 5; i++) { await choose(true)(p); await next(p); } }],
  },
  { name: 'test chooser', path: '#/test' },
  { name: 'test question', path: '#/test/form-a/1' },
  { name: 'test question (selected)', path: '#/test/form-a/1', go: [(p) => p.click('[data-option="a"]')] },
  {
    name: 'test done',
    path: '#/test/form-b/1',
    go: [async (p) => { for (let i = 0; i < 10; i++) { await p.click('[data-option="a"]'); await next(p); } }],
  },
  { name: 'not found', path: '#/nowhere' },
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

const server = await startPreview(4174);
const browser = await chromium.launch();
const external = [];

try {
  log('## Screen checks\n');
  for (const lang of process.env.SKIP_SCREENS ? [] : ['tr', 'en']) {
    for (const size of sizes) {
      const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
      page.on('request', (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith('data:')) external.push(r.url()); });
      let issues = 0;
      for (const s of screens) {
        await page.goto('about:blank'); // fresh page: state lives in memory only
        await page.goto(server.url + s.path);
        if (lang === 'en') await page.click('[data-lang-toggle]');
        for (const step of s.go ?? []) await step(page);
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
  page.on('request', (r) => { if (!r.url().startsWith(server.url) && !r.url().startsWith('data:')) external.push(r.url()); });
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
  try {
    await tabTo(has('Başla'), 'Başla');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    await tabTo(has('SMS bölümüne başla'), 'SMS bölümüne başla');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    await tabTo(has('İlk mesajı göster'), 'İlk mesajı göster');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    for (let i = 0; i < 10; i++) {
      await tabTo((t) => t === 'Şüpheli', 'Şüpheli');
      await page.keyboard.press(' ');
      await page.waitForTimeout(100);
      const focusedFeedback = await page.evaluate(() => document.activeElement?.id === 'feedback-title');
      if (!focusedFeedback) problems.push(`keyboard: focus did not move to the feedback after answering SMS ${i + 1}`);
      await tabTo((t) => t.includes('Sonraki mesaj') || t.includes('Bölümü bitir'), 'next');
      await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    }
    if (!(await page.textContent('h1')).includes('tamamladınız')) problems.push('keyboard: SMS module did not reach its end screen');
    else log('- SMS module completed with the keyboard (Tab, Space, Enter).');

    await tabTo(has('Bölümlere dön'), 'Bölümlere dön');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    await tabTo(has('Arama bölümüne başla'), 'Arama bölümüne başla');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    await tabTo(has('Görüşmeyi başlat'), 'Görüşmeyi başlat');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    for (let i = 0; i < 5; i++) {
      // Tab until a choice button is focused.
      for (let j = 0; j < 10 && !(await page.evaluate(() => document.activeElement?.hasAttribute('data-choice'))); j++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter'); await page.waitForTimeout(80);
      await tabTo((t) => t.includes('Görüşmeye devam et') || t.includes('Görüşmeyi bitir'), 'continue');
      await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    }
    if (!(await page.textContent('h1')).includes('tamamladınız')) problems.push('keyboard: call module did not reach its end screen');
    else log('- Phone-call module completed with the keyboard.');

    await tabTo(has('Ara ver'), 'Ara ver');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    await tabTo(has('Kaldığım yerden devam et'), 'resume');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    if (!(await page.textContent('h1')).includes('tamamladınız')) problems.push('keyboard: "Take a break" did not return to the same screen');
    else log('- "Take a break" and "Continue where I left off" return to the same screen.');

    await page.goto(server.url + '#/test');
    await tabTo(has('Form A'), 'Form A');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 15 && !(await page.evaluate(() => document.activeElement?.hasAttribute('data-option'))); j++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter'); await page.waitForTimeout(80);
      await tabTo((t) => t.includes('İleri') || t.includes('Testi bitir'), 'next');
      await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    }
    if (!(await page.textContent('h1')).includes('Test bitti')) problems.push('keyboard: test form did not reach its end screen');
    else log('- Test form A completed with the keyboard.');

    // Language switch keeps the place and focus.
    await page.goto(server.url + '#/sms/1');
    await tabTo(has('English'), 'English');
    await page.keyboard.press('Enter'); await page.waitForTimeout(80);
    const lang = await page.evaluate(() => document.documentElement.lang);
    const kept = await page.evaluate(() => document.activeElement?.hasAttribute('data-lang-toggle'));
    if (lang !== 'en' || !kept) problems.push('keyboard: language switch did not keep focus or did not set lang="en"');
    else log('- Language button switches to English, sets lang="en" and keeps focus.');
  } catch (e) {
    problems.push(String(e.message ?? e));
  }

  // Privacy: nothing stored.
  const stored = await page.evaluate(() => ({ cookies: document.cookie, local: localStorage.length, session: sessionStorage.length }));
  const cookies = await page.context().cookies();
  log('\n## Privacy\n');
  if (stored.cookies || cookies.length || stored.local || stored.session) problems.push(`privacy: something was stored ${JSON.stringify(stored)}`);
  else log('- No cookies, localStorage or sessionStorage after a full run.');
  if (external.length) problems.push(`privacy: requests to other sites: ${[...new Set(external)].join(', ')}`);
  else log('- No request left the site during all runs (no fonts, analytics or trackers).');
  await page.close();
} finally {
  await browser.close();
  await server.close();
}

log(`\n## Result\n\n${problems.length === 0 ? 'All checks passed.' : `${problems.length} problem(s):\n\n${problems.map((p) => `- ${p}`).join('\n')}`}`);
if (reportPath) writeFileSync(reportPath, `# Automated QA report\n\nGenerated by \`npm run e2e\` on ${new Date().toISOString().slice(0, 10)} (Chromium ${browser.version?.() ?? ''}).\n\n${lines.join('\n')}\n`);
process.exitCode = problems.length ? 1 : 0;
