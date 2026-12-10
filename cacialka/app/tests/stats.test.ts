import { describe, expect, it } from 'vitest';
import { buildIndex, detectPRs, e1rm, intensityLevel, muscleActivity, parseRange, previousPerformance, suggestNext, weekStreaks } from '../src/lib/stats';
import { seedExercises, seedRoutines, planEvents } from '../src/data/seed';
import type { Session, SessionExercise, SetEntry } from '../src/db/types';

const exercises = seedExercises(0);
let n = 0;
const id = () => `id${n++}`;

function session(date: string, startedAt: number, sets: [string, number, number, boolean?][]) {
  const s: Session = { id: id(), name: 'W', routineId: null, date, startedAt, endedAt: startedAt + 3600e3, status: 'completed', notes: '' };
  const ses: SessionExercise[] = [];
  const out: SetEntry[] = [];
  for (const [exerciseId, weight, reps, completed = true] of sets) {
    let se = ses.find((x) => x.exerciseId === exerciseId);
    if (!se) { se = { id: id(), sessionId: s.id, exerciseId, order: ses.length, rest: 90, notes: '', targetReps: '' }; ses.push(se); }
    out.push({ id: id(), sessionId: s.id, sessionExerciseId: se.id, order: out.length, weight, reps, rpe: null, completed, completedAt: completed ? 1 : null });
  }
  return { s, ses, out };
}

function snap(list: ReturnType<typeof session>[]) {
  return { exercises, sessions: list.map((x) => x.s), sessionExercises: list.flatMap((x) => x.ses), sets: list.flatMap((x) => x.out), prs: [] };
}

describe('e1rm', () => {
  it('uses Epley and returns the weight for a single', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.3, 1);
    expect(e1rm(0, 5)).toBe(0);
  });
});

describe('detectPRs', () => {
  it('does not report a first-ever performance as a PR', () => {
    const a = session('2026-12-01', 1, [['bench-press', 80, 5]]);
    const ix = buildIndex(snap([a]));
    expect(detectPRs(a.s, ix, id)).toEqual([]);
  });

  it('reports a heavier weight with the previous value, and ignores incomplete sets', () => {
    const a = session('2026-12-01', 1, [['bench-press', 80, 5]]);
    const b = session('2026-12-03', 2, [['bench-press', 85, 5], ['bench-press', 200, 1, false]]);
    const prs = detectPRs(b.s, buildIndex(snap([a, b])), id);
    const weight = prs.find((p) => p.kind === 'weight');
    expect(weight?.value).toBe(85);
    expect(weight?.previous).toBe(80);
    expect(prs.some((p) => p.value === 200)).toBe(false);
    expect(prs.find((p) => p.kind === 'range' && p.range === '4-6')?.value).toBe(85);
  });

  it('reports nothing when performance is equal', () => {
    const a = session('2026-12-01', 1, [['bench-press', 80, 5]]);
    const b = session('2026-12-03', 2, [['bench-press', 80, 5]]);
    expect(detectPRs(b.s, buildIndex(snap([a, b])), id)).toEqual([]);
  });

  it('ignores warm-up sets', () => {
    const a = session('2026-12-01', 1, [['bench-press', 80, 5]]);
    const b = session('2026-12-03', 2, [['bench-press', 100, 5], ['bench-press', 80, 5]]);
    b.out[0].warmup = true;
    expect(detectPRs(b.s, buildIndex(snap([a, b])), id)).toEqual([]);
  });
});

describe('previousPerformance', () => {
  it('returns the last completed sets for the exercise', () => {
    const a = session('2026-12-01', 1, [['squat', 100, 5]]);
    const b = session('2026-12-03', 2, [['squat', 105, 5], ['squat', 105, 4]]);
    const prev = previousPerformance('squat', buildIndex(snap([a, b])));
    expect(prev.map((s) => s.weight)).toEqual([105, 105]);
  });
});

describe('muscleActivity', () => {
  it('counts primary sets as 1 and secondary as 0.5 within range', () => {
    const a = session('2026-12-08', 1, [['bench-press', 80, 5], ['bench-press', 80, 5]]);
    const old = session('2026-10-01', 0, [['bench-press', 80, 5]]);
    const act = muscleActivity(buildIndex(snap([a, old])), '2026-12-07', '2026-12-13');
    expect(act.chest.sets).toBe(2);
    expect(act.triceps.sets).toBe(1);
    expect(act.quads.sets).toBe(0);
    expect(act.chest.lastDate).toBe('2026-12-08');
    expect(act.chest.volume).toBe(800);
  });
  it('maps weekly sets to intensity levels', () => {
    expect(intensityLevel(0, 7)).toBe(0);
    expect(intensityLevel(3, 7)).toBe(1);
    expect(intensityLevel(6, 7)).toBe(2);
    expect(intensityLevel(12, 7)).toBe(3);
    expect(intensityLevel(12, 30)).toBe(1);
  });
});

describe('weekStreaks', () => {
  it('counts consecutive weeks hitting the target', () => {
    const list = [
      session('2026-11-23', 1, [['squat', 1, 1]]), session('2026-11-24', 2, [['squat', 1, 1]]),
      session('2026-11-30', 3, [['squat', 1, 1]]), session('2026-12-01', 4, [['squat', 1, 1]]),
    ];
    const r = weekStreaks(buildIndex(snap(list)), 2, new Date(2026, 11, 8));
    expect(r.longest).toBe(2);
    expect(r.current).toBe(2);
  });
});

describe('seed', () => {
  it('routines only reference seeded exercises', () => {
    const ids = new Set(exercises.map((e) => e.id));
    const { routines, items } = seedRoutines(0);
    expect(routines).toHaveLength(4);
    for (const it of items) expect(ids.has(it.exerciseId)).toBe(true);
  });
  it('plans Mon/Tue/Thu/Fri from today on', () => {
    const ev = planEvents(1, new Date(2026, 11, 7)); // Monday
    expect(ev.map((e) => e.date)).toEqual(['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11']);
  });
});

describe('suggestNext (double progression)', () => {
  const set = (weight: number, reps: number) => ({ id: 'x', sessionId: 's', sessionExerciseId: 'e', order: 0, weight, reps, rpe: null, completed: true, completedAt: 1 });
  it('parses rep ranges', () => {
    expect(parseRange('6-8')).toEqual([6, 8]);
    expect(parseRange('12–15')).toEqual([12, 15]);
    expect(parseRange('15')).toEqual([15, 15]);
    expect(parseRange('')).toBeNull();
  });
  it('adds weight and resets reps once every set hits the top of the range', () => {
    const s = suggestNext([set(60, 8), set(60, 8), set(60, 8)], [6, 8], 2.5);
    expect(s?.kind).toBe('increase');
    expect(s?.sets).toEqual([{ weight: 62.5, reps: 6 }, { weight: 62.5, reps: 6 }, { weight: 62.5, reps: 6 }]);
  });
  it('keeps the weight and adds a rep while below the top', () => {
    const s = suggestNext([set(60, 8), set(60, 7), set(60, 6)], [6, 8], 2.5);
    expect(s?.kind).toBe('reps');
    expect(s?.sets.map((x) => x.reps)).toEqual([8, 8, 7]);
    expect(s?.sets.every((x) => x.weight === 60)).toBe(true);
  });
  it('flags maxed-out bodyweight work and needs history and a range', () => {
    expect(suggestNext([set(0, 20), set(0, 20)], [12, 20], 2.5)?.kind).toBe('maxed');
    expect(suggestNext([], [6, 8], 2.5)).toBeNull();
    expect(suggestNext([set(60, 8)], null, 2.5)).toBeNull();
  });
});
