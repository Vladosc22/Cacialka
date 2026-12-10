import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exercise, MuscleId } from '../db/types';
import { ANIMATIONS, type AnimSpec, type Equip } from '../animation/library';
import { lerpPose, repPhase, solveFront, solveSide, type FrontPose, type SidePose, type Vec } from '../animation/rig';

const C = {
  body: '#c9c9cf', far: '#8f8f97', line: '#0b0b0d',
  primary: '#ff453a', secondary: '#f4a39c',
  metal: '#6b6b73', plate: '#2a2a2f', rim: '#8e8e96', pad: '#3a3a42', floor: '#2e2e35', cable: '#9a9aa3',
};
export const ANIM_VIEWBOX = '-10 -40 230 204';
const FLOOR_Y = 160;

type Level = 'p' | 's' | undefined;
const colorOf = (l: Level) => (l === 'p' ? C.primary : l === 's' ? C.secondary : undefined);

// ---------- geometry ----------
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const lerpV = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const unitNormal = (p1: Vec, p2: Vec): Vec => {
  const d = sub(p2, p1); const len = Math.hypot(d[0], d[1]) || 1;
  return [-d[1] / len, d[0] / len];
};
const f = (v: number) => v.toFixed(1);

/** Tapered capsule between two points. */
function capsule(p1: Vec, p2: Vec, r1: number, r2: number) {
  const n = unitNormal(p1, p2);
  const a: Vec = [p1[0] + n[0] * r1, p1[1] + n[1] * r1], b: Vec = [p2[0] + n[0] * r2, p2[1] + n[1] * r2];
  const c: Vec = [p2[0] - n[0] * r2, p2[1] - n[1] * r2], d: Vec = [p1[0] - n[0] * r1, p1[1] - n[1] * r1];
  return `M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])} A${r2},${r2} 0 0 0 ${f(c[0])},${f(c[1])} L${f(d[0])},${f(d[1])} A${r1},${r1} 0 0 0 ${f(a[0])},${f(a[1])} Z`;
}

/** One side of a capsule between fractions t0..t1, on the side given by `normal` (unit vector). */
function half(p1: Vec, p2: Vec, r1: number, r2: number, normal: Vec, t0 = 0.08, t1 = 0.94) {
  const q0 = lerpV(p1, p2, t0), q1 = lerpV(p2, p1, 1 - t1);
  const ra = (r1 + (r2 - r1) * t0) * 0.9, rb = (r1 + (r2 - r1) * t1) * 0.9;
  const pts: Vec[] = [q0, [q0[0] + normal[0] * ra, q0[1] + normal[1] * ra], [q1[0] + normal[0] * rb, q1[1] + normal[1] * rb], q1];
  return `M${pts.map((p) => `${f(p[0])},${f(p[1])}`).join(' L')} Z`;
}

/** Front of a body segment, for a figure facing right (chest, biceps, quads side). */
const frontN = (p1: Vec, p2: Vec): Vec => { const n = unitNormal(p1, p2); return [-n[0], -n[1]]; };
const backN = (p1: Vec, p2: Vec): Vec => unitNormal(p1, p2);

function Seg({ p1, p2, r1, r2, fill }: { p1: Vec; p2: Vec; r1: number; r2: number; fill: string }) {
  return <path d={capsule(p1, p2, r1, r2)} fill={fill} stroke={C.line} strokeWidth={1.1} strokeLinejoin="round" />;
}
function Mark({ d, level, far }: { d: string; level: Level; far?: boolean }) {
  const fill = colorOf(level);
  return fill ? <path d={d} fill={fill} opacity={far ? 0.75 : 1} /> : null;
}
function Dot({ at, r, level, far }: { at: Vec; r: number; level: Level; far?: boolean }) {
  const fill = colorOf(level);
  return fill ? <circle cx={at[0]} cy={at[1]} r={r} fill={fill} stroke={C.line} strokeWidth={0.8} opacity={far ? 0.75 : 1} /> : null;
}

// ---------- side view ----------
function SideFigure({ pose, m, ghost }: { pose: SidePose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveSide(pose);
  const arm = (s: Vec, e: Vec, w: Vec, h: Vec, far: boolean) => (
    <g>
      <Seg p1={s} p2={e} r1={6.2} r2={4.8} fill={far ? C.far : C.body} />
      <Mark d={half(s, e, 6.2, 4.8, frontN(s, e), 0.15, 0.95)} level={m('biceps')} far={far} />
      <Mark d={half(s, e, 6.2, 4.8, backN(s, e), 0.15, 0.95)} level={m('triceps')} far={far} />
      <Seg p1={e} p2={w} r1={4.6} r2={3.4} fill={far ? C.far : C.body} />
      <Mark d={half(e, w, 4.6, 3.4, frontN(e, w), 0.05, 0.85)} level={m('forearms')} far={far} />
      <Mark d={half(e, w, 4.6, 3.4, backN(e, w), 0.05, 0.85)} level={m('forearms')} far={far} />
      <Seg p1={w} p2={h} r1={3.2} r2={2.6} fill={far ? C.far : C.body} />
      <Dot at={s} r={7.4} level={m('shoulders')} far={far} />
    </g>
  );
  const leg = (h: Vec, k: Vec, a: Vec, t: Vec, far: boolean) => (
    <g>
      <Seg p1={h} p2={k} r1={8.6} r2={6} fill={far ? C.far : C.body} />
      <Mark d={half(h, k, 8.6, 6, frontN(h, k))} level={m('quads')} far={far} />
      <Mark d={half(h, k, 8.6, 6, backN(h, k))} level={m('hamstrings')} far={far} />
      {m('adductors') && <path d={capsule(lerpV(h, k, 0.15), lerpV(h, k, 0.7), 3, 2.4)} fill={colorOf(m('adductors'))} opacity={far ? 0.75 : 1} />}
      <Seg p1={k} p2={a} r1={6.2} r2={3.8} fill={far ? C.far : C.body} />
      <Mark d={half(k, a, 6.2, 3.8, backN(k, a), 0.06, 0.7)} level={m('calves')} far={far} />
      <Seg p1={a} p2={t} r1={3.6} r2={2.6} fill={far ? C.far : C.body} />
    </g>
  );
  const torsoBack = backN(j.shoulder, j.hip);
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {leg(j.hip, j.knee2, j.ankle2, j.toe2, true)}
      {arm(j.shoulder, j.elbow2, j.wrist2, add2(j.wrist2, sub(j.hand, j.wrist)), true)}
      <path d={capsule(j.shoulder, j.head, 3.8, 3.8)} fill={C.body} stroke={C.line} strokeWidth={1.1} />
      <circle cx={j.head[0]} cy={j.head[1]} r={9} fill={C.body} stroke={C.line} strokeWidth={1.1} />
      <Seg p1={j.shoulder} p2={j.hip} r1={12} r2={10} fill={C.body} />
      <Mark d={half(j.shoulder, j.hip, 12, 10, frontN(j.shoulder, j.hip), 0.06, 0.42)} level={m('chest')} />
      <Mark d={half(j.shoulder, j.hip, 12, 10, frontN(j.shoulder, j.hip), 0.47, 0.95)} level={m('abs')} />
      <Mark d={half(j.shoulder, j.hip, 12, 10, torsoBack, 0.04, 0.86)} level={m('back')} />
      <Dot at={[j.hip[0] + torsoBack[0] * 6, j.hip[1] + torsoBack[1] * 6]} r={8} level={m('glutes')} />
      <Dot at={j.hip} r={5.5} level={m('abductors')} />
      {leg(j.hip, j.knee, j.ankle, j.toe, false)}
      {arm(j.shoulder, j.elbow, j.wrist, j.hand, false)}
    </g>
  );
}
const add2 = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];

// ---------- front view ----------
function FrontFigure({ pose, m, ghost }: { pose: FrontPose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveFront(pose);
  const [cx] = j.hipC, sy = j.shoulderC[1], hy = j.hipC[1];
  const inward = (p1: Vec, p2: Vec): Vec => { const n = unitNormal(p1, p2); return (cx - p1[0]) * n[0] > 0 ? n : [-n[0], -n[1]]; };
  const outward = (p1: Vec, p2: Vec): Vec => { const n = inward(p1, p2); return [-n[0], -n[1]]; };
  const limbPair = (s: Vec, e: Vec, w: Vec) => (
    <g>
      <Seg p1={s} p2={e} r1={6.4} r2={5} fill={C.body} />
      <Mark d={half(s, e, 6.4, 5, inward(s, e), 0.15, 0.95)} level={m('biceps')} />
      <Mark d={half(s, e, 6.4, 5, outward(s, e), 0.15, 0.95)} level={m('triceps')} />
      <Seg p1={e} p2={w} r1={4.6} r2={3.4} fill={C.body} />
      <Mark d={capsule(lerpV(e, w, 0.1), lerpV(e, w, 0.85), 3.2, 2.4)} level={m('forearms')} />
      <Dot at={s} r={7.6} level={m('shoulders')} />
    </g>
  );
  const legPair = (h: Vec, k: Vec, a: Vec, footDx: number) => (
    <g>
      <Seg p1={h} p2={k} r1={pose.leg.seated ? 9 : 8.6} r2={pose.leg.seated ? 8 : 6} fill={C.body} />
      <Mark d={half(h, k, 8.6, 6, outward(h, k), 0.1, 0.92)} level={m('quads') ?? m('abductors')} />
      <Mark d={half(h, k, 8.6, 6, inward(h, k), 0.1, 0.92)} level={m('adductors') ?? m('quads')} />
      <Seg p1={k} p2={a} r1={6} r2={3.8} fill={C.body} />
      <Mark d={capsule(lerpV(k, a, 0.08), lerpV(k, a, 0.6), 4.2, 3.2)} level={m('calves')} />
      <Seg p1={a} p2={[a[0] + footDx, a[1] + 2]} r1={3.4} r2={2.6} fill={C.body} />
    </g>
  );
  const torso = `M${cx - 18},${sy + 2} L${cx + 18},${sy + 2} L${cx + 12},${hy - 6} L${cx + 13},${hy + 4} L${cx - 13},${hy + 4} L${cx - 12},${hy - 6} Z`;
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {legPair(j.hL, j.kL, j.aL, -8)}
      {legPair(j.hR, j.kR, j.aR, 8)}
      <path d={torso} fill={C.body} stroke={C.line} strokeWidth={1.1} strokeLinejoin="round" />
      {(['chest', 'abs', 'back', 'glutes', 'abductors'] as MuscleId[]).map((id) => {
        const col = colorOf(m(id));
        if (!col) return null;
        if (id === 'chest') return <g key={id} fill={col}><ellipse cx={cx - 8} cy={sy + 11} rx={8} ry={6} /><ellipse cx={cx + 8} cy={sy + 11} rx={8} ry={6} /></g>;
        if (id === 'abs') return <rect key={id} x={cx - 6} y={sy + 20} width={12} height={24} rx={3} fill={col} />;
        if (id === 'back') return <g key={id} fill={col}><path d={`M${cx - 17},${sy + 6} L${cx - 12},${sy + 34} L${cx - 15},${sy + 8} Z`} /><path d={`M${cx + 17},${sy + 6} L${cx + 12},${sy + 34} L${cx + 15},${sy + 8} Z`} /></g>;
        return <g key={id} fill={col}><circle cx={cx - 13} cy={hy} r={4.5} /><circle cx={cx + 13} cy={hy} r={4.5} /></g>;
      })}
      <path d={capsule(j.neck, j.head, 4, 4)} fill={C.body} stroke={C.line} strokeWidth={1.1} />
      <circle cx={j.head[0]} cy={j.head[1]} r={9.5} fill={C.body} stroke={C.line} strokeWidth={1.1} />
      {limbPair(j.sL, j.eL, j.wL)}
      {limbPair(j.sR, j.eR, j.wR)}
    </g>
  );
}

// ---------- equipment ----------
function EquipView({ e, at }: { e: Equip; at: (name: string) => Vec }): ReactNode {
  const off = (p: Vec, dx = 0, dy = 0): Vec => [p[0] + dx, p[1] + dy];
  switch (e.kind) {
    case 'barbell': case 'ezbar': {
      const p = off(at(e.at), e.dx, e.dy);
      const r = e.kind === 'barbell' ? 14 : 11;
      return <g><circle cx={p[0]} cy={p[1]} r={r} fill={C.plate} stroke={C.rim} strokeWidth={1.6} /><circle cx={p[0]} cy={p[1]} r={3} fill={C.metal} /></g>;
    }
    case 'dumbbell': {
      const p = off(at(e.at), e.dx, e.dy);
      return <g><rect x={p[0] - 7} y={p[1] - 2} width={14} height={4} rx={1.5} fill={C.metal} /><circle cx={p[0] - 6} cy={p[1]} r={5.5} fill={C.plate} stroke={C.rim} strokeWidth={1.3} /><circle cx={p[0] + 6} cy={p[1]} r={5.5} fill={C.plate} stroke={C.rim} strokeWidth={1.3} /></g>;
    }
    case 'handle': {
      const p = off(at(e.at), e.dx, e.dy);
      return <rect x={p[0] - 6} y={p[1] - 2} width={12} height={4} rx={2} fill={C.metal} stroke={C.line} strokeWidth={0.6} />;
    }
    case 'vhandle': {
      const p = off(at(e.at), e.dx, e.dy);
      return <path d={`M${p[0] - 6},${p[1] + 2} L${p[0]},${p[1] - 6} L${p[0] + 6},${p[1] + 2} Z`} fill="none" stroke={C.metal} strokeWidth={2.4} strokeLinejoin="round" />;
    }
    case 'rope': {
      const p = off(at(e.at), e.dx, e.dy);
      return <path d={`M${p[0]},${p[1] - 4} L${p[0] - 4},${p[1] + 6} M${p[0]},${p[1] - 4} L${p[0] + 4},${p[1] + 6}`} stroke="#b9ab84" strokeWidth={2.4} strokeLinecap="round" />;
    }
    case 'cable': {
      const p = at(e.to);
      return <g><line x1={e.from[0]} y1={e.from[1]} x2={p[0]} y2={p[1]} stroke={C.cable} strokeWidth={1} /><circle cx={e.from[0]} cy={e.from[1]} r={4} fill={C.pad} stroke={C.rim} strokeWidth={1} /></g>;
    }
    case 'lever': {
      const p = at(e.to);
      return <g><line x1={e.from[0]} y1={e.from[1]} x2={p[0]} y2={p[1]} stroke={C.metal} strokeWidth={4} strokeLinecap="round" /><circle cx={e.from[0]} cy={e.from[1]} r={4} fill={C.pad} stroke={C.rim} /></g>;
    }
    case 'roller': {
      const p = off(at(e.at), e.dx, e.dy);
      return <circle cx={p[0]} cy={p[1]} r={6} fill={C.pad} stroke={C.rim} strokeWidth={1.2} />;
    }
    case 'bar':
      return <g><line x1={e.at[0] - 16} y1={e.at[1]} x2={e.at[0] + 16} y2={e.at[1]} stroke={C.metal} strokeWidth={3} strokeLinecap="round" /><circle cx={e.at[0]} cy={e.at[1]} r={3.4} fill={C.rim} /></g>;
    case 'bench': case 'pad': {
      const legs = e.kind === 'bench' && e.legs ? [lerpV(e.from, e.to, 0.15), lerpV(e.from, e.to, 0.85)] : [];
      return (
        <g>
          {legs.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={p[0]} y2={FLOOR_Y} stroke={C.floor} strokeWidth={3} />)}
          <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke={C.pad} strokeWidth={9} strokeLinecap="round" />
        </g>
      );
    }
    case 'platform': {
      const p = at(e.at), len = e.len ?? 30, a = (e.angle * Math.PI) / 180;
      const d: Vec = [Math.cos(a) * len / 2, Math.sin(a) * len / 2];
      return <line x1={p[0] - d[0]} y1={p[1] - d[1]} x2={p[0] + d[0]} y2={p[1] + d[1]} stroke={C.metal} strokeWidth={5} strokeLinecap="round" />;
    }
    case 'rail':
      return <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke={C.floor} strokeWidth={4} strokeLinecap="round" />;
    case 'stack':
      return <rect x={e.at[0] - 8} y={e.at[1]} width={16} height={FLOOR_Y - e.at[1]} fill={C.pad} />;
  }
}

const BACK_KINDS = new Set(['bench', 'pad', 'rail', 'stack', 'bar', 'platform']);

function Scene({ spec, t, m, ghostT }: { spec: AnimSpec; t: number; m: (id: MuscleId) => Level; ghostT?: number }) {
  if (spec.view === 'side') {
    const pose = lerpPose(spec.keys[0], spec.keys[1], t);
    const j = solveSide(pose) as unknown as Record<string, Vec>;
    const at = (n: string) => j[n] ?? [0, 0];
    return (
      <>
        {spec.equip.filter((e) => BACK_KINDS.has(e.kind)).map((e, i) => <EquipView key={`b${i}`} e={e} at={at} />)}
        {ghostT !== undefined && <SideFigure pose={lerpPose(spec.keys[0], spec.keys[1], ghostT)} m={m} ghost />}
        <SideFigure pose={pose} m={m} />
        {spec.equip.filter((e) => !BACK_KINDS.has(e.kind)).map((e, i) => <EquipView key={`f${i}`} e={e} at={at} />)}
      </>
    );
  }
  const pose = lerpPose(spec.keys[0], spec.keys[1], t);
  const j = solveFront(pose) as unknown as Record<string, Vec>;
  const at = (n: string) => j[n] ?? [0, 0];
  return (
    <>
      {spec.equip.filter((e) => BACK_KINDS.has(e.kind)).map((e, i) => <EquipView key={`b${i}`} e={e} at={at} />)}
      {ghostT !== undefined && <FrontFigure pose={lerpPose(spec.keys[0], spec.keys[1], ghostT)} m={m} ghost />}
      <FrontFigure pose={pose} m={m} />
      {spec.equip.filter((e) => !BACK_KINDS.has(e.kind)).map((e, i) => <EquipView key={`f${i}`} e={e} at={at} />)}
    </>
  );
}

/** Frame that fits the whole movement (both keyframes and the equipment) at 4:3, so every figure fills its box. */
function fitViewBox(spec: AnimSpec): string {
  const pts: Vec[] = [[0, FLOOR_Y + 4]];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const j = spec.view === 'side' ? solveSide(lerpPose(spec.keys[0], spec.keys[1], t)) : solveFront(lerpPose(spec.keys[0], spec.keys[1], t));
    pts.push(...(Object.values(j) as Vec[]));
  }
  for (const e of spec.equip) for (const k of ['from', 'to', 'at'] as const) { const v = (e as Record<string, unknown>)[k]; if (Array.isArray(v)) pts.push(v as Vec); }
  const pad = 18;
  let x0 = Math.min(...pts.map((p) => p[0])) - pad, x1 = Math.max(...pts.map((p) => p[0])) + pad;
  let y0 = Math.min(...pts.map((p) => p[1])) - pad, y1 = Math.max(...pts.map((p) => p[1])) + 2;
  // Ignore far-away fixed points other than the floor so the figure stays large; keep 4:3.
  const w = x1 - x0, h = y1 - y0;
  if (w / h < 4 / 3) { const nw = (h * 4) / 3; x0 -= (nw - w) / 2; x1 = x0 + nw; } else { const nh = (w * 3) / 4; y0 -= nh - h; y1 = y0 + nh; }
  return `${f(x0)} ${f(y0)} ${f(x1 - x0)} ${f(y1 - y0)}`;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Original animated demonstration of an exercise, with its primary (red) and secondary (pink) muscles highlighted.
 * `play={false}` (and reduced motion) renders a still movement diagram: start pose as a ghost, finish pose solid.
 */
export function ExerciseAnimation({ exercise, play = true, className }: { exercise: Exercise; play?: boolean; className?: string }) {
  const spec = ANIMATIONS[exercise.id];
  const animate = play && !reducedMotion();
  const [t, setT] = useState(animate ? 0 : 1);
  useEffect(() => {
    if (!spec || !animate) return;
    let raf = 0;
    const start = performance.now();
    const period = (spec.seconds ?? 2.6) * 1000;
    const tick = (now: number) => { setT(repPhase((now - start) / period)); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [spec, animate]);
  const viewBox = useMemo(() => (spec ? fitViewBox(spec) : ANIM_VIEWBOX), [spec]);
  if (!spec) return null;
  const levels = new Map<MuscleId, Level>([...exercise.secondary.map((id) => [id, 's'] as [MuscleId, Level]), [exercise.primary, 'p']]);
  const m = (id: MuscleId) => levels.get(id);
  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label={`${exercise.name}: ${animate ? 'animated demonstration' : 'movement diagram, start to finish'}`}>
      <line x1={-200} y1={FLOOR_Y + 0.5} x2={420} y2={FLOOR_Y + 0.5} stroke={C.floor} strokeWidth={1.5} />
      <Scene spec={spec} t={animate ? t : 1} m={m} ghostT={animate ? undefined : 0} />
    </svg>
  );
}
