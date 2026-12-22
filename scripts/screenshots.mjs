// Takes screenshots of every screen at the three target sizes and a phone size.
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
  { name: 'phone', width: 390, height: 844 },
];

// Each step: a name and an async action that brings the page into that state.
const { steps } = await import('./steps.mjs');

// The staff panel, filled with obviously fictional demo participants (made up here,
// scored against the test-only key where every right answer is "a"; never in production).
async function adminShots(browser, server) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.goto(server.url + 'admin');
  await page.fill('#pw', server.adminPassword);
  await page.click('button[type=submit]');
  await page.waitForSelector('.kpis');
  await page.evaluate(async () => {
    let s = 99;
    const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    const post = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
    const forms = { messages: 'm', calls: 't', codes: 'k', money: 'p' };
    const comments = ['Yazılar büyük ve okunaklı.', 'Telefon sesi çok gerçekçiydi.', 'Bazı sorular uzundu.'];
    for (let i = 0; i < 14; i++) {
      const gender = i % 2 ? 'female' : 'male';
      const age = 65 + Math.floor(rnd() * 18);
      const { id } = await post('/api/participants', { firstName: `Deneme${String.fromCharCode(65 + i)}`, lastName: i % 2 ? 'Kadın' : 'Erkek', gender, age, consent: true, lang: 'tr' });
      const test = async (skill) => {
        for (const [formId, pre] of Object.entries(forms)) {
          const answers = Object.fromEntries(Array.from({ length: 10 }, (_, q) => [`${pre}${q + 1}`, rnd() < skill ? 'a' : rnd() < 0.5 ? 'b' : 'c']));
          await post('/api/results', { participantId: id, kind: 'test', activityId: formId, answers });
        }
      };
      const base = 0.5 - (age >= 75 ? 0.08 : 0) - (gender === 'male' ? 0.04 : 0);
      await test(base);
      await post('/api/results', { participantId: id, kind: 'sms', activityId: 'sms', answers: Array.from({ length: 10 }, () => rnd() < 0.7) });
      await post('/api/results', { participantId: id, kind: 'call', activityId: 'call-02', answers: [1, rnd() < 0.6 ? 0 : 1, 2, rnd() < 0.7 ? 1 : 0, 2] });
      await post('/api/results', { participantId: id, kind: 'call', activityId: 'call-05', answers: [rnd() < 0.5 ? 1 : 0, 0, 2, 0, 1] });
      await test(base + 0.25);
      if (i % 3 === 0) await post('/api/results', { participantId: id, kind: 'feedback', activityId: 'feedback', answers: { clarity: 'yes', navigation: rnd() < 0.7 ? 'yes' : 'partly', readability: 'yes', audio: rnd() < 0.8 ? 'yes' : 'partly', comment: comments[i % 3] } });
    }
  });
  await page.click('text=Yenile');
  await page.waitForTimeout(400);
  const shot = async (name) => { await page.waitForTimeout(150); await page.screenshot({ path: `${outDir}/${name}--desktop.png`, fullPage: true }); };
  await shot('70-admin-summary');
  await page.click('button:has-text("Katılımcılar")');
  await page.click('button.linkish >> nth=0');
  await shot('71-admin-participants');
  await page.click('button:has-text("Testler")');
  await shot('72-admin-tests');
  await page.click('button:has-text("Aramalar")');
  await shot('73-admin-calls');
  await page.click('button:has-text("Görüşler")');
  await shot('74-admin-feedback');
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
