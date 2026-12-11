# Assets and licences

Every visual asset in CACIALKA, where it comes from, and the terms it is used under.
Rule for new assets: identify the original source, confirm the licence allows this use (including redistribution,
since the app is published on the web and in a public repository), record any attribution here and in the app,
and do not add assets whose licence is unclear.

## Visual assets

| Asset | Where in the repo | Source | Licence | Attribution required | How it is credited |
|---|---|---|---|---|---|
| Exercise animations (51 exercises: animated anatomy figures in the muscle-map style, muscle highlights, equipment; front-view torso reuses the muscle map's paths) | `app/src/animation/rig.ts`, `app/src/animation/library.ts`, `app/src/components/ExerciseAnimation.tsx` | **Original work** made for this project: procedural SVG figure driven by keyframes and inverse kinematics | Same as this repository | No | "Original animation" note under each animation |
| 3D exercise loops (51 exercises: sprite sheets + posters) | `app/public/anim3d/`, rendered by `app/scripts/render-3d.mjs` from `app/src/three/` | Rendered for this project. Body model: **Quaternius "Universal Base Characters" – Superhero_Male** ([quaternius.com](https://quaternius.com/packs/universalbasecharacters.html)); muscle regions, seams, colours, poses and equipment added for this project. Eyes/eyebrows/hair not used; normal map downscaled to 2048 px | Model: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (licence file kept at `app/src/three/model/LICENSE-Quaternius-CC0.txt`) | No (credited anyway) | "Body model: Quaternius (CC0)" under the 3D view |
| Interactive anatomy (front/back muscle map, library muscle icons) | `app/src/components/Body.tsx` | **Original work** made for this project (hand-written SVG paths) | Same as this repository | No | — |
| Exercise photos (46 exercises, start/finish) | `app/public/exercises/<id>/0.jpg`, `1.jpg`; list in `app/src/data/photos.ts` | [free-exercise-db](https://github.com/yuhonas/free-exercise-db), based on [wrkout/exercises.json](https://github.com/wrkout/exercises.json). Resized to 640 px. | [The Unlicense](https://unlicense.org/) (public domain); verified on both repositories | No (credited anyway) | "Photos: free-exercise-db · public domain" under the photos |
| Hanging leg raise illustration | `app/public/exercises/hanging-leg-raise/0.jpg`, `1.jpg` | [wger.de exercise 979](https://wger.de/en/exercise/979/view/) (contributor name not given by wger). **Modified:** split into start and finish images, padded to 4:3, resized. | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | **Yes**, and adaptations must keep CC BY-SA 4.0 | Linked credit and licence on the exercise page; the two modified images are shared under CC BY-SA 4.0 |
| App icon | `app/public/icon.svg`, `icon-180/192/512.png` | **Original work** | Same as this repository | No | — |
| Interface icons | `lucide-react` package | [Lucide](https://lucide.dev) | ISC | Licence notice kept in the package | — |
| Fonts | — | System font stack (SF Pro on iPhone); no font files are bundled | — | — | — |
| README screenshots | `docs/screenshots/` | Screenshots of this app | Same as this repository | No | — |
| User uploads (photos/GIFs added in the app) | Stored only in the browser on the user's device (IndexedDB); never in this repository or on the website | The user | The user's responsibility | — | — |

## Sources checked and rejected

| Source | Why it is not used |
|---|---|
| Lyfta (lyfta.app) exercise media | Terms: "All intellectual property rights are reserved" and "You must not: … Reproduce, duplicate or copy material from Lyfta … Redistribute content from Lyfta". Media comes from unnamed licensors. Not copied, traced or recreated. |
| Commercial 3D exercise illustrations shown in `reference/` | Commercial library; excluded by the project rules. `reference/` is not committed. |
| wger "Seated Hip Adduction" image | Appears to be from a commercial 3D illustration set despite the listed licence; 360 px. Licence unclear, so excluded. |
| free-exercise-db photos for Lateral Raise Machine, Adductor Machine, and some first matches | Low quality or showing a different movement; replaced by better public-domain photos or by the original animation. |

## Software dependencies (bundled in the app)

| Package | Version | Licence |
|---|---|---|
| react, react-dom | 18.3.1 | MIT |
| react-router-dom | 6.30.6 | MIT |
| dexie | 4.4.7 | Apache-2.0 |
| dexie-react-hooks | 1.1.7 | Apache-2.0 |
| recharts | 2.15.4 | MIT |
| lucide-react | 0.460.0 | ISC |
| tailwindcss (build time) | 3.4.19 | MIT |

Development only (not shipped): three 0.187.0 (MIT, used to pre-render the 3D loops), vite 5.4.21 (MIT), typescript 5.9.3 (Apache-2.0), vitest 2.1.9 (MIT),
@playwright/test 1.63.0 (Apache-2.0), fake-indexeddb 6.2.9 (Apache-2.0).
