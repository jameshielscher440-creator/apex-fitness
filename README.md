# Apex

**Unified, offline-first training + nutrition app.** One Next.js app combining evidence-based hypertrophy training with adherence-neutral adaptive nutrition. Dark-mode, mobile-first, installable PWA, optional Supabase sync.

This is a merge of:
- **Loadline** (training), and
- **Trendline** (nutrition),

into **Apex** at `C:\Users\james\apex`. The original `loadline` and `trendline` folders are left untouched.

## Navigation

Unified shell with three seamless sections (desktop sidebar + mobile bottom nav):

1. **Training** — Dashboard, Splits & Programs, Exercises, Volume & Strength, History, active session, custom workouts
2. **Nutrition** — Today (food timeline + macros), Trend & Energy, Weekly Check-in, Food & Recipes
3. **Overview / Readiness** (`/overview`) — combined weekly snapshot: training volume vs. calorie/protein adherence + trend-weight rate; adherence-neutral

## Training science

- **Double progression + RPE:** target sets, rep range, RPE targets, rest seconds, execution/tempo cues; previous performance.
- **Estimated 1RM** (Epley) + PR highlighting; warm-ups excluded from volume/PRs.
- **Smart exercise improvements & swaps:** `/exercises` + in-session Exercise Audit / Swap Suggestions; optional, nothing forced.
- **Weekly muscle volume landmarks:** hard working sets vs MEV/MAV/MRV; direct + indirect contributions.
- **Rest timer** auto-start, ±15s, persists across screen locks.
- **Focus and AI split generators** produce real, activatable, editable programs.

## Nutrition science

- **Trend weight:** daily scale + smoothed EMA trend; noise filtered.
- **Dynamic TDEE:** estimated from intake + trend-weight change; stabilized; `7700 kcal/kg`.
- **Adaptive targets:** protein g/kg, fat floor, remaining carbs; Cut/Maintain/Bulk; Coached/Collaborative/Manual; weekly carb cycling.
- **Weekly check-in:** review → energy → adjust; persists history.
- **Logging:** food search; serving/gram; quick-add; copy meal/day; custom recipe builder with cooked weight, full ingredients and numbered cooking steps.
- **Adherence-neutral:** no red/shame; targets inform only.

## Persistence and sync

- **Training:** versioned client store in `localStorage` (`apex.training.v2`) + IndexedDB (`apex-offline`), with per-record `updatedAt` timestamps and tombstones. Every set is saved synchronously before navigation.
- **Nutrition:** versioned client store in `localStorage` (`trendline.state.v1`) + IndexedDB, with tombstones for deleted entries/recipes and timestamps on recipe edits.
- **Optional cloud sync:** Supabase table `public.user_app_state`, one JSON row per domain (`training`, `nutrition`, `focus`). Sync is pull → per-record merge → push, on `online`, `visibilitychange`, auth restore, and every 60s. Dirty flags persist in `apex.sync.queue.v1`.
- **Legacy data:** Prisma/SQLite is import/seed-only. On first load, `/api/training/legacy-export` bridges an existing local SQLite DB into the client store. Vercel starts from the shipped seed catalog (`src/lib/apex/seed-catalog.json`).

### Cloud sync setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL Editor (table + RLS policies).
3. Add environment variables locally and in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Sign in from **Settings → Cloud sync**. The first sign-in with existing cloud data offers **Merge (default)**, **Cloud wins**, or **This device wins**.

## AI split generation

- Server route `POST /api/ai/split` uses `OPENAI_API_KEY` (or `AI_API_KEY`), `OPENAI_BASE_URL`, `OPENAI_MODEL` with a timeout and validation.
- If no key is configured or the provider fails/times out, the client generates a deterministic valid local split. Activation always persists to the client store and Supabase — never to SQLite.

```env
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1/chat/completions
OPENAI_MODEL=gpt-4o-mini
```

## PWA / offline

- `public/manifest.webmanifest`, `public/sw.js`, generated icons, and iOS home-screen metadata.
- The service worker caches the app shell and static route shells. Query-param detail views (`/session/live?session=…`, `/history/view?id=…`, `/programs/view?id=…`) share the cached shell, so they open offline.
- Service worker registration is production-only. To test offline locally:

```powershell
cd C:\Users\james\apex
$env:Path = "C:\Program Files\nodejs;$env:Path"
npm run build
npm start
```

Open `http://localhost:3000`, load each main screen once, then stop the server (or go offline) and reload. Logged sets persist and the sync badge shows pending changes until reconnect.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Recharts · Lucide · Geist
**Training + nutrition persistence:** client store (localStorage + IndexedDB) with optional Supabase sync
**Legacy training import:** Prisma 6 + SQLite (`prisma/dev.db`)

## Run

Requires Node.js 20+ (tested on Node 26). On Windows/PowerShell, use `npm.cmd` and add Node to PATH:

```powershell
cd C:\Users\james\apex
$env:Path = "C:\Program Files\nodejs;$env:Path"

npm install
npm run dev            # http://localhost:3000
```

The app works without a database. To import legacy local SQLite data, keep `prisma/dev.db` and run `npm exec prisma generate` (or `npm run setup` once).

### Scripts

| Script | What |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:push` | Apply Prisma schema (legacy only) |
| `npm run db:seed` | Seed legacy training DB |
| `npm run db:reset` | Force-reset + seed legacy training DB |
| `npm run db:studio` | Prisma Studio |

## Where things live

```
src/app/
  page.tsx                         # Training dashboard
  programs/ exercises/ analytics/ history/ workouts/ training/
  session/live/                    # offline-safe session logger (query param)
  session/[id]/                    # deep-link wrapper
  history/view/ programs/view/     # offline-safe detail views
  nutrition/ overview/ settings/
  api/ai/split/                    # optional server AI route
  api/training/legacy-export/      # one-time SQLite bridge
src/components/
  apex-provider.tsx                # training client store + mutations
  workout-logger.tsx rest-timer.tsx exercise-audit.tsx
  sync-provider.tsx sync-status-badge.tsx account-sync-card.tsx
  nutrition/                       # nutrition provider + pages + sheets
src/lib/
  apex/                            # types, store, mutations, selectors, seed catalog
  sync-engine.ts                   # pull → merge → push + tombstones
  idb.ts supabase.ts ai-assistant.ts
  nutrition/                       # types constants foods nutrition seed
public/
  manifest.webmanifest sw.js icon-*.png
supabase/schema.sql
```

## Customize

- **Training exercises:** add in `/exercises` or edit the seed catalog; swaps in `src/lib/exercise-swaps.ts`.
- **Volume landmarks:** `HYPERTROPHY_LANDMARKS` / `ZONE_META` in `src/lib/constants.ts`.
- **Nutrition foods:** `SEED_FOODS` in `src/lib/nutrition/foods.ts`.
- **Nutrition targets/TDEE:** `src/lib/nutrition/nutrition.ts`; seed `src/lib/nutrition/seed.ts`.
- **Theme:** `#0D0F12` / `#161920` tokens in `src/app/globals.css`.
