import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { GripVertical } from 'lucide-react';
import { Sheet } from './ui';

interface Item { id: string; label: string }

/** Drag the handles to reorder; the order is saved when "Done" is tapped. */
export function ReorderSheet({ open, items, onClose, onDone }: { open: boolean; items: Item[]; onClose: () => void; onDone: (ids: string[]) => void }) {
  const [list, setList] = useState(items);
  const [drag, setDrag] = useState<{ id: string; dy: number } | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());
  const startY = useRef(0);
  useEffect(() => { if (open) setList(items); }, [open]); // reset only when reopened, not on every live update

  const move = (id: string, by: -1 | 1) => setList((l) => {
    const i = l.findIndex((x) => x.id === id), j = i + by;
    if (j < 0 || j >= l.length) return l;
    const next = [...l];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  const onDown = (id: string) => (e: PointerEvent) => {
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* capture unsupported: moves still arrive on the handle */ }
    startY.current = e.clientY;
    setDrag({ id, dy: 0 });
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    let dy = e.clientY - startY.current;
    const i = list.findIndex((x) => x.id === drag.id);
    // Swap with a neighbour once the row is dragged past half of it.
    const neighbour = list[i + (dy > 0 ? 1 : -1)];
    const el = neighbour && rows.current.get(neighbour.id);
    if (el && Math.abs(dy) > el.offsetHeight / 2) {
      move(drag.id, dy > 0 ? 1 : -1);
      startY.current += dy > 0 ? el.offsetHeight : -el.offsetHeight;
      dy = e.clientY - startY.current;
    }
    setDrag({ id: drag.id, dy });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Reorder exercises" footer={<button className="btn-primary w-full" onClick={() => onDone(list.map((x) => x.id))}>Done</button>}>
      <ul className="space-y-1.5" aria-label="Exercise order">
        {list.map((it, i) => (
          <li
            key={it.id}
            ref={(el) => { if (el) rows.current.set(it.id, el); else rows.current.delete(it.id); }}
            style={drag?.id === it.id ? { transform: `translateY(${drag.dy}px)` } : undefined}
            className={`relative flex h-12 items-center gap-2 rounded-xl bg-card2 pl-3 ${drag?.id === it.id ? 'z-10 shadow-2xl shadow-black/60 ring-1 ring-accent' : 'transition-transform duration-150'}`}
          >
            <span className="w-5 text-[13px] tabular-nums text-faint">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{it.label}</span>
            <button
              className="flex h-12 w-12 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
              aria-label={`Drag ${it.label}. Arrow keys move it.`}
              onPointerDown={onDown(it.id)}
              onPointerMove={onMove}
              onPointerUp={() => setDrag(null)}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); move(it.id, e.key === 'ArrowUp' ? -1 : 1); } }}
            >
              <GripVertical size={20} />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
