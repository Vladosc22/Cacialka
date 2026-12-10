import type { Transaction } from 'dexie';
import type { CalendarEvent, Exercise, Routine, RoutineExercise } from '../db/types';
import { SEED_EXERCISES } from './exercises';
import { addDays, startOfWeek, toISODate } from '../lib/dates';

/** The user's 4-day upper/lower program. Template only — everything stays editable. */
const PROGRAM: { id: string; name: string; description: string; items: [string, number, string, number][] }[] = [
  {
    id: 'upper-1', name: 'Upper 1 · Heavy', description: 'Heavy upper day: bench, rows, press.',
    items: [
      ['bench-press', 4, '5-7', 150], ['barbell-row', 4, '6-8', 150], ['overhead-press', 3, '6-8', 120],
      ['lat-pulldown', 3, '8-10', 120], ['barbell-curl', 3, '8-10', 90], ['triceps-pushdown', 3, '10-12', 90],
    ],
  },
  {
    id: 'lower-1', name: 'Lower 1 · Heavy', description: 'Heavy lower day: hack squat, posterior chain.',
    items: [
      ['hack-squat', 4, '6-8', 150], ['hyperextension', 3, '10-12', 120], ['lying-leg-curl', 3, '8-10', 90],
      ['leg-extension', 2, '12-15', 90], ['standing-calf-raise', 3, '10-15', 60], ['bicycle-crunch', 3, '12-20', 60],
    ],
  },
  {
    id: 'upper-2', name: 'Upper 2 · Volume + Arms', description: 'Volume upper day with extra arm work.',
    items: [
      ['incline-db-press', 3, '8-10', 120], ['chest-supported-row', 3, '10-12', 120], ['lat-pulldown-close', 3, '10-12', 90],
      ['pec-deck', 2, '12-15', 90], ['lateral-raise-machine', 4, '12-15', 60], ['seated-face-pull', 2, '15', 60],
      ['incline-db-curl', 3, '10-12', 75], ['skull-crusher', 3, '8-12', 75],
    ],
  },
  {
    id: 'lower-2', name: 'Lower 2 · Volume', description: 'Volume lower day: leg press, hip abduction.',
    items: [
      ['leg-press', 4, '10-12', 120], ['abductor-machine', 3, '12-15', 90], ['seated-leg-curl', 3, '10-12', 90],
      ['leg-extension', 3, '12-15', 90], ['seated-calf-raise', 3, '12-15', 60], ['reverse-crunch', 3, '12-15', 60],
    ],
  },
];

/** Weekday index (0 = Monday) → routine id. */
export const WEEKLY_PLAN: Record<number, string> = { 0: 'upper-1', 1: 'lower-1', 3: 'upper-2', 4: 'lower-2' };

export function seedExercises(now = Date.now()): Exercise[] {
  return SEED_EXERCISES.map((s) => ({
    id: s.id, name: s.name, primary: s.primary, secondary: s.secondary, equipment: s.equipment,
    type: s.type, pattern: s.pattern, description: s.description, instructions: s.instructions,
    custom: false, defaultRest: s.rest, createdAt: now,
  }));
}

export function seedRoutines(now = Date.now()): { routines: Routine[]; items: RoutineExercise[] } {
  const routines: Routine[] = [];
  const items: RoutineExercise[] = [];
  PROGRAM.forEach((p, i) => {
    routines.push({ id: p.id, name: p.name, description: p.description, notes: '', createdAt: now + i, updatedAt: now + i });
    p.items.forEach(([exerciseId, sets, reps, rest], order) => {
      items.push({
        id: `${p.id}-${order}`, routineId: p.id, exerciseId, order, sets, reps,
        targetWeight: null, targetRpe: order < 2 ? 8 : 9, rest, notes: '',
      });
    });
  });
  return { routines, items };
}

/** Schedule the weekly plan for `weeks` weeks starting this week (only today and later). */
export function planEvents(weeks: number, from = new Date()): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const monday = startOfWeek(from);
  const today = toISODate(from);
  for (let w = 0; w < weeks; w++) {
    for (const [dayStr, routineId] of Object.entries(WEEKLY_PLAN)) {
      const date = toISODate(addDays(monday, w * 7 + Number(dayStr)));
      if (date < today) continue;
      events.push({ id: `plan-${date}`, date, kind: 'scheduled', routineId });
    }
  }
  return events;
}

export async function seedDatabase(tx: Transaction) {
  const now = Date.now();
  await tx.table('exercises').bulkAdd(seedExercises(now));
  const { routines, items } = seedRoutines(now);
  await tx.table('routines').bulkAdd(routines);
  await tx.table('routineExercises').bulkAdd(items);
  await tx.table('calendar').bulkAdd(planEvents(8));
  await tx.table('settings').bulkAdd([
    { key: 'unit', value: 'kg' },
    { key: 'defaultRest', value: 90 },
    { key: 'weeklyTarget', value: 4 },
    { key: 'autoRest', value: true },
  ]);
}
