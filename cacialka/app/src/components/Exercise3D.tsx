import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Exercise, MuscleId } from '../db/types';
import { ANATOMY } from './Body';
import { repPhase } from '../animation/rig';

/**
 * 3D exercise demonstration (prototype, bench press). Original procedural model: a joint hierarchy with
 * tapered limbs and ~50 separately shaped muscles, lit in real time with Three.js. No external model files.
 * Loaded lazily, so Three.js is only downloaded when the 3D view is opened.
 */

type Level = 'p' | 's' | undefined;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------- model ----------
interface Rig {
  root: THREE.Group;
  j: Record<string, THREE.Group>;
}

function buildBody(level: (m: MuscleId) => Level, track: (o: { geometry?: THREE.BufferGeometry; material?: THREE.Material }) => void) {
  const skin = new THREE.MeshStandardMaterial({ color: '#4a4a54', roughness: 0.55, metalness: 0.02 });
  const plain = new THREE.MeshStandardMaterial({ color: '#5a5a65', roughness: 0.48, metalness: 0.02 });
  const red = new THREE.Color(ANATOMY.red);
  const matFor = (m: MuscleId | null) => {
    const l = m ? level(m) : undefined;
    if (!l) return plain;
    const c = l === 'p' ? red : new THREE.Color('#5a5a65').lerp(red, 0.45);
    const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.02, emissive: c.clone().multiplyScalar(l === 'p' ? 0.18 : 0.06) });
    track({ material: mat });
    return mat;
  };
  track({ material: skin }); track({ material: plain });
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  track({ geometry: sphere });

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const blob = (parent: THREE.Object3D, pos: THREE.Vector3, scale: THREE.Vector3, mat: THREE.Material) => {
    const m = new THREE.Mesh(sphere, mat);
    m.position.copy(pos); m.scale.copy(scale); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  };
  // Muscles are flattened against the body (depth × 0.72) so they read as bellies on the limb, not balloons.
  const muscle = (parent: THREE.Object3D, id: MuscleId | null, pos: THREE.Vector3, scale: THREE.Vector3) =>
    blob(parent, pos, V(scale.x, scale.y, scale.z * 0.72), matFor(id));
  /** Tapered limb along -Y from the joint: radii sampled evenly from top to bottom. */
  const limb = (parent: THREE.Object3D, len: number, radii: number[]) => {
    const pts = radii.map((r, i) => new THREE.Vector2(r, -(len * i) / (radii.length - 1)));
    const geo = new THREE.LatheGeometry(pts, 28);
    track({ geometry: geo });
    const m = new THREE.Mesh(geo, skin); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    blob(parent, V(0, 0, 0), V(radii[0], radii[0], radii[0]), skin);
    blob(parent, V(0, -len, 0), V(radii[radii.length - 1], radii[radii.length - 1], radii[radii.length - 1]), skin);
  };

  const root = new THREE.Group(); // pelvis
  const j: Record<string, THREE.Group> = {};
  // Torso core
  const spine = j.spine = group(root, 0, 0.05, 0);
  blob(root, V(0, 0, 0), V(0.16, 0.11, 0.11), skin);
  blob(spine, V(0, 0.15, 0.005), V(0.145, 0.17, 0.1), skin);
  blob(spine, V(0, 0.36, 0), V(0.185, 0.17, 0.118), skin);
  // Torso muscles (front = +Z)
  for (const s of [-1, 1]) {
    muscle(spine, 'chest', V(0.078 * s, 0.375, 0.088), V(0.082, 0.062, 0.042));
    muscle(spine, 'abs', V(0.118 * s, 0.17, 0.055), V(0.042, 0.115, 0.052)); // obliques
    muscle(spine, 'back', V(0.122 * s, 0.31, -0.055), V(0.058, 0.135, 0.052)); // lats
    muscle(spine, 'back', V(0.042 * s, 0.15, -0.088), V(0.036, 0.125, 0.03)); // erectors
    for (const y of [0.08, 0.16, 0.24]) muscle(spine, 'abs', V(0.033 * s, y, 0.093), V(0.03, 0.037, 0.016));
    muscle(root, 'glutes', V(0.08 * s, -0.04, -0.082), V(0.082, 0.078, 0.062));
    muscle(root, 'abductors', V(0.142 * s, -0.03, 0.02), V(0.036, 0.062, 0.042));
  }
  muscle(spine, 'back', V(0, 0.49, -0.05), V(0.135, 0.07, 0.05)); // traps
  // Neck and head
  const neck = j.neck = group(spine, 0, 0.5, 0);
  limb(neck, 0.1, [0.05, 0.048]);
  neck.rotation.x = Math.PI; // neck limb points up
  const head = j.head = group(spine, 0, 0.6, 0);
  blob(head, V(0, 0.1, 0.012), V(0.095, 0.118, 0.106), skin);
  // Arms and legs, mirrored
  for (const [side, s] of [['R', 1], ['L', -1]] as const) {
    const sh = j[`shoulder${side}`] = group(spine, 0.19 * s, 0.45, 0);
    limb(sh, 0.3, [0.056, 0.054, 0.05, 0.042]);
    muscle(sh, 'shoulders', V(0.006 * s, -0.025, 0), V(0.066, 0.078, 0.066));
    muscle(sh, 'biceps', V(0, -0.16, 0.03), V(0.043, 0.102, 0.039));
    muscle(sh, 'triceps', V(0, -0.14, -0.035), V(0.046, 0.112, 0.039));
    const el = j[`elbow${side}`] = group(sh, 0, -0.3, 0);
    limb(el, 0.27, [0.044, 0.046, 0.036, 0.026]);
    muscle(el, 'forearms', V(0, -0.09, 0.006), V(0.044, 0.102, 0.038));
    const hand = j[`hand${side}`] = group(el, 0, -0.27, 0);
    blob(hand, V(0, -0.05, 0), V(0.032, 0.056, 0.017), skin);
    const hip = j[`hip${side}`] = group(root, 0.092 * s, -0.06, 0);
    limb(hip, 0.44, [0.09, 0.086, 0.07, 0.05]);
    muscle(hip, 'quads', V(0, -0.2, 0.04), V(0.072, 0.18, 0.056));
    muscle(hip, 'quads', V(-0.03 * s, -0.34, 0.032), V(0.036, 0.062, 0.04)); // vastus medialis
    muscle(hip, 'hamstrings', V(0, -0.21, -0.045), V(0.063, 0.17, 0.05));
    muscle(hip, 'adductors', V(-0.036 * s, -0.13, 0), V(0.036, 0.12, 0.046));
    const knee = j[`knee${side}`] = group(hip, 0, -0.44, 0);
    limb(knee, 0.43, [0.05, 0.058, 0.042, 0.03]);
    muscle(knee, 'calves', V(0, -0.12, -0.04), V(0.049, 0.102, 0.046));
    muscle(knee, null, V(0.004 * s, -0.18, 0.034), V(0.026, 0.12, 0.021)); // tibialis
    const foot = j[`foot${side}`] = group(knee, 0, -0.43, 0);
    blob(foot, V(0, -0.025, 0.07), V(0.046, 0.032, 0.112), skin);
  }
  return { root, j } as Rig;
}

// ---------- posing helpers ----------
const DOWN = V(0, -1, 0);
const tmpQ = new THREE.Quaternion();
/** Point a limb group's length (its local -Y) along a world direction. */
function aim(g: THREE.Object3D, worldDir: THREE.Vector3) {
  g.parent!.getWorldQuaternion(tmpQ);
  const local = worldDir.clone().normalize().applyQuaternion(tmpQ.invert());
  g.quaternion.setFromUnitVectors(DOWN, local);
}
/** Give a group a fixed world orientation (e.g. feet flat on the floor). */
function setWorldQuat(g: THREE.Object3D, q: THREE.Quaternion) {
  g.parent!.getWorldQuaternion(tmpQ);
  g.quaternion.copy(tmpQ.invert().multiply(q));
}
const mix = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t).normalize();

// ---------- exercise scenes ----------
interface Scene3D { pose: (t: number) => void; camera: [number, number, number]; target: [number, number, number] }

function benchPress(scene: THREE.Scene, rig: Rig, track: (o: { geometry?: THREE.BufferGeometry; material?: THREE.Material }) => void): Scene3D {
  const { root, j } = rig;
  const metal = new THREE.MeshStandardMaterial({ color: '#636366', roughness: 0.35, metalness: 0.6 });
  const pad = new THREE.MeshStandardMaterial({ color: '#232328', roughness: 0.8 });
  track({ material: metal }); track({ material: pad });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const geo = new THREE.BoxGeometry(w, h, d); track({ geometry: geo });
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  };
  // Bench along Z: head end at -Z.
  box(0.3, 0.06, 1.15, pad, 0, 0.42, -0.2);
  for (const z of [-0.65, 0.25]) box(0.06, 0.39, 0.06, metal, 0, 0.195, z);
  // Barbell across X, follows the hands.
  const bar = new THREE.Group(); scene.add(bar);
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, 1.7, 16); track({ geometry: shaft });
  const plateGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 40); track({ geometry: plateGeo });
  const s = new THREE.Mesh(shaft, metal); s.rotation.z = Math.PI / 2; s.castShadow = true; bar.add(s);
  for (const x of [-0.66, -0.61, 0.61, 0.66]) { const p = new THREE.Mesh(plateGeo, metal); p.rotation.z = Math.PI / 2; p.position.x = x; p.castShadow = true; bar.add(p); }

  // Lying on the back: body local +Y (head) → world -Z, local +Z (front) → world +Y.
  root.rotation.x = -Math.PI / 2;
  root.position.set(0, 0.565, 0);
  const up = V(0, 1, 0);
  const flat = new THREE.Quaternion();
  return {
    camera: [1.75, 1.95, 0.85], target: [0, 0.6, -0.1],
    pose: (t) => {
      // t = 0 lockout, 1 bar on the chest
      for (const [side, sx] of [['R', 1], ['L', -1]] as const) {
        aim(j[`shoulder${side}`], mix(V(0.14 * sx, 1, 0.12), V(0.86 * sx, -0.34, 0.5), t));
        aim(j[`elbow${side}`], mix(V(0.04 * sx, 1, 0), V(0.04 * sx, 1, 0.06), t)); // forearms stay vertical under the bar
        setWorldQuat(j[`hand${side}`], new THREE.Quaternion().setFromUnitVectors(DOWN, up));
        aim(j[`hip${side}`], V(0.12 * sx, -0.3, 1));
        aim(j[`knee${side}`], V(0.02 * sx, -1, 0.12));
        setWorldQuat(j[`foot${side}`], flat);
      }
      root.updateMatrixWorld(true);
      const a = new THREE.Vector3(), b = new THREE.Vector3();
      j.handR.getWorldPosition(a); j.handL.getWorldPosition(b);
      bar.position.copy(a.add(b).multiplyScalar(0.5)).add(V(0, 0.035, 0));
    },
  };
}

// Keep in sync with src/animation/has3d.ts (checked by tests/animation.test.ts).
export const SCENES: Record<string, typeof benchPress> = { 'bench-press': benchPress };

// ---------- component ----------
export default function Exercise3D({ exercise, className = '' }: { exercise: Exercise; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    const make = SCENES[exercise.id];
    if (!el || !make) return;
    const owned: { geometry?: THREE.BufferGeometry; material?: THREE.Material }[] = [];
    const track = (o: { geometry?: THREE.BufferGeometry; material?: THREE.Material }) => { owned.push(o); };

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#b9bdcc', '#17171c', 1.7));
    const key = new THREE.DirectionalLight('#ffffff', 3);
    key.position.set(1.6, 3.2, 2.2); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4;
    Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 8 });
    scene.add(key);
    const rim = new THREE.DirectionalLight('#c8d2ff', 1.1); rim.position.set(-2, 1.6, -2.4); scene.add(rim);
    const floorGeo = new THREE.PlaneGeometry(6, 6); track({ geometry: floorGeo });
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.4 }); track({ material: floorMat });
    const floor = new THREE.Mesh(floorGeo, floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    const levels = new Map<MuscleId, Level>([...exercise.secondary.map((m) => [m, 's'] as [MuscleId, Level]), [exercise.primary, 'p']]);
    const rig = buildBody((m) => levels.get(m), track);
    scene.add(rig.root);
    const view = make(scene, rig, track);
    const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 20);
    camera.position.set(...view.camera);
    camera.lookAt(...view.target);

    const resize = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 225;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let visible = true, raf = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.01 });
    io.observe(el);
    const start = performance.now();
    const frame = (now: number) => {
      if (visible) {
        view.pose(still ? 0.6 : repPhase((now - start) / 2600));
        renderer.render(scene, camera);
      }
      raf = still ? 0 : requestAnimationFrame(frame);
    };
    if (still) frame(performance.now()); else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      for (const o of owned) { o.geometry?.dispose(); o.material?.dispose(); }
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [exercise]);
  return <div ref={host} className={className} role="img" aria-label={`${exercise.name}: 3D animated demonstration`} />;
}
