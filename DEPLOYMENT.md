# Deploying GreenJob to production

GreenJob needs a **persistent Node server** (SSE real-time + file-backed store).
Recommended hosts: **Railway** (~$5/mo, always-on, persistent volume) or
**Render** (free tier for demos — sleeps when idle and data resets on restart;
Starter plan for production). Serverless hosts (Vercel/Netlify) are NOT
compatible without re-architecting storage and real-time.

## 1. Deploy from GitHub

The repo is ready as-is (`railway.json` included; build `npm run build`,
start `npm run start`, Node ≥ 20, `PORT` picked up automatically).

**Railway:** New Project → Deploy from GitHub repo → select `greenjob`
(branch `main`). Then right-click the service → **Attach Volume** → mount
path `/app/data` (this makes jobs survive restarts/redeploys). Settings →
Networking → **Generate Domain**.

**Render:** New → Web Service → connect the repo. Build command
`npm install && npm run build`, start command `npm run start`. On a paid
instance, add a **Disk** mounted at `/opt/render/project/src/data` for
persistence (the free tier has no disk — data reseeds from the aggregator
after each restart, and manually added jobs are lost).

Every push to `main` redeploys automatically on both platforms.

## 2. Environment variables (set in the platform dashboard)

| Variable | Required | Purpose |
| -------- | -------- | ------- |
| `ADMIN_PASSWORD` | **Yes** | Unlocks `/admin` sign-in and all write APIs. Until set, nobody can add/edit/delete jobs (browsing still works). Use a long random password. |
| `SESSION_SECRET` | Recommended | Dedicated signing key for session cookies (any long random string). Lets you rotate `ADMIN_PASSWORD` without logging the admin out. |
| `RELIEFWEB_APPNAME` | For BD jobs | Approved appname from ReliefWeb (request via reliefweb.int/contact). Until set, the ReliefWeb source is skipped. |
| `GREENHOUSE_BOARDS` | Optional | Comma-separated Greenhouse board tokens of verified green companies. |
| `AGGREGATION_INTERVAL_MINUTES` | Optional | Source refresh cadence (default 180). |

Changing variables triggers a redeploy on both platforms.

## 3. First-boot checklist (after the first successful deploy)

1. Open the generated URL — home page should load with the live indicator
   connected. The aggregator runs ~5s after boot; Remotive/Remote OK jobs
   appear within a minute (ReliefWeb once its appname is configured).
2. Go to `/admin`, sign in with `ADMIN_PASSWORD`.
3. Click **⟳ Refresh sources** once and check the "Last source sync" line.
4. Add one manual listing (or a BDJobs link listing) to confirm writes work.
5. Open the site in a second browser/incognito: confirm `/admin` shows only
   the sign-in gate and the new listing is visible to visitors.

## 4. Custom domain

Add the client's domain in the platform's domain settings (Railway:
Settings → Networking → Custom Domain; Render: Settings → Custom Domains).
Both show a CNAME record to add at the DNS provider and issue HTTPS
certificates automatically.

## 5. Day-2 operations

- **Content management:** everything happens at `/admin` — no redeploys
  needed. Aggregated listings refresh themselves; deleting one suppresses it
  permanently. Manual/BDJobs-link listings are fully editable.
- **Code updates:** push to `main` → auto-redeploy. With a volume attached,
  job data survives deploys.
- **Password rotation:** change `ADMIN_PASSWORD` in the dashboard (keep
  `SESSION_SECRET` fixed to preserve sessions, or rotate both to force
  re-login everywhere).
- **Logs:** the platform's log view shows `[aggregator] sync done: +N ~N -N`
  every cycle; source failures appear there and on the `/admin` panel.
- **Reset data:** delete `data/jobs.json` on the volume (or detach/re-create
  the volume) and restart — the aggregator repopulates automatically.
