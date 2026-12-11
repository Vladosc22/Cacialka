import manifest from '../animation/anim3d.json';
import type { Exercise } from '../db/types';
import { SEED_EXERCISES } from '../data/exercises';

/**
 * Pre-rendered 3D exercise loop (scripts/render-3d.mjs): a sprite sheet stepped by CSS, so it plays like a GIF
 * with no 3D engine on the phone. Body model: Quaternius Universal Base Characters (CC0).
 */
type Manifest = { layout: { cols: number; rows: number; w: number; h: number } | null; items: Record<string, { seconds: number }> };
const M = manifest as Manifest;
const seedMuscles = new Map(SEED_EXERCISES.map((e) => [e.id, `${e.primary}|${[...e.secondary].sort().join(',')}`]));

/** The render bakes in the built-in muscle mapping; if the user changed it, fall back to the live 2D animation. */
export function has3D(ex: Exercise) {
  return !ex.custom && !!M.items[ex.id] && seedMuscles.get(ex.id) === `${ex.primary}|${[...ex.secondary].sort().join(',')}`;
}
export const poster3D = (id: string) => `./anim3d/${id}-poster.webp`;

export function Anim3D({ exercise, className = '' }: { exercise: Exercise; className?: string }) {
  const L = M.layout!, item = M.items[exercise.id];
  const { cols, rows } = L;
  return (
    <div
      role="img"
      aria-label={`${exercise.name}: 3D demonstration`}
      className={`anim3d ${className}`}
      style={{
        backgroundImage: `url(./anim3d/${exercise.id}.webp)`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        aspectRatio: `${L.w} / ${L.h}`,
        // Columns cycle once per row; rows once per loop. steps(n, jump-none) lands exactly on each frame.
        animation: `anim3d-x ${item.seconds / rows}s steps(${cols}, jump-none) infinite, anim3d-y ${item.seconds}s steps(${rows}, jump-none) infinite`,
      }}
    />
  );
}
