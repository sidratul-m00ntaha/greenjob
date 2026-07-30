# GreenJob 🌱

A real-time green jobs board inspired by Bdjobs, built on the **Green Lead** brand
("Leading for a green world"). Focused on sustainability careers: renewable energy,
climate, conservation, circular economy, and more.

Jobs are **aggregated automatically** from permitted public sources (official APIs
only), refreshed on a schedule, deduplicated, and pruned when they expire. Every
aggregated listing clearly shows its source and links to the original posting —
GreenJob stores only a short excerpt, never the full description. Admins can also
post jobs manually.

## Tech stack

- **Next.js 15** (App Router, TypeScript, Turbopack)
- **Tailwind CSS v4** with Green Lead design tokens
- **Poppins** via `next/font`
- **Server-Sent Events (SSE)** for real-time updates — no polling
- File-backed JSON store (`data/jobs.json`), auto-seeded on first run

No separate backend is required. All API routes live inside Next.js. If advanced
admin/data management is needed later, the REST contract below maps 1:1 onto a
Django REST Framework backend (see "Migrating to Django" at the bottom).

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
```

The store starts empty; ~5 seconds after boot the aggregation scheduler runs its
first sync and populates `data/jobs.json`. Trigger a sync manually with
`POST /api/aggregate` or the "Refresh sources" button on `/admin`.

## Job aggregation

Sources live in `src/lib/aggregator/sources/`, each implementing the `JobSource`
interface (`id`, `name`, `compliance`, `fetchJobs()`). Currently registered:

| Source | Why it's permitted | What we pull |
| ------ | ------------------ | ------------ |
| **ReliefWeb** (UN OCHA) | Official public API (apidoc.reliefweb.int); reuse allowed with attribution + link-back. Requires a free registered `appname` — set `RELIEFWEB_APPNAME`; skipped until configured | Bangladesh jobs, filtered to green/sustainability topics |
| **Remotive** | Official public API; permitted with a link back to the Remotive listing | Remote jobs matching sustainability/climate/renewable searches |
| **Remote OK** | Official public API; permitted with attribution + link back to the Remote OK listing | Remote jobs filtered to green/sustainability topics |
| **Greenhouse** | Official public Job Board API companies expose for embedding | All openings from admin-verified green companies — set `GREENHOUSE_BOARDS` (comma-separated board tokens); skipped until configured |

Environment variables are documented in `.env.example`. Sources whose
prerequisites aren't configured are skipped, not errored.

## Admin authentication

Browsing is public; every write (create/edit/delete jobs, manual source
refresh) requires an admin session. Set `ADMIN_PASSWORD` in the environment
(required in production), then sign in at `/admin`. Sessions are stateless
HMAC-signed httpOnly cookies valid for 7 days; the login endpoint locks an
IP for 15 minutes after 5 failed attempts. Changing `ADMIN_PASSWORD`
invalidates existing sessions unless a dedicated `SESSION_SECRET` is set.

**BDJobs is deliberately not scraped** — it has no official API or RSS feed and its
Terms of Service prohibit automated collection. If a data partnership or written
permission is obtained, integrating it is one adapter file plus one registry line
in `src/lib/aggregator/index.ts`.

**Manual link listings:** admins can still surface jobs from any site (including
BDJobs) by hand — fill the "Hosted on another website?" field in the admin form.
The card then shows "via <site>" and clicking it redirects straight to the
original posting. Manually curating links is ordinary linking, not scraping;
write your own one-line summary rather than pasting the source's description.

The sync pipeline (`src/lib/aggregator/sync.ts` → `store.applyExternalSync`):
- **Upserts** by `sourceId:externalId` (stable dedup key; deadline/title changes update in place)
- **Prunes** aggregated jobs whose deadline has passed
- **Honors admin deletions** — deleting an aggregated job suppresses that listing
  from all future syncs
- **Never touches** manually posted jobs
- Broadcasts one SSE event when anything changed, so all open pages update live

Scheduling: `src/instrumentation.ts` starts a scheduler on server boot; it syncs
5 seconds after startup and then every `AGGREGATION_INTERVAL_MINUTES` (default
180). A failing source logs its error and never wipes existing jobs.

## Real-time architecture

```
Admin creates/edits/deletes a job
        │
        ▼
POST/PATCH/DELETE /api/jobs[...]  ──►  store.ts (writes JSON, emits event)
        │                                       │
        ▼                                       ▼
   201/200 response                  EventEmitter (globalThis singleton)
                                                │
                                                ▼
                              GET /api/stream (SSE, one per browser tab)
                                                │
                                                ▼
                        useRealtime() hook → refetch → UI updates instantly
```

Every page (home stats, job list, detail, timeline, dashboard, admin) subscribes
via `useRealtime`/`useJobs`, so a change made in one tab appears in every other
open tab within milliseconds. `EventSource` reconnects automatically; a 25s
heartbeat keeps proxies from closing idle streams.

## Project structure

```
src/
├── app/
│   ├── layout.tsx              # Poppins, Navbar, Footer
│   ├── page.tsx                # Home: hero, live stats, featured, categories, CTA
│   ├── jobs/
│   │   ├── page.tsx            # Listing: real-time search/filter/sort, load-more
│   │   └── [id]/page.tsx       # Detail: full description, countdown, apply link
│   ├── timeline/page.tsx       # Deadlines in chronological order, urgency-coded
│   ├── dashboard/page.tsx      # Opportunity panel: all/new/expiring/active tabs
│   ├── admin/page.tsx          # CRUD table + create/edit modal + delete confirm
│   └── api/
│       ├── jobs/route.ts       # GET (list+filters+pagination), POST (create)
│       ├── jobs/[id]/route.ts  # GET, PATCH, DELETE
│       ├── stats/route.ts      # GET aggregate stats
│       └── stream/route.ts     # GET SSE event stream
├── components/
│   ├── layout/                 # Logo, Navbar (sticky + mobile menu), Footer
│   ├── ui/                     # Badge, LiveIndicator, EmptyState, Skeletons
│   ├── jobs/                   # JobCard, JobFilters (debounced), DeadlineChip
│   ├── home/                   # Hero, HomeStats, FeaturedJobs
│   └── admin/                  # JobForm
├── hooks/
│   ├── useRealtime.ts          # SSE subscription + connection status
│   └── useJobs.ts              # Query + pagination + realtime refetch
└── lib/
    ├── types.ts                # Job, JobStatus, categories, status derivation
    ├── store.ts                # File-backed store + event bus (server only)
    ├── seed.ts                 # 15 realistic seed jobs (relative dates)
    └── api.ts                  # Typed client fetch helpers
```

## Data model

```ts
interface Job {
  id: string;               // UUID
  title: string;
  company: string;
  location: string;
  category: JobCategory;    // 10 fixed green categories
  type: JobType;            // Full-time | Part-time | Contract | Internship | Volunteer
  salary?: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  tags: string[];
  applyUrl: string;
  vacancies: number;
  featured: boolean;
  postedAt: string;         // ISO — set by server
  deadline: string;         // ISO
  updatedAt: string;        // ISO — set by server
}
```

Status is **derived**, never stored: `expired` (deadline passed), `expiring`
(≤ 7 days left), `new` (posted ≤ 3 days ago), else `active`.

## REST API

| Method | Route | Description |
| ------ | ----- | ----------- |
| GET | `/api/jobs` | List. Query: `q`, `location`, `category`, `status` (`new/active/expiring/expired/all`), `featured`, `sort` (`newest/deadline`), `page`, `limit`. Returns `{ items, total, page, limit, hasMore }`. Expired jobs hidden unless requested. |
| POST | `/api/jobs` | Create (validated). Returns 201 + job. |
| GET | `/api/jobs/:id` | Single job, 404 if missing. |
| PATCH | `/api/jobs/:id` | Partial update (validated). |
| DELETE | `/api/jobs/:id` | Remove job. |
| GET | `/api/stats` | `{ totalJobs, activeJobs, newThisWeek, expiringSoon, companies, categories[] }`. |
| GET | `/api/stream` | SSE. Emits `{ type: created\|updated\|deleted, jobId, at }`. |

## Brand implementation

Design tokens (`src/app/globals.css`) follow the Green Lead guideline: Lime
`#37E813` + Deep Blue `#0E003F` primaries, the 12-color secondary palette for
badges/cards/highlights, Poppins hierarchy (ExtraBold hero → Light captions),
deep-blue hero and footer with low-opacity geometric circles, lime CTA buttons
with deep-blue text, white cards with subtle shadow and lime accent line.

## Migrating to Django REST Framework (optional)

The frontend only talks to the typed client in `src/lib/api.ts`. To move the
backend to DRF: model `Job` with the schema above (`JSONField` for the three
list fields), expose a `ModelViewSet` at `/api/jobs/` with `django-filter` for
the same query params, and replace `/api/stream` with Django Channels (or keep
Next.js as a thin SSE proxy). Point `api.ts` at the new base URL — no component
changes needed.
