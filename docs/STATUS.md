# Status

Last updated: 2026-12-10 — M2 done (SMS module). Phone-call module not built yet.

## Done
- M1 — Project skeleton (Vite + TypeScript, no framework), design tokens from the accessibility rules (`src/styles/tokens.css`), content loader with validation (`src/content.ts`, `src/validate.ts`), Turkish/English interface strings (`content/ui.tr.json`, `content/ui.en.json`) with a language button on every screen, hash router, in-memory state.
- Screens that exist: welcome, module chooser (cards appear once module content exists), "Take a break", page-not-found, content-error.
- Checks that run (`npm test`): colour-token contrast (body text ≥ 7:1, UI borders ≥ 3:1) and content validation. Both pass.
- Screenshots: `docs/status/m1/` (1024×768, 768×1024, 1440×900). I looked at them: layout, text sizes and footer are as intended.
- M2 — SMS module: intro screen, 10 messages in a phone-style card, "Trustworthy" / "Suspicious" buttons (icon + text), immediate feedback (correct/not, the real verdict as an icon + label + colour badge, warning signs, what to do), Back/Next, "Message n of 10" with a progress bar, end summary with recap points and no score. Answers are locked once given; Back shows earlier feedback again.
- Draft content: `content/sms.json`, 6 suspicious (bank alert, parcel fee, code request, relative on a new number, prize, fine) and 4 trustworthy (hospital reminder, bank purchase notice, family message from a saved contact, delivery notice), Turkish and English, all `"status": "draft"`.
- Tests added: 10 items, 6/4 split, all six suspicious types present.
- Screenshots: `docs/status/m2/`. I looked at the message, correct/incorrect feedback and end screens at all three sizes.

## Next
- M3 — Phone-call module (5 decision points) and the embedded pre/post-test (placeholder questions).
- M4 — Accessibility and QA pass (axe-core, keyboard, 200% zoom, three screen sizes).
- M5 — Deploy to Cloudflare Pages.

## For PSY review
- All SMS texts are drafts. Points to check: the relative messages address the user as "Anne" (Mum); the feedback is one or two sentences plus a list of two or three warning signs plus one safe-action sentence, which is a little longer than the "two to three sentences" rule; the trustworthy examples say "looks trustworthy" rather than "is safe".

## Open questions
- Domain or subdomain for the live site (asked at M5).
- Real test questions from PSY, and whether they may sit in this public repo. See `docs/decisions.md`.

## Live URL
- Not deployed yet.
