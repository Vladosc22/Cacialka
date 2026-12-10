import { useNavigate } from 'react-router-dom';
import type { Exercise } from '../db/types';
import { MUSCLE_LABEL } from '../db/types';
import { ExerciseVisual } from './ExerciseVisual';
import { Sheet } from './ui';

/** Quick look at an exercise: the movement, muscles and steps, without leaving the current screen. */
export function ExercisePeek({ ex, onClose, onOpen }: { ex: Exercise | null; onClose: () => void; onOpen?: () => void }) {
  const nav = useNavigate();
  return (
    <Sheet open={!!ex} onClose={onClose} title={ex?.name}>
      {ex && (
        <div>
          <ExerciseVisual ex={ex} className="h-60" />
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
