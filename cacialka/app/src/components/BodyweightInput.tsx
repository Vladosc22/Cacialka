import { useState } from 'react';
import { saveBodyweight } from '../lib/actions';
import { todayISO } from '../lib/dates';
import { useUnit } from '../lib/units';
import { useToast } from './ui';

/** Log today's bodyweight. One entry per day; logging again replaces today's. */
export function BodyweightInput({ className = '' }: { className?: string }) {
  const { u, toKg } = useUnit();
  const toast = useToast();
  const [val, setVal] = useState('');
  const save = async () => {
    const n = Number(val.replace(',', '.'));
    if (!Number.isFinite(n) || n < 20 || n > (u === 'lb' ? 900 : 400)) { toast(`Enter your weight in ${u}, e.g. ${u === 'lb' ? '172' : '78.5'}`, 'bad'); return; }
    setVal(''); // clear first so anything typed while saving isn't wiped
    await saveBodyweight(todayISO(), toKg(n));
    toast('Bodyweight logged', 'good');
  };
  return (
    <form className={`flex gap-2 ${className}`} onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <input className="input" inputMode="decimal" placeholder={`Today's weight (${u})`} value={val} onChange={(e) => setVal(e.target.value)} aria-label={`Today's bodyweight in ${u}`} />
      <button className="btn-primary shrink-0 px-5" disabled={!val.trim()}>Log</button>
    </form>
  );
}
