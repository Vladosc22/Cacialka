import { useData } from '../lib/data';
import { ANIMATIONS } from '../animation/library';
import { ExerciseAnimation } from '../components/ExerciseAnimation';

/** Development-only page (/#/dev/animations): every exercise animation, playing, for reviewing poses. */
export default function AnimationGallery() {
  const { exercises } = useData();
  const list = exercises.filter((e) => e.id in ANIMATIONS);
  const missing = exercises.filter((e) => !e.custom && !(e.id in ANIMATIONS));
  return (
    <main className="p-4">
      <h1 className="mb-1 text-[20px] font-bold">Animations ({list.length})</h1>
      {missing.length > 0 && <p className="mb-3 text-bad">Missing: {missing.map((e) => e.id).join(', ')}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {list.map((e) => (
          <figure key={e.id} className="card overflow-hidden" data-anim={e.id}>
            <ExerciseAnimation exercise={e} play={false} className="w-full" />
            <figcaption className="px-2 pb-2 text-[12px] text-muted">{e.name}</figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}
