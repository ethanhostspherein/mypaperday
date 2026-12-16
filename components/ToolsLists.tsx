'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button, Check, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { useDiscard } from './MoneyArt';
import { DeskObject, EmptyState, FIELD, NotepadPage, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import {
  addList, addListItem, checklists, clearDone, LIST_ITEM_MAX, LIST_NAME_MAX, LISTS, moveListItem, removeList, removeListItem,
  renameList, restoreAt, toggleListItem, type Checklist,
} from '@/lib/tools';

/*
 * Lists (/tools/lists): checklists as pages torn from a spiral notepad. Add a list, add things to it,
 * tick them, move them up and down, rename, clear the ticked ones, delete (with Undo).
 * Saved in mypaperday.lists.v1, the same lists the phone keeps.
 */

export function ListsView() {
  const w = useToolsWords();
  const { ready } = usePlanner();
  const saved = LISTS.use();
  const lists = checklists(saved);
  const [adding, setAdding] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const showForm = adding || (ready && !lists.length);
  return (
    <ToolShell title="Lists" tip="lists" count={ready && lists.length ? lists.length : undefined}
      actions={ready && lists.length > 0 && !adding ? (
        <Button ref={opener} variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{w.tr('New list')}</Button>
      ) : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <>
          {showForm && (lists.length ? (
            <NewList onDone={() => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); }} />
          ) : (
            <EmptyState art={<DeskObject kind="lists" />} title={w.tr('No lists yet')} body={w.tr('Start one for the market, a wedding or the weekend. Tick things off as you go.')}>
              <NewList first />
            </EmptyState>
          ))}
          <ul className="m-0 mt-2 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] items-start gap-x-6 gap-y-8 p-0">
            <AnimatePresence initial={false}>
              {lists.map((l, i) => (
                <motion.li key={l.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}>
                  <ListPage list={l} index={i} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </ToolShell>
  );
}

function NewList({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const w = useToolsWords();
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const guard = useDiscard(!first && !!name.trim());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr(w.tr('Give the list a name, like Market.')); return; }
    LISTS.set(s => addList(s, name, Date.now()));
    setName('');
    onDone?.();
  };
  return (
    <form onSubmit={save} onKeyDown={e => { if (e.key === 'Escape' && onDone) { e.stopPropagation(); guard.ask(onDone); } }} noValidate
      className={cx('mb-6 flex flex-wrap items-end gap-2', first && 'justify-center')}>
      <label className="grid min-w-0 flex-1 basis-[16rem] gap-1.5 text-left text-[15px] font-semibold text-ink">{w.tr('List name')}
        <input autoFocus={!first} value={name} maxLength={LIST_NAME_MAX} onChange={e => { setName(e.target.value); setErr(''); }}
          placeholder={w.tr('Market, Wedding, Weekend…')} aria-invalid={!!err || undefined} aria-describedby="list-new-err" className={cx(FIELD, 'font-normal')} />
      </label>
      <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]">{w.tr(first ? 'Start a list' : 'Add list')}</Button>
      {onDone && <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>}
      <p id="list-new-err" role="alert" className={cx('m-0 w-full text-[15px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err}</p>
      <div className="w-full">{guard.confirm}</div>
    </form>
  );
}

function ListPage({ list, index }: { list: Checklist; index: number }) {
  const w = useToolsWords();
  const { showToast } = usePlanner();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(list.name);
  const [text, setText] = useState('');
  const addRef = useRef<HTMLInputElement>(null);
  const done = list.items.filter(i => i.done).length;
  const raw = () => (LISTS.get() as unknown[]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    LISTS.set(s => addListItem(s, list.id, text));
    setText('');
    addRef.current?.focus();
  };
  const del = () => {
    const all = raw();
    const i = all.findIndex(x => (x as { id?: string })?.id === list.id);
    const gone = all[i];
    LISTS.set(s => removeList(s, list.id));
    showToast(w.f('Deleted “{name}”', { name: list.name }), { label: w.tr('Undo'), run: () => LISTS.set(s => restoreAt(s, gone, i)) });
  };
  const clear = () => {
    const before = raw().find(x => (x as { id?: string })?.id === list.id);
    LISTS.set(s => clearDone(s, list.id));
    showToast(w.count(done, 'Cleared 1 ticked thing', 'Cleared {n} ticked things'), {
      label: w.tr('Undo'), run: () => LISTS.set(s => (s as unknown[]).map(x => ((x as { id?: string })?.id === list.id ? before : x))),
    });
  };
  const removeItem = (itemId: string, itemText: string) => {
    const before = raw().find(x => (x as { id?: string })?.id === list.id);
    LISTS.set(s => removeListItem(s, list.id, itemId));
    showToast(w.f('Removed “{name}”', { name: itemText }), { label: w.tr('Undo'), run: () => LISTS.set(s => (s as unknown[]).map(x => ((x as { id?: string })?.id === list.id ? before : x))) });
  };
  const rename = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) LISTS.set(s => renameList(s, list.id, name));
    else setName(list.name);
    setRenaming(false);
  };

  return (
    <NotepadPage tilt={index % 2 ? 0.5 : -0.4}>
      <div className="flex items-start gap-2 pl-6">
        {renaming ? (
          <form onSubmit={rename} className="flex min-w-0 flex-1 gap-2" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setName(list.name); setRenaming(false); } }}>
            <input autoFocus value={name} maxLength={LIST_NAME_MAX} onChange={e => setName(e.target.value)} aria-label={w.tr('List name')} className={cx(FIELD, 'min-w-0 flex-1 font-bold')} />
            <Button type="submit" variant="primary" className="min-h-11">{w.tr('Save')}</Button>
          </form>
        ) : (
          <>
            <h2 className="m-0 min-w-0 flex-1 font-hand text-[26px] leading-[1.15] font-bold break-words text-[#1f2b4d]">{list.name}</h2>
            <Button variant="icon-sm" className="mt-1 flex-none" aria-label={w.f('Rename “{name}”', { name: list.name })} title={w.tr('Rename')} onClick={() => { setName(list.name); setRenaming(true); }}><Pencil size={15} aria-hidden /></Button>
            <Button variant="icon-sm" className="mt-1 flex-none" aria-label={w.f('Delete “{name}”', { name: list.name })} title={w.tr('Delete')} onClick={del}><Trash2 size={15} aria-hidden /></Button>
          </>
        )}
      </div>
      <p className="m-0 mt-0.5 mb-2 pl-6 text-[14px] text-[#5d5440] tabular-nums">
        {list.items.length ? w.f('{done} of {total} done', { done, total: list.items.length }) : w.tr('Nothing on it yet')}
      </p>
      <ul className="m-0 grid list-none p-0">
        <AnimatePresence initial={false}>
          {list.items.map((it, k) => (
            <motion.li key={it.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="group flex min-h-[32px] items-center gap-2.5 py-1 pl-2">
              <Check done={it.done} onToggle={() => LISTS.set(s => toggleListItem(s, list.id, it.id))} label={w.f(it.done ? 'Untick “{name}”' : 'Tick “{name}”', { name: it.text })} size={22} />
              <span className={cx('min-w-0 flex-1 text-[17px] leading-snug break-words', it.done && 'text-[#8a8170] line-through decoration-[#b3261e]/70 decoration-2')}>{it.text}</span>
              <span className="flex flex-none items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100">
                <Button variant="icon-sm" disabled={k === 0} aria-label={w.f('Move “{name}” up', { name: it.text })} onClick={() => LISTS.set(s => moveListItem(s, list.id, it.id, -1))}><ArrowUp size={14} aria-hidden /></Button>
                <Button variant="icon-sm" disabled={k === list.items.length - 1} aria-label={w.f('Move “{name}” down', { name: it.text })} onClick={() => LISTS.set(s => moveListItem(s, list.id, it.id, 1))}><ArrowDown size={14} aria-hidden /></Button>
                <Button variant="icon-sm" aria-label={w.f('Remove “{name}”', { name: it.text })} onClick={() => removeItem(it.id, it.text)}><X size={14} aria-hidden /></Button>
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form onSubmit={addItem} className="mt-3 flex gap-2 pl-6">
        <input ref={addRef} value={text} maxLength={LIST_ITEM_MAX} onChange={e => setText(e.target.value)}
          aria-label={w.f('Add to “{name}”', { name: list.name })} placeholder={w.tr('Add something…')} className={cx(FIELD, 'min-w-0 flex-1')} />
        <Button type="submit" variant="primary" className="min-h-11 flex-none" aria-label={w.f('Add to “{name}”', { name: list.name })}><Plus size={18} aria-hidden />{w.tr('Add')}</Button>
      </form>
      {done > 0 && (
        <div className="mt-3 pl-6">
          <Button variant="ghost" className="min-h-11" onClick={clear}>{w.f('Clear ticked ({n})', { n: done })}</Button>
        </div>
      )}
    </NotepadPage>
  );
}
