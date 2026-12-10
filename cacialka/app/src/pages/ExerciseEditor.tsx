import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ImagePlus, Trash2 } from 'lucide-react';
import { useData } from '../lib/data';
import { deleteExercise, saveExercise, uid } from '../lib/actions';
import { EQUIPMENT, EXERCISE_TYPES, MUSCLES, MUSCLE_LABEL, PATTERNS, type Exercise, type MuscleId } from '../db/types';
import { Page, PageHeader, useConfirm, useToast } from '../components/ui';
import { MuscleFigure } from '../components/Body';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Downscale an uploaded photo so IndexedDB stays small (a phone photo can be 5+ MB). */
async function resizeImage(file: File, max = 720): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Could not read that image.'));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ExerciseEditor() {
  const { id } = useParams();
  const { ix } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const existing = id ? ix.exById.get(id) : undefined;
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState<Exercise>(() => existing ?? {
    id: uid(), name: '', primary: 'chest', secondary: [], equipment: 'barbell', type: 'compound', pattern: 'push',
    description: '', instructions: [], custom: true, defaultRest: 90, createdAt: Date.now(),
  });
  const [steps, setSteps] = useState((existing?.instructions ?? []).join('\n'));
  const set = <K extends keyof Exercise>(k: K, v: Exercise[K]) => setF((x) => ({ ...x, [k]: v }));
  const name = f.name.trim();

  const save = async () => {
    if (!name) { toast('Give the exercise a name', 'bad'); return; }
    await saveExercise({
      ...f, name: name.slice(0, 80), secondary: f.secondary.filter((m) => m !== f.primary),
      instructions: steps.split('\n').map((s) => s.trim()).filter(Boolean),
      defaultRest: Math.min(900, Math.max(0, Math.round(f.defaultRest))),
    });
    toast(existing ? 'Exercise saved' : 'Exercise created', 'good');
    nav(`/library/${f.id}`, { replace: true });
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm({ title: `Are you sure you want to delete ${existing.name}?`, body: 'It will also be removed from your routines. This cannot be undone.', confirm: 'Delete', danger: true }))) return;
    try {
      await deleteExercise(existing.id);
      toast('Exercise deleted');
      nav('/library', { replace: true });
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    try {
      // GIFs are kept as-is so they stay animated (resizing through a canvas would freeze them).
      if (file.type === 'image/gif') {
        if (file.size > 6 * 1024 * 1024) { toast('That GIF is over 6 MB. Pick a smaller one.', 'bad'); return; }
        set('image', await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Could not read that GIF.')); r.readAsDataURL(file); }));
      } else set('image', await resizeImage(file));
    } catch (e) { toast((e as Error).message, 'bad'); }
  };

  return (
    <>
      <PageHeader
        title={existing ? 'Edit exercise' : 'New exercise'}
        left={<button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ChevronLeft size={26} /></button>}
        right={<button className="btn-primary btn-sm mr-2" onClick={() => void save()}>Save</button>}
      />
      <Page>
        <div className="flex items-center gap-4">
          <button onClick={() => fileRef.current?.click()} className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-card" aria-label="Choose image">
            {f.image ? <img src={f.image} alt="" className="h-full w-full object-cover" /> : <MuscleFigure primary={[f.primary]} secondary={f.secondary} className="h-[88%]" />}
            <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/70 p-1.5"><ImagePlus size={16} /></span>
          </button>
          <div className="text-[14px] leading-snug text-muted">
            Optional photo, illustration or animated GIF (stays on this device). Without one, a muscle map is drawn from the muscles you pick.
            {f.image && <button className="mt-2 block font-medium text-bad" onClick={() => set('image', undefined)}>Remove image</button>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>

        <label className="label mt-6" htmlFor="ex-name">Name</label>
        <input id="ex-name" className="input" value={f.name} maxLength={80} placeholder="e.g. Smith Machine Squat" onChange={(e) => set('name', e.target.value)} />

        <label className="label mt-5" htmlFor="ex-primary">Primary muscle</label>
        <select id="ex-primary" className="input" value={f.primary} onChange={(e) => set('primary', e.target.value as MuscleId)}>
          {MUSCLES.map((m) => <option key={m} value={m}>{MUSCLE_LABEL[m]}</option>)}
        </select>

        <div className="label mt-5">Secondary muscles</div>
        <div className="flex flex-wrap gap-2">
          {MUSCLES.filter((m) => m !== f.primary).map((m) => {
            const on = f.secondary.includes(m);
            return <button key={m} className={`chip ${on ? 'chip-on' : ''}`} aria-pressed={on} onClick={() => set('secondary', on ? f.secondary.filter((x) => x !== m) : [...f.secondary, m])}>{MUSCLE_LABEL[m]}</button>;
          })}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ex-eq">Equipment</label>
            <select id="ex-eq" className="input" value={f.equipment} onChange={(e) => set('equipment', e.target.value as Exercise['equipment'])}>
              {EQUIPMENT.map((x) => <option key={x} value={x}>{cap(x)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ex-type">Type</label>
            <select id="ex-type" className="input" value={f.type} onChange={(e) => set('type', e.target.value as Exercise['type'])}>
              {EXERCISE_TYPES.map((x) => <option key={x} value={x}>{cap(x)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ex-pattern">Movement pattern</label>
            <select id="ex-pattern" className="input" value={f.pattern} onChange={(e) => set('pattern', e.target.value as Exercise['pattern'])}>
              {PATTERNS.map((x) => <option key={x} value={x}>{cap(x)}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ex-rest">Default rest (s)</label>
            <input id="ex-rest" className="input" type="number" inputMode="numeric" min={0} max={900} value={f.defaultRest} onChange={(e) => set('defaultRest', Number(e.target.value) || 0)} />
          </div>
        </div>

        <label className="label mt-5" htmlFor="ex-desc">Description</label>
        <textarea id="ex-desc" className="textarea" value={f.description} placeholder="What it trains and why it's in your program" onChange={(e) => set('description', e.target.value)} />

        <label className="label mt-5" htmlFor="ex-steps">Instructions (one step per line)</label>
        <textarea id="ex-steps" className="textarea min-h-[120px]" value={steps} placeholder={'Set up…\nBrace…\nLower under control…'} onChange={(e) => setSteps(e.target.value)} />

        <button className="btn-primary mt-6 w-full" onClick={() => void save()}>{existing ? 'Save changes' : 'Create exercise'}</button>
        {existing && <button className="btn-danger mt-3 w-full" onClick={() => void remove()}><Trash2 size={18} /> Delete exercise</button>}
      </Page>
    </>
  );
}
