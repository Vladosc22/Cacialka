import type {
  Exercise, MuscleId, PersonalRecord, PrKind, Session, SessionExercise, SetEntry,
} from '../db/types';
import { MUSCLES } from '../db/types';
import { addDays, daysBetween, fromISODate, startOfWeek, toISODate } from './dates';

export interface Snapshot {
  exercises: Exercise[];
  sessions: Session[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  prs: PersonalRecord[];
}

/** Epley estimated one-rep max. Only meaningful up to ~12 reps. */
export function e1rm(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export const isWorkSet = (s: SetEntry) => s.completed && !s.warmup && (s.reps ?? 0) > 0;
export const setVolume = (s: SetEntry) => (isWorkSet(s) ? (s.weight ?? 0) * (s.reps ?? 0) : 0);

export interface Index {
  exById: Map<string, Exercise>;
  sessionById: Map<string, Session>;
  seById: Map<string, SessionExercise>;
  sesBySession: Map<string, SessionExercise[]>;
  setsBySe: Map<string, SetEntry[]>;
  completed: Session[]; // completed sessions, newest first
}

export function buildIndex(d: Snapshot): Index {
  const exById = new Map(d.exercises.map((e) => [e.id, e]));
  const sessionById = new Map(d.sessions.map((s) => [s.id, s]));
  const seById = new Map(d.sessionExercises.map((s) => [s.id, s]));
  const sesBySession = new Map<string, SessionExercise[]>();
  for (const se of d.sessionExercises) {
    const arr = sesBySession.get(se.sessionId) ?? [];
    arr.push(se);
    sesBySession.set(se.sessionId, arr);
  }
  sesBySession.forEach((arr) => arr.sort((a, b) => a.order - b.order));
  const setsBySe = new Map<string, SetEntry[]>();
  for (const s of d.sets) {
    const arr = setsBySe.get(s.sessionExerciseId) ?? [];
    arr.push(s);
    setsBySe.set(s.sessionExerciseId, arr);
  }
  setsBySe.forEach((arr) => arr.sort((a, b) => a.order - b.order));
  const completed = d.sessions.filter((s) => s.status === 'completed').sort((a, b) => b.startedAt - a.startedAt);
  return { exById, sessionById, seById, sesBySession, setsBySe, completed };
}

export interface SessionStats {
  exercises: number;
  sets: number;
  reps: number;
  volume: number;
  durationMs: number;
  muscles: MuscleId[];
}

export function sessionStats(session: Session, ix: Index): SessionStats {
  const ses = ix.sesBySession.get(session.id) ?? [];
  let sets = 0, reps = 0, volume = 0, exercises = 0;
  const muscles = new Set<MuscleId>();
  for (const se of ses) {
    const work = (ix.setsBySe.get(se.id) ?? []).filter(isWorkSet);
    if (!work.length) continue;
    exercises++;
    const ex = ix.exById.get(se.exerciseId);
    if (ex) { muscles.add(ex.primary); ex.secondary.forEach((m) => muscles.add(m)); }
    for (const s of work) { sets++; reps += s.reps ?? 0; volume += setVolume(s); }
  }
  const durationMs = (session.endedAt ?? Date.now()) - session.startedAt;
  return { exercises, sets, reps, volume, durationMs, muscles: [...muscles] };
}

/** Completed work sets of the most recent completed session (other than `exclude`) that had this exercise. */
export function previousPerformance(exerciseId: string, ix: Index, exclude?: string): SetEntry[] {
  for (const s of ix.completed) {
    if (s.id === exclude) continue;
    for (const se of ix.sesBySession.get(s.id) ?? []) {
      if (se.exerciseId !== exerciseId) continue;
      const work = (ix.setsBySe.get(se.id) ?? []).filter(isWorkSet);
      if (work.length) return work;
    }
  }
  return [];
}

export interface ExerciseSessionPoint {
  sessionId: string;
  date: string;
  startedAt: number;
  sets: SetEntry[];
  maxWeight: number;
  maxReps: number;
  bestE1rm: number;
  volume: number;
}

/** One point per completed session that included the exercise, oldest first. */
export function exerciseHistory(exerciseId: string, ix: Index): ExerciseSessionPoint[] {
  const out: ExerciseSessionPoint[] = [];
  for (const s of [...ix.completed].reverse()) {
    const work: SetEntry[] = [];
    for (const se of ix.sesBySession.get(s.id) ?? []) {
      if (se.exerciseId === exerciseId) work.push(...(ix.setsBySe.get(se.id) ?? []).filter(isWorkSet));
    }
    if (!work.length) continue;
    out.push({
      sessionId: s.id, date: s.date, startedAt: s.startedAt, sets: work,
      ...metrics(work),
    });
  }
  return out;
}

export const RANGES: [string, number, number][] = [['1-3', 1, 3], ['4-6', 4, 6], ['7-10', 7, 10], ['11-15', 11, 15]];

function metrics(work: SetEntry[]) {
  let maxWeight = 0, maxReps = 0, bestE1rm = 0, volume = 0;
  for (const s of work) {
    const w = s.weight ?? 0, r = s.reps ?? 0;
    if (w > 0) maxWeight = Math.max(maxWeight, w);
    maxReps = Math.max(maxReps, r);
    if (w > 0 && r <= 12) bestE1rm = Math.max(bestE1rm, e1rm(w, r));
    volume += w * r;
  }
  return { maxWeight, maxReps, bestE1rm, volume };
}

function rangeBest(work: SetEntry[], lo: number, hi: number): SetEntry | null {
  let best: SetEntry | null = null;
  for (const s of work) {
    const r = s.reps ?? 0, w = s.weight ?? 0;
    if (r >= lo && r <= hi && w > 0 && (!best || w > (best.weight ?? 0))) best = s;
  }
  return best;
}

/**
 * New personal records set in `session`, compared with every earlier completed session.
 * A first-ever performance only sets a baseline and is never reported as a PR.
 * Incomplete sets are ignored.
 */
export function detectPRs(session: Session, ix: Index, makeId: () => string): PersonalRecord[] {
  const out: PersonalRecord[] = [];
  const byExercise = new Map<string, SetEntry[]>();
  for (const se of ix.sesBySession.get(session.id) ?? []) {
    const work = (ix.setsBySe.get(se.id) ?? []).filter(isWorkSet);
    if (!work.length) continue;
    byExercise.set(se.exerciseId, [...(byExercise.get(se.exerciseId) ?? []), ...work]);
  }
  for (const [exerciseId, work] of byExercise) {
    const prior = exerciseHistory(exerciseId, ix).filter(
      (p) => p.sessionId !== session.id && p.startedAt < session.startedAt,
    );
    if (!prior.length) continue;
    const priorSets = prior.flatMap((p) => p.sets);
    const cur = metrics(work);
    const prev = {
      maxWeight: Math.max(0, ...prior.map((p) => p.maxWeight)),
      maxReps: Math.max(0, ...prior.map((p) => p.maxReps)),
      bestE1rm: Math.max(0, ...prior.map((p) => p.bestE1rm)),
      volume: Math.max(0, ...prior.map((p) => p.volume)),
    };
    const push = (kind: PrKind, value: number, previous: number, s: SetEntry | null, range: string | null = null) =>
      out.push({
        id: makeId(), exerciseId, sessionId: session.id, date: session.date, kind, range, value,
        weight: s?.weight ?? 0, reps: s?.reps ?? 0, previous,
      });
    const find = (pred: (s: SetEntry) => boolean) => work.find(pred) ?? null;
    if (prev.maxWeight > 0 && cur.maxWeight > prev.maxWeight)
      push('weight', cur.maxWeight, prev.maxWeight, find((s) => (s.weight ?? 0) === cur.maxWeight));
    if (prev.maxReps > 0 && cur.maxReps > prev.maxReps)
      push('reps', cur.maxReps, prev.maxReps, find((s) => (s.reps ?? 0) === cur.maxReps));
    if (prev.bestE1rm > 0 && cur.bestE1rm > prev.bestE1rm)
      push('e1rm', cur.bestE1rm, prev.bestE1rm, find((s) => (s.reps ?? 0) <= 12 && e1rm(s.weight ?? 0, s.reps ?? 0) === cur.bestE1rm));
    if (prev.volume > 0 && cur.volume > prev.volume) push('volume', cur.volume, prev.volume, null);
    for (const [label, lo, hi] of RANGES) {
      const c = rangeBest(work, lo, hi);
      const p = rangeBest(priorSets, lo, hi);
      if (c && p && (c.weight ?? 0) > (p.weight ?? 0)) push('range', c.weight ?? 0, p.weight ?? 0, c, label);
    }
  }
  return out;
}

export const PR_LABEL: Record<PrKind, string> = {
  weight: 'Heaviest weight', reps: 'Most reps', e1rm: 'Est. 1RM', volume: 'Best volume', range: 'Best in rep range',
};

// ---------- Muscle activity (estimated from exercise→muscle mappings) ----------

export interface MuscleStat {
  sets: number; // primary sets count 1, secondary 0.5
  volume: number; // primary-muscle volume
  exercises: Set<string>;
  lastDate: string | null; // across all history
  byDay: Map<string, number>;
}

export function muscleActivity(ix: Index, from: string, to: string): Record<MuscleId, MuscleStat> {
  const out = Object.fromEntries(
    MUSCLES.map((m) => [m, { sets: 0, volume: 0, exercises: new Set<string>(), lastDate: null, byDay: new Map() }]),
  ) as Record<MuscleId, MuscleStat>;
  for (const s of ix.completed) {
    const inRange = s.date >= from && s.date <= to;
    for (const se of ix.sesBySession.get(s.id) ?? []) {
      const ex = ix.exById.get(se.exerciseId);
      if (!ex) continue;
      const work = (ix.setsBySe.get(se.id) ?? []).filter(isWorkSet);
      if (!work.length) continue;
      const targets: [MuscleId, number][] = [[ex.primary, 1], ...ex.secondary.map((m) => [m, 0.5] as [MuscleId, number])];
      for (const [m, w] of targets) {
        const st = out[m];
        if (!st.lastDate || s.date > st.lastDate) st.lastDate = s.date;
        if (!inRange) continue;
        st.sets += work.length * w;
        st.exercises.add(ex.id);
        st.byDay.set(s.date, (st.byDay.get(s.date) ?? 0) + work.length * w);
        if (w === 1) st.volume += work.reduce((a, x) => a + setVolume(x), 0);
      }
    }
  }
  return out;
}

/** 0 = not trained, 1 light, 2 moderate, 3 high — based on weekly-equivalent sets. */
export function intensityLevel(sets: number, days: number): 0 | 1 | 2 | 3 {
  if (sets <= 0) return 0;
  const perWeek = sets / Math.max(1, days / 7);
  if (perWeek < 4) return 1;
  if (perWeek < 10) return 2;
  return 3;
}

// ---------- Weekly reports & consistency ----------

export interface WeekSummary {
  start: string;
  end: string;
  workouts: number;
  exercises: number;
  sets: number;
  reps: number;
  volume: number;
  durationMs: number;
  muscles: MuscleId[];
  prs: number;
}

export function weekSummary(ix: Index, prs: PersonalRecord[], weekStart: Date): WeekSummary {
  const start = toISODate(weekStart);
  const end = toISODate(addDays(weekStart, 6));
  const sessions = ix.completed.filter((s) => s.date >= start && s.date <= end);
  const exIds = new Set<string>();
  const muscles = new Set<MuscleId>();
  let sets = 0, reps = 0, volume = 0, durationMs = 0;
  for (const s of sessions) {
    const st = sessionStats(s, ix);
    sets += st.sets; reps += st.reps; volume += st.volume; durationMs += st.durationMs;
    st.muscles.forEach((m) => muscles.add(m));
    for (const se of ix.sesBySession.get(s.id) ?? []) {
      if ((ix.setsBySe.get(se.id) ?? []).some(isWorkSet)) exIds.add(se.exerciseId);
    }
  }
  return {
    start, end, workouts: sessions.length, exercises: exIds.size, sets, reps, volume, durationMs,
    muscles: [...muscles], prs: prs.filter((p) => p.date >= start && p.date <= end).length,
  };
}

/** Consecutive weeks that hit the weekly workout target. */
export function weekStreaks(ix: Index, target: number, now = new Date()) {
  if (!ix.completed.length) return { current: 0, longest: 0 };
  const counts = new Map<string, number>();
  for (const s of ix.completed) {
    const wk = toISODate(startOfWeek(fromISODate(s.date)));
    counts.set(wk, (counts.get(wk) ?? 0) + 1);
  }
  const first = startOfWeek(fromISODate(ix.completed[ix.completed.length - 1].date));
  const thisWeek = startOfWeek(now);
  let longest = 0, run = 0;
  const hits: boolean[] = [];
  for (let w = new Date(first); w <= thisWeek; w = addDays(w, 7)) {
    const hit = (counts.get(toISODate(w)) ?? 0) >= target;
    hits.push(hit);
    run = hit ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // Current streak: the running week counts only once it hits the target.
  let current = 0;
  let i = hits.length - 1;
  if (!hits[i]) i--;
  for (; i >= 0 && hits[i]; i--) current++;
  return { current, longest };
}

export function totals(ix: Index) {
  let sets = 0, reps = 0, volume = 0, durationMs = 0;
  for (const s of ix.completed) {
    const st = sessionStats(s, ix);
    sets += st.sets; reps += st.reps; volume += st.volume; durationMs += st.durationMs;
  }
  return { workouts: ix.completed.length, sets, reps, volume, durationMs };
}

export function daysInRange(from: string, to: string) {
  return daysBetween(from, to) + 1;
}

export const fmtNum = (n: number) =>
  n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : `${Math.round(n * 10) / 10}`;

// ---------- Double progression (next-session targets) ----------

/** "6-8" → [6, 8]; "15" → [15, 15]; anything else → null. */
export function parseRange(s: string): [number, number] | null {
  const m = s.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2])];
  const n = s.match(/^\s*(\d+)\s*$/);
  return n ? [Number(n[1]), Number(n[1])] : null;
}

export interface Suggestion {
  kind: 'increase' | 'reps' | 'maxed';
  sets: { weight: number | null; reps: number }[];
}

/**
 * Double progression: once every top-weight set reached the top of the rep range, add weight and
 * restart at the bottom of the range; otherwise keep the weight and add a rep to each set below the top.
 * Bodyweight work (no load) that maxes the range is flagged so the user adds load or a harder variation.
 */
export function suggestNext(prev: SetEntry[], range: [number, number] | null, increment: number): Suggestion | null {
  if (!prev.length || !range) return null;
  const [lo, hi] = range;
  const top = Math.max(...prev.map((s) => s.weight ?? 0));
  const topSets = prev.filter((s) => (s.weight ?? 0) === top);
  if (topSets.every((s) => (s.reps ?? 0) >= hi)) {
    if (top <= 0) return { kind: 'maxed', sets: prev.map(() => ({ weight: null, reps: hi })) };
    const next = Math.round((top + increment) * 100) / 100;
    return { kind: 'increase', sets: prev.map(() => ({ weight: next, reps: lo })) };
  }
  return { kind: 'reps', sets: prev.map((s) => ({ weight: s.weight, reps: Math.min(hi, Math.max(lo, (s.reps ?? 0) + 1)) })) };
}

/** Smallest practical jump per equipment, in kg. */
export const INCREMENT_KG: Record<string, number> = {
  barbell: 2.5, 'ez-bar': 2.5, machine: 2.5, cable: 2.5, dumbbell: 2, kettlebell: 4, band: 2.5, other: 2.5, bodyweight: 2.5,
};
