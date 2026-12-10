import Dexie, { type Table } from 'dexie';
import type {
  BodyweightEntry, CalendarEvent, Exercise, Favorite, Note, PersonalRecord, Routine, RoutineExercise,
  Session, SessionExercise, SetEntry, Setting,
} from './types';
import { seedDatabase } from '../data/seed';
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
