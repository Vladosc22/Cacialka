import { db, ALL_TABLES } from '../db/db';
import type {
  Exercise, Note, Routine, RoutineExercise, Session, SessionExercise, SetEntry,
} from '../db/types';
import { buildIndex, detectPRs, previousPerformance } from './stats';
import { todayISO } from './dates';
import { planEvents } from '../data/seed';

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function snapshot() {
  const [exercises, sessions, sessionExercises, sets, prs] = await Promise.all([
    db.exercises.toArray(), db.sessions.toArray(), db.sessionExercises.toArray(), db.sets.toArray(), db.prs.toArray(),
  ]);
  return { exercises, sessions, sessionExercises, sets, prs };
}

// ---------- Exercises ----------

export async function toggleFavorite(exerciseId: string) {
  const f = await db.favorites.get(exerciseId);
  if (f) await db.favorites.delete(exerciseId);
  else await db.favorites.put({ exerciseId, createdAt: Date.now() });
  return !f;
}

export async function saveExercise(ex: Exercise) {
  await db.exercises.put(ex);
}

/** Exercises used in logged workouts cannot be deleted, so history stays intact. */
export async function exerciseUsage(exerciseId: string) {
  const logged = await db.sessionExercises.where('exerciseId').equals(exerciseId).count();
  const inRoutines = await db.routineExercises.where('exerciseId').equals(exerciseId).count();
  return { logged, inRoutines };
}

export async function deleteExercise(exerciseId: string) {
  const { logged } = await exerciseUsage(exerciseId);
  if (logged > 0) throw new Error(`This exercise is in ${logged} logged workout(s). Deleting it would break your history.`);
  await db.transaction('rw', [db.exercises, db.routineExercises, db.favorites, db.notes], async () => {
    await db.routineExercises.where('exerciseId').equals(exerciseId).delete();
    await db.favorites.delete(exerciseId);
    await db.notes.where('exerciseId').equals(exerciseId).delete();
    await db.exercises.delete(exerciseId);
  });
}

// ---------- Routines ----------

export async function saveRoutine(routine: Routine, items: RoutineExercise[]) {
  await db.transaction('rw', [db.routines, db.routineExercises], async () => {
    await db.routines.put({ ...routine, updatedAt: Date.now() });
    await db.routineExercises.where('routineId').equals(routine.id).delete();
    await db.routineExercises.bulkPut(items.map((it, i) => ({ ...it, routineId: routine.id, order: i })));
  });
}

export async function duplicateRoutine(routineId: string) {
  const r = await db.routines.get(routineId);
  if (!r) return null;
  const items = await db.routineExercises.where('routineId').equals(routineId).sortBy('order');
  const id = uid();
  const now = Date.now();
  await saveRoutine({ ...r, id, name: `${r.name} (copy)`, createdAt: now, updatedAt: now }, items.map((it) => ({ ...it, id: uid(), routineId: id })));
  return id;
}

export async function deleteRoutine(routineId: string) {
  await db.transaction('rw', [db.routines, db.routineExercises, db.calendar], async () => {
    await db.routineExercises.where('routineId').equals(routineId).delete();
    await db.calendar.where('routineId').equals(routineId).delete();
    await db.routines.delete(routineId);
  });
}

// ---------- Workout sessions ----------

export async function activeSession(): Promise<Session | undefined> {
  return db.sessions.where('status').equals('active').first();
}

export async function startWorkout(routineId: string | null, date = todayISO()): Promise<string> {
  const existing = await activeSession();
  if (existing) return existing.id;
  const routine = routineId ? await db.routines.get(routineId) : undefined;
  const items = routineId ? await db.routineExercises.where('routineId').equals(routineId).sortBy('order') : [];
  const defaultRest = ((await db.settings.get('defaultRest'))?.value as number) ?? 90;
  const session: Session = {
    id: uid(), name: routine?.name ?? 'Workout', routineId: routine?.id ?? null, date,
    startedAt: Date.now(), endedAt: null, status: 'active', notes: '',
  };
  const ses: SessionExercise[] = [];
  const sets: SetEntry[] = [];
  items.forEach((it, order) => {
    const se: SessionExercise = {
      id: uid(), sessionId: session.id, exerciseId: it.exerciseId, order, rest: it.rest || defaultRest,
      notes: it.notes, targetReps: it.reps,
    };
    ses.push(se);
    for (let i = 0; i < Math.max(1, it.sets); i++) {
      sets.push({
        id: uid(), sessionId: session.id, sessionExerciseId: se.id, order: i, weight: it.targetWeight,
        reps: null, rpe: null, completed: false, completedAt: null,
      });
    }
  });
  await db.transaction('rw', [db.sessions, db.sessionExercises, db.sets], async () => {
    await db.sessions.add(session);
    await db.sessionExercises.bulkAdd(ses);
    await db.sets.bulkAdd(sets);
  });
  return session.id;
}

export async function addExerciseToSession(sessionId: string, exerciseId: string, setCount = 3) {
  const ex = await db.exercises.get(exerciseId);
  const order = await db.sessionExercises.where('sessionId').equals(sessionId).count();
  const se: SessionExercise = {
    id: uid(), sessionId, exerciseId, order, rest: ex?.defaultRest ?? 90, notes: '', targetReps: '',
  };
  await db.sessionExercises.add(se);
  await db.sets.bulkAdd(
    Array.from({ length: setCount }, (_, i) => ({
      id: uid(), sessionId, sessionExerciseId: se.id, order: i, weight: null, reps: null, rpe: null,
      completed: false, completedAt: null,
    })),
  );
  return se.id;
}

export async function removeSessionExercise(seId: string) {
  await db.transaction('rw', [db.sessionExercises, db.sets], async () => {
    await db.sets.where('sessionExerciseId').equals(seId).delete();
    await db.sessionExercises.delete(seId);
  });
}

export async function moveSessionExercise(seId: string, dir: -1 | 1) {
  const se = await db.sessionExercises.get(seId);
  if (!se) return;
  const list = await db.sessionExercises.where('sessionId').equals(se.sessionId).sortBy('order');
  const i = list.findIndex((x) => x.id === seId);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.sessionExercises.bulkPut(list.map((x, k) => ({ ...x, order: k })));
}

export async function reorderSessionExercises(ids: string[]) {
  await db.transaction('rw', db.sessionExercises, async () => {
    for (const [order, id] of ids.entries()) await db.sessionExercises.update(id, { order });
  });
}

export async function updateSessionExercise(seId: string, patch: Partial<SessionExercise>) {
  await db.sessionExercises.update(seId, patch);
}

export async function addSet(seId: string) {
  const se = await db.sessionExercises.get(seId);
  if (!se) return;
  const sets = await db.sets.where('sessionExerciseId').equals(seId).sortBy('order');
  const last = sets[sets.length - 1];
  await db.sets.add({
    id: uid(), sessionId: se.sessionId, sessionExerciseId: seId, order: sets.length,
    weight: last?.weight ?? null, reps: last?.reps ?? null, rpe: null, completed: false, completedAt: null,
  });
}

export async function duplicateSet(setId: string) {
  const s = await db.sets.get(setId);
  if (!s) return;
  const sets = await db.sets.where('sessionExerciseId').equals(s.sessionExerciseId).sortBy('order');
  const i = sets.findIndex((x) => x.id === setId);
  const copy: SetEntry = { ...s, id: uid(), completed: false, completedAt: null };
  sets.splice(i + 1, 0, copy);
  await db.sets.bulkPut(sets.map((x, k) => ({ ...x, order: k })));
}

export async function deleteSet(setId: string) {
  const s = await db.sets.get(setId);
  if (!s) return;
  await db.sets.delete(setId);
  const rest = await db.sets.where('sessionExerciseId').equals(s.sessionExerciseId).sortBy('order');
  await db.sets.bulkPut(rest.map((x, k) => ({ ...x, order: k })));
}

export async function updateSet(setId: string, patch: Partial<SetEntry>) {
  await db.sets.update(setId, patch);
}

/**
 * Toggle completion. Completing a set with empty fields fills them from the previous
 * workout (as Hevy does), so one tap logs a repeat of last time.
 */
export async function toggleSet(setId: string): Promise<boolean> {
  const s = await db.sets.get(setId);
  if (!s) return false;
  if (s.completed) {
    await db.sets.update(setId, { completed: false, completedAt: null });
    return false;
  }
  let { weight, reps } = s;
  if (reps == null || weight == null) {
    const se = await db.sessionExercises.get(s.sessionExerciseId);
    if (se) {
      const prev = previousPerformance(se.exerciseId, buildIndex(await snapshot()), se.sessionId);
      const p = prev[s.order] ?? prev[prev.length - 1];
      if (p) { weight = weight ?? p.weight; reps = reps ?? p.reps; }
    }
  }
  if (!reps) return false; // nothing to log
  await db.sets.update(setId, { weight, reps, completed: true, completedAt: Date.now() });
  return true;
}

export interface FinishResult { prs: import('../db/types').PersonalRecord[] }

export async function finishWorkout(sessionId: string): Promise<FinishResult> {
  const session = await db.sessions.get(sessionId);
  if (!session) throw new Error('Workout not found');
  // Drop sets that were never filled in; keep anything with data.
  const sets = await db.sets.where('sessionId').equals(sessionId).toArray();
  const empty = sets.filter((s) => !s.completed && s.reps == null && s.weight == null).map((s) => s.id);
  await db.sets.bulkDelete(empty);
  const finished: Session = { ...session, status: 'completed', endedAt: Date.now() };
  await db.sessions.put(finished);
  const snap = await snapshot();
  const prs = detectPRs(finished, buildIndex(snap), uid);
  if (prs.length) await db.prs.bulkAdd(prs);
  return { prs };
}

export async function deleteSession(sessionId: string) {
  await db.transaction('rw', [db.sessions, db.sessionExercises, db.sets, db.prs], async () => {
    await db.sets.where('sessionId').equals(sessionId).delete();
    await db.sessionExercises.where('sessionId').equals(sessionId).delete();
    await db.prs.where('sessionId').equals(sessionId).delete();
    await db.sessions.delete(sessionId);
  });
}

export async function updateSession(sessionId: string, patch: Partial<Session>) {
  await db.sessions.update(sessionId, patch);
}

export async function saveSessionAsRoutine(sessionId: string, name: string) {
  const ses = await db.sessionExercises.where('sessionId').equals(sessionId).sortBy('order');
  const id = uid();
  const now = Date.now();
  const items: RoutineExercise[] = [];
  for (const se of ses) {
    const sets = await db.sets.where('sessionExerciseId').equals(se.id).toArray();
    const reps = sets.map((s) => s.reps).filter((r): r is number => r != null);
    items.push({
      id: uid(), routineId: id, exerciseId: se.exerciseId, order: items.length, sets: Math.max(1, sets.length),
      reps: se.targetReps || (reps.length ? `${Math.min(...reps)}-${Math.max(...reps)}` : '8-12'),
      targetWeight: null, targetRpe: null, rest: se.rest, notes: se.notes,
    });
  }
  await saveRoutine({ id, name, description: '', notes: '', createdAt: now, updatedAt: now }, items);
  return id;
}

// ---------- Calendar ----------

export async function scheduleRoutine(date: string, routineId: string) {
  await db.calendar.where('date').equals(date).filter((e) => e.kind === 'rest').delete();
  await db.calendar.add({ id: uid(), date, kind: 'scheduled', routineId });
}

export async function markRestDay(date: string) {
  await db.calendar.where('date').equals(date).delete();
  await db.calendar.add({ id: uid(), date, kind: 'rest', routineId: null });
}

export async function moveEvent(eventId: string, date: string) {
  await db.calendar.update(eventId, { date });
}

export async function deleteEvent(eventId: string) {
  await db.calendar.delete(eventId);
}

export async function applyWeeklyPlan(weeks: number) {
  const events = planEvents(weeks);
  const existing = new Set((await db.calendar.toArray()).map((e) => e.date));
  await db.calendar.bulkPut(events.filter((e) => !existing.has(e.date)));
  return events.length;
}

export async function clearFutureSchedule() {
  const today = todayISO();
  await db.calendar.where('date').aboveOrEqual(today).delete();
}

// ---------- Notes ----------

export async function saveNote(note: Partial<Note> & { text: string; scope: Note['scope'] }) {
  const now = Date.now();
  if (note.id) {
    await db.notes.update(note.id, { text: note.text, updatedAt: now });
    return note.id;
  }
  const id = uid();
  await db.notes.add({ id, scope: note.scope, exerciseId: note.exerciseId ?? null, text: note.text, createdAt: now, updatedAt: now });
  return id;
}

export async function deleteNote(id: string) {
  await db.notes.delete(id);
}

// ---------- Bodyweight ----------

/** One entry per day: logging again on the same date replaces it. */
export async function saveBodyweight(date: string, kg: number) {
  await db.transaction('rw', db.bodyweight, async () => {
    await db.bodyweight.where('date').equals(date).delete();
    await db.bodyweight.add({ id: uid(), date, kg, createdAt: Date.now() });
  });
}

export async function deleteBodyweight(id: string) {
  await db.bodyweight.delete(id);
}

// ---------- Settings ----------

export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value });
}

// ---------- Export / import ----------

export const BACKUP_FORMAT = 'cacialka-backup';

export async function exportBackup() {
  const data: Record<string, unknown[]> = {};
  for (const t of ALL_TABLES) data[t] = await db.table(t).toArray();
  return { format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), data };
}

export async function importBackup(json: unknown) {
  const b = json as { format?: string; data?: Record<string, unknown[]> };
  if (!b || b.format !== BACKUP_FORMAT || typeof b.data !== 'object' || !b.data) {
    throw new Error('This file is not a CACIALKA backup.');
  }
  const KEY: Partial<Record<string, string>> = { favorites: 'exerciseId', settings: 'key' };
  for (const t of ALL_TABLES) {
    const rows = b.data[t];
    if (rows === undefined) continue;
    const key = KEY[t] ?? 'id';
    if (!Array.isArray(rows) || rows.some((r) => !r || typeof r !== 'object' || typeof (r as Record<string, unknown>)[key] !== 'string')) {
      throw new Error(`Backup table "${t}" is malformed.`);
    }
  }
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) {
      await db.table(t).clear();
      const rows = b.data![t];
      if (rows?.length) await db.table(t).bulkPut(rows);
    }
  });
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // avoid spreadsheet formula injection
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function exportCSV(unit: string) {
  const snap = await snapshot();
  const ix = buildIndex(snap);
  const rows: unknown[][] = [['date', 'workout', 'exercise', 'set', `weight_${unit}`, 'reps', 'rpe', 'completed', 'exercise_notes', 'workout_notes']];
  for (const s of [...ix.completed].reverse()) {
    for (const se of ix.sesBySession.get(s.id) ?? []) {
      const ex = ix.exById.get(se.exerciseId);
      for (const set of ix.setsBySe.get(se.id) ?? []) {
        rows.push([s.date, s.name, ex?.name ?? se.exerciseId, set.order + 1, set.weight, set.reps, set.rpe, set.completed ? 'yes' : 'no', se.notes, s.notes]);
      }
    }
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

export async function resetAllData() {
  await db.delete();
  await db.open();
}
