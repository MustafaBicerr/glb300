# Deploying on the Contabo server (cybersafe.mbicer.com.tr)

Live address: **https://cybersafe.mbicer.com.tr** (staff panel: `/admin`).

Why not `pages.dev`: Turkish ISPs block `*.pages.dev` addresses (court decision of 25 Nov 2025). Some networks block it, some do not. A subdomain of our own domain on our own server avoids that. We cannot test from Turkish networks in the build environment, so trying the address on several real networks is still needed (see `docs/STATUS.md`).

## How it runs on this server (2026-12-21)

The Contabo server already hosts other sites. Its **nginx on the host** owns ports 80 and 443 and gets certificates with certbot. So we do **not** start a second Caddy; we only add our own files.

| What | Where |
|---|---|
| Code (git clone of `main`) | `/opt/cybersafe-seniors` |
| App container | `docker compose` project `cybersafe-seniors`, listens on `127.0.0.1:3002` only (`APP_PORT` in `deploy/.env`) |
| Secrets | `/opt/cybersafe-seniors/deploy/.env` (mode 600, git-ignored): `SITE_DOMAIN`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `APP_PORT=3002` |
| Database + private answer key | `/opt/cybersafe-seniors/data/` (owned by uid 1000 = the `node` user in the container, mode 700, git-ignored) |
| nginx site | `/etc/nginx/sites-available/cybersafe.mbicer.com.tr` (symlink in `sites-enabled`), IPv4 and IPv6 `listen` lines: port 80 redirects to HTTPS and serves `/.well-known/acme-challenge/` from `/var/www/certbot`; port 443 proxies to `127.0.0.1:3002` with `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`. The app trusts these (`TRUST_PROXY=1`). |
| Certificate | Let's Encrypt via `certbot certonly --webroot -w /var/www/certbot`; renewed by the server's existing `certbot.timer`, with a deploy hook that reloads nginx after renewal |
| DNS | Cloudflare zone `mbicer.com.tr`: `cybersafe` **A 5.183.34.239, DNS only (grey cloud)**, no AAAA. Not proxied, so no Cloudflare layer in between and certbot can validate directly. |
| Firewall | unchanged: ufw already allows 22/80/443; Docker ports are not reachable from outside (DOCKER-USER drop), everything goes through nginx |
| Logs | Docker `json-file`, 10 MB × 3 per container (`docker-compose.yml`) |
| Daily backup | `/etc/cron.d/cybersafe-backup`, 03:30 (before the server's 03:40 full backup, which copies it off the server encrypted): `deploy/backup.sh` → `/root/backups/cybersafe/cybersafe-<UTC time>.sqlite` (mode 600, folder 700), kept 14 days. Log: `/var/log/cybersafe-backup.log` |
| Restart | `restart: unless-stopped`; the container comes back after a server reboot |

On an **empty** server with nothing on 80/443 you can instead run `docker compose --env-file deploy/.env --profile caddy up -d --build`, which adds Caddy (`deploy/Caddyfile`) and gets the certificate by itself.

## One-time setup (what was done)

```bash
cd /opt && git clone https://github.com/MustafaBicerr/glb300.git cybersafe-seniors && cd cybersafe-seniors
umask 077 && mkdir -p data && chown 1000:1000 data && chmod 700 data
cp deploy/env.example deploy/.env && chmod 600 deploy/.env
#  edit deploy/.env: ADMIN_PASSWORD (long, random, generated on the server, never written in chat), SESSION_SECRET (openssl rand -hex 32), APP_PORT=3002
docker compose --env-file deploy/.env up -d --build
#  nginx: add the site file (port 80 block first), nginx -t && systemctl reload nginx
certbot certonly --webroot -w /var/www/certbot -d cybersafe.mbicer.com.tr
#  nginx: add the 443 block, nginx -t && systemctl reload nginx
```

`data/` must belong to uid 1000, otherwise the app cannot create the database.

## Updating

```bash
cd /opt/cybersafe-seniors && deploy/update.sh
```

It takes a backup, runs `git pull --ff-only` and rebuilds the container. The database (`data/`) is kept.

## Answer key (needed for scores)

The test files in `content/tests/` contain no answers (the repo is public). Scores come from a private file on the server, `data/answer-keys.json` (git-ignored, mounted into the container at `/data`):

```json
{ "forms": { "messages": { "answers": { "m1": "b", "…": "…" } }, "calls": { … }, "codes": { … }, "money": { … } } }
```

1. Put the file at `/opt/cybersafe-seniors/data/answer-keys.json` (owner uid 1000, mode 600).
2. Restart: `docker compose --env-file deploy/.env restart app`. Without the file the panel shows a red "answer key not found" banner and tests are stored but not scored.
3. `deploy/backup.sh` keeps a dated copy of it next to each database backup.

Never commit `data/`. It is git-ignored.

## Panel password

It was generated on the server and never written in chat or git. To read it on the server: `grep ADMIN_PASSWORD /opt/cybersafe-seniors/deploy/.env`.


Edit `ADMIN_PASSWORD` in `deploy/.env`, then `docker compose --env-file deploy/.env up -d` (recreates the app with the new value).

## Backup, restore and deleting data

- Backups: `/root/backups/cybersafe/`. A manual one: `deploy/backup.sh`. The CSV export in the panel is another copy; keep both private.
- Restore: stop the app, copy a backup to `data/cybersafe.sqlite` (owner uid 1000), start the app.
- A participant's records can be deleted one by one in the panel ("Tüm kayıtlar" tab).
- Keep the CSV and the panel away from public places and shared screens. They contain names.

## Without Docker

`npm ci && npm run build && ADMIN_PASSWORD=... SESSION_SECRET=... TRUST_PROXY=1 npm start` (Node 22.13+), then put any HTTPS reverse proxy in front of port 3000.
