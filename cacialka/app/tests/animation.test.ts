import { describe, expect, it } from 'vitest';
import { ANIMATIONS } from '../src/animation/library';
import { ik, lerpPose, repPhase, solveFront, solveSide, type Vec } from '../src/animation/rig';
import { SEED_EXERCISES } from '../src/data/exercises';
import anim3d from '../src/animation/anim3d.json';

const inFrame = (p: Vec) => p[0] >= -10 && p[0] <= 220 && p[1] >= -40 && p[1] <= 164;

describe('exercise animations', () => {
  it('every built-in exercise has one, and every entry belongs to an exercise', () => {
    const ids = new Set(SEED_EXERCISES.map((e) => e.id));
    expect(SEED_EXERCISES.filter((e) => !ANIMATIONS[e.id]).map((e) => e.id)).toEqual([]);
    expect(Object.keys(ANIMATIONS).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('every pose stays inside the frame with finite coordinates', () => {
    for (const [id, spec] of Object.entries(ANIMATIONS)) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const joints = spec.view === 'side'
          ? Object.values(solveSide(lerpPose(spec.keys[0], spec.keys[1], t)))
          : Object.values(solveFront(lerpPose(spec.keys[0], spec.keys[1], t)));
        for (const p of joints) {
          expect(Number.isFinite(p[0]) && Number.isFinite(p[1]), `${id} at t=${t}`).toBe(true);
          expect(inFrame(p), `${id} at t=${t}: ${p}`).toBe(true);
        }
      }
    }
  });

  it('IK reaches a reachable target and keeps limb lengths', () => {
    const [mid, end] = ik([0, 0], [30, 20], 27, 24, 1);
    expect(end[0]).toBeCloseTo(30, 5);
    expect(end[1]).toBeCloseTo(20, 5);
    expect(Math.hypot(mid[0], mid[1])).toBeCloseTo(27, 5);
    expect(Math.hypot(end[0] - mid[0], end[1] - mid[1])).toBeCloseTo(24, 5);
  });

  it('planted feet stay planted through a squat', () => {
    const s = ANIMATIONS.squat;
    if (s.view !== 'side') throw new Error('squat should be side view');
    for (const t of [0, 0.5, 1]) {
      const a = solveSide(lerpPose(s.keys[0], s.keys[1], t)).ankle;
      expect(a[0]).toBeCloseTo(102, 3);
      expect(a[1]).toBeCloseTo(156, 3);
    }
  });

  it('every pre-rendered 3D loop names a built-in exercise and has its files', () => {
    const files = new Set(Object.keys(import.meta.glob('../public/anim3d/*.webp')).map((p) => p.replace('../public/anim3d/', '')));
    for (const id of Object.keys(anim3d.items)) {
      expect(SEED_EXERCISES.some((e) => e.id === id), id).toBe(true);
      expect(files.has(`${id}.webp`) && files.has(`${id}-poster.webp`), id).toBe(true);
    }
  });

  it('angles rotate the short way round', () => {
    const mid = lerpPose({ torso: -140, hip: [0, 0] as Vec }, { torso: 180, hip: [10, 0] as Vec }, 0.5);
    expect(mid.torso).toBeCloseTo(-160, 5); // not +20
    expect(mid.hip[0]).toBe(5); // coordinates still interpolate linearly
  });

  it('loops start → finish → start', () => {
    expect(repPhase(0)).toBe(0); // start
    expect(repPhase(0.5)).toBe(1); // finish, half-way through the cycle
    expect(repPhase(0.97)).toBe(0); // back to start
    expect(repPhase(0.25)).toBeGreaterThan(0);
    expect(repPhase(0.25)).toBeLessThan(1);
  });
});
