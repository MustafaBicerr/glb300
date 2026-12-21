# Deploying on the Contabo server (cybersafe.mbicer.com.tr)

Why not `pages.dev`: Turkish ISPs block `*.pages.dev` addresses (court decision of 25 Nov 2025, reported by Webtekno and others). Some networks block it, some do not, and mobile data does not help. A subdomain of our own domain avoids that. We could not test from a Turkish network in the build environment, so **step 5 is the real test**.

The app is one small Node server (Node 22.13+, built-in SQLite) that serves the site, receives test results, and serves the staff panel at `/admin`. Caddy in front gets the HTTPS certificate automatically.

## One-time setup

1. **DNS.** In the DNS panel of `mbicer.com.tr` add an **A record**: name `cybersafe`, value = the Contabo server IP. If the DNS is on Cloudflare, set the record to **DNS only** (grey cloud), not proxied.
2. **Server.** Docker and the Compose plugin must be installed. Ports 80 and 443 must be open.
3. **Code.**
   ```bash
   git clone https://github.com/MustafaBicerr/glb300.git && cd glb300
   git checkout main            # after the branch feature/data-voice has been merged
   mkdir -p data
   cp deploy/env.example deploy/.env
   nano deploy/.env             # set ADMIN_PASSWORD and SESSION_SECRET (openssl rand -hex 32)
   ```
4. **Start.** `docker compose --env-file deploy/.env up -d --build`
5. **Test from outside.** Open `https://cybersafe.mbicer.com.tr` on mobile data and on 2-3 different Wi-Fi networks, and on a friend's phone that could not open the old address. Then open `/admin`.

## PSY's real answer key (needed for real scores)

The test files in `content/tests/` are placeholders and contain no answers (the repo is public). Scores come from a private file on the server:

1. Copy `server/answer-keys.example.json` to `data/answer-keys.json` on the server.
2. Replace the letters with PSY's correct answers for forms A and B (keep `form-a` = `pre`, `form-b` = `post`).
3. Restart: `docker compose restart app`. The red "answer key is an example" banner in the panel disappears.

Never commit `data/`. It is git-ignored.

## Updating

```bash
git pull && docker compose --env-file deploy/.env up -d --build
```

The database (`data/`) is kept.

## Backup and deleting data

- Backup: copy `data/cybersafe.sqlite` (or use "CSV indir" in the panel). Keep it private.
- A participant's records can be deleted one by one in the panel ("Tüm kayıtlar" tab).
- Keep the CSV and the panel away from public places and shared screens. They contain names.

## Without Docker

`npm ci && npm run build && ADMIN_PASSWORD=... SESSION_SECRET=... TRUST_PROXY=1 npm start` (Node 22.13+), then put any HTTPS reverse proxy in front of port 3000.
