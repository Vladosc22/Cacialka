import type { MuscleId } from '../db/types';
import { MUSCLE_LABEL } from '../db/types';

/**
 * Front/back anatomical figure drawn as SVG. Every region is drawn once for the
 * right half of the body (x ≥ 100) and mirrored, so both sides always match.
 * Regions sit on a full-body silhouette; dark strokes between them read as muscle separations.
 */
type View = 'front' | 'back';
export interface Region { group: MuscleId; d: string }

// ~1/8.5 of body height and ~1/3 of shoulder width: realistic athletic proportions.
export const HEAD = 'M100,1 C111,1 118,9 118,21 C118,32 113,42 106,45.5 C103,47 97,47 94,45.5 C87,42 82,32 82,21 C82,9 89,1 100,1 Z';
const SILHOUETTE_HALF =
  'M100,40 L109,41 C109.5,47 110,52 111,56 C115,61 121,63 130,64 C146,65 156,75 157,92 C159,104 161,116 161,128 ' +
  'C162,141 163,151 164,160 C168,176 169,196 166,214 C168,224 168,238 162,246 C158,250 153,248 152,240 ' +
  'C150,230 150,222 151,214 C149,198 145,180 143,166 C141,158 139,150 138,140 C137,128 136,118 134,112 ' +
  'C132,124 130,140 128,156 C127,166 128,176 132,188 C136,200 138,214 138,230 C138,252 135,272 131,290 ' +
  'C130,300 131,310 132,322 C134,340 133,358 128,378 C127,386 127,392 130,398 C132,404 128,408 120,408 ' +
  'C114,408 112,404 113,398 C114,390 113,384 112,378 C109,360 108,340 110,320 C111,308 110,300 108,292 ' +
  'C105,272 103,250 103,226 C103,220 102,216 100,214 Z';

const DELTOID = 'M129,65 C144,64 155,73 156,90 C157,100 155,108 152,113 C146,104 140,97 134,92 C129,86 126,75 129,65 Z';
const FOREARM = 'M145,163 C153,158 162,163 165,174 C168,188 167,201 164,212 L153,212 C150,199 147,186 145,175 Z';
const UPPER_ARM = 'M138,104 C147,104 154,111 157,123 C159,135 158,147 154,157 C148,157 144,151 141,142 C138,131 136,116 138,104 Z';

export const FRONT: Region[] = [
  { group: 'forearms', d: FOREARM },
  { group: 'biceps', d: UPPER_ARM },
  { group: 'shoulders', d: DELTOID },
  { group: 'back', d: 'M110,56 C115,61 122,63 129,64 C122,67 115,68 110,66 Z' }, // upper traps
  { group: 'chest', d: 'M101,69 C110,66 122,67 132,73 C135,81 135,92 130,102 C123,110 110,112 101,108 Z' },
  { group: 'abs', d: 'M101,112 L115,112 C117,130 117,152 115,172 C113,186 108,197 101,202 Z' },
  { group: 'abs', d: 'M118,113 C124,113 129,117 130,125 C130,141 129,157 129,169 C126,177 122,183 118,186 C119,161 119,137 118,113 Z' }, // obliques
  { group: 'abductors', d: 'M131,188 C135,195 137,205 137,216 C136,222 134,226 132,228 C130,216 128,204 126,193 Z' },
  { group: 'adductors', d: 'M103,224 C107,224 111,229 112,240 C112,252 110,262 107,268 C104,258 103,242 103,224 Z' },
  { group: 'quads', d: 'M114,206 C123,199 132,205 136,221 C139,241 137,262 132,280 C129,288 125,292 120,293 C116,288 113,278 112,264 C110,244 110,222 114,206 Z' },
  { group: 'quads', d: 'M109,262 C112,272 116,284 120,293 C114,294 110,290 108,284 C107,277 107,269 109,262 Z' }, // vastus medialis
  { group: 'calves', d: 'M111,318 C116,312 122,314 124,322 C125,338 123,354 118,366 C114,362 111,350 110,338 C110,330 110,322 111,318 Z' },
  { group: 'calves', d: 'M126,320 C131,320 134,330 133,344 C132,356 129,366 126,372 C125,356 125,336 126,320 Z' },
];
export const FRONT_LINES = ['M101,129 L116,128', 'M101,147 L116,146', 'M101,165 L115,164', 'M124,212 C126,236 126,260 122,286'];

const BACK: Region[] = [
  { group: 'forearms', d: FOREARM },
  { group: 'triceps', d: UPPER_ARM },
  { group: 'back', d: 'M109,114 C117,110 125,110 132,111 C134,127 132,145 127,161 C122,173 115,181 110,187 C108,170 108,140 109,114 Z' }, // lats
  { group: 'back', d: 'M112,98 C118,88 126,81 133,82 C136,90 135,99 131,107 C125,111 117,109 112,103 Z' }, // infraspinatus / teres
  { group: 'back', d: 'M101,46 L109,47 C110,56 118,62 130,65 C124,74 116,84 110,96 C106,104 103,112 101,120 Z' }, // traps
  { group: 'shoulders', d: DELTOID },
  { group: 'back', d: 'M101,122 L106,118 C106,142 106,170 109,190 C110,196 108,200 104,202 L101,202 Z' }, // erectors
  { group: 'abductors', d: 'M112,193 C120,187 130,187 134,195 C130,199 122,201 114,201 Z' }, // glute medius
  { group: 'glutes', d: 'M101,205 C110,199 124,199 134,207 C139,217 138,231 131,239 C122,245 110,245 101,241 Z' },
  { group: 'hamstrings', d: 'M118,247 C126,247 133,249 136,257 C137,273 134,287 128,295 C124,293 121,285 120,273 C118,263 117,255 118,247 Z' },
  { group: 'hamstrings', d: 'M105,247 C110,247 114,249 116,255 C118,269 120,283 124,295 C116,295 110,289 107,277 C104,267 104,257 105,247 Z' },
  { group: 'calves', d: 'M110,312 C116,304 122,304 124,314 C125,330 122,346 117,356 C112,350 109,336 109,324 Z' },
  { group: 'calves', d: 'M126,314 C131,312 134,322 134,334 C133,346 129,354 124,358 C125,344 126,328 126,314 Z' },
];
const BACK_LINES = ['M117,358 C118,368 118,378 117,386'];

/** Which view shows a muscle best. */
export const BACK_MUSCLES: MuscleId[] = ['back', 'triceps', 'hamstrings', 'glutes', 'abductors'];
const LOWER: MuscleId[] = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'];

export interface BodyProps {
  view: View;
  fill: (m: MuscleId) => string;
  onSelect?: (m: MuscleId) => void;
  selected?: MuscleId | null;
  crop?: 'full' | 'upper' | 'lower';
  className?: string;
  base?: string;
  stroke?: string;
  title?: string;
}

const VIEWBOX = { full: '30 0 140 412', upper: '38 0 124 212', lower: '56 178 88 234' };

export function Body({ view, fill, onSelect, selected, crop = 'full', className, base = '#cfcfd4', stroke = '#0b0b0d', title }: BodyProps) {
  const regions = view === 'front' ? FRONT : BACK;
  const lines = view === 'front' ? FRONT_LINES : BACK_LINES;
  const half = (mirror: boolean) => (
    <g transform={mirror ? 'matrix(-1 0 0 1 200 0)' : undefined}>
      <path d={SILHOUETTE_HALF} fill={base} />
      {regions.map((r, i) => (
        <path
          key={i}
          d={r.d}
          fill={fill(r.group)}
          stroke={stroke}
          strokeWidth={1.1}
          strokeLinejoin="round"
          onClick={onSelect ? () => onSelect(r.group) : undefined}
          className={onSelect ? 'cursor-pointer transition-[fill] duration-200' : undefined}
          role={onSelect && !mirror ? 'button' : undefined}
          tabIndex={onSelect && !mirror ? 0 : undefined}
          aria-label={onSelect && !mirror ? MUSCLE_LABEL[r.group] : undefined}
          onKeyDown={onSelect && !mirror ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(r.group); } } : undefined}
        />
      ))}
      {lines.map((d) => <path key={d} d={d} fill="none" stroke={stroke} strokeWidth={0.9} strokeLinecap="round" />)}
      {selected && regions.filter((r) => r.group === selected).map((r, i) => (
        <path key={`s${i}`} d={r.d} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" pointerEvents="none" />
      ))}
    </g>
  );
  return (
    <svg viewBox={VIEWBOX[crop]} className={className} role={onSelect ? 'group' : 'img'} aria-label={title ?? `${view} muscle map`}>
      <path d={HEAD} fill={base} />
      {half(false)}
      {half(true)}
    </svg>
  );
}

/** Heat scale for the anatomy page: not trained → high. */
export const HEAT = ['#3a3a42', '#6b3a3a', '#b8443d', '#ff4d3f'];
export const PRIMARY_RED = '#ff453a';

/**
 * Dark anatomy style shared by the "Muscles this week" map and the exercise animations (one source of truth).
 * region: an untrained muscle; base: joints and silhouette behind the regions; seam: the gaps between muscles
 * (the card colour, so seams read as cuts rather than outlines); red: a worked muscle, assisting muscles use it at `assistOpacity`.
 */
export const ANATOMY = { region: HEAT[0], base: '#2a2a30', seam: '#18181c', red: PRIMARY_RED, assistOpacity: 0.4 } as const;
export const SECONDARY_RED = '#f29a92';
export const MUSCLE_GRAY = '#cfcfd4';

/** Small illustration used on exercise cards and muscle filter chips. */
export function MuscleFigure({ primary, secondary = [], className, view: forced, crop: forcedCrop }: {
  primary: MuscleId[]; secondary?: MuscleId[]; className?: string; view?: View; crop?: BodyProps['crop'];
}) {
  const main = primary[0];
  const view: View = forced ?? (main && BACK_MUSCLES.includes(main) ? 'back' : 'front');
  const crop = forcedCrop ?? (main && LOWER.includes(main) ? 'lower' : 'upper');
  return (
    <Body
      view={view}
      crop={crop}
      className={className}
      fill={(m) => (primary.includes(m) ? PRIMARY_RED : secondary.includes(m) ? SECONDARY_RED : MUSCLE_GRAY)}
      title={main ? `${MUSCLE_LABEL[main]} illustration` : undefined}
    />
  );
}
