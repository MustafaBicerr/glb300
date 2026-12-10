# CyberSafe Seniors

An interactive digital security simulation for older adults — GLB 300 interdisciplinary SDG project, Abdullah Gül University, Group 3.

An accessible web tool where adults aged 65+ practise recognising suspicious SMS messages and fraudulent phone calls using fictional scenarios. No real messages or calls are involved and no personal data is collected. The site supports awareness and education; it does not claim to protect anyone from fraud.

SDG 10 (Target 10.2) primary, SDG 4 (Target 4.6) indirect.

## What is in the site

- **Welcome** — plain-language explanation and the reassurance that nothing real is sent and nothing is recorded.
- **SMS module** — 10 fictional messages (6 suspicious, 4 trustworthy). Choose "Trustworthy" or "Suspicious", then read the feedback: warning signs and what to do.
- **Phone-call module** — a fictional call from a bank "security team" with 5 decision points and feedback on the safer action.
- **Pre-test and post-test** — forms A and B, done with a team member. Anonymous: no name, no answer key, nothing stored or sent. The answers are shown at the end for the team member to copy onto the paper form.
- Turkish by default, English with the language button. "Take a break" on every screen. No timers.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev        # opens a local server, usually http://localhost:5173
```

Other commands:

```bash
npm test           # type check + content checks + colour-contrast checks
npm run build      # runs the tests, then builds the site into dist/
npm run e2e        # after a build: accessibility and keyboard checks in Chromium
npm run screenshots -- docs/status/latest   # after a build: screenshots of every screen
```

`npm run e2e` and `npm run screenshots` use Playwright with Chromium. If you do not have it: `npm i -D playwright && npx playwright install chromium`.

## Edit the texts (for PSY and the team)

All texts are in the `content/` folder. You do not need to touch any code.

| File | What it holds |
|---|---|
| `content/sms.json` | The 10 SMS messages, their feedback and the recap points |
| `content/call.json` | The phone-call conversation, choices, feedback and recap |
| `content/tests/form-a.json`, `form-b.json` | Pre/post-test questions (currently placeholders) |
| `content/ui.tr.json`, `content/ui.en.json` | Buttons, headings and all other interface texts |

Each text has a Turkish (`"tr"`) and an English (`"en"`) version. When a text has been reviewed, change its `"status"` from `"draft"` to `"reviewed"`. While any text is a draft, the footer says so.

Rules (the checks enforce them):

- Names, numbers and links are invented. Links end in `.example`. Phone numbers are masked with X, for example `0 5XX XXX XX 47`.
- Feedback is short: the warning sign first, then the safe action.
- Test files must not contain the correct answers (this repository is public).

The full format is in `docs/content-schema.md`. You can edit a file directly on GitHub ("Edit this file"). After you save, the checks run. If a check fails, the site is not updated, and the error message says which file and which text to fix.

## Deploy (Cloudflare Pages)

Live site: **https://cybersafe-seniors.pages.dev/** (Cloudflare Pages project `cybersafe-seniors`, production branch `main`).

The site is static: the build output is the `dist/` folder. It is currently uploaded directly with Wrangler (no Git connection), so **a change only goes live after someone redeploys**:

```bash
export CLOUDFLARE_API_TOKEN=...      # from the Cloudflare dashboard, never commit it
export CLOUDFLARE_ACCOUNT_ID=...
npm run build
npx wrangler pages deploy dist --project-name cybersafe-seniors --branch main
```

To have the site update by itself on every push instead, connect the repository to the same project in the Cloudflare dashboard (Workers & Pages → cybersafe-seniors → Settings → Builds) with build command `npm run build`, output directory `dist`, and environment variable `NODE_VERSION` = `22`.

`public/_headers` sets the security and privacy headers (Content-Security-Policy, no referrer, no framing, noindex).

## Project documents

- Specification: `docs/spec.md`
- Instructions for the build session: `CLAUDE.md`
- Content format: `docs/content-schema.md`
- Decisions and open questions: `docs/decisions.md`
- Current status: `docs/STATUS.md`
- Source documents (proposal, presentation): `docs/source/`
- Weekly progress reports: `docs/progress/`

## Privacy

The site sets no cookies, uses no browser storage, loads no web fonts, analytics or trackers, and sends no requests to other sites. Answers are kept in the page's memory only and disappear when the page is closed. See `docs/decisions.md`.
