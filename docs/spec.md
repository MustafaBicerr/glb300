# CyberSafe Seniors — product specification

Sources: `docs/source/GLB300_Project_Proposal_Group3.pdf` (authority), `docs/source/CyberSafe_Seniors_Presentation_team3.pdf`, and the weekly progress reports in `docs/progress/`.

## 1. Purpose

Give adults aged 65+ a safe place to practise recognising suspicious SMS messages and fraudulent phone calls. SDG 10 (Target 10.2) is the primary goal; SDG 4 (Target 4.6) is an indirect contribution.

## 2. Product

A web-based educational prototype that runs in the browser of a computer or tablet. Two interactive modules. One functional MVP within the eight-week project period. Not a mobile app, not a commercial platform.

### 2.1 Module A — SMS scam identification

- The user sees fictional SMS messages one at a time, in a phone-style message card.
- The user chooses "Legitimate" or "Suspicious".
- Immediate feedback: correct or not, the warning signs present, and the recommended safe action (for example: do not click suspicious links, contact the institution through official channels).
- Per the Week 2 report the set has 10 messages: 6 suspicious and 4 legitimate, so users learn to tell messages apart rather than distrust everything.
- Suspicious types: fake bank alert with link; prize notice asking for a fee or data; request to send back a verification code; parcel/courier fee link; fine or tax notice with payment demand; "relative on a new number" asking for urgent money.
- Final texts are written by PSY. Anything drafted by the build session is marked `draft`.

### 2.2 Module B — Fraudulent phone-call decision scenario

- A fictional written conversation. The caller claims to be from a bank's fraud department, creates urgency, asks for a verification code and suggests moving money to a "safe account".
- Five decision points (per the Week 2 report). At each, the user picks a response and gets short feedback on the safer action (refuse to share passwords or codes, end the suspicious call).
- No timers. The user can stop at any time. Calm tone; it must not cause distress.

### 2.3 Shared screens

- Welcome screen with a plain-language explanation and a reassurance that nothing real is sent and nothing is collected.
- Module chooser.
- Progress indicator on every step.
- End-of-module summary: a short, encouraging recap of the warning signs seen. No score that shames the user.
- A visible way to stop or go back at any time.

## 3. Constraints

- The learning modules collect nothing. Only the two test forms ask first name, surname, gender and age (with consent) and send them to our own server (decision of 2026-12-21, see `docs/decisions.md`). Never banking information, passwords or verification codes. No real messages or calls.
- No backend is required. If one is ever added, record the reason in `docs/decisions.md` and keep the no-personal-data rule.
- Pre- and post-test (10 questions each, comparable forms A and B) are run by PSY. The proposal does not place them inside the product. Whether they are embedded is an open team decision (`docs/decisions.md`). If embedded, they must be anonymous.
- The findings are preliminary (6–10 volunteers); the product must not claim proven effectiveness.

## 4. Accessibility

See the rules in `CLAUDE.md`. Reference: WCAG 2.2 (https://www.w3.org/TR/WCAG22/). Rationale: age-related reduction in contrast sensitivity and glare sensitivity (Owsley, "Vision and aging", 2016).

## 5. Timeline

| Week | Per proposal (Table II) | Per presentation |
|---|---|---|
| 1 | Literature review, planning, permissions | Find participants, permissions (IE) |
| 2 | Scenario preparation, interface planning (PSY, MBG, COMP) | UI/UX rules and scenarios (PSY, MBG) |
| 3–4 | Web development, initial working prototype (COMP, supported by EEE) | Week 3 frontend (EEE, COMP); Week 4 backend and integration |
| 5 | Integration, accessibility, functional MVP | Pre-test surveys (PSY) |
| 6 | Technical testing and revision | Volunteers use the website (all) |
| 7 | Participant testing, pre/post evaluation | Post-test surveys (PSY) |
| 8 | Final revisions, analysis, presentation | Final report (all) |

The two documents disagree on when the tests happen. Safe plan: the MVP is ready at the start of Week 5, ideally the end of Week 4.

## 6. Team and roles

IE (Halim Dülgeroğlu): planning, coordination, volunteers. PSY (Zeynep Tuluk): scenarios, feedback text, test forms, ethics. EEE (Nebi Ev): technical support, testing, layout checks. COMP (Mustafa Biçer): web platform, simulations, feedback mechanism. MBG (Can Hazar Pir): accessibility literature and recommendations.

## 7. Acceptance criteria (definition of done for the MVP)

Functional
- [ ] Module A runs end to end with 10 messages and per-message feedback.
- [ ] Module B runs end to end with 5 decision points and feedback.
- [ ] Welcome, module chooser, progress indicator, end summary, back/stop on every screen.
- [ ] All scenario and feedback text comes from `content/` files.

Privacy
- [ ] No network requests carrying user data; no cookies or storage with identifying data; no third-party trackers or external fonts that leak requests unless approved.
- [ ] No real URLs, phone numbers or institution names in scenarios.

Accessibility
- [ ] Text sizes, contrast ratios, button sizes and spacing meet the rules in `CLAUDE.md` (check with a contrast tool and axe-core).
- [ ] Fully keyboard-operable with visible focus.
- [ ] Usable at 200% zoom.
- [ ] Colour is never the only cue.

Quality
- [ ] Screenshots reviewed at 1024×768, 768×1024 and desktop for every screen.
- [ ] Works in current Chrome, Safari and Edge.
- [ ] Deployed at a stable URL recorded in `docs/STATUS.md`.
- [ ] README explains how to run, edit content and deploy.
