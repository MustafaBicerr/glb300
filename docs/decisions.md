# Decisions

## Decided

- Product is a web tool (static web app), not a mobile app. Basis: proposal section VI ("web-based educational prototype accessible through a computer or tablet browser").
- No personal data is collected. Basis: proposal sections I and VI, Week 1 consent text.
- Accessibility rules as listed in `CLAUDE.md` (Week 2 report).
- Scenario text is owned by PSY and lives in `content/`.

## Open (ask the user; do not guess)

1. **Interface and scenario language.** Default Turkish (volunteers are expected to be Turkish-speaking), structured for Turkish and English. Not yet confirmed by the user.
2. **Pre/post-test.** Run by PSY outside the product, or embedded? If embedded: anonymous, no personal data, stored where, exported how.
3. **Domain or subdomain** for the live site.
4. **Hosting**: Cloudflare Pages or Firebase Hosting.
5. **Whether the repo stays public.** It currently is. See the privacy rules in `CLAUDE.md`.

## Log

Add dated entries here when the build session makes a technical choice (stack, libraries, hosting) with a one-line reason.
