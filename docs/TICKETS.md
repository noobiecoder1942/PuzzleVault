# PuzzleVault — Task list

92 tasks across 9 epics. Tick off as you go.
Each ticket is scoped to a single PR / deployable unit.

---

## INFRA — Infrastructure & setup

- [x] PV-001 · Create GitHub monorepo with `frontend/` and `backend/` and `docs/` directories
- [x] PV-002 · Scaffold React 19 + Vite PWA project in `frontend/`
- [x] PV-003 · Scaffold FastAPI project with folder structure in `backend/`
- [x] PV-004 · Add `.env.example` files for both frontend and backend
- [x] PV-005 · Configure ESLint + Prettier for frontend
- [x] PV-006 · Configure Ruff + Black for backend
- [x] PV-007 · Set up GitHub Actions CI — lint and typecheck on PR
- [x] PV-008 · Connect `frontend/` to Vercel and configure root directory
- [x] PV-009 · Connect `backend/` to Render and configure root directory
- [x] PV-010 · Wire environment variables in Vercel and Render dashboards

## DB — Database

- [x] PV-011 · Create Supabase project and save connection credentials
- [x] PV-012 · Write migration: profiles table with `preferred_currency` (default NOK)
- [x] PV-013 · Write migration: puzzles table with all core fields including `missing_pieces`, `missing_pieces_notes`, `purchase_price`, `purchase_currency`
- [x] PV-014 · Write migration: tags and puzzle_tags junction table
- [x] PV-015 · Write migration: sessions table for timer tracking
- [x] PV-016 · Write migration: wishlist table
- [x] PV-017 · Enable RLS and write per-user policies for all tables
- [ ] PV-018 · Create Supabase Storage bucket for puzzle images
- [ ] PV-019 · Write storage RLS policy — users can only access own files
- [ ] PV-020 · Seed local dev DB with sample puzzle data
- [ ] PV-089 · Write migration: add `preferred_currency` column to profiles (default NOK)

## AUTH — Authentication

- [x] PV-021 · Enable email + Google OAuth providers in Supabase Auth
- [x] PV-022 · Install and configure Supabase JS client in frontend
- [x] PV-023 · Build login page with magic link and Google sign-in
- [x] PV-024 · Build auth callback route handler
- [ ] PV-025 · Implement auth context / session listener in React
- [x] PV-026 · Add protected route wrapper component
- [x] PV-027 · Build sign-out button and clear session on logout
- [x] PV-028 · Validate Supabase JWT in FastAPI dependency

## API — Backend API

- [x] PV-029 · Add CORS middleware with Vercel domain whitelist
- [x] PV-030 · Install supabase-py and create shared DB client
- [x] PV-031 · `GET /puzzles` — list puzzles for authenticated user
- [x] PV-032 · `POST /puzzles` — create puzzle record
- [x] PV-033 · `GET /puzzles/:id` — fetch single puzzle with tags
- [x] PV-034 · `PATCH /puzzles/:id` — update puzzle fields
- [x] PV-035 · `DELETE /puzzles/:id` — soft delete puzzle
- [x] PV-036 · `POST /puzzles/:id/tags` — attach tag to puzzle
- [x] PV-037 · `DELETE /puzzles/:id/tags/:tagId` — detach tag
- [ ] PV-038 · `GET` / `POST` / `DELETE /tags` — manage user tag library
- [ ] PV-039 · `GET /wishlist` — list wishlist items
- [ ] PV-040 · `POST /wishlist` — add item to wishlist
- [ ] PV-041 · `POST /wishlist/:id/promote` — move wishlist item to puzzles
- [ ] PV-042 · `DELETE /wishlist/:id` — remove wishlist item
- [ ] PV-043 · `POST /sessions` — start a new timer session
- [ ] PV-044 · `PATCH /sessions/:id` — stop session and write duration
- [ ] PV-045 · `GET /sessions/:puzzleId` — list sessions for a puzzle
- [x] PV-046 · `POST /barcode/lookup` — proxy barcode to UPCitemdb + fallback
- [ ] PV-047 · `POST /randomizer` — weighted random puzzle suggestion endpoint
- [ ] PV-048 · `POST /images/upload-url` — return signed Supabase Storage URL
- [x] PV-094 · Add pytest run to Github actions

## UI — Frontend core

- [x] PV-049 · Install shadcn/ui and configure Tailwind theme tokens
- [x] PV-050 · Build app shell with bottom nav bar (mobile-first)
- [x] PV-051 · Build puzzle library grid view with status filter tabs
- [ ] PV-052 · Build puzzle library list view toggle
- [ ] PV-053 · Build puzzle detail page — info, tags, session history
- [x] PV-054 · Build add puzzle form (manual entry)
- [ ] PV-055 · Build image upload with client-side compression
- [ ] PV-056 · Build tag manager — create, color, delete tags
- [ ] PV-057 · Build inline tag selector on puzzle form and detail
- [ ] PV-058 · Build wishlist page with add and promote actions
- [ ] PV-059 · Build settings page — profile display name and preferred currency
- [x] PV-095 · Choose and order barcode providers in profile settings
- [ ] PV-060 · Wire TanStack Query for all API calls with loading states
- [ ] PV-061 · Add toast notifications for all mutations
- [ ] PV-090 · Add price and missing pieces fields to add/edit puzzle form
- [ ] PV-091 · Show "X pieces missing" warning badge on puzzle card and detail page
- [ ] PV-092 · Show purchase price in user's preferred currency on puzzle detail
- [x] PV-093 · Create landing page for marketing and update auth callbacks
- [x] PV-096 · Allow manual barcode lookup from the add puzzle form

## SCAN — Barcode scanner

- [x] PV-062 · Install Quagga2 and create barcode scanner component
- [x] PV-063 · Request camera permission and handle denial gracefully
- [x] PV-064 · Decode EAN-13 / UPC-A from live camera stream
- [x] PV-065 · Call `POST /barcode/lookup` on successful decode
- [x] PV-066 · Pre-fill add puzzle form with API lookup result
- [x] PV-067 · Show manual entry fallback when lookup returns nothing
- [x] PV-068 · Add scan entry point button to library and add screens

## TIMER — Puzzle timer

- [ ] PV-069 · Create Zustand store for active session state
- [ ] PV-070 · Persist active session to localStorage on every tick
- [ ] PV-071 · Build timer UI — start, pause, stop controls
- [ ] PV-072 · Call `POST /sessions` on start, `PATCH /sessions` on stop
- [ ] PV-073 · Display total time spent on puzzle detail page
- [ ] PV-074 · Show session history list on puzzle detail page
- [ ] PV-075 · Restore in-progress timer on app reload from localStorage

## RAND — Randomizer

- [ ] PV-076 · Build randomizer trigger UI with filter panel
- [ ] PV-077 · Add filter controls — status, piece count range, tags
- [ ] PV-078 · Call `POST /randomizer` with filters on trigger
- [ ] PV-079 · Build puzzle reveal card with image and details
- [ ] PV-080 · Add re-roll and "start this one" actions on reveal

## PWA — PWA & polish

- [ ] PV-081 · Configure vite-plugin-pwa with manifest and icons
- [ ] PV-082 · Write service worker cache strategy for offline shell
- [ ] PV-083 · Add install prompt handling for iOS and Android
- [ ] PV-084 · Audit and fix mobile touch targets (min 44px)
- [ ] PV-085 · Test and fix layout on 375px (iPhone SE) viewport
- [ ] PV-086 · Add GitHub Actions CD step — deploy to Vercel on merge to main
- [ ] PV-087 · Add GitHub Actions CD step — deploy to Render on merge to main
- [ ] PV-088 · Run Lighthouse PWA audit and fix any failures

---

## Progress

Update this manually as you go, or grep for `- [x]` to count completions.

```
Total:     93
Done:       0
Remaining: 93
```
