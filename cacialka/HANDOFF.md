# CACIALKA — handoff for Claude Code

Read this file first, then `BRIEF.md` (the full product brief). Everything you need is in this folder.

## Folder contents

| Path | What it is |
|---|---|
| `BRIEF.md` | The complete product brief (app renamed from FORGE to **CACIALKA**). This is the spec. |
| `reference/library-1..6.png` | iPhone screenshots of the exercise library the owner wants to resemble. |
| `reference/logger-hevy.png` | Hevy workout logger — the reference for the logging screen. |
| `reference/starter-body-map-draft.png` | Render of the draft anatomy SVG in `starter/`. |
| `starter/` | Optional head start (Vite + React + TS + Tailwind + Dexie). Data layer and logic only — **no screens yet**. See "Starter status". |

## Owner

- Roman, 21, trains 4 days a week, uses an **iPhone** at the gym. Weight in **kg**.
- Wants answers in English or Romanian.
- Before turning on any of his installed-but-off skills/plugins/frameworks, list exactly which this project needs and which to skip, and **wait for his yes**.

## Design notes from the screenshots

**Exercise library (`reference/library-*.png`)**
- Near-black background (#000–#0a0a0b), cards in charcoal (~#1c1c20 image area, ~#26262b text area), radius ~16px.
- Header: `×` close, title "Add exercises", then search, filter and `+` (create) icons on the right.
- Under the header: a **horizontally scrolling row of muscle filters**. Each is a small light-gray body figure with the target muscle in red; the first item is a bookmark (favorites) filter. The end of the row has cardio (heart-rate) and stretching icons.
- Sections: **"Recent Performed"** (with a list/grid toggle icon on the right), then **"All Exercises"**.
- **Two-column cards**: large illustration on top, with a bookmark icon top-left and a `?` info icon top-right. Below it, the exercise name (white, semibold, up to 2 lines with ellipsis) and the primary muscle (muted gray).
- Illustrations are 3D-rendered people on equipment with worked muscles tinted red. **Those images belong to a commercial illustration library — do not copy them.** Use your own or properly licensed art. Options: generated SVG muscle maps in the same red-on-light-gray style (the starter has one), or a public-domain dataset such as free-exercise-db (check its license first). The user must be able to upload his own image per exercise.

**Workout logger (`reference/logger-hevy.png`)**
- Top bar: collapse chevron, elapsed workout time (e.g. "12min 15s"), rest-timer icon, primary **Finish** button.
- Per exercise: thumbnail and name (accent color), `⋮` menu, an "Add notes here…" field, and a "Rest Timer: 2min 15s" line.
- Set table columns: **SET | PREVIOUS | KG | REPS | RPE | ✓**. Warm-up sets are marked "W". PREVIOUS shows last time's values (e.g. "×9"). **Completed rows turn green.**
- "+ Add Set" button under each exercise.
- Sticky bottom rest bar: **−15 | 01:56 | +15 | Skip**, with a progress line above it.
- The dark variant on the left of that screenshot shows a per-exercise circular completion % — nice to have.

## The owner's current program (preload as routines + schedule)

Schedule: **Mon Upper 1, Tue Lower 1, Thu Upper 2, Fri Lower 2**, with Wed/Sat/Sun as rest. Progression: double progression with 1–3 reps in reserve.

**Upper 1 (heavy)**: Bench press 4×5–7 (2–3 min) · Barbell row 4×6–8 (2–3 min) · Overhead press 3×6–8 (2 min) · Pull-ups / lat pulldown 3×8–10 (2 min) · Barbell or EZ curl 3×8–10 (90 s) · Triceps pushdown 3×10–12 (90 s)

**Lower 1 (heavy)**: Hack squat 4×6–8 (2–3 min) · 45° hyperextension (hamstring/glute focus) 3×10–12 (2 min) · Lying leg curl 3×8–10 (90 s) · Leg extension 2×12–15 (90 s) · Standing calf raise 3×10–15 (60 s) · Bicycle crunch 3×12–20/side (60 s)

**Upper 2 (volume + arms)**: Incline DB press 30° 3×8–10 (2 min) · Chest-supported row 3×10–12 (2 min) · Lat pulldown neutral/close 3×10–12 (90 s) · Cable/machine fly 2×12–15 (90 s) · Lateral raise machine 4×12–15 (60 s) · Face pull 2×15 (60 s) · Incline DB curl 3×10–12 (60–90 s) · EZ-bar skull crusher 3×8–12 (60–90 s)

**Lower 2 (volume)**: Leg press 4×10–12 (2 min) · Hip thrust 3×8–10 (2 min) · Seated leg curl 3×10–12 (90 s) · Leg extension 3×12–15 (90 s) · Seated / leg-press calf raise 3×12–15 (60 s) · Reverse crunch 3×12–15 (60 s)

This program is already encoded in `starter/src/data/seed.ts`.

## Starter status (optional — use it, adapt it, or start over)

The starter uses **Vite + React 18 + TypeScript + Tailwind + Dexie (IndexedDB)**. It is local-first, works offline, and builds to a static site that deploys to Vercel. The brief prefers Next.js; it allows alternatives "if there is a clear technical reason". Static Vite + IndexedDB is a reasonable choice for a personal offline-first app, but the choice is yours.

Done and tested:
- `src/db/types.ts`, `src/db/db.ts` — normalized schema: exercises, favorites, routines, routineExercises, sessions, sessionExercises, sets, prs, calendar, notes, settings. Seeding runs on first open.
- `src/data/exercises.ts` — 48 exercises with primary/secondary muscles, equipment, type, pattern, default rest and instructions. Includes every exercise in the program.
- `src/data/seed.ts` — the 4 routines, plus the Mon/Tue/Thu/Fri schedule for 8 weeks from today.
- `src/lib/stats.ts` — Epley e1RM, previous performance, per-exercise history, **PR detection** (weight, reps, e1RM, volume, best per rep range 1–3/4–6/7–10/11–15; a first-ever performance is a baseline, not a PR; incomplete sets are ignored), **muscle activity** (primary set = 1, secondary = 0.5; levels from weekly-equivalent sets: <4 light, <10 moderate, ≥10 high), weekly summaries and week streaks.
- `src/lib/actions.ts` — all mutations: favorites, exercise CRUD (blocks deleting exercises used in history), routine CRUD/duplicate, start/finish/cancel workout, add/remove/reorder exercises, add/duplicate/delete/toggle sets (empty sets auto-fill from last time), save workout as routine, calendar scheduling/rest days/moving, notes, settings, JSON backup export/import, CSV export (with formula-injection escaping).
- `src/lib/data.tsx` — `DataProvider` with live Dexie queries; IndexedDB is the single source of truth.
- `src/components/Body.tsx` — **draft** front/back SVG anatomy with tappable regions per muscle group, heat colors and small card/chip figures. It works, but the shapes are simple: refine them to look more anatomical.
- `tests/stats.test.ts` — 10 passing Vitest tests (`npm test`).

Not done: every screen (app shell + bottom nav, home, library, exercise detail/editor, routines, logger + rest timer, finish summary, history, calendar, PRs, anatomy page, progress charts, journal, settings), the PWA manifest/icons/service worker, Playwright end-to-end tests, the README and deploy docs.

Run it:
```bash
cd starter && npm install && npm test
```

## Acceptance

Use the "Final acceptance criteria" in `BRIEF.md` §18. Test every flow in §15 Stage 5 in a real browser at iPhone size (390×844) before calling it done.
