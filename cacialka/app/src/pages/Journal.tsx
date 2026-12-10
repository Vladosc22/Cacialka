import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { useData } from '../lib/data';
import { deleteNote, saveNote } from '../lib/actions';
import { formatDate } from '../lib/dates';
import type { Note } from '../db/types';
import { Empty, Page, PageHeader, Segmented, Sheet, useConfirm, useToast } from '../components/ui';

type Kind = 'all' | 'general' | 'workout' | 'exercise';
interface Entry { key: string; kind: Exclude<Kind, 'all'>; title: string; text: string; at: number; note?: Note; href?: string }

const stamp = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Every note in one searchable place: general notes, workout notes, and exercise notes (standalone or from a workout). */
export default function Journal() {
  const { notes, ix } = useData();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [edit, setEdit] = useState<{ note?: Note; text: string } | null>(null);

  const entries = useMemo(() => {
    const out: Entry[] = [];
    for (const n of notes) {
      out.push({
        key: n.id, kind: n.scope === 'general' ? 'general' : 'exercise', note: n, text: n.text, at: n.updatedAt,
        title: n.scope === 'general' ? 'Training note' : ix.exById.get(n.exerciseId ?? '')?.name ?? 'Exercise',
      });
    }
    for (const s of ix.completed) {
      const at = s.endedAt ?? s.startedAt;
      if (s.notes.trim()) out.push({ key: s.id, kind: 'workout', title: `${s.name} · ${formatDate(s.date)}`, text: s.notes, at, href: `/history/${s.id}` });
      for (const se of ix.sesBySession.get(s.id) ?? []) {
        if (se.notes.trim()) out.push({ key: se.id, kind: 'exercise', title: `${ix.exById.get(se.exerciseId)?.name ?? 'Exercise'} · ${s.name}`, text: se.notes, at, href: `/history/${s.id}` });
      }
    }
    return out.sort((a, b) => b.at - a.at);
  }, [notes, ix]);

  const needle = q.trim().toLowerCase();
  const shown = entries.filter((e) => (kind === 'all' || e.kind === kind) && (!needle || `${e.title} ${e.text}`.toLowerCase().includes(needle)));

  const save = async () => {
    if (!edit || !edit.text.trim()) return;
    await saveNote({ id: edit.note?.id, scope: edit.note?.scope ?? 'general', exerciseId: edit.note?.exerciseId ?? null, text: edit.text.trim() });
    setEdit(null);
    toast('Note saved', 'good');
  };

  return (
    <>
      <PageHeader
        title="Journal"
        left={<button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ChevronLeft size={26} /></button>}
        right={<button className="icon-btn" onClick={() => setEdit({ text: '' })} aria-label="New note"><Plus size={24} /></button>}
      />
      <Page>
        <input className="input" placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" />
        <Segmented className="mt-3" value={kind} onChange={setKind} options={[
          { value: 'all', label: 'All' }, { value: 'general', label: 'General' }, { value: 'workout', label: 'Workouts' }, { value: 'exercise', label: 'Exercises' },
        ]} />
        {!shown.length ? (
          <Empty icon={<NotebookPen size={28} />} title={entries.length ? 'No notes match' : 'No notes yet'}
            body={entries.length ? 'Try another word.' : 'Write down cues, how sessions felt, and targets for next time. Notes you add during workouts show up here too.'}
            action={<button className="btn-primary" onClick={() => setEdit({ text: '' })}><Plus size={18} /> New note</button>} />
        ) : (
          <div className="mt-4 space-y-2">
            {shown.map((e) => {
              const body = (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[14px] font-semibold">{e.title}</span>
                    <span className="shrink-0 text-[12px] text-faint">{stamp(e.at)}</span>
                  </div>
                  <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-[15px] leading-snug text-white/85">{e.text}</p>
                </>
              );
              return e.href
                ? <Link key={e.key} to={e.href} className="card block p-4">{body}</Link>
                : <button key={e.key} className="card block w-full p-4 text-left" onClick={() => setEdit({ note: e.note, text: e.text })}>{body}</button>;
            })}
          </div>
        )}
      </Page>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.note ? 'Edit note' : 'New note'} footer={
        <div className="flex gap-2">
          {edit?.note && (
            <button className="btn-danger" aria-label="Delete note" onClick={async () => {
              const n = edit.note!;
              if (!(await confirm({ title: 'Are you sure you want to delete this note?', confirm: 'Delete', danger: true }))) return;
              await deleteNote(n.id);
              setEdit(null);
            }}><Trash2 size={18} /></button>
          )}
          <button className="btn-primary flex-1" disabled={!edit?.text.trim()} onClick={() => void save()}>Save note</button>
        </div>
      }>
        <textarea autoFocus className="textarea min-h-[180px]" placeholder="What's on your mind about training?" value={edit?.text ?? ''}
          onChange={(e) => setEdit((x) => (x ? { ...x, text: e.target.value } : x))} aria-label="Note text" />
        {edit?.note && <p className="mt-2 text-[12px] text-faint">Created {stamp(edit.note.createdAt)}</p>}
      </Sheet>
    </>
  );
}
