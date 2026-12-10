// Takes screenshots of every screen at the three target sizes.
// Usage: npm run build && npm run screenshots [-- outDir]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startPreview } from './serve.mjs';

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

const server = await startPreview();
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
  console.log(`Screenshots written to ${outDir}`);
} finally {
  await browser.close();
  await server.close();
}
