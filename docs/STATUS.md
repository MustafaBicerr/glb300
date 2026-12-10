# Status

Last updated: 2026-12-10 — M3 done (phone-call module and embedded test). Accessibility/QA pass (M4) and deploy (M5) not done yet.

## Done
- M1 — Project skeleton (Vite + TypeScript, no framework), design tokens from the accessibility rules (`src/styles/tokens.css`), content loader with validation (`src/content.ts`, `src/validate.ts`), Turkish/English interface strings (`content/ui.tr.json`, `content/ui.en.json`) with a language button on every screen, hash router, in-memory state.
- Screens that exist: welcome, module chooser (cards appear once module content exists), "Take a break", page-not-found, content-error.
- Checks that run (`npm test`): colour-token contrast (body text ≥ 7:1, UI borders ≥ 3:1) and content validation. Both pass.
- Screenshots: `docs/status/m1/` (1024×768, 768×1024, 1440×900). I looked at them: layout, text sizes and footer are as intended.
- M2 — SMS module: intro screen, 10 messages in a phone-style card, "Trustworthy" / "Suspicious" buttons (icon + text), immediate feedback (correct/not, the real verdict as an icon + label + colour badge, warning signs, what to do), Back/Next, "Message n of 10" with a progress bar, end summary with recap points and no score. Answers are locked once given; Back shows earlier feedback again.
- Draft content: `content/sms.json`, 6 suspicious (bank alert, parcel fee, code request, relative on a new number, prize, fine) and 4 trustworthy (hospital reminder, bank purchase notice, family message from a saved contact, delivery notice), Turkish and English, all `"status": "draft"`.
- Tests added: 10 items, 6/4 split, all six suspicious types present.
- Screenshots: `docs/status/m2/`. I looked at the message, correct/incorrect feedback and end screens at all three sizes.
- M3 — Phone-call module: intro, five decision points in a phone-call card ("Incoming call", masked number, what the caller says), 2–3 answer buttons, feedback (safe/risky badge with icon, explanation, the safer answer when the choice was risky), "Decision n of 5", end screen with the call summary and recap points, no score.
- M3 — Embedded pre/post-test (team decision): chooser for Form A / Form B, one question per screen, "Question n of 10", selected option shown by fill, letter and check icon. No name asked, no answer key, nothing scored, stored or sent. The end screen lists the answers (1 – B, …) for the facilitator to copy, then "Clear answers and go to the home page".
- Draft content: `content/call.json` (bank "security team" caller: panic, code request, "safe account", secrecy, password; all `draft`); `content/tests/form-a.json`, `form-b.json` are **placeholder** questions, not PSY's forms.
- Tests added: every call path has exactly five decision points; the safe answer is not always in the same position; two forms with 10 questions each; no answer key in test files.
- Screenshots: `docs/status/m3/`. I looked at the call decision, risky feedback and test screens at tablet sizes.

## Next
- M4 — Accessibility and QA pass (axe-core, keyboard, 200% zoom, three screen sizes).
- M5 — Deploy to Cloudflare Pages.

## For PSY review
- All SMS texts are drafts. Points to check: the relative messages address the user as "Anne" (Mum); the feedback is one or two sentences plus a list of two or three warning signs plus one safe-action sentence, which is a little longer than the "two to three sentences" rule; the trustworthy examples say "looks trustworthy" rather than "is safe".

- The phone-call draft: caller name "Murat", tone of the risky-choice feedback, and the decision to keep going after a safe "hang up" choice so all five points are seen.
- The test forms are placeholders. PSY's forms A and B need to replace them (same JSON shape, no answer key).

## Open questions
- Domain or subdomain for the live site (asked at M5).
- Real test questions from PSY, and whether they may sit in this public repo. See `docs/decisions.md`.

## Live URL
- Not deployed yet.
