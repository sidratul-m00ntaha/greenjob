# GreenJob 🌱

A real-time green jobs board inspired by Bdjobs, built on the **Green Lead** brand
("Leading for a green world"). Focused on sustainability careers: renewable energy,
climate, conservation, circular economy, and more.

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

`data/jobs.json` is created automatically from seed data on the first API call.
Delete it to reset to seed state.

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
