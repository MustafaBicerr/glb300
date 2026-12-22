# Status

Last updated: 2026-12-22 — **M10: sign-up, every answer saved, four topic test forms, five phone calls with voice, feedback form, new panel and a redesign.** Content is final (PSY accepted it). Live site: https://cybersafe.mbicer.com.tr (M10 deploy: see the M10 entry below).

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

- M10 — **Sign-up and saving everything.** After the home page every participant signs up once (first name, surname, gender, age, consent with a "What is stored?" list). Every finished activity is saved on our server: each test form, the SMS round (10 verdicts), each phone call (the option chosen at each decision) and the feedback form. The end screens show saving / saved / try again.
- M10 — **Four topic test forms of 10 questions** (`content/tests/01-messages.json` … `04-money.json`): Mesajlar ve Bağlantılar, Telefon Aramaları, Şifre, Kod ve Kart Bilgileri, Para İstekleri ve Ödüller. They contain the 20 questions of the old forms A and B plus 20 new ones. Before the practice they count as the pre-test, after it as the post-test (decided by the server). The answer key is on the server only (`data/answer-keys.json`), never in git; tests use a test-only key.
- M10 — **Five phone calls** (`content/calls/call-01…05.json`): bank (existing), fake police and gold handover, hospital and an accident, a prize, the phone line being cut. Five decisions each, the safe option in different places, final text. Voice: see "M10 voice" below.
- M10 — **Feedback form** (proposal section VII): four optional questions with face buttons (clear? easy to find your way? text big enough? voice understandable?) and a comment.
- M10 — **New panel** at `/admin`: summary with gain against the +2 target and the rule-based analysis, per-form pre/post table, participants with every answer per person (delete a result or a person), per-question wrong-answer share before/after with the right option, per-decision choices for every call, feedback bars and comments, filters, CSV (one row per result).
- M10 — **Redesign** (fewer words, more visuals, calm motion, phone-friendly): phone-shaped SMS and call screens, a "Şüpheli"/"Güvenilir" stamp on answered messages, an incoming-call screen with an answer button and rings and a level meter while the caller speaks, a four-step path as the main menu, Atkinson Hyperlegible Next typeface (bundled, OFL). Motion is off when the device asks for reduced motion. Checked at 390×844 (phone) as well as the tablet and desktop sizes. Screenshots: `docs/status/m10/` (I looked at them).
- M10 checks I ran (2026-12-22): `npm test` 68 passed (contrast, content, panel analysis); `tests/server.test.mjs` passed (sign-up, results, phase rule, scoring with the test-only key, delete, logout); `tsc` and the build pass; `npm run e2e` **all checks passed** (`docs/status/m10/qa-report.md`): 24 screen states × TR/EN × 1024×768, 768×1024, 1440×900 and 200 % zoom with axe WCAG 2.2 + AAA contrast, text and target sizes; keyboard-only run through sign-up, a pre-test, SMS, a call, break/resume, the switch to post-test, feedback and the language button; no browser storage and no requests to other sites; voice with and without a recording; panel login, tabs, filters, sorting, detail, CSV, delete, axe. `scripts/live-check.mjs` was rewritten for the new flow and passed against a local server (except the prize-call files that were still being recorded at that moment).
- M10 voice — **20 new recordings** (calls 02–05, `public/audio/call-0N/n1…n5.tr.mp3`). Female voice for the hospital and phone-line callers (same as call-01), a new designed **male** voice for the police and prize callers. Whisper CER of every final file ≤ 0.009 (table in `docs/audio.md`). **Nobody has listened to them yet**: the user must approve them by ear.
- M10 deploy (2026-12-22) — **Live.** The server session installed `99e8f5b` with `deploy/update.sh` (backup taken first), then put the answer key in `data/answer-keys.json` (sent encrypted with a one-time RSA key, sha256 checked, never in chat or git; temporary keys shredded). Its checks: container healthy, site 200, `/api/admin/data` 401 without login, `call-02` MP3 Range 206, no `[keys]` warning, panel `keyKind: configured`.
- M10 live check from outside (`scripts/live-check.mjs`, Chromium, 2026-12-22): home, sign-up, pre-test "Mesajlar ve Bağlantılar" saved, SMS stamp and feedback, call-02 answered with voice, five choices saved, feedback form saved, no CSP errors, no requests to other sites, wrong panel password refused, panel data 401 without login; all 25 MP3s answer Range with 206 `audio/mpeg`. One check failed only because the script measured before the MP3 request finished (a probe confirmed `call-01` and `call-02` load with 206); the script now waits. The fictional participant "Deneme Katılımcı" is deleted by the server session. Screenshots: `docs/status/m10-live/`.
- M10 fix after deploy: the panel now scores tests from the stored answers with the current key, so a test saved before the key was installed is scored too (one real participant signed up in that window). Test added.

## Acceptance criteria (spec section 7)

| Criterion | State |
|---|---|
| Module A end to end, 10 messages, per-message feedback | Done, checked by e2e |
| Module B end to end, 5 decision points, feedback | Done for five calls, checked by e2e |
| Welcome, chooser, progress, end summary, back/stop on every screen | Done |
| All scenario and feedback text from `content/` | Done |
| No requests with user data, no identifying storage, no trackers or external fonts | Changed by user decision (2026-12-21/22): sign-up and all answers go to our own server only; no third parties, no browser storage, fonts bundled (e2e) |
| No real URLs, phone numbers or institution names | Done, checked by `npm test` (names are "Örnek …"; PSY to confirm) |
| Text sizes, contrast, button sizes and spacing | Done, checked by `npm test` and e2e |
| Keyboard-operable with visible focus | Done, checked by e2e |
| Usable at 200% zoom | Done, checked by e2e and screenshots |
| Colour never the only cue | Done (icons + text labels on all verdicts and selections) |
| Screenshots at 1024×768, 768×1024 and desktop for every screen | Done: `docs/status/m10` (plus 390×844 phone) |
| Works in current Chrome, Safari and Edge | **Partly**: tested in Chromium only (the Chrome/Edge engine). Safari not tested (no WebKit in this environment); EEE should check on an iPad or Mac. |
| Deployed at a stable URL | Done: https://cybersafe.mbicer.com.tr (M9). Still to test from several Turkish networks |
| README: run, edit content, deploy | Done |

- M5 — Deployed to Cloudflare Pages, project `cybersafe-seniors`, uploaded with Wrangler from the build of this branch. I checked the live site: it loads, the SMS and call feedback work in a real browser, the security headers are served, there are no console or CSP errors and no requests to other sites. Screenshot: `docs/status/m5/`.

## Next
- **Deploy M10** (needs a rebuild: the image now also contains `content/`) and put the answer key on the server as `data/answer-keys.json`. See the M10 entries.
- **User:** listen to the 20 new recordings (calls 02–05) and approve them or ask for a re-take.
- **User:** open https://cybersafe.mbicer.com.tr on own mobile data and 2–3 different Wi-Fi networks; note operator and error if it fails.
- Instructor: confirm the consent text and retention period (open item 3 in `docs/decisions.md`).
- EEE: try Safari on an iPad or Mac.
- Team: decide whether the repo stays public.

## Open questions
- Consent text and retention period (instructor). Whether the repo stays public (team). See `docs/decisions.md`.

## Live URL
- **https://cybersafe.mbicer.com.tr** (panel: `/admin`). Live since 2026-12-21.
- Old: https://cybersafe-seniors.pages.dev/ (blocked on some networks, static only, cannot save test results; do not use).
