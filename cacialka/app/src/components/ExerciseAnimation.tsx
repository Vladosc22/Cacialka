import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exercise, MuscleId } from '../db/types';
import { ANIMATIONS, type AnimSpec, type Equip } from '../animation/library';
import { lerpPose, repPhase, solveFront, solveSide, type FrontPose, type SidePose, type Vec } from '../animation/rig';
import { ANATOMY, FRONT, FRONT_LINES, HEAD } from './Body';

// Body colours come from the anatomy map (Body.tsx ANATOMY), so the map and the animations share one palette.
const C = {
  region: ANATOMY.region, far: '#303036', seam: ANATOMY.seam, red: ANATOMY.red,
  chair: '#2c2c30', gear: '#636366', floor: '#2e2e35',
};
export const ANIM_VIEWBOX = '-10 -40 230 204';
const FLOOR_Y = 160;
const SEAM = 1.2; // screen px; non-scaling so seams stay visible at thumbnail size

type Level = 'p' | 's' | undefined;

// ---------- geometry ----------
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const lerpV = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const unitNormal = (p1: Vec, p2: Vec): Vec => {
  const d = sub(p2, p1); const len = Math.hypot(d[0], d[1]) || 1;
  return [-d[1] / len, d[0] / len];
};
const f = (v: number) => v.toFixed(1);
const neg = (v: Vec): Vec => [-v[0], -v[1]];

/** Tapered capsule between two points. */
function capsule(p1: Vec, p2: Vec, r1: number, r2: number) {
  const n = unitNormal(p1, p2);
  const a: Vec = [p1[0] + n[0] * r1, p1[1] + n[1] * r1], b: Vec = [p2[0] + n[0] * r2, p2[1] + n[1] * r2];
  const c: Vec = [p2[0] - n[0] * r2, p2[1] - n[1] * r2], d: Vec = [p1[0] - n[0] * r1, p1[1] - n[1] * r1];
  return `M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])} A${r2},${r2} 0 0 0 ${f(c[0])},${f(c[1])} L${f(d[0])},${f(d[1])} A${r1},${r1} 0 0 0 ${f(a[0])},${f(a[1])} Z`;
}

/**
 * A muscle region on a segment p1→p2: from t0 to t1 along it, and from u0 to u1 across it,
 * where u = -1 is one edge and +1 the edge the `toward` normal points to. Edges are sampled so the shape follows the taper.
 */
function band(p1: Vec, p2: Vec, r1: number, r2: number, toward: Vec, t0: number, t1: number, u0: number, u1: number) {
  const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
  const rad = (t: number) => r1 + (r2 - r1) * Math.min(1, Math.max(0, t));
  const at = (t: number, u: number): Vec => {
    const c = lerpV(p1, p2, t), r = rad(t);
    return [c[0] + toward[0] * r * u, c[1] + toward[1] * r * u];
  };
  const ts = [t0, (t0 * 2 + t1) / 3, (t0 + t1 * 2) / 3, t1];
  const sideA = ts.map((t) => at(t, u1)), sideB = [...ts].reverse().map((t) => at(t, u0));
  // Rounded ends, like the anatomy map's soft muscle shapes: each end bulges out by about half the region's width.
  const bulge = (t: number) => (rad(t) * (u1 - u0) * 0.42) / len;
  const capEnd = at(t1 + bulge(t1), (u0 + u1) / 2), capStart = at(t0 - bulge(t0), (u0 + u1) / 2);
  const p = (v: Vec) => `${f(v[0])},${f(v[1])}`;
  return `M${sideA.map(p).join(' L')} Q${p(capEnd)} ${p(sideB[0])} L${sideB.slice(1).map(p).join(' L')} Q${p(capStart)} ${p(sideA[0])} Z`;
}

/** Front of a body segment for a figure facing right (chest, biceps, quads side). */
const frontN = (p1: Vec, p2: Vec): Vec => neg(unitNormal(p1, p2));

function Muscle({ d, level, far }: { d: string; level?: Level; far?: boolean }) {
  return (
    <g>
      <path d={d} fill={far ? C.far : C.region} stroke={C.seam} strokeWidth={SEAM} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {level && <path d={d} fill={C.red} fillOpacity={(level === 'p' ? 1 : ANATOMY.assistOpacity) * (far ? 0.8 : 1)} stroke={C.seam} strokeWidth={SEAM} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
    </g>
  );
}
/** Plain body part (joints, hands, feet, neck): fill only, with a seam where it overlaps other parts. */
function Plain({ d, far }: { d: string; far?: boolean }) {
  return <path d={d} fill={far ? C.far : C.region} stroke={C.seam} strokeWidth={SEAM} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />;
}

// ---------- side view ----------
function SideFigure({ pose, m, ghost }: { pose: SidePose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveSide(pose);
  const arm = (s: Vec, e: Vec, w: Vec, h: Vec, far: boolean) => {
    const F = frontN(s, e), Fa = frontN(e, w);
    return (
      <g>
        <Plain d={capsule(s, e, 6.4, 5)} far={far} />
        <Muscle d={band(s, e, 6.4, 5, F, 0.34, 0.92, 0.04, 0.9)} level={m('biceps')} far={far} />
        <Muscle d={band(s, e, 6.4, 5, F, 0.34, 0.92, -0.9, -0.04)} level={m('triceps')} far={far} />
        <Plain d={capsule(e, w, 4.8, 3.4)} far={far} />
        <Muscle d={band(e, w, 4.8, 3.4, Fa, 0.06, 0.8, 0.04, 0.9)} level={m('forearms')} far={far} />
        <Muscle d={band(e, w, 4.8, 3.4, Fa, 0.06, 0.8, -0.9, -0.04)} level={m('forearms')} far={far} />
        <Plain d={capsule(w, h, 3.2, 2.6)} far={far} />
        {/* Deltoid: rear, side and front heads capping the shoulder. */}
        <Muscle d={band(s, e, 7.6, 6, F, -0.2, 0.32, -1.05, -0.36)} level={m('shoulders')} far={far} />
        <Muscle d={band(s, e, 7.6, 6, F, -0.24, 0.36, -0.34, 0.34)} level={m('shoulders')} far={far} />
        <Muscle d={band(s, e, 7.6, 6, F, -0.2, 0.32, 0.36, 1.05)} level={m('shoulders')} far={far} />
      </g>
    );
  };
  const leg = (h: Vec, k: Vec, a: Vec, t: Vec, far: boolean) => {
    const F = frontN(h, k), Fs = frontN(k, a);
    return (
      <g>
        <Plain d={capsule(h, k, 8.8, 6.2)} far={far} />
        <Muscle d={band(h, k, 8.8, 6.2, F, 0.1, 0.9, -0.04, 0.9)} level={m('quads')} far={far} />
        <Muscle d={band(h, k, 8.8, 6.2, F, 0.16, 0.88, -0.9, -0.12)} level={m('hamstrings')} far={far} />
        {m('adductors') && <Muscle d={band(h, k, 8.8, 6.2, F, 0.2, 0.6, -0.34, -0.06)} level={m('adductors')} far={far} />}
        <Plain d={capsule(k, a, 6.2, 3.8)} far={far} />
        <Muscle d={band(k, a, 6.2, 3.8, Fs, 0.06, 0.62, -0.92, 0.02)} level={m('calves')} far={far} />
        <Muscle d={band(k, a, 6.2, 3.8, Fs, 0.12, 0.84, 0.12, 0.88)} far={far} /> {/* tibialis: not a tracked group */}
        <Plain d={capsule(a, t, 3.6, 2.6)} far={far} />
      </g>
    );
  };
  const sh = j.shoulder, hp = j.hip;
  const T = frontN(sh, hp); // torso front
  const tor = (t0: number, t1: number, u0: number, u1: number) => band(sh, hp, 12, 10, T, t0, t1, u0, u1);
  const absSeam = (tt: number) => {
    const c = lerpV(sh, hp, tt), r = 12 + (10 - 12) * tt;
    return `M${f(c[0] + T[0] * r * 0.5)},${f(c[1] + T[1] * r * 0.5)} L${f(c[0] + T[0] * r * 0.92)},${f(c[1] + T[1] * r * 0.92)}`;
  };
  const glute: Vec = [hp[0] - T[0] * 6, hp[1] - T[1] * 6];
  const headRot = (Math.atan2(sh[1] - j.head[1], sh[0] - j.head[0]) * 180) / Math.PI - 90;
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {leg(hp, j.knee2, j.ankle2, j.toe2, true)}
      {arm(sh, j.elbow2, j.wrist2, [j.wrist2[0] + j.hand[0] - j.wrist[0], j.wrist2[1] + j.hand[1] - j.wrist[1]], true)}
      <Plain d={capsule(sh, j.head, 4, 4)} />
      <ellipse cx={j.head[0]} cy={j.head[1]} rx={8} ry={9.6} transform={`rotate(${f(headRot)} ${f(j.head[0])} ${f(j.head[1])})`} fill={C.region} />
      <Plain d={capsule(sh, hp, 12, 10)} />
      <Muscle d={tor(-0.02, 0.2, -0.92, -0.12)} level={m('back')} /> {/* trapezius */}
      <Muscle d={tor(0.23, 0.68, -0.92, -0.16)} level={m('back')} /> {/* lats */}
      <Muscle d={tor(0.71, 0.92, -0.92, -0.22)} level={m('back')} /> {/* lower back */}
      <Muscle d={tor(0.06, 0.38, 0.04, 0.92)} level={m('chest')} /> {/* pectoral */}
      <Muscle d={tor(0.42, 0.92, -0.12, 0.44)} level={m('abs')} /> {/* obliques */}
      <Muscle d={tor(0.42, 0.94, 0.5, 0.92)} level={m('abs')} /> {/* abs edge */}
      {[0.56, 0.69, 0.82].map((tt) => <path key={tt} d={absSeam(tt)} stroke={C.seam} strokeWidth={SEAM} vectorEffect="non-scaling-stroke" />)}
      <Muscle d={`M${f(glute[0] - 8)},${f(glute[1])} a8,8.6 0 1,0 16,0 a8,8.6 0 1,0 -16,0 Z`} level={m('glutes')} />
      {m('abductors') && <Muscle d={`M${f(hp[0] - 4.6)},${f(hp[1])} a4.6,5 0 1,0 9.2,0 a4.6,5 0 1,0 -9.2,0 Z`} level={m('abductors')} />}
      {leg(hp, j.knee, j.ankle, j.toe, false)}
      {arm(sh, j.elbow, j.wrist, j.hand, false)}
    </g>
  );
}

// ---------- front view ----------
// The torso reuses the anatomy map's own front paths (Body.tsx), scaled onto the rig: same body as "Muscles this week".
const MAP_SCALE = 0.368; // map shoulder line (y≈64) to hip joint (y≈200) = the rig's torso length
const MAP_TORSO_GROUPS: MuscleId[] = ['back', 'chest', 'abs', 'abductors'];
const MAP_TORSO_HALF = 'M100,46 L109,47 C110,52 110,54 111,56 C115,61 122,63 130,64 C134,72 135,92 134,112 C132,124 130,140 128,156 C127,166 128,176 132,188 C134,196 134,204 130,210 L100,216 Z';

function FrontFigure({ pose, m, ghost }: { pose: FrontPose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveFront(pose);
  const [cx] = j.hipC, sy = j.shoulderC[1];
  // Across-limb direction pointing towards the body's midline.
  const inward = (p1: Vec, p2: Vec): Vec => { const n = unitNormal(p1, p2); return (cx - p1[0]) * n[0] > 0 ? n : neg(n); };
  const arm = (s: Vec, e: Vec, w: Vec) => {
    const I = inward(s, e), Ia = inward(e, w);
    return (
      <g>
        <Plain d={capsule(s, e, 6.6, 5.2)} />
        <Muscle d={band(s, e, 6.6, 5.2, I, 0.34, 0.9, 0.04, 0.9)} level={m('biceps')} />
        <Muscle d={band(s, e, 6.6, 5.2, I, 0.34, 0.9, -0.9, -0.04)} level={m('triceps')} />
        <Plain d={capsule(e, w, 5, 3.4)} />
        <Muscle d={band(e, w, 5, 3.4, Ia, 0.06, 0.8, 0.04, 0.9)} level={m('forearms')} />
        <Muscle d={band(e, w, 5, 3.4, Ia, 0.06, 0.8, -0.9, -0.04)} level={m('forearms')} />
        <Muscle d={band(s, e, 8, 6.4, I, -0.22, 0.34, -1.05, 1.05)} level={m('shoulders')} />
      </g>
    );
  };
  const leg = (h: Vec, k: Vec, a: Vec, footDx: number) => {
    const r2 = pose.leg.seated ? 8.4 : 6.4;
    const I = inward(h, k), Is = inward(k, a);
    return (
      <g>
        <Plain d={capsule(h, k, 9.2, r2)} />
        <Muscle d={band(h, k, 9.2, r2, I, 0.1, 0.9, -0.92, 0.3)} level={m('quads')} />
        <Muscle d={band(h, k, 9.2, r2, I, 0.1, 0.72, 0.36, 0.92)} level={m('adductors')} />
        <Plain d={capsule(k, a, 6.2, 3.8)} />
        <Muscle d={band(k, a, 6.2, 3.8, Is, 0.06, 0.62, -0.92, -0.06)} level={m('calves')} />
        <Muscle d={band(k, a, 6.2, 3.8, Is, 0.06, 0.62, 0.06, 0.92)} level={m('calves')} />
        <Plain d={capsule(a, [a[0] + footDx, a[1] + 2], 3.4, 2.6)} />
      </g>
    );
  };
  const half = (mirror: boolean) => (
    <g transform={mirror ? 'matrix(-1 0 0 1 200 0)' : undefined}>
      <path d={MAP_TORSO_HALF} fill={C.region} />
      {FRONT.filter((r) => MAP_TORSO_GROUPS.includes(r.group)).map((r, i) => <Muscle key={i} d={r.d} level={m(r.group)} />)}
      {FRONT_LINES.slice(0, 3).map((d) => <path key={d} d={d} fill="none" stroke={C.seam} strokeWidth={SEAM} vectorEffect="non-scaling-stroke" />)}
    </g>
  );
  // Map coordinates (centre x = 100, shoulder line y = 64) → rig coordinates.
  const mapToRig = `translate(${f(cx - 100 * MAP_SCALE)} ${f(sy - 64 * MAP_SCALE)}) scale(${MAP_SCALE})`;
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {leg(j.hL, j.kL, j.aL, -8)}
      {leg(j.hR, j.kR, j.aR, 8)}
      <g transform={mapToRig}>
        <path d={HEAD} fill={C.region} />
        {half(false)}
        {half(true)}
      </g>
      {arm(j.sL, j.eL, j.wL)}
      {arm(j.sR, j.eR, j.wR)}
    </g>
  );
}

// ---------- equipment (chair darker than the body, held gear mid grey, no outlines) ----------
function EquipView({ e, at }: { e: Equip; at: (name: string) => Vec }): ReactNode {
  const off = (p: Vec, dx = 0, dy = 0): Vec => [p[0] + dx, p[1] + dy];
  const ring = { fill: 'none', stroke: C.seam, strokeWidth: SEAM, vectorEffect: 'non-scaling-stroke' as const };
  switch (e.kind) {
    case 'barbell': case 'ezbar': {
      const p = off(at(e.at), e.dx, e.dy);
      const r = e.kind === 'barbell' ? 14 : 11;
      return <g><circle cx={p[0]} cy={p[1]} r={r} fill={C.gear} /><circle cx={p[0]} cy={p[1]} r={r - 5} {...ring} /><circle cx={p[0]} cy={p[1]} r={2.4} fill={C.seam} /></g>;
    }
    case 'dumbbell': {
      const p = off(at(e.at), e.dx, e.dy);
      return <g fill={C.gear}><rect x={p[0] - 7} y={p[1] - 1.8} width={14} height={3.6} rx={1.5} /><circle cx={p[0] - 6} cy={p[1]} r={5.5} /><circle cx={p[0] + 6} cy={p[1]} r={5.5} /><circle cx={p[0] - 6} cy={p[1]} r={2.6} {...ring} /><circle cx={p[0] + 6} cy={p[1]} r={2.6} {...ring} /></g>;
    }
    case 'handle': {
      const p = off(at(e.at), e.dx, e.dy);
      return <rect x={p[0] - 6} y={p[1] - 2} width={12} height={4} rx={2} fill={C.gear} />;
    }
    case 'vhandle': {
      const p = off(at(e.at), e.dx, e.dy);
      return <path d={`M${p[0] - 6},${p[1] + 2} L${p[0]},${p[1] - 6} L${p[0] + 6},${p[1] + 2} Z`} fill="none" stroke={C.gear} strokeWidth={2.4} strokeLinejoin="round" />;
    }
    case 'rope': {
      const p = off(at(e.at), e.dx, e.dy);
      return <path d={`M${p[0]},${p[1] - 4} L${p[0] - 4},${p[1] + 6} M${p[0]},${p[1] - 4} L${p[0] + 4},${p[1] + 6}`} stroke={C.gear} strokeWidth={2.4} strokeLinecap="round" />;
    }
    case 'cable': {
      const p = at(e.to);
      return <g><line x1={e.from[0]} y1={e.from[1]} x2={p[0]} y2={p[1]} stroke={C.gear} strokeWidth={1} vectorEffect="non-scaling-stroke" /><circle cx={e.from[0]} cy={e.from[1]} r={4} fill={C.gear} /></g>;
    }
    case 'lever': {
      const p = at(e.to);
      return <g><line x1={e.from[0]} y1={e.from[1]} x2={p[0]} y2={p[1]} stroke={C.gear} strokeWidth={4} strokeLinecap="round" /><circle cx={e.from[0]} cy={e.from[1]} r={4} fill={C.gear} /></g>;
    }
    case 'roller': {
      const p = off(at(e.at), e.dx, e.dy);
      return <circle cx={p[0]} cy={p[1]} r={6} fill={C.chair} />;
    }
    case 'bar':
      return <g><line x1={e.at[0] - 16} y1={e.at[1]} x2={e.at[0] + 16} y2={e.at[1]} stroke={C.gear} strokeWidth={3} strokeLinecap="round" /><circle cx={e.at[0]} cy={e.at[1]} r={3.4} fill={C.gear} /></g>;
    case 'bench': case 'pad': {
      const legs = e.kind === 'bench' && e.legs ? [lerpV(e.from, e.to, 0.15), lerpV(e.from, e.to, 0.85)] : [];
      return (
        <g>
          {legs.map((p, i) => <line key={i} x1={p[0]} y1={p[1]} x2={p[0]} y2={FLOOR_Y} stroke={C.chair} strokeWidth={3} />)}
          <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke={C.chair} strokeWidth={9} strokeLinecap="round" />
        </g>
      );
    }
    case 'platform': {
      const p = at(e.at), len = e.len ?? 30, a = (e.angle * Math.PI) / 180;
      const d: Vec = [Math.cos(a) * len / 2, Math.sin(a) * len / 2];
      return <line x1={p[0] - d[0]} y1={p[1] - d[1]} x2={p[0] + d[0]} y2={p[1] + d[1]} stroke={C.gear} strokeWidth={5} strokeLinecap="round" />;
    }
    case 'rail':
      return <line x1={e.from[0]} y1={e.from[1]} x2={e.to[0]} y2={e.to[1]} stroke={C.chair} strokeWidth={4} strokeLinecap="round" />;
    case 'stack':
      return <rect x={e.at[0] - 8} y={e.at[1]} width={16} height={FLOOR_Y - e.at[1]} fill={C.chair} />;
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
function fitViewBox(spec: AnimSpec, onlyFinish = false): string {
  const pts: Vec[] = [[0, FLOOR_Y + 4]];
  for (const t of onlyFinish ? [1] : [0, 0.25, 0.5, 0.75, 1]) {
    const j = spec.view === 'side' ? solveSide(lerpPose(spec.keys[0], spec.keys[1], t)) : solveFront(lerpPose(spec.keys[0], spec.keys[1], t));
    pts.push(...(Object.values(j) as Vec[]));
  }
  // Cable/lever anchors and rails may run out of frame; fitting them would shrink the figure.
  for (const e of spec.equip) {
    if (e.kind === 'cable' || e.kind === 'lever' || e.kind === 'rail') continue;
    for (const k of ['from', 'to', 'at'] as const) { const v = (e as Record<string, unknown>)[k]; if (Array.isArray(v)) pts.push(v as Vec); }
  }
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
export function ExerciseAnimation({ exercise, play = true, compact = false, className }: {
  exercise: Exercise; play?: boolean; className?: string;
  /** Thumbnails: finish pose only, framed tightly, so the body stays legible at ~40 px. */
  compact?: boolean;
}) {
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
  const viewBox = useMemo(() => (spec ? fitViewBox(spec, compact) : ANIM_VIEWBOX), [spec, compact]);
  if (!spec) return null;
  const levels = new Map<MuscleId, Level>([...exercise.secondary.map((id) => [id, 's'] as [MuscleId, Level]), [exercise.primary, 'p']]);
  const m = (id: MuscleId) => levels.get(id);
  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label={`${exercise.name}: ${animate ? 'animated demonstration' : 'movement diagram, start to finish'}`}>
      <line x1={-200} y1={FLOOR_Y + 0.5} x2={420} y2={FLOOR_Y + 0.5} stroke={C.floor} strokeWidth={1.5} />
      <Scene spec={spec} t={animate ? t : 1} m={m} ghostT={animate || compact ? undefined : 0} />
    </svg>
  );
}
