# CyberSafe Seniors — instructions for Claude Code

You are building the product for the GLB 300 interdisciplinary SDG course project (Abdullah Gül University, Group 3). The user is Mustafa Biçer, the Computer Engineering (COMP) member and the person responsible for this product. Read `docs/spec.md` first, then the source documents in `docs/source/`. The proposal PDF is the authority; if anything here disagrees with it, the proposal wins and you flag the difference in `docs/decisions.md`.

## What to build

CyberSafe Seniors: an accessible, web-based educational prototype for adults aged 65+, opened in a computer or tablet browser. It teaches users to recognise scam SMS messages and fraudulent phone calls using **fictional** scenarios. It has two modules:

1. **SMS scam identification** — the user reads a fictional SMS and decides "legitimate" or "suspicious", then gets immediate feedback naming the warning signs and the safe action.
2. **Fraudulent phone-call decision scenario** — a fictional written conversation with decision points; the user picks a response and gets feedback on the safer action.

It is an MVP, not a commercial platform. A mobile app is **not** required and must not be built.

## Hard rules

- No real SMS, no real calls, no real institutions' branding. Names, numbers and links in scenarios are invented and non-functional (use reserved domains such as `.example`, never clickable real URLs).
- By the user's decisions of 2026-12-21 and 2026-12-22, every participant signs up once (first name, surname, gender, age, consent) and every finished activity (test forms, SMS, phone calls, feedback form) is stored on our own server (see `docs/decisions.md`). Never collect banking details, passwords, verification codes or contact details, and no analytics or third-party trackers. Record anything else you store in `docs/decisions.md`.
- No timers or time pressure in the interface. The user can stop at any time.
- This repository is **public**. Never commit secrets, API keys, tokens, volunteer names or contact details, consent forms, the answer key (`data/answer-keys.json`, server only), test answers or results. Credentials come from environment variables or the hosting dashboard only.
- Scenario texts belong to PSY (Zeynep Tuluk). Keep all scenario/feedback text in content files (`content/`), not hard-coded in components, so PSY can edit them without touching code. PSY accepted all texts on 2026-12-22 and they are final (`"status": "reviewed"`); a new text that is not final yet is marked `"status": "draft"`.
- Do not claim the product protects users from fraud. It supports awareness and education.

## Accessibility rules (team-agreed in Week 2, aligned with WCAG 2.2)

- Plain sans-serif font, body text at least 20 px, headings at least 28 px, line spacing about 1.5, short lines and short sentences. The page must stay usable at 200% zoom with no lost content.
- Dark text on a soft off-white background. Contrast at least 7:1 for body text and never below 4.5:1.
- Colour is never the only cue: "Safe"/"Suspicious" also use an icon and a text label.
- Buttons at least 48 px with space between them (WCAG 2.2 minimum target is 24 px).
- One task per screen. Large Back and Next buttons. A progress indicator such as "Message 3 of 10". Fully keyboard-operable with a visible focus indicator.
- Feedback is immediate, two to three short sentences: the warning sign first, then the safe action.

## Technical direction

- Vite + TypeScript single-page site served by one small Node server (Node 22.13+, built-in `node:sqlite`) that also stores the test-form results and serves the staff panel at `/admin`. Keep it simple and dependency-free; record stack changes in `docs/decisions.md`.
- Interface language: see the open decision in `docs/decisions.md` (default Turkish, with an i18n structure so English can be added). Ask the user if it is still undecided when you reach the content step.
- Hosting (decided 2026-12-21): Docker container on the user's Contabo server behind the server's existing nginx, at `https://cybersafe.mbicer.com.tr` (Cloudflare DNS only, grey cloud). Cloudflare Pages / `pages.dev` is no longer used (blocked on some Turkish networks). Steps and server layout: `docs/deploy.md`.
- Target screens: tablet (1024×768 and 768×1024) and desktop. Do not optimise for phones beyond not breaking.

## How to work

Work in milestones and commit after each one with a clear message.

1. M1 — project skeleton, design tokens from the accessibility rules, content loader, i18n structure.
2. M2 — SMS module with the draft content.
3. M3 — phone-call module with the draft content.
4. M4 — accessibility and QA pass (see `docs/spec.md`, section "Acceptance criteria").
5. M5 — deploy and record the live URL in `docs/STATUS.md`.

After each milestone update `docs/STATUS.md` (what is done, what is next, open questions) and add screenshots under `docs/status/`. The user brings the repo to a separate Claude chat that reviews progress against the proposal, so keep `docs/STATUS.md` honest and current. Do not mark something done that you have not run and looked at.

Timing: per the presentation, volunteers use the site in Week 6 and the pre-test is in Week 5, so a working MVP must exist at the start of Week 5 at the latest. Aim for the end of Week 4.

If something in the spec is ambiguous or a decision belongs to the team (language, test form handling, domain), list it in `docs/decisions.md` under "Open" and ask the user rather than guessing.
