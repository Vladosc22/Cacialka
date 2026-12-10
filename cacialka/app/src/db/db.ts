import Dexie, { type Table } from 'dexie';
import type {
  BodyweightEntry, CalendarEvent, Exercise, Favorite, Note, PersonalRecord, Routine, RoutineExercise,
  Session, SessionExercise, SetEntry, Setting,
} from './types';
import { seedDatabase, seedExercises } from '../data/seed';
import { DB_NAME } from '../config';

export class ForgeDB extends Dexie {
  exercises!: Table<Exercise, string>;
  favorites!: Table<Favorite, string>;
  routines!: Table<Routine, string>;
  routineExercises!: Table<RoutineExercise, string>;
  sessions!: Table<Session, string>;
  sessionExercises!: Table<SessionExercise, string>;
  sets!: Table<SetEntry, string>;
  prs!: Table<PersonalRecord, string>;
  calendar!: Table<CalendarEvent, string>;
  notes!: Table<Note, string>;
  settings!: Table<Setting, string>;
  bodyweight!: Table<BodyweightEntry, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, primary, equipment, custom',
      favorites: 'exerciseId',
      routines: 'id, name, updatedAt',
      routineExercises: 'id, routineId, exerciseId, order',
      sessions: 'id, status, date, startedAt, routineId',
      sessionExercises: 'id, sessionId, exerciseId, order',
      sets: 'id, sessionId, sessionExerciseId, order',
      prs: 'id, exerciseId, sessionId, date, kind',
      calendar: 'id, date, kind, routineId',
      notes: 'id, scope, exerciseId, updatedAt',
      settings: 'key',
    });
    // v2: bodyweight log. Existing tables are kept as they are.
    this.version(2).stores({ bodyweight: 'id, date' });
    // v3: program update. Swaps exercises inside the preloaded routines only (by routine id), adds the new
    // exercises, and renames two built-ins unless the user already renamed them. History is untouched.
    this.version(3).stores({}).upgrade(async (tx) => {
      const fresh = new Map(seedExercises().map((e) => [e.id, e]));
      const exercises = tx.table('exercises');
      for (const id of ['lat-pulldown-close', 'seated-face-pull']) if (!(await exercises.get(id))) await exercises.add(fresh.get(id));
      for (const [id, oldName] of [['lat-pulldown', 'Lat Pulldown'], ['pec-deck', 'Pec Deck']]) {
        const e = await exercises.get(id);
        if (e?.name === oldName) await exercises.update(id, { name: fresh.get(id)!.name, description: fresh.get(id)!.description, instructions: fresh.get(id)!.instructions });
      }
      const swaps: [string, string, string, object?][] = [
        ['upper-2', 'lat-pulldown', 'lat-pulldown-close'], // before upper-1 gets lat-pulldown
        ['upper-1', 'pull-up', 'lat-pulldown'],
        ['upper-2', 'cable-fly', 'pec-deck'],
        ['upper-2', 'face-pull', 'seated-face-pull'],
        ['lower-2', 'hip-thrust', 'abductor-machine', { reps: '12-15', rest: 90 }],
      ];
      const items = tx.table('routineExercises');
      for (const [routineId, from, to, patch] of swaps) {
        await items.where('routineId').equals(routineId).filter((r) => r.exerciseId === from).modify({ exerciseId: to, ...patch });
      }
    });
    this.on('populate', (tx) => {
      // Runs once, when the database is first created.
      void seedDatabase(tx as never);
    });
  }
}

export const db = new ForgeDB();

export const ALL_TABLES = [
  'exercises', 'favorites', 'routines', 'routineExercises', 'sessions', 'sessionExercises',
  'sets', 'prs', 'calendar', 'notes', 'settings', 'bodyweight',
] as const;
export type TableName = (typeof ALL_TABLES)[number];
