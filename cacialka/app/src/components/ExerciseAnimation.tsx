import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exercise, MuscleId } from '../db/types';
import { ANIMATIONS, type AnimSpec, type Equip } from '../animation/library';
import { lerpPose, repPhase, solveFront, solveSide, type FrontPose, type SidePose, type Vec } from '../animation/rig';
import { FRONT, FRONT_LINES, HEAD } from './Body';

// Same palette and line work as the "Muscles this week" anatomy map (Body.tsx, HEAT).
const C = {
  base: '#2a2a30', region: '#3a3a42', line: '#18181c',
  farBase: '#222227', farRegion: '#303037',
  primary: '#ff4d3f', secondary: '#b8443d',
  metal: '#8e8e96', plate: '#18181c', rim: '#9a9aa3', pad: '#26262c', padEdge: '#4a4a53', floor: '#2e2e35', cable: '#7a7a83',
};
export const ANIM_VIEWBOX = '-10 -40 230 204';
const FLOOR_Y = 160;

type Level = 'p' | 's' | undefined;
const regionFill = (l: Level, far = false) => (l === 'p' ? C.primary : l === 's' ? C.secondary : far ? C.farRegion : C.region);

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

/** A muscle region on one side of a segment between fractions t0..t1: a belly that hugs the segment's edge. */
function belly(p1: Vec, p2: Vec, r1: number, r2: number, normal: Vec, t0 = 0.1, t1 = 0.92) {
  const q0 = lerpV(p1, p2, t0), q1 = lerpV(p1, p2, t1), qm = lerpV(p1, p2, (t0 + t1) / 2);
  const ra = (r1 + (r2 - r1) * t0) * 0.86, rb = (r1 + (r2 - r1) * t1) * 0.86, rm = (r1 + (r2 - r1) * (t0 + t1) / 2) * 0.95;
  const o = (p: Vec, r: number): Vec => [p[0] + normal[0] * r, p[1] + normal[1] * r];
  const [a, b, m] = [o(q0, ra), o(q1, rb), o(qm, rm * 1.05)];
  const mid = lerpV(q0, q1, 0.5);
  return `M${f(q0[0])},${f(q0[1])} L${f(a[0])},${f(a[1])} Q${f(2 * m[0] - (a[0] + b[0]) / 2)},${f(2 * m[1] - (a[1] + b[1]) / 2)} ${f(b[0])},${f(b[1])} L${f(q1[0])},${f(q1[1])} Q${f(mid[0])},${f(mid[1])} ${f(q0[0])},${f(q0[1])} Z`;
}

/** Front of a body segment, for a figure facing right (chest, biceps, quads side). */
const frontN = (p1: Vec, p2: Vec): Vec => { const n = unitNormal(p1, p2); return [-n[0], -n[1]]; };
const backN = (p1: Vec, p2: Vec): Vec => unitNormal(p1, p2);

/** A body segment drawn like the anatomy map: dark base with muscle regions separated by thin dark lines. */
function Part({ p1, p2, r1, r2, far, front, back, frontT = [0.1, 0.92], backT = [0.1, 0.92] }: {
  p1: Vec; p2: Vec; r1: number; r2: number; far?: boolean;
  front?: { level: Level } | null; back?: { level: Level } | null; frontT?: [number, number]; backT?: [number, number];
}) {
  return (
    <g>
      <path d={capsule(p1, p2, r1, r2)} fill={far ? C.farBase : C.base} stroke={C.line} strokeWidth={1.1} strokeLinejoin="round" />
      {front !== null && front !== undefined && <path d={belly(p1, p2, r1, r2, frontN(p1, p2), ...frontT)} fill={regionFill(front.level, far)} stroke={C.line} strokeWidth={0.9} strokeLinejoin="round" opacity={far && front.level ? 0.75 : 1} />}
      {back !== null && back !== undefined && <path d={belly(p1, p2, r1, r2, backN(p1, p2), ...backT)} fill={regionFill(back.level, far)} stroke={C.line} strokeWidth={0.9} strokeLinejoin="round" opacity={far && back.level ? 0.75 : 1} />}
    </g>
  );
}
function Cap({ at, r, level, far }: { at: Vec; r: number; level: Level; far?: boolean }) {
  return <circle cx={at[0]} cy={at[1]} r={r} fill={regionFill(level, far)} stroke={C.line} strokeWidth={0.9} opacity={far && level ? 0.75 : 1} />;
}

// ---------- side view ----------
function SideFigure({ pose, m, ghost }: { pose: SidePose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveSide(pose);
  const arm = (s: Vec, e: Vec, w: Vec, h: Vec, far: boolean) => (
    <g>
      <Part p1={s} p2={e} r1={6.4} r2={5} far={far} front={{ level: m('biceps') }} back={{ level: m('triceps') }} frontT={[0.18, 0.9]} backT={[0.18, 0.9]} />
      <Part p1={e} p2={w} r1={4.8} r2={3.4} far={far} front={{ level: m('forearms') }} back={{ level: m('forearms') }} frontT={[0.1, 0.78]} backT={[0.1, 0.78]} />
      <Part p1={w} p2={h} r1={3.2} r2={2.6} far={far} />
      <Cap at={s} r={7.6} level={m('shoulders')} far={far} />
    </g>
  );
  const leg = (h: Vec, k: Vec, a: Vec, t: Vec, far: boolean) => (
    <g>
      <Part p1={h} p2={k} r1={8.8} r2={6.2} far={far} front={{ level: m('quads') }} back={{ level: m('hamstrings') }} frontT={[0.12, 0.9]} backT={[0.14, 0.88]} />
      {m('adductors') && <path d={capsule(lerpV(h, k, 0.18), lerpV(h, k, 0.66), 2.6, 2)} fill={regionFill(m('adductors'), far)} stroke={C.line} strokeWidth={0.8} />}
      <Part p1={k} p2={a} r1={6.2} r2={3.8} far={far} front={{ level: undefined }} back={{ level: m('calves') }} frontT={[0.12, 0.85]} backT={[0.08, 0.66]} />
      <Part p1={a} p2={t} r1={3.6} r2={2.6} far={far} />
    </g>
  );
  const sh = j.shoulder, hp = j.hip;
  const torsoBack = backN(sh, hp), torsoFront = frontN(sh, hp);
  const absLine = (tt: number) => {
    const c = lerpV(sh, hp, tt), r = 12 + (10 - 12) * tt;
    return `M${f(c[0] + torsoFront[0] * r * 0.15)},${f(c[1] + torsoFront[1] * r * 0.15)} L${f(c[0] + torsoFront[0] * r * 0.8)},${f(c[1] + torsoFront[1] * r * 0.8)}`;
  };
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {leg(hp, j.knee2, j.ankle2, j.toe2, true)}
      {arm(sh, j.elbow2, j.wrist2, add2(j.wrist2, sub(j.hand, j.wrist)), true)}
      <path d={capsule(sh, j.head, 3.8, 3.8)} fill={C.base} stroke={C.line} strokeWidth={1.1} />
      <circle cx={j.head[0]} cy={j.head[1]} r={9} fill={C.base} stroke={C.line} strokeWidth={1.1} />
      <path d={capsule(sh, hp, 12, 10)} fill={C.base} stroke={C.line} strokeWidth={1.1} strokeLinejoin="round" />
      <path d={belly(sh, hp, 12, 10, torsoFront, 0.08, 0.42)} fill={regionFill(m('chest'))} stroke={C.line} strokeWidth={0.9} />
      <path d={belly(sh, hp, 12, 10, torsoFront, 0.47, 0.92)} fill={regionFill(m('abs'))} stroke={C.line} strokeWidth={0.9} />
      {[0.6, 0.72, 0.84].map((tt) => <path key={tt} d={absLine(tt)} stroke={C.line} strokeWidth={0.8} />)}
      <path d={belly(sh, hp, 12, 10, torsoBack, 0.06, 0.84)} fill={regionFill(m('back'))} stroke={C.line} strokeWidth={0.9} />
      <Cap at={[hp[0] + torsoBack[0] * 5, hp[1] + torsoBack[1] * 5]} r={8.2} level={m('glutes')} />
      {m('abductors') && <Cap at={hp} r={5.2} level={m('abductors')} />}
      {leg(hp, j.knee, j.ankle, j.toe, false)}
      {arm(sh, j.elbow, j.wrist, j.hand, false)}
    </g>
  );
}
const add2 = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];

// ---------- front view ----------
// The torso reuses the anatomy map's own front paths (Body.tsx), scaled onto the rig: same body as "Muscles this week".
const MAP_SCALE = 0.368; // map shoulder line (y≈64) to hip joint (y≈200) = the rig's torso length
const MAP_TORSO_GROUPS: MuscleId[] = ['back', 'chest', 'abs', 'abductors'];
const MAP_TORSO_HALF = 'M100,46 L109,47 C110,52 110,54 111,56 C115,61 122,63 130,64 C134,72 135,92 134,112 C132,124 130,140 128,156 C127,166 128,176 132,188 C134,196 134,204 130,210 L100,216 Z';

function FrontFigure({ pose, m, ghost }: { pose: FrontPose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveFront(pose);
  const [cx] = j.hipC, sy = j.shoulderC[1];
  const inward = (p1: Vec, p2: Vec): Vec => { const n = unitNormal(p1, p2); return (cx - p1[0]) * n[0] > 0 ? n : [-n[0], -n[1]]; };
  const outward = (p1: Vec, p2: Vec): Vec => { const n = inward(p1, p2); return [-n[0], -n[1]]; };
  const arm = (s: Vec, e: Vec, w: Vec) => (
    <g>
      <path d={capsule(s, e, 6.6, 5.2)} fill={C.base} stroke={C.line} strokeWidth={1.1} />
      <path d={belly(s, e, 6.6, 5.2, inward(s, e), 0.18, 0.9)} fill={regionFill(m('biceps'))} stroke={C.line} strokeWidth={0.9} />
      <path d={belly(s, e, 6.6, 5.2, outward(s, e), 0.18, 0.9)} fill={regionFill(m('triceps'))} stroke={C.line} strokeWidth={0.9} />
      <path d={capsule(e, w, 5, 3.4)} fill={C.base} stroke={C.line} strokeWidth={1.1} />
      <path d={belly(e, w, 5, 3.4, inward(e, w), 0.1, 0.8)} fill={regionFill(m('forearms'))} stroke={C.line} strokeWidth={0.9} />
      <path d={belly(e, w, 5, 3.4, outward(e, w), 0.1, 0.8)} fill={regionFill(m('forearms'))} stroke={C.line} strokeWidth={0.9} />
      <Cap at={s} r={7.8} level={m('shoulders')} />
    </g>
  );
  const leg = (h: Vec, k: Vec, a: Vec, footDx: number) => {
    const seated = pose.leg.seated;
    return (
      <g>
        <path d={capsule(h, k, 9.2, seated ? 8.4 : 6.4)} fill={C.base} stroke={C.line} strokeWidth={1.1} />
        <path d={belly(h, k, 9.2, seated ? 8.4 : 6.4, outward(h, k), 0.1, 0.9)} fill={regionFill(m('quads') ?? m('abductors'))} stroke={C.line} strokeWidth={0.9} />
        <path d={belly(h, k, 9.2, seated ? 8.4 : 6.4, inward(h, k), 0.1, 0.78)} fill={regionFill(m('adductors') ?? m('quads'))} stroke={C.line} strokeWidth={0.9} />
        <path d={capsule(k, a, 6.2, 3.8)} fill={C.base} stroke={C.line} strokeWidth={1.1} />
        <path d={belly(k, a, 6.2, 3.8, outward(k, a), 0.08, 0.64)} fill={regionFill(m('calves'))} stroke={C.line} strokeWidth={0.9} />
        <path d={belly(k, a, 6.2, 3.8, inward(k, a), 0.08, 0.64)} fill={regionFill(m('calves'))} stroke={C.line} strokeWidth={0.9} />
        <path d={capsule(a, [a[0] + footDx, a[1] + 2], 3.4, 2.6)} fill={C.base} stroke={C.line} strokeWidth={1.1} />
      </g>
    );
  };
  const half = (mirror: boolean) => (
    <g transform={mirror ? 'matrix(-1 0 0 1 200 0)' : undefined}>
      <path d={MAP_TORSO_HALF} fill={C.base} />
      {FRONT.filter((r) => MAP_TORSO_GROUPS.includes(r.group)).map((r, i) => (
        <path key={i} d={r.d} fill={regionFill(m(r.group))} stroke={C.line} strokeWidth={1.1 / MAP_SCALE} strokeLinejoin="round" />
      ))}
      {FRONT_LINES.slice(0, 3).map((d) => <path key={d} d={d} fill="none" stroke={C.line} strokeWidth={0.9 / MAP_SCALE} />)}
    </g>
  );
  // Map coordinates (centre x = 100, shoulder line y = 64) → rig coordinates.
  const mapToRig = `translate(${f(cx - 100 * MAP_SCALE)} ${f(sy - 64 * MAP_SCALE)}) scale(${MAP_SCALE})`;
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {leg(j.hL, j.kL, j.aL, -8)}
      {leg(j.hR, j.kR, j.aR, 8)}
      <g transform={mapToRig}>
        <path d={HEAD} fill={C.base} stroke={C.line} strokeWidth={1.1 / MAP_SCALE} />
        {half(false)}
        {half(true)}
      </g>
      {arm(j.sL, j.eL, j.wL)}
      {arm(j.sR, j.eR, j.wR)}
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
      return <g><circle cx={p[0]} cy={p[1]} r={r} fill={C.plate} stroke={C.rim} strokeWidth={1.8} /><circle cx={p[0]} cy={p[1]} r={r - 5} fill="none" stroke={C.padEdge} strokeWidth={1} /><circle cx={p[0]} cy={p[1]} r={2.6} fill={C.metal} /></g>;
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
      return <circle cx={p[0]} cy={p[1]} r={6} fill={C.pad} stroke={C.padEdge} strokeWidth={1.6} />;
    }
    case 'bar':
      return <g><line x1={e.at[0] - 16} y1={e.at[1]} x2={e.at[0] + 16} y2={e.at[1]} stroke={C.metal} strokeWidth={3} strokeLinecap="round" /><circle cx={e.at[0]} cy={e.at[1]} r={3.4} fill={C.rim} /></g>;
    case 'bench': case 'pad': {
      const legs = e.kind === 'bench' && e.legs ? [lerpV(e.from, e.to, 0.15), lerpV(e.from, e.to, 0.85)] : [];
      return (
        <g>
          {legs.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={p[0]} y2={FLOOR_Y} stroke={C.floor} strokeWidth={3} />)}
          <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke={C.padEdge} strokeWidth={10} strokeLinecap="round" />
          <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke={C.pad} strokeWidth={7.6} strokeLinecap="round" />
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
      return <rect x={e.at[0] - 8} y={e.at[1]} width={16} height={FLOOR_Y - e.at[1]} fill={C.pad} stroke={C.padEdge} />;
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
