import { lazy, Suspense, useEffect } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ChartLine, ChevronUp, Dumbbell, House, LayoutGrid, User } from 'lucide-react';
import { useData } from './lib/data';
import { alarm, notifyRestOver, rest, useNow, useRest } from './lib/rest';
import { formatDuration } from './lib/dates';
import { APP_NAME } from './config';
import { useToast } from './components/ui';
import Home from './pages/Home';
import Workouts from './pages/Workouts';
import RoutineEditor from './pages/RoutineEditor';
import SessionDetail from './pages/SessionDetail';
import Library from './pages/Library';
import ExerciseDetail from './pages/ExerciseDetail';
import ExerciseEditor from './pages/ExerciseEditor';
import Logger from './pages/Logger';
import Summary from './pages/Summary';
import You from './pages/You';
import Journal from './pages/Journal';

// Charts (Recharts) are the heaviest dependency; load them only when Progress opens.
const Progress = lazy(() => import('./pages/Progress'));
// Dev-only page; the conditional lets the production build drop it entirely.
const AnimationGallery = import.meta.env.DEV ? lazy(() => import('./pages/AnimationGallery')) : null;
const ModelLab = import.meta.env.DEV ? lazy(() => import('./pages/ModelLab')) : null;
const Render3D = import.meta.env.DEV ? lazy(() => import('./pages/Render3D')) : null;

const NAV = [
  { to: '/', label: 'Home', icon: House },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/library', label: 'Library', icon: LayoutGrid },
  { to: '/progress', label: 'Progress', icon: ChartLine },
  { to: '/you', label: 'You', icon: User },
];

export default function App() {
  const { pathname } = useLocation();
  const immersive = pathname === '/workout' || pathname.startsWith('/summary');
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-dvh md:pl-60">
      <RestWatcher />
      {!immersive && <Sidebar />}
      <div className={immersive ? '' : 'pb-[calc(env(safe-area-inset-bottom)+128px)] md:pb-10'}>
        <Suspense fallback={<div className="flex h-60 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-accent" /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/workouts" element={<Workouts />} />
            <Route path="/routines/:id" element={<RoutineEditor />} />
            <Route path="/history/:id" element={<SessionDetail />} />
            <Route path="/library" element={<Library />} />
            <Route path="/library/new" element={<ExerciseEditor />} />
            <Route path="/library/:id" element={<ExerciseDetail />} />
            <Route path="/library/:id/edit" element={<ExerciseEditor />} />
            <Route path="/workout" element={<Logger />} />
            <Route path="/summary/:id" element={<Summary />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/you" element={<You />} />
            <Route path="/journal" element={<Journal />} />
            {AnimationGallery && <Route path="/dev/animations" element={<AnimationGallery />} />}
            {ModelLab && <Route path="/dev/model" element={<ModelLab />} />}
            {Render3D && <Route path="/dev/render3d" element={<Render3D />} />}
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
      </div>
      {!immersive && <ActiveWorkoutBar />}
      {!immersive && <BottomNav />}
    </div>
  );
}

function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-bg/[0.97] backdrop-blur-xl md:hidden" aria-label="Main">
      <div className="mx-auto flex max-w-lg pb-[max(env(safe-area-inset-bottom),6px)]">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${isActive ? 'text-white' : 'text-faint'}`}>
            <Icon size={23} strokeWidth={1.9} />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-white/[0.06] bg-bg px-3 py-6 md:flex" aria-label="Main">
      <NavLink to="/" className="mb-6 px-3 text-[19px] font-extrabold tracking-[0.08em]" title="Go to Home">{APP_NAME}</NavLink>
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `mb-1 flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium ${isActive ? 'bg-card2 text-white' : 'text-muted hover:text-white'}`}>
          <Icon size={20} strokeWidth={1.9} />
          {label}
        </NavLink>
      ))}
    </aside>
  );
}

function ActiveWorkoutBar() {
  const { active } = useData();
  const nav = useNavigate();
  const now = useNow(!!active, 1000);
  const r = useRest();
  if (!active) return null;
  return (
    <button
      onClick={() => nav('/workout')}
      className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),6px)+62px)] z-40 flex h-14 items-center gap-3 rounded-2xl bg-accent px-4 text-left shadow-2xl shadow-black/60 md:bottom-6 md:left-auto md:right-6 md:w-80"
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-semibold">{active.name}</div>
        <div className="text-[13px] tabular-nums text-white/80">
          {formatDuration(now - active.startedAt)}{r ? ` · Rest ${formatDuration(r.endAt - now)}` : ''}
        </div>
      </div>
      <span className="flex items-center gap-1 text-[14px] font-semibold">Resume <ChevronUp size={18} /></span>
    </button>
  );
}

/** Fires the rest alarm wherever the user is in the app. */
function RestWatcher() {
  const r = useRest();
  const { settings } = useData();
  const toast = useToast();
  useEffect(() => {
    if (!r) return;
    const t = setTimeout(() => {
      alarm(settings.restSound);
      if (settings.restNotify) void notifyRestOver();
      rest.skip();
      toast('Rest over — next set', 'good');
    }, Math.max(0, r.endAt - Date.now()));
    return () => clearTimeout(t);
  }, [r, settings.restSound, settings.restNotify, toast]);
  return null;
}
