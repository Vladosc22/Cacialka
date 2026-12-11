import { useEffect } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelUrl from '../three/model/Superhero_Male_FullBody.gltf?url';
import normalUrl from '../three/model/T_Superhero_Male_Normal.png?url';
import { useData } from '../lib/data';
import { createHumanScene, prepareHuman } from '../three/human3d';
import { repPhase } from '../animation/rig';
import { ANIMATIONS } from '../animation/library';

/**
 * Development-only page (/#/dev/render3d) used by scripts/render-3d.mjs to pre-render the looping 3D sprites.
 * window.__r3d.render(id) → { sprite, poster } as data URLs (WebP), frames laid out in a COLS × ROWS grid.
 */
export const SPRITE = { cols: 6, rows: 7, w: 540, h: 405, posterW: 360, posterH: 270 };

export default function Render3D() {
  const { exercises } = useData();
  useEffect(() => {
    let cancelled = false;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SPRITE.w, SPRITE.h, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    document.body.appendChild(renderer.domElement);
    (async () => {
      const gltf = await new GLTFLoader().loadAsync(modelUrl);
      const normal = await new THREE.TextureLoader().loadAsync(normalUrl);
      normal.flipY = false; normal.colorSpace = THREE.NoColorSpace;
      const prepared = prepareHuman(gltf.scene);
      if (cancelled) return;
      const toWebp = (c: HTMLCanvasElement, q: number) => new Promise<string>((res) => c.toBlob((b) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b!); }, 'image/webp', q));
      (window as unknown as Record<string, unknown>).__r3d = {
        ids: () => exercises.filter((e) => !e.custom && e.id in ANIMATIONS).map((e) => e.id),
        seconds: () => Object.fromEntries(Object.entries(ANIMATIONS).map(([id, a]) => [id, a.seconds ?? 2.6])),
        frame: async (id: string, t: number, debug = false) => {
          const ex = exercises.find((e) => e.id === id)!;
          const sc = createHumanScene(prepared, normal, ex, SPRITE.w / SPRITE.h, debug)!;
          sc.setT(t); renderer.render(sc.scene, sc.camera);
          const url = renderer.domElement.toDataURL('image/png');
          sc.dispose();
          return url;
        },
        render: async (id: string, seconds = 2.6) => {
          const ex = exercises.find((e) => e.id === id)!;
          const sc = createHumanScene(prepared, normal, ex, SPRITE.w / SPRITE.h);
          if (!sc) return null;
          const n = SPRITE.cols * SPRITE.rows;
          const sheet = Object.assign(document.createElement('canvas'), { width: SPRITE.w * SPRITE.cols, height: SPRITE.h * SPRITE.rows });
          const ctx = sheet.getContext('2d')!;
          for (let i = 0; i < n; i++) {
            sc.setT(repPhase(i / n));
            renderer.render(sc.scene, sc.camera);
            ctx.drawImage(renderer.domElement, (i % SPRITE.cols) * SPRITE.w, Math.floor(i / SPRITE.cols) * SPRITE.h);
          }
          // Poster for cards and thumbnails: the finish position.
          sc.setT(1); renderer.render(sc.scene, sc.camera);
          const poster = Object.assign(document.createElement('canvas'), { width: SPRITE.posterW, height: SPRITE.posterH });
          poster.getContext('2d')!.drawImage(renderer.domElement, 0, 0, SPRITE.posterW, SPRITE.posterH);
          sc.dispose();
          return { sprite: await toWebp(sheet, 0.8), poster: await toWebp(poster, 0.85), seconds, layout: SPRITE };
        },
      };
    })();
    return () => { cancelled = true; renderer.dispose(); renderer.domElement.remove(); };
  }, [exercises]);
  return <p className="p-4 text-muted">3D render tool</p>;
}
