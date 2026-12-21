// Takes screenshots of every screen at the three target sizes.
// Usage: npm run build && npm run screenshots [-- outDir]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startServer } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const outDir = process.argv[2] ?? 'docs/status/latest';
mkdirSync(outDir, { recursive: true });

const sizes = [
  { name: 'tablet-landscape', width: 1024, height: 768 },
  { name: 'tablet-portrait', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

// Each step: a name and an async action that brings the page into that state.
const { steps } = await import('./steps.mjs');

// The staff panel, filled with obviously fictional demo participants (made up here, never in production).
async function adminShots(browser, server) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const key = {
    'form-a': { a1: 'b', a2: 'a', a3: 'b', a4: 'b', a5: 'a', a6: 'a', a7: 'b', a8: 'a', a9: 'b', a10: 'b' },
    'form-b': { b1: 'a', b2: 'b', b3: 'a', b4: 'a', b5: 'b', b6: 'b', b7: 'a', b8: 'b', b9: 'a', b10: 'b' },
  };
  const people = Array.from({ length: 14 }, (_, i) => ({
    first: `Deneme${String.fromCharCode(65 + i)}`,
    last: i % 2 ? 'Kadın' : 'Erkek', // fictional, letters only (names with digits are rejected)
    gender: i % 2 ? 'female' : 'male',
    age: 65 + Math.floor(rnd() * 18),
  }));
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto(server.url + 'admin');
  await page.fill('#pw', server.adminPassword);
  await page.click('button[type=submit]');
  await page.waitForSelector('.kpis');
  await page.evaluate(async ({ people, key, r }) => {
    let s = r;
    const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (const p of people) {
      for (const formId of ['form-a', 'form-b']) {
        const skill = (formId === 'form-a' ? 0.52 : 0.72) - (p.age >= 75 ? 0.08 : 0) - (p.gender === 'male' ? 0.05 : 0);
        const answers = Object.fromEntries(Object.entries(key[formId]).map(([q, ok]) => [q, rnd() < skill ? ok : ok === 'a' ? 'b' : 'a']));
        await fetch('/api/submissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ formId, firstName: p.first, lastName: p.last, gender: p.gender, age: p.age, consent: true, answers }) });
      }
    }
  }, { people, key, r: 99 });
  await page.click('text=Yenile');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${outDir}/50-admin-people--desktop.png`, fullPage: true });
  await page.click('text=70+');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${outDir}/51-admin-filtered-70plus--desktop.png`, fullPage: true });
  await page.close();
}

const server = await startServer(4173);
const browser = await chromium.launch();
try {
  for (const size of sizes) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
    for (const step of steps) {
      await step.run(page, server.url);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${outDir}/${step.name}--${size.name}.png`, fullPage: true });
    }
    await page.close();
  }
  await adminShots(browser, server);
  console.log(`Screenshots written to ${outDir}`);
} finally {
  await browser.close();
  await server.close();
}
