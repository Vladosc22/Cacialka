import { useEffect, useState, useSyncExternalStore } from 'react';

/** Rest timer: one global countdown, kept in localStorage so it survives a reload mid-rest. */
export interface RestState { endAt: number; duration: number }

const KEY = 'cacialka-rest';
const subs = new Set<() => void>();
let state: RestState | null = load();

function load(): RestState | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RestState | null;
    return s && s.endAt > Date.now() ? s : null;
  } catch { return null; }
}

function set(s: RestState | null) {
  state = s;
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* storage blocked: timer still runs in memory */ }
  subs.forEach((f) => f());
}

export const rest = {
  start(sec: number) { unlockAudio(); set({ endAt: Date.now() + sec * 1000, duration: sec }); },
  add(delta: number) {
    if (!state) return;
    const endAt = state.endAt + delta * 1000;
    set(endAt <= Date.now() ? null : { endAt, duration: Math.max(1, state.duration + delta) });
  },
  skip() { set(null); },
};

const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
export const useRest = () => useSyncExternalStore(subscribe, () => state);

/** Re-render every `ms` while `active`. */
export function useNow(active = true, ms = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return now;
}

// iOS only plays Web Audio after a user gesture, so the context is created when a rest starts (from a tap).
let ctx: AudioContext | null = null;
function unlockAudio() {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* no audio support */ }
}

/** System notification for when the app is in the background (needs permission; on iPhone only for the Home Screen app). */
export async function notifyRestOver() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const opts = { body: 'Time for your next set.', tag: 'rest', icon: './icon-192.png' };
    if (reg) await reg.showNotification('Rest over', opts);
    else new Notification('Rest over', opts);
  } catch { /* notifications unavailable */ }
}

export function alarm(sound: boolean) {
  try { navigator.vibrate?.([180, 90, 180]); } catch { /* not supported */ }
  if (!sound || !ctx) return;
  const t0 = ctx.currentTime;
  for (const [i, f] of [880, 1175].entries()) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.18);
    g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.18 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(t0 + i * 0.18);
    o.stop(t0 + i * 0.18 + 0.17);
  }
}
