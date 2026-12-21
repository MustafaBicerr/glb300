# Status

Last updated: 2026-12-21 — **M9: live at https://cybersafe.mbicer.com.tr** (Contabo server, Docker behind the server's nginx, Let's Encrypt). Caller voice recordings added. Code merged into `main`.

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

- M4 — Accessibility and QA pass. `npm run e2e` (script `scripts/e2e.mjs`) checks 18 screen states in Turkish and English at 1024×768, 768×1024, 1440×900 and 200% zoom: axe-core (WCAG 2.2 A/AA + best practice + AAA contrast), no horizontal scrolling, all text ≥ 20 px, all headings ≥ 28 px, all buttons ≥ 48×48 px and at least 8 px apart. It also completes both modules and a test form with the keyboard only (focus ring checked on every control reached), checks the "Take a break" round trip and the language button, and confirms no cookies, no browser storage and no requests to other sites. Result: **all checks passed**. Report: `docs/status/m4/qa-report.md`. 200% zoom screenshots: `docs/status/m4/` (I looked at them).
- M4 — `public/_headers` for Cloudflare Pages: strict Content-Security-Policy (own files only), no referrer, no framing, device features off, noindex. README rewritten: run, edit content, deploy.

- M6 — Participant details and database. Test forms A and B first show a details screen (first name, surname, gender, age, consent box with error summary). When the form is finished the result is sent once to `POST /api/submissions` and stored in SQLite; the done screen shows saving / saved / failed with a retry button. Screenshots: `docs/status/m6/`.
- M7 — Staff panel at `/admin` (password from `ADMIN_PASSWORD`): list by name/gender/age, sortable and filterable (gender, age range, 65–69 / 70+ quick filters, pre/post, name search), KPIs, an "Otomatik analiz özeti" card (rule-based statistics, minimum 5 people per group, always with caveats), records tab, delete, CSV export. Scores need PSY's key in `data/answer-keys.json`; until then an example key and a red banner are used. Checked: 12 server tests, 38 other tests, e2e incl. login, filters, sorting, delete, CSV, axe WCAG 2.2 AA on the panel.
- M8 — Caller voice: autoplay when a question opens, Listen/Stop button, text always visible, recording files `public/audio/call-01/<node>.<lang>.mp3` else the browser Turkish voice else text only. **No Ceyda recordings are in the repo yet** (voice source/licence not confirmed). Caller renamed "Selin".
- M9 — **Deployed.** `https://cybersafe.mbicer.com.tr`, DNS only A record on Cloudflare (5.183.34.239), Docker app on `127.0.0.1:3002` behind the server's existing nginx, certbot certificate (valid to 21 Mar 2027, renewal reloads nginx), daily SQLite backup 03:30 (14 days, tried once), restart policy checked with `docker compose down/up`, Docker log limits. Details: `docs/deploy.md`. The server work was done through the user's server session with their approval; the panel password was generated on the server and is only in `deploy/.env`.
- M9 checks I ran from outside (2026-12-21): HTTPS 200; `http://` → 301 to `https://`; CSP, `Referrer-Policy: no-referrer`, `X-Content-Type-Options`, `X-Frame-Options: DENY` + `frame-ancestors 'none'`, `Permissions-Policy`; `/` and `/admin` 200; `/api/admin/submissions` 401 without login; MP3 200 `audio/mpeg` and `Range` → 206; DNS 1.1.1.1, 8.8.8.8 and 9.9.9.9 all give 5.183.34.239; `curl --resolve` to the IP works. Browser run (`scripts/live-check.mjs`, Chromium): Turkish home, two SMS messages, call module (voice button visible, recording plays, text on screen), form A with a fictional person ("Deneme Katılımcı", female, 70) → "saved", no CSP errors, no requests to other sites, wrong panel password refused. Screenshots `docs/status/m9/` (I looked at them). The real certificate chain cannot be seen from the build environment (its proxy re-signs TLS); the server session checked it.
- M9 — **Pending (waiting for the user's approval in the server session):** delete the one fictional test record ("Deneme Katılımcı", id 1; the server session counted 1 record in total, no real ones) and update the server to `ceef4fe` (logout fix) with `deploy/update.sh`. Logged-in panel checks so far were done by the server session over the API (right password 200, wrong 401, record listed); the full panel UI flow with the real password was checked locally by `npm run e2e` and `scripts/live-check.mjs`, not yet on the live site.
- M9 — **Not provable from here:** whether Turkish networks block the server's IP. Needs tries on real networks (see Next).
- M9 — Security fix found during the live check: logout now ends the panel session on the server (`revoked_sessions`), test added.
- M8 voice — **Recordings added** (`public/audio/call-01/n1…n5.tr.mp3`), VoxCPM2 (Apache-2.0) designed voice, not a real person. Whisper check of the final files: worst CER 0.009, 5.0–9.1 s, peaks −0.7 to −2.1 dBFS, 49–91 KB. Plays on the live site. **Nobody has listened to them yet**: the user must approve them by ear. English has no recordings (browser voice or text). `docs/audio.md`.
- Full QA run after M8: `docs/status/m4/qa-report.md` says "All checks passed" (screens, keyboard, privacy of the learning modules, voice, staff panel).

## Acceptance criteria (spec section 7)

| Criterion | State |
|---|---|
| Module A end to end, 10 messages, per-message feedback | Done, checked by e2e |
| Module B end to end, 5 decision points, feedback | Done, checked by e2e |
| Welcome, chooser, progress, end summary, back/stop on every screen | Done |
| All scenario and feedback text from `content/` | Done |
| No requests with user data, no identifying storage, no trackers or external fonts | Done for the learning modules (e2e). The test forms now send details to our own server by decision of 2026-12-21; no third parties |
| No real URLs, phone numbers or institution names | Done, checked by `npm test` (names are "Örnek …"; PSY to confirm) |
| Text sizes, contrast, button sizes and spacing | Done, checked by `npm test` and e2e |
| Keyboard-operable with visible focus | Done, checked by e2e |
| Usable at 200% zoom | Done, checked by e2e and screenshots |
| Colour never the only cue | Done (icons + text labels on all verdicts and selections) |
| Screenshots at 1024×768, 768×1024 and desktop for every screen | Done: `docs/status/m1`–`m3` |
| Works in current Chrome, Safari and Edge | **Partly**: tested in Chromium only (the Chrome/Edge engine). Safari not tested (no WebKit in this environment); EEE should check on an iPad or Mac. |
| Deployed at a stable URL | Done: https://cybersafe.mbicer.com.tr (M9). Still to test from several Turkish networks |
| README: run, edit content, deploy | Done |

- M5 — Deployed to Cloudflare Pages, project `cybersafe-seniors`, uploaded with Wrangler from the build of this branch. I checked the live site: it loads, the SMS and call feedback work in a real browser, the security headers are served, there are no console or CSP errors and no requests to other sites. Screenshot: `docs/status/m5/`.

## Next
- **User:** open https://cybersafe.mbicer.com.tr on own mobile data, 2–3 different Wi-Fi networks and a friend's phone that could not open the old address; note operator and error message if it fails.
- **User:** read the panel password on the server (`grep ADMIN_PASSWORD /opt/cybersafe-seniors/deploy/.env`), keep it safe; change it if it was shown anywhere.
- **User:** listen to the five recordings and approve them (or ask for a re-take).
- PSY: real forms A and B and the answer key → `data/answer-keys.json` on the server (until then the panel shows a red "example key" banner and scores are not real). Review all texts and the consent wording.
- PSY and the instructor: consent text / KVKK approval for collecting names (open item 3 in `docs/decisions.md`).
- EEE: try Safari on an iPad or Mac (the server now answers byte ranges, which Safari needs for audio).
- Team: decide whether the repo stays public.

## For PSY review
- All SMS texts are drafts. Points to check: the relative messages address the user as "Anne" (Mum); the feedback is one or two sentences plus a list of two or three warning signs plus one safe-action sentence, which is a little longer than the "two to three sentences" rule; the trustworthy examples say "looks trustworthy" rather than "is safe".

- The phone-call draft: caller name "Selin" (changed from "Murat" because the caller is voiced by a female voice), tone of the risky-choice feedback, and the decision to keep going after a safe "hang up" choice so all five points are seen.
- The test forms are placeholders. PSY's forms A and B need to replace them (same JSON shape, no answer key).

## Open questions
- Real test questions from PSY, and whether they may sit in this public repo. See `docs/decisions.md`.

## Live URL
- **https://cybersafe.mbicer.com.tr** (panel: `/admin`). Live since 2026-12-21.
- Old: https://cybersafe-seniors.pages.dev/ (blocked on some networks, static only, cannot save test results; do not use).
