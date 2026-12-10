import { useData } from './data';
import { fmtNum, INCREMENT_KG, parseRange, previousPerformance, suggestNext } from './stats';

const LB_PER_KG = 2.20462;

/** Weights are always stored in kg; this converts for display and input when the unit setting is lb. */
export function useUnit() {
  const u = useData().settings.unit;
  const lb = u === 'lb';
  const show = (kg: number) => (lb ? Math.round(kg * LB_PER_KG * 10) / 10 : kg);
  return {
    u,
    show,
    toKg: (v: number) => (lb ? Math.round((v / LB_PER_KG) * 100) / 100 : v),
    w: (kg: number) => `${fmtNum(show(kg))} ${u}`,
  };
}

/** Next-session target for an exercise (double progression), shared by Home and the logger. */
export function useSuggest() {
  const { ix, routineExercises } = useData();
  const { u, toKg } = useUnit();
  return (exerciseId: string, targetReps: string, excludeSessionId?: string) => {
    const ex = ix.exById.get(exerciseId);
    // Rep range from the workout/routine item, else from any routine that has the exercise.
    const range = parseRange(targetReps || routineExercises.find((r) => r.exerciseId === exerciseId)?.reps || '');
    const increment = u === 'lb' ? toKg(5) : INCREMENT_KG[ex?.equipment ?? 'other'] ?? 2.5;
    return { range, sug: suggestNext(previousPerformance(exerciseId, ix, excludeSessionId), range, increment) };
  };
}
