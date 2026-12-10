import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import { addExerciseToSession, deleteNote, saveNote, startWorkout } from '../lib/actions';
import { exerciseHistory, fmtNum, PR_LABEL } from '../lib/stats';
import { formatDate } from '../lib/dates';
import { MUSCLE_LABEL } from '../db/types';
import { MuscleFigure } from '../components/Body';
import { Empty, Page, PageHeader, PhotoLoop, Section, Stat, useConfirm, useToast } from '../components/ui';
import { photoCredit, photosFor } from '../data/photos';
import { FavButton } from './Library';

const ExerciseChart = lazy(() => import('../components/ExerciseChart'));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function ExerciseDetail() {
  const { id = '' } = useParams();
  const { ix, favSet, prs, notes, active } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const ex = ix.exById.get(id);
  const { w, show } = useUnit();
  const history = useMemo(() => exerciseHistory(id, ix), [id, ix]);
  const [draft, setDraft] = useState('');
  const photos = photosFor(id);

  if (!ex) {
    return (
      <>
        <PageHeader title="Exercise" left={<button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ChevronLeft size={26} /></button>} />
        <Empty title="Exercise not found" body="It may have been deleted." action={<Link className="btn-secondary" to="/library">Open library</Link>} />
      </>
    );
  }

  const figures = (
    <div className="flex h-72 items-center justify-center gap-2 px-6 py-4">
      <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} view="front" crop="full" className="h-full" />
      <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} view="back" crop="full" className="h-full" />
    </div>
  );
  const best = history.reduce(
    (b, p) => ({ w: Math.max(b.w, p.maxWeight), r: Math.max(b.r, p.maxReps), e: Math.max(b.e, p.bestE1rm), v: Math.max(b.v, p.volume) }),
    { w: 0, r: 0, e: 0, v: 0 },
  );
  const last = history[history.length - 1];
  const exPrs = prs.filter((p) => p.exerciseId === id).sort((a, b) => b.date.localeCompare(a.date));
  const exNotes = notes.filter((n) => n.scope === 'exercise' && n.exerciseId === id).sort((a, b) => b.updatedAt - a.updatedAt);
  const workoutNotes = ix.completed.flatMap((s) =>
    (ix.sesBySession.get(s.id) ?? []).filter((se) => se.exerciseId === id && se.notes.trim()).map((se) => ({ s, text: se.notes })),
  );

  const addToWorkout = async () => {
    const sessionId = active?.id ?? (await startWorkout(null));
    await addExerciseToSession(sessionId, id);
    toast(`${ex.name} added to workout`, 'good');
    nav('/workout');
  };

  return (
    <>
      <PageHeader
        title=""
        left={<button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ChevronLeft size={26} /></button>}
        right={
          <>
            <FavButton id={ex.id} on={favSet.has(ex.id)} />
            <Link className="icon-btn" to={`/library/${ex.id}/edit`} aria-label="Edit exercise"><Pencil size={20} /></Link>
          </>
        }
      />
      <Page>
        <div className="overflow-hidden rounded-3xl bg-card">
          {ex.image ? (
            <img src={ex.image} alt={ex.name} className="aspect-[4/3] w-full object-cover" />
          ) : photos.length ? (
            <PhotoLoop srcs={photos} alt={`${ex.name}, start and finish position`} className="aspect-[4/3] w-full" />
          ) : figures}
        </div>

        <h1 className="mt-5 text-[26px] font-bold leading-tight tracking-[-0.02em]">{ex.name}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <span className="chip bg-bad/15 text-[#ff7b72]">{MUSCLE_LABEL[ex.primary]}</span>
          {ex.secondary.map((m) => <span key={m} className="chip">{MUSCLE_LABEL[m]}</span>)}
          <span className="chip">{cap(ex.equipment)}</span>
          <span className="chip">{cap(ex.type)}</span>
          {ex.custom && <span className="chip">Custom</span>}
        </div>
        {ex.description && <p className="mt-4 text-[15px] leading-relaxed text-white/85">{ex.description}</p>}

        <button className="btn-primary mt-5 w-full" onClick={() => void addToWorkout()}>
          <Plus size={19} /> {active ? 'Add to current workout' : 'Start workout with this'}
        </button>

        <Section title="Personal bests">
          {history.length ? (
            <div className="card grid grid-cols-2 gap-4 p-4">
              <Stat label="Heaviest weight" value={w(best.w)} />
              <Stat label="Est. 1RM" value={best.e ? w(best.e) : '—'} />
              <Stat label="Most reps" value={best.r} />
              <Stat label="Best session volume" value={w(best.v)} />
            </div>
          ) : <p className="text-[15px] text-muted">Log this exercise to see your bests here.</p>}
        </Section>

        {last && (
          <Section title="Last time" right={<span className="text-[13px] text-muted">{formatDate(last.date)}</span>}>
            <div className="card divide-y divide-line/60">
              {last.sets.map((s, i) => (
                <div key={s.id} className="flex justify-between px-4 py-2.5 text-[15px] tabular-nums">
                  <span className="text-muted">Set {i + 1}</span>
                  <span>{w(s.weight ?? 0)} × {s.reps}{s.rpe ? <span className="text-muted"> @ {s.rpe}</span> : null}</span>
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section title="Progress">
          <div className="card p-4">
            <Suspense fallback={<div className="h-48" />}><ExerciseChart points={history} /></Suspense>
          </div>
        </Section>

        {exPrs.length > 0 && (
          <Section title="Record history">
            <div className="card divide-y divide-line/60">
              {exPrs.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <Trophy size={18} className="shrink-0 text-warn" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium">{PR_LABEL[p.kind]}{p.range ? ` (${p.range} reps)` : ''}</div>
                    <div className="text-[13px] text-muted">{formatDate(p.date)} · previous {p.kind === 'reps' ? p.previous : w(p.previous)}</div>
                  </div>
                  <div className="text-[16px] font-semibold tabular-nums">{p.kind === 'reps' ? fmtNum(p.value) : w(p.value)}</div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {photos.length > 0 && (
          <Section title="How it's done">
            <div className="grid grid-cols-2 gap-2">
              {photos.map((src, i) => (
                <figure key={src} className="overflow-hidden rounded-2xl bg-card">
                  <img src={src} alt={`${ex.name}, ${i ? 'finish' : 'start'} position`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  <figcaption className="px-3 py-2 text-[13px] text-muted">{i ? 'Finish' : 'Start'}</figcaption>
                </figure>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-faint">
              <a className="underline" href={photoCredit(id).href} target="_blank" rel="noreferrer">{photoCredit(id).label}</a>
              {' · '}
              {photoCredit(id).licenseHref ? <a className="underline" href={photoCredit(id).licenseHref} target="_blank" rel="noreferrer">{photoCredit(id).license}</a> : photoCredit(id).license}
            </p>
          </Section>
        )}

        {(ex.image || photos.length > 0) && (
          <Section title="Muscles worked">
            <div className="card">{figures}</div>
          </Section>
        )}

        {ex.instructions.length > 0 && (
          <Section title="How to do it">
            <ol className="card list-decimal space-y-2 py-4 pl-9 pr-4 text-[15px] leading-snug text-white/85">
              {ex.instructions.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </Section>
        )}

        <Section title="Notes">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!draft.trim()) return; void saveNote({ scope: 'exercise', exerciseId: id, text: draft.trim() }); setDraft(''); toast('Note saved', 'good'); }}>
            <input className="input" placeholder="Cue, feeling, next target…" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="New exercise note" />
            <button className="btn-secondary shrink-0" disabled={!draft.trim()}>Add</button>
          </form>
          <div className="mt-3 space-y-2">
            {exNotes.map((n) => (
              <div key={n.id} className="card flex items-start gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap text-[15px] leading-snug">{n.text}</p>
                  <p className="mt-1 text-[12px] text-faint">{new Date(n.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                </div>
                <button className="icon-btn text-faint" aria-label="Delete note" onClick={async () => { if (await confirm({ title: 'Are you sure you want to delete this note?', confirm: 'Delete', danger: true })) void deleteNote(n.id); }}><Trash2 size={16} /></button>
              </div>
            ))}
            {workoutNotes.map(({ s, text }, i) => (
              <Link key={i} to={`/history/${s.id}`} className="card block p-3">
                <p className="whitespace-pre-wrap text-[15px] leading-snug">{text}</p>
                <p className="mt-1 text-[12px] text-faint">From {s.name} · {formatDate(s.date)}</p>
              </Link>
            ))}
          </div>
        </Section>

        <Section title="History">
          {history.length ? (
            <div className="space-y-2">
              {[...history].reverse().map((p) => (
                <Link key={p.sessionId} to={`/history/${p.sessionId}`} className="card block p-4">
                  <div className="flex justify-between text-[14px]">
                    <span className="font-medium">{formatDate(p.date)}</span>
                    <span className="text-muted tabular-nums">{w(p.volume)}</span>
                  </div>
                  <div className="mt-1 text-[14px] tabular-nums text-muted">{p.sets.map((s) => `${show(s.weight ?? 0)}×${s.reps}`).join('  ·  ')}</div>
                </Link>
              ))}
            </div>
          ) : <p className="text-[15px] text-muted">No logged sets yet.</p>}
        </Section>
      </Page>
    </>
  );
}

