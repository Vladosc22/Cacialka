import { lazy, Suspense, useState } from 'react';
import type { Exercise } from '../db/types';
import { photoCredit, photosFor } from '../data/photos';
import { hasAnimation } from '../animation/library';
import { HAS_3D } from '../animation/has3d';
import { ExerciseAnimation } from './ExerciseAnimation';
import { MuscleFigure } from './Body';
import { PhotoLoop, Segmented } from './ui';

// Three.js is only downloaded when the 3D view is opened.
const Exercise3D = lazy(() => import('./Exercise3D'));

type Mode = 'yours' | 'animation' | 'threeD' | 'photos';
const LABEL: Record<Mode, string> = { yours: 'Your image', animation: 'Animation', threeD: '3D (beta)', photos: 'Photos' };

/**
 * How an exercise is shown large: the user's own image or GIF, the original animation, or real photos,
 * with a switch when more than one exists. Falls back to the front/back muscle map.
 */
export function ExerciseVisual({ ex, className = 'aspect-[4/3]' }: { ex: Exercise; className?: string }) {
  const photos = photosFor(ex.id);
  const modes: Mode[] = [...(ex.image ? ['yours' as const] : []), ...(hasAnimation(ex.id) ? ['animation' as const] : []), ...(HAS_3D.has(ex.id) ? ['threeD' as const] : []), ...(photos.length ? ['photos' as const] : [])];
  const [mode, setMode] = useState<Mode | undefined>(modes[0]);
  const current = mode && modes.includes(mode) ? mode : modes[0];
  return (
    <div>
      <div className={`flex items-center justify-center overflow-hidden rounded-3xl bg-card ${className}`}>
        {current === 'yours' && <img src={ex.image} alt={ex.name} className="h-full w-full object-cover" />}
        {current === 'animation' && <ExerciseAnimation exercise={ex} className="h-full w-full" />}
        {current === 'threeD' && (
          <Suspense fallback={<div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" aria-label="Loading 3D" />}>
            <Exercise3D exercise={ex} className="h-full w-full" />
          </Suspense>
        )}
        {current === 'photos' && <PhotoLoop srcs={photos} alt={`${ex.name}, start and finish position`} className="h-full w-full" />}
        {!current && (
          <div className="flex h-full items-center gap-2 px-6 py-4">
            <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} view="front" crop="full" className="h-full" />
            <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} view="back" crop="full" className="h-full" />
          </div>
        )}
      </div>
      {modes.length > 1 && (
        <Segmented className="mt-2" value={current!} onChange={setMode} options={modes.map((v) => ({ value: v, label: LABEL[v] }))} />
      )}
      {current === 'photos' && (
        <p className="mt-1.5 text-[11px] text-faint">{photoCredit(ex.id).label} · {photoCredit(ex.id).license}</p>
      )}
      {current === 'animation' && <p className="mt-1.5 text-[11px] text-faint">Original animation. Red = main muscle, pink = assisting muscles.</p>}
      {current === 'threeD' && <p className="mt-1.5 text-[11px] text-faint">3D prototype: original model rendered live. Red = main muscle.</p>}
    </div>
  );
}
