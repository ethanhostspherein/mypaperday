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
import { ease, t } from '@/lib/motion';
import { useT } from '@/lib/i18n';
import { NavIcon, type NavIconName } from './NavIcons';

export type Hit = { note: Note; day: string };
/** a page you can jump to from search ("Go to Money"); '#settings' opens Settings */
type Page = { label: string; href: string; icon?: NavIconName; also?: string };
const PAGES: Page[] = [
  { label: 'Today', href: '/today', icon: 'today' },
  { label: 'Week', href: '/diary', icon: 'week', also: 'diary' },
  { label: 'Month', href: '/month', icon: 'month', also: 'calendar' },
  { label: 'Money', href: '/money', icon: 'money', also: 'spending budget bills savings' },
  { label: 'Notes', href: '/desk', icon: 'notes', also: 'desk pinboard' },
  { label: 'Meals', href: '/meals', icon: 'meals', also: 'food grocery groceries menu' },
  { label: 'Trips', href: '/trips', icon: 'trips', also: 'travel packing holiday' },
  { label: 'Journal', href: '/journal', icon: 'journal', also: 'diary mood' },
  { label: 'Timer', href: '/focus', icon: 'timer', also: 'focus' },
  { label: 'Tools', href: '/tools', icon: 'more', also: 'toolbox vault' },
  { label: 'Inbox', href: '/tools/inbox', icon: 'add', also: 'sort tray jot' },
  { label: 'Lists', href: '/tools/lists', icon: 'packing', also: 'checklist todo shopping' },
  { label: 'Projects', href: '/tools/projects', icon: 'notes', also: 'folder milestones' },
  { label: 'People', href: '/tools/people', icon: 'month', also: 'birthday birthdays anniversary contacts' },
  { label: 'Wishlist', href: '/tools/wishlist', icon: 'savings', also: 'wish wishes buy' },
  { label: 'Subscriptions', href: '/tools/subscriptions', icon: 'bills', also: 'netflix monthly' },
  { label: 'Rewards', href: '/tools/rewards', icon: 'habits', also: 'stickers keepsakes' },
  { label: 'Memories', href: '/tools/memories', icon: 'journal', also: 'scrapbook on this day' },
  { label: 'Draw', href: '/tools/draw', icon: 'notes', also: 'drawing sketch doodle' },
  { label: 'Help', href: '/help', also: 'how' },
  { label: 'Settings', href: '#settings', icon: 'settings', also: 'language appearance night dark' },
];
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
  // a lone date ("tomorrow", "25 dec") is kept as the note's text by the parser; here it's only the date
  return { keys, rest: p.text.trim().toLowerCase() === q.trim().toLowerCase() ? '' : p.text };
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

/** 150ms from a click or tap; none at all when opened from the keyboard (it's opened many times a day) */
const panel = (instant: boolean): Variants => ({
  hidden: { opacity: 0, y: -6, scale: 0.98, transition: instant ? { duration: 0 } : t.exit },
  shown: { opacity: 1, y: 0, scale: 1, transition: instant ? { duration: 0 } : { duration: 0.15, ease: ease.out } },
});
const backdrop = (instant: boolean): Variants => ({
  hidden: { opacity: 0, transition: instant ? { duration: 0 } : t.exit },
  shown: { opacity: 1, transition: instant ? { duration: 0 } : { duration: 0.15, ease: ease.out } },
});

/**
 * Find a note quickly: a command palette over everything. Opens with Ctrl/⌘ K, “/” or the
 * search button. Centred on desktop, a sheet from the top on phones. Typing a page's name
 * (Money, Meals, पैसा…) also offers “Go to” that page first.
 */
export function SearchPalette({ open, instant = false, onClose, onPick, onGo }: {
  open: boolean; instant?: boolean; onClose: () => void; onPick: (h: Hit) => void; onGo: (href: string) => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(<AnimatePresence>{open && <Palette key="palette" instant={instant} onClose={onClose} onPick={onPick} onGo={onGo} />}</AnimatePresence>, document.body);
}

function Palette({ instant, onClose, onPick, onGo }: { instant: boolean; onClose: () => void; onPick: (h: Hit) => void; onGo: (href: string) => void }) {
  const { notes, notesOn, today } = usePlanner();
  const tr = useT();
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
  // pages whose name (in English or the chosen language) starts a word typed
  const pages = useMemo(() => {
    const ws = words(query);
    if (!ws.length) return [];
    return PAGES.filter(p => {
      const names = `${p.label} ${tr(p.label)} ${p.also ?? ''}`.toLowerCase().split(/\s+/);
      return ws.every(w => names.some(n => n.startsWith(w)));
    }).slice(0, 3);
  }, [query, tr]);
  const notesFlat = groups.flatMap(g => g.hits);
  const total = pages.length + notesFlat.length;
  const optId = (i: number) => `${uid}-hit-${i}`;
  const choose = (i: number) => { if (i < pages.length) onGo(pages[i].href); else if (notesFlat[i - pages.length]) onPick(notesFlat[i - pages.length]); };

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' }); }); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'ArrowDown' && total) { e.preventDefault(); setActive(a => (a + 1) % total); return; }
    if (e.key === 'ArrowUp' && total) { e.preventDefault(); setActive(a => (a - 1 + total) % total); return; }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); choose(active); return; }
    // keep Tab inside the palette
    if (e.key === 'Tab' && box.current) {
      const f = [...box.current.querySelectorAll<HTMLElement>('input, button:not([disabled])')];
      const i = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }
  };

  let n = pages.length - 1;
  return (
    <div className={cx('fixed inset-0 z-[65] flex items-start justify-center px-4 pt-[12vh] max-[640px]:p-0 print:hidden', !present && 'pointer-events-none')} onKeyDown={onKeyDown}>
      <motion.div variants={backdrop(instant)} initial="hidden" animate="shown" exit="hidden" className="absolute inset-0 bg-[#0008]" onMouseDown={onClose} aria-hidden="true" />
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={tr('Search')}
        variants={panel(instant)}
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
            placeholder={tr('Notes, plans and more')}
            role="combobox"
            aria-label={tr('Search')}
            aria-expanded={total > 0}
            aria-controls={`${uid}-list`}
            aria-autocomplete="list"
            aria-activedescendant={active < total ? optId(active) : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            className="min-h-14 flex-1 border-0 bg-transparent text-[17px] text-ink placeholder:text-mute focus:outline-0 focus-visible:outline-0"
          />
          <kbd className="rounded-md border border-line bg-soft px-1.5 py-px font-sans text-[11px] font-semibold text-mute max-[640px]:hidden">Esc</kbd>
          <button type="button" onClick={onClose} className="hidden min-h-11 cursor-pointer rounded-[10px] px-2 text-sm font-medium text-acc-strong max-[640px]:block">{tr('Cancel')}</button>
        </div>

        <div className="overflow-y-auto overscroll-contain p-2">
          {total > 0 ? (
            <div id={`${uid}-list`} role="listbox" aria-label={tr('Search results')}>
              {pages.length > 0 && (
                <div role="group" aria-labelledby={`${uid}-pages`} className="mb-1">
                  <div id={`${uid}-pages`} role="presentation" className="px-3 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-mute">{tr('Pages')}</div>
                  {pages.map((p, i) => (
                    <div key={p.href} id={optId(i)} role="option" aria-selected={i === active}
                      onMouseMove={() => { if (i !== active) setActive(i); }} onMouseDown={e => e.preventDefault()} onClick={() => onGo(p.href)}
                      className={cx('relative flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2', i === active && 'bg-soft')}>
                      {p.icon ? <NavIcon name={p.icon} size={18} className="flex-none text-acc-strong" /> : <span aria-hidden="true" className="grid size-[18px] flex-none place-items-center rounded-full ring-[1.75px] ring-acc-strong text-[11px] font-bold text-acc-strong ring-inset">?</span>}
                      <span className="min-w-0 flex-1 truncate">{tr('Go to {page}').replace('{page}', tr(p.label))}</span>
                      <span aria-hidden="true" className="text-mute">→</span>
                    </div>
                  ))}
                </div>
              )}
              {groups.map(g => (
                <div key={g.label} role="group" aria-labelledby={`${uid}-${g.label}`} className="mb-1 last:mb-0">
                  <div id={`${uid}-${g.label}`} role="presentation" className="px-3 pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-mute">
                    {tr(g.label)}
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
                          {h.day ? shortDate(h.day) : tr('Pinboard')}{h.note.time && ` · ${h.note.time}`}
                        </small>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 px-4 py-6 text-center text-sm text-mute text-pretty">
              {query ? tr('Nothing matches “{q}”.').replace('{q}', query) : tr('Nothing coming up. Type to search every note.')}
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-line px-5 py-3 text-xs text-mute max-[640px]:hidden">
          <span><kbd className="font-sans font-semibold">↑</kbd> <kbd className="font-sans font-semibold">↓</kbd> {tr('to move')}</span>
          <span><kbd className="font-sans font-semibold">Enter</kbd> {tr('to open')}</span>
          <span className="ml-auto">{tr('Try “dec 18”, “tomorrow”, “Money” or a project')}</span>
        </div>
        <p className="sr-only" aria-live="polite">{query ? tr(total === 1 ? '1 result' : '{n} results').replace('{n}', String(total)) : ''}</p>
      </motion.div>
    </div>
  );
}
