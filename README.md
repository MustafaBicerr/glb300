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
| `content/calls/call-01.json` … `call-05.json` | The five phone calls: what the caller says, the choices, feedback and recap |
| `content/tests/01-messages.json` … `04-money.json` | The four test forms (10 questions each, one topic each), used as pre- and post-test |
| `content/ui.tr.json`, `content/ui.en.json` | Buttons, headings and all other interface texts |

Each text has a Turkish (`"tr"`) and an English (`"en"`) version. All texts are final (`"status": "reviewed"`). If a new text is added and is not final yet, mark it `"draft"`.

Rules (the checks enforce them):

- Names, numbers and links are invented. Links end in `.example`. Phone numbers are masked with X, for example `0 5XX XXX XX 47`.
- Feedback is short: the warning sign first, then the safe action.
- Test files must not contain the correct answers (this repository is public). The answer key is only on the server (`data/answer-keys.json`, see `docs/deploy.md`).
- A changed caller line needs a new recording (`docs/audio.md`).

The full format is in `docs/content-schema.md`. You can edit a file directly on GitHub ("Edit this file"). After you save, the checks run. If a check fails, the site is not updated, and the error message says which file and which text to fix.

## Run and deploy

The product is now one Node server (Node 22.13+) that serves the built site, stores sign-ups and every finished activity in SQLite and serves the staff panel at `/admin`.

```bash
npm ci
npm run build                                   # checks + builds dist/
ADMIN_PASSWORD='long-password' npm start        # http://localhost:3000  (panel: /admin)
```

For development: `npm run dev` (site, proxies `/api` to a server on port 3000).

**Production:** https://cybersafe.mbicer.com.tr (staff panel: `/admin`). It runs in Docker on the Contabo server behind the server's nginx. The steps are in `docs/deploy.md`; to update the live site run `deploy/update.sh` on the server. The old Cloudflare Pages address (`cybersafe-seniors.pages.dev`) is blocked on some Turkish networks and is no longer used; it also has no server, so the test form cannot save there.

Secrets (`ADMIN_PASSWORD`, `SESSION_SECRET`) and the private answer key live only on the server (`deploy/.env`, `data/`), never in this repository.

## Project documents

- Specification: `docs/spec.md`
- Instructions for the build session: `CLAUDE.md`
- Content format: `docs/content-schema.md`
- Decisions and open questions: `docs/decisions.md`
- Current status: `docs/STATUS.md`
- Source documents (proposal, presentation): `docs/source/`
- Weekly progress reports: `docs/progress/`

## Privacy

The learning modules (SMS and phone call) store nothing and send nothing: no cookies, no browser storage, no trackers, no requests to other sites. Only when someone starts a **test form** are first name, surname, gender and age asked (with a consent box), and the answers are sent to our own server when the form is finished. Results are visible only in the password-protected staff panel. See `docs/decisions.md` (2026-12-21) for the reasons and the open ethics point.

## Caller voice

See `docs/audio.md`.
