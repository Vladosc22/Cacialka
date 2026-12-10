import { useData } from './data';
import { fmtNum } from './stats';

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
