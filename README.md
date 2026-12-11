# CACIALKA

A personal workout tracker built for the iPhone: fast set-by-set logging with a rest timer, an exercise library with real photos,
routines, a training calendar, automatic personal records, an interactive front/back muscle map, progress charts and a training journal.

**Live:** https://cacialka.vercel.app · works offline · installable on the Home Screen · no account, no tracking — your data stays on your phone.

<p align="center">
  <img src="cacialka/docs/screenshots/home.jpg" width="200" alt="Home: today's workout and this week">
  <img src="cacialka/docs/screenshots/logger.jpg" width="200" alt="Workout logger with completed sets and the rest timer">
  <img src="cacialka/docs/screenshots/summary.jpg" width="200" alt="Workout summary with new personal records">
  <img src="cacialka/docs/screenshots/library.jpg" width="200" alt="Exercise library with real photos and muscle filters">
</p>
<p align="center">
  <img src="cacialka/docs/screenshots/exercise.jpg" width="200" alt="Exercise page with start and finish photos">
  <img src="cacialka/docs/screenshots/anatomy.jpg" width="200" alt="Interactive muscle map with weekly training activity">
  <img src="cacialka/docs/screenshots/calendar.jpg" width="200" alt="Calendar with planned, completed and missed workouts">
  <img src="cacialka/docs/screenshots/progress.jpg" width="200" alt="Progress overview and weekly report">
</p>

## Features

| Area | What it does |
|---|---|
| **Workout logger** | Set · Previous · kg · Reps · RPE · ✓ table; completed sets turn green; one tap repeats last time's numbers; warm-up sets; add / duplicate / delete sets; add, remove and drag-reorder exercises; notes per exercise and per workout; screen stays awake |
| **Progression targets** | Double progression from your rep range: once every set hits the top of the range it suggests the next weight (+2.5 kg barbell/machine, +2 kg dumbbells, +5 lb in lb mode) back at the bottom of the range, otherwise one more rep per set; **Apply** fills the sets in |
| **Rest timer** | Starts when a set is ticked; −15 / +15 / Skip; per-exercise rest; sound, and an optional notification when the app is in the background |
| **Exercise library** | 51 built-in exercises (46 with real start/finish photos, 1 with a start/finish drawing); tap any exercise for a quick-look popup with the movement, muscles and steps, two-column cards, muscle-figure filters, search, filters (equipment, type, movement pattern, secondary muscles), sorting, saved exercises, recently performed; create / edit / delete your own, with your own photo |
| **3D demonstrations** | Every built-in exercise shows a realistic 3D body (Quaternius base model, CC0) doing the movement on a loop, with the worked muscles in red and assisting muscles darker red, map-style seams between muscles, and the equipment. Pre-rendered, so it plays like a GIF; still image on cards |
| **Exercise animations** | All 51 built-in exercises have an original animated demonstration in the same anatomy style as the muscle map (dark muscle regions, worked muscles in red) moving through the rep (start → finish → start) with the main muscle in red and assisting muscles in pink, plus simple equipment. Switch to real photos where available; still diagrams on cards; respects reduced motion |
| **Routines** | Templates with sets, rep targets, weight, RPE, rest and notes; create, edit, duplicate, delete, reorder; start in one tap; save any workout as a routine |
| **Preloaded program** | 4-day upper/lower split — Upper 1 (Mon), Lower 1 (Tue), Upper 2 (Thu), Lower 2 (Fri) — scheduled for 8 weeks |
| **Calendar** | Month and week views: completed, planned, missed and rest days; schedule, move, start or log a workout on any day |
| **Personal records** | Detected automatically on finish: heaviest weight, most reps, estimated 1RM (Epley), best session volume, best per rep range (1–3 / 4–6 / 7–10 / 11–15). Warm-ups and unticked sets never count; a first performance is a baseline |
| **Muscle map** | SVG front/back anatomy; tap a muscle for sets, exercises, days trained, volume, last trained date and history; this week / 7 days / 30 days / custom range. Shown as *estimated* training activity from exercise→muscle mappings |
| **Progress** | All-time totals, week streaks, weekly report vs the week before, 8-week volume chart, per-exercise charts (e1RM, weight, reps, volume) |
| **Bodyweight** | Log once a day, 30-day change and a trend chart |
| **Journal** | General, workout and exercise notes in one searchable, timestamped list |
| **Safety** | Every delete / remove / discard asks "Are you sure…?" with green Yes and red No; icon buttons show what they do on hover |
| **Your data** | kg / lb display, JSON backup + import, CSV export of every set, erase all |

## Stack

| Layer | Technology | Version | Why |
|---|---|---|---|
| UI | [React](https://react.dev) | 18.3.1 | Component UI |
| Language | [TypeScript](https://www.typescriptlang.org) | 5.9.3 | Strict typing across data and UI |
| Build / dev server | [Vite](https://vitejs.dev) + `@vitejs/plugin-react` | 5.4.21 / 4.7.0 | Fast dev server, static production build |
| Styling | [Tailwind CSS](https://tailwindcss.com) + PostCSS + Autoprefixer | 3.4.19 / 8.5.34 / 10.7.1 | Design tokens, dark theme, iPhone safe areas |
| Routing | [React Router](https://reactrouter.com) (`HashRouter`) | 6.30.6 | Works on any static host without rewrites |
| Database | [Dexie](https://dexie.org) over IndexedDB + `dexie-react-hooks` | 4.4.7 / 1.1.7 | Local-first, single source of truth, live queries |
| Charts | [Recharts](https://recharts.org) (lazy-loaded) | 2.15.4 | Progress and volume charts |
| Icons | [Lucide](https://lucide.dev) | 0.460.0 | Consistent line icons |
| Anatomy | Hand-drawn SVG (`src/components/Body.tsx`) | — | Tappable, mirrored muscle regions |
| Exercise animations | Original procedural SVG rig (`src/animation/`) | — | Keyframes + inverse kinematics; no external assets |
| 3D exercise loops | [Three.js](https://threejs.org) (build-time only) + Quaternius base model (CC0) | 0.187.0 | Every exercise pre-rendered as a looping 3D "GIF" (`npm run render:3d`); the phone just plays a sprite sheet |
| Offline / install | Web App Manifest + hand-written service worker | — | PWA: Home Screen app, offline use |
| Device APIs | Screen Wake Lock, Notifications, Web Audio, Vibration | — | Gym-friendly logging and rest alerts |
| Unit tests | [Vitest](https://vitest.dev) + `fake-indexeddb` | 2.1.9 / 6.2.9 | Stats, PR detection, muscle activity, streaks, seed, photos |
| End-to-end tests | [Playwright](https://playwright.dev) (WebKit, iPhone 390×844) | 1.63.0 | Every core flow in a real browser engine |
| Hosting | [Vercel](https://vercel.com) | — | Static deploy |
| Exercise photos | [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | — | Real photos, public domain (Unlicense), hand-picked |

No backend, no environment variables, no API keys.

## Project layout

```
cacialka/
├── app/                      # the web app
│   ├── src/
│   │   ├── pages/            # one file per screen (Home, Logger, Library, Progress, …)
│   │   ├── animation/        # exercise animation rig (kinematics, IK) and one entry per exercise
│   │   ├── components/       # Body (anatomy SVG), ExerciseAnimation, ExerciseVisual, ui kit, charts
│   │   ├── lib/              # actions (all writes), stats (PRs, e1RM, muscle activity), rest timer, units
│   │   ├── db/               # Dexie schema and types
│   │   └── data/             # seeded exercises, the 4-day program, photo list
│   ├── public/               # manifest, icons, service worker, exercises/<id>/{0,1}.jpg
│   ├── tests/                # Vitest unit tests
│   └── e2e/                  # Playwright end-to-end tests
├── docs/screenshots/         # images in this README
├── ASSETS_LICENSES.md        # source and licence of every visual asset and library
├── BRIEF.md                  # product brief
└── HANDOFF.md                # design notes and the training program
```

## Run locally

Requires Node.js 18+.

```bash
cd cacialka/app
npm install
npm run dev                      # http://localhost:5173  (add -- --host to open it on your phone over Wi-Fi)
```

## Test and build

```bash
npm test                         # unit tests
npx playwright install webkit    # once
npm run test:e2e                 # builds, serves, runs every core flow at iPhone size
npm run build                    # type-check + production build into dist/
npm run preview                  # serve the build on http://localhost:4173
```

## Deploy

The Vercel project is connected to this repository with **Root Directory `cacialka/app`** (framework Vite, build `npm run build`, output `dist`):
**every push to `main` deploys to https://cacialka.vercel.app automatically.**
To set it up elsewhere: Vercel → New Project → import this repository → Root Directory `cacialka/app`.

## Install on iPhone

Open the site in Safari → Share → **Add to Home Screen**. The Home Screen app runs full screen, works offline and can send rest notifications.

## Data

Everything is stored in IndexedDB on the device. Weights are stored in kg (lb is display-only).
Use **You → Backup (JSON)** regularly — clearing Safari website data erases the app's data. **Import backup** restores it; **History (CSV)** exports every set.

## Credits

Full list of sources and licences: [`cacialka/ASSETS_LICENSES.md`](cacialka/ASSETS_LICENSES.md).
The exercise animations, the muscle map and the app icon are original work made for this app.

Exercise photos from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), released into the public domain under the Unlicense.
Hanging leg raise illustration by a [wger.de](https://wger.de/en/exercise/979/view/) contributor, licensed
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); split into start and finish images (`cacialka/app/public/exercises/hanging-leg-raise/`, same licence).
