/**
 * Real start/finish photos for built-in exercises, bundled in public/exercises/<id>/{0,1}.jpg.
 * Source: free-exercise-db (github.com/yuhonas/free-exercise-db), released into the public domain (Unlicense).
 * hanging-leg-raise is a CC BY-SA 4.0 line drawing from wger.de (see CREDITS).
 * Hand-picked: exercises whose photos were unclear or showed a different movement have none and keep the muscle map.
 */
const PAIRS = new Set(['hanging-leg-raise', 'abductor-machine', 'arnold-press', 'barbell-curl', 'barbell-row', 'bench-press', 'bicycle-crunch', 'bulgarian-split-squat', 'cable-crunch', 'cable-fly', 'chest-press-machine', 'chest-supported-row', 'db-bench-press', 'db-curl', 'db-shoulder-press', 'deadlift', 'dips', 'face-pull', 'hack-squat', 'hammer-curl', 'hip-thrust', 'hyperextension', 'incline-bench-press', 'incline-db-curl', 'incline-db-press', 'lat-pulldown', 'lateral-raise', 'leg-extension', 'leg-press', 'lying-leg-curl', 'overhead-press', 'overhead-triceps-extension', 'pec-deck', 'pull-up', 'push-up', 'reverse-crunch', 'romanian-deadlift', 'seated-cable-row', 'seated-calf-raise', 'seated-leg-curl', 'skull-crusher', 'squat', 'standing-calf-raise', 'triceps-pushdown', 'walking-lunge', 'wrist-curl']);
const SINGLE = new Set(['plank']);

export interface Credit { label: string; href: string; license: string; licenseHref?: string }

const DEFAULT_CREDIT: Credit = { label: 'Photos: free-exercise-db', href: 'https://github.com/yuhonas/free-exercise-db', license: 'public domain' };
// CC BY-SA 4.0 requires attribution and a licence link; the original shows both positions side by side, split here into start/finish.
const CREDITS: Record<string, Credit> = {
  'hanging-leg-raise': {
    label: 'Illustration: wger.de contributor, split into start/finish', href: 'https://wger.de/en/exercise/979/view/',
    license: 'CC BY-SA 4.0', licenseHref: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
};
export const photoCredit = (exerciseId: string): Credit => CREDITS[exerciseId] ?? DEFAULT_CREDIT;

export function photosFor(exerciseId: string): string[] {
  const base = `./exercises/${exerciseId}/`;
  if (PAIRS.has(exerciseId)) return [`${base}0.jpg`, `${base}1.jpg`];
  return SINGLE.has(exerciseId) ? [`${base}0.jpg`] : [];
}
