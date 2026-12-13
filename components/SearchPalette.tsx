'use client';
import { AnimatePresence, motion, useIsPresent, type Variants } from 'motion/react';
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePlanner, type Note } from './PlannerProvider';
import { RepeatIcon, SearchIcon } from './Icons';
import { NOTE_BG, cx } from './ui';
import { addDays, dateKey, parseKey, shortDate } from '@/lib/dates';
import { parseQuick } from '@/lib/parse';
import { occursOn } from '@/lib/repeat';
import { ease, fade, t } from '@/lib/motion';

export type Hit = { note: Note; day: string };
type Group = { label: string; hits: Hit[] };

const MAX = 40;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);
const hay = (n: Note, day: string) => `${n.text} ${n.details ?? ''} ${n.project ?? ''} ${day ? `${shortDate(day)} ${day}` : ''}`.toLowerCase();

/** The next day a series lands on from today (or its first day if that's ahead). */
function nextDay(n: Note, today: string) {
  if (!n.repeat || n.date >= today) return n.date;
  let d = parseKey(today);
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) {
    const k = dateKey(d);
    if (occursOn(n.date, n.repeat, k)) return k;
  }
  return n.date;
}

/**
 * Reads a date out of the query: “2026-12-18”, “18/12”, “18 dec”, “dec 18”, “fri”, “today”, “tomorrow”…
 * Returns the day keys to look at and whatever words are left over.
 * A date typed without a year also matches that day this year, even if it's already passed.
 */
function readDate(q: string, now: Date): { keys: string[]; rest: string } | null {
  const iso = q.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const d = new Date(+iso[1], +iso[2] - 1, +iso[3]);
    if (isNaN(+d)) return null;
    return { keys: [dateKey(d)], rest: q.replace(iso[0], ' ').trim() };
  }
  const p = parseQuick(q, now);
  if (!p.date) return null;
  const keys = [p.date];
  const relative = /\b(today|tonight|tomorrow|tmrw|yesterday|next|this|weekend|week|mon|tue|wed|thu|fri|sat|sun)/i.test(q);
  const year = /\b\d{4}\b|\d\/\d{1,2}\/\d{2,4}\b/.test(q);
  if (!relative && !year && p.date.slice(0, 4) !== String(now.getFullYear())) keys.push(`${now.getFullYear()}${p.date.slice(4)}`);
  return { keys, rest: p.text };
}

function search(q: string, notes: Note[], notesOn: (k: string) => Note[], today: string): Hit[] {
  const seen = new Map<string, Hit>();
  const add = (note: Note, day: string) => { const id = note.id + '|' + day; if (!seen.has(id) && note.text) seen.set(id, { note, day }); };
  const ws = words(q);
  // plain words: title, details, project or the written-out date
  for (const n of notes) {
    if (!n.text) continue;
    const day = n.date ? nextDay(n, today) : '';
    const h = hay(n, day) + (n.repeat && n.date ? ` ${shortDate(n.date).toLowerCase()}` : '');
    if (ws.every(w => h.includes(w))) add(n, day);
  }
  // a date in the query: every note on that day (series included), narrowed by any other words
  const dq = readDate(q, parseKey(today));
  if (dq) {
    const rest = words(dq.rest);
    for (const k of dq.keys) for (const n of notesOn(k)) {
      const h = hay(n, k);
      if (rest.every(w => h.includes(w))) add(n, k);
    }
  }
  return [...seen.values()];
}

function group(hits: Hit[], today: string): Group[] {
  const byTime = (a: Hit, b: Hit) => (a.note.time || '99').localeCompare(b.note.time || '99');
  const g: Group[] = [
    { label: 'Today', hits: hits.filter(h => h.day === today).sort(byTime) },
    { label: 'Upcoming', hits: hits.filter(h => h.day > today).sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b)) },
    { label: 'Earlier', hits: hits.filter(h => h.day && h.day < today).sort((a, b) => b.day.localeCompare(a.day) || byTime(a, b)) },
    { label: 'No date', hits: hits.filter(h => !h.day) },
  ];
  let left = MAX;
  return g.map(x => { const hits = x.hits.slice(0, Math.max(0, left)); left -= hits.length; return { ...x, hits }; }).filter(x => x.hits.length);
}

/** Marks every searched word inside a piece of text. */
function Marked({ text, q }: { text: string; q: string }) {
  const ws = words(q).filter(w => w.length > 0);
  if (!ws.length) return <>{text}</>;
  const re = new RegExp(`(${ws.map(esc).sort((a, b) => b.length - a.length).join('|')})`, 'ig');
  return (
    <>
      {text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded-[3px] bg-[color-mix(in_srgb,var(--acc)_24%,transparent)] px-px text-inherit">{part}</mark> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

/** A short piece of the details around the first match, so you can see why it came up. */
function snippet(details: string | undefined, q: string) {
  if (!details) return '';
  const low = details.toLowerCase();
  const at = words(q).map(w => low.indexOf(w)).filter(i => i >= 0).sort((a, b) => a - b)[0];
  if (at === undefined) return '';
  const from = Math.max(0, at - 24);
  return (from ? '…' : '') + details.slice(from, from + 90).replace(/\s+/g, ' ').trim();
}

const panel: Variants = {
  hidden: { opacity: 0, y: -8, scale: 0.98, transition: t.exit },
  shown: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease: ease.out } },
};

/**
 * Find a note quickly: a command palette over everything. Opens with Ctrl/⌘ K, “/” or the
 * search button. Centred on desktop, a sheet from the top on phones.
 */
export function SearchPalette({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (h: Hit) => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(<AnimatePresence>{open && <Palette key="palette" onClose={onClose} onPick={onPick} />}</AnimatePresence>, document.body);
}

function Palette({ onClose, onPick }: { onClose: () => void; onPick: (h: Hit) => void }) {
  const { notes, notesOn, today } = usePlanner();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const uid = useId();
  const present = useIsPresent();
  const query = q.trim();

  const groups = useMemo(() => {
    if (query) return group(search(query, notes, notesOn, today), today);
    // nothing typed yet: today, then the next two weeks
    const soon: Hit[] = [];
    for (let i = 0; i < 15 && soon.length < 8; i++) {
      const k = dateKey(addDays(parseKey(today), i));
      for (const n of notesOn(k)) if (soon.length < 8 && !n.done) soon.push({ note: n, day: k });
    }
    return group(soon, today);
  }, [query, notes, notesOn, today]);
  const flat = groups.flatMap(g => g.hits);
  const optId = (i: number) => `${uid}-hit-${i}`;

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' }); }); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'ArrowDown' && flat.length) { e.preventDefault(); setActive(a => (a + 1) % flat.length); return; }
    if (e.key === 'ArrowUp' && flat.length) { e.preventDefault(); setActive(a => (a - 1 + flat.length) % flat.length); return; }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (flat[active]) onPick(flat[active]); return; }
    // keep Tab inside the palette
    if (e.key === 'Tab' && box.current) {
      const f = [...box.current.querySelectorAll<HTMLElement>('input, button:not([disabled])')];
      const i = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }
  };

  let n = -1;
  return (
    <div className={cx('fixed inset-0 z-[65] flex items-start justify-center px-4 pt-[12vh] max-[640px]:p-0 print:hidden', !present && 'pointer-events-none')} onKeyDown={onKeyDown}>
      <motion.div variants={fade} initial="hidden" animate="shown" exit="hidden" className="absolute inset-0 bg-[#0008]" onMouseDown={onClose} aria-hidden="true" />
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Search notes"
        variants={panel}
        initial="hidden"
        animate="shown"
        exit="hidden"
        className="relative flex max-h-[min(560px,76vh)] w-[min(600px,100%)] origin-top flex-col overflow-hidden rounded-2xl bg-panel text-ink shadow-pop ring-1 ring-line/70 max-[640px]:max-h-[85dvh] max-[640px]:w-full max-[640px]:rounded-t-none"
      >
        <div className="flex items-center gap-3 border-b border-line px-5 max-[640px]:px-4">
          <SearchIcon width={18} height={18} className="flex-none text-mute" />
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by title, details, project or date"
            role="combobox"
            aria-label="Search notes"
            aria-expanded={flat.length > 0}
            aria-controls={`${uid}-list`}
            aria-autocomplete="list"
            aria-activedescendant={flat[active] ? optId(active) : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            className="min-h-14 flex-1 border-0 bg-transparent text-[17px] text-ink placeholder:text-mute focus:outline-0 focus-visible:outline-0"
          />
          <kbd className="rounded-md border border-line bg-soft px-1.5 py-px font-sans text-[11px] font-semibold text-mute max-[640px]:hidden">Esc</kbd>
          <button type="button" onClick={onClose} className="hidden min-h-11 cursor-pointer rounded-[10px] px-2 text-sm font-medium text-acc-strong max-[640px]:block">Cancel</button>
        </div>

        <div className="overflow-y-auto overscroll-contain p-2">
          {flat.length > 0 ? (
            <div id={`${uid}-list`} role="listbox" aria-label="Matching notes">
              {groups.map(g => (
                <div key={g.label} role="group" aria-labelledby={`${uid}-${g.label}`} className="mb-1 last:mb-0">
                  <div id={`${uid}-${g.label}`} role="presentation" className="px-3 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-mute">
                    {g.label}
                  </div>
                  {g.hits.map(h => {
                    const i = ++n;
                    const on = i === active;
                    const det = query ? snippet(h.note.details, query) : '';
                    const titleHit = words(query).some(w => h.note.text.toLowerCase().includes(w));
                    return (
                      <div
                        key={h.note.id + h.day}
                        id={optId(i)}
                        role="option"
                        aria-selected={on}
                        onMouseMove={() => { if (!on) setActive(i); }}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => onPick(h)}
                        className={cx('relative flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2', on && 'bg-soft')}
                      >
                        <span className={cx('size-3 flex-none rounded-[3px] shadow-[inset_0_0_0_1px_#0000001a]', NOTE_BG[h.note.color])} />
                        <span className="grid min-w-0 flex-1">
                          <span className={cx('truncate', h.note.done && 'text-mute line-through')}><Marked text={h.note.text} q={query} /></span>
                          {det && !titleHit && <span className="truncate text-[13px] text-mute"><Marked text={det} q={query} /></span>}
                        </span>
                        {h.note.project && (
                          <span className="max-w-[9rem] flex-none truncate rounded-full bg-soft px-2 py-px text-[11px] font-semibold text-mute max-[480px]:hidden">
                            <Marked text={h.note.project} q={query} />
                          </span>
                        )}
                        <small className="flex flex-none items-center gap-1 text-xs text-mute tabular-nums">
                          {h.note.repeat && <RepeatIcon width={12} height={12} />}
                          {h.day ? shortDate(h.day) : 'Pinboard'}{h.note.time && ` · ${h.note.time}`}
                        </small>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 px-4 py-6 text-center text-sm text-mute text-pretty">
              {query ? <>No notes match “{query}”.</> : 'Nothing coming up. Type to search every note.'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-line px-5 py-3 text-xs text-mute max-[640px]:hidden">
          <span><kbd className="font-sans font-semibold">↑</kbd> <kbd className="font-sans font-semibold">↓</kbd> to move</span>
          <span><kbd className="font-sans font-semibold">Enter</kbd> to open</span>
          <span className="ml-auto">Try “dec 18”, “tomorrow” or a project</span>
        </div>
        <p className="sr-only" aria-live="polite">{query ? `${flat.length} ${flat.length === 1 ? 'note' : 'notes'} found` : ''}</p>
      </motion.div>
    </div>
  );
}
