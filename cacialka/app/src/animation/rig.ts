/**
 * 2D figure rig for the exercise animations (original artwork, no external assets).
 *
 * Side view: the figure faces right. Angles are absolute, in degrees, in SVG coordinates
 * (0 = pointing right, 90 = down, -90 = up). A limb is either driven by two angles
 * ({ a: upper segment, b: lower segment }) or by inverse kinematics towards a target
 * ({ to, bend }), which keeps hands on a bar or feet on the floor while the body moves.
 *
 * Front view: the figure faces the viewer; arms and legs are driven by abduction angles.
 */

export type Vec = [number, number];
export type Joint =
  | 'hip' | 'shoulder' | 'head' | 'chest' | 'elbow' | 'wrist' | 'hand' | 'knee' | 'ankle' | 'toe'
  | 'elbow2' | 'wrist2' | 'knee2' | 'ankle2' | 'toe2';
/** A fixed point, or a point relative to another joint. */
export type Target = Vec | { joint: Joint; dx?: number; dy?: number };
export type Limb = { a: number; b: number } | { to: Target; bend: 1 | -1 };

export interface SidePose {
  hip: Vec;
  torso: number; // hip → shoulder
  head?: number; // tilt relative to the torso
  arm: Limb;
  leg: Limb;
  foot?: number; // ankle → toe, default 0 (flat)
  hand?: number; // wrist → fingertips, default: along the forearm
  arm2?: Limb; // far-side limbs; default: same as the near side
  leg2?: Limb;
  foot2?: number;
}

export interface FrontPose {
  hip: Vec;
  arm: { abd: number; bend: number }; // abd 0 = hanging, 90 = out to the side; bend: elbow, + = forearm up
  leg: { abd: number; seated?: boolean };
}

export const L = { torso: 50, neck: 6, head: 9, ua: 27, fa: 24, hand: 7, th: 40, sh: 38, ft: 13 } as const;

const rad = (d: number) => (d * Math.PI) / 180;
export const dir = (deg: number): Vec => [Math.cos(rad(deg)), Math.sin(rad(deg))];
const add = (p: Vec, d: Vec, k = 1): Vec => [p[0] + d[0] * k, p[1] + d[1] * k];
const angleOf = (from: Vec, to: Vec) => (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;

/** Two-bone inverse kinematics: joint positions reaching from `a` towards `t`. */
export function ik(a: Vec, t: Vec, l1: number, l2: number, bend: number): [Vec, Vec] {
  const dx = t[0] - a[0], dy = t[1] - a[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const base = Math.atan2(dy, dx);
  const off = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const mid: Vec = [a[0] + l1 * Math.cos(base + bend * off), a[1] + l1 * Math.sin(base + bend * off)];
  const end: Vec = [a[0] + d * Math.cos(base), a[1] + d * Math.sin(base)];
  return [mid, end];
}

export type SideJoints = Record<Joint, Vec>;

function resolve(t: Target, j: Partial<SideJoints>): Vec {
  if (Array.isArray(t)) return t;
  const p = j[t.joint] ?? [0, 0];
  return [p[0] + (t.dx ?? 0), p[1] + (t.dy ?? 0)];
}

function limb(start: Vec, spec: Limb, l1: number, l2: number, j: Partial<SideJoints>): [Vec, Vec] {
  if ('a' in spec) {
    const mid = add(start, dir(spec.a), l1);
    return [mid, add(mid, dir(spec.b), l2)];
  }
  return ik(start, resolve(spec.to, j), l1, l2, spec.bend);
}

export function solveSide(p: SidePose): SideJoints {
  const j: Partial<SideJoints> = { hip: p.hip };
  j.shoulder = add(p.hip, dir(p.torso), L.torso);
  j.head = add(j.shoulder, dir(p.torso + (p.head ?? 0)), L.neck + L.head);
  j.chest = add(p.hip, dir(p.torso), L.torso * 0.72);
  // Legs first, so arm targets may reference knees or ankles.
  [j.knee, j.ankle] = limb(p.hip, p.leg, L.th, L.sh, j);
  j.toe = add(j.ankle, dir(p.foot ?? 0), L.ft);
  [j.knee2, j.ankle2] = limb(p.hip, p.leg2 ?? p.leg, L.th, L.sh, j);
  j.toe2 = add(j.ankle2, dir(p.foot2 ?? p.foot ?? 0), L.ft);
  [j.elbow, j.wrist] = limb(j.shoulder, p.arm, L.ua, L.fa, j);
  j.hand = add(j.wrist, dir(p.hand ?? angleOf(j.elbow, j.wrist)), L.hand);
  [j.elbow2, j.wrist2] = limb(j.shoulder, p.arm2 ?? p.arm, L.ua, L.fa, j);
  return j as SideJoints;
}

export interface FrontJoints {
  head: Vec; neck: Vec; shoulderC: Vec; hipC: Vec;
  sL: Vec; sR: Vec; eL: Vec; eR: Vec; wL: Vec; wR: Vec;
  hL: Vec; hR: Vec; kL: Vec; kR: Vec; aL: Vec; aR: Vec;
}

export function solveFront(p: FrontPose): FrontJoints {
  const [cx, hy] = p.hip;
  const sy = hy - L.torso;
  const mirror = (v: Vec): Vec => [2 * cx - v[0], v[1]];
  const sR: Vec = [cx + 17, sy + 3];
  const ua = 90 - p.arm.abd;
  const eR = add(sR, dir(ua), L.ua);
  const wR = add(eR, dir(ua - p.arm.bend), L.fa);
  const hR: Vec = [cx + 9, hy];
  const la = 90 - p.leg.abd;
  // Seated: thighs point at the viewer, so they look short; shins hang nearly straight down.
  const kR = add(hR, dir(la), p.leg.seated ? 15 : L.th);
  const aR = add(kR, dir(p.leg.seated ? 90 - p.leg.abd * 0.35 : la), L.sh);
  return {
    head: [cx, sy - L.neck - L.head], neck: [cx, sy], shoulderC: [cx, sy], hipC: [cx, hy],
    sR, sL: mirror(sR), eR, eL: mirror(eR), wR, wL: mirror(wR), hR, hL: mirror(hR), kR, kL: mirror(kR), aR, aL: mirror(aR),
  };
}

// Fields that hold angles; they rotate the short way round (e.g. -140° → 180° turns 40°, not 320°).
const ANGLE_KEYS = new Set(['torso', 'head', 'a', 'b', 'foot', 'foot2', 'hand']);
const lerpAngle = (a: number, b: number, t: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;

/** Interpolate two poses with the same shape (numbers, points and limb specs blend; joint names come from `a`). */
export function lerpPose<T>(a: T, b: T, t: number, key?: string): T {
  if (typeof a === 'number' && typeof b === 'number') return (key && ANGLE_KEYS.has(key) ? lerpAngle(a, b, t) : a + (b - a) * t) as T;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerpPose(v, b[i], t)) as T;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    // A limb can switch between angle-driven and IK only if both keyframes agree; otherwise snap at the midpoint.
    const ka = Object.keys(a).sort().join(), kb = Object.keys(b).sort().join();
    if (ka !== kb) return t < 0.5 ? a : b;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(a)) out[k] = lerpPose((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t, k);
    return out as T;
  }
  return a;
}

/** Smooth back-and-forth with short holds at both ends: 0 → 1 → 0 over one cycle. */
export function repPhase(p: number): number {
  const x = ((p % 1) + 1) % 1;
  const hold = 0.1;
  const half = (v: number) => (v <= hold ? 0 : v >= 0.5 - hold ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * (v - hold)) / (0.5 - 2 * hold)));
  return x < 0.5 ? half(x) : half(1 - x);
}
