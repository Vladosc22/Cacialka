import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, CircleHelp, LayoutGrid, List, Plus, Search, SlidersHorizontal, X, Check } from 'lucide-react';
import { useData } from '../lib/data';
import { toggleFavorite } from '../lib/actions';
import { EQUIPMENT, EXERCISE_TYPES, MUSCLES, MUSCLE_LABEL, PATTERNS, type Exercise, type MuscleId } from '../db/types';
import { MuscleFigure } from '../components/Body';
import { artSrc, Empty, ExerciseArt, PageHeader, PhotoLoop, Sheet, Thumb } from '../components/ui';
import { photosFor } from '../data/photos';

type Sort = 'name' | 'recent' | 'used';
interface Filters { equipment: string[]; type: string[]; pattern: string[]; secondary: boolean; sort: Sort }
const NO_FILTERS: Filters = { equipment: [], type: [], pattern: [], secondary: false, sort: 'name' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Library() {
  return <ExerciseBrowser mode="browse" />;
}

/** Full-screen picker used by the logger and the routine editor. */
export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void }) {
  if (!open) return null;
  return (
    <div className="anim-sheet fixed inset-0 z-[55] overflow-y-auto bg-bg">
      <ExerciseBrowser mode="pick" onClose={onClose} onPick={(ids) => { onPick(ids); onClose(); }} />
    </div>
  );
}

function ExerciseBrowser({ mode, onClose, onPick }: { mode: 'browse' | 'pick'; onClose?: () => void; onPick?: (ids: string[]) => void }) {
  const { exercises, favSet, ix } = useData();
  const nav = useNavigate();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [muscle, setMuscle] = useState<MuscleId | 'fav' | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [picked, setPicked] = useState<string[]>([]);
  const [info, setInfo] = useState<Exercise | null>(null);

  // Most recent use and use count per exercise, from completed workouts.
  const usage = useMemo(() => {
    const last = new Map<string, number>();
    const count = new Map<string, number>();
    for (const s of ix.completed) {
      for (const se of ix.sesBySession.get(s.id) ?? []) {
        if (!last.has(se.exerciseId)) last.set(se.exerciseId, s.startedAt);
        count.set(se.exerciseId, (count.get(se.exerciseId) ?? 0) + 1);
      }
    }
    return { last, count };
  }, [ix]);

  const recent = useMemo(
    () => [...usage.last.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => ix.exById.get(id)).filter((e): e is Exercise => !!e),
    [usage, ix],
  );

  const activeFilterCount = filters.equipment.length + filters.type.length + filters.pattern.length + (filters.secondary ? 1 : 0) + (filters.sort !== 'name' ? 1 : 0);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = exercises.filter((e) => {
      if (q && !`${e.name} ${MUSCLE_LABEL[e.primary]} ${e.equipment}`.toLowerCase().includes(q)) return false;
      if (muscle === 'fav' && !favSet.has(e.id)) return false;
      if (muscle && muscle !== 'fav' && e.primary !== muscle && !(filters.secondary && e.secondary.includes(muscle))) return false;
      if (filters.equipment.length && !filters.equipment.includes(e.equipment)) return false;
      if (filters.type.length && !filters.type.includes(e.type)) return false;
      if (filters.pattern.length && !filters.pattern.includes(e.pattern)) return false;
      return true;
    });
    if (filters.sort === 'recent') out = [...out].sort((a, b) => (usage.last.get(b.id) ?? 0) - (usage.last.get(a.id) ?? 0));
    if (filters.sort === 'used') out = [...out].sort((a, b) => (usage.count.get(b.id) ?? 0) - (usage.count.get(a.id) ?? 0));
    return out;
  }, [exercises, query, muscle, filters, favSet, usage]);

  const showRecent = !query && !muscle && activeFilterCount === 0 && recent.length > 0;
  const tap = (e: Exercise) => {
    if (mode === 'pick') setPicked((p) => (p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id]));
    else nav(`/library/${e.id}`);
  };
  const cardProps = { favSet, picked, onTap: tap, onInfo: setInfo, view };

  return (
    <>
      <PageHeader
        wide
        title={mode === 'pick' ? 'Add exercises' : 'Library'}
        left={mode === 'pick' ? <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={24} /></button> : undefined}
        right={
          <>
            <button className={`icon-btn ${searching ? 'bg-white/10' : ''}`} onClick={() => { setSearching((s) => !s); if (searching) setQuery(''); }} aria-label="Search"><Search size={22} /></button>
            <button className="icon-btn relative" onClick={() => setFilterOpen(true)} aria-label="Filters and sorting">
              <SlidersHorizontal size={21} />
              {activeFilterCount > 0 && <span className="absolute right-1 top-1 h-4 min-w-4 rounded-full bg-accent px-1 text-[10px] font-bold leading-4">{activeFilterCount}</span>}
            </button>
            {mode === 'browse' && <button className="icon-btn" onClick={() => nav('/library/new')} aria-label="Create exercise"><Plus size={24} /></button>}
          </>
        }
        sub={
          <div className="mx-auto max-w-5xl">
            {searching && (
              <div className="px-4 pb-2">
                <input autoFocus className="input" placeholder="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search exercises" />
              </div>
            )}
            <MuscleRow value={muscle} onChange={setMuscle} />
          </div>
        }
      />
      <main className={`mx-auto max-w-5xl px-3 ${mode === 'pick' ? 'pb-32' : 'pb-8'}`}>
        {showRecent && (
          <>
            <SectionHead title="Recently performed" right={<ViewToggle view={view} setView={setView} />} />
            <Cards list={recent} {...cardProps} />
          </>
        )}
        <SectionHead
          title={muscle === 'fav' ? 'Saved' : muscle ? MUSCLE_LABEL[muscle] : query ? 'Results' : 'All exercises'}
          right={!showRecent ? <ViewToggle view={view} setView={setView} /> : <span className="text-[13px] text-faint">{list.length}</span>}
        />
        {list.length ? <Cards list={list} {...cardProps} /> : (
          <Empty
            title={muscle === 'fav' ? 'No saved exercises' : 'Nothing matches'}
            body={muscle === 'fav' ? 'Tap the bookmark on any exercise to keep it here.' : 'Try another search or clear the filters.'}
            action={mode === 'browse' ? <button className="btn-secondary" onClick={() => nav('/library/new')}><Plus size={18} /> Create exercise</button> : undefined}
          />
        )}
      </main>

      {mode === 'pick' && picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-50 bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-6">
          <button className="btn-primary mx-auto flex w-full max-w-md" onClick={() => onPick?.(picked)}>
            Add {picked.length} exercise{picked.length > 1 ? 's' : ''}
          </button>
        </div>
      )}

      <FilterSheet open={filterOpen} onClose={() => setFilterOpen(false)} value={filters} onChange={setFilters} />
      <Sheet open={!!info} onClose={() => setInfo(null)} title={info?.name}>
        {info && (
          <div>
            <div className="mb-3 flex h-52 items-center justify-center overflow-hidden rounded-2xl bg-card">
              {photosFor(info.id).length > 0 && !info.image ? <PhotoLoop srcs={photosFor(info.id)} alt={`${info.name} demonstration`} className="h-full w-full" /> : <ExerciseArt ex={info} figureClass="h-full max-w-full" />}
            </div>
            <p className="text-[15px] leading-snug text-white/90">{info.description}</p>
            {info.instructions.length > 0 && (
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-snug text-muted">
                {info.instructions.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            )}
            <button className="btn-secondary mt-4 w-full" onClick={() => { const id = info.id; setInfo(null); onClose?.(); nav(`/library/${id}`); }}>Open exercise</button>
          </div>
        )}
      </Sheet>
    </>
  );
}

function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pb-3 pt-5">
      <h2 className="h-section">{title}</h2>
      {right}
    </div>
  );
}

function ViewToggle({ view, setView }: { view: 'grid' | 'list'; setView: (v: 'grid' | 'list') => void }) {
  return (
    <button className="icon-btn -mr-2" onClick={() => setView(view === 'grid' ? 'list' : 'grid')} aria-label={view === 'grid' ? 'Show as list' : 'Show as grid'}>
      {view === 'grid' ? <List size={20} /> : <LayoutGrid size={19} />}
    </button>
  );
}

function MuscleRow({ value, onChange }: { value: MuscleId | 'fav' | null; onChange: (v: MuscleId | 'fav' | null) => void }) {
  const toggle = (v: MuscleId | 'fav') => onChange(value === v ? null : v);
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2" role="toolbar" aria-label="Filter by muscle">
      <button onClick={() => toggle('fav')} aria-pressed={value === 'fav'} className={`flex w-[66px] shrink-0 flex-col items-center gap-1 rounded-xl py-1.5 ${value === 'fav' ? 'bg-white/10' : ''}`}>
        <span className="flex h-[52px] items-center"><Bookmark size={26} fill={value === 'fav' ? 'currentColor' : 'none'} /></span>
        <span className="text-[11px] text-muted">Saved</span>
      </button>
      {MUSCLES.map((m) => (
        <button key={m} onClick={() => toggle(m)} aria-pressed={value === m} className={`flex w-[66px] shrink-0 flex-col items-center gap-1 rounded-xl py-1.5 transition-colors ${value === m ? 'bg-white/10' : ''}`}>
          <MuscleFigure primary={[m]} className="h-[52px] w-[48px]" />
          <span className={`max-w-full truncate px-0.5 text-[11px] ${value === m ? 'text-white' : 'text-muted'}`}>{MUSCLE_LABEL[m]}</span>
        </button>
      ))}
    </div>
  );
}

function Cards({ list, view, favSet, picked, onTap, onInfo }: {
  list: Exercise[]; view: 'grid' | 'list'; favSet: Set<string>; picked: string[]; onTap: (e: Exercise) => void; onInfo: (e: Exercise) => void;
}) {
  if (view === 'list') {
    return (
      <div className="overflow-hidden rounded-2xl bg-card">
        {list.map((e) => {
          const sel = picked.includes(e.id);
          return (
            <div key={e.id} className="flex items-center gap-3 border-b border-line/50 px-3 py-2.5 last:border-0">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => onTap(e)}>
                <Thumb ex={e} size={48} />
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-medium">{e.name}</div>
                  <div className="text-[14px] text-muted">{MUSCLE_LABEL[e.primary]} · {cap(e.equipment)}</div>
                </div>
              </button>
              {sel ? <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent"><Check size={16} /></span> : <FavButton id={e.id} on={favSet.has(e.id)} />}
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {list.map((e) => {
        const sel = picked.includes(e.id);
        return (
          <div key={e.id} className={`relative overflow-hidden rounded-2xl bg-card2 transition-shadow duration-150 ${sel ? 'ring-2 ring-accent' : ''}`}>
            <button onClick={() => onTap(e)} className="block w-full text-left active:opacity-80" aria-label={e.name}>
              <div className={`relative flex aspect-[1/1] items-center justify-center bg-card ${artSrc(e) ? '' : 'pt-3'}`}>
                <ExerciseArt ex={e} figureClass="h-[86%] w-[86%]" />
                {artSrc(e) && <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent" />}
              </div>
              <div className="min-h-[76px] px-3 pb-3 pt-2.5">
                <div className="line-clamp-2 text-[15px] font-semibold leading-tight">{e.name}</div>
                <div className="mt-1 text-[13px] text-muted">{MUSCLE_LABEL[e.primary]}<span className="text-faint"> · {cap(e.equipment)}</span></div>
              </div>
            </button>
            <div className="absolute left-1 top-1">
              {sel ? <span className="m-2 flex h-7 w-7 items-center justify-center rounded-full bg-accent"><Check size={16} /></span> : <FavButton id={e.id} on={favSet.has(e.id)} />}
            </div>
            <button className="icon-btn absolute right-1 top-1 text-white/60" onClick={() => onInfo(e)} aria-label={`About ${e.name}`}><CircleHelp size={20} strokeWidth={1.6} /></button>
          </div>
        );
      })}
    </div>
  );
}

export function FavButton({ id, on }: { id: string; on: boolean }) {
  return (
    <button className="icon-btn text-white/80" onClick={(e) => { e.stopPropagation(); void toggleFavorite(id); }} aria-pressed={on} aria-label={on ? 'Remove from saved' : 'Save exercise'}>
      <Bookmark size={21} strokeWidth={1.7} fill={on ? 'currentColor' : 'none'} className={on ? 'text-accent' : ''} />
    </button>
  );
}

function FilterSheet({ open, onClose, value, onChange }: { open: boolean; onClose: () => void; value: Filters; onChange: (f: Filters) => void }) {
  const toggle = (key: 'equipment' | 'type' | 'pattern', v: string) =>
    onChange({ ...value, [key]: value[key].includes(v) ? value[key].filter((x) => x !== v) : [...value[key], v] });
  const group = (label: string, key: 'equipment' | 'type' | 'pattern', opts: readonly string[]) => (
    <div className="mb-5">
      <div className="label">{label}</div>
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => <button key={o} className={`chip ${value[key].includes(o) ? 'chip-on' : ''}`} aria-pressed={value[key].includes(o)} onClick={() => toggle(key, o)}>{cap(o)}</button>)}
      </div>
    </div>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Filter & sort" footer={
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-secondary" onClick={() => onChange(NO_FILTERS)}>Reset</button>
        <button className="btn-primary" onClick={onClose}>Show results</button>
      </div>
    }>
      <div className="mb-5">
        <div className="label">Sort by</div>
        <div className="flex flex-wrap gap-2">
          {([['name', 'Name'], ['recent', 'Recently performed'], ['used', 'Most used']] as [Sort, string][]).map(([v, l]) => (
            <button key={v} className={`chip ${value.sort === v ? 'chip-on' : ''}`} aria-pressed={value.sort === v} onClick={() => onChange({ ...value, sort: v })}>{l}</button>
          ))}
        </div>
      </div>
      {group('Equipment', 'equipment', EQUIPMENT)}
      {group('Exercise type', 'type', EXERCISE_TYPES)}
      {group('Movement pattern', 'pattern', PATTERNS)}
      <label className="flex items-center justify-between rounded-xl bg-card2 px-3 py-3 text-[15px]">
        Muscle filter includes secondary muscles
        <input type="checkbox" className="h-5 w-5 accent-[#3d8bff]" checked={value.secondary} onChange={(e) => onChange({ ...value, secondary: e.target.checked })} />
      </label>
    </Sheet>
  );
}
