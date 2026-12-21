# Decisions

## Decided

- Product is a web tool (static web app), not a mobile app. Basis: proposal section VI ("web-based educational prototype accessible through a computer or tablet browser").
- ~~No personal data is collected.~~ **Changed for the two test forms only on 2026-12-21 (user request); see "Differences" and the log.** The SMS and phone-call modules still collect nothing.
- Accessibility rules as listed in `CLAUDE.md` (Week 2 report).
- Scenario text is owned by PSY and lives in `content/`.
- **Language** (user, 2026-12-10): Turkish by default, English fully available through a language button on every screen. Draft scenario text is written in both languages and marked `"status": "draft"` for PSY review.
- **Pre/post-test** (user, 2026-12-10): embedded in the product and anonymous. How this is done without collecting data is in the log entry of the same date below.
- ~~Hosting: Cloudflare Pages~~ (user, 2026-12-10). **Replaced 2026-12-21** by a Node server on the Contabo server, see log.
- **Domain** (user, 2026-12-21): a subdomain of `mbicer.com.tr` (planned `cybersafe.mbicer.com.tr`) because `pages.dev` does not open on some Turkish networks.
- **Deploy method** (2026-12-21): Docker Compose (app + Caddy) on Contabo, `docs/deploy.md`. Content changes go live after `git pull` and a rebuild.

## Open (ask the user; do not guess)

1. **Whether the repo stays public.** It currently is. See the privacy rules in `CLAUDE.md`. Note: with the test embedded, the test questions themselves are in this public repo (see log, 2026-12-10). The team should confirm that is acceptable, or keep the real questions out of the repo.
2. **Real test questions and answer key.** The forms in `content/tests/` are placeholders. PSY's forms A and B replace them, and the correct answers go into `data/answer-keys.json` on the server (not in the repo).
3. **Ethics / data protection (KVKK).** Names, age and gender are now collected. The proposal and the Week 1 consent text said "no personal data". PSY and the instructor must approve the consent wording (`test.privacy`, `test.info.*` in `content/ui.*.json`, version `draft-1`), the retention period, and who may see the panel. Until then treat the collected data as pilot data.
4. **"Ceyda" voice source and licence.** Not identified yet. Recordings are not in the repo; see `docs/audio.md`.
5. **Whether the repo stays public** (see 1 above; the real answer key is already kept out).

## Differences from the source documents

- The presentation calls Week 4 "Backend & Integration". The proposal (the authority) does not require a backend, and nothing is collected, so there is no backend. Integration means wiring the content files into the modules.
- The presentation puts the pre-test in Week 5 and site use in Week 6; the proposal puts the functional MVP in Week 5 and participant testing in Week 7. We follow `docs/spec.md`: MVP ready by the end of Week 4.

- The proposal says no personal data is collected. On 2026-12-21 the user asked to collect first name, surname, gender and age at the start of test forms A and B and to store results in a database for the psychology team. This is a deliberate difference from the proposal; consent text and approval are open item 3.

## Log

- 2026-12-21 — **Results database and staff panel.** One Node server (no framework, built-in `node:sqlite`) serves the built site, `POST /api/submissions` and the panel at `/admin`. Chosen over Firebase/Cloudflare D1 because the domain and server (Contabo) already exist, there is no third-party processor for personal data, and it is a single small process. Table `submissions`: id, time, form, first name, surname, normalised person key, gender (female/male/na), age (18-110), answers, SMS/call counts, language, consent version. Pre/post are matched by the normalised name (lower case tr-TR, accents removed). Form A = pre-test, form B = post-test.
- 2026-12-21 — **Answer key stays off the client and out of git.** Scores are computed on the server from `data/answer-keys.json` when the panel is read. Until PSY supplies it, an example key is used and a red banner says so. `content/tests/*` still must not hold answers (a test enforces it).
- 2026-12-21 — **Panel security.** Password from `ADMIN_PASSWORD`; signed session cookie `cs_admin` (HttpOnly, SameSite=Strict, Secure behind HTTPS); login limited to 8 failures per 15 min per IP; submissions limited to 40/min per IP; Origin check on changing calls; CSV export neutralises spreadsheet formulas; request body limit 32 KB; CSP `default-src 'self'`; participants cannot read anything back. Deleting a participant's record is possible in the panel.
- 2026-12-21 — **"AI opinion" is rule-based statistics, not an AI service.** No data leaves the server. It compares groups only when each has at least 5 people and flags a difference only if it is above about 1.96 standard errors; it lists hardest questions and the gain against the +2 target, and always adds "small sample" and "this is the test error rate, not the real-life chance of being defrauded". The figure in the user's example (3.5%) is not hard-coded; every number comes from the data.
- 2026-12-21 — **Voice.** `src/audio.ts` plays `public/audio/<scenario>/<node>.<lang>.mp3` when present, otherwise the browser's Turkish speech voice, otherwise text only. Autoplay when a question opens, a Listen/Stop button, answers silence it. Caller renamed "Selin" (was "Murat") because the voice is female.
- 2026-12-21 — **Why the site did not open.** `*.pages.dev` is blocked by some Turkish ISPs (TFF-related court decision, 25 Nov 2025), so it fails on certain Wi-Fi and mobile networks while working on others. Fix: own subdomain on our own server. `public/_headers` (Cloudflare only) was removed; the server sets the same security headers itself.

- 2026-12-10 — **Stack: Vite + TypeScript, no UI framework.** The app is a handful of screens; plain TypeScript with a tiny DOM helper (`src/dom.ts`) keeps the bundle small (≈20 kB gzipped, content included), has no runtime dependencies and is easy for another student to read. Vite gives a dev server and a static build that Cloudflare Pages can serve as is.
- 2026-12-10 — **Content bundled at build time.** All JSON files in `content/` are imported by Vite (`import.meta.glob`), so the live site makes no data requests. After editing a file, rebuild and redeploy (see README, "Deploy"). `npm test` validates every file (both languages present, 10 SMS items, every phone-call path ends, no real-looking links or phone numbers) and the build fails on mistakes.
- 2026-12-10 — **Nothing stored in the browser.** The chosen language and answers are kept in memory only (`src/state.ts`). No cookies, no localStorage, no analytics, no web fonts, no third-party requests. Reloading the page starts over; the "Take a break" screen explains this.
- 2026-12-10 — **Fictional contact details.** Senders use clearly invented names ("Örnek Bank", "Örnek Kargo"). Links are plain text on the reserved `.example` domain and are never clickable. Phone numbers are masked with X (for example `0 5XX XXX XX 47`) so none can be dialled. The content test rejects unmasked numbers and non-`.example` addresses.
- 2026-12-10 — **Embedded test without data collection.** The form has no answer key and the product never scores it. At the end, the answers are shown on screen as a short list (for example "1 – B") for the facilitator to copy onto PSY's paper sheet next to the participant's code. The answers are cleared when the facilitator presses "Clear answers" or the tab is closed. Nothing is sent or stored. This keeps the "no personal data" rule and keeps test answers and results out of this public repository.
- 2026-12-10 — **Hash routes** (`#/sms/3`). Needs no server rewrite rules and keeps the browser's Back button working.
- 2026-12-10 — **No stored progress, a "Take a break" screen instead.** Every screen has a "Take a break" button. It pauses without losing progress and offers "Continue where I left off" or "Go to the home page".
- 2026-12-10 — **Classic Pages, not Workers.** Current Wrangler sends `pages project create` to Workers by default. We used `--force` once to create a classic Pages project, because the team chose Pages and a `pages.dev` address. Later deploys need no flag.
- 2026-12-10 — **Security headers** in `public/_headers`: a Content-Security-Policy that allows only the site's own files (inline styles allowed for the progress bar width), no referrer, no framing, device features off, `noindex` because this is a course prototype.
