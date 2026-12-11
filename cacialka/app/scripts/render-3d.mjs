// Pre-renders the looping 3D exercise "GIFs": public/anim3d/<id>.webp (sprite sheet) + <id>-poster.webp,
// and src/animation/anim3d.json (what exists, grid layout, loop length). Run: npm run render:3d [-- id1,id2]
// Uses the dev-only page /#/dev/render3d (src/pages/Render3D.tsx) in headless Chromium.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const PORT = 5197;
const only = process.argv[2]?.split(',').filter(Boolean);
mkdirSync('public/anim3d', { recursive: true });
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* already stopped */ } };
process.on('exit', stop);
for (let i = 0; i < 120; i++) { try { await fetch(`http://127.0.0.1:${PORT}/`); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${PORT}/#/dev/render3d`);
await page.waitForFunction(() => window.__r3d, null, { timeout: 120000 });
const ids = only ?? (await page.evaluate(() => window.__r3d.ids()));
const specSeconds = JSON.parse(await page.evaluate(() => JSON.stringify(window.__r3d.seconds())));
const manifestPath = 'src/animation/anim3d.json';
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { layout: null, items: {} };

for (const [n, id] of ids.entries()) {
  const t0 = Date.now();
  const out = await page.evaluate(([id, s]) => window.__r3d.render(id, s), [id, specSeconds[id] ?? 2.6]);
  if (!out) { console.log(`skip ${id} (no animation)`); continue; }
  const sprite = Buffer.from(out.sprite.split(',')[1], 'base64');
  const poster = Buffer.from(out.poster.split(',')[1], 'base64');
  writeFileSync(`public/anim3d/${id}.webp`, sprite);
  writeFileSync(`public/anim3d/${id}-poster.webp`, poster);
  manifest.layout = out.layout;
  manifest.items[id] = { seconds: out.seconds };
  console.log(`${n + 1}/${ids.length} ${id}: ${(sprite.length / 1024).toFixed(0)} KB sprite, ${(poster.length / 1024).toFixed(0)} KB poster, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
if (errors.length) console.log('page errors:', errors);
await browser.close();
stop();
