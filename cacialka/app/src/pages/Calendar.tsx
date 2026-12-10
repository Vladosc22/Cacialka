import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Moon, Play, Trash2, CalendarDays } from 'lucide-react';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import { deleteEvent, markRestDay, moveEvent, scheduleRoutine } from '../lib/actions';
import { sessionStats } from '../lib/stats';
import { addDays, formatDate, formatDurationWords, startOfWeek, toISODate, todayISO } from '../lib/dates';
import { MUSCLE_LABEL, type CalendarEvent, type Session } from '../db/types';
import { Segmented, Sheet, useConfirm, useToast } from '../components/ui';
import { useStartRoutine } from './Workouts';

type DayStatus = 'done' | 'scheduled' | 'missed' | 'rest' | null;

export default function CalendarView() {
  const { calendar, ix, routines } = useData();
  const today = todayISO();
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(today);

  const byDate = useMemo(() => {
    const ev = new Map<string, CalendarEvent[]>();
    for (const e of calendar) ev.set(e.date, [...(ev.get(e.date) ?? []), e]);
    const done = new Map<string, Session[]>();
    for (const s of ix.completed) done.set(s.date, [...(done.get(s.date) ?? []), s]);
    return { ev, done };
  }, [calendar, ix]);

  const status = (d: string): DayStatus => {
    if (byDate.done.has(d)) return 'done';
    const ev = byDate.ev.get(d) ?? [];
    if (ev.some((e) => e.kind === 'scheduled')) return d < today ? 'missed' : 'scheduled';
    if (ev.some((e) => e.kind === 'rest')) return 'rest';
    return null;
  };

  const days = useMemo(() => {
    if (mode === 'week') {
      const s = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(s, i));
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const s = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(s, i));
  }, [mode, cursor]);

  const shift = (dir: number) => setCursor((c) => (mode === 'week' ? addDays(c, dir * 7) : new Date(c.getFullYear(), c.getMonth() + dir, 1)));
  const title = mode === 'month'
    ? cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : `${formatDate(toISODate(days[0]), { day: 'numeric', month: 'short' })} – ${formatDate(toISODate(days[6]), { day: 'numeric', month: 'short' })}`;
  const routineName = (id: string | null) => routines.find((r) => r.id === id)?.name ?? 'Deleted routine';

  return (
    <div className="md:grid md:grid-cols-[1fr_320px] md:gap-6">
      <div>
        <div className="mb-3 flex items-center gap-2">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous"><ChevronLeft size={22} /></button>
          <h2 className="flex-1 text-center text-[17px] font-semibold">{title}</h2>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next"><ChevronRight size={22} /></button>
        </div>
        <div className="mb-3 flex items-center gap-2">
          <Segmented className="flex-1" value={mode} onChange={setMode} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]} />
          <button className="btn-secondary btn-sm" onClick={() => { setCursor(new Date()); setSelected(today); }}>Today</button>
        </div>

        {mode === 'month' ? (
          <div className="card p-2">
            <div className="grid grid-cols-7 pb-1 text-center text-[12px] text-faint">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {days.map((d) => {
                const iso = toISODate(d);
                const st = status(iso);
                const inMonth = d.getMonth() === cursor.getMonth();
                const sel = iso === selected;
                return (
                  <button key={iso} onClick={() => setSelected(iso)} aria-label={`${formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' })}${st ? `, ${st}` : ''}`} aria-pressed={sel}
                    className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-[15px] tabular-nums transition-colors ${sel ? 'bg-white text-black' : inMonth ? '' : 'text-faint/60'}`}>
                    <span className={iso === today && !sel ? 'font-bold text-accent' : 'font-medium'}>{d.getDate()}</span>
                    <Dot status={st} />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="card divide-y divide-line/60">
            {days.map((d) => {
              const iso = toISODate(d);
              const st = status(iso);
              const ev = byDate.ev.get(iso) ?? [];
              const done = byDate.done.get(iso) ?? [];
              return (
                <button key={iso} onClick={() => setSelected(iso)} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${iso === selected ? 'bg-white/[0.06]' : ''}`}>
                  <div className="w-12 shrink-0">
                    <div className="text-[12px] text-muted">{formatDate(iso, { weekday: 'short' })}</div>
                    <div className={`text-[18px] font-semibold tabular-nums ${iso === today ? 'text-accent' : ''}`}>{d.getDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1 text-[15px]">
                    {done.map((s) => <div key={s.id} className="truncate text-good">{s.name}</div>)}
                    {!done.length && ev.filter((e) => e.kind === 'scheduled').map((e) => <div key={e.id} className={`truncate ${st === 'missed' ? 'text-bad' : ''}`}>{routineName(e.routineId)}{st === 'missed' ? ' · missed' : ''}</div>)}
                    {st === 'rest' && <div className="text-muted">Rest day</div>}
                    {!st && <div className="text-faint">—</div>}
                  </div>
                  <Dot status={st} />
                </button>
              );
            })}
          </div>
        )}
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[12px] text-muted">
          {(['done', 'scheduled', 'missed', 'rest'] as const).map((s) => (
            <span key={s} className="flex items-center gap-1.5"><Dot status={s} /> {s === 'done' ? 'Completed' : s === 'scheduled' ? 'Planned' : s === 'missed' ? 'Missed' : 'Rest'}</span>
          ))}
        </div>
      </div>

      <DayPanel date={selected} events={byDate.ev.get(selected) ?? []} sessions={byDate.done.get(selected) ?? []} routineName={routineName} />
    </div>
  );
}

function Dot({ status }: { status: DayStatus }) {
  if (status === 'done') return <span className="h-1.5 w-1.5 rounded-full bg-good" />;
  if (status === 'scheduled') return <span className="h-1.5 w-1.5 rounded-full bg-accent" />;
  if (status === 'missed') return <span className="h-1.5 w-1.5 rounded-full border border-bad" />;
  if (status === 'rest') return <span className="h-[2px] w-2 rounded-full bg-muted" />;
  return <span className="h-1.5 w-1.5" />;
}

function DayPanel({ date, events, sessions, routineName }: { date: string; events: CalendarEvent[]; sessions: Session[]; routineName: (id: string | null) => string }) {
  const { routines, ix } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const start = useStartRoutine();
  const { w } = useUnit();
  const [moving, setMoving] = useState<CalendarEvent | null>(null);
  const [moveTo, setMoveTo] = useState(date);
  const [pick, setPick] = useState('');
  const today = todayISO();
  const scheduled = events.filter((e) => e.kind === 'scheduled');
  const isRest = events.some((e) => e.kind === 'rest');

  return (
    <section className="mt-6 md:mt-0" aria-label="Selected day">
      <h2 className="h-section">{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>

      {sessions.map((s) => {
        const st = sessionStats(s, ix);
        return (
          <Link key={s.id} to={`/history/${s.id}`} className="card mt-3 block border-l-[3px] border-good p-4">
            <div className="text-[16px] font-semibold">{s.name}</div>
            <div className="mt-1 flex flex-wrap gap-x-4 text-[14px] tabular-nums text-muted">
              <span>{formatDurationWords(st.durationMs)}</span><span>{st.exercises} exercise{st.exercises === 1 ? "" : "s"}</span><span>{st.sets} sets · {st.reps} reps</span><span>{w(st.volume)}</span>
            </div>
            {st.muscles.length > 0 && <div className="mt-2 text-[13px] text-faint">{st.muscles.map((m) => MUSCLE_LABEL[m]).join(', ')}</div>}
            {s.notes && <p className="mt-2 line-clamp-2 text-[14px] text-white/80">{s.notes}</p>}
          </Link>
        );
      })}

      {scheduled.map((e) => (
        <div key={e.id} className="card mt-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-[16px] font-semibold">{routineName(e.routineId)}</div>
              <div className="text-[13px] text-muted">{sessions.length ? 'Planned · done' : date < today ? 'Planned · missed' : 'Planned'}</div>
            </div>
            <button className="icon-btn text-faint" aria-label="Remove from calendar" onClick={async () => {
              if (!(await confirm({ title: `Are you sure you want to remove ${routineName(e.routineId)} from ${formatDate(date)}?`, confirm: 'Remove', danger: true }))) return;
              await deleteEvent(e.id);
              toast('Removed from calendar');
            }}><Trash2 size={18} /></button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn-primary btn-sm" disabled={date > today || !e.routineId} onClick={() => void start(e.routineId, date)}><Play size={14} fill="currentColor" /> {date < today ? 'Log it' : 'Start'}</button>
            <button className="btn-secondary btn-sm" onClick={() => { setMoving(e); setMoveTo(date); }}><CalendarDays size={15} /> Move</button>
          </div>
        </div>
      ))}

      {isRest && !sessions.length && (
        <div className="card mt-3 flex items-center gap-3 p-4">
          <Moon size={18} className="text-muted" />
          <span className="flex-1 text-[15px]">Rest day</span>
          <button className="btn-secondary btn-sm" onClick={() => { for (const e of events.filter((x) => x.kind === 'rest')) void deleteEvent(e.id); }}>Clear</button>
        </div>
      )}
      {!sessions.length && !scheduled.length && !isRest && <p className="mt-2 text-[14px] text-muted">Nothing planned.</p>}

      <div className="mt-4 flex gap-2">
        <select className="input flex-1 text-[15px]" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Routine to schedule">
          <option value="">Schedule a routine…</option>
          {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <button className="btn-primary btn-sm" disabled={!pick} onClick={async () => { await scheduleRoutine(date, pick); setPick(''); toast('Scheduled', 'good'); }}>Add</button>
      </div>
      {!isRest && <button className="btn-secondary btn-sm mt-2 w-full" onClick={async () => { await markRestDay(date); toast('Marked as rest day'); }}><Moon size={15} /> Mark as rest day</button>}

      <Sheet open={!!moving} onClose={() => setMoving(null)} title="Move workout">
        <label className="label" htmlFor="move-date">New date</label>
        <input id="move-date" type="date" className="input" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} />
        <button className="btn-primary mt-4 w-full" disabled={!moveTo} onClick={async () => {
          if (!moving) return;
          await moveEvent(moving.id, moveTo);
          setMoving(null);
          toast(`Moved to ${formatDate(moveTo)}`, 'good');
        }}>Move</button>
      </Sheet>
    </section>
  );
}
