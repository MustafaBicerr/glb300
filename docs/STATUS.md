# Status

Last updated: 2026-12-10 — M1 done (project skeleton). The modules are not built yet.

## Done
- M1 — Project skeleton (Vite + TypeScript, no framework), design tokens from the accessibility rules (`src/styles/tokens.css`), content loader with validation (`src/content.ts`, `src/validate.ts`), Turkish/English interface strings (`content/ui.tr.json`, `content/ui.en.json`) with a language button on every screen, hash router, in-memory state.
- Screens that exist: welcome, module chooser (cards appear once module content exists), "Take a break", page-not-found, content-error.
- Checks that run (`npm test`): colour-token contrast (body text ≥ 7:1, UI borders ≥ 3:1) and content validation. Both pass.
- Screenshots: `docs/status/m1/` (1024×768, 768×1024, 1440×900). I looked at them: layout, text sizes and footer are as intended.

## Next
- M2 — SMS module with draft content (10 messages: 6 suspicious, 4 legitimate).
- M3 — Phone-call module (5 decision points) and the embedded pre/post-test (placeholder questions).
- M4 — Accessibility and QA pass (axe-core, keyboard, 200% zoom, three screen sizes).
- M5 — Deploy to Cloudflare Pages.

## Open questions
- Domain or subdomain for the live site (asked at M5).
- Real test questions from PSY, and whether they may sit in this public repo. See `docs/decisions.md`.

## Live URL
- Not deployed yet.
