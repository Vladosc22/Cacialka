# CACIALKA

Personal workout tracker: Hevy-style logger with rest timer, editable exercise library, routines, calendar,
automatic PRs, an interactive front/back muscle map, progress charts and a training journal.
Mobile-first (built for iPhone Safari), installable as a PWA, works offline. No account, no backend, no API keys.

## Run locally

```bash
cd app
npm install
npm run dev          # http://localhost:5173
```

Checks:

```bash
npm test             # unit tests (stats, PR detection, muscle activity, streaks, seed)
npx playwright install webkit   # once
npm run test:e2e     # builds, serves, and runs every core flow in WebKit at 390×844 (2 tests)
npm run build        # type-check + production build into dist/
npm run preview      # serve dist/ on http://localhost:4173
```

To open it on your iPhone during development: `npm run dev -- --host`, then visit the printed network URL on the same Wi-Fi.

## Architecture

- **Vite + React 18 + TypeScript + Tailwind**, Lucide icons, Recharts (lazy-loaded with the Progress page).
- **Dexie / IndexedDB is the single source of truth.** `src/lib/data.tsx` keeps one live query per table;
  every screen derives from it, so finishing a workout updates history, calendar, stats, PRs and the muscle map at once.
- `src/db/types.ts` — normalized tables: exercises, favorites, routines, routineExercises, sessions,
  sessionExercises, sets, prs, calendar, notes, settings. Exercise→muscle relationships live on the exercise (primary + secondary).
- `src/lib/actions.ts` — every mutation (CRUD, start/finish workout, sets, scheduling, notes, backup import/export).
- `src/lib/stats.ts` — e1RM (Epley), previous performance, PR detection, muscle activity, weekly reports, streaks.
- `src/components/Body.tsx` — the SVG anatomy (front/back, one region set per muscle, mirrored halves).
- `src/pages/*` — one file per screen. Hash routing (`/#/library`) so the static build works on any host without rewrites.
- `public/sw.js` — small service worker: shell cached on install, assets cached as they load, network-first navigations.

Rules worth knowing:
- Warm-up sets (tap the set number → "Mark as warm-up") and unticked sets never count toward volume, stats or PRs.
- A first-ever performance of an exercise is a baseline, not a PR.
- Muscle activity is an *estimate*: primary-muscle sets count 1, secondary ½, scaled to sets per week
  (<4 light, <10 moderate, ≥10 high).
- Exercises used in logged workouts can't be deleted (it would break history); edit them instead.
- Weights are always stored in kg. **You → Weight unit** switches display and entry to lb without changing history.
- During a workout the screen stays on (Screen Wake Lock) so the phone doesn't lock between sets.
- Every control is at least 44px tall for one-handed use; below 360px wide the logger hides the Previous column (kg/reps hints still show last time).
- The logger suggests next-session targets (double progression from the rep range in your routine) with an **Apply** button.
- Bodyweight log with a trend chart under Progress (one entry per day, stored in kg).
- Reorder exercises by dragging (exercise ⋮ → Reorder exercises in a workout, or Reorder in the routine editor).
- **You → Notify when rest ends** sends a system notification if the app is in the background
  (iPhone: only the Home Screen app, iOS 16.4+, and iOS may delay it until you return because it pauses web apps).

Exercise photos: 46 built-in exercises show real start/finish photos (`public/exercises/<id>/`, listed in
`src/data/photos.ts`), hand-picked from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is released
into the public domain (Unlicense). Hanging leg raise uses a CC BY-SA 4.0 line drawing from wger.de (credited on its page).
Exercises without a clear photo, and custom exercises, show the muscle map;
a photo you upload always takes priority.

The owner's 4-day program (Upper 1 / Lower 1 / Upper 2 / Lower 2, Mon/Tue/Thu/Fri) and 49 exercises are seeded on first open.
No fake workout history is created. Change the app name in `src/config.ts`, `index.html` and `public/manifest.webmanifest`.

## Exercise animations

`src/animation/rig.ts` is a small 2D figure rig (side and front views, angles plus two-bone IK so hands stay on bars and
feet stay planted). `src/animation/library.ts` holds one entry per exercise id: the view, a start and a finish pose, and
simple equipment. `ExerciseAnimation` renders it, colouring the exercise's primary (red) and secondary (pink) muscles
from the exercise data, so muscle mapping never needs to be repeated. `ExerciseVisual` shows, in order of preference,
the user's own image or GIF, the animation, the public-domain photos, or the muscle map.

To add one: add an entry to `ANIMATIONS` keyed by the exercise id. Run `npm run dev` and open `/#/dev/animations`
(development only) to see every animation's start and finish side by side; `tests/animation.test.ts` checks that every
pose stays in frame and every built-in exercise has an animation.

Licences for all visual assets: `../ASSETS_LICENSES.md`.

## Data

Everything is stored in IndexedDB in the browser on the device. The app asks the browser for persistent storage,
but clearing Safari website data still erases it, so use **You → Backup (JSON)** regularly.
**History (CSV)** exports every set for spreadsheets. **Import backup** restores a JSON backup (it replaces the current data).

No environment variables are needed. There is no backend; cloud sync (e.g. Supabase) is not implemented.

## Deploy to Vercel

The build is a static site (`dist/`).

The project is connected to GitHub (`Vladosc22/Cacialka`) with **Root Directory `cacialka/app`**, so every push to `main`
deploys to production and every other branch gets a preview URL. Nothing to run by hand.

Setting it up from scratch: Vercel → New Project → import the repository → Root Directory `cacialka/app` → preset **Vite**
(build `npm run build`, output `dist`).

On the iPhone: open the URL in Safari → Share → **Add to Home Screen** for the full-screen app.
Data lives per browser/origin: the home-screen app and a Safari tab on another URL do not share data.
