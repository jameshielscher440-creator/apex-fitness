# Apex

**Unified, local-first training + nutrition app.** One Next.js app combining evidence-based hypertrophy training with adherence-neutral adaptive nutrition. Dark-mode, mobile-first, no account, no cloud sync.

This is a clean merge of:
- **Loadline** (training) → preserved SQLite/Prisma data + routes, and
- **Trendline** (nutrition) → preserved local-first nutrition + persistence,

into **Apex** at `C:\Users\james\apex`. Original `C:\Users\james\loadline` and `C:\Users\james\trendline` are left untouched.

## Navigation

Unified shell with three seamless sections (desktop sidebar + mobile bottom nav):

1. **Training** — Dashboard, Splits & Programs, Exercises, Volume & Strength, History, active session, custom workouts
2. **Nutrition** — Today (food timeline + macros), Trend & Energy (scale vs smoothed trend + dynamic TDEE), Weekly Check-in (Coached/Collaborative/Manual, Cut/Maintain/Bulk), Food & Recipes
3. **Overview / Readiness** (`/overview`) — combined weekly snapshot: training volume vs. calorie/protein adherence + trend-weight rate; adherence-neutral

## Training science (Jeff Nippard style)

- **Double progression + RPE:** target sets, rep range, RPE targets, rest seconds, execution/tempo cues; previous performance; guidance “hit top of range at target RPE → increase weight next session.”
- **Estimated 1RM** (Epley `weight × (1 + reps/30)`) + clean PR highlighting; warm-ups excluded from volume/PRs.
- **Smart exercise improvements & swaps:** `/exercises` + in-session **Exercise Audit / Swap Suggestions**; categorized alternatives by movement pattern, joint comfort, stretch bias; push/pull & quad/hamstring imbalance flags; optional, nothing forced.
- **Weekly muscle volume landmarks:** hard working sets excluding warm-ups vs MEV/MAV/MRV; **direct + indirect** contributions (`counts` + `indirectCounts`).
- **Rest timer** auto-start, ±15s, persists.

## Nutrition science (MacroFactor style)

- **Trend weight:** daily scale + smoothed EMA trend; noise filtered.
- **Dynamic TDEE:** estimated from energy intake + trend-weight change; rolling windows; stabilized; `7700 kcal/kg`.
- **Adaptive targets:** protein g/kg, fat floor, remaining carbs; Cut/Maintain/Bulk; `-0.5%…+0.5%`; Coached/Collaborative/Manual; weekly carb cycling; goal ETA.
- **Weekly check-in:** review → energy → adjust; persists history.
- **Logging:** food search; serving/gram; quick-add; copy meal/day; custom recipe builder with cooked weight + per-gram macros; fiber + micros (sodium, potassium, iron, calcium, vitamin D); contributors.
- **Smart meal & macro improver:** protein distribution, calorie gap, fiber/micros, swaps/add-ons; strictly adherence-neutral.
- **Adherence-neutral:** no red/shame; no “punishment/compensation”; targets inform only.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Recharts · Lucide · Geist
**Training persistence:** Prisma 6 + SQLite (`prisma/dev.db`, `DATABASE_URL`)
**Nutrition persistence:** versioned `localStorage` key `trendline.state.v1`

## Run

Requires Node.js 20+ (tested on Node 26). On Windows/PowerShell, use `npm.cmd` and add node to PATH:

```powershell
cd C:\Users\james\apex
$env:Path = "C:\Program Files\nodejs;$env:Path"

npm install
npm run setup          # prisma generate + db push + seed  (first run; existing DB data preserved unless you choose db:reset)
npm run dev            # or: npm run dev -- -p 3000
```

Open **http://localhost:3000**. Single merged app on one port; original duplicate servers on 3000/3001 should not also be running.

### Non-destructive notes
- `npm run setup` (`prisma db push` + seed) and `npm run db:reset` (`prisma db push --force-reset` + seed) only affect the **merged** `apex` DB; they do **not** touch original `loadline`/`trendline` folders.
- To preserve an existing merged `prisma/dev.db`, skip `setup`; run `npm exec prisma generate` + `npm run db:push` (non-reset) + `npm run dev`.
- Nutrition reset in app; clear `trendline.state.v1`.

### Scripts

| Script | What |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm start` | Serve production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:push` | Apply Prisma schema (non-reset) |
| `npm run db:seed` | Seed training DB (destructive sample) |
| `npm run db:reset` | Force-reset + seed training DB |
| `npm run db:studio` | Prisma Studio |
| `npm run setup` | Generate client + push + seed |

## Where things live

```
src/app/
  page.tsx                 # Training dashboard
  programs/ exercises/ analytics/ history/ session/[id] workouts/   # Training routes
  nutrition/               # /nutrition Today + trends + coach + foods
  overview/                # combined readiness
  trends/ coach/ foods/    # redirects to /nutrition/* (back-compat)
  actions.ts               # training server actions
src/components/
  app-shell.tsx brand.tsx  # unified shell
  workout-logger.tsx rest-timer.tsx exercise-audit.tsx ...         # training
  nutrition/               # app-provider + pages + sheets + SmartMealImprover
src/lib/
  data.ts types.ts constants.ts utils.ts                           # training (Prisma)
  double-progression.ts exercise-swaps.ts                          # training science
  nutrition/               # types constants dates format foods nutrition seed
prisma/schema.prisma prisma/seed.mjs                               # training seed
```

## Customize

- **Training exercises:** add in `/exercises` or seed; **swaps:** `SWAP_CATALOG` in `src/lib/exercise-swaps.ts`.
- **Volume landmarks:** `HYPERTROPHY_LANDMARKS` / `ZONE_META` in `src/lib/constants.ts`.
- **Nutrition foods:** `SEED_FOODS` in `src/lib/nutrition/foods.ts`.
- **Nutrition targets/TDEE:** `src/lib/nutrition/nutrition.ts`; seed `src/lib/nutrition/seed.ts`.
- **Theme:** `#0D0F12` / `#161920` tokens in `src/app/globals.css`.
- **Persistence:** training `src/lib/prisma.ts` + server actions; nutrition `src/components/nutrition/app-provider.tsx`.
