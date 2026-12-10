import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, Trash2, Trophy } from 'lucide-react';
import { deleteBodyweight, saveBodyweight } from '../lib/actions';
import { useData } from '../lib/data';
import { useUnit } from '../lib/units';
import {
  daysInRange, exerciseHistory, fmtNum, intensityLevel, isWorkSet, muscleActivity, PR_LABEL, totals, weekStreaks, weekSummary,
} from '../lib/stats';
import { addDays, formatDate, fromISODate, startOfWeek, toISODate, todayISO } from '../lib/dates';
import { MUSCLES, MUSCLE_LABEL, type MuscleId } from '../db/types';
import { Body, HEAT } from '../components/Body';
import { Empty, Page, PageHeader, Section, Segmented, Stat, useConfirm, useToast } from '../components/ui';

type Tab = 'overview' | 'muscles' | 'exercises' | 'records';

export default function Progress() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  return (
    <>
      <PageHeader title="Progress" sub={
        <div className="mx-auto max-w-3xl px-4 pb-3">
          <Segmented value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} options={[
            { value: 'overview', label: 'Overview' }, { value: 'muscles', label: 'Muscles' }, { value: 'exercises', label: 'Exercises' }, { value: 'records', label: 'Records' },
          ]} />
        </div>
      } />
      <Page>
        {tab === 'overview' && <Overview />}
        {tab === 'muscles' && <Muscles />}
        {tab === 'exercises' && <Exercises />}
        {tab === 'records' && <Records />}
      </Page>
    </>
  );
}

const diff = (cur: number, prev: number) => {
  const d = cur - prev;
  if (!prev && !cur) return undefined;
  return d === 0 ? 'same as week before' : `${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))} vs week before`;
};

function Overview() {
  const { ix, prs, settings } = useData();
  const { u, w, show } = useUnit();
  const [offset, setOffset] = useState(0);
  const all = totals(ix);
  const streak = weekStreaks(ix, settings.weeklyTarget);
  const thisMonday = startOfWeek(new Date());
  const ws = addDays(thisMonday, offset * 7);
  const wk = weekSummary(ix, prs, ws);
  const p = weekSummary(ix, prs, addDays(ws, -7));
  const monday = toISODate(thisMonday);
  const bars = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const s = weekSummary(ix, prs, addDays(fromISODate(monday), (i - 7) * 7));
    return { week: s.start, volume: Math.round(show(s.volume)), workouts: s.workouts };
  }), [ix, prs, monday, u]); // show() changes only with u

  if (!ix.completed.length) return <><Empty title="No workouts yet" body="Finish your first workout and your stats, charts and weekly report start here." /><Bodyweight /></>;
  return (
    <>
      <div className="card grid grid-cols-3 gap-x-3 gap-y-4 p-4">
        <Stat label="Workouts" value={all.workouts} />
        <Stat label="Hours" value={fmtNum(all.durationMs / 3600000)} />
        <Stat label="Sets" value={fmtNum(all.sets)} />
        <Stat label="Reps" value={fmtNum(all.reps)} />
        <Stat label="Volume" value={`${fmtNum(show(all.volume))}`} sub={u} />
        <Stat label="Week streak" value={streak.current} sub={`longest ${streak.longest} · target ${settings.weeklyTarget}/wk`} />
      </div>

      <Section title="Weekly report" right={
        <div className="flex items-center">
          <button className="icon-btn" onClick={() => setOffset(offset - 1)} aria-label="Previous week"><ChevronLeft size={20} /></button>
          <span className="min-w-[96px] text-center text-[13px] text-muted">{offset === 0 ? 'This week' : `${formatDate(wk.start, { day: 'numeric', month: 'short' })} – ${formatDate(wk.end, { day: 'numeric', month: 'short' })}`}</span>
          <button className="icon-btn" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} aria-label="Next week"><ChevronRight size={20} /></button>
        </div>
      }>
        <div className="card p-4">
          <div className="grid grid-cols-2 gap-x-3 gap-y-4">
            <Stat label="Workouts" value={wk.workouts} sub={diff(wk.workouts, p.workouts)} />
            <Stat label="Exercises" value={wk.exercises} sub={diff(wk.exercises, p.exercises)} />
            <Stat label="Sets" value={wk.sets} sub={diff(wk.sets, p.sets)} />
            <Stat label="Volume" value={w(wk.volume)} sub={diff(show(wk.volume), show(p.volume))} />
            <Stat label="New records" value={wk.prs} sub={diff(wk.prs, p.prs)} />
            <Stat label="Muscle groups" value={wk.muscles.length} sub={diff(wk.muscles.length, p.muscles.length)} />
          </div>
          {wk.muscles.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line/60 pt-3">
              {wk.muscles.map((m) => <span key={m} className="chip h-7 text-[13px]">{MUSCLE_LABEL[m]}</span>)}
            </div>
          )}
        </div>
      </Section>

      <Section title="Weekly volume" right={<span className="text-[13px] text-muted">last 8 weeks, {u}</span>}>
        <div className="card h-52 p-3 pt-4">
          <ResponsiveContainer>
            <BarChart data={bars} margin={{ top: 4, right: 4, bottom: 0, left: -14 }}>
              <CartesianGrid stroke="#2e2e35" vertical={false} />
              <XAxis dataKey="week" tickFormatter={(d: string) => formatDate(d, { day: 'numeric', month: 'short' })} tick={{ fill: '#62626b', fontSize: 11 }} axisLine={false} tickLine={false} interval={1} />
              <YAxis tick={{ fill: '#62626b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => fmtNum(v)} width={44} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#232328', border: 'none', borderRadius: 12, color: '#fff' }}
                labelFormatter={(d) => `Week of ${formatDate(String(d))}`} formatter={(v, _n, item) => [`${fmtNum(Number(v))} ${u} · ${(item.payload as { workouts: number }).workouts} workouts`, 'Volume']} />
              <Bar dataKey="volume" fill="#3d8bff" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      <Bodyweight />
    </>
  );
}

function Bodyweight() {
  const { bodyweight } = useData();
  const { u, w, show, toKg } = useUnit();
  const toast = useToast();
  const confirm = useConfirm();
  const [val, setVal] = useState('');
  const last = bodyweight[bodyweight.length - 1];
  const monthAgo = toISODate(addDays(new Date(), -30));
  const base = bodyweight.find((b) => b.date >= monthAgo);
  const change = last && base && base.id !== last.id ? last.kg - base.kg : null;
  const data = bodyweight.slice(-90).map((b) => ({ date: b.date, v: show(b.kg) }));

  const save = async () => {
    const n = Number(val.replace(',', '.'));
    if (!Number.isFinite(n) || n < 20 || n > (u === 'lb' ? 900 : 400)) { toast(`Enter your weight in ${u}, e.g. ${u === 'lb' ? '172' : '78.5'}`, 'bad'); return; }
    setVal(''); // clear first so anything typed while saving isn't wiped
    await saveBodyweight(todayISO(), toKg(n));
    toast('Bodyweight logged', 'good');
  };

  return (
    <Section title="Bodyweight">
      <div className="card p-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Latest" value={last ? w(last.kg) : '—'} sub={last ? formatDate(last.date) : 'No entries yet'} />
          <Stat label="Last 30 days" value={change == null ? '—' : `${change > 0 ? '+' : change < 0 ? '−' : ''}${w(Math.abs(change))}`} sub={change == null ? 'Needs two entries' : undefined} />
        </div>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <input className="input" inputMode="decimal" placeholder={`Today's weight (${u})`} value={val} onChange={(e) => setVal(e.target.value)} aria-label={`Today's bodyweight in ${u}`} />
          <button className="btn-primary shrink-0 px-5" disabled={!val.trim()}>Log</button>
        </form>
        {data.length >= 2 ? (
          <div className="mt-4 h-44" aria-label="Bodyweight over time">
            <ResponsiveContainer>
              <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -14 }}>
                <CartesianGrid stroke="#2e2e35" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(d: string) => formatDate(d, { day: 'numeric', month: 'short' })} tick={{ fill: '#62626b', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: '#62626b', fontSize: 11 }} axisLine={false} tickLine={false} width={44} tickFormatter={(v: number) => fmtNum(v)} />
                <Tooltip contentStyle={{ background: '#232328', border: 'none', borderRadius: 12, color: '#fff' }} labelFormatter={(d) => formatDate(String(d))} formatter={(v) => [`${v} ${u}`, 'Bodyweight']} />
                <Line type="monotone" dataKey="v" stroke="#30d158" strokeWidth={2.2} dot={{ r: 2.5, fill: '#30d158', strokeWidth: 0 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="mt-3 text-[13px] text-muted">Log it on two different days to see your trend. One entry per day; logging again replaces today's.</p>}
        {bodyweight.length > 0 && (
          <div className="mt-3 divide-y divide-line/60 border-t border-line/60">
            {[...bodyweight].reverse().slice(0, 5).map((b) => (
              <div key={b.id} className="flex items-center justify-between py-1.5 text-[14px]">
                <span className="text-muted">{formatDate(b.date)}</span>
                <span className="flex items-center gap-1 tabular-nums">{w(b.kg)}
                  <button className="icon-btn text-faint" aria-label={`Delete entry for ${formatDate(b.date)}`} onClick={async () => {
                    if (await confirm({ title: `Are you sure you want to delete the entry for ${formatDate(b.date)}?`, confirm: 'Delete', danger: true })) void deleteBodyweight(b.id);
                  }}><Trash2 size={16} /></button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}

type Range = 'week' | '7d' | '30d' | 'custom';

function Muscles() {
  const { ix } = useData();
  const today = todayISO();
  const [range, setRange] = useState<Range>('week');
  const [custom, setCustom] = useState({ from: toISODate(addDays(new Date(), -13)), to: today });
  const [sel, setSel] = useState<MuscleId | null>(null);
  const { u, show } = useUnit();

  const { from, to } = range === 'week' ? { from: toISODate(startOfWeek(new Date())), to: today }
    : range === '7d' ? { from: toISODate(addDays(new Date(), -6)), to: today }
    : range === '30d' ? { from: toISODate(addDays(new Date(), -29)), to: today }
    : custom.from <= custom.to ? custom : { from: custom.to, to: custom.from };
  const days = range === 'week' ? 7 : daysInRange(from, to);
  const act = useMemo(() => muscleActivity(ix, from, to), [ix, from, to]);
  const ranked = [...MUSCLES].sort((a, b) => act[b].sets - act[a].sets);
  const maxSets = Math.max(1, ...MUSCLES.map((m) => act[m].sets));

  // Exercises that hit the selected muscle in range, with work sets.
  const selHistory = useMemo(() => {
    if (!sel) return [];
    const out: { sessionId: string; date: string; name: string; sets: number; role: 'primary' | 'secondary' }[] = [];
    for (const s of ix.completed) {
      if (s.date < from || s.date > to) continue;
      for (const se of ix.sesBySession.get(s.id) ?? []) {
        const ex = ix.exById.get(se.exerciseId);
        if (!ex || (ex.primary !== sel && !ex.secondary.includes(sel))) continue;
        const n = (ix.setsBySe.get(se.id) ?? []).filter(isWorkSet).length;
        if (n) out.push({ sessionId: s.id, date: s.date, name: ex.name, sets: n, role: ex.primary === sel ? 'primary' : 'secondary' });
      }
    }
    return out;
  }, [sel, ix, from, to]);

  const st = sel ? act[sel] : null;
  return (
    <>
      <Segmented value={range} onChange={setRange} options={[{ value: 'week', label: 'This week' }, { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: 'custom', label: 'Custom' }]} />
      {range === 'custom' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label><span className="label">From</span><input type="date" className="input" value={custom.from} max={today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
          <label><span className="label">To</span><input type="date" className="input" value={custom.to} max={today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
        </div>
      )}

      <div className="card mt-4 p-4">
        <div className="flex items-start justify-center gap-4">
          {(['front', 'back'] as const).map((v) => (
            <div key={v} className="flex flex-col items-center">
              <Body view={v} className="h-[300px] max-w-[46vw] md:h-[380px]" base="#2a2a30" stroke="#18181c" selected={sel}
                onSelect={(m) => setSel(sel === m ? null : m)} fill={(m) => HEAT[intensityLevel(act[m].sets, days)]} />
              <span className="mt-1 text-[12px] text-faint">{v === 'front' ? 'Front' : 'Back'}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 text-[12px] text-muted">
          {['Not trained', 'Light', 'Moderate', 'High'].map((l, i) => (
            <span key={l} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: HEAT[i] }} />{l}</span>
          ))}
        </div>
        <p className="mt-2 text-center text-[12px] leading-snug text-faint">
          Estimated training activity from exercise-to-muscle mappings (primary set = 1, secondary = ½), scaled to sets per week. Not a measure of real muscle activation.
        </p>
      </div>

      {sel && st && (
        <div className="card anim-fade mt-4 p-4" aria-live="polite">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[20px] font-bold">{MUSCLE_LABEL[sel]}</h2>
            <span className="text-[13px] text-muted">Last trained {st.lastDate ? formatDate(st.lastDate) : 'never'}</span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            <Stat label="Sets" value={fmtNum(st.sets)} />
            <Stat label="Exercises" value={st.exercises.size} />
            <Stat label="Days" value={st.byDay.size} />
            <Stat label="Volume" value={fmtNum(show(st.volume))} sub={`${u}, primary`} />
          </div>
          {st.byDay.size > 0 && (
            <div className="mt-4 flex h-16 items-end gap-1" aria-label="Sets per day">
              {Array.from({ length: Math.min(days, 31) }, (_, i) => toISODate(addDays(new Date(`${to}T00:00`), i - Math.min(days, 31) + 1))).map((d) => {
                const v = st.byDay.get(d) ?? 0;
                return <div key={d} title={`${formatDate(d)}: ${v} sets`} className={`flex-1 rounded-t ${v ? 'bg-bad' : 'bg-white/[0.06]'}`} style={{ height: `${v ? Math.max(12, (v / Math.max(...st.byDay.values())) * 100) : 6}%` }} />;
              })}
            </div>
          )}
          <div className="mt-4 divide-y divide-line/60">
            {selHistory.length ? selHistory.map((h, i) => (
              <Link key={i} to={`/history/${h.sessionId}`} className="flex justify-between py-2.5 text-[14px]">
                <span className="min-w-0 truncate">{h.name}<span className="text-faint"> · {h.role}</span></span>
                <span className="shrink-0 tabular-nums text-muted">{h.sets} sets · {formatDate(h.date, { day: 'numeric', month: 'short' })}</span>
              </Link>
            )) : <p className="py-2 text-[14px] text-muted">Not trained in this period.</p>}
          </div>
        </div>
      )}

      <Section title="Distribution" right={<span className="text-[13px] text-muted">sets</span>}>
        <div className="card divide-y divide-line/60">
          {ranked.map((m) => (
            <button key={m} onClick={() => setSel(m)} className={`flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left ${sel === m ? 'bg-white/[0.05]' : ''}`}>
              <span className="w-24 shrink-0 text-[14px]">{MUSCLE_LABEL[m]}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                <span className="block h-full rounded-full" style={{ width: `${(act[m].sets / maxSets) * 100}%`, background: HEAT[Math.max(1, intensityLevel(act[m].sets, days))] }} />
              </span>
              <span className="w-10 shrink-0 text-right text-[14px] tabular-nums">{fmtNum(act[m].sets)}</span>
              <span className="w-16 shrink-0 text-right text-[12px] text-faint">{act[m].lastDate ? formatDate(act[m].lastDate!, { day: 'numeric', month: 'short' }) : '—'}</span>
            </button>
          ))}
        </div>
      </Section>
    </>
  );
}

function Exercises() {
  const { ix, exercises } = useData();
  const { w } = useUnit();
  const [q, setQ] = useState('');
  const rows = useMemo(() => exercises
    .map((e) => ({ e, h: exerciseHistory(e.id, ix) }))
    .filter((r) => r.h.length)
    .sort((a, b) => b.h[b.h.length - 1].startedAt - a.h[a.h.length - 1].startedAt), [exercises, ix]);
  const shown = rows.filter((r) => r.e.name.toLowerCase().includes(q.trim().toLowerCase()));
  if (!rows.length) return <Empty title="No exercise history yet" body="Each exercise gets weight, reps, estimated 1RM and volume charts once you log it." />;
  return (
    <>
      <input className="input" placeholder="Search performed exercises" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search performed exercises" />
      <div className="card mt-3 divide-y divide-line/60">
        {shown.map(({ e, h }) => {
          const first = h[0], last = h[h.length - 1];
          const best = Math.max(...h.map((p) => p.bestE1rm));
          const change = first.bestE1rm ? last.bestE1rm - first.bestE1rm : 0;
          return (
            <Link key={e.id} to={`/library/${e.id}`} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-medium">{e.name}</div>
                <div className="text-[13px] text-muted">{h.length} workout{h.length > 1 ? 's' : ''} · last {formatDate(last.date, { day: 'numeric', month: 'short' })}</div>
              </div>
              <div className="text-right">
                <div className="text-[15px] font-semibold tabular-nums">{best ? w(best) : `${Math.max(...h.map((p) => p.maxReps))} reps`}</div>
                {change !== 0 && <div className={`text-[12px] tabular-nums ${change > 0 ? 'text-good' : 'text-bad'}`}>{change > 0 ? '+' : '−'}{w(Math.abs(change))} e1RM</div>}
              </div>
              <ChevronRight size={18} className="text-faint" />
            </Link>
          );
        })}
      </div>
    </>
  );
}

function Records() {
  const { prs, ix, exercises } = useData();
  const { w } = useUnit();
  const [exercise, setExercise] = useState('');
  const [muscle, setMuscle] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const performed = exercises.filter((e) => prs.some((p) => p.exerciseId === e.id));
  const list = prs
    .filter((p) => (!exercise || p.exerciseId === exercise)
      && (!muscle || ix.exById.get(p.exerciseId)?.primary === muscle)
      && (!from || p.date >= from) && (!to || p.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <select className="input text-[15px]" value={exercise} onChange={(e) => setExercise(e.target.value)} aria-label="Filter by exercise">
          <option value="">All exercises</option>
          {performed.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select className="input text-[15px]" value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label="Filter by muscle">
          <option value="">All muscles</option>
          {MUSCLES.map((m) => <option key={m} value={m}>{MUSCLE_LABEL[m]}</option>)}
        </select>
        <label><span className="label">From</span><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label><span className="label">To</span><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {!prs.length ? (
        <Empty icon={<Trophy size={28} />} title="No records yet" body="Records are detected automatically from completed sets. Your first session with an exercise sets the baseline." />
      ) : !list.length ? (
        <Empty title="No records match" body="Try a wider date range or another filter." />
      ) : (
        <div className="card mt-4 divide-y divide-line/60">
          {list.map((p) => (
            <Link key={p.id} to={`/library/${p.exerciseId}`} className="flex items-center gap-3 px-4 py-3">
              <Trophy size={18} className="shrink-0 text-warn" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-medium">{ix.exById.get(p.exerciseId)?.name ?? 'Deleted exercise'}</div>
                <div className="text-[13px] text-muted">
                  {PR_LABEL[p.kind]}{p.range ? ` (${p.range})` : ''} · {formatDate(p.date)}{p.weight ? ` · ${w(p.weight)} × ${p.reps}` : ''}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[15px] font-semibold tabular-nums">{p.kind === 'reps' ? fmtNum(p.value) : w(p.value)}</div>
                <div className="text-[12px] tabular-nums text-faint">was {p.kind === 'reps' ? fmtNum(p.previous) : w(p.previous)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
