import { useNavigate } from 'react-router-dom';
import type { Exercise } from '../db/types';
import { MUSCLE_LABEL } from '../db/types';
import { photoCredit, photosFor } from '../data/photos';
import { MuscleFigure } from './Body';
import { PhotoLoop, Sheet } from './ui';

/** Quick look at an exercise: the movement, muscles and steps, without leaving the current screen. */
export function ExercisePeek({ ex, onClose, onOpen }: { ex: Exercise | null; onClose: () => void; onOpen?: () => void }) {
  const nav = useNavigate();
  const photos = ex && !ex.image ? photosFor(ex.id) : [];
  return (
    <Sheet open={!!ex} onClose={onClose} title={ex?.name}>
      {ex && (
        <div>
          <div className="flex h-56 items-center justify-center overflow-hidden rounded-2xl bg-card">
            {ex.image ? <img src={ex.image} alt={ex.name} className="h-full w-full object-cover" />
              : photos.length ? <PhotoLoop srcs={photos} alt={`${ex.name}, start and finish position`} className="h-full w-full" />
              : (
                <div className="flex h-full items-center gap-2 py-3">
                  <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} view="front" crop="full" className="h-full" />
                  <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} view="back" crop="full" className="h-full" />
                </div>
              )}
          </div>
          {photos.length > 0 && <p className="mt-1.5 text-[11px] text-faint">{photoCredit(ex.id).label} · {photoCredit(ex.id).license}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="chip h-7 bg-bad/15 text-[13px] text-[#ff7b72]">{MUSCLE_LABEL[ex.primary]}</span>
            {ex.secondary.map((m) => <span key={m} className="chip h-7 text-[13px]">{MUSCLE_LABEL[m]}</span>)}
          </div>
          {ex.description && <p className="mt-3 text-[15px] leading-snug text-white/90">{ex.description}</p>}
          {ex.instructions.length > 0 && (
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-snug text-muted">
              {ex.instructions.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          )}
          <button className="btn-secondary mt-4 w-full" onClick={() => { const id = ex.id; onClose(); onOpen?.(); nav(`/library/${id}`); }}>Open exercise page</button>
        </div>
      )}
    </Sheet>
  );
}
