import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type {
  BodyweightEntry, CalendarEvent, Exercise, Favorite, Note, PersonalRecord, Routine, RoutineExercise, Session,
  SessionExercise, SetEntry,
} from '../db/types';
import { buildIndex, type Index } from './stats';

export interface Settings {
  unit: 'kg' | 'lb';
  defaultRest: number;
  weeklyTarget: number;
  autoRest: boolean;
  restSound: boolean;
  restNotify: boolean;
}

export interface AppData {
  exercises: Exercise[];
  favorites: Favorite[];
  routines: Routine[];
  routineExercises: RoutineExercise[];
  sessions: Session[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  prs: PersonalRecord[];
  calendar: CalendarEvent[];
  notes: Note[];
  bodyweight: BodyweightEntry[];
  settings: Settings;
  ix: Index;
  favSet: Set<string>;
  active: Session | undefined;
}

const Ctx = createContext<AppData | null>(null);

/**
 * One live subscription per table; everything in the UI derives from IndexedDB,
 * which is the single source of truth.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const favorites = useLiveQuery(() => db.favorites.toArray());
  const routines = useLiveQuery(() => db.routines.toArray());
  const routineExercises = useLiveQuery(() => db.routineExercises.toArray());
  const sessions = useLiveQuery(() => db.sessions.toArray());
  const sessionExercises = useLiveQuery(() => db.sessionExercises.toArray());
  const sets = useLiveQuery(() => db.sets.toArray());
  const prs = useLiveQuery(() => db.prs.toArray());
  const calendar = useLiveQuery(() => db.calendar.toArray());
  const notes = useLiveQuery(() => db.notes.toArray());
  const settingsRows = useLiveQuery(() => db.settings.toArray());
  const bodyweight = useLiveQuery(() => db.bodyweight.orderBy('date').toArray());

  const value = useMemo<AppData | null>(() => {
    if (!exercises || !favorites || !routines || !routineExercises || !sessions || !sessionExercises || !sets || !prs || !calendar || !notes || !settingsRows || !bodyweight) return null;
    const s = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
    const settings: Settings = {
      unit: (s.unit as Settings['unit']) ?? 'kg',
      defaultRest: (s.defaultRest as number) ?? 90,
      weeklyTarget: (s.weeklyTarget as number) ?? 4,
      autoRest: (s.autoRest as boolean) ?? true,
      restSound: (s.restSound as boolean) ?? true,
      restNotify: (s.restNotify as boolean) ?? false,
    };
    const ix = buildIndex({ exercises, sessions, sessionExercises, sets, prs });
    return {
      exercises: [...exercises].sort((a, b) => a.name.localeCompare(b.name)),
      favorites, routines: [...routines].sort((a, b) => a.createdAt - b.createdAt), routineExercises,
      sessions, sessionExercises, sets, prs, calendar, notes, bodyweight, settings, ix,
      favSet: new Set(favorites.map((f) => f.exerciseId)),
      active: sessions.find((x) => x.status === 'active'),
    };
  }, [exercises, favorites, routines, routineExercises, sessions, sessionExercises, sets, prs, calendar, notes, bodyweight, settingsRows]);

  if (!value) {
    return (
      <div className="flex h-dvh items-center justify-center bg-bg">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" aria-label="Loading" />
      </div>
    );
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData outside DataProvider');
  return v;
}
