import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Exercise, MuscleId } from '../db/types';
import { ANATOMY } from '../components/Body';
import { ANIMATIONS, type AnimSpec } from '../animation/library';
import { lerpPose, solveFront, solveSide, type FrontJoints, type SideJoints, type Vec } from '../animation/rig';

/**
 * Build-time 3D renderer for the exercise "GIFs" (scripts/render-3d.mjs → public/anim3d/).
 * Body: Quaternius "Universal Base Characters" Superhero_Male (CC0), see src/three/model/.
 * Every vertex is assigned to a muscle group from its dominant bone and rest position; group borders become dark
 * seams like the "Muscles this week" map, and groups are coloured per exercise. Poses come from the 2D library.
 */

type Level = 'p' | 's' | undefined;
type Group = MuscleId | 'none' | 'skin';
const S = 100; // 2D units per metre
const FLOOR = 160;
const side3 = (p: Vec, x = 0) => new THREE.Vector3(x, (FLOOR - p[1]) / S, (p[0] - 100) / S);
const front3 = (p: Vec, z = 0) => new THREE.Vector3((p[0] - 110) / S, (FLOOR - p[1]) / S, z);
/** Same "front of segment" rule as the 2D renderer (biceps/quads side), in 2D coordinates. */
const front2 = (a: Vec, b: Vec): Vec => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
const sideDir = (v: Vec) => new THREE.Vector3(0, -v[1], v[0]).normalize();

const COLORS = { muscle: '#6c6c76', skin: '#4a4a52', seam: '#17171b', metal: '#7a7a80', chair: '#2c2c32' };

// ---------- muscle groups on the mesh ----------
/** Classify a rest-pose (T-pose) vertex. The model faces +Z; its left side is +X. Units: metres, floor y = 0. */
function classify(bone: string, v: THREE.Vector3): Group {
  const ax = Math.abs(v.x);
  if (/^(Head|neck_01)$/.test(bone)) return 'skin';
  if (/^(hand|index|middle|pinky|ring|thumb)/.test(bone)) return 'skin';
  if (/^(foot|ball)/.test(bone)) return 'skin';
  if (/^clavicle/.test(bone)) return ax > 0.14 ? 'shoulders' : v.z < -0.02 || v.y > 1.5 ? 'back' : 'chest';
  if (/^upperarm/.test(bone)) {
    const t = (ax - 0.212) / 0.251;
    if (t < 0.3) return 'shoulders';
    return v.z > -0.065 ? 'biceps' : 'triceps';
  }
  if (/^lowerarm/.test(bone)) return (ax - 0.463) / 0.243 < 0.78 ? 'forearms' : 'skin';
  if (/^thigh/.test(bone)) {
    const t = (0.971 - v.y) / 0.429;
    if (t > 0.9) return 'skin'; // knee
    if (t < 0.16 && v.z < -0.05) return 'glutes';
    if (ax < 0.085 && t < 0.62) return 'adductors';
    if (ax > 0.19 && t < 0.3) return 'abductors';
    return v.z > -0.03 ? 'quads' : 'hamstrings';
  }
  if (/^calf/.test(bone)) {
    const t = (0.542 - v.y) / 0.456;
    if (t < 0.06 || t > 0.8) return 'skin'; // knee, ankle
    return v.z < -0.045 ? 'calves' : 'none'; // front of the shin (tibialis) is not a tracked group
  }
  // Torso (pelvis / spine)
  if (v.y < 1.0) {
    if (v.z < -0.05) return 'glutes';
    return ax > 0.15 ? 'abductors' : 'skin';
  }
  if (ax > 0.17 && v.y > 1.3) return 'shoulders'; // deltoid cap where it is weighted to the spine
  if (v.y > 1.47) return v.z < 0.03 ? 'back' : 'skin'; // traps / base of the neck
  if (v.z < -0.03) return 'back';
  if (v.y > 1.27) return ax < 0.165 ? 'chest' : 'back';
  return 'abs';
}

interface Prepared { template: THREE.Object3D; groups: Group[]; seam: Uint8Array; meshName: string }

/** Load-time work shared by every exercise: hide extras, classify vertices, find seams. */
export function prepareHuman(gltfScene: THREE.Object3D): Prepared {
  gltfScene.updateMatrixWorld(true);
  let body: THREE.SkinnedMesh | null = null;
  gltfScene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      if (o.name === 'SuperHero_Male') body = o as THREE.SkinnedMesh; else o.visible = false; // eyes, eyebrows
    }
  });
  if (!body) throw new Error('Body mesh not found');
  const mesh = body as THREE.SkinnedMesh;
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position'), skinIdx = geo.getAttribute('skinIndex'), skinW = geo.getAttribute('skinWeight');
  const groups: Group[] = new Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = skinW.getComponent(i, k); if (w > bw) { bw = w; best = skinIdx.getComponent(i, k); } }
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    groups[i] = classify(mesh.skeleton.bones[best].name, v);
  }
  // Seams: vertices of triangles that straddle two groups (positions shared across UV splits count as one).
  const seam = new Uint8Array(pos.count);
  const index = geo.getIndex()!;
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const byPos = new Map<string, Set<Group>>();
  for (let f = 0; f < index.count; f += 3) {
    const a = index.getX(f), b = index.getX(f + 1), c = index.getX(f + 2);
    for (const i of [a, b, c]) { const k = key(i); const s = byPos.get(k) ?? new Set<Group>(); s.add(groups[a]); s.add(groups[b]); s.add(groups[c]); byPos.set(k, s); }
  }
  for (let i = 0; i < pos.count; i++) {
    const s = byPos.get(key(i))!;
    // A seam only between two muscles (not muscle ↔ skin at joints), like the map's lines.
    const muscles = [...s].filter((g) => g !== 'skin');
    if (muscles.length > 1) seam[i] = 1;
  }
  return { template: gltfScene, groups, seam, meshName: mesh.name };
}

// ---------- posing ----------
const tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();
/** Orient an object so its local +Y points along `yw` and local +Z along `zw` (world space). */
function setWorldBasis(o: THREE.Object3D, yw: THREE.Vector3, zw: THREE.Vector3) {
  const y = yw.clone().normalize();
  const z = zw.clone().sub(y.clone().multiplyScalar(zw.dot(y))).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  tmpM.makeBasis(x, y, z);
  const qWorld = new THREE.Quaternion().setFromRotationMatrix(tmpM);
  o.parent!.updateWorldMatrix(true, false);
  o.parent!.getWorldQuaternion(tmpQ);
  o.quaternion.copy(tmpQ.invert().multiply(qWorld));
  o.updateMatrixWorld(true);
}

type Bones = Record<string, THREE.Bone>;
const CURL = ['index', 'middle', 'pinky', 'ring'];

/** Close the hands into a grip (the rest pose has flat open hands). */
function grip(b: Bones) {
  for (const side of ['l', 'r']) {
    for (const f of CURL) for (const n of ['01', '02', '03']) { const bone = b[`${f}_${n}_${side}`]; if (bone) bone.rotateX(n === '01' ? 0.9 : 1.15); }
    for (const n of ['02', '03']) { const bone = b[`thumb_${n}_${side}`]; if (bone) bone.rotateX(0.5); }
  }
}

/** Side view: 2D x → world Z (the model faces +Z). The camera is on −X, so 2D near limbs drive the model's right side. */
function poseSide(b: Bones, J: SideJoints) {
  const seg = (a: Vec, c: Vec): [THREE.Vector3, THREE.Vector3] => [sideDir([c[0] - a[0], c[1] - a[1]]), sideDir(front2(a, c))];
  const [ty, tz] = seg(J.hip, J.shoulder); // torso up and its front... (front2 of hip→shoulder points to the back, so flip)
  const torsoFront = tz.clone().negate();
  for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03']) setWorldBasis(b[n], ty, torsoFront);
  const [hy] = seg(J.shoulder, J.head);
  setWorldBasis(b.neck_01, hy, torsoFront); setWorldBasis(b.Head, hy, torsoFront);
  const hand2: Vec = [J.wrist2[0] + J.hand[0] - J.wrist[0], J.wrist2[1] + J.hand[1] - J.wrist[1]];
  const limbs: [string, Vec, Vec, 1 | -1][] = [
    ['upperarm_r', J.shoulder, J.elbow, 1], ['lowerarm_r', J.elbow, J.wrist, 1], ['hand_r', J.wrist, J.hand, 1],
    ['upperarm_l', J.shoulder, J.elbow2, 1], ['lowerarm_l', J.elbow2, J.wrist2, 1], ['hand_l', J.wrist2, hand2, 1],
    ['thigh_r', J.hip, J.knee, -1], ['calf_r', J.knee, J.ankle, -1], ['foot_r', J.ankle, J.toe, -1],
    ['thigh_l', J.hip, J.knee2, -1], ['calf_l', J.knee2, J.ankle2, -1], ['foot_l', J.ankle2, J.toe2, -1],
  ];
  // Thighs, calves and feet have their front on local −Z in this rig; arms on +Z.
  for (const [name, a, c, frontSign] of limbs) { const [y, z] = seg(a, c); setWorldBasis(b[name], y, z.multiplyScalar(frontSign)); }
}

/** Front view: the model faces the camera (+Z); 2D screen-right is the model's left (+X). */
function poseFront(b: Bones, J: FrontJoints, seated: boolean) {
  const toward = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0);
  for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']) setWorldBasis(b[n], up, toward);
  const d = (a: Vec, c: Vec) => new THREE.Vector3(c[0] - a[0], -(c[1] - a[1]), 0).normalize();
  for (const [side, s, e, w, h, k, a] of [['l', J.sR, J.eR, J.wR, J.hR, J.kR, J.aR], ['r', J.sL, J.eL, J.wL, J.hL, J.kL, J.aL]] as const) {
    setWorldBasis(b[`upperarm_${side}`], d(s, e), toward);
    setWorldBasis(b[`lowerarm_${side}`], d(e, w), toward);
    setWorldBasis(b[`hand_${side}`], d(e, w), toward);
    if (seated) setWorldBasis(b[`thigh_${side}`], new THREE.Vector3((k[0] - h[0]) / S, -0.05, 0.42).normalize(), toward.clone().negate().add(up.clone().multiplyScalar(-3)));
    else setWorldBasis(b[`thigh_${side}`], d(h, k), toward.clone().negate());
    setWorldBasis(b[`calf_${side}`], d(k, a), toward.clone().negate());
    setWorldBasis(b[`foot_${side}`], new THREE.Vector3(0, -0.25, 1).normalize(), up.clone().negate());
  }
}

// ---------- equipment ----------
type At = (name: string, side?: -1 | 0 | 1) => THREE.Vector3;
type Track = (o: { geometry?: THREE.BufferGeometry; material?: THREE.Material }) => void;

function buildEquipment(parent: THREE.Object3D, spec: AnimSpec, track: Track) {
  const metal = new THREE.MeshStandardMaterial({ color: COLORS.metal, roughness: 0.38, metalness: 0.55 });
  const chair = new THREE.MeshStandardMaterial({ color: COLORS.chair, roughness: 0.85 });
  const cableMat = new THREE.MeshStandardMaterial({ color: '#7a7a83', roughness: 0.5 });
  [metal, chair, cableMat].forEach((m) => track({ material: m }));
  const geo = <G extends THREE.BufferGeometry>(g: G) => { track({ geometry: g }); return g; };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, into: THREE.Object3D = parent) => {
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; into.add(mesh); return mesh;
  };
  const isSide = spec.view === 'side';
  const P = (v: Vec, x = 0) => (isSide ? side3(v, x) : front3(v));
  const Y = new THREE.Vector3(0, 1, 0);
  const rodBetween = (mesh: THREE.Mesh, a: THREE.Vector3, c: THREE.Vector3) => {
    const len = a.distanceTo(c) || 1e-3;
    mesh.position.copy(a).add(c).multiplyScalar(0.5); mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(Y, c.clone().sub(a).normalize());
  };
  const rod = (r: number, m: THREE.Material) => add(geo(new THREE.CylinderGeometry(r, r, 1, 14)), m);
  const updates: ((at: At) => void)[] = [];
  /** Fixed pieces are placed from the first frame's body, so they line up with this model's proportions. */
  const once: ((at: At) => void)[] = [];
  const holdBar = (len: number, plateR: number) => {
    const g = new THREE.Group(); parent.add(g);
    const shaft = add(geo(new THREE.CylinderGeometry(0.014, 0.014, len, 14)), metal, g); shaft.rotation.z = Math.PI / 2;
    for (const x of [-0.44 * len, -0.4 * len, 0.4 * len, 0.44 * len]) { const p = add(geo(new THREE.CylinderGeometry(plateR, plateR, 0.035, 40)), metal, g); p.rotation.z = Math.PI / 2; p.position.x = x; }
    return g;
  };
  const dumbbell = () => {
    const g = new THREE.Group(); parent.add(g);
    const h = add(geo(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 12)), metal, g); h.rotation.z = Math.PI / 2;
    for (const x of [-0.07, 0.07]) { const p = add(geo(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 28)), metal, g); p.rotation.z = Math.PI / 2; p.position.x = x; }
    return g;
  };
  for (const e of spec.equip) {
    switch (e.kind) {
      case 'barbell': case 'ezbar': {
        // A bar held in the fingers (wrist curl) is a light short bar, not a full Olympic barbell.
        const small = e.at === 'hand';
        const g = holdBar(small ? 1 : e.kind === 'barbell' ? 1.6 : 1.2, small ? 0.1 : e.kind === 'barbell' ? 0.2 : 0.15);
        const off = new THREE.Vector3(0, -(e.dy ?? 0) / S, (e.dx ?? 0) / S);
        updates.push((at) => g.position.copy(at(e.at)).add(off));
        break;
      }
      case 'dumbbell': {
        const holds: [string, -1 | 0 | 1][] = isSide ? [['wrist', -1], ['wrist', 1]] : [[e.at, 0]];
        for (const [name, s] of holds) {
          const g = dumbbell(); if (!isSide) g.rotation.y = Math.PI / 2;
          updates.push((at) => g.position.copy(at(name, s)));
        }
        break;
      }
      case 'handle': case 'vhandle': case 'rope': {
        const g = new THREE.Group(); parent.add(g);
        const m = add(geo(new THREE.CylinderGeometry(0.016, 0.016, e.kind === 'handle' && isSide ? 0.5 : 0.16, 12)), e.kind === 'rope' ? cableMat : metal, g); m.rotation.z = Math.PI / 2;
        updates.push((at) => g.position.copy(at(e.at)));
        break;
      }
      case 'cable': case 'lever': {
        const r = rod(e.kind === 'cable' ? 0.005 : 0.02, e.kind === 'cable' ? cableMat : metal);
        const from = P(e.from);
        const pulley = add(geo(new THREE.SphereGeometry(e.kind === 'cable' ? 0.035 : 0.03, 16, 12)), metal); pulley.position.copy(from);
        updates.push((at) => rodBetween(r, from, at(e.to)));
        break;
      }
      case 'roller': {
        const g = new THREE.Group(); parent.add(g);
        const m = add(geo(new THREE.CylinderGeometry(0.05, 0.05, isSide ? 0.36 : 0.1, 20)), chair, g);
        if (isSide) m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
        const off = isSide ? new THREE.Vector3(0, -(e.dy ?? 0) / S, (e.dx ?? 0) / S) : new THREE.Vector3((e.dx ?? 0) / S, -(e.dy ?? 0) / S, 0.05);
        updates.push((at) => g.position.copy(at(e.at)).add(off));
        break;
      }
      case 'bar': {
        // A fixed bar (pull-up, dips, hanging): placed at the hands in the first frame.
        const r = add(geo(new THREE.CylinderGeometry(0.016, 0.016, 1.2, 14)), metal); r.rotation.z = Math.PI / 2;
        once.push((at) => r.position.copy(at('wrist')));
        break;
      }
      case 'bench': case 'pad': {
        if (isSide) {
          const a = P(e.from), c = P(e.to);
          const m = add(geo(new THREE.BoxGeometry(0.32, 0.08, a.distanceTo(c) || 0.01)), chair);
          m.position.copy(a).add(c).multiplyScalar(0.5); m.lookAt(c);
          if (e.kind === 'bench' && e.legs) for (const k of [0.15, 0.85]) {
            const p = a.clone().lerp(c, k); const leg = rod(0.025, metal); rodBetween(leg, new THREE.Vector3(0, 0, p.z), new THREE.Vector3(0, p.y, p.z));
          }
        } else {
          const a = front3(e.from), c = front3(e.to);
          const m = add(geo(new THREE.BoxGeometry(Math.abs(c.x - a.x) + 0.24, 0.08, 0.46)), chair);
          m.position.set((a.x + c.x) / 2, a.y, 0.1);
        }
        break;
      }
      case 'platform': {
        const g = new THREE.Group(); parent.add(g);
        const len = (e.len ?? 30) / S;
        const m = add(geo(new THREE.BoxGeometry(isSide ? 0.44 : len, 0.035, isSide ? len : 0.3)), metal, g);
        if (isSide) m.rotation.x = -(e.angle * Math.PI) / 180;
        updates.push((at) => g.position.copy(at(e.at)));
        break;
      }
      case 'rail': { const r = rod(0.022, chair); rodBetween(r, P(e.from), P(e.to)); break; }
      case 'stack': { const h = (FLOOR - e.at[1]) / S; const m = add(geo(new THREE.BoxGeometry(0.2, h, 0.2)), chair); m.position.copy(P(e.at)).setY(h / 2); break; }
    }
  }
  return { update: (at: At) => updates.forEach((u) => u(at)), placeFixed: (at: At) => once.forEach((u) => u(at)) };
}

// ---------- scene ----------
/** Exercises done hanging or supported on bars: never grounded. */
const HANGING = new Set(['pull-up', 'hanging-leg-raise', 'dips']);

export interface HumanScene { scene: THREE.Scene; camera: THREE.PerspectiveCamera; setT: (t: number) => void; dispose: () => void }

export function createHumanScene(prepared: Prepared, normalMap: THREE.Texture | null, exercise: Exercise, aspect = 4 / 3, debugGroups = false): HumanScene | null {
  const spec = ANIMATIONS[exercise.id];
  if (!spec) return null;
  const owned: { geometry?: THREE.BufferGeometry; material?: THREE.Material }[] = [];
  const track: Track = (o) => { owned.push(o); };

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#2a2a2e', 1.7));
  const key = new THREE.DirectionalLight('#ffffff', 2.1);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.1, far: 12 });
  scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight('#ffffff', 1.1); scene.add(rim);
  const floorGeo = new THREE.PlaneGeometry(12, 12), floorMat = new THREE.ShadowMaterial({ opacity: 0.4 });
  track({ geometry: floorGeo }); track({ material: floorMat });
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // Body: a fresh clone with its own vertex colours for this exercise's muscles.
  const world = new THREE.Group(); scene.add(world); // shifted as a whole so the body meets the floor
  const human = cloneSkinned(prepared.template);
  world.add(human);
  const bones: Bones = {};
  let body: THREE.SkinnedMesh | null = null;
  human.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      if (o.name === prepared.meshName) body = o as THREE.SkinnedMesh; else o.visible = false;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    }
  });
  const mesh = body as unknown as THREE.SkinnedMesh;
  const geo = mesh.geometry.clone(); mesh.geometry = geo; track({ geometry: geo });
  const levels = new Map<MuscleId, Level>([...exercise.secondary.map((m) => [m, 's'] as [MuscleId, Level]), [exercise.primary, 'p']]);
  const red = new THREE.Color(ANATOMY.red), muscleC = new THREE.Color(COLORS.muscle), skinC = new THREE.Color(COLORS.skin), seamC = new THREE.Color(COLORS.seam);
  const assist = muscleC.clone().lerp(red, 0.5);
  const colors = new Float32Array(prepared.groups.length * 3);
  const DEBUG: Record<string, string> = { chest: '#ff3b30', abs: '#ffcc00', back: '#34c759', glutes: '#af52de', shoulders: '#ff9500', biceps: '#00c7be', triceps: '#5856d6', forearms: '#a2845e', quads: '#ff2d55', hamstrings: '#30b0c7', adductors: '#ffd60a', abductors: '#64d2ff', calves: '#bf5af2', none: '#8e8e93', skin: '#3a3a3c' };
  prepared.groups.forEach((g, i) => {
    if (debugGroups) { const c = prepared.seam[i] ? seamC : new THREE.Color(DEBUG[g]); colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; return; }
    const l = g !== 'skin' && g !== 'none' ? levels.get(g) : undefined;
    const c = prepared.seam[i] ? seamC : l === 'p' ? red : l === 's' ? assist : g === 'skin' ? skinC : muscleC;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  });
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, normalMap: normalMap ?? undefined, normalScale: new THREE.Vector2(0.8, 0.8) });
  track({ material: mat });
  mesh.material = mat;
  grip(bones);
  const restFingers = new Map(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]));

  const equipment = buildEquipment(world, spec, track);
  const isSide = spec.view === 'side';
  // Positions relative to `world` (the group that is shifted onto the floor and holds the equipment).
  const pos = (n: string) => bones[n].getWorldPosition(new THREE.Vector3()).sub(world.position);
  const mid = (a: string, c: string) => pos(a).add(pos(c)).multiplyScalar(0.5);
  /** 2D joint name → point on the posed model (side: −1 near / camera side, 1 far, 0 between both hands). */
  const at: At = (name, s = 0) => {
    const pick = (r: string, l: string) => (s < 0 ? pos(r) : s > 0 ? pos(l) : mid(r, l));
    switch (name) {
      case 'wrist': case 'wL': case 'wR': return name === 'wL' ? pos('hand_r') : name === 'wR' ? pos('hand_l') : pick('hand_r', 'hand_l').add(new THREE.Vector3(0, 0, 0)).lerp(pick('middle_01_r', 'middle_01_l'), 0.6);
      case 'hand': return pick('middle_02_r', 'middle_02_l');
      case 'elbow': case 'eL': case 'eR': return name === 'eL' ? pos('lowerarm_r') : name === 'eR' ? pos('lowerarm_l') : pick('lowerarm_r', 'lowerarm_l');
      case 'knee': case 'kL': case 'kR': return name === 'kL' ? pos('calf_r') : name === 'kR' ? pos('calf_l') : pick('calf_r', 'calf_l');
      case 'ankle': return pick('foot_r', 'foot_l');
      case 'toe': return pick('ball_r', 'ball_l');
      case 'hip': return mid('thigh_r', 'thigh_l');
      case 'shoulder': return mid('upperarm_r', 'upperarm_l');
      case 'chest': return pos('spine_03');
      case 'head': return pos('Head').add(new THREE.Vector3(0, 0.1, 0));
      default: return mid('thigh_r', 'thigh_l');
    }
  };

  const pose = (t: number) => {
    // Reset finger curl each frame (posing only touches the big bones, but keep it explicit).
    for (const [n, q] of restFingers) if (/^(index|middle|pinky|ring|thumb)/.test(n)) bones[n].quaternion.copy(q);
    if (spec.view === 'side') {
      const J = solveSide(lerpPose(spec.keys[0], spec.keys[1], t));
      poseSide(bones, J);
      human.updateMatrixWorld(true);
      // Put the model's hip joints on the 2D hip.
      human.position.add(side3(J.hip).sub(mid('thigh_r', 'thigh_l')));
    } else {
      const J = solveFront(lerpPose(spec.keys[0], spec.keys[1], t));
      poseFront(bones, J, !!spec.keys[0].leg.seated);
      human.updateMatrixWorld(true);
      human.position.add(front3(J.hipC).sub(mid('thigh_r', 'thigh_l')));
    }
    human.updateMatrixWorld(true);
  };

  // Ground the whole scene (body + equipment) if the 2D pose stands, sits or lies on the floor:
  // this model's legs are longer than the 2D rig's, so feet would otherwise sink or float.
  const hanging = HANGING.has(exercise.id);
  const touchesFloor = !hanging && [0, 1].some((t) => {
    const J = spec.view === 'side' ? solveSide(lerpPose(spec.keys[0], spec.keys[1], t)) : solveFront(lerpPose(spec.keys[0], spec.keys[1], t));
    return Object.values(J as unknown as Record<string, Vec>).some((p) => p[1] >= 150);
  });
  const lowest = () => Math.min(...['ball_r', 'ball_l', 'foot_r', 'foot_l', 'calf_r', 'calf_l', 'thigh_r', 'Head', 'hand_r', 'hand_l', 'lowerarm_r', 'spine_03', 'pelvis'].map((n) => pos(n).y - (/ball|foot/.test(n) ? 0.03 : 0.07)));
  let floorShift = 0;
  if (touchesFloor || hanging) {
    let lo = Infinity;
    for (const t of [0, 0.5, 1]) { pose(t); lo = Math.min(lo, lowest()); }
    // Standing/sitting/lying: lowest point on the floor. Hanging: keep the feet clear of it.
    floorShift = touchesFloor ? -lo : Math.max(0, 0.1 - lo);
  }
  world.position.y = floorShift;
  pose(0);
  equipment.placeFixed(at);

  const setT = (t: number) => { pose(t); equipment.update(at); };
  setT(0);

  // Frame the whole movement from a 3/4 angle.
  const box = new THREE.Box3();
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    setT(t);
    for (const n of Object.keys(bones)) if (!/_0[2-4]|leaf/.test(n)) box.expandByPoint(pos(n));
  }
  box.expandByScalar(0.14);
  box.min.y = Math.min(box.min.y, -world.position.y);
  const center = box.getCenter(new THREE.Vector3()).add(world.position), size = box.getSize(new THREE.Vector3());
  const camera = new THREE.PerspectiveCamera(26, aspect, 0.05, 40);
  const viewDir = (isSide ? new THREE.Vector3(-1, 0.3, 0.42) : new THREE.Vector3(0.38, 0.18, 1)).normalize();
  const radius = Math.max(size.x * (isSide ? 0.5 : 1), size.y, size.z) * 0.52;
  const vfov = (camera.fov * Math.PI) / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
  camera.position.copy(center).add(viewDir.multiplyScalar(radius / Math.tan(Math.min(vfov, hfov) / 2)));
  camera.lookAt(center);
  key.position.copy(center).add(new THREE.Vector3(isSide ? -1.4 : 1.4, 3.4, 2.4)); key.target.position.copy(center);
  rim.position.copy(center).add(new THREE.Vector3(isSide ? 2.2 : -2.2, 1.6, -2.6));
  setT(0);

  return { scene, camera, setT, dispose: () => { for (const o of owned) { o.geometry?.dispose(); o.material?.dispose(); } } };
}
