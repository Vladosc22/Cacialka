import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelUrl from '../three/model/Superhero_Male_FullBody.gltf?url';

/** Development-only page (/#/dev/model): loads the base model and reports its skeleton for calibration. */
export default function ModelLab() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(800, 600); renderer.setPixelRatio(1); el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#cfd3de', '#1d1d22', 2.2));
    const key = new THREE.DirectionalLight('#ffffff', 1.8); key.position.set(-2, 4, 3); scene.add(key);
    const camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.05, 50);
    new GLTFLoader().load(modelUrl, (gltf) => {
      const model = gltf.scene;
      scene.add(model);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const info: Record<string, unknown> = { box: { min: box.min.toArray(), max: box.max.toArray() } };
      const bones: Record<string, unknown> = {};
      model.traverse((o) => {
        if ((o as THREE.Bone).isBone) {
          const p = o.getWorldPosition(new THREE.Vector3());
          const q = o.getWorldQuaternion(new THREE.Quaternion());
          const yAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(q), zAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
          bones[o.name] = { p: p.toArray().map((v) => +v.toFixed(3)), y: yAxis.toArray().map((v) => +v.toFixed(2)), z: zAxis.toArray().map((v) => +v.toFixed(2)), parent: o.parent?.name };
        }
        if ((o as THREE.Mesh).isMesh) info[`mesh:${o.name}`] = ((o as THREE.Mesh).material as THREE.Material).name;
      });
      (window as unknown as Record<string, unknown>).__model = { info, bones };
      const c = box.getCenter(new THREE.Vector3());
      camera.position.set(c.x + 1.2, c.y + 0.3, c.z + 4.2); camera.lookAt(c);
      renderer.render(scene, camera);
    });
    return () => { renderer.dispose(); renderer.domElement.remove(); };
  }, []);
  return <div ref={ref} />;
}
