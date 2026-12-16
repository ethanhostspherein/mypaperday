'use client';

import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { usePlanner, type Color, type Note, type Repeat } from './PlannerProvider';
import { REPEAT_LABEL } from '@/lib/repeat';
import { dialog, fade } from '@/lib/motion';
import { Swatches } from './Swatches';
import { AllowRemindersCard, RemindersOffLine, useNotifyPermission } from './ReminderPrompt';
import { CloseIcon, PlusIcon, StarIcon } from './Icons';
import { Button, NOTE_BG, cx } from './ui';

type Subtask = NonNullable<Note['subtasks']>[number];
const sid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const LABEL = 'grid gap-2 text-xs font-semibold uppercase tracking-wide text-mute';
const FIELD = 'min-h-10 w-full rounded-[10px] border border-line bg-soft px-3 text-base font-normal normal-case tracking-normal text-ink tabular-nums';
const CHECK = 'size-[18px] flex-none accent-acc-strong';
const CK = 'flex min-h-10 items-center gap-2 text-[15px] font-medium text-ink has-disabled:text-mute';

export function NoteDialog() {
  const { editing, notes } = usePlanner();
  const note = editing ? notes.find(n => n.id === editing.id) : undefined;
  return (
    <AnimatePresence>
      {/* keyed, so every note opens with its own values from the first frame */}
      {editing && note && <NoteForm key={note.id} note={note} fresh={editing.fresh} />}
    </AnimatePresence>
  );
}

function NoteForm({ note, fresh }: { note: Note; fresh: boolean }) {
  const { closeEditor, updateNote, removeNote, today, showToast, setPriority, notes } = usePlanner();
  const [perm, refreshPerm] = useNotifyPermission();
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState(note.text);
  const [date, setDate] = useState(note.date);
  const [time, setTime] = useState(note.time);
  const [color, setColor] = useState<Color>(note.color);
  const [done, setDone] = useState(note.done);
  const [repeat, setRepeat] = useState<Repeat | ''>(note.repeat || '');
  const [remind, setRemind] = useState(!!note.remind);
  const [details, setDetails] = useState(note.details ?? '');
  const [project, setProject] = useState(note.project ?? '');
  const [pri, setPri] = useState(!!note.priority);
  const [subs, setSubs] = useState<Subtask[]>(note.subtasks ?? []);
  const [subDraft, setSubDraft] = useState('');
  // whatever had focus when the editor opened (read during render, before autoFocus moves it)
  const [opener] = useState(() => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)));
  const closing = useRef(false);
  const present = useIsPresent();
  const form = useRef<HTMLFormElement>(null);
  const subInput = useRef<HTMLInputElement>(null);
  const projects = useMemo(() => [...new Set(notes.map(n => n.project?.trim()).filter((p): p is string => !!p))].sort((a, b) => a.localeCompare(b)), [notes]);

  const addSub = () => {
    const tx = subDraft.trim();
    if (!tx) return;
    setSubs(l => [...l, { id: sid(), text: tx, done: false }]);
    setSubDraft('');
  };
  const subsDone = subs.filter(s => s.done).length;

  // Leaves at once (the exit plays from AnimatePresence) and hands focus back to whatever opened it.
  const close = useCallback((then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    then?.();
    closeEditor();
    if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
  }, [closeEditor, opener]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    // Ctrl/⌘ + Enter saves from any field
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      form.current?.requestSubmit();
      return;
    }
    // keep Tab inside the dialog
    if (e.key === 'Tab' && form.current) {
      const f = [...form.current.querySelectorAll<HTMLElement>('textarea, input:not([disabled]), select, button:not([disabled]), [tabindex="0"]')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  // the day's priority only makes sense for a one-off note on a day
  const canPin = !repeat && !!date;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    // a series needs a first day; today if none was picked
    const day = repeat && !date ? today : date;
    // a step still being typed counts; empty ones are dropped
    const steps = [...subs, ...(subDraft.trim() ? [{ id: sid(), text: subDraft, done: false }] : [])]
      .map(s => ({ ...s, text: s.text.trim() }))
      .filter(s => s.text);
    const pinned = canPin && pri;
    close(() => {
      updateNote(note.id, {
        text: text.trim(), date: day, time, color, done: repeat ? false : done, repeat: repeat || undefined, remind: remind && !!time,
        details: details.trim() ? details.trimEnd() : undefined,
        subtasks: steps.length ? steps : undefined,
        project: project.trim() || undefined,
        ...(pinned ? {} : { priority: undefined }),
      });
      // pinning unpins the day's previous priority, on the (possibly new) day
      if (pinned && (!note.priority || day !== note.date)) setPriority(note.id, true);
    });
  };

  return (
    <div className={cx('fixed inset-0 z-60 grid place-items-center p-4', !present && 'pointer-events-none')} onKeyDown={onKeyDown}>
      <motion.div variants={fade} initial="hidden" animate="shown" exit="hidden" className="absolute inset-0 bg-[#0008]" onMouseDown={() => close()} aria-hidden="true" />
      <motion.form
        ref={form}
        onSubmit={save}
        role="dialog"
        aria-modal="true"
        aria-labelledby="note-title"
        variants={dialog}
        initial="hidden"
        animate="shown"
        exit="hidden"
        className="relative grid max-h-[calc(100dvh-32px)] w-[min(440px,100%)] gap-4 overflow-y-auto overscroll-contain rounded-2xl bg-panel p-5 text-ink shadow-pop ring-1 ring-line/70"
      >
        <h3 id="note-title" className="m-0 text-lg font-semibold tracking-[-0.01em]">{fresh ? 'New note' : 'Edit note'}</h3>
        <textarea
          autoFocus
          value={text}
          onChange={e => setText(e.target.value)}
          aria-label="Note text"
          placeholder="What needs doing?"
          className={cx(
            'min-h-[112px] w-full resize-y rounded border-0 p-4 font-hand text-[26px] leading-[1.1] font-bold text-note-ink shadow-[0_10px_20px_-12px_#0006] transition-colors duration-200 placeholder:text-note-mute placeholder:opacity-80',
            NOTE_BG[color],
          )}
        />
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} className={FIELD} /></label>
          <label className={LABEL}>Time<input type="time" value={time} onChange={e => setTime(e.target.value)} className={FIELD} /></label>
        </div>
        <Swatches value={color} onChange={setColor} label="Colour" />
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>Repeats
            <select value={repeat} onChange={e => setRepeat(e.target.value as Repeat | '')} className={FIELD}>
              <option value="">Doesn’t repeat</option>
              {(Object.keys(REPEAT_LABEL) as Repeat[]).map(r => <option key={r} value={r}>{REPEAT_LABEL[r]}</option>)}
            </select>
          </label>
          <label className={cx(CK, 'self-end')} title={time ? '' : 'Set a time first'}>
            <input
              type="checkbox"
              className={CHECK}
              checked={remind && !!time}
              disabled={!time}
              onChange={e => {
                const on = e.target.checked;
                setRemind(on);
                // ask in plain words first; the browser's own box comes after "Allow reminders"
                refreshPerm();
                setAsking(on && typeof Notification !== 'undefined' && Notification.permission === 'default');
              }}
            />
            Remind me{time ? ` at ${time}` : ''}
          </label>
        </div>
        {remind && !!time && asking && perm === 'default' && (
          <AllowRemindersCard name={text.trim() ? `“${text.trim().slice(0, 60)}”` : 'this note'}
            onDone={ok => { setAsking(false); refreshPerm(); if (ok) showToast('Reminders are on'); }} />
        )}
        {remind && !!time && perm === 'denied' && <RemindersOffLine />}
        <label className={LABEL}>Project
          <input
            type="text"
            value={project}
            onChange={e => setProject(e.target.value)}
            list="note-projects"
            placeholder="e.g. Launch, Home, Trip"
            autoComplete="off"
            className={cx(FIELD, 'placeholder:text-mute')}
          />
          <datalist id="note-projects">{projects.map(p => <option key={p} value={p} />)}</datalist>
        </label>
        <label className={LABEL}>Details
          <textarea
            value={details}
            onChange={e => setDetails(e.target.value)}
            rows={3}
            placeholder="Addresses, links, anything to remember"
            className="min-h-[76px] w-full resize-y rounded-[10px] border border-line bg-soft px-3 py-2 font-sans text-[15px] leading-[1.45] font-normal normal-case tracking-normal text-ink placeholder:text-mute"
          />
        </label>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-xs font-semibold uppercase tracking-wide text-mute tabular-nums">Subtasks{subs.length > 0 && <span> · {subsDone}/{subs.length} done</span>}</legend>
          {subs.length > 0 && (
            <ul className="m-0 grid list-none gap-0.5 p-0">
              <AnimatePresence initial={false}>
                {subs.map((s, i) => (
                  <motion.li
                    key={s.id}
                    layout="position"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto', transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } }}
                    exit={{ opacity: 0, height: 0, transition: { duration: 0.12, ease: [0.4, 0, 1, 1] } }}
                    className="flex items-center gap-2"
                  >
                    <input type="checkbox" checked={s.done} aria-label={`Done: ${s.text || `step ${i + 1}`}`} className={cx(CHECK, 'mx-0.5')}
                      onChange={e => setSubs(l => l.map(x => (x.id === s.id ? { ...x, done: e.target.checked } : x)))} />
                    <input type="text" value={s.text} aria-label={`Subtask ${i + 1}`}
                      className={cx('min-h-9 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-base hover:border-line focus:border-line', s.done ? 'text-mute line-through' : 'text-ink')}
                      onChange={e => setSubs(l => l.map(x => (x.id === s.id ? { ...x, text: e.target.value } : x)))}
                      onKeyDown={e => { if (e.key === 'Enter' && !(e.metaKey || e.ctrlKey)) { e.preventDefault(); subInput.current?.focus(); } }} />
                    <button type="button" aria-label={`Remove subtask: ${s.text || i + 1}`}
                      className="grid size-8 flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-mute transition-colors hover:bg-soft hover:text-acc-strong"
                      onClick={() => { setSubs(l => l.filter(x => x.id !== s.id)); subInput.current?.focus(); }}><CloseIcon width={14} height={14} /></button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
          <div className="flex items-center gap-2">
            <input ref={subInput} type="text" value={subDraft} onChange={e => setSubDraft(e.target.value)} placeholder="Add a step" aria-label="New subtask"
              className="min-h-10 flex-1 rounded-[10px] border border-line bg-soft px-3 text-base text-ink placeholder:text-mute"
              onKeyDown={e => { if (e.key === 'Enter' && !(e.metaKey || e.ctrlKey)) { e.preventDefault(); addSub(); } }} />
            <Button type="button" variant="ghost" className="px-3" onClick={addSub} disabled={!subDraft.trim()}><PlusIcon width={14} height={14} />Add</Button>
          </div>
        </fieldset>
        {!repeat && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {canPin && (
              <label className={CK}>
                <input type="checkbox" className={CHECK} checked={pri} onChange={e => setPri(e.target.checked)} />
                <StarIcon width={15} height={15} className={cx('transition-colors', pri ? 'fill-acc text-acc' : 'text-mute')} />
                Pin as the day’s priority
              </label>
            )}
            <label className={CK}><input type="checkbox" className={CHECK} checked={done} onChange={e => setDone(e.target.checked)} />Done</label>
          </div>
        )}
        <div className="sticky bottom-0 -mx-5 -mb-5 mt-1 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-panel px-5 py-4">
          {!fresh && <Button type="button" variant="ghost" className="mr-auto text-acc-strong" onClick={() => close(() => removeNote(note.id))}>{note.repeat ? 'Delete series' : 'Delete'}</Button>}
          <Button type="button" variant="ghost" onClick={() => close()}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!text.trim()} title="Save (Ctrl or ⌘ + Enter)">{fresh ? 'Pin note' : 'Save'}</Button>
        </div>
      </motion.form>
    </div>
  );
}
