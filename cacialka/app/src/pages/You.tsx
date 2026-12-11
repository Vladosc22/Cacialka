import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, Download, NotebookPen, RotateCcw, Trophy, Upload } from 'lucide-react';
import { useData } from '../lib/data';
import { applyWeeklyPlan, clearFutureSchedule, exportBackup, exportCSV, importBackup, resetAllData, setSetting } from '../lib/actions';
import { REST_OPTIONS, restLabel, todayISO } from '../lib/dates';
import { APP_NAME } from '../config';
import { Page, PageHeader, Section, Segmented, useConfirm, useToast } from '../components/ui';

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function You() {
  const { settings, ix, exercises, routines } = useData();
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null)); }, []);

  const onImport = async (file?: File) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text()) as unknown;
      if (!(await confirm({ title: 'Are you sure you want to replace all your data?', body: 'Everything on this device is replaced by the backup. Export a backup first if unsure.', confirm: 'Import', danger: true }))) return;
      await importBackup(json);
      toast('Backup imported', 'good');
    } catch (e) {
      toast(e instanceof SyntaxError ? 'That file is not valid JSON.' : (e as Error).message, 'bad');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <PageHeader title="You" />
      <Page>
        <div className="card divide-y divide-line/60">
          <Row to="/journal" icon={<NotebookPen size={20} />} label="Journal" hint="All training notes" />
          <Row to="/progress?tab=records" icon={<Trophy size={20} />} label="Personal records" />
          <Row to="/workouts?tab=calendar" icon={<CalendarDays size={20} />} label="Calendar" />
        </div>

        <Section title="Training">
          <div className="card divide-y divide-line/60">
            <Setting label="Weight unit" hint="History is kept in kg; switching only changes how weights show">
              <Segmented className="w-28" value={settings.unit} onChange={(v) => void setSetting('unit', v)} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
            </Setting>
            <Setting label="Weekly target" hint="Workouts per week for your streak">
              <div className="flex items-center gap-1">
                <button className="icon-btn bg-card2" onClick={() => void setSetting('weeklyTarget', Math.max(1, settings.weeklyTarget - 1))} aria-label="Fewer">−</button>
                <span className="w-6 text-center text-[16px] font-semibold tabular-nums">{settings.weeklyTarget}</span>
                <button className="icon-btn bg-card2" onClick={() => void setSetting('weeklyTarget', Math.min(7, settings.weeklyTarget + 1))} aria-label="More">+</button>
              </div>
            </Setting>
            <Setting label="Default rest" hint="For exercises added to an empty workout">
              <select className="input w-28 text-[15px]" value={settings.defaultRest} onChange={(e) => void setSetting('defaultRest', Number(e.target.value))} aria-label="Default rest">
                {REST_OPTIONS.filter(Boolean).map((s) => <option key={s} value={s}>{restLabel(s)}</option>)}
              </select>
            </Setting>
            <Setting label="Start rest timer on set completion">
              <Toggle on={settings.autoRest} onChange={(v) => void setSetting('autoRest', v)} label="Auto rest timer" />
            </Setting>
            <Setting label="Notify when rest ends" hint="While the app is in the background. On iPhone: Home Screen app, iOS 16.4+">
              <Toggle on={settings.restNotify} label="Rest notification" onChange={async (v) => {
                if (v) {
                  if (typeof Notification === 'undefined') { toast('Notifications need the Home Screen app on iPhone', 'bad'); return; }
                  if ((await Notification.requestPermission()) !== 'granted') { toast('Notifications are blocked in settings', 'bad'); return; }
                }
                void setSetting('restNotify', v);
              }} />
            </Setting>
            <Setting label="Sound when rest ends" hint="Vibrates too on Android">
              <Toggle on={settings.restSound} onChange={(v) => void setSetting('restSound', v)} label="Rest sound" />
            </Setting>
          </div>
        </Section>

        <Section title="Schedule">
          <p className="mb-3 text-[14px] leading-snug text-muted">Your plan: Upper 1 on Monday, Lower 1 Tuesday, Upper 2 Thursday, Lower 2 Friday. Wednesday and the weekend are rest.</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-secondary" onClick={async () => { await applyWeeklyPlan(8); toast('Plan scheduled for the next 8 weeks', 'good'); }}>Schedule 8 weeks</button>
            <button className="btn-secondary" onClick={async () => {
              if (await confirm({ title: 'Are you sure you want to clear the future schedule?', body: `Removes planned workouts and rest days from ${todayISO()} on. History is not touched.`, confirm: 'Clear', danger: true })) {
                await clearFutureSchedule();
                toast('Future schedule cleared');
              }
            }}>Clear future</button>
          </div>
        </Section>

        <Section title="Your data">
          <p className="mb-3 text-[14px] leading-snug text-muted">
            Everything is stored on this device, in this browser. Export a backup now and then — clearing Safari website data deletes it.
            {persisted === true && ' Storage is marked persistent.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-secondary" onClick={async () => { download(`cacialka-backup-${todayISO()}.json`, JSON.stringify(await exportBackup()), 'application/json'); toast('Backup exported', 'good'); }}><Download size={17} /> Backup (JSON)</button>
            <button className="btn-secondary" onClick={async () => { download(`cacialka-workouts-${todayISO()}.csv`, await exportCSV('kg'), 'text/csv'); toast('CSV exported', 'good'); }}><Download size={17} /> History (CSV)</button>
            <button className="btn-secondary col-span-2" onClick={() => fileRef.current?.click()}><Upload size={17} /> Import backup</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e.target.files?.[0])} />
          <p className="mt-3 text-[13px] text-faint">{ix.completed.length} workouts · {exercises.length} exercises · {routines.length} routines</p>
          <button className="btn-danger mt-4 w-full" onClick={async () => {
            if (!(await confirm({ title: 'Are you sure you want to erase all data?', body: 'Deletes every workout, note, record and custom exercise, then restores the starting library and your program. This cannot be undone.', confirm: 'Erase everything', danger: true }))) return;
            await resetAllData();
            location.reload();
          }}><RotateCcw size={17} /> Erase all data</button>
        </Section>

        <p className="mt-8 text-center text-[12px] text-faint">{APP_NAME} · works offline · no account needed</p>
      </Page>
    </>
  );
}

function Row({ to, icon, label, hint }: { to: string; icon: ReactNode; label: string; hint?: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-4 py-3.5">
      <span className="text-muted">{icon}</span>
      <span className="flex-1 text-[16px]">{label}{hint && <span className="block text-[13px] text-muted">{hint}</span>}</span>
      <ChevronRight size={18} className="text-faint" />
    </Link>
  );
}

function Setting({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1 text-[15px]">{label}{hint && <div className="text-[13px] text-muted">{hint}</div>}</div>
      {children}
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative block h-[31px] w-[51px] shrink-0 rounded-full p-0 after:absolute after:-inset-2 after:content-[''] transition-colors duration-200 ${on ? 'bg-good' : 'bg-white/15'}`}>
      {/* left-[2px] pins the knob: without it Safari starts it from the button's centre and it slides out of the track. */}
      <span className={`pointer-events-none absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-200 ease-out ${on ? 'translate-x-[20px]' : 'translate-x-0'}`} />
    </button>
  );
}
