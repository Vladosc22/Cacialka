import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { Exercise } from '../db/types';
import { MuscleFigure } from './Body';
import { photosFor } from '../data/photos';
import { hasAnimation } from '../animation/library';
import { has3D, poster3D } from './Anim3D';
import { ExerciseAnimation } from './ExerciseAnimation';

// ---------- Toasts & confirm dialog ----------

type Tone = 'info' | 'good' | 'bad';
interface Toast { id: number; text: string; tone: Tone }
interface ConfirmOpts { title: string; body?: string; confirm?: string; danger?: boolean }

const ToastCtx = createContext<(text: string, tone?: Tone) => void>(() => {});
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useToast = () => useContext(ToastCtx);
export const useConfirm = () => useContext(ConfirmCtx);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const toast = useCallback((text: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), []);
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null); };

  return (
    <ToastCtx.Provider value={toast}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+12px)]" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} role="status" className={`anim-toast max-w-sm rounded-2xl px-4 py-3 text-[15px] font-medium shadow-2xl shadow-black/60 ${t.tone === 'good' ? 'bg-good text-black' : t.tone === 'bad' ? 'bg-bad text-white' : 'bg-white text-black'}`}>
              {t.text}
            </div>
          ))}
        </div>
        {dlg && (
          <div className="anim-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6" onClick={() => close(false)}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" className="w-full max-w-sm rounded-2xl bg-card2 p-5" onClick={(e) => e.stopPropagation()}>
              <h2 id="dlg-title" className="text-[17px] font-semibold">{dlg.title}</h2>
              {dlg.body && <p className="mt-2 text-[15px] leading-snug text-muted">{dlg.body}</p>}
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button className="btn bg-bad text-white" onClick={() => close(false)}>No</button>
                <button className="btn bg-good text-black" onClick={() => close(true)}>Yes{dlg.confirm ? `, ${dlg.confirm.toLowerCase()}` : ''}</button>
              </div>
            </div>
          </div>
        )}
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}

// ---------- Sheet (bottom sheet on phones, centered modal on wide screens) ----------

export function Sheet({ open, onClose, title, children, full, footer }: {
  open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; full?: boolean; footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="anim-fade fixed inset-0 z-[60] flex items-end justify-center bg-black/60 md:items-center md:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={`anim-sheet flex w-full flex-col overflow-hidden rounded-t-[22px] bg-[#141417] md:max-w-lg md:rounded-[22px] ${full ? 'h-[92dvh] md:h-[80vh]' : 'max-h-[88dvh]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-white/20 md:hidden" />
        {title && (
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-1 pt-2">
            <h2 className="truncate text-[17px] font-semibold">{title}</h2>
            <button className="icon-btn -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-2">{children}</div>
        {footer && <div className="shrink-0 border-t border-line/60 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">{footer}</div>}
        {!footer && <div className="pb-safe shrink-0" />}
      </div>
    </div>
  );
}

/** Row button used inside action sheets. */
export function SheetAction({ icon, children, onClick, danger }: { icon?: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[16px] active:bg-white/5 ${danger ? 'text-bad' : 'text-white'}`}>
      {icon && <span className={danger ? 'text-bad' : 'text-muted'}>{icon}</span>}
      {children}
    </button>
  );
}

// ---------- Layout bits ----------

export function PageHeader({ title, left, right, sub, wide }: { title: ReactNode; left?: ReactNode; right?: ReactNode; sub?: ReactNode; wide?: boolean }) {
  return (
    <header className="pt-safe sticky top-0 z-30 bg-bg/95 backdrop-blur-xl">
      <div className={`mx-auto flex h-14 items-center gap-1 px-2 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
        {left}
        <h1 className={`min-w-0 flex-1 truncate text-[22px] font-bold tracking-[-0.02em] ${left ? '' : 'pl-2'}`}>{title}</h1>
        <div className="flex items-center">{right}</div>
      </div>
      {sub}
    </header>
  );
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <main className={`mx-auto w-full px-4 pb-8 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>{children}</main>;
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && <div className="mb-3 text-faint">{icon}</div>}
      <p className="text-[16px] font-semibold">{title}</p>
      {body && <p className="mt-1 max-w-xs text-[14px] leading-snug text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, className = '' }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div role="tablist" className={`flex rounded-xl bg-card2 p-1 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-11 flex-1 rounded-lg text-[14px] font-medium transition-colors duration-150 ${value === o.value ? 'bg-white/15 text-white' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[13px] text-muted">{label}</div>
      <div className="mt-0.5 truncate text-[20px] font-semibold tabular-nums tracking-[-0.01em]">{value}</div>
      {sub && <div className="truncate text-[12px] text-faint">{sub}</div>}
    </div>
  );
}

/** Picture source for an exercise: the user's own image, then the bundled photo, else none (muscle map). */
export const artSrc = (ex: Exercise | undefined) => ex?.image ?? (ex ? photosFor(ex.id)[0] ?? (has3D(ex) ? poster3D(ex.id) : undefined) : undefined);

/** Exercise picture: the user's own image, a real photo of the movement, or the generated muscle illustration. */
export function ExerciseArt({ ex, className = '', crop, figureClass, compact }: { ex: Exercise | undefined; className?: string; crop?: 'upper' | 'lower' | 'full'; figureClass?: string; compact?: boolean }) {
  if (!ex) return <div className={className} />;
  const src = artSrc(ex);
  if (src) return <img src={src} alt="" loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />;
  if (hasAnimation(ex.id)) return <ExerciseAnimation exercise={ex} play={false} compact={compact} className={`h-full w-full ${className}`} />;
  return <MuscleFigure primary={[ex.primary]} secondary={ex.secondary} className={figureClass ?? className} crop={crop} />;
}

export function Thumb({ ex, size = 40 }: { ex: Exercise | undefined; size?: number }) {
  return (
    <div className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card2" style={{ width: size, height: size }}>
      <ExerciseArt ex={ex} figureClass="h-[88%] w-[88%]" compact />
    </div>
  );
}

/** Start and finish photos cross-fading, so the movement reads at a glance. Static under reduced motion. */
export function PhotoLoop({ srcs, alt, className = '' }: { srcs: string[]; alt: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <img src={srcs[0]} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      {srcs[1] && <img src={srcs[1]} alt="" className="photo-loop absolute inset-0 h-full w-full object-cover" />}
    </div>
  );
}

export function Section({ title, right, children, className = 'mt-7' }: { title: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-2.5 flex items-center justify-between gap-2"><h2 className="h-section">{title}</h2>{right}</div>
      {children}
    </section>
  );
}
