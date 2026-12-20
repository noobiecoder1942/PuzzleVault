# PuzzleVault — Architecture & decisions

This document captures all design decisions made during the planning phase.
Paste this file into any new AI chat session to restore full project context.

---

## Project overview

A mobile-first PWA for tracking a personal jigsaw puzzle inventory.
Single user (personal use), hosted cheaply, built to be extensible.

**Core features:**
- Puzzle library (owned, in-progress, completed)
- Wishlist
- Custom tags (e.g. `#missing-pieces`, `#gift`, `#hard`)
- Barcode scanner to auto-detect and add puzzles
- Timer to track time spent per puzzle across multiple sessions
- Randomizer to suggest which puzzle to do next
- Purchase price tracking (manual entry, per-puzzle currency)
- Missing pieces tracking (count + free-text notes)

---

## Stack

| Layer | Technology | Decision rationale |
|---|---|---|
| Frontend | React 19 + Vite | Latest stable React; Vite for fast DX and PWA plugin support |
| UI library | shadcn/ui + Tailwind CSS | Components copied into codebase (no dep lock-in), Radix primitives (accessible), Tailwind-native, low learning curve |
| Server state | TanStack Query v5 | Full React 19 compatibility confirmed; caching, invalidation, loading states |
| Client state | Zustand | Timer state + localStorage persistence for active session |
| Backend | FastAPI (Python) | Lightweight, async, great for a small REST API |
| Database | Supabase (Postgres) | Auth + DB + Storage in one; generous free tier |
| Auth | Supabase Auth | Magic link + Google OAuth; JWT passed to FastAPI for validation |
| Image storage | Supabase Storage | 1 GB free; sufficient with client-side compression (target <300 KB/image) |
| Image compression | browser-image-compression (npm) | Compress to max 1024px / ~300 KB before upload |
| Barcode decoding | Quagga2 (in-browser) | Decodes EAN-13 / UPC-A from camera stream client-side; no server round-trip |
| Barcode lookup | UPCitemdb (primary), optional Barcode Spider, then Open Food Facts | Proxied through FastAPI; provider keys stay server-side |
| Frontend hosting | Vercel | Best native integration with GitHub; zero-config monorepo subdirectory support |
| Backend hosting | Render | Native GitLab/GitHub support; monorepo root-directory setting per service |
| Repo hosting | GitHub | Chosen over GitLab: Vercel's GitHub integration is native and zero-config; GitLab requires manual CI/CD wiring for Vercel |
| Repo structure | Monorepo (`frontend/` + `backend/`) | Single place for issues, PRs, CI/CD; both Vercel and Render support subdirectory deployments |

---

## Repository structure

```
puzzlevault/
├── frontend/                  ← Vercel root dir
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
├── backend/                   ← Render root dir
│   ├── app/
│   │   ├── routers/
│   │   ├── dependencies.py    ← JWT validation
│   │   └── main.py
│   ├── requirements.txt
│   └── main.py
├── docs/
│   ├── DECISIONS.md           ← this file
│   ├── TICKETS.md             ← all 92 tasks
│   └── SCHEMA.md              ← database schema
├── .github/
│   └── workflows/
│       ├── ci.yml             ← lint + typecheck on PR
│       ├── deploy-frontend.yml
│       └── deploy-backend.yml
└── README.md
```

---

## Architecture

```
User (PWA)
    │
    ├── Auth SDK (direct) ──────────────────────► Supabase Auth
    │
    ├── REST + JWT ──────────────────────────────► FastAPI (Render)
    │                                                   │
    │                                          ┌────────┴────────┐
    │                                    supabase-py        UPCitemdb API
    │                                          │
    │                                     Supabase
    │                                  ┌────┬────┬────┐
    │                               Auth   DB  Storage
    │
    └── In-browser ────────────────────► Quagga2 (barcode decode)
```

**Key architecture decisions:**
- FastAPI validates Supabase JWTs via a shared dependency — no session state on the server
- Barcode decoding happens entirely in-browser (Quagga2); only the barcode number hits the server for metadata lookup
- Timer is client-side only while running (Zustand + localStorage); committed to DB only on stop/pause
- `total_seconds` on the puzzles table is a materialized aggregate updated after each session ends — avoids JOIN on every list render
- Row-Level Security (RLS) enforced at the Supabase level for all tables and storage buckets
- Purchase price stored as-entered with its currency — no base currency conversion in v1; cross-currency aggregation deferred to a future epic
- `piece_count` is always the manufacturer's original count and never changes; `missing_pieces` is a separate counter on top of it

---

## Data model

### Tables

**puzzles**
```
id                    uuid PK
user_id               uuid FK → auth.users
title                 text
brand                 text
piece_count           integer   -- manufacturer original, never modified
missing_pieces        integer   -- default 0
missing_pieces_notes  text      -- free text e.g. "2 blue edge pieces"
purchase_price        numeric(10,2)
purchase_currency     text      -- 'USD' | 'INR' | 'NOK' | 'EUR'
barcode               text
status                text      -- 'owned' | 'in_progress' | 'completed'
image_url             text
total_seconds         integer   -- materialized sum of all sessions
completed_at          timestamptz
created_at            timestamptz
```

**tags**
```
id        uuid PK
user_id   uuid FK → auth.users
name      text
color     text  -- hex string
```

**puzzle_tags** (junction)
```
puzzle_id   uuid FK → puzzles
tag_id      uuid FK → tags
```

**sessions**
```
id               uuid PK
puzzle_id        uuid FK → puzzles
started_at       timestamptz
ended_at         timestamptz
duration_seconds integer
```

**wishlist**
```
id          uuid PK
user_id     uuid FK → auth.users
title       text
brand       text
piece_count integer
barcode     text
image_url   text
notes       text
added_at    timestamptz
```

**profiles**
```
id                 uuid PK FK → auth.users
display_name       text
preferred_currency text  -- 'USD' | 'INR' | 'NOK' | 'EUR', default 'NOK'
updated_at         timestamptz
```

### RLS rules (all tables)
- SELECT / INSERT / UPDATE / DELETE: `user_id = auth.uid()`
- Sessions inherit access via puzzle ownership check
- Storage: users can only read/write files under their own `user_id/` path prefix

---

## Feature design notes

### Barcode scanner
1. Quagga2 opens camera stream in-browser
2. Decodes EAN-13 or UPC-A barcode
3. Frontend POSTs barcode to `POST /barcode/lookup` on FastAPI
4. FastAPI queries UPCitemdb; falls back to Open Food Facts if no result
5. Returns `{ title, brand, piece_count, image_url }` or empty
6. Pre-fills the add-puzzle form; user can edit before saving
7. If lookup fails entirely → blank manual form with barcode pre-filled

### Timer
1. User selects a puzzle and taps "Start"
2. Frontend calls `POST /sessions` → gets session ID back
3. Zustand store starts a `setInterval` tick; elapsed seconds stored in memory + localStorage
4. On "Stop" or "Pause" → `PATCH /sessions/:id` with `ended_at` + `duration_seconds`
5. FastAPI recalculates and patches `total_seconds` on the puzzle record
6. On app reload: if localStorage has an active session, restore the running timer

### Randomizer
1. User opens Randomizer screen; optional filters: status, piece count range, tags
2. Frontend calls `POST /randomizer` with filter params
3. FastAPI fetches eligible puzzles and applies weighted random selection (lower `total_seconds` = higher probability)
4. Returns one puzzle
5. Frontend shows "reveal card" with image and details
6. User can "Re-roll" (repeat step 2-5) or "Start this one" (opens timer for that puzzle)

### Wishlist → Library promotion
- `POST /wishlist/:id/promote` copies the wishlist record into the puzzles table with `status = 'owned'` and deletes the wishlist row

### Price tracking
- Manual entry only in v1 — no auto-fetch from retailer sites (fragile, no reliable API)
- Stored as `purchase_price numeric(10,2)` + `purchase_currency text` on the puzzle row
- Supported currencies: USD, INR, NOK, EUR
- User's preferred display currency stored in `profiles.preferred_currency` (default: NOK)
- No cross-currency conversion in v1; total collection value shown only when all puzzles share the same currency, otherwise per-puzzle display only
- Auto-fetch from manufacturer/retailer deferred to a future epic

### Missing pieces
- `piece_count` = manufacturer's original count, set on creation, never changed
- `missing_pieces` = integer count of missing pieces, default 0
- `missing_pieces_notes` = free text for specifics ("2 blue edge pieces", "corner piece from bag 3")
- UI shows a warning badge on puzzle cards and detail page when `missing_pieces > 0`

---

## Hosting & deployment

| Service | Platform | Trigger |
|---|---|---|
| Frontend | Vercel | Push to `main` → auto-deploy (native GitHub integration) |
| Backend | Render | Push to `main` → auto-deploy (root dir = `backend/`) |
| CI | GitHub Actions | PR opened → lint + typecheck both packages |

**Monorepo deploy behaviour:**
- Vercel watches `frontend/**` — changes outside that path don't trigger a frontend deploy
- Render watches `backend/**` — changes outside that path don't trigger a backend deploy

---

## Explicitly out of scope (v1)

- Pagination (personal inventory, not thousands of items)
- Email / push notifications
- Social or sharing features
- Dark mode toggle (respects system preference via Tailwind `dark:` classes automatically)
- Admin panel
- Multi-user / family sharing
- Offline-first data sync (service worker caches the shell only)
- Auto-fetching puzzle prices from retailer websites
- Cross-currency collection value aggregation
- Tracking which specific pieces are missing (count + notes only)
