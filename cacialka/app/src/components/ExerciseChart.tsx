import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ExerciseSessionPoint } from '../lib/stats';
import { formatDate } from '../lib/dates';
import { Segmented } from './ui';
import { useUnit } from '../lib/units';

type Metric = 'bestE1rm' | 'maxWeight' | 'maxReps' | 'volume';
const METRICS: { value: Metric; label: string }[] = [
  { value: 'bestE1rm', label: 'Est. 1RM' },
  { value: 'maxWeight', label: 'Weight' },
  { value: 'maxReps', label: 'Reps' },
  { value: 'volume', label: 'Volume' },
];

/** Progress over time for one exercise; one point per completed workout. */
export default function ExerciseChart({ points }: { points: ExerciseSessionPoint[] }) {
  const [metric, setMetric] = useState<Metric>('bestE1rm');
  const { u, show } = useUnit();
  const m = METRICS.find((x) => x.value === metric)!;
  const unit = metric === 'maxReps' ? 'reps' : u;
  const data = points.map((p) => ({ date: p.date, v: metric === 'maxReps' ? p[metric] : show(p[metric]) }));
  return (
    <div>
      <Segmented value={metric} onChange={setMetric} options={METRICS} className="mb-3" />
      {data.length < 2 ? (
        <p className="py-8 text-center text-[14px] text-muted">The chart appears after two workouts with this exercise.</p>
      ) : (
        <div className="h-48 w-full" aria-label={`${m.label} over time`}>
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
              <CartesianGrid stroke="#2e2e35" strokeDasharray="0" vertical={false} />
              <XAxis dataKey="date" tickFormatter={(d: string) => formatDate(d, { day: 'numeric', month: 'short' })} tick={{ fill: '#62626b', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
              <YAxis tick={{ fill: '#62626b', fontSize: 11 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} width={48} />
              <Tooltip
                contentStyle={{ background: '#232328', border: 'none', borderRadius: 12, color: '#fff' }}
                labelFormatter={(d) => formatDate(String(d))}
                formatter={(v) => [`${v} ${unit}`, m.label]}
                cursor={{ stroke: '#62626b' }}
              />
              <Line type="monotone" dataKey="v" stroke="#3d8bff" strokeWidth={2.2} dot={{ r: 3, fill: '#3d8bff', strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
