import type { FrontPose, Limb, SidePose, Target, Vec } from './rig';

/**
 * Original exercise animations: one entry per exercise id.
 * Each entry is two keyframes (start → finish) plus simple equipment; the renderer loops start → finish → start.
 * Coordinates use the viewBox in ExerciseAnimation (x 0–220, floor at y = 160, figure facing right).
 * To add an exercise: add an entry here; no other code changes are needed.
 */

/** Joint names of either rig (side: 'wrist', 'knee', …; front: 'wL', 'wR', 'kL', …). */
export type JointRef = string;

export type Equip =
  | { kind: 'barbell' | 'ezbar' | 'dumbbell' | 'handle' | 'vhandle' | 'rope'; at: JointRef; dx?: number; dy?: number }
  | { kind: 'cable'; from: Vec; to: JointRef }
  | { kind: 'lever'; from: Vec; to: JointRef }
  | { kind: 'roller'; at: JointRef; dx?: number; dy?: number }
  | { kind: 'bar'; at: Vec }
  | { kind: 'bench'; from: Vec; to: Vec; legs?: boolean }
  | { kind: 'pad'; from: Vec; to: Vec }
  | { kind: 'platform'; at: JointRef; angle: number; len?: number }
  | { kind: 'rail'; from: Vec; to: Vec }
  | { kind: 'stack'; at: Vec };

export type AnimSpec =
  | { view: 'side'; keys: [SidePose, SidePose]; equip: Equip[]; seconds?: number }
  | { view: 'front'; keys: [FrontPose, FrontPose]; equip: Equip[]; seconds?: number };

// ---------- helpers ----------
const ang = (a: number, b: number): Limb => ({ a, b });
const to = (t: Target, bend: 1 | -1): Limb => ({ to: t, bend });
const FOOT: Vec = [102, 156]; // standing foot position
const standLeg = to(FOOT, -1);
const seatedLeg = ang(0, 93);
const hang = ang(91, 90);
const side = (keys: [SidePose, SidePose], equip: Equip[], seconds?: number): AnimSpec => ({ view: 'side', keys, equip, seconds });
const front = (keys: [FrontPose, FrontPose], equip: Equip[], seconds?: number): AnimSpec => ({ view: 'front', keys, equip, seconds });
const bothWrists = (kind: 'dumbbell' | 'handle'): Equip[] => [{ kind, at: 'wL' }, { kind, at: 'wR' }];
const seat = (x: number, y: number, back = true): Equip[] => [
  { kind: 'bench', from: [x - 22, y + 10], to: [x + 22, y + 10], legs: true },
  ...(back ? [{ kind: 'pad', from: [x - 16, y + 4], to: [x - 22, y - 50] } as Equip] : []),
];

// ---------- standing / seated presets ----------
const STAND = (arm: Limb, torso = -90, hipY = 82): SidePose => ({ hip: [100, hipY], torso, arm, leg: standLeg });
const SEATED = (arm: Limb, torso = -94): SidePose => ({ hip: [86, 118], torso, arm, leg: seatedLeg });

export const ANIMATIONS: Record<string, AnimSpec> = {
  // ===== Chest =====
  'bench-press': side([
    { hip: [126, 110], torso: 180, arm: to([80, 60], 1), leg: to([152, 156], -1) },
    { hip: [126, 110], torso: 180, arm: to([86, 97], 1), leg: to([152, 156], -1) },
  ], [{ kind: 'bench', from: [58, 121], to: [138, 121], legs: true }, { kind: 'barbell', at: 'wrist' }]),
  'db-bench-press': side([
    { hip: [126, 110], torso: 180, arm: to([78, 60], 1), leg: to([152, 156], -1) },
    { hip: [126, 110], torso: 180, arm: to([84, 99], 1), leg: to([152, 156], -1) },
  ], [{ kind: 'bench', from: [58, 121], to: [138, 121], legs: true }, { kind: 'dumbbell', at: 'wrist' }]),
  'incline-bench-press': side([
    { hip: [106, 120], torso: -150, arm: to([66, 42], 1), leg: to([146, 156], -1) },
    { hip: [106, 120], torso: -150, arm: to([74, 86], 1), leg: to([146, 156], -1) },
  ], [{ kind: 'bench', from: [96, 132], to: [52, 106], legs: true }, { kind: 'bench', from: [96, 132], to: [126, 132] }, { kind: 'barbell', at: 'wrist' }]),
  'incline-db-press': side([
    { hip: [106, 120], torso: -150, arm: to([64, 44], 1), leg: to([146, 156], -1) },
    { hip: [106, 120], torso: -150, arm: to([72, 88], 1), leg: to([146, 156], -1) },
  ], [{ kind: 'bench', from: [96, 132], to: [52, 106], legs: true }, { kind: 'bench', from: [96, 132], to: [126, 132] }, { kind: 'dumbbell', at: 'wrist' }]),
  'chest-press-machine': side([
    SEATED(ang(168, -2), -96),
    SEATED(ang(2, 0), -96),
  ], [...seat(86, 118), { kind: 'lever', from: [92, 2], to: 'wrist' }, { kind: 'handle', at: 'wrist' }]),
  'cable-fly': front([
    { hip: [110, 82], arm: { abd: 72, bend: 12 }, leg: { abd: 8 } },
    { hip: [110, 82], arm: { abd: -14, bend: 8 }, leg: { abd: 8 } },
  ], [{ kind: 'cable', from: [6, -24], to: 'wL' }, { kind: 'cable', from: [214, -24], to: 'wR' }, ...bothWrists('handle')]),
  'pec-deck': front([
    { hip: [110, 106], arm: { abd: 88, bend: 88 }, leg: { abd: 16, seated: true } },
    { hip: [110, 106], arm: { abd: 38, bend: 70 }, leg: { abd: 16, seated: true } },
  ], [{ kind: 'pad', from: [96, 116], to: [124, 116] }, { kind: 'roller', at: 'eL' }, { kind: 'roller', at: 'eR' }]),
  dips: side([
    { hip: [96, 78], torso: -82, arm: to([104, 74], -1), leg: ang(110, 166) },
    { hip: [92, 100], torso: -68, arm: to([104, 74], -1), leg: ang(112, 168) },
  ], [{ kind: 'bar', at: [104, 76] }]),
  'push-up': side([
    { hip: [108, 126], torso: -14, arm: to([157, 156], 1), leg: ang(166, 166), foot: 100 },
    { hip: [110, 140], torso: -4, arm: to([157, 156], 1), leg: ang(176, 176), foot: 100 },
  ], []),

  // ===== Back =====
  'pull-up': side([
    // Dead hang (arms just reach the bar) → chin over the bar.
    { hip: [102, 78], torso: -92, arm: to([104, -22], 1), leg: ang(96, 125) },
    { hip: [100, 42], torso: -96, arm: to([104, -22], 1), leg: ang(100, 125) },
  ], [{ kind: 'bar', at: [104, -24] }]),
  'lat-pulldown': side([
    { hip: [88, 114], torso: -100, arm: to([108, -6], 1), leg: ang(-2, 95) },
    { hip: [88, 114], torso: -104, arm: to([96, 60], 1), leg: ang(-2, 95) },
  ], [...seat(88, 114, false), { kind: 'roller', at: 'knee', dy: -9 }, { kind: 'cable', from: [104, -34], to: 'wrist' }, { kind: 'handle', at: 'wrist' }]),
  'lat-pulldown-close': side([
    { hip: [88, 114], torso: -100, arm: to([104, -4], 1), leg: ang(-2, 95) },
    { hip: [88, 114], torso: -106, arm: to([98, 62], 1), leg: ang(-2, 95) },
  ], [...seat(88, 114, false), { kind: 'roller', at: 'knee', dy: -9 }, { kind: 'cable', from: [104, -34], to: 'wrist' }, { kind: 'vhandle', at: 'wrist' }]),
  'barbell-row': side([
    { hip: [84, 92], torso: -28, arm: hang, leg: standLeg },
    { hip: [84, 92], torso: -28, arm: ang(172, 82), leg: standLeg },
  ], [{ kind: 'barbell', at: 'wrist' }]),
  'chest-supported-row': side([
    { hip: [80, 100], torso: -35, arm: ang(92, 90), leg: to([66, 156], -1) },
    { hip: [80, 100], torso: -35, arm: ang(168, 96), leg: to([66, 156], -1) },
  ], [{ kind: 'bench', from: [86, 112], to: [130, 82], legs: true }, { kind: 'dumbbell', at: 'wrist' }]),
  'seated-cable-row': side([
    { hip: [70, 128], torso: -78, arm: ang(4, 2), leg: ang(-6, 8), foot: -80 },
    { hip: [70, 128], torso: -98, arm: ang(172, 4), leg: ang(-6, 8), foot: -80 },
  ], [{ kind: 'bench', from: [40, 138], to: [96, 138], legs: true }, { kind: 'platform', at: 'ankle', angle: 90, len: 26 }, { kind: 'cable', from: [212, 124], to: 'wrist' }, { kind: 'vhandle', at: 'wrist' }]),
  deadlift: side([
    { hip: [84, 120], torso: -30, arm: hang, leg: standLeg },
    { hip: [100, 82], torso: -90, arm: hang, leg: standLeg },
  ], [{ kind: 'barbell', at: 'wrist' }]),
  hyperextension: side([
    // Hands behind the head, elbows out: reads clearly in every torso angle.
    { hip: [96, 92], torso: -45, arm: to({ joint: 'head', dx: -3, dy: -3 }, -1), leg: ang(135, 135), foot: 45 },
    { hip: [96, 92], torso: 72, arm: to({ joint: 'head', dx: -3, dy: -3 }, -1), leg: ang(135, 135), foot: 45 },
  ], [{ kind: 'rail', from: [36, 156], to: [104, 102] }, { kind: 'pad', from: [92, 104], to: [104, 92] }, { kind: 'roller', at: 'ankle', dx: -6, dy: 4 }]),

  // ===== Shoulders =====
  'overhead-press': side([STAND(ang(62, -82)), STAND(ang(-84, -88))], [{ kind: 'barbell', at: 'wrist' }]),
  'db-shoulder-press': side([SEATED(ang(60, -84), -92), SEATED(ang(-86, -90), -92)], [...seat(86, 118), { kind: 'dumbbell', at: 'wrist' }]),
  'arnold-press': side([SEATED(ang(80, -100), -92), SEATED(ang(-86, -90), -92)], [...seat(86, 118), { kind: 'dumbbell', at: 'wrist' }]),
  'lateral-raise': front([
    { hip: [110, 82], arm: { abd: 12, bend: 8 }, leg: { abd: 6 } },
    { hip: [110, 82], arm: { abd: 86, bend: 10 }, leg: { abd: 6 } },
  ], bothWrists('dumbbell')),
  'lateral-raise-machine': front([
    { hip: [110, 106], arm: { abd: 12, bend: 40 }, leg: { abd: 14, seated: true } },
    { hip: [110, 106], arm: { abd: 84, bend: 40 }, leg: { abd: 14, seated: true } },
  ], [{ kind: 'pad', from: [96, 116], to: [124, 116] }, { kind: 'roller', at: 'eL' }, { kind: 'roller', at: 'eR' }]),
  'face-pull': side([STAND(ang(-4, -4), -92), STAND(ang(178, -42), -94)], [{ kind: 'cable', from: [214, 28], to: 'wrist' }, { kind: 'rope', at: 'wrist' }]),
  'seated-face-pull': side([SEATED(ang(-6, -6), -94), SEATED(ang(178, -44), -96)], [...seat(86, 118, false), { kind: 'cable', from: [214, 66], to: 'wrist' }, { kind: 'rope', at: 'wrist' }]),

  // ===== Arms =====
  'barbell-curl': side([STAND(ang(92, 90), -92), STAND(ang(97, -68), -92)], [{ kind: 'ezbar', at: 'wrist' }]),
  'db-curl': side([STAND(ang(92, 90), -92), STAND(ang(97, -68), -92)], [{ kind: 'dumbbell', at: 'wrist' }]),
  'hammer-curl': side([STAND(ang(92, 90), -92), STAND(ang(96, -64), -92)], [{ kind: 'dumbbell', at: 'wrist' }]),
  'incline-db-curl': side([
    { hip: [106, 120], torso: -128, arm: ang(98, 96), leg: to([146, 156], -1) },
    { hip: [106, 120], torso: -128, arm: ang(100, -50), leg: to([146, 156], -1) },
  ], [{ kind: 'bench', from: [96, 132], to: [60, 92], legs: true }, { kind: 'bench', from: [96, 132], to: [126, 132] }, { kind: 'dumbbell', at: 'wrist' }]),
  'triceps-pushdown': side([STAND(ang(100, -38), -84), STAND(ang(97, 86), -84)], [{ kind: 'cable', from: [126, -34], to: 'wrist' }, { kind: 'handle', at: 'wrist' }]),
  'skull-crusher': side([
    { hip: [126, 110], torso: 180, arm: ang(-96, -94), leg: to([152, 156], -1) },
    { hip: [126, 110], torso: 180, arm: ang(-104, 148), leg: to([152, 156], -1) },
  ], [{ kind: 'bench', from: [58, 121], to: [138, 121], legs: true }, { kind: 'ezbar', at: 'wrist' }]),
  'overhead-triceps-extension': side([SEATED(ang(-100, -96), -92), SEATED(ang(-104, 112), -92)], [...seat(86, 118), { kind: 'dumbbell', at: 'wrist' }]),
  'wrist-curl': side([
    { hip: [80, 120], torso: -70, arm: ang(86, 0), leg: seatedLeg, hand: 62 },
    { hip: [80, 120], torso: -70, arm: ang(86, 0), leg: seatedLeg, hand: -42 },
  ], [...seat(80, 120, false), { kind: 'barbell', at: 'hand' }]),

  // ===== Legs =====
  squat: side([STAND(ang(150, -60), -88, 80), { hip: [84, 118], torso: -50, arm: ang(188, -22), leg: standLeg }], [{ kind: 'barbell', at: 'wrist' }]),
  'hack-squat': side([
    { hip: [94, 80], torso: -100, arm: to({ joint: 'shoulder', dx: 6, dy: -4 }, -1), leg: to([114, 150], -1), foot: -18 },
    { hip: [80, 116], torso: -100, arm: to({ joint: 'shoulder', dx: 6, dy: -4 }, -1), leg: to([114, 150], -1), foot: -18 },
  ], [{ kind: 'rail', from: [58, 144], to: [98, 40] }, { kind: 'platform', at: 'toe', angle: 162, len: 30 }]),
  'leg-press': side([
    { hip: [70, 130], torso: -155, arm: ang(112, 30), leg: ang(-40, -40), foot: -130 },
    { hip: [70, 130], torso: -155, arm: ang(112, 30), leg: ang(-78, 22), foot: -112 },
  ], [{ kind: 'pad', from: [72, 142], to: [20, 118] }, { kind: 'rail', from: [96, 156], to: [204, 64] }, { kind: 'platform', at: 'ankle', angle: 50, len: 40 }]),
  'leg-extension': side([
    { hip: [84, 116], torso: -96, arm: ang(100, 70), leg: ang(0, 96) },
    { hip: [84, 116], torso: -96, arm: ang(100, 70), leg: ang(0, 4) },
  ], [...seat(84, 116), { kind: 'roller', at: 'ankle', dx: 4, dy: -2 }]),
  'bulgarian-split-squat': side([
    { hip: [94, 80], torso: -86, arm: hang, leg: to([128, 156], -1), leg2: to([42, 118], -1), foot2: 190 },
    { hip: [88, 108], torso: -78, arm: hang, leg: to([128, 156], -1), leg2: to([42, 118], -1), foot2: 190 },
  ], [{ kind: 'bench', from: [18, 124], to: [58, 124], legs: true }, { kind: 'dumbbell', at: 'wrist' }]),
  'walking-lunge': side([
    { hip: [94, 80], torso: -88, arm: hang, leg: to([130, 156], -1), leg2: to([58, 148], -1), foot2: 50 },
    { hip: [92, 110], torso: -86, arm: hang, leg: to([130, 156], -1), leg2: to([58, 148], -1), foot2: 50 },
  ], [{ kind: 'dumbbell', at: 'wrist' }]),
  'romanian-deadlift': side([
    { hip: [100, 82], torso: -90, arm: hang, leg: standLeg },
    { hip: [80, 88], torso: -22, arm: hang, leg: standLeg },
  ], [{ kind: 'barbell', at: 'wrist' }]),
  'lying-leg-curl': side([
    { hip: [70, 106], torso: -6, arm: ang(100, 40), leg: ang(178, 178) },
    { hip: [70, 106], torso: -6, arm: ang(100, 40), leg: ang(178, -82) },
  ], [{ kind: 'bench', from: [18, 117], to: [140, 117], legs: true }, { kind: 'roller', at: 'ankle', dx: -2, dy: -6 }]),
  'seated-leg-curl': side([
    { hip: [84, 116], torso: -100, arm: ang(96, 70), leg: ang(-2, 2) },
    { hip: [84, 116], torso: -100, arm: ang(96, 70), leg: ang(-2, 102) },
  ], [...seat(84, 116), { kind: 'roller', at: 'knee', dx: -8, dy: -9 }, { kind: 'roller', at: 'ankle', dx: 2, dy: 6 }]),
  'hip-thrust': side([
    { hip: [96, 138], torso: -140, arm: to({ joint: 'hip', dx: 4, dy: -14 }, -1), leg: to([130, 156], -1) },
    { hip: [104, 104], torso: 180, arm: to({ joint: 'hip', dx: 4, dy: -14 }, -1), leg: to([130, 156], -1) },
  ], [{ kind: 'bench', from: [14, 114], to: [62, 114], legs: true }, { kind: 'barbell', at: 'hip', dx: 4, dy: -14 }]),
  'adductor-machine': front([
    { hip: [110, 106], arm: { abd: 18, bend: 30 }, leg: { abd: 40, seated: true } },
    { hip: [110, 106], arm: { abd: 18, bend: 30 }, leg: { abd: 5, seated: true } },
  ], [{ kind: 'pad', from: [96, 116], to: [124, 116] }, { kind: 'roller', at: 'kL', dx: 8 }, { kind: 'roller', at: 'kR', dx: -8 }]),
  'abductor-machine': front([
    { hip: [110, 106], arm: { abd: 18, bend: 30 }, leg: { abd: 5, seated: true } },
    { hip: [110, 106], arm: { abd: 18, bend: 30 }, leg: { abd: 40, seated: true } },
  ], [{ kind: 'pad', from: [96, 116], to: [124, 116] }, { kind: 'roller', at: 'kL', dx: -8 }, { kind: 'roller', at: 'kR', dx: 8 }]),
  'standing-calf-raise': side([
    { hip: [100, 80], torso: -90, arm: hang, leg: ang(90, 90), foot: 0 },
    { hip: [100, 72], torso: -90, arm: hang, leg: ang(90, 90), foot: 32 },
  ], [{ kind: 'dumbbell', at: 'wrist' }]),
  'seated-calf-raise': side([
    { hip: [80, 120], torso: -96, arm: ang(70, 10), leg: ang(0, 92), foot: 0 },
    { hip: [80, 120], torso: -96, arm: ang(70, 10), leg: ang(-6, 92), foot: 28 },
  ], [...seat(80, 120, false), { kind: 'roller', at: 'knee', dx: -2, dy: -9 }]),

  // ===== Core =====
  plank: side([
    { hip: [96, 132], torso: -8, arm: ang(90, 0), leg: ang(172, 172), foot: 100 },
    { hip: [96, 130], torso: -9, arm: ang(90, 0), leg: ang(172, 172), foot: 100 },
  ], [], 3.2),
  'cable-crunch': side([
    { hip: [108, 112], torso: -80, arm: to({ joint: 'head', dx: 8, dy: 4 }, 1), leg: ang(88, 180), foot: 162 },
    { hip: [108, 112], torso: 12, arm: to({ joint: 'head', dx: 8, dy: 4 }, 1), leg: ang(88, 180), foot: 162 },
  ], [{ kind: 'cable', from: [150, -34], to: 'wrist' }, { kind: 'rope', at: 'wrist' }]),
  'bicycle-crunch': side([
    { hip: [100, 148], torso: -168, arm: to({ joint: 'head', dx: -2, dy: 2 }, -1), leg: ang(-55, 8), leg2: ang(-8, -4) },
    { hip: [100, 148], torso: -160, arm: to({ joint: 'head', dx: -2, dy: 2 }, -1), leg: ang(-8, -4), leg2: ang(-55, 8) },
  ], []),
  'reverse-crunch': side([
    { hip: [104, 152], torso: 180, arm: ang(4, 0), leg: ang(-70, 10) },
    { hip: [106, 142], torso: 176, arm: ang(4, 0), leg: ang(-128, -18) },
  ], []),
  'hanging-leg-raise': side([
    { hip: [101, 76], torso: -90, arm: to([102, -24], 1), leg: ang(93, 92) },
    { hip: [101, 76], torso: -94, arm: to([102, -24], 1), leg: ang(-4, -4) },
  ], [{ kind: 'bar', at: [102, -26] }]),
};

export const hasAnimation = (exerciseId: string) => exerciseId in ANIMATIONS;
