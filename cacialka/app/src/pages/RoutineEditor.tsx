import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, Plus, Trash2, X } from 'lucide-react';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import { deleteRoutine, saveRoutine, uid } from '../lib/actions';
import { REST_OPTIONS, restLabel } from '../lib/dates';
import type { Exercise, Routine, RoutineExercise } from '../db/types';
import { Empty, Page, PageHeader, Thumb, useConfirm, useToast } from '../components/ui';
import { ExercisePicker } from './Library';
import { ReorderSheet } from '../components/ReorderSheet';
import { ExercisePeek } from '../components/ExercisePeek';

const numOrNull = (v: string, max: number) => {
  const n = Number(v.replace(',', '.'));
  return v.trim() === '' || !Number.isFinite(n) || n < 0 ? null : Math.min(n, max);
};

export default function RoutineEditor() {
  const { id = 'new' } = useParams();
  const { routines, routineExercises, ix } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const existing = routines.find((r) => r.id === id);
  const { u, show, toKg } = useUnit();
  const [r, setR] = useState<Routine>(() => existing ?? { id: uid(), name: '', description: '', notes: '', createdAt: Date.now(), updatedAt: Date.now() });
  const [items, setItems] = useState<RoutineExercise[]>(() =>
    routineExercises.filter((x) => x.routineId === id).sort((a, b) => a.order - b.order),
  );
  const [picker, setPicker] = useState(false);
  const [reorder, setReorder] = useState(false);
  const [peek, setPeek] = useState<Exercise | null>(null);

  const patch = (i: number, p: Partial<RoutineExercise>) => setItems((list) => list.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: -1 | 1) => setItems((list) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  const save = async () => {
    const name = r.name.trim();
    if (!name) { toast('Give the routine a name', 'bad'); return; }
    await saveRoutine({ ...r, name: name.slice(0, 60) }, items.map((x) => ({ ...x, sets: Math.min(20, Math.max(1, Math.round(x.sets) || 1)) })));
    toast(existing ? 'Routine saved' : 'Routine created', 'good');
    nav('/workouts', { replace: true });
  };

  return (
    <>
      <PageHeader
        title={existing ? 'Edit routine' : 'New routine'}
        left={<button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ChevronLeft size={26} /></button>}
        right={<button className="btn-primary btn-sm mr-2" onClick={() => void save()}>Save</button>}
      />
      <Page>
        <label className="label" htmlFor="r-name">Name</label>
        <input id="r-name" className="input" value={r.name} maxLength={60} placeholder="e.g. Push Day" onChange={(e) => setR({ ...r, name: e.target.value })} />
        <label className="label mt-4" htmlFor="r-desc">Description</label>
        <input id="r-desc" className="input" value={r.description} placeholder="Focus of the day" onChange={(e) => setR({ ...r, description: e.target.value })} />
        <label className="label mt-4" htmlFor="r-notes">Notes</label>
        <textarea id="r-notes" className="textarea min-h-[64px]" value={r.notes} placeholder="Progression rule, warm-up, anything to remember" onChange={(e) => setR({ ...r, notes: e.target.value })} />

        <div className="mb-2.5 mt-7 flex items-center justify-between">
          <h2 className="h-section">Exercises <span className="text-[14px] font-normal text-faint">{items.length}</span></h2>
          {items.length > 1 && <button className="btn-secondary btn-sm" onClick={() => setReorder(true)}><ArrowUpDown size={15} /> Reorder</button>}
        </div>
        {items.length === 0 && <Empty title="No exercises" body="Add exercises, then set sets, reps and rest for each." />}
        <div className="space-y-3">
          {items.map((it, i) => {
            const ex = ix.exById.get(it.exerciseId);
            return (
              <div key={it.id} className="card p-3">
                <div className="flex items-center gap-2">
                  <button className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setPeek(ex ?? null)} aria-label={`Show how to do ${ex?.name ?? 'this exercise'}`}>
                    <Thumb ex={ex} size={40} />
                    <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{ex?.name ?? 'Deleted exercise'}</span>
                  </button>
                  <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={18} /></button>
                  <button className="icon-btn" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={18} /></button>
                  <button className="icon-btn text-bad" aria-label="Remove exercise" onClick={async () => {
                    if (await confirm({ title: `Are you sure you want to remove ${ex?.name ?? 'this exercise'} from the routine?`, body: 'It is removed when you save the routine.', confirm: 'Remove', danger: true })) setItems((list) => list.filter((x) => x.id !== it.id));
                  }}><X size={18} /></button>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  <Field label="Sets"><input className="input px-2 text-center" inputMode="numeric" value={it.sets} onChange={(e) => patch(i, { sets: Number(e.target.value.replace(/\D/g, '')) || 0 })} aria-label="Sets" /></Field>
                  <Field label="Reps"><input className="input px-2 text-center" value={it.reps} maxLength={9} placeholder="8-12" onChange={(e) => patch(i, { reps: e.target.value })} aria-label="Target reps" /></Field>
                  <Field label={u}><input className="input px-2 text-center" inputMode="decimal" defaultValue={it.targetWeight == null ? '' : show(it.targetWeight)} placeholder="–" onChange={(e) => { const n = numOrNull(e.target.value, 5000); patch(i, { targetWeight: n == null ? null : toKg(n) }); }} aria-label="Target weight" /></Field>
                  <Field label="RPE"><input className="input px-2 text-center" inputMode="decimal" value={it.targetRpe ?? ''} placeholder="–" onChange={(e) => patch(i, { targetRpe: numOrNull(e.target.value, 10) })} aria-label="Target RPE" /></Field>
                  <Field label="Rest">
                    <select className="input px-1 text-center text-[14px]" value={it.rest} onChange={(e) => patch(i, { rest: Number(e.target.value) })} aria-label="Rest time">
                      {[...new Set([...REST_OPTIONS, it.rest])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{restLabel(s)}</option>)}
                    </select>
                  </Field>
                </div>
                <input className="input mt-2 text-[15px]" value={it.notes} placeholder="Notes for this exercise" onChange={(e) => patch(i, { notes: e.target.value })} aria-label="Exercise notes" />
              </div>
            );
          })}
        </div>
        <button className="btn-secondary mt-3 w-full" onClick={() => setPicker(true)}><Plus size={18} /> Add exercises</button>
        <button className="btn-primary mt-6 w-full" onClick={() => void save()}>{existing ? 'Save routine' : 'Create routine'}</button>
        {existing && (
          <button className="btn-danger mt-3 w-full" onClick={async () => {
            if (!(await confirm({ title: `Are you sure you want to delete ${existing.name}?`, body: 'Past workouts stay in your history.', confirm: 'Delete', danger: true }))) return;
            await deleteRoutine(existing.id);
            toast('Routine deleted');
            nav('/workouts', { replace: true });
          }}><Trash2 size={17} /> Delete routine</button>
        )}
      </Page>
      <ExercisePeek ex={peek} onClose={() => setPeek(null)} />
      <ReorderSheet open={reorder} onClose={() => setReorder(false)}
        items={items.map((it) => ({ id: it.id, label: ix.exById.get(it.exerciseId)?.name ?? 'Deleted exercise' }))}
        onDone={(ids) => { setItems(ids.map((id) => items.find((x) => x.id === id)!)); setReorder(false); }} />
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(ids) => setItems((list) => [
        ...list,
        ...ids.map((exerciseId) => ({
          id: uid(), routineId: r.id, exerciseId, order: 0, sets: 3, reps: '8-12', targetWeight: null, targetRpe: null,
          rest: ix.exById.get(exerciseId)?.defaultRest ?? 90, notes: '',
        })),
      ])} />
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><div className="mb-1 text-center text-[12px] text-muted">{label}</div>{children}</div>;
}
