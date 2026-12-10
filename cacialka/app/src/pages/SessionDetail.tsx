import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, CircleCheck, Save, Trash2, Trophy } from 'lucide-react';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import { deleteSession, saveSessionAsRoutine, updateSession } from '../lib/actions';
import { fmtNum, isWorkSet, PR_LABEL, sessionStats } from '../lib/stats';
import { formatDate, formatDurationWords } from '../lib/dates';
import { MUSCLE_LABEL, type MuscleId } from '../db/types';
import { MuscleFigure } from '../components/Body';
import { Empty, Page, PageHeader, Section, Sheet, Stat, Thumb, useConfirm, useToast } from '../components/ui';

export default function SessionDetail() {
  const { id = '' } = useParams();
  return <SessionView id={id} summary={false} />;
}

/** Shared by the post-workout summary and the history detail page. */
export function SessionView({ id, summary }: { id: string; summary: boolean }) {
  const { ix, prs } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const s = ix.sessionById.get(id);
  const { w } = useUnit();
  const [notes, setNotes] = useState(s?.notes ?? '');
  const [saveOpen, setSaveOpen] = useState(false);
  const [routineName, setRoutineName] = useState(s?.name ?? '');

  if (!s || s.status !== 'completed') {
    return (
      <>
        <PageHeader title="Workout" left={<button className="icon-btn" onClick={() => nav('/workouts?tab=history')} aria-label="Back"><ChevronLeft size={26} /></button>} />
        <Empty title="Workout not found" body="It may have been deleted." />
      </>
    );
  }

  const st = sessionStats(s, ix);
  const ses = ix.sesBySession.get(s.id) ?? [];
  const sessionPrs = prs.filter((p) => p.sessionId === s.id);
  const primary = new Set<MuscleId>();
  const secondary = new Set<MuscleId>();
  for (const se of ses) {
    const ex = ix.exById.get(se.exerciseId);
    if (!ex || !(ix.setsBySe.get(se.id) ?? []).some(isWorkSet)) continue;
    primary.add(ex.primary);
    ex.secondary.forEach((m) => secondary.add(m));
  }
  const prim = [...primary];
  const sec = [...secondary].filter((m) => !primary.has(m));

  const remove = async () => {
    if (!(await confirm({ title: 'Are you sure you want to delete this workout?', body: 'Its sets and any records set in it will be removed from your history.', confirm: 'Delete', danger: true }))) return;
    await deleteSession(s.id);
    toast('Workout deleted');
    nav('/workouts?tab=history', { replace: true });
  };

  return (
    <>
      <PageHeader
        title={summary ? '' : s.name}
        left={summary ? undefined : <button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ChevronLeft size={26} /></button>}
        right={summary ? <button className="btn-primary btn-sm mr-2" onClick={() => nav('/', { replace: true })}>Done</button> : undefined}
      />
      <Page>
        {summary && (
          <div className="anim-fade pb-2 pt-2 text-center">
            <CircleCheck size={44} className="mx-auto text-good" strokeWidth={1.8} />
            <h1 className="mt-3 text-[26px] font-bold tracking-[-0.02em]">Workout complete</h1>
            <p className="mt-1 text-[15px] text-muted">{s.name} · {formatDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
        )}
        {!summary && <p className="text-[15px] text-muted">{formatDate(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>}

        <div className="card mt-4 grid grid-cols-3 gap-x-3 gap-y-4 p-4">
          <Stat label="Duration" value={formatDurationWords(st.durationMs)} />
          <Stat label="Exercises" value={st.exercises} />
          <Stat label="Sets" value={st.sets} />
          <Stat label="Reps" value={st.reps} />
          <Stat label="Volume" value={w(st.volume)} />
          <Stat label="Records" value={sessionPrs.length} />
        </div>

        {sessionPrs.length > 0 && (
          <Section title="New personal records">
            <div className="space-y-2">
              {sessionPrs.map((p) => (
                <div key={p.id} className="card flex items-center gap-3 bg-gradient-to-r from-warn/[0.14] to-transparent p-4">
                  <Trophy size={22} className="shrink-0 text-warn" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold">{ix.exById.get(p.exerciseId)?.name}</div>
                    <div className="text-[13px] text-muted">{PR_LABEL[p.kind]}{p.range ? ` (${p.range} reps)` : ''} · was {p.kind === 'reps' ? p.previous : w(p.previous)}</div>
                  </div>
                  <div className="text-[17px] font-bold tabular-nums text-warn">{p.kind === 'reps' ? fmtNum(p.value) : w(p.value)}</div>
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section title="Muscles trained">
          <div className="card flex items-center gap-4 p-4">
            <div className="flex h-40 shrink-0 gap-1">
              <MuscleFigure primary={prim} secondary={sec} view="front" crop="full" className="h-full" />
              <MuscleFigure primary={prim} secondary={sec} view="back" crop="full" className="h-full" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {prim.map((m) => <span key={m} className="chip bg-bad/15 text-[#ff7b72]">{MUSCLE_LABEL[m]}</span>)}
              {sec.map((m) => <span key={m} className="chip">{MUSCLE_LABEL[m]}</span>)}
              {!prim.length && <span className="text-[14px] text-muted">No completed sets.</span>}
            </div>
          </div>
        </Section>

        <Section title="Exercises">
          <div className="space-y-2">
            {ses.map((se) => {
              const ex = ix.exById.get(se.exerciseId);
              const sets = ix.setsBySe.get(se.id) ?? [];
              let n = 0;
              return (
                <div key={se.id} className="card p-4">
                  <Link to={`/library/${se.exerciseId}`} className="flex items-center gap-3">
                    <Thumb ex={ex} size={38} />
                    <span className="truncate text-[16px] font-semibold">{ex?.name ?? 'Deleted exercise'}</span>
                  </Link>
                  <div className="mt-2 space-y-1">
                    {sets.map((x) => (
                      <div key={x.id} className={`flex justify-between text-[14px] tabular-nums ${x.completed && !x.warmup ? '' : 'text-faint'}`}>
                        <span className={x.warmup ? 'text-warn' : 'text-muted'}>{x.warmup ? 'Warm-up' : `Set ${++n}`}{x.completed ? '' : ' · not done'}</span>
                        <span>{w(x.weight ?? 0)} × {x.reps ?? 0}{x.rpe ? ` @ ${x.rpe}` : ''}</span>
                      </div>
                    ))}
                  </div>
                  {se.notes && <p className="mt-2 whitespace-pre-wrap border-t border-line/60 pt-2 text-[14px] text-white/80">{se.notes}</p>}
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="Workout notes">
          <textarea className="textarea" value={notes} placeholder="How did it go?" aria-label="Workout notes"
            onChange={(e) => { setNotes(e.target.value); void updateSession(s.id, { notes: e.target.value }); }} />
        </Section>

        <div className="mt-6 flex flex-col gap-2">
          {summary && <button className="btn-primary" onClick={() => nav('/', { replace: true })}>Done</button>}
          <button className="btn-secondary" onClick={() => setSaveOpen(true)}><Save size={17} /> Save as routine</button>
          {!summary && <button className="btn-danger" onClick={() => void remove()}><Trash2 size={17} /> Delete workout</button>}
        </div>
      </Page>

      <Sheet open={saveOpen} onClose={() => setSaveOpen(false)} title="Save as routine">
        <form onSubmit={async (e) => {
          e.preventDefault();
          if (!routineName.trim()) return;
          await saveSessionAsRoutine(s.id, routineName.trim().slice(0, 60));
          setSaveOpen(false);
          toast('Routine saved', 'good');
        }}>
          <label className="label" htmlFor="sr-name">Routine name</label>
          <input id="sr-name" className="input" value={routineName} onChange={(e) => setRoutineName(e.target.value)} autoFocus />
          <button className="btn-primary mt-4 w-full" disabled={!routineName.trim()}>Save routine</button>
        </form>
      </Sheet>
    </>
  );
}
