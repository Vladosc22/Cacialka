import { createContext, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import type { Exercise, MuscleId } from '../db/types';
import { ANIMATIONS, type AnimSpec, type Equip } from '../animation/library';
import { lerpPose, repPhase, solveFront, solveSide, type FrontPose, type SidePose, type Vec } from '../animation/rig';
import { ANATOMY, FRONT, FRONT_LINES, HEAD } from './Body';

// Body colours come from the anatomy map (Body.tsx ANATOMY), so the map and the animations share one palette.
const C = {
  base: ANATOMY.base, region: ANATOMY.region, farBase: '#232328', far: '#303036', seam: ANATOMY.seam, red: ANATOMY.red,
  chair: '#26262b', gear: '#636366', floor: '#2e2e35',
};
export const ANIM_VIEWBOX = '-10 -40 230 204';
const FLOOR_Y = 160;
const SEAM = 0.9; // hairline seams in drawing units, like the anatomy map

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


/** Front of a body segment for a figure facing right (chest, biceps, quads side). */
const frontN = (p1: Vec, p2: Vec): Vec => neg(unitNormal(p1, p2));

// ---------- anatomical profiles ----------
// Each segment's outline is a profile: distance from the bone line to the front (rf) and back (rb) skin,
// along the segment (t = 0 at the near joint, 1 at the far joint). Bumps are muscle bellies.
type Profile = { rf: (t: number) => number; rb: (t: number) => number };
const bump = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2));
const P: Record<'torso' | 'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot' | 'neck', Profile> = {
  // shoulder → hip; front = chest/belly, back = upper back, lower-back curve
  torso: {
    rf: (t) => 10.6 + 2.3 * bump(t, 0.22, 0.2) - 1.1 * bump(t, 0.64, 0.2) + 0.6 * bump(t, 0.95, 0.12),
    rb: (t) => 11 + 2 * bump(t, 0.24, 0.24) - 2 * bump(t, 0.76, 0.14) + 1 * bump(t, 1, 0.1),
  },
  // shoulder → elbow; deltoid cap at the top, biceps (front) and triceps (back) bellies
  upperArm: {
    rf: (t) => 4.4 - 0.9 * t + 1.6 * bump(t, 0.06, 0.16) + 1.5 * bump(t, 0.58, 0.2),
    rb: (t) => 4.6 - 1.1 * t + 1.8 * bump(t, 0.06, 0.16) + 1.4 * bump(t, 0.4, 0.24),
  },
  forearm: { rf: (t) => 3.7 - 1.7 * t + 1.1 * bump(t, 0.22, 0.2), rb: (t) => 3.5 - 1.5 * t + 0.9 * bump(t, 0.2, 0.2) },
  hand: { rf: () => 2.6, rb: () => 2.4 },
  // hip → knee; quads (front) and hamstrings (back), narrowing into the knee
  thigh: {
    rf: (t) => 6.6 - 2.4 * t + 1.9 * bump(t, 0.4, 0.26),
    rb: (t) => 7 - 3 * t + 1.7 * bump(t, 0.3, 0.24),
  },
  // knee → ankle; shin bone at the front, calf belly at the back
  shin: {
    rf: (t) => 4.4 - 2 * t + 0.6 * bump(t, 0.18, 0.2),
    rb: (t) => 3.9 - 2 * t + 2.7 * bump(t, 0.27, 0.2),
  },
  foot: { rf: (t) => 3 - 0.8 * t, rb: (t) => 3.2 - 1 * t },
  neck: { rf: () => 4.4, rb: () => 4.6 },
};

/** Point at fraction t along p1→p2, offset u across it: u > 0 towards `toward` (scaled by rf), u < 0 away (by rb). */
function onBody(p1: Vec, p2: Vec, pr: Profile, toward: Vec, t: number, u: number): Vec {
  const c = lerpV(p1, p2, t), r = u >= 0 ? pr.rf(Math.min(1, Math.max(0, t))) : pr.rb(Math.min(1, Math.max(0, t)));
  return [c[0] + toward[0] * r * u, c[1] + toward[1] * r * u];
}

/** Smooth closed path through points (Catmull-Rom → cubic Bézier). */
function smoothClosed(pts: Vec[]) {
  const n = pts.length, p = (v: Vec) => `${f(v[0])},${f(v[1])}`;
  let d = `M${p(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: Vec = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Vec = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${p(c1)} ${p(c2)} ${p(p2)}`;
  }
  return `${d} Z`;
}

/** Anatomical outline of a segment: front edge, rounded far end, back edge, rounded near end. */
function contour(p1: Vec, p2: Vec, pr: Profile, toward: Vec) {
  const N = 9, ts = Array.from({ length: N }, (_, i) => i / (N - 1));
  const front = ts.map((t) => onBody(p1, p2, pr, toward, t, 1));
  const back = [...ts].reverse().map((t) => onBody(p1, p2, pr, toward, t, -1));
  const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1;
  const endCap = onBody(p1, p2, pr, toward, 1 + ((pr.rf(1) + pr.rb(1)) / 2) * 0.8 / len, (pr.rf(1) - pr.rb(1)) / (pr.rf(1) + pr.rb(1)));
  const startCap = onBody(p1, p2, pr, toward, -((pr.rf(0) + pr.rb(0)) / 2) * 0.8 / len, (pr.rf(0) - pr.rb(0)) / (pr.rf(0) + pr.rb(0)));
  return smoothClosed([...front, endCap, ...back, startCap]);
}

/** A muscle following the segment's profile: pointed ends, full belly (t0..t1 along, u0..u1 across). */
function muscleShape(p1: Vec, p2: Vec, pr: Profile, toward: Vec, t0: number, t1: number, u0: number, u1: number) {
  const N = 6, ts = Array.from({ length: N }, (_, i) => t0 + ((t1 - t0) * i) / (N - 1));
  // Fullness is greatest mid-muscle and tapers to the tendons.
  const w = (i: number) => Math.sin((Math.PI * i) / (N - 1)) ** 0.7;
  const uc = (u0 + u1) / 2;
  const sideA = ts.map((t, i) => onBody(p1, p2, pr, toward, t, uc + (u1 - uc) * w(i)));
  const sideB = [...ts].reverse().map((t, i) => onBody(p1, p2, pr, toward, t, uc + (u0 - uc) * w(N - 1 - i)));
  return smoothClosed([...sideA.slice(0, -1), ...sideB.slice(0, -1)]);
}

// ---------- paint (gradients are per <svg>, ids from useId) ----------
interface Paint { muscle: string; muscleFar: string; red: string; skin: string; skinFar: string; head: string; shadow: string }
const PaintCtx = createContext<Paint | null>(null);

function PaintDefs({ ids }: { ids: Paint }) {
  // Dome lighting from the upper left: light centre, darker rim, so each muscle reads as a rounded volume.
  const dome = (id: string, stops: [number, string][]) => (
    <radialGradient id={id} cx="42%" cy="36%" r="72%" fx="38%" fy="30%">
      {stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
    </radialGradient>
  );
  return (
    <defs>
      {dome(ids.muscle, [[0, '#55555f'], [0.55, '#3c3c44'], [1, '#24242a']])}
      {dome(ids.muscleFar, [[0, '#3f3f47'], [0.6, '#2e2e35'], [1, '#1e1e23']])}
      {dome(ids.red, [[0, '#ff8a7e'], [0.5, '#ff453a'], [1, '#a81f17']])}
      {dome(ids.skin, [[0, '#3a3a42'], [0.6, '#2b2b31'], [1, '#1c1c21']])}
      {dome(ids.skinFar, [[0, '#2e2e35'], [1, '#18181c']])}
      {dome(ids.head, [[0, '#4a4a53'], [0.6, '#33333a'], [1, '#202025']])}
      <filter id={ids.shadow} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
    </defs>
  );
}

function Muscle({ d, level, far }: { d: string; level?: Level; far?: boolean }) {
  const g = useContext(PaintCtx)!;
  return (
    <g>
      <path d={d} fill={`url(#${far ? g.muscleFar : g.muscle})`} stroke={C.seam} strokeWidth={SEAM} strokeLinejoin="round" />
      {level && <path d={d} fill={`url(#${g.red})`} fillOpacity={(level === 'p' ? 1 : ANATOMY.assistOpacity + 0.1) * (far ? 0.8 : 1)} stroke={C.seam} strokeWidth={SEAM} strokeLinejoin="round" />}
    </g>
  );
}
/** Skin between muscles (joints, hands, feet): shaded, no outline, so the body reads as one form. */
function Skin({ d, far }: { d: string; far?: boolean }) {
  const g = useContext(PaintCtx)!;
  return <path d={d} fill={`url(#${far ? g.skinFar : g.skin})`} />;
}
/** Soft contact shadow cast by a near limb onto the body behind it. */
function Shadow({ d }: { d: string }) {
  const g = useContext(PaintCtx)!;
  return <path d={d} fill="#000" opacity={0.45} filter={`url(#${g.shadow})`} transform="translate(1.2 1.8)" />;
}

// ---------- side view ----------
function SideFigure({ pose, m, ghost }: { pose: SidePose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveSide(pose);
  const g = useContext(PaintCtx)!;
  const arm = (s: Vec, e: Vec, w: Vec, h: Vec, far: boolean) => {
    const F = frontN(s, e), Fa = frontN(e, w);
    const outline = [contour(s, e, P.upperArm, F), contour(e, w, P.forearm, Fa), contour(w, h, P.hand, frontN(w, h))];
    return {
      outline,
      body: (
        <g>
          {outline.map((d, i) => <Skin key={i} d={d} far={far} />)}
          <Muscle d={muscleShape(s, e, P.upperArm, F, 0.26, 0.94, -0.08, 0.96)} level={m('biceps')} far={far} />
          <Muscle d={muscleShape(s, e, P.upperArm, F, 0.22, 0.92, -0.96, -0.14)} level={m('triceps')} far={far} />
          <Muscle d={muscleShape(e, w, P.forearm, Fa, 0.02, 0.84, -0.94, 0.94)} level={m('forearms')} far={far} />
          <Muscle d={muscleShape(s, e, P.upperArm, F, -0.16, 0.42, -1.02, 1.02)} level={m('shoulders')} far={far} />
        </g>
      ),
    };
  };
  const leg = (h: Vec, k: Vec, a: Vec, t: Vec, far: boolean) => {
    const F = frontN(h, k), Fs = frontN(k, a);
    const outline = [contour(h, k, P.thigh, F), contour(k, a, P.shin, Fs), contour(a, t, P.foot, frontN(a, t))];
    return {
      outline,
      body: (
        <g>
          {outline.map((d, i) => <Skin key={i} d={d} far={far} />)}
          <Muscle d={muscleShape(h, k, P.thigh, F, 0.04, 0.94, -0.26, 0.98)} level={m('quads')} far={far} />
          <Muscle d={muscleShape(h, k, P.thigh, F, 0.08, 0.9, -0.98, -0.32)} level={m('hamstrings')} far={far} />
          {/* Glute wraps from the lower back over the top of the thigh, so it moves with the hip. */}
          <Muscle d={muscleShape(h, k, P.thigh, F, -0.3, 0.3, -1.12, -0.08)} level={m('glutes')} far={far} />
          {m('adductors') && <Muscle d={muscleShape(h, k, P.thigh, F, 0.16, 0.62, -0.42, -0.04)} level={m('adductors')} far={far} />}
          <Muscle d={muscleShape(k, a, P.shin, Fs, 0.04, 0.7, -1, 0.24)} level={m('calves')} far={far} />
          <Muscle d={muscleShape(k, a, P.shin, Fs, 0.08, 0.86, 0.3, 0.94)} far={far} />
        </g>
      ),
    };
  };
  const sh = j.shoulder, hp = j.hip;
  const T = frontN(sh, hp); // torso front
  const tor = (t0: number, t1: number, u0: number, u1: number) => muscleShape(sh, hp, P.torso, T, t0, t1, u0, u1);
  const absSeam = (tt: number) => {
    const a = onBody(sh, hp, P.torso, T, tt, 0.62), b = onBody(sh, hp, P.torso, T, tt, 0.92);
    return `M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])}`;
  };
  const headRot = (Math.atan2(sh[1] - j.head[1], sh[0] - j.head[0]) * 180) / Math.PI - 90;
  const farLeg = leg(hp, j.knee2, j.ankle2, j.toe2, true);
  const farArm = arm(sh, j.elbow2, j.wrist2, [j.wrist2[0] + j.hand[0] - j.wrist[0], j.wrist2[1] + j.hand[1] - j.wrist[1]], true);
  const nearLeg = leg(hp, j.knee, j.ankle, j.toe, false);
  const nearArm = arm(sh, j.elbow, j.wrist, j.hand, false);
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {farLeg.body}
      {farArm.body}
      <Skin d={contour(sh, j.head, P.neck, frontN(sh, j.head))} />
      <ellipse cx={j.head[0]} cy={j.head[1]} rx={8.4} ry={10} transform={`rotate(${f(headRot)} ${f(j.head[0])} ${f(j.head[1])})`} fill={`url(#${g.head})`} />
      <Skin d={contour(sh, hp, P.torso, T)} />
      <Muscle d={tor(-0.06, 0.26, -0.96, -0.16)} level={m('back')} /> {/* trapezius */}
      <Muscle d={tor(0.18, 0.84, -0.99, -0.18)} level={m('back')} /> {/* lats */}
      <Muscle d={tor(0.03, 0.46, -0.14, 0.99)} level={m('chest')} /> {/* pectoral */}
      <Muscle d={tor(0.44, 0.96, -0.14, 0.52)} level={m('abs')} /> {/* obliques */}
      <Muscle d={tor(0.42, 0.98, 0.56, 0.99)} level={m('abs')} /> {/* abs */}
      {[0.58, 0.7, 0.82].map((tt) => <path key={tt} d={absSeam(tt)} stroke={C.seam} strokeWidth={SEAM} />)}
      {m('abductors') && <Muscle d={`M${f(hp[0] - 4.6)},${f(hp[1])} a4.6,5 0 1,0 9.2,0 a4.6,5 0 1,0 -9.2,0 Z`} level={m('abductors')} />}
      {!ghost && nearLeg.outline.slice(0, 2).map((d, i) => <Shadow key={`sl${i}`} d={d} />)}
      {nearLeg.body}
      {!ghost && nearArm.outline.slice(0, 2).map((d, i) => <Shadow key={`sa${i}`} d={d} />)}
      {nearArm.body}
    </g>
  );
}

// ---------- front view ----------
// The torso and head reuse the anatomy map's own front paths (Body.tsx), scaled onto the rig: same body as "Muscles this week".
const MAP_SCALE = 0.368; // map shoulder line (y≈64) to hip joint (y≈200) = the rig's torso length
const MAP_TORSO_GROUPS: MuscleId[] = ['back', 'chest', 'abs', 'abductors'];
const MAP_TORSO_HALF = 'M100,46 L109,47 C110,52 110,54 111,56 C115,61 122,63 130,64 C134,72 135,92 134,112 C132,124 130,140 128,156 C127,166 128,176 132,188 C134,196 134,204 130,210 L100,216 Z';

function FrontFigure({ pose, m, ghost }: { pose: FrontPose; m: (id: MuscleId) => Level; ghost?: boolean }) {
  const j = solveFront(pose);
  const g = useContext(PaintCtx)!;
  const [cx] = j.hipC, sy = j.shoulderC[1];
  // Across-limb direction pointing towards the body's midline; front-view limbs are symmetric, so use the larger side.
  const inward = (p1: Vec, p2: Vec): Vec => { const n = unitNormal(p1, p2); return (cx - p1[0]) * n[0] > 0 ? n : neg(n); };
  const sym = (pr: Profile): Profile => ({ rf: (t) => Math.max(pr.rf(t), pr.rb(t)), rb: (t) => Math.max(pr.rf(t), pr.rb(t)) });
  const arm = (s: Vec, e: Vec, w: Vec) => {
    const I = inward(s, e), Ia = inward(e, w), ua = sym(P.upperArm), fa = sym(P.forearm);
    return (
      <g>
        <Shadow d={contour(s, e, ua, I)} />
        <Skin d={contour(s, e, ua, I)} /><Skin d={contour(e, w, fa, Ia)} />
        <Muscle d={muscleShape(s, e, ua, I, 0.26, 0.95, -0.5, 0.98)} level={m('biceps')} />
        <Muscle d={muscleShape(s, e, ua, I, 0.28, 0.92, -0.99, -0.54)} level={m('triceps')} />
        <Muscle d={muscleShape(e, w, fa, Ia, 0.02, 0.86, -0.96, 0.96)} level={m('forearms')} />
        <Muscle d={muscleShape(s, e, ua, I, -0.18, 0.42, -1.02, 1.02)} level={m('shoulders')} />
      </g>
    );
  };
  const leg = (h: Vec, k: Vec, a: Vec, footDx: number) => {
    const I = inward(h, k), Is = inward(k, a), th = sym(P.thigh), shn = sym(P.shin);
    return (
      <g>
        <Skin d={contour(h, k, th, I)} /><Skin d={contour(k, a, shn, Is)} /><Skin d={contour(a, [a[0] + footDx, a[1] + 2], P.foot, inward(a, [a[0] + footDx, a[1] + 2]))} />
        <Muscle d={muscleShape(h, k, th, I, 0.04, 0.92, -0.99, 0.34)} level={m('quads')} />
        <Muscle d={muscleShape(h, k, th, I, 0.06, 0.72, 0.38, 0.99)} level={m('adductors')} />
        <Muscle d={muscleShape(h, k, th, I, 0.58, 0.95, 0.1, 0.7)} level={m('quads')} /> {/* vastus medialis */}
        <Muscle d={muscleShape(k, a, shn, Is, 0.05, 0.68, -0.99, -0.04)} level={m('calves')} />
        <Muscle d={muscleShape(k, a, shn, Is, 0.05, 0.62, 0.04, 0.99)} level={m('calves')} />
      </g>
    );
  };
  const half = (mirror: boolean) => (
    <g transform={mirror ? 'matrix(-1 0 0 1 200 0)' : undefined}>
      <path d={MAP_TORSO_HALF} fill={`url(#${g.skin})`} />
      {FRONT.filter((r) => MAP_TORSO_GROUPS.includes(r.group)).map((r, i) => (
        <g key={i}>
          <path d={r.d} fill={`url(#${g.muscle})`} stroke={C.seam} strokeWidth={1.1} strokeLinejoin="round" />
          {m(r.group) && <path d={r.d} fill={`url(#${g.red})`} fillOpacity={m(r.group) === 'p' ? 1 : ANATOMY.assistOpacity + 0.1} stroke={C.seam} strokeWidth={1.1} strokeLinejoin="round" />}
        </g>
      ))}
      {FRONT_LINES.slice(0, 3).map((d) => <path key={d} d={d} fill="none" stroke={C.seam} strokeWidth={0.9} />)}
    </g>
  );
  // Map coordinates (centre x = 100, shoulder line y = 64) → rig coordinates.
  const mapToRig = `translate(${f(cx - 100 * MAP_SCALE)} ${f(sy - 64 * MAP_SCALE)}) scale(${MAP_SCALE})`;
  return (
    <g opacity={ghost ? 0.28 : 1}>
      {leg(j.hL, j.kL, j.aL, -8)}
      {leg(j.hR, j.kR, j.aR, 8)}
      <g transform={mapToRig}>
        <path d={HEAD} fill={`url(#${g.head})`} />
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
  const pts: Vec[] = [];
  for (const t of onlyFinish ? [1] : [0, 0.25, 0.5, 0.75, 1]) {
    const j = spec.view === 'side' ? solveSide(lerpPose(spec.keys[0], spec.keys[1], t)) : solveFront(lerpPose(spec.keys[0], spec.keys[1], t));
    pts.push(...(Object.values(j) as Vec[]));
  }
  // Cable/lever anchors and rails may run out of frame; fitting them would shrink the figure.
  for (const e of spec.equip) {
    if (e.kind === 'cable' || e.kind === 'lever' || e.kind === 'rail') continue;
    for (const k of ['from', 'to', 'at'] as const) { const v = (e as Record<string, unknown>)[k]; if (Array.isArray(v)) pts.push(v as Vec); }
  }
  // Keep the floor in view, directly under the figure.
  pts.push([(Math.min(...pts.map((q) => q[0])) + Math.max(...pts.map((q) => q[0]))) / 2, FLOOR_Y + 4]);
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
  const uid = useId().replace(/:/g, '');
  const paint = useMemo<Paint>(() => ({
    muscle: `${uid}m`, muscleFar: `${uid}mf`, red: `${uid}r`, skin: `${uid}s`, skinFar: `${uid}sf`, head: `${uid}h`, shadow: `${uid}sh`,
  }), [uid]);
  if (!spec) return null;
  const levels = new Map<MuscleId, Level>([...exercise.secondary.map((id) => [id, 's'] as [MuscleId, Level]), [exercise.primary, 'p']]);
  const m = (id: MuscleId) => levels.get(id);
  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label={`${exercise.name}: ${animate ? 'animated demonstration' : 'movement diagram, start to finish'}`}>
      <PaintDefs ids={paint} />
      <line x1={-200} y1={FLOOR_Y + 0.5} x2={420} y2={FLOOR_Y + 0.5} stroke={C.floor} strokeWidth={1.5} />
      <PaintCtx.Provider value={paint}>
        <Scene spec={spec} t={animate ? t : 1} m={m} ghostT={animate || compact ? undefined : 0} />
      </PaintCtx.Provider>
    </svg>
  );
}
