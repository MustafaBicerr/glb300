# Decisions

## Decided

- Product is a web tool (static web app), not a mobile app. Basis: proposal section VI ("web-based educational prototype accessible through a computer or tablet browser").
- No personal data is collected. Basis: proposal sections I and VI, Week 1 consent text.
- Accessibility rules as listed in `CLAUDE.md` (Week 2 report).
- Scenario text is owned by PSY and lives in `content/`.
- **Language** (user, 2026-12-10): Turkish by default, English fully available through a language button on every screen. Draft scenario text is written in both languages and marked `"status": "draft"` for PSY review.
- **Pre/post-test** (user, 2026-12-10): embedded in the product and anonymous. How this is done without collecting data is in the log entry of the same date below.
- **Hosting** (user, 2026-12-10): Cloudflare Pages.
- **Domain** (user, 2026-12-10): the free address https://cybersafe-seniors.pages.dev/. A custom subdomain can be added later.
- **Deploy method** (user, 2026-12-10): direct upload with Wrangler using the Cloudflare API token in the build environment (not a Git connection). Consequence: content changes go live only after a redeploy.

## Open (ask the user; do not guess)

1. **Whether the repo stays public.** It currently is. See the privacy rules in `CLAUDE.md`. Note: with the test embedded, the test questions themselves are in this public repo (see log, 2026-12-10). The team should confirm that is acceptable, or keep the real questions out of the repo.
2. **Real test questions.** The forms in `content/tests/` are placeholders written by the build session. PSY's forms A and B replace them.

## Differences from the source documents

- The presentation calls Week 4 "Backend & Integration". The proposal (the authority) does not require a backend, and nothing is collected, so there is no backend. Integration means wiring the content files into the modules.
- The presentation puts the pre-test in Week 5 and site use in Week 6; the proposal puts the functional MVP in Week 5 and participant testing in Week 7. We follow `docs/spec.md`: MVP ready by the end of Week 4.

## Log

- 2026-12-10 — **Stack: Vite + TypeScript, no UI framework.** The app is a handful of screens; plain TypeScript with a tiny DOM helper (`src/dom.ts`) keeps the bundle small (≈20 kB gzipped, content included), has no runtime dependencies and is easy for another student to read. Vite gives a dev server and a static build that Cloudflare Pages can serve as is.
- 2026-12-10 — **Content bundled at build time.** All JSON files in `content/` are imported by Vite (`import.meta.glob`), so the live site makes no data requests. After editing a file, rebuild and redeploy (see README, "Deploy"). `npm test` validates every file (both languages present, 10 SMS items, every phone-call path ends, no real-looking links or phone numbers) and the build fails on mistakes.
- 2026-12-10 — **Nothing stored in the browser.** The chosen language and answers are kept in memory only (`src/state.ts`). No cookies, no localStorage, no analytics, no web fonts, no third-party requests. Reloading the page starts over; the "Take a break" screen explains this.
- 2026-12-10 — **Fictional contact details.** Senders use clearly invented names ("Örnek Bank", "Örnek Kargo"). Links are plain text on the reserved `.example` domain and are never clickable. Phone numbers are masked with X (for example `0 5XX XXX XX 47`) so none can be dialled. The content test rejects unmasked numbers and non-`.example` addresses.
- 2026-12-10 — **Embedded test without data collection.** The form has no answer key and the product never scores it. At the end, the answers are shown on screen as a short list (for example "1 – B") for the facilitator to copy onto PSY's paper sheet next to the participant's code. The answers are cleared when the facilitator presses "Clear answers" or the tab is closed. Nothing is sent or stored. This keeps the "no personal data" rule and keeps test answers and results out of this public repository.
- 2026-12-10 — **Hash routes** (`#/sms/3`). Needs no server rewrite rules and keeps the browser's Back button working.
- 2026-12-10 — **No stored progress, a "Take a break" screen instead.** Every screen has a "Take a break" button. It pauses without losing progress and offers "Continue where I left off" or "Go to the home page".
- 2026-12-10 — **Classic Pages, not Workers.** Current Wrangler sends `pages project create` to Workers by default. We used `--force` once to create a classic Pages project, because the team chose Pages and a `pages.dev` address. Later deploys need no flag.
- 2026-12-10 — **Security headers** in `public/_headers`: a Content-Security-Policy that allows only the site's own files (inline styles allowed for the progress bar width), no referrer, no framing, device features off, `noindex` because this is a course prototype.
