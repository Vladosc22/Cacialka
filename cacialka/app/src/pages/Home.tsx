import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Moon, Play, TrendingUp, Trophy } from 'lucide-react';
import { BodyweightInput } from '../components/BodyweightInput';
import { MUSCLE_LABEL, type MuscleId } from '../db/types';
import { useData } from '../lib/data';
import { useSuggest, useUnit } from '../lib/units';
import { fmtNum, intensityLevel, muscleActivity, PR_LABEL, sessionStats, weekStreaks, weekSummary, totals } from '../lib/stats';
import { addDays, formatDate, formatDurationWords, startOfWeek, toISODate, todayISO } from '../lib/dates';
import { ANATOMY, Body, HEAT } from '../components/Body';
import { Page, PageHeader, Section, Stat } from '../components/ui';
import { APP_NAME } from '../config';
import { useStartRoutine } from './Workouts';

export default function Home() {
  const { ix, prs, calendar, routines, routineExercises, active, settings, bodyweight } = useData();
  const nav = useNavigate();
  const start = useStartRoutine();
  const today = todayISO();
  const { u, w, show } = useUnit();
  const now = new Date();
  const weekStart = startOfWeek(now);
  const week = weekSummary(ix, prs, weekStart);
  const lastWeek = weekSummary(ix, prs, addDays(weekStart, -7));
  const streak = weekStreaks(ix, settings.weeklyTarget, now);
  const all = totals(ix);
  const from = toISODate(weekStart);
  const to = toISODate(addDays(weekStart, 6));
  const activity = useMemo(() => muscleActivity(ix, from, to), [ix, from, to]);

  const todaysPlan = calendar.filter((e) => e.date === today && e.kind === 'scheduled');
  const isRest = calendar.some((e) => e.date === today && e.kind === 'rest');
  const doneToday = ix.completed.filter((s) => s.date === today);
  const next = calendar.filter((e) => e.kind === 'scheduled' && e.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const routine = (id: string | null) => routines.find((r) => r.id === id);
  const planRoutine = routine(todaysPlan[0]?.routineId ?? null);
  const planItems = planRoutine ? routineExercises.filter((x) => x.routineId === planRoutine.id).sort((a, b) => a.order - b.order) : [];
  const recentPrs = [...prs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const suggest = useSuggest();
  // Muscles your routines target as a primary muscle; used for "still to train this week".
  const programMuscles = [...new Set(routineExercises.map((r) => ix.exById.get(r.exerciseId)?.primary).filter((m): m is MuscleId => !!m))];
  const lastWeight = bodyweight[bodyweight.length - 1];
  const todayWeight = lastWeight?.date === today ? lastWeight : undefined;

  const weekDays = Array.from({ length: 7 }, (_, i) => toISODate(addDays(weekStart, i)));
  const doneDates = new Set(ix.completed.map((s) => s.date));
  const plannedDates = new Set(calendar.filter((e) => e.kind === 'scheduled').map((e) => e.date));

  return (
    <>
      <PageHeader title={<Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} title="Go to Home">{APP_NAME}</Link>} right={<span className="pr-3 text-[14px] text-muted">{formatDate(today, { weekday: 'long', day: 'numeric', month: 'short' })}</span>} />
      <Page>
        {/* Today */}
        <section aria-label="Today" className="card overflow-hidden">
          {active ? (
            <div className="p-5">
              <div className="text-[13px] text-accent">In progress</div>
              <h2 className="mt-1 text-[22px] font-bold tracking-[-0.02em]">{active.name}</h2>
              <button className="btn-primary mt-4 w-full" onClick={() => nav('/workout')}>Resume workout</button>
            </div>
          ) : doneToday.length ? (
            <div className="p-5">
              <div className="text-[13px] text-good">Done today</div>
              {doneToday.map((s) => {
                const st = sessionStats(s, ix);
                return (
                  <Link key={s.id} to={`/history/${s.id}`} className="mt-1 block">
                    <h2 className="text-[22px] font-bold tracking-[-0.02em]">{s.name}</h2>
                    <p className="text-[14px] tabular-nums text-muted">{formatDurationWords(st.durationMs)} · {st.sets} sets · {w(st.volume)}</p>
                  </Link>
                );
              })}
            </div>
          ) : planRoutine ? (
            <div className="p-5">
              <div className="text-[13px] text-muted">Today's workout</div>
              <h2 className="mt-1 text-[24px] font-bold tracking-[-0.02em]">{planRoutine.name}</h2>
              <ul className="mt-3 divide-y divide-line/50" aria-label="Today's targets">
                {planItems.map((it) => {
                  const { sug } = suggest(it.exerciseId, it.reps);
                  const top = sug?.sets[0];
                  return (
                    <li key={it.id} className="flex items-center justify-between gap-3 py-2 text-[14px]">
                      <span className="min-w-0 truncate">{ix.exById.get(it.exerciseId)?.name ?? 'Deleted exercise'}</span>
                      {!sug || !top ? <span className="shrink-0 tabular-nums text-faint">{it.sets} × {it.reps}</span>
                        : sug.kind === 'increase' ? <span className="flex shrink-0 items-center gap-1 font-semibold tabular-nums text-good"><TrendingUp size={14} /> {w(top.weight ?? 0)} × {top.reps}</span>
                        : sug.kind === 'reps' ? <span className="shrink-0 tabular-nums text-muted">{top.weight ? `${fmtNum(show(top.weight))} ${u} · ` : ''}{sug.sets.map((x) => x.reps).join('/')}</span>
                        : <span className="shrink-0 text-warn">add load</span>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1 text-[12px] text-faint">Targets from your last session: green = go up in weight.</p>
              <button className="btn-primary mt-4 h-12 w-full text-[16px]" onClick={() => void start(planRoutine.id)}>
                <Play size={17} fill="currentColor" /> Start workout
              </button>
            </div>
          ) : (
            <div className="p-5">
              <div className="flex items-center gap-2 text-[13px] text-muted">{isRest && <Moon size={14} />}{isRest ? 'Rest day' : 'Nothing planned today'}</div>
              <h2 className="mt-1 text-[20px] font-bold tracking-[-0.02em]">{isRest ? 'Recover well' : 'Train anyway?'}</h2>
              {next && <p className="mt-1 text-[14px] text-muted">Next: {routine(next.routineId)?.name ?? 'Workout'} on {formatDate(next.date)}</p>}
              <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
                <button className="btn-secondary btn-sm shrink-0" onClick={() => void start(null)}>Empty workout</button>
                {routines.map((r) => <button key={r.id} className="btn-secondary btn-sm shrink-0" onClick={() => void start(r.id)}>{r.name}</button>)}
              </div>
            </div>
          )}
        </section>

        <Section title="Bodyweight" right={<Link to="/progress" className="-mr-1 flex min-h-11 items-center px-1 text-[14px] text-accent">Trend <ChevronRight size={16} /></Link>}>
          <div className="card p-4">
            {todayWeight ? (
              <div className="flex items-baseline justify-between">
                <span className="text-[15px] text-muted">Logged today</span>
                <span className="text-[20px] font-semibold tabular-nums">{w(todayWeight.kg)}</span>
              </div>
            ) : (
              <>
                <BodyweightInput />
                {lastWeight && <p className="mt-2 text-[13px] text-faint">Last: {w(lastWeight.kg)} on {formatDate(lastWeight.date)}</p>}
              </>
            )}
          </div>
        </Section>

        {/* This week */}
        <Section title="This week" right={<Link to="/progress" className="-mr-1 flex min-h-11 items-center px-1 text-[14px] text-accent">Report <ChevronRight size={16} /></Link>}>
          <div className="card p-4">
            <div className="flex justify-between" aria-label="Days this week">
              {weekDays.map((d) => (
                <div key={d} className="flex flex-col items-center gap-1.5">
                  <span className={`text-[12px] ${d === today ? 'font-semibold text-white' : 'text-faint'}`}>{formatDate(d, { weekday: 'narrow' })}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] tabular-nums ${doneDates.has(d) ? 'bg-good font-semibold text-black' : plannedDates.has(d) ? (d < today ? 'border border-bad/70 text-bad' : 'border border-accent/70 text-white') : 'bg-white/[0.04] text-faint'}`}>
                    {Number(d.slice(8))}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line/60 pt-4">
              <Stat label="Workouts" value={<>{week.workouts}<span className="text-[15px] text-faint">/{settings.weeklyTarget}</span></>} sub={delta(week.workouts, lastWeek.workouts)} />
              <Stat label="Sets" value={week.sets} sub={delta(week.sets, lastWeek.sets)} />
              <Stat label="Volume" value={`${fmtNum(show(week.volume))}`} sub={`${u} · ${delta(show(week.volume), show(lastWeek.volume))}`} />
            </div>
          </div>
        </Section>

        <Section title="Muscles this week" right={<Link to="/progress?tab=muscles" className="-mr-1 flex min-h-11 items-center px-1 text-[14px] text-accent">Anatomy <ChevronRight size={16} /></Link>}>
          <Link to="/progress?tab=muscles" className="card flex items-center justify-center gap-6 p-4" aria-label="Open muscle anatomy">
            {(['front', 'back'] as const).map((v) => (
              <Body key={v} view={v} className="h-44" base={ANATOMY.base} stroke={ANATOMY.seam} fill={(m) => HEAT[intensityLevel(activity[m].sets, 7)]} />
            ))}
          </Link>
          {(() => {
            const todo = programMuscles.filter((m) => activity[m].sets === 0);
            return (
              <div className="mt-3" aria-label="Muscles still to train this week">
                {todo.length ? (
                  <>
                    <div className="mb-1.5 text-[13px] text-muted">Still to train this week</div>
                    <div className="flex flex-wrap gap-1.5">{todo.map((m) => <span key={m} className="chip h-7 text-[13px]">{MUSCLE_LABEL[m]}</span>)}</div>
                  </>
                ) : <p className="text-[13px] text-good">Every muscle in your program has been trained this week.</p>}
              </div>
            );
          })()}
          <p className="mt-2 text-center text-[12px] text-faint">Estimated from the exercises you logged, not measured activation.</p>
        </Section>

        {recentPrs.length > 0 && (
          <Section title="Recent records" right={<Link to="/progress?tab=records" className="-mr-1 flex min-h-11 items-center px-1 text-[14px] text-accent">All <ChevronRight size={16} /></Link>}>
            <div className="card divide-y divide-line/60">
              {recentPrs.map((p) => (
                <Link key={p.id} to={`/library/${p.exerciseId}`} className="flex items-center gap-3 px-4 py-3">
                  <Trophy size={18} className="shrink-0 text-warn" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{ix.exById.get(p.exerciseId)?.name}</div>
                    <div className="text-[13px] text-muted">{PR_LABEL[p.kind]} · {formatDate(p.date)}</div>
                  </div>
                  <span className="text-[15px] font-semibold tabular-nums">{p.kind === 'reps' ? fmtNum(p.value) : w(p.value)}</span>
                </Link>
              ))}
            </div>
          </Section>
        )}

        {ix.completed.length > 0 && (
          <Section title="Recent workouts" right={<Link to="/workouts?tab=history" className="-mr-1 flex min-h-11 items-center px-1 text-[14px] text-accent">History <ChevronRight size={16} /></Link>}>
            <div className="card divide-y divide-line/60">
              {ix.completed.slice(0, 3).map((s) => {
                const st = sessionStats(s, ix);
                return (
                  <Link key={s.id} to={`/history/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-medium">{s.name}</div>
                      <div className="text-[13px] text-muted">{formatDate(s.date)} · {formatDurationWords(st.durationMs)}</div>
                    </div>
                    <span className="shrink-0 text-[14px] tabular-nums text-muted">{st.sets} sets · {w(st.volume)}</span>
                  </Link>
                );
              })}
            </div>
          </Section>
        )}

        <Section title="All time">
          <div className="card grid grid-cols-3 gap-3 p-4">
            <Stat label="Workouts" value={all.workouts} />
            <Stat label="Week streak" value={streak.current} sub={`best ${streak.longest}`} />
            <Stat label="Hours" value={fmtNum(all.durationMs / 3600000)} />
          </div>
        </Section>
      </Page>
    </>
  );
}

function delta(cur: number, prev: number) {
  if (!prev && !cur) return 'no data last week';
  if (!prev) return 'new this week';
  const d = cur - prev;
  if (d === 0) return 'same as last week';
  return `${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))} vs last week`;
}
