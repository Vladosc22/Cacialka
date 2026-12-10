import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, Copy, EllipsisVertical, Flame, Plus, Save, Timer, Trash2, TrendingUp } from 'lucide-react';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import {
  addExerciseToSession, addSet, deleteSession, deleteSet, duplicateSet, finishWorkout, moveSessionExercise,
  removeSessionExercise, reorderSessionExercises, saveSessionAsRoutine, startWorkout, toggleSet, updateSession, updateSessionExercise, updateSet,
} from '../lib/actions';
import { INCREMENT_KG, parseRange, previousPerformance, suggestNext } from '../lib/stats';
import { formatClock, formatDate, formatDuration, REST_OPTIONS, restLabel } from '../lib/dates';
import { rest, useNow, useRest } from '../lib/rest';
import type { SessionExercise, SetEntry } from '../db/types';
import { Empty, Sheet, SheetAction, Thumb, useConfirm, useToast } from '../components/ui';
import { ExercisePicker } from './Library';
import { ReorderSheet } from '../components/ReorderSheet';
import { ExercisePeek } from '../components/ExercisePeek';


/** Text field that writes to the database on every change but never fights the cursor while focused. */
function useField(dbValue: string, commit: (v: string) => void) {
  const [value, setValue] = useState(dbValue);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setValue(dbValue); }, [dbValue]);
  return {
    value,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setValue(e.target.value); commit(e.target.value); },
    onFocus: () => { focused.current = true; },
    onBlur: () => { focused.current = false; setValue(dbValue); },
  };
}

/** Parse a number typed on a phone keypad ("62,5" works). null = empty, undefined = invalid. */
function parseNum(s: string, max: number, int = false): number | null | undefined {
  const t = s.replace(',', '.').trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > max) return undefined;
  return int ? Math.round(n) : Math.round(n * 100) / 100;
}
const fmt = (n: number | null) => (n == null ? '' : String(n));
const lines = (v: string) => Math.min(8, Math.max(1, v.split('\n').length));

export default function Logger() {
  const { active, ix, settings } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const now = useNow(!!active, 1000);
  const [picker, setPicker] = useState(false);
  const [timerSheet, setTimerSheet] = useState(false);
  const [saveSheet, setSaveSheet] = useState(false);
  const [reorder, setReorder] = useState(false);

  // Keep the screen on during a workout so the phone doesn't lock between sets.
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => { document.removeEventListener('visibilitychange', acquire); void lock?.release().catch(() => undefined); };
  }, [active?.id]); // re-lock only when a different workout starts
  const [routineName, setRoutineName] = useState('');
  const name = useField(active?.name ?? '', (v) => active && void updateSession(active.id, { name: v.slice(0, 60) || 'Workout' }));
  const notes = useField(active?.notes ?? '', (v) => active && void updateSession(active.id, { notes: v }));

  if (!active) {
    return (
      <div className="pt-safe mx-auto max-w-lg px-4">
        <Empty
          title="No workout in progress"
          body="Start one from a routine, or start empty and add exercises as you go."
          action={
            <div className="flex flex-col gap-2">
              <button className="btn-primary" onClick={() => void startWorkout(null)}>Start empty workout</button>
              <button className="btn-secondary" onClick={() => nav('/workouts')}>Choose a routine</button>
            </div>
          }
        />
      </div>
    );
  }

  const ses = ix.sesBySession.get(active.id) ?? [];
  const allSets = ses.flatMap((se) => ix.setsBySe.get(se.id) ?? []);
  const doneCount = allSets.filter((s) => s.completed).length;

  const finish = async () => {
    if (!doneCount) {
      if (await confirm({ title: 'Nothing logged yet. Are you sure you want to discard this workout?', body: 'Tick at least one set to save it instead.', confirm: 'Discard workout', danger: true })) await discard(true);
      return;
    }
    const open = allSets.filter((s) => !s.completed && (s.reps != null || s.weight != null)).length;
    const ok = await confirm({
      title: 'Finish workout?',
      body: open ? `${open} set${open > 1 ? 's are' : ' is'} not ticked. ${open > 1 ? 'They' : 'It'} will be saved but won't count toward stats or records.` : `${doneCount} set${doneCount > 1 ? 's' : ''} logged.`,
      confirm: 'Finish',
    });
    if (!ok) return;
    const id = active.id;
    await finishWorkout(id);
    rest.skip();
    nav(`/summary/${id}`, { replace: true });
  };

  const discard = async (skipConfirm = false) => {
    if (!skipConfirm && !(await confirm({ title: 'Are you sure you want to discard this workout?', body: 'Everything logged in this workout will be deleted.', confirm: 'Discard', danger: true }))) return;
    await deleteSession(active.id);
    rest.skip();
    toast('Workout discarded');
    nav('/', { replace: true });
  };

  return (
    <div className="mx-auto min-h-dvh max-w-2xl pb-[calc(env(safe-area-inset-bottom)+120px)]">
      <header className="pt-safe sticky top-0 z-30 border-b border-white/[0.06] bg-bg/90 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-1 px-2">
          <button className="icon-btn" onClick={() => ((window.history.state as { idx?: number } | null)?.idx ? nav(-1) : nav('/'))} aria-label="Minimise workout"><ChevronDown size={26} /></button>
          <div className="min-w-0 flex-1">
            <div className="text-[16px] font-semibold tabular-nums text-accent" aria-label="Workout duration">{formatDuration(now - active.startedAt)}</div>
            <div className="text-[12px] text-muted">{doneCount}/{allSets.length} sets</div>
          </div>
          <button className="icon-btn" onClick={() => setTimerSheet(true)} aria-label="Rest timer"><Timer size={22} /></button>
          <button className="btn-primary btn-sm ml-1 mr-1 px-4" onClick={() => void finish()}>Finish</button>
        </div>
      </header>

      <div className="px-4 pt-4">
        <input {...name} className="h-11 w-full bg-transparent text-[24px] font-bold tracking-[-0.02em] outline-none" aria-label="Workout name" maxLength={60} />
        <div className="text-[13px] text-muted">{formatDate(active.date, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <textarea {...notes} rows={lines(notes.value)} placeholder="Workout notes: sleep, energy, how it went…" aria-label="Workout notes"
          className="mt-3 min-h-12 w-full resize-none rounded-xl bg-card px-3 py-3 text-[15px] leading-snug outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/50" />
      </div>

      {ses.length === 0 && <Empty title="No exercises yet" body="Add the first exercise to start logging sets." />}
      {ses.map((se, i) => (
        <ExerciseBlock key={se.id} se={se} first={i === 0} last={i === ses.length - 1} autoRest={settings.autoRest} onReorder={() => setReorder(true)} />
      ))}

      <div className="mt-6 flex flex-col gap-2 px-4">
        <button className="btn-primary" onClick={() => setPicker(true)}><Plus size={19} /> Add exercise</button>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={() => { setRoutineName(active.name); setSaveSheet(true); }}><Save size={17} /> Save as routine</button>
          <button className="btn-danger" onClick={() => void discard()}><Trash2 size={17} /> Discard</button>
        </div>
      </div>

      <ReorderSheet open={reorder} onClose={() => setReorder(false)}
        items={ses.map((se) => ({ id: se.id, label: ix.exById.get(se.exerciseId)?.name ?? 'Deleted exercise' }))}
        onDone={(ids) => { void reorderSessionExercises(ids); setReorder(false); }} />
      <RestBar />
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={async (ids) => { for (const id of ids) await addExerciseToSession(active.id, id); }} />

      <Sheet open={timerSheet} onClose={() => setTimerSheet(false)} title="Start a rest timer">
        <RestGrid value={-1} onPick={(s) => { if (s) rest.start(s); else rest.skip(); setTimerSheet(false); }} />
      </Sheet>

      <Sheet open={saveSheet} onClose={() => setSaveSheet(false)} title="Save as routine">
        <form onSubmit={async (e) => {
          e.preventDefault();
          if (!routineName.trim()) return;
          await saveSessionAsRoutine(active.id, routineName.trim().slice(0, 60));
          setSaveSheet(false);
          toast('Routine saved', 'good');
        }}>
          <label className="label" htmlFor="rname">Routine name</label>
          <input id="rname" className="input" value={routineName} onChange={(e) => setRoutineName(e.target.value)} autoFocus />
          <p className="mt-2 text-[13px] text-muted">Saves these exercises, set counts, rep ranges and rest times as a template.</p>
          <button className="btn-primary mt-4 w-full" disabled={!routineName.trim()}>Save routine</button>
        </form>
      </Sheet>
    </div>
  );
}

function RestGrid({ value, onPick }: { value: number; onPick: (s: number) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 pb-2">
      {REST_OPTIONS.map((s) => (
        <button key={s} className={`btn ${value === s ? 'bg-accent' : 'bg-card2'}`} onClick={() => onPick(s)}>{s === 0 ? (value === -1 ? 'Stop' : 'Off') : restLabel(s)}</button>
      ))}
    </div>
  );
}

function ExerciseBlock({ se, first, last, autoRest, onReorder }: { se: SessionExercise; first: boolean; last: boolean; autoRest: boolean; onReorder: () => void }) {
  const { ix } = useData();
  const confirm = useConfirm();
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const [restSheet, setRestSheet] = useState(false);
  const [peek, setPeek] = useState(false);
  const ex = ix.exById.get(se.exerciseId);
  const sets = ix.setsBySe.get(se.id) ?? [];
  const prev = previousPerformance(se.exerciseId, ix, se.sessionId);
  const notes = useField(se.notes, (v) => void updateSessionExercise(se.id, { notes: v }));
  const { u, w, toKg } = useUnit();
  const { routineExercises } = useData();
  // Rep range from this workout, else from any routine that has the exercise.
  const range = parseRange(se.targetReps || routineExercises.find((r) => r.exerciseId === se.exerciseId)?.reps || '');
  const sug = suggestNext(prev, range, u === 'lb' ? toKg(5) : INCREMENT_KG[ex?.equipment ?? 'other'] ?? 2.5);
  const work = sets.filter((s) => !s.warmup);
  const applyTargets = () => {
    if (!sug) return;
    work.forEach((s, k) => {
      if (s.completed) return;
      const t = sug.sets[k] ?? sug.sets[sug.sets.length - 1];
      void updateSet(s.id, { weight: t.weight, reps: t.reps });
    });
    toast('Targets filled in', 'good');
  };
  const done = sets.filter((s) => s.completed).length;
  const pct = sets.length ? done / sets.length : 0;
  let workNo = 0;

  return (
    <section className="mt-6 px-4" aria-label={ex?.name}>
      <div className="flex items-center gap-3">
        <button onClick={() => setPeek(true)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Show how to do ${ex?.name ?? 'this exercise'}`}>
          <Thumb ex={ex} size={42} />
          <span className="truncate text-[17px] font-semibold text-accent">{ex?.name ?? 'Deleted exercise'}</span>
        </button>
        <Ring pct={pct} />
        <button className="icon-btn -mr-2" onClick={() => setMenu(true)} aria-label={`Options for ${ex?.name}`}><EllipsisVertical size={20} /></button>
      </div>
      <textarea {...notes} rows={lines(notes.value)} placeholder="Add notes here…" aria-label={`Notes for ${ex?.name}`}
        className="mt-1 min-h-11 w-full resize-none bg-transparent py-2.5 text-[15px] leading-snug text-white/90 outline-none placeholder:text-faint" />
      <div className="flex items-center gap-3 text-[14px]">
        <button className="-ml-1 flex min-h-11 items-center gap-1.5 px-1 text-accent" onClick={() => setRestSheet(true)}>
          <Timer size={16} /> Rest timer: {restLabel(se.rest)}
        </button>
        {se.targetReps && <span className="text-muted">Target {se.targetReps} reps</span>}
      </div>
      {sug && !work.every((s) => s.completed) && (
        <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-accent/10 py-1.5 pl-3 pr-1.5" aria-label="Suggested target">
          <TrendingUp size={17} className="shrink-0 text-accent" />
          <span className="min-w-0 flex-1 text-[14px] leading-snug">
            {sug.kind === 'increase' && <>All sets hit {range?.[1]} last time. Go up: <b>{w(sug.sets[0].weight ?? 0)} × {sug.sets[0].reps}</b></>}
            {sug.kind === 'reps' && <>Same weight, beat last time: <b>{sug.sets.map((s) => s.reps).join(' / ')} reps</b></>}
            {sug.kind === 'maxed' && <>Top of the range on every set. Add load or a harder variation.</>}
          </span>
          {sug.kind !== 'maxed' && <button className="btn btn-sm shrink-0 bg-accent text-white" onClick={applyTargets}>Apply</button>}
        </div>
      )}

      <div className="mt-2 grid grid-cols-[30px_minmax(0,1fr)_54px_48px_44px] min-[360px]:grid-cols-[34px_minmax(0,1fr)_62px_54px_48px_44px] items-center gap-x-1 px-1 text-[12px] font-medium text-faint">
        <span className="text-center">Set</span><span className="hidden pl-1 min-[360px]:block">Previous</span><span className="text-center">{u}</span><span className="text-center">Reps</span><span className="text-center">RPE</span>
        <span className="flex justify-center"><Check size={15} /></span>
      </div>
      <div className="mt-1 space-y-1">
        {sets.map((s) => {
          const idx = s.warmup ? -1 : workNo++;
          return <SetRow key={s.id} s={s} label={s.warmup ? 'W' : String(idx + 1)} prev={s.warmup ? undefined : prev[idx]} rest={se.rest} autoRest={autoRest} />;
        })}
      </div>
      <button className="btn mt-2 h-12 w-full bg-card2 text-[15px] font-medium" onClick={() => void addSet(se.id)}><Plus size={17} /> Add set</button>

      <Sheet open={menu} onClose={() => setMenu(false)} title={ex?.name}>
        <SheetAction icon={<ArrowUp size={20} />} onClick={() => { void moveSessionExercise(se.id, -1); setMenu(false); }}>{first ? 'Already first' : 'Move up'}</SheetAction>
        <SheetAction icon={<ArrowDown size={20} />} onClick={() => { void moveSessionExercise(se.id, 1); setMenu(false); }}>{last ? 'Already last' : 'Move down'}</SheetAction>
        <SheetAction icon={<ArrowUpDown size={20} />} onClick={() => { setMenu(false); onReorder(); }}>Reorder exercises</SheetAction>
        <SheetAction icon={<Timer size={20} />} onClick={() => { setMenu(false); setRestSheet(true); }}>Rest timer</SheetAction>
        <SheetAction danger icon={<Trash2 size={20} />} onClick={async () => {
          setMenu(false);
          if (!(await confirm({ title: `Are you sure you want to remove ${ex?.name ?? 'this exercise'}?`, body: done ? `${done} completed set${done > 1 ? 's' : ''} will be deleted.` : undefined, confirm: 'Remove', danger: true }))) return;
          await removeSessionExercise(se.id);
          toast('Exercise removed');
        }}>Remove exercise</SheetAction>
      </Sheet>
      <ExercisePeek ex={peek ? ex ?? null : null} onClose={() => setPeek(false)} />
      <Sheet open={restSheet} onClose={() => setRestSheet(false)} title={`Rest after each set`}>
        <RestGrid value={se.rest} onPick={(s) => { void updateSessionExercise(se.id, { rest: s }); setRestSheet(false); }} />
      </Sheet>
    </section>
  );
}

function SetRow({ s, label, prev, rest: restSec, autoRest }: { s: SetEntry; label: string; prev?: SetEntry; rest: number; autoRest: boolean }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { u, show, toKg } = useUnit();
  const [menu, setMenu] = useState(false);
  const commit = (key: 'weight' | 'reps' | 'rpe', max: number, int: boolean, min = 0) => (v: string) => {
    const n = parseNum(v, max, int);
    if (n === undefined || (n !== null && n < min)) return; // invalid input stays on screen, never saved
    void updateSet(s.id, { [key]: key === 'weight' && n != null ? toKg(n) : n });
  };
  const weight = useField(fmt(s.weight == null ? null : show(s.weight)), commit('weight', 5000, false));
  const reps = useField(fmt(s.reps), commit('reps', 1000, true));
  const rpe = useField(fmt(s.rpe), commit('rpe', 10, false, 1));

  const check = async () => {
    const wasDone = s.completed;
    const ok = await toggleSet(s.id);
    if (wasDone) return;
    if (!ok) { toast('Enter reps first', 'bad'); return; }
    try { navigator.vibrate?.(12); } catch { /* unsupported */ }
    if (autoRest && restSec > 0) rest.start(restSec);
  };

  const cell = `h-11 w-full rounded-xl text-center text-[16px] font-semibold tabular-nums outline-none placeholder:font-medium placeholder:text-faint focus:ring-2 focus:ring-accent/60 ${s.completed ? 'bg-transparent' : 'bg-white/[0.06]'}`;
  return (
    <div className={`grid grid-cols-[30px_minmax(0,1fr)_54px_48px_44px] min-[360px]:grid-cols-[34px_minmax(0,1fr)_62px_54px_48px_44px] items-center gap-x-1 rounded-xl px-1 py-1 transition-colors duration-200 ${s.completed ? 'bg-good/[0.18]' : ''}`}>
      <button className={`h-11 rounded-xl text-[16px] font-bold ${s.warmup ? 'text-warn' : ''}`} onClick={() => setMenu(true)} aria-label={`Set ${label} options`}>{label}</button>
      <button
        className="hidden h-11 truncate pl-1 text-left text-[14px] tabular-nums text-faint min-[360px]:block"
        disabled={!prev}
        aria-label={prev ? `Use previous: ${show(prev.weight ?? 0)} ${u} × ${prev.reps}` : 'No previous set'}
        onClick={() => prev && void updateSet(s.id, { weight: prev.weight, reps: prev.reps })}
      >
        {prev ? `${show(prev.weight ?? 0)} × ${prev.reps}` : '—'}
      </button>
      <input {...weight} className={cell} inputMode="decimal" placeholder={prev?.weight != null ? String(show(prev.weight)) : '0'} aria-label={`Set ${label} weight in ${u}`} />
      <input {...reps} className={cell} inputMode="numeric" placeholder={prev?.reps != null ? String(prev.reps) : '0'} aria-label={`Set ${label} reps`} />
      <input {...rpe} className={`${cell} text-[15px]`} inputMode="decimal" placeholder="–" aria-label={`Set ${label} RPE`} />
      <button
        onClick={() => void check()}
        aria-pressed={s.completed}
        aria-label={s.completed ? `Mark set ${label} not done` : `Complete set ${label}`}
        className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl transition-[background-color,transform] duration-150 active:scale-90 ${s.completed ? 'bg-good text-black' : 'bg-white/[0.08] text-white/50'}`}
      >
        <Check size={19} strokeWidth={3} />
      </button>
      <Sheet open={menu} onClose={() => setMenu(false)} title={`Set ${label}`}>
        <SheetAction icon={<Flame size={20} />} onClick={() => { void updateSet(s.id, { warmup: !s.warmup }); setMenu(false); }}>{s.warmup ? 'Mark as working set' : 'Mark as warm-up'}</SheetAction>
        <SheetAction icon={<Copy size={20} />} onClick={() => { void duplicateSet(s.id); setMenu(false); }}>Duplicate set</SheetAction>
        <SheetAction danger icon={<Trash2 size={20} />} onClick={async () => {
          setMenu(false);
          if (await confirm({ title: `Are you sure you want to delete set ${label}?`, confirm: 'Delete', danger: true })) void deleteSet(s.id);
        }}>Delete set</SheetAction>
      </Sheet>
    </div>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 13, c = 2 * Math.PI * r;
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" className="shrink-0" role="img" aria-label={`${Math.round(pct * 100)}% of sets done`}>
      <circle cx="17" cy="17" r={r} fill="none" stroke="#2e2e35" strokeWidth="3" />
      <circle cx="17" cy="17" r={r} fill="none" stroke={pct >= 1 ? '#30d158' : '#3d8bff'} strokeWidth="3" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform="rotate(-90 17 17)" className="transition-[stroke-dashoffset] duration-300" />
      <text x="17" y="20.5" textAnchor="middle" fontSize="9" fontWeight="600" fill="#9a9aa3">{Math.round(pct * 100)}</text>
    </svg>
  );
}

function RestBar() {
  const r = useRest();
  const now = useNow(!!r, 200);
  if (!r) return null;
  const left = Math.max(0, (r.endAt - now) / 1000);
  return (
    <div className="anim-sheet fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-[#141417]/95 backdrop-blur-xl" role="timer" aria-label="Rest timer">
      <div className="h-[3px] bg-white/10"><div className="h-full bg-accent transition-[width] duration-200 ease-linear" style={{ width: `${(left / r.duration) * 100}%` }} /></div>
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2.5">
        <button className="btn-secondary h-11 w-16" onClick={() => rest.add(-15)} aria-label="15 seconds less">−15</button>
        <div className="flex-1 text-center text-[28px] font-semibold tabular-nums tracking-[-0.02em]">{formatClock(left)}</div>
        <button className="btn-secondary h-11 w-16" onClick={() => rest.add(15)} aria-label="15 seconds more">+15</button>
        <button className="btn-primary h-11 w-20" onClick={() => rest.skip()}>Skip</button>
      </div>
    </div>
  );
}
