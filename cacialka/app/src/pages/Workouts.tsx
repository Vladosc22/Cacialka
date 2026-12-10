import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Copy, Dumbbell, EllipsisVertical, Pencil, Play, Plus, Trash2, Trophy } from 'lucide-react';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import { deleteRoutine, duplicateRoutine, scheduleRoutine, startWorkout } from '../lib/actions';
import { sessionStats } from '../lib/stats';
import { formatDate, formatDurationWords, todayISO } from '../lib/dates';
import type { Routine } from '../db/types';
import { Empty, Page, PageHeader, Segmented, Sheet, SheetAction, useConfirm, useToast } from '../components/ui';
import CalendarView from './Calendar';

type Tab = 'routines' | 'calendar' | 'history';

export default function Workouts() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'routines';
  const nav = useNavigate();
  return (
    <>
      <PageHeader
        title="Workouts"
        right={tab === 'routines' ? <button className="icon-btn" onClick={() => nav('/routines/new')} aria-label="New routine"><Plus size={24} /></button> : undefined}
        sub={
          <div className="mx-auto max-w-3xl px-4 pb-3">
            <Segmented value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} options={[
              { value: 'routines', label: 'Routines' }, { value: 'calendar', label: 'Calendar' }, { value: 'history', label: 'History' },
            ]} />
          </div>
        }
      />
      <Page>
        {tab === 'routines' && <Routines />}
        {tab === 'calendar' && <CalendarView />}
        {tab === 'history' && <History />}
      </Page>
    </>
  );
}

/** Start a routine, or resume the workout already in progress. */
export function useStartRoutine() {
  const { active } = useData();
  const nav = useNavigate();
  const confirm = useConfirm();
  return async (routineId: string | null, date = todayISO()) => {
    if (active) {
      if (await confirm({ title: 'Workout in progress', body: `Finish or discard “${active.name}” before starting another.`, confirm: 'Resume it' })) nav('/workout');
      return;
    }
    await startWorkout(routineId, date);
    nav('/workout');
  };
}

function Routines() {
  const { routines, routineExercises, ix } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const start = useStartRoutine();
  const [menu, setMenu] = useState<Routine | null>(null);
  const [schedule, setSchedule] = useState<Routine | null>(null);
  const [date, setDate] = useState(todayISO());

  return (
    <>
      <button className="btn-secondary mt-1 w-full" onClick={() => void start(null)}><Plus size={18} /> Start empty workout</button>
      <h2 className="h-section mb-2.5 mt-6">My routines <span className="text-[14px] font-normal text-faint">{routines.length}</span></h2>
      {routines.length === 0 && <Empty icon={<Dumbbell size={28} />} title="No routines" body="Build a template once, then start it in one tap." action={<button className="btn-primary" onClick={() => nav('/routines/new')}>New routine</button>} />}
      <div className="grid gap-3 md:grid-cols-2">
        {routines.map((r) => {
          const items = routineExercises.filter((x) => x.routineId === r.id).sort((a, b) => a.order - b.order);
          return (
            <div key={r.id} className="card p-4">
              <div className="flex items-start gap-2">
                <Link to={`/routines/${r.id}`} className="min-w-0 flex-1">
                  <h3 className="truncate text-[17px] font-semibold">{r.name}</h3>
                  <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-muted">
                    {items.map((it) => ix.exById.get(it.exerciseId)?.name).filter(Boolean).join(', ') || 'No exercises yet'}
                  </p>
                </Link>
                <button className="icon-btn -mr-2 -mt-1" onClick={() => setMenu(r)} aria-label={`Options for ${r.name}`}><EllipsisVertical size={20} /></button>
              </div>
              <button className="btn-primary mt-3 w-full" onClick={() => void start(r.id)}><Play size={16} fill="currentColor" /> Start {r.name.split('·')[0].trim()}</button>
            </div>
          );
        })}
      </div>

      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        {menu && (
          <>
            <SheetAction icon={<Pencil size={20} />} onClick={() => { setMenu(null); nav(`/routines/${menu.id}`); }}>Edit routine</SheetAction>
            <SheetAction icon={<Copy size={20} />} onClick={async () => { setMenu(null); await duplicateRoutine(menu.id); toast('Routine duplicated', 'good'); }}>Duplicate</SheetAction>
            <SheetAction icon={<CalendarDays size={20} />} onClick={() => { setSchedule(menu); setMenu(null); }}>Schedule on a date</SheetAction>
            <SheetAction danger icon={<Trash2 size={20} />} onClick={async () => {
              setMenu(null);
              if (await confirm({ title: `Are you sure you want to delete ${menu.name}?`, body: 'Its scheduled days are removed too. Past workouts stay in your history.', confirm: 'Delete', danger: true })) {
                await deleteRoutine(menu.id);
                toast('Routine deleted');
              }
            }}>Delete routine</SheetAction>
          </>
        )}
      </Sheet>

      <Sheet open={!!schedule} onClose={() => setSchedule(null)} title={`Schedule ${schedule?.name ?? ''}`}>
        <label className="label" htmlFor="sched-date">Date</label>
        <input id="sched-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn-primary mt-4 w-full" disabled={!date} onClick={async () => {
          if (!schedule) return;
          await scheduleRoutine(date, schedule.id);
          toast(`Scheduled for ${formatDate(date)}`, 'good');
          setSchedule(null);
        }}>Schedule</button>
      </Sheet>
    </>
  );
}

function History() {
  const { ix, prs } = useData();
  const { w } = useUnit();
  const groups = useMemo(() => {
    const out: { month: string; items: typeof ix.completed }[] = [];
    for (const s of ix.completed) {
      const month = s.date.slice(0, 7);
      if (out[out.length - 1]?.month !== month) out.push({ month, items: [] });
      out[out.length - 1].items.push(s);
    }
    return out;
  }, [ix]);

  if (!ix.completed.length) return <Empty icon={<Dumbbell size={28} />} title="No workouts yet" body="Finished workouts land here with every set, note and record." />;
  return (
    <>
      {groups.map((g) => (
        <section key={g.month} className="mb-6">
          <h2 className="h-section mb-2.5 mt-2">{new Date(`${g.month}-01T00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
          <div className="space-y-2">
            {g.items.map((s) => {
              const st = sessionStats(s, ix);
              const pr = prs.filter((p) => p.sessionId === s.id).length;
              return (
                <Link key={s.id} to={`/history/${s.id}`} className="card block p-4 active:opacity-80">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="truncate text-[16px] font-semibold">{s.name}</h3>
                    <span className="shrink-0 text-[13px] text-muted">{formatDate(s.date)}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[14px] tabular-nums text-muted">
                    <span>{formatDurationWords(st.durationMs)}</span>
                    <span>{st.sets} sets</span>
                    <span>{w(st.volume)}</span>
                    {pr > 0 && <span className="flex items-center gap-1 text-warn"><Trophy size={14} /> {pr}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
